import path from 'path';
import {
  NUMIS_REFERENCE_META,
  NUMIS_ROOT_TOKENS,
  YUEORA_SEMANTIC_COLOR_ALIASES,
  YUEORA_COMPATIBILITY_COLOR_ALIASES,
  YUEORA_SEMANTIC_OPACITY_STEPS,
  ELEVATION_SHADOW_TOKENS,
  COLOR_UTILITY_PREFIXES,
  NUMIS_REFERENCE_STATUS_RECIPES,
  YUEORA_AUTHORIZED_STATUS_RECIPES,
  YUEORA_VISUAL_RECIPE_MANIFEST,
  NUMIS_STATUS_RECIPES,
  NUMIS_OVERLAY_RECIPES,
  NUMIS_EXACT_COLOR_UTILITIES,
  EXTERNAL_BRAND_EXCEPTIONS,
  FRAMEWORK_SELECTOR_EXCEPTIONS,
  RETIRED_YUEORA_PATTERNS,
} from './numis-visual-provenance-manifest.mjs';

export {
  NUMIS_REFERENCE_META,
  NUMIS_ROOT_TOKENS,
  YUEORA_SEMANTIC_COLOR_ALIASES,
  YUEORA_COMPATIBILITY_COLOR_ALIASES,
  YUEORA_SEMANTIC_OPACITY_STEPS,
  ELEVATION_SHADOW_TOKENS,
  COLOR_UTILITY_PREFIXES,
  NUMIS_REFERENCE_STATUS_RECIPES,
  YUEORA_AUTHORIZED_STATUS_RECIPES,
  YUEORA_VISUAL_RECIPE_MANIFEST,
  NUMIS_STATUS_RECIPES,
  NUMIS_OVERLAY_RECIPES,
  NUMIS_EXACT_COLOR_UTILITIES,
  EXTERNAL_BRAND_EXCEPTIONS,
  FRAMEWORK_SELECTOR_EXCEPTIONS,
  RETIRED_YUEORA_PATTERNS,
};

// Tailwind physical color names that must have exact Numis status provenance
const TAILWIND_NAMED_COLORS = [
  'slate', 'gray', 'zinc', 'stone', 'red', 'orange', 'amber', 'yellow',
  'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo',
  'violet', 'purple', 'fuchsia', 'pink', 'rose',
];

/**
 * Normalizes file path to forward slashes.
 */
function normalizePath(filePath) {
  return filePath.replace(/\\/g, '/');
}

const HSL_TRIPLET_RE = /^\d+(?:\.\d+)?\s+\d+(?:\.\d+)?%\s+\d+(?:\.\d+)?%$/;

/**
 * Extracts all balanced `var(...)` calls from CSS text, supporting nested
 * `var(--opt, var(--fallback, 36 76% 31%))` fallback expressions cleanly.
 */
export function extractCssVarCalls(input) {
  const calls = [];
  if (!input || typeof input !== 'string') return calls;
  let idx = 0;
  while (idx < input.length) {
    const start = input.indexOf('var(', idx);
    if (start === -1) break;
    let depth = 0;
    let end = -1;
    let firstComma = -1;
    for (let i = start + 3; i < input.length; i++) {
      const ch = input[i];
      if (ch === '(') {
        depth++;
      } else if (ch === ')') {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      } else if (ch === ',' && depth === 1 && firstComma === -1) {
        firstComma = i;
      }
    }
    if (end === -1) {
      calls.push({ full: input.slice(start), name: null, rawName: '', fallback: null, malformed: true });
      break;
    }
    const innerStart = start + 4;
    const rawName = (firstComma === -1 ? input.slice(innerStart, end) : input.slice(innerStart, firstComma)).trim();
    const fallback = firstComma === -1 ? null : input.slice(firstComma + 1, end).trim();
    calls.push({
      full: input.slice(start, end + 1),
      name: /^--[a-zA-Z0-9_-]+$/.test(rawName) ? rawName : null,
      rawName,
      fallback,
      start,
      end,
      malformed: false,
    });
    // Advance past `var(` so nested `var(...)` inside fallback are also visited cleanly.
    idx = start + 4;
  }
  return calls;
}

/**
 * Parses a top-level `var(--name[, fallback])` expression (with optional trailing `/ alpha`).
 */
export function parseTopLevelCssVar(expr) {
  if (!expr || typeof expr !== 'string') return null;
  const trimmed = expr.trim();
  if (!trimmed.startsWith('var(')) return null;
  let depth = 0;
  let end = -1;
  let firstComma = -1;
  for (let i = 3; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    } else if (ch === ',' && depth === 1 && firstComma === -1) {
      firstComma = i;
    }
  }
  if (end === -1) return null;
  const remainder = trimmed.slice(end + 1).trim();
  if (remainder && !/^\/\s*(0?\.\d+|1(?:\.0+)?)$/.test(remainder)) return null;
  const rawName = (firstComma === -1 ? trimmed.slice(4, end) : trimmed.slice(4, firstComma)).trim();
  const fallback = firstComma === -1 ? null : trimmed.slice(firstComma + 1, end).trim();
  return {
    name: /^--[a-zA-Z0-9_-]+$/.test(rawName) ? rawName : null,
    rawName,
    fallback,
  };
}

function isApprovedCssSemanticColorExpr(expr, declaredProps) {
  const val = String(expr || '').trim();
  if (HSL_TRIPLET_RE.test(val)) return true;
  const parsed = parseTopLevelCssVar(val);
  if (!parsed || !parsed.name || parsed.name.startsWith('--numis-')) return false;
  const targetRegistered =
    declaredProps.has(parsed.name) ||
    Object.prototype.hasOwnProperty.call(YUEORA_SEMANTIC_COLOR_ALIASES, parsed.name) ||
    Object.prototype.hasOwnProperty.call(YUEORA_COMPATIBILITY_COLOR_ALIASES, parsed.name);
  if (parsed.fallback !== null) {
    if (!parsed.fallback) return false;
    return isApprovedCssSemanticColorExpr(parsed.fallback, declaredProps);
  }
  return targetRegistered;
}

/**
 * Scans a file's content for color provenance and allowlist violations.
 * @param {string} content - Source code content
 * @param {string} filePath - Path relative to repository root
 * @returns {Array<{ file: string, line: number, matched: string, message: string }>}
 */
export function scanColorProvenanceContent(content, filePath = 'test.jsx') {
  const issues = [];
  const normPath = normalizePath(filePath);
  const lines = content.split('\n');

  // Skip documentation, build output, tests, node_modules
  if (
    normPath.includes('node_modules/') ||
    normPath.includes('dist/') ||
    normPath.includes('.taste-skill/') ||
    normPath.endsWith('.md')
  ) {
    return issues;
  }

  const isIndexCss = normPath.endsWith('src/index.css');
  const declaredProps = new Set();
  if (isIndexCss) {
    for (const m of content.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/^\s*(--[a-zA-Z0-9_-]+)\s*:/gm)) {
      declaredProps.add(m[1]);
    }
  }

  lines.forEach((line, lineIdx) => {
    const lineNum = lineIdx + 1;
    const trimmed = line.trim();

    // Skip single-line comments in JS/CSS
    if (trimmed.startsWith('//') || (trimmed.startsWith('/*') && trimmed.endsWith('*/'))) {
      return;
    }

    // 1. Check retired Yueora colors & tokens
    for (const pat of RETIRED_YUEORA_PATTERNS) {
      if (pat.test(line)) {
        issues.push({
          file: filePath,
          line: lineNum,
          matched: line.match(pat)?.[0] || 'retired-color',
          message: 'Forbidden retired Yueora color or token found. Deep bronze, custom CTA fills, and retired primitive scales are permanently banned.',
        });
      }
    }

    // 2. src/index.css Fail-Closed Custom Property Guard
    if (isIndexCss) {
      const customPropMatch = line.match(/^\s*(--[a-zA-Z0-9_-]+)\s*:\s*([^;]+);/);
      if (customPropMatch) {
        const propName = customPropMatch[1];
        const propVal = customPropMatch[2].trim();

        const isApprovedSemantic = Object.prototype.hasOwnProperty.call(YUEORA_SEMANTIC_COLOR_ALIASES, propName);
        const isApprovedCompat = Object.prototype.hasOwnProperty.call(YUEORA_COMPATIBILITY_COLOR_ALIASES, propName);
        const isApprovedElevation = Object.prototype.hasOwnProperty.call(ELEVATION_SHADOW_TOKENS, propName);

        const isValidHslTriplet = HSL_TRIPLET_RE.test(propVal);
        const isApprovedColorExpr = isApprovedCssSemanticColorExpr(propVal, declaredProps);

        if (isApprovedSemantic) {
          // Yueora owns its calibrated Foundations palette (Numis historical pixels never veto):
          // allow valid HSL triplets or valid semantic var(--...) references / CSS fallbacks (WCAG enforces contrast).
          if (!isValidHslTriplet && !isApprovedColorExpr) {
            issues.push({
              file: filePath,
              line: lineNum,
              matched: propName,
              message: `Yueora semantic color token '${propName}' has invalid value '${propVal}'. Expected valid HSL triplet or registered semantic var(--...) reference.`,
            });
          }
        } else if (isApprovedCompat) {
          if (!isApprovedColorExpr && !isValidHslTriplet) {
            issues.push({
              file: filePath,
              line: lineNum,
              matched: propName,
              message: `Compatibility color alias '${propName}' has invalid value '${propVal}'. Expected registered semantic var(--...) reference.`,
            });
          }
        } else if (isApprovedElevation) {
          if (!propVal || propVal === 'none' || /#[0-9a-fA-F]{3,8}\b/.test(propVal)) {
            issues.push({
              file: filePath,
              line: lineNum,
              matched: propName,
              message: `Elevation shadow token '${propName}' has invalid value '${propVal}'.`,
            });
          }
        } else {
          // Property is not in any approved color/elevation manifest.
          // Check if it attempts to define a color literal or reference.
          const hasHslTriplet = /^\d+(\.\d+)?\s+\d+(\.\d+)?%\s+\d+(\.\d+)?%$/.test(propVal);
          const hasHex = /#(?:[0-9a-fA-F]{3,8})\b/.test(propVal);
          const hasRgbOrHslFunc = /(?:rgb|hsl)a?\([^)]+\)/.test(propVal) && !propVal.includes('var(');
          const hasColorMix = /color-mix\(/.test(propVal);
          const hasVarColorRef = /var\(--(?:numis-|brand|surface|ink|line|danger|neutral|info|selection|practice|gold|background|foreground|card|popover|primary|secondary|muted|accent|destructive|border|input|ring|sidebar-|chart-)/.test(propVal);
          const hasColorComposition = /var\([^)]+\)\s*\/\s*[\d.]+/.test(propVal);

          if (hasHslTriplet || hasHex || hasRgbOrHslFunc || hasColorMix || hasVarColorRef || hasColorComposition) {
            issues.push({
              file: filePath,
              line: lineNum,
              matched: propName,
              message: `Unknown or unapproved color custom property '${propName}' with value '${propVal}' found in src/index.css. All color properties must be members of the authoritative manifests in numis-visual-provenance-manifest.mjs.`,
            });
          }
        }
      }
    }

    // 3. Check arbitrary hex colors (#...)
    const hexMatches = line.match(/#(?:[0-9a-fA-F]{3,8})\b/g);
    if (hexMatches) {
      for (const hex of hexMatches) {
        const lowerHex = hex.toLowerCase();

        // Check external brand exception
        const extAllowed = EXTERNAL_BRAND_EXCEPTIONS[normPath];
        if (extAllowed && extAllowed.has(lowerHex)) {
          continue; // Valid external brand asset (e.g. GoogleIcon.jsx)
        }

        // Check framework selector exception
        const fwAllowed = FRAMEWORK_SELECTOR_EXCEPTIONS[normPath];
        if (fwAllowed && fwAllowed.has(lowerHex)) {
          continue; // Valid framework selector (e.g. chart.jsx [stroke='#ccc'])
        }

        issues.push({
          file: filePath,
          line: lineNum,
          matched: hex,
          message: `Unknown physical hex color '${hex}' found. Yueora does not invent physical colors; all visual colors must trace to frozen NumisCollection reference commit efd2af4c5c1f8a2955b5c2c6d358cc9ecc3ec79c or explicit external-brand exceptions.`,
        });
      }
    }

    // 4. Check arbitrary Tailwind bracket color utilities: bg-[#...], text-[#...], border-[#...], from-[#...], etc.
    const arbitraryTailwind = line.match(/(?:bg|text|border|ring|fill|stroke|from|via|to|decoration|outline|caret|accent|shadow)-\[(#(?:[0-9a-fA-F]{3,8})|(?:rgb|hsl)a?\([^\]]+\))\]/g);
    if (arbitraryTailwind) {
      for (const m of arbitraryTailwind) {
        issues.push({
          file: filePath,
          line: lineNum,
          matched: m,
          message: `Arbitrary Tailwind color utility '${m}' found. Use canonical semantic tokens instead.`,
        });
      }
    }

    // 5. Check Tailwind named physical colors & Exact Recipe Matching
    const namedUtilsOnLine = [];
    for (const colorName of TAILWIND_NAMED_COLORS) {
      const namedColorRegex = new RegExp(`\\b(?:bg|text|border|ring|fill|stroke|from|via|to|decoration|outline|caret|accent|shadow|hover:text|focus:ring|focus:ring-offset)-${colorName}(?:-\\d+)?(?:\\/\\d+)?\\b`, 'g');
      let namedMatch;
      while ((namedMatch = namedColorRegex.exec(line)) !== null) {
        const util = namedMatch[0];
        namedUtilsOnLine.push(util);
      }
    }

    if (namedUtilsOnLine.length > 0) {
      // Find matching recipe in NUMIS_STATUS_RECIPES
      const matchedRecipe = NUMIS_STATUS_RECIPES.find((r) => {
        if (!Array.isArray(r.yueoraClasses) || r.yueoraClasses.length !== namedUtilsOnLine.length) return false;
        return r.yueoraClasses.every((c) => namedUtilsOnLine.includes(c));
      });

      if (!matchedRecipe) {
        issues.push({
          file: filePath,
          line: lineNum,
          matched: namedUtilsOnLine.join(' + '),
          message: `Unapproved status recipe combination '${namedUtilsOnLine.join(' ')}' found. Named physical colors must match an exact Numis recipe with all required classes.`,
        });
      } else {
        // Recipe matched, now verify owner scope (must be non-empty and include file)
        if (!Array.isArray(matchedRecipe.allowedOwners) || matchedRecipe.allowedOwners.length === 0 || !matchedRecipe.allowedOwners.includes(normPath)) {
          issues.push({
            file: filePath,
            line: lineNum,
            matched: namedUtilsOnLine.join(' + '),
            message: `Status recipe '${matchedRecipe.id}' (${matchedRecipe.yueoraClasses.join(' ')}) is not approved for owner '${normPath}'.`,
          });
        }
      }
    }

    // 5b. Status/Badge Semantic Token Hygiene (no historical Numis pixel veto)
    // Allows any valid Yueora semantic token composition (e.g. bg-brand-soft + text-brand-soft-foreground,
    // bg-neutral-muted + text-ink-secondary, planar badges) while Rule 3/4/5/6/14 still reject raw hex,
    // random Tailwind palette families, pure black/white, and arbitrary unaligned opacities.

    // 6. Check physical black and white across ALL prefixes (bg, text, fill, stroke, from, via, to, border, ring)
    const blackWhiteRegex = /\b(?:bg|text|fill|stroke|from|via|to|border|ring)-(black|white)(?:\/(\d+))?\b/g;
    let bwMatch;
    while ((bwMatch = blackWhiteRegex.exec(line)) !== null) {
      const util = bwMatch[0];

      // Check overlay exception (only bg-black/80 in the 4 approved overlay files)
      const overlayAllowed = NUMIS_OVERLAY_RECIPES[normPath];
      if (overlayAllowed && overlayAllowed.has(util)) {
        continue;
      }

      // Check framework selector exception
      if (FRAMEWORK_SELECTOR_EXCEPTIONS[normPath]) {
        continue;
      }

      // Check external brand exception
      if (EXTERNAL_BRAND_EXCEPTIONS[normPath]) {
        continue;
      }

      issues.push({
        file: filePath,
        line: lineNum,
        matched: util,
        message: `Physical color '${util}' found. Application code must strictly consume semantic tokens (text-ink-*, bg-surface-*, etc.). Pure black/white is prohibited outside verified overlay primitives.`,
      });
    }

    // 7. Check inline JSX style containing raw physical colors
    const inlineStyleMatch = line.match(/style\s*=\s*\{\{[^}]*:\s*['"](#[0-9a-fA-F]{3,8}|(?:rgb|hsl)a?\([^'"]+\))['"][^}]*\}\}/);
    if (inlineStyleMatch) {
      const val = inlineStyleMatch[1];
      if (!val.includes('var(')) {
        issues.push({
          file: filePath,
          line: lineNum,
          matched: inlineStyleMatch[0],
          message: `Raw physical color in inline style '${val}' is prohibited. Use semantic Tailwind utilities or resolve canonical CSS custom properties.`,
        });
      }
    }

    // 8. Check raw JS color in constants, object literals, or array literals
    const jsColorMatch = line.match(/(?:(?:export\s+)?(?:const|let|var)\s+[A-Za-z0-9_]+\s*=\s*|(?:\b[a-zA-Z0-9_-]+\b|'[^']+'|"[^"]+")\s*:\s*|\[\s*)['"]((?:rgb|hsl)a?\([^'"]+\)|#[0-9a-fA-F]{3,8})['"]/);
    if (jsColorMatch) {
      const val = jsColorMatch[1];
      if (!val.includes('var(')) {
        const extAllowed = EXTERNAL_BRAND_EXCEPTIONS[normPath];
        const fwAllowed = FRAMEWORK_SELECTOR_EXCEPTIONS[normPath];
        if ((!extAllowed || !extAllowed.has(val.toLowerCase())) && (!fwAllowed || !fwAllowed.has(val.toLowerCase()))) {
          issues.push({
            file: filePath,
            line: lineNum,
            matched: val,
            message: `Raw rgb/hsl/hex color literal '${val}' found in JS code. Components must consume semantic CSS custom properties.`,
          });
        }
      }
    }

    // 9. Check Canvas 2D fillStyle / strokeStyle
    const canvasColorMatch = line.match(/(?:ctx\.)?(?:fillStyle|strokeStyle)\s*=\s*['"]([^'"]+)['"]/);
    if (canvasColorMatch) {
      const val = canvasColorMatch[1].trim();
      if (val.startsWith('#')) {
        const extAllowed = EXTERNAL_BRAND_EXCEPTIONS[normPath];
        if (!extAllowed || !extAllowed.has(val.toLowerCase())) {
          issues.push({
            file: filePath,
            line: lineNum,
            matched: canvasColorMatch[0],
            message: `Raw physical color '${val}' in Canvas 2D styling is prohibited. Resolve canonical semantic tokens via resolveSemanticColor() instead.`,
          });
        }
      } else if (val.startsWith('rgb') || val.startsWith('hsl')) {
        if (!val.includes('var(')) {
          issues.push({
            file: filePath,
            line: lineNum,
            matched: canvasColorMatch[0],
            message: `Raw physical color '${val}' in Canvas 2D styling is prohibited. Resolve canonical semantic tokens via resolveSemanticColor() instead.`,
          });
        }
      }
    }

    // 10. Check Canvas globalAlpha arbitrary blends on chromatic roles
    const canvasAlphaMatch = line.match(/(?:ctx\.)?globalAlpha\s*=\s*([0-9.]+)/);
    if (canvasAlphaMatch) {
      const alphaVal = parseFloat(canvasAlphaMatch[1]);
      if (alphaVal > 0 && alphaVal < 1) {
        issues.push({
          file: filePath,
          line: lineNum,
          matched: canvasAlphaMatch[0],
          message: `Arbitrary Canvas globalAlpha '${canvasAlphaMatch[1]}' found without Numis provenance. Use fully opaque semantic surfaces instead.`,
        });
      }
    }

    // 11. Check SVG fill / stroke attributes
    const svgColorMatches = line.matchAll(/\b(?:fill|stroke)=["']([^"']+)["']/g);
    for (const match of svgColorMatches) {
      const val = match[1].trim();
      if (val === 'none' || val === 'currentColor' || val.startsWith('url(')) continue;
      if (val.startsWith('#')) {
        const extAllowed = EXTERNAL_BRAND_EXCEPTIONS[normPath];
        if (extAllowed && extAllowed.has(val.toLowerCase())) continue;
        const fwAllowed = FRAMEWORK_SELECTOR_EXCEPTIONS[normPath];
        if (fwAllowed && fwAllowed.has(val.toLowerCase())) continue;
        issues.push({
          file: filePath,
          line: lineNum,
          matched: match[0],
          message: `Raw physical color '${val}' on SVG attribute is prohibited. Use semantic tokens (hsl(var(--...))) or currentColor instead.`,
        });
      }
    }

    // 12. Check SVG chromatic opacity: opacity="0.xx" on chromatic elements
    if (line.includes('fill="hsl(var(--brand') || line.includes('stroke="hsl(var(--brand') || line.includes('fill="hsl(var(--danger')) {
      const svgOpacityMatch = line.match(/\bopacity=["']([0-9.]+)["']/);
      if (svgOpacityMatch) {
        issues.push({
          file: filePath,
          line: lineNum,
          matched: svgOpacityMatch[0],
          message: `Arbitrary SVG chromatic opacity '${svgOpacityMatch[0]}' found. Use semantic tokens (e.g. hsl(var(--brand-soft))) without custom SVG opacity.`,
        });
      }
    }

    // 13. Check CSS rules outside index.css token definitions
    if (normPath.endsWith('.css') && !isIndexCss) {
      const cssColorMatch = line.match(/:\s*(#[0-9a-fA-F]{3,8}|(?:rgb|hsl)a?\([^)]+\))/);
      if (cssColorMatch && !cssColorMatch[1].includes('var(')) {
        issues.push({
          file: filePath,
          line: lineNum,
          matched: cssColorMatch[0],
          message: `Raw physical color in CSS rule '${cssColorMatch[1]}' is prohibited. Consume semantic CSS custom properties.`,
        });
      }
    }

    // 14. Check Bounded Semantic Opacity Scale across ALL semantic color families
    // Rejects arbitrary unaligned magic opacities (/17, /37, /41, /63) while allowing clean Yueora semantic steps
    // (no historical Numis veto over standard step values such as bg-brand/60, bg-brand/80, or bg-surface-canvas/50).
    const prefixGroup = COLOR_UTILITY_PREFIXES.join('|');
    const allSemanticTokens = [
      ...Object.keys(YUEORA_SEMANTIC_COLOR_ALIASES).map((t) => t.replace(/^--/, '')),
      ...Object.keys(YUEORA_COMPATIBILITY_COLOR_ALIASES).map((t) => t.replace(/^--/, '')),
      ...Object.keys(NUMIS_ROOT_TOKENS).map((t) => t.replace(/^--numis-/, '')),
      'warning',
      'warning-foreground',
      'success',
      'success-foreground',
    ];
    allSemanticTokens.sort((a, b) => b.length - a.length);
    const tokenRegexPart = allSemanticTokens.join('|');
    const chromaticOpacityRegex = new RegExp(`(?:\\b|:)((?:${prefixGroup})-(?:${tokenRegexPart})\\/(\\d+))\\b`, 'g');
    const chromaticOpacityMatches = line.matchAll(chromaticOpacityRegex);
    for (const m of chromaticOpacityMatches) {
      const fullUtil = m[1];
      const opacityStep = m[2];
      if (!YUEORA_SEMANTIC_OPACITY_STEPS.has(opacityStep)) {
        issues.push({
          file: filePath,
          line: lineNum,
          matched: fullUtil,
          message: `Arbitrary opacity utility '${fullUtil}' (/${opacityStep}) is outside Yueora semantic opacity scale (${[...YUEORA_SEMANTIC_OPACITY_STEPS].join(', ')}).`,
        });
      }
    }

    // 15. Check Element Opacity on Chromatic Branded Controls (e.g. hover:opacity-95)
    if (/\b(?:bg|text)-(?:brand|danger|primary)\b/.test(line)) {
      const elemOpacityMatch = line.match(/\b(?:hover:)?opacity-95\b/);
      if (elemOpacityMatch) {
        issues.push({
          file: filePath,
          line: lineNum,
          matched: elemOpacityMatch[0],
          message: `Element opacity '${elemOpacityMatch[0]}' found on chromatic branded control. Use proven color alpha recipes (e.g. hover:bg-brand/90) instead of element-level opacity.`,
        });
      }
    }
  });

  return issues;
}

/**
 * Scans a file on disk for color provenance.
 */
export function scanColorProvenanceFile(filePath) {
  const fs = path.resolve();
  // Using dynamic import or fs directly
  const fsModule = import('fs');
  return fsModule.then((f) => {
    const content = f.readFileSync(filePath, 'utf-8');
    return scanColorProvenanceContent(content, filePath);
  });
}
