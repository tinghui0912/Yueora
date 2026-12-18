import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { SEMANTIC_ROLES as REQUIRED_TYPOGRAPHY, scanFile, classifyTypographyScope, parseDsAllowAnnotation } from './lib/typography-scanner.mjs';
import { scanPageAppearanceContent, scanComponentConsumerAppearance } from './lib/appearance-guard.mjs';
import { scanColorProvenanceContent, extractCssVarCalls, parseTopLevelCssVar } from './lib/color-provenance-guard.mjs';

// 1. Verify CSS Foundations & Token Integrity
const INDEX_CSS_PATH = path.resolve('src/index.css');

const CANONICAL_CONTROL_TOKENS = [
  { name: '--control-height-xs', expected: '1.75rem' },
  { name: '--control-height-sm', expected: '2rem' },
  { name: '--control-height-md', expected: '2.25rem' },
  { name: '--control-height-lg', expected: '2.5rem' },
  { name: '--control-height-xl', expected: '2.75rem' },
];

const REQUIRED_CONTROL_UTILITIES = [
  '.h-control-xs',
  '.h-control-sm',
  '.h-control-md',
  '.h-control-lg',
  '.h-control-xl',
  '.w-control-xs',
  '.w-control-sm',
  '.w-control-md',
  '.w-control-lg',
  '.w-control-xl',
  '.min-h-control-xs',
  '.min-h-control-sm',
  '.min-h-control-md',
  '.min-h-control-lg',
  '.min-h-control-xl',
];

const CANONICAL_ICON_TOKENS = [
  { name: '--icon-size-xs', expected: '0.875rem' },
  { name: '--icon-size-sm', expected: '1rem' },
  { name: '--icon-size-md', expected: '1.125rem' },
  { name: '--icon-size-lg', expected: '1.25rem' },
  { name: '--icon-size-xl', expected: '1.5rem' },
];

const REQUIRED_ICON_UTILITIES = [
  '.icon-xs',
  '.icon-sm',
  '.icon-md',
  '.icon-lg',
  '.icon-xl',
];

const REQUIRED_SURFACE_AND_BRAND_TOKENS = [
  '--brand-soft',
  '--accent-coral',
  '--accent-lilac',
  '--accent-mint',
  '--surface-subrail',
  '--surface-subrail-border',
];

import {
  NUMIS_ROOT_TOKENS,
  YUEORA_SEMANTIC_COLOR_ALIASES,
  YUEORA_COMPATIBILITY_COLOR_ALIASES,
  ELEVATION_SHADOW_TOKENS,
  YUEORA_AUTHORIZED_RECIPES,
  YUEORA_NUMIS_RECIPES,
  YUEORA_NATIVE_RECIPES,
  COMPONENT_PROVENANCE_INDEX,
} from './lib/numis-visual-provenance-manifest.mjs';
import { verifyVisualRecipes, verifyComponentProvenanceCoverage } from './lib/visual-recipe-guard.mjs';

// Fixed Numis Reference Manifest
export const NUMIS_REFERENCE_MANIFEST = {
  repository: 'tinghui0912/NumisCollection',
  commit: 'efd2af4c5c1f8a2955b5c2c6d358cc9ecc3ec79c',
  referenceTokens: NUMIS_ROOT_TOKENS,
};

export const ELEVATION_REFERENCE_MANIFEST = ELEVATION_SHADOW_TOKENS;

export const SEMANTIC_TOKENS_MAPPING_REFERENCE = Object.entries(YUEORA_SEMANTIC_COLOR_ALIASES).map(([token, expectedVal]) => ({
  token,
  expectedReference: expectedVal,
}));

// WCAG AA Contrast Verification (Dynamic Resolution from src/index.css)
function hslToRgb(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}
function sRGBtoLin(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function getLuminance([r, g, b]) {
  return 0.2126 * sRGBtoLin(r) + 0.7152 * sRGBtoLin(g) + 0.0722 * sRGBtoLin(b);
}
function getContrastRatio(hsl1, hsl2) {
  const lum1 = getLuminance(hslToRgb(...hsl1));
  const lum2 = getLuminance(hslToRgb(...hsl2));
  const l1 = Math.max(lum1, lum2);
  const l2 = Math.min(lum1, lum2);
  return (l1 + 0.05) / (l2 + 0.05);
}

function parseCssCustomProperties(cssContent) {
  const tokenMap = new Map();
  const propRegex = /(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g;
  let m;
  while ((m = propRegex.exec(cssContent)) !== null) {
    tokenMap.set(m[1].trim(), m[2].trim());
  }
  return tokenMap;
}

function resolveCssValueHsl(rawExpr, ownerLabel, tokenMap, visited = new Set()) {
  const val = String(rawExpr || '').trim();
  const parsedVar = parseTopLevelCssVar(val);
  if (parsedVar) {
    if (parsedVar.name && parsedVar.name.startsWith('--numis-')) {
      throw new Error(`Forbidden legacy --numis-* token reference in ${ownerLabel}: ${parsedVar.name}`);
    }
    if (parsedVar.name && tokenMap.has(parsedVar.name)) {
      return resolveCssTokenHsl(parsedVar.name, tokenMap, new Set(visited));
    }
    if (parsedVar.fallback !== null) {
      if (!parsedVar.fallback) {
        throw new Error(`Empty CSS var() fallback for ${ownerLabel}: '${val}'`);
      }
      return resolveCssValueHsl(parsedVar.fallback, ownerLabel, tokenMap, new Set(visited));
    }
    throw new Error(`Missing CSS variable in src/index.css: ${parsedVar.rawName || val}`);
  }
  const hslMatch = val.match(/^([0-9.]+)\s+([0-9.]+)%\s+([0-9.]+)%$/);
  if (!hslMatch) {
    throw new Error(`Unparseable HSL triplet for ${ownerLabel}: '${val}'`);
  }
  return [parseFloat(hslMatch[1]), parseFloat(hslMatch[2]), parseFloat(hslMatch[3])];
}

function resolveCssTokenHsl(tokenName, tokenMap, visited = new Set()) {
  if (visited.has(tokenName)) {
    throw new Error(`Cyclic CSS variable reference detected: ${[...visited, tokenName].join(' -> ')}`);
  }
  visited.add(tokenName);
  const raw = tokenMap.get(tokenName);
  if (!raw) {
    throw new Error(`Missing CSS variable in src/index.css: ${tokenName}`);
  }
  return resolveCssValueHsl(raw, tokenName, tokenMap, visited);
}

export const WCAG_AA_PASSING_PAIRS = [
  { name: 'ink-primary on panel', fg: '--ink-primary', bg: '--surface-panel', min: 4.5 },
  { name: 'ink-primary on canvas', fg: '--ink-primary', bg: '--surface-canvas', min: 4.5 },
  { name: 'ink-secondary on panel', fg: '--ink-secondary', bg: '--surface-panel', min: 4.5 },
  { name: 'ink-secondary on canvas', fg: '--ink-secondary', bg: '--surface-canvas', min: 4.5 },
  { name: 'ink-tertiary on panel', fg: '--ink-tertiary', bg: '--surface-panel', min: 4.5 },
  { name: 'ink-tertiary on canvas', fg: '--ink-tertiary', bg: '--surface-canvas', min: 4.5 },
  { name: 'ink-tertiary on neutral-muted', fg: '--ink-tertiary', bg: '--neutral-muted', min: 4.5 },
  { name: 'brand-foreground on brand', fg: '--brand-foreground', bg: '--brand', min: 4.5 },
  { name: 'brand text on panel', fg: '--brand', bg: '--surface-panel', min: 4.5 },
  { name: 'brand text on canvas', fg: '--brand', bg: '--surface-canvas', min: 4.5 },
  { name: 'brand-soft-foreground on brand-soft', fg: '--brand-soft-foreground', bg: '--brand-soft', min: 4.5 },
  { name: 'ink-primary on accent-coral', fg: '--ink-primary', bg: '--accent-coral', min: 4.5 },
  { name: 'ink-primary on accent-lilac', fg: '--ink-primary', bg: '--accent-lilac', min: 4.5 },
  { name: 'ink-primary on accent-mint', fg: '--ink-primary', bg: '--accent-mint', min: 4.5 },
  { name: 'danger-foreground on danger', fg: '--danger-foreground', bg: '--danger', min: 4.5 },
  { name: 'danger text on panel', fg: '--danger', bg: '--surface-panel', min: 4.5 },
  { name: 'success text on panel', fg: '--success', bg: '--surface-panel', min: 4.5 },
  { name: 'success text on success-soft', fg: '--success', bg: '--success-soft', min: 4.5 },
  { name: 'warning text on panel', fg: '--warning', bg: '--surface-panel', min: 4.5 },
  { name: 'warning text on warning-soft', fg: '--warning', bg: '--warning-soft', min: 4.5 },
  { name: 'line-control boundary on panel', fg: '--line-control', bg: '--surface-panel', min: 3.0 },
  { name: 'line-control boundary on canvas', fg: '--line-control', bg: '--surface-canvas', min: 3.0 },
  { name: 'control-track switch off vs panel', fg: '--control-track', bg: '--surface-panel', min: 3.0 },
  { name: 'control-track switch off vs canvas thumb', fg: '--control-track', bg: '--surface-canvas', min: 3.0 },
];

export const FROZEN_REFERENCE_PRESERVED_PAIRS = [];

export const CANONICAL_CONTRAST_PAIRS = [
  ...WCAG_AA_PASSING_PAIRS,
  ...FROZEN_REFERENCE_PRESERVED_PAIRS,
];

export function verifyContrastIntegrity(issues = [], cssOverride = null) {
  let css = cssOverride;
  if (css === null || css === undefined) {
    if (!fs.existsSync(INDEX_CSS_PATH)) return issues;
    css = fs.readFileSync(INDEX_CSS_PATH, 'utf8');
  }
  const tokenMap = parseCssCustomProperties(css);

  WCAG_AA_PASSING_PAIRS.forEach((pair) => {
    try {
      const fgHsl = resolveCssTokenHsl(pair.fg, tokenMap);
      const bgHsl = resolveCssTokenHsl(pair.bg, tokenMap);
      const ratio = getContrastRatio(fgHsl, bgHsl);
      if (ratio < pair.min) {
        issues.push({
          file: 'src/index.css',
          line: 1,
          matched: `Contrast failure: ${pair.name} (${ratio.toFixed(2)}:1)`,
          message: `Token pair '${pair.name}' (${pair.fg} on ${pair.bg}) has contrast ${ratio.toFixed(2)}:1, which fails WCAG AA minimum (${pair.min}:1).`,
        });
      }
    } catch (err) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: `Contrast token resolution error: ${pair.name}`,
        message: err.message,
      });
    }
  });

  FROZEN_REFERENCE_PRESERVED_PAIRS.forEach((pair) => {
    try {
      const fgHsl = resolveCssTokenHsl(pair.fg, tokenMap);
      const bgHsl = resolveCssTokenHsl(pair.bg, tokenMap);
      const ratio = getContrastRatio(fgHsl, bgHsl);
      if (ratio < pair.min) {
        issues.push({
          file: 'src/index.css',
          line: 1,
          matched: `Frozen reference contrast failure: ${pair.name} (${ratio.toFixed(2)}:1)`,
          message: `Frozen reference token pair '${pair.name}' (${pair.fg} on ${pair.bg}) has contrast ${ratio.toFixed(2)}:1, which fails reference-preserved contrast threshold (${pair.min}:1).`,
        });
      }
    } catch (err) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: `Contrast token resolution error: ${pair.name}`,
        message: err.message,
      });
    }
  });

  return issues;
}

export function verifyFoundations(issues = [], cssOverride = null) {
  let css = cssOverride;
  if (css === null || css === undefined) {
    if (!fs.existsSync(INDEX_CSS_PATH)) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: 'Missing file',
        message: 'src/index.css was not found.',
      });
      return issues;
    }
    css = fs.readFileSync(INDEX_CSS_PATH, 'utf8');
  }
  const tokenMap = parseCssCustomProperties(css);
  const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, '');

  // Verify every var(--...) usage across src/index.css resolves to a declared variable or legal fallback
  for (const call of extractCssVarCalls(cssNoComments)) {
    if (call.malformed || !call.name) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: call.full,
        message: `Malformed or invalid CSS variable call '${call.full}' in src/index.css.`,
      });
      continue;
    }
    if (call.name.startsWith('--numis-')) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: call.name,
        message: `Forbidden legacy Numis CSS variable ${call.name} in src/index.css.`,
      });
      continue;
    }
    if (call.fallback !== null) {
      if (!call.fallback) {
        issues.push({
          file: 'src/index.css',
          line: 1,
          matched: call.full,
          message: `Empty CSS var() fallback in '${call.full}' in src/index.css.`,
        });
      }
    } else if (!tokenMap.has(call.name)) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: `Undefined var(${call.name})`,
        message: `Undefined CSS variable reference var(${call.name}) in src/index.css.`,
      });
    }
  }

  // Detect cyclic CSS variable definitions across all custom properties (including multi-node A -> B -> C -> A cycles)
  const reportedCycles = new Set();
  const checkPropCycle = (prop, stack = new Set()) => {
    if (stack.has(prop)) {
      const cycleKey = [...stack].sort().join(',');
      if (!reportedCycles.has(cycleKey)) {
        reportedCycles.add(cycleKey);
        issues.push({
          file: 'src/index.css',
          line: 1,
          matched: prop,
          message: `Cyclic CSS variable reference detected: ${[...stack, prop].join(' -> ')}`,
        });
      }
      return;
    }
    const raw = tokenMap.get(prop);
    if (!raw) return;
    stack.add(prop);
    for (const c of extractCssVarCalls(raw)) {
      if (c.name && tokenMap.has(c.name)) {
        checkPropCycle(c.name, new Set(stack));
      }
    }
  };
  for (const prop of tokenMap.keys()) {
    checkPropCycle(prop);
  }

  // Verify typography utilities match single source of truth (SEMANTIC_ROLES) 1:1
  REQUIRED_TYPOGRAPHY.forEach((role) => {
    const regex = new RegExp(`\\.${role}\\b`);
    if (!regex.test(css)) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: role,
        message: `Required semantic typography utility .${role} is not defined in src/index.css.`,
      });
    }
  });
  const definedTypeRoles = [...new Set([...css.matchAll(/\.(type-[a-z0-9-]+)\s*\{/g)].map((m) => m[1]))];
  definedTypeRoles.forEach((role) => {
    if (!REQUIRED_TYPOGRAPHY.includes(role)) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: role,
        message: `Extraneous typography utility .${role} defined in src/index.css is not in converged SEMANTIC_ROLES.`,
      });
    }
  });

  // Verify canonical control variables & values
  CANONICAL_CONTROL_TOKENS.forEach(({ name, expected }) => {
    const regex = new RegExp(`${name}:\\s*([^;]+);`);
    const match = css.match(regex);
    if (!match) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: name,
        message: `Required control token ${name} is missing from src/index.css.`,
      });
    } else if (!match[1].includes(expected)) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: match[0],
        message: `Control token ${name} value '${match[1].trim()}' does not match canonical value '${expected}'.`,
      });
    }
  });

  // Verify control utilities exist
  REQUIRED_CONTROL_UTILITIES.forEach((u) => {
    if (!css.includes(u)) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: u,
        message: `Required control utility ${u} is missing from @layer utilities in src/index.css.`,
      });
    }
  });

  // Verify canonical icon variables & values
  CANONICAL_ICON_TOKENS.forEach(({ name, expected }) => {
    const regex = new RegExp(`${name}:\\s*([^;]+);`);
    const match = css.match(regex);
    if (!match) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: name,
        message: `Required icon token ${name} is missing from src/index.css.`,
      });
    } else if (!match[1].includes(expected)) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: match[0],
        message: `Icon token ${name} value '${match[1].trim()}' does not match canonical value '${expected}'.`,
      });
    }
  });

  // Verify icon utilities exist
  REQUIRED_ICON_UTILITIES.forEach((u) => {
    if (!css.includes(u)) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: u,
        message: `Required icon utility ${u} is missing from @layer utilities in src/index.css.`,
      });
    }
  });

  // Verify surface and brand tokens exist
  REQUIRED_SURFACE_AND_BRAND_TOKENS.forEach((tok) => {
    if (!css.includes(tok)) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: tok,
        message: `Required surface/brand token ${tok} is missing from src/index.css.`,
      });
    }
  });

  // Verify Yueora semantic color tokens exist, use valid syntax, and resolve cleanly without missing targets or cycles
  // (WCAG contrast integrity enforces color legibility; Numis historical values never veto Yueora palette refinements)
  Object.keys(YUEORA_SEMANTIC_COLOR_ALIASES).forEach((token) => {
    const regex = new RegExp(`${token}:\\s*([^;]+);`);
    const match = css.match(regex);
    if (!match) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: token,
        message: `Semantic token ${token} is missing from src/index.css.`,
      });
    } else {
      const actualVal = match[1].trim();
      const isHsl = /^\d+(\.\d+)?\s+\d+(\.\d+)?%\s+\d+(\.\d+)?%$/.test(actualVal);
      const parsedVar = parseTopLevelCssVar(actualVal);
      const isValidVar = Boolean(parsedVar && parsedVar.name && !parsedVar.name.startsWith('--numis-'));
      if (!isHsl && !isValidVar) {
        issues.push({
          file: 'src/index.css',
          line: 1,
          matched: token,
          message: `Semantic token ${token} has invalid value '${actualVal}' (expected HSL triplet or semantic var(--...)).`,
        });
      } else {
        try {
          resolveCssTokenHsl(token, tokenMap);
        } catch (err) {
          issues.push({
            file: 'src/index.css',
            line: 1,
            matched: token,
            message: err.message,
          });
        }
      }
    }
  });

  // Verify internal compatibility tokens map cleanly to Yueora semantic tokens (never --numis-*) and resolve without cycles
  Object.keys(YUEORA_COMPATIBILITY_COLOR_ALIASES).forEach((token) => {
    const regex = new RegExp(`${token}:\\s*([^;]+);`);
    const match = css.match(regex);
    if (!match) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: token,
        message: `Compatibility token ${token} is missing from src/index.css.`,
      });
    } else {
      const actualVal = match[1].trim();
      const parsedVar = parseTopLevelCssVar(actualVal);
      if (!parsedVar || !parsedVar.name || parsedVar.name.startsWith('--numis-')) {
        issues.push({
          file: 'src/index.css',
          line: 1,
          matched: token,
          message: `Compatibility token ${token} must map to a valid Yueora semantic var(--...) token (got '${actualVal}').`,
        });
      } else {
        try {
          resolveCssTokenHsl(token, tokenMap);
        } catch (err) {
          issues.push({
            file: 'src/index.css',
            line: 1,
            matched: token,
            message: err.message,
          });
        }
      }
    }
  });

  // Verify elevation shadow custom properties exist and are valid non-empty CSS box-shadow definitions
  Object.keys(ELEVATION_REFERENCE_MANIFEST).forEach((shadowName) => {
    const shadowRegex = new RegExp(`${shadowName}:\\s*([^;]+);`);
    const match = css.match(shadowRegex);
    if (!match) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: shadowName,
        message: `Elevation shadow token ${shadowName} is missing from src/index.css.`,
      });
    } else {
      const normalizedActual = match[1].replace(/\s+/g, ' ').trim();
      if (!normalizedActual || normalizedActual === 'none' || /#[0-9a-fA-F]{3,8}\b/.test(normalizedActual)) {
        issues.push({
          file: 'src/index.css',
          line: 1,
          matched: match[0],
          message: `Elevation shadow token ${shadowName} has invalid value '${normalizedActual}'.`,
        });
      }
    }
  });

  // Verify retired tokens are absent from src/index.css source of truth
  const RETIRED_CSS_TOKENS = [
    '--brand-wash',
    '--brand-wash-border',
    '--brand-wash-foreground',
    '--brand-fill',
    '--brand-fill-hover',
    '--brand-fill-foreground',
    '--brand-hover',
    '--primitive-gold-50',
    '--primitive-gold-100',
    '--primitive-gold-500',
    '--primitive-gold-600',
    '--primitive-gold-700',
    '--primitive-gold-800',
    '--primitive-neutral-0',
    '--primitive-neutral-25',
    '--primitive-neutral-50',
    '--primitive-neutral-75',
    '--primitive-neutral-100',
    '--primitive-neutral-200',
    '--primitive-neutral-300',
    '--primitive-ink-500',
    '--primitive-ink-700',
    '--primitive-ink-800',
    '--primitive-ink-900',
    '--primitive-success-500',
    '--primitive-warning-500',
    '--primitive-danger-500',
    '--surface-paper-warm',
    '--surface-paper',
    '--surface-paper-edge',
    '--shadow-paper',
    '--shadow-paper-hover',
    '--shadow-card-hover',
    '--primitive-forest-50',
    '--primitive-forest-100',
    '--primitive-forest-700',
    '--primitive-forest-800',
    '--primitive-info-500',
  ];
  RETIRED_CSS_TOKENS.forEach((tok) => {
    if (css.includes(tok)) {
      issues.push({
        file: 'src/index.css',
        line: 1,
        matched: tok,
        message: `Retired CSS token '${tok}' must not exist in src/index.css source of truth.`,
      });
    }
  });

  // Verify canonical radius baseline (12px / 0.75rem matching NumisCollection)
  if (!css.includes('--radius: 0.75rem;')) {
    issues.push({
      file: 'src/index.css',
      line: 1,
      matched: '--radius',
      message: '--radius must be 0.75rem (12px baseline matching NumisCollection).',
    });
  }

  // Verify canonical radius control token (10px / 0.625rem aligned with NumisCollection calc(12px - 2px))
  if (!css.includes('--radius-control: 0.625rem;')) {
    issues.push({
      file: 'src/index.css',
      line: 1,
      matched: '--radius-control',
      message: '--radius-control must be 0.625rem (10px, matching NumisCollection calc(12px - 2px)).',
    });
  }

  // Verify primitive consumption
  const primitiveChecks = [
    { file: 'src/components/ui/button.jsx', required: ['h-control-md'] },
    { file: 'src/components/ui/icon-button.jsx', required: ['icon-md'] },
    { file: 'src/components/ui/input.jsx', required: ['h-control-md'] },
    { file: 'src/components/app-shell/SearchTrigger.jsx', required: ['h-control-md', 'icon-md'] },
    { file: 'src/components/patterns/ChoiceCard.jsx', required: ['icon-md'] },
  ];

  primitiveChecks.forEach(({ file, required }) => {
    const fullPath = path.resolve(file);
    if (!fs.existsSync(fullPath)) {
      issues.push({
        file,
        line: 1,
        matched: 'Missing primitive',
        message: `Primitive file ${file} does not exist.`,
      });
      return;
    }
    const content = fs.readFileSync(fullPath, 'utf8');
    required.forEach((token) => {
      if (!content.includes(token)) {
        issues.push({
          file,
          line: 1,
          matched: `Missing ${token}`,
          message: `Primitive ${file} must consume design token ${token}.`,
        });
      }
    });
  });

  return issues;
}

// 2. Scan Directories for Token Consumption & Rules
const SCAN_DIRECTORIES = [
  path.resolve('src/pages'),
  path.resolve('src/components'),
];

// Exemptions for musical notation canvas coordinate geometry
const GEOMETRY_EXEMPT_FILES = new Set(['ScoreCanvas.jsx', 'ScorePreview.jsx', 'MusicalGlyphs.jsx']);

// Rules to scan for in JSX
const FORBIDDEN_PATTERNS = [
  {
    regex: /text-\[\d+px\]/g,
    message: 'Arbitrary pixel text size found. Use semantic typography (.type-*) or standard Tailwind scale instead.',
    isSvgFontSize: true,
  },
  {
    regex: /(?:bg|text|border|ring)-\[#(?:[0-9a-fA-F]{3}){1,2}\]/g,
    message: 'Raw hex color found in JSX. Use semantic color tokens (e.g. text-ink-*, bg-surface-*, text-brand).',
  },
  {
    regex: /tone=["']surface["']/g,
    message: 'IconButton tone="surface" is retired. Use tone="outline" for standard panel buttons or tone="quiet" for borderless buttons.',
  },
  {
    regex: /type-[a-z-]+(?:\s+[a-z0-9:-]+)*\s+text-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|\[\w+\])/g,
    message: 'Conflicting font-size override on semantic heading. The semantic heading class owns the font size.',
  },
  {
    regex: /text-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|\[\w+\])(?:\s+[a-z0-9:-]+)*\s+type-[a-z-]+/g,
    message: 'Conflicting font-size override before semantic heading. The semantic heading class owns the font size.',
  },
  {
    regex: /(?:bg|text|border|ring|fill|stroke)-primitive-/g,
    message: 'Direct consumption of primitive tokens found in JSX. Application code must only consume semantic tokens (e.g. text-ink-*, bg-surface-*, text-brand).',
  },
  {
    regex: /<DialogTitle[^>]*className=["'][^"']*(?:font-display|text-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|\[\w+\]))[^"']*["']/g,
    message: 'DialogTitle font-size or font-display override. DialogTitle already defines canonical type-section-title.',
  },
  {
    regex: /<Surface[^>]*\b(?:tone=["']paper["']|elevation=["']paper["']|border=["']paper["'])/g,
    message: 'Surface component only supports canonical tones (panel, canvas, raised). Paper tokens are retired.',
  },
  {
    regex: /(?:#2B58BF|#2b58bf|#2C5E43|#2c5e43)/g,
    message: 'Forbidden color found. Royal blue (#2B58BF) and legacy forest green (#2C5E43) are strictly prohibited.',
  },
  {
    regex: /(?:#98661B|#98661b|#895814|#895814|#D39029|#d39029|36\s+70%\s+35%|\bbrand-fill\b|\bbrand-fill-hover\b|\bbrand-fill-foreground\b|\bbrand-hover\b|\bprimitive-gold-[0-9]+\b|\bprimitive-neutral-[0-9]+\b|\bprimitive-ink-[0-9]+\b)/g,
    message: 'Forbidden retired Yueora color/token found. Deep bronze, custom gold, brand-fill, and retired primitive tokens are permanently banned.',
  },
];

let scannedFilesCount = 0;

function scanDirectory(dir, issues = []) {
  if (!fs.existsSync(dir)) return issues;
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      scanDirectory(fullPath, issues);
    } else if (entry.isFile() && (entry.name.endsWith('.jsx') || entry.name.endsWith('.tsx'))) {
      scannedFilesCount++;
      const content = fs.readFileSync(fullPath, 'utf8');
      const lines = content.split('\n');
      const isGeometryExempt = GEOMETRY_EXEMPT_FILES.has(entry.name);

      lines.forEach((line, lineIndex) => {
        const trimmed = line.trim();

        // Check if line contains ds-allow / ds-ignore annotation using unified parser
        const parsedAllow = parseDsAllowAnnotation(line);
        if (parsedAllow) {
          if (!parsedAllow.isValid || parsedAllow.isTrivial) {
            issues.push({
              file: path.relative(process.cwd(), fullPath),
              line: lineIndex + 1,
              matched: parsedAllow.raw || 'ds-allow / ds-ignore without valid reason',
              message: `Design system allowlist annotation requires a non-trivial explanation (got '${parsedAllow.reason || ''}'). Format: ds-allow: <specific reason>`,
            });
          }
          return;
        }

        // Skip comments
        if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
          return;
        }

        // Check forbidden patterns
        FORBIDDEN_PATTERNS.forEach((pattern) => {
          // Geometry files only exempt arbitrary pixel text sizing for SVG coordinate scales
          if (isGeometryExempt && pattern.isSvgFontSize) {
            return;
          }
          const match = line.match(pattern.regex);
          if (match) {
            issues.push({
              file: path.relative(process.cwd(), fullPath),
              line: lineIndex + 1,
              matched: match[0],
              message: pattern.message,
            });
          }
        });

        // Check unmigrated application page titles
        if (/<h1[^>]*font-display\s+text-(?:2xl|3xl|4xl)/.test(line)) {
          issues.push({
            file: path.relative(process.cwd(), fullPath),
            line: lineIndex + 1,
            matched: line.trim(),
            message: 'Unmigrated page heading. Use type-page-title or type-experience-title instead of font-display text-[2-4]xl.',
          });
        }
      });
    }
  }

  return issues;
}

console.log('🔍 Running Yueora Design System Integrity Checks...\n');

let totalViolations = [];

// Phase 1: Verify Foundations & Primitives
verifyFoundations(totalViolations);

// Phase 2: Verify Semantic Landmark Structure
function verifyLandmarkStructure(issues = []) {
  const appShellPath = path.resolve('src/components/app-shell/AppShell.jsx');
  const settingsShellPath = path.resolve('src/components/settings/SettingsShell.jsx');
  const authShellPath = path.resolve('src/components/auth/AuthShell.jsx');
  const publicShellPath = path.resolve('src/components/public/PublicShell.jsx');
  const helpShellPath = path.resolve('src/components/help/HelpCenterShell.jsx');
  const commercialFlowShellPath = path.resolve('src/components/commercial/CommercialFlowShell.jsx');
  const appPagePath = path.resolve('src/components/patterns/AppPage.jsx');

  if (fs.existsSync(appShellPath)) {
    const code = fs.readFileSync(appShellPath, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    if (!/<main\b/.test(code)) {
      issues.push({
        file: 'src/components/app-shell/AppShell.jsx',
        line: 1,
        matched: 'Missing <main>',
        message: 'AppShell must own the document <main> landmark for authenticated application routes.',
      });
    }
  }

  if (fs.existsSync(publicShellPath)) {
    const code = fs.readFileSync(publicShellPath, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    if (!/<main\b/.test(code)) {
      issues.push({
        file: 'src/components/public/PublicShell.jsx',
        line: 1,
        matched: 'Missing <main>',
        message: 'PublicShell must own the document <main> landmark for public routes.',
      });
    }
  }

  if (fs.existsSync(helpShellPath)) {
    const code = fs.readFileSync(helpShellPath, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    if (!/<main\b/.test(code)) {
      issues.push({
        file: 'src/components/help/HelpCenterShell.jsx',
        line: 1,
        matched: 'Missing <main>',
        message: 'HelpCenterShell must own the document <main> landmark for Help Center routes.',
      });
    }
  }

  if (fs.existsSync(commercialFlowShellPath)) {
    const code = fs.readFileSync(commercialFlowShellPath, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    if (!/<main\b/.test(code)) {
      issues.push({
        file: 'src/components/commercial/CommercialFlowShell.jsx',
        line: 1,
        matched: 'Missing <main>',
        message: 'CommercialFlowShell must own the document <main> landmark for /plans and /payment routes.',
      });
    }
  }

  if (fs.existsSync(settingsShellPath)) {
    const code = fs.readFileSync(settingsShellPath, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    if (!/<main\b/.test(code)) {
      issues.push({
        file: 'src/components/settings/SettingsShell.jsx',
        line: 1,
        matched: 'Missing <main>',
        message: 'SettingsShell must own the document <main> landmark for /settings/* routes.',
      });
    }
  }

  if (fs.existsSync(authShellPath)) {
    const code = fs.readFileSync(authShellPath, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    if (!/(<main\b|Container\s*=\s*embedded\s*\?\s*['"]div['"]\s*:\s*['"]main['"])/.test(code)) {
      issues.push({
        file: 'src/components/auth/AuthShell.jsx',
        line: 1,
        matched: 'Missing <main>',
        message: 'AuthShell must own the document <main> landmark for standalone auth routes.',
      });
    }
  }

  if (fs.existsSync(appPagePath)) {
    const code = fs.readFileSync(appPagePath, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    if (/<main\b|Component\s*=\s*['"]main['"]/.test(code)) {
      issues.push({
        file: 'src/components/patterns/AppPage.jsx',
        line: 1,
        matched: 'Nested <main> landmark',
        message: 'AppPage must not default to <main> because outer Shells already own the <main> landmark.',
      });
    }
  }

  return issues;
}
verifyLandmarkStructure(totalViolations);

// Phase 3: Verify jsconfig Exclusions Integrity
function verifyExclusionIntegrity(issues = []) {
  const jsconfigPath = path.resolve('jsconfig.json');
  if (!fs.existsSync(jsconfigPath)) return issues;

  const jsconfig = JSON.parse(fs.readFileSync(jsconfigPath, 'utf8'));
  const excluded = (jsconfig.exclude || []).filter((p) => p.startsWith('src/components/ui/'));
  if (excluded.length === 0) return issues;

  // Build a map of excluded base names
  const excludedMap = new Map();
  excluded.forEach((exPath) => {
    const base = path.basename(exPath, path.extname(exPath));
    excludedMap.set(base, exPath);
  });

  function scanImportsInDir(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanImportsInDir(full);
      } else if (entry.isFile() && (entry.name.endsWith('.jsx') || entry.name.endsWith('.js') || entry.name.endsWith('.tsx') || entry.name.endsWith('.ts'))) {
        const normPath = full.replace(/\\/g, '/');
        // Skip files that are themselves in the exclude list
        if (excluded.some((ex) => normPath.endsWith(ex))) continue;

        const code = fs.readFileSync(full, 'utf8');
        for (const [baseName, exPath] of excludedMap.entries()) {
          const importPattern = new RegExp(`from\\s+['"][^'"]*components/ui/${baseName}(?:\\.jsx?)?['"]`);
          if (importPattern.test(code)) {
            const relFile = path.relative(process.cwd(), full);
            issues.push({
              file: relFile,
              line: 1,
              matched: `Imported excluded primitive: ${baseName}`,
              message: `Design System / Type Safety violation: ${exPath} is excluded from typecheck but imported by ${relFile}. Migrate or type the component before importing it.`,
            });
          }
        }
      }
    }
  }

  scanImportsInDir(path.resolve('src'));
  return issues;
}
verifyExclusionIntegrity(totalViolations);

// Phase 4: Scan Codebase
for (const dir of SCAN_DIRECTORIES) {
  scanDirectory(dir, totalViolations);
}

// Phase 4.5: Verify Page-Level Typography Semantic Ownership & Consumption (AST-Based)
function verifyPageTypographyConsumption(issues = []) {
  const pagesDir = path.resolve('src/pages');
  if (!fs.existsSync(pagesDir)) return issues;

  // 1. Self-test AST parser with standard test fixtures
  const testFixtures = [
    {
      code: '<span className="text-xs">bad</span>',
      shouldFail: true,
      label: 'literal text-xs',
    },
    {
      code: '<span className={`text-xs ${active}`}>bad</span>',
      shouldFail: true,
      label: 'template literal text-xs',
    },
    {
      code: '<span className={cn("text-xs", active && "font-medium")}>bad</span>',
      shouldFail: true,
      label: 'CallExpression cn(text-xs)',
    },
    {
      code: '<p className="type-body leading-tight">bad</p>',
      shouldFail: true,
      label: 'semantic leading override',
    },
    {
      code: '<span className="type-caption uppercase tracking-wider">bad</span>',
      shouldFail: true,
      label: 'redundant caption styling',
    },
    {
      code: '{/* ds-allow: specific narrow reason */}\n<span className="text-xs">good</span>',
      shouldFail: false,
      label: 'valid narrow ds-allow exception',
    },
    {
      code: '{/* ds-allow: marketing */}\n<span className="text-xs">bad</span>',
      shouldFail: true,
      label: 'banned trivial ds-allow exception',
    },
  ];

  for (const fixture of testFixtures) {
    const res = scanFile('test-fixture.jsx', fixture.code);
    const hasViolations =
      res.rawFindings.length > 0 ||
      res.redundantUsages.length > 0 ||
      res.leadingOverrides.length > 0 ||
      (res.dynamicFindings || []).length > 0 ||
      res.explicitExceptions.some((e) => e.isTrivial);

    if (fixture.shouldFail && !hasViolations) {
      issues.push({
        file: 'scripts/check-design-system.mjs',
        line: 1,
        matched: fixture.label,
        message: `Typography AST scanner regression: expected failure for fixture '${fixture.label}', but none was reported.`,
      });
    } else if (!fixture.shouldFail && hasViolations) {
      issues.push({
        file: 'scripts/check-design-system.mjs',
        line: 1,
        matched: fixture.label,
        message: `Typography AST scanner regression: expected pass for fixture '${fixture.label}', but violations were reported: ${JSON.stringify(res)}.`,
      });
    }
  }

  // 2. Scan all page files under src/pages AND non-owner component consumers under src/components
  function scanScopedDir(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanScopedDir(full);
      } else if (entry.isFile() && (entry.name.endsWith('.jsx') || entry.name.endsWith('.tsx'))) {
        const rel = path.relative(process.cwd(), full);
        const scope = classifyTypographyScope(rel);
        const content = fs.readFileSync(full, 'utf8');
        const res = scanFile(full, content);

        if (res.error) {
          issues.push({
            file: rel,
            line: 1,
            matched: 'AST Parse Error',
            message: res.error,
          });
          continue;
        }

        // Enforce strict zero-raw typography on Page Consumers and Shared Component Consumers.
        // Canonical Primitive Owners (frozen Numis CVA specs) and Visual Mockups are reported
        // separately in audit:typography while still checking trivial ds-allow reasons here.
        if (scope === 'page-consumer' || scope === 'component-consumer') {
          for (const f of res.rawFindings) {
            issues.push({
              file: rel,
              line: f.line,
              matched: f.matched,
              message: `[${scope}] ${f.message}`,
            });
          }

          for (const f of res.redundantUsages) {
            issues.push({
              file: rel,
              line: f.line,
              matched: f.matched,
              message: `[${scope}] ${f.message}`,
            });
          }

          for (const f of res.leadingOverrides) {
            issues.push({
              file: rel,
              line: f.line,
              matched: f.matched,
              message: `[${scope}] ${f.message}`,
            });
          }

          for (const f of res.dynamicFindings || []) {
            issues.push({
              file: rel,
              line: f.line,
              matched: f.matched,
              message: `[${scope}] ${f.message}`,
            });
          }
        }

        for (const e of res.explicitExceptions) {
          if (e.isTrivial) {
            issues.push({
              file: rel,
              line: e.line,
              matched: e.raw,
              message: `Trivial or missing ds-allow reason '${e.reason}'. Explicit, domain-specific explanation required (do not use generic reasons like 'marketing', 'custom', or 'looks better').`,
            });
          }
        }
      }
    }
  }

  scanScopedDir(pagesDir);
  const componentsDir = path.resolve('src/components');
  if (fs.existsSync(componentsDir)) {
    scanScopedDir(componentsDir);
  }
  return issues;
}
verifyPageTypographyConsumption(totalViolations);

// Phase 5: Verify Legacy Color Token Retirement
function verifyLegacyColorRetirement(issues = []) {
  const jsconfigPath = path.resolve('jsconfig.json');
  let excludedSet = new Set();
  if (fs.existsSync(jsconfigPath)) {
    try {
      const jsconfig = JSON.parse(fs.readFileSync(jsconfigPath, 'utf8'));
      (jsconfig.exclude || []).forEach((p) => {
        excludedSet.add(path.resolve(p).replace(/\\/g, '/'));
      });
    } catch (_) {}
  }

  const legacyRegex = /\b(bg-(?:muted|accent(?!-(?:coral|lilac|mint))|primary|secondary|card|background)|text-(?:muted-foreground|primary|secondary-foreground|card-foreground|foreground)|border-(?:border|input))\b/g;

  function scanDir(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanDir(full);
      } else if (entry.isFile() && (entry.name.endsWith('.jsx') || entry.name.endsWith('.tsx'))) {
        const norm = full.replace(/\\/g, '/');
        if (excludedSet.has(norm)) continue;

        const content = fs.readFileSync(full, 'utf8');
        const lines = content.split('\n');
        lines.forEach((line, idx) => {
          const trimmed = line.trim();
          if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return;
          const matches = line.match(legacyRegex);
          if (matches) {
            matches.forEach((m) => {
              if (
                (norm.endsWith('src/components/ui/button.jsx') ||
                  norm.endsWith('src/components/ui/badge.jsx') ||
                  norm.endsWith('src/components/patterns/StatusIndicator.jsx') ||
                  norm.endsWith('src/components/patterns/CountBadge.jsx')) &&
                (m === 'bg-secondary' || m === 'text-secondary-foreground')
              ) {
                // Approved Numis secondary primitive recipe
                return;
              }
              issues.push({
                file: path.relative(process.cwd(), full),
                line: idx + 1,
                matched: m,
                message: `Legacy shadcn color token '${m}' found in product code. Use canonical Yueora tokens (bg-surface-*, text-ink-*, border-line-*, bg-brand, bg-brand-soft, bg-neutral-muted, bg-neutral-hover) instead.`,
              });
            });
          }
        });
      }
    }
  }

  for (const dir of SCAN_DIRECTORIES) {
    scanDir(dir);
  }

  return issues;
}
verifyLegacyColorRetirement(totalViolations);

// Phase 6: Verify Brand-Soft vs Brand-Wash & Approved Numis Opacities
function verifyBrandSoftVsWashIntegrity(issues = []) {
  // Approved Numis reference opacities
  const APPROVED_NUMIS_OPACITIES = new Set(['5', '10', '20', '30', '40', '50', '60', '80', '90']);

  function scanDir(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanDir(full);
      } else if (entry.isFile() && (entry.name.endsWith('.jsx') || entry.name.endsWith('.tsx'))) {
        const content = fs.readFileSync(full, 'utf8');
        const lines = content.split('\n');
        const isPage = full.includes(path.sep + 'pages' + path.sep);
        lines.forEach((line, idx) => {
          const trimmed = line.trim();
          if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return;
          if (line.includes('ds-allow') || line.includes('ds-ignore')) return;
          const matches = line.match(/(?:hover:)?bg-brand\/(\d+)\b/g);
          if (matches) {
            matches.forEach((m) => {
              const opacityMatch = m.match(/\/(\d+)$/);
              const opacity = opacityMatch ? opacityMatch[1] : null;
              if (!opacity || !APPROVED_NUMIS_OPACITIES.has(opacity)) {
                issues.push({
                  file: path.relative(process.cwd(), full),
                  line: idx + 1,
                  matched: m,
                  message: `Unapproved brand opacity '${m}' found. Only approved Numis reference opacities (/5, /10, /20, /30, /40, /50, /60, /80, /90) are allowed.`,
                });
              } else if (isPage && !m.startsWith('hover:')) {
                issues.push({
                  file: path.relative(process.cwd(), full),
                  line: idx + 1,
                  matched: m,
                  message: `Static brand opacity '${m}' found in page JSX. Pages compose; use semantic tokens (bg-brand-soft for compact selection, bg-neutral-muted for quiet containers).`,
                });
              }
            });
          }
        });
      }
    }
  }

  for (const dir of SCAN_DIRECTORIES) {
    scanDir(dir);
  }

  return issues;
}
verifyBrandSoftVsWashIntegrity(totalViolations);

// Phase 7: Semantic Navigation, Selection & Surface Contract Verification
function verifyNavigationAndSurfaceContracts(issues = []) {
  // 1. SidebarNavItem: assert bg-nav-active or bg-brand-soft active and NO shadow
  const sidebarNavItemPath = path.resolve('src/components/app-shell/SidebarNavItem.jsx');
  if (fs.existsSync(sidebarNavItemPath)) {
    const code = fs.readFileSync(sidebarNavItemPath, 'utf8');
    if (!code.includes('bg-brand-soft') && !code.includes('bg-nav-active')) {
      issues.push({
        file: 'src/components/app-shell/SidebarNavItem.jsx',
        line: 1,
        matched: 'missing bg-brand-soft or bg-nav-active in SidebarNavItem',
        message: 'SidebarNavItem must use warm gold active navigation (bg-nav-active or bg-brand-soft).',
      });
    }
    if (code.includes('shadow-xs') || code.includes('shadow-sm') || code.includes('shadow-raised')) {
      issues.push({
        file: 'src/components/app-shell/SidebarNavItem.jsx',
        line: 1,
        matched: 'shadow in SidebarNavItem active state',
        message: 'SidebarNavItem active navigation state must be planar (no shadow-xs or shadow-sm).',
      });
    }
  }

  // 2. FoldersPopover: assert planar folder items and NO bg-brand-soft on wide folder rows
  const foldersPopoverPath = path.resolve('src/components/library/FoldersPopover.jsx');
  if (fs.existsSync(foldersPopoverPath)) {
    const code = fs.readFileSync(foldersPopoverPath, 'utf8');
    if (code.includes('bg-brand-soft')) {
      issues.push({
        file: 'src/components/library/FoldersPopover.jsx',
        line: 1,
        matched: 'bg-brand-soft in FoldersPopover folder row',
        message: 'Wide folder rows in FoldersPopover must use neutral active fill (bg-neutral-hover + text-brand indicator), never bg-brand-soft.',
      });
    }
    if (code.includes('shadow-xs') || code.includes('shadow-sm')) {
      issues.push({
        file: 'src/components/library/FoldersPopover.jsx',
        line: 1,
        matched: 'shadow in FoldersPopover folder item',
        message: 'FoldersPopover active items must be planar (no shadow-xs or shadow-sm).',
      });
    }
  }

  // 3. Settings.jsx: assert bg-brand-soft or bg-nav-active active and NO shadow on navigation tabs
  const settingsPath = path.resolve('src/pages/Settings.jsx');
  if (fs.existsSync(settingsPath)) {
    const code = fs.readFileSync(settingsPath, 'utf8');
    if (!code.includes('bg-brand-soft') && !code.includes('bg-nav-active')) {
      issues.push({
        file: 'src/pages/Settings.jsx',
        line: 1,
        matched: 'missing bg-brand-soft or bg-nav-active in Settings navigation',
        message: 'Settings navigation tabs must use warm gold active styling (bg-nav-active or bg-brand-soft).',
      });
    }
    if (code.includes('shadow-xs') || code.includes('shadow-sm')) {
      issues.push({
        file: 'src/pages/Settings.jsx',
        line: 1,
        matched: 'shadow in Settings navigation tabs',
        message: 'Settings navigation tabs must be planar (no shadow-xs).',
      });
    }
  }

  // 4. OptionGroup.jsx: assert NO bg-brand-soft (large selection rows use neutral hover + brand indicator)
  const optionGroupPath = path.resolve('src/components/practice/OptionGroup.jsx');
  if (fs.existsSync(optionGroupPath)) {
    const code = fs.readFileSync(optionGroupPath, 'utf8');
    if (code.includes('bg-brand-soft')) {
      issues.push({
        file: 'src/components/practice/OptionGroup.jsx',
        line: 1,
        matched: 'bg-brand-soft in OptionGroup',
        message: 'OptionGroup large selectable rows must not use bg-brand-soft; use neutral selection (bg-neutral-hover) + brand indicator.',
      });
    }
  }

  // 5. VirtualKeyboard.jsx: assert NO bg-brand-soft (sounding key is playback state)
  const virtualKeyboardPath = path.resolve('src/components/practice/VirtualKeyboard.jsx');
  if (fs.existsSync(virtualKeyboardPath)) {
    const code = fs.readFileSync(virtualKeyboardPath, 'utf8');
    if (code.includes('bg-brand-soft')) {
      issues.push({
        file: 'src/components/practice/VirtualKeyboard.jsx',
        line: 1,
        matched: 'bg-brand-soft in VirtualKeyboard',
        message: 'VirtualKeyboard sounding keys must not use bg-brand-soft; use playback state token (e.g. bg-practice-current/20).',
      });
    }
  }

  // 8. ChoiceCard.jsx: assert NO bg-brand-soft (ChoiceCard is a large card selection)
  const choiceCardPath = path.resolve('src/components/patterns/ChoiceCard.jsx');
  if (fs.existsSync(choiceCardPath)) {
    const code = fs.readFileSync(choiceCardPath, 'utf8');
    if (code.includes('bg-brand-soft')) {
      issues.push({
        file: 'src/components/patterns/ChoiceCard.jsx',
        line: 1,
        matched: 'bg-brand-soft in ChoiceCard',
        message: 'ChoiceCard is a large selection surface and must not use bg-brand-soft; use neutral selection (bg-neutral-hover) with brand indicator.',
      });
    }
  }

  // 9. tailwind.config.js: assert NO dead chart tokens and NO retired tokens
  const tailwindConfigPath = path.resolve('tailwind.config.js');
  if (fs.existsSync(tailwindConfigPath)) {
    const code = fs.readFileSync(tailwindConfigPath, 'utf8');
    if (code.includes('chart-1') || code.includes('chart:')) {
      issues.push({
        file: 'tailwind.config.js',
        line: 1,
        matched: 'dead chart tokens in tailwind.config.js',
        message: 'tailwind.config.js contains dead chart-* token mappings without canonical CSS variables or consumers.',
      });
    }
    const retiredTailwindTokens = ['wash:', 'washBorder:', 'washForeground:', 'paper-warm:', 'paper:', 'paper-edge:'];
    retiredTailwindTokens.forEach((tok) => {
      if (code.includes(tok)) {
        issues.push({
          file: 'tailwind.config.js',
          line: 1,
          matched: `retired token ${tok} in tailwind.config.js`,
          message: `tailwind.config.js must not define retired token '${tok}'.`,
        });
      }
    });
  }

  // 10. Landing.jsx top-level sections: assert NO banned full-width section surfaces
  const landingPath = path.resolve('src/pages/Landing.jsx');
  if (fs.existsSync(landingPath)) {
    const code = fs.readFileSync(landingPath, 'utf8');
    const sectionTags = code.match(/<(?:section|MarketingSection)[^>]*>/g) || [];
    const BANNED_SECTION_SURFACES = [
      'bg-brand-wash',
      'bg-surface-paper',
      'bg-surface-paper-warm',
      'bg-neutral-muted',
      'bg-brand',
    ];

    const APPROVED_MARKETING_TONES = new Set(['canvas', 'panel', 'brand', 'coral', 'lilac', 'mint']);
    sectionTags.forEach((tag) => {
      BANNED_SECTION_SURFACES.forEach((banned) => {
        const regex = new RegExp(`\\b${banned}(?:\\/\\d+)?\\b`);
        if (regex.test(tag)) {
          issues.push({
            file: 'src/pages/Landing.jsx',
            line: 1,
            matched: tag,
            message: `Landing top-level section contains raw/retired surface '${banned}'. Top-level marketing sections must use MarketingSection tone props instead of raw section utility fills.`,
          });
        }
      });
      const toneMatch = tag.match(/\btone\s*=\s*["']([^"']+)["']/);
      if (toneMatch && !APPROVED_MARKETING_TONES.has(toneMatch[1])) {
        issues.push({
          file: 'src/pages/Landing.jsx',
          line: 1,
          matched: tag,
          message: `Landing MarketingSection uses non-canonical tone '${toneMatch[1]}'. Must be one of: canvas, panel, brand, coral, lilac, mint.`,
        });
      }
    });
  }

  // 11. Retired tokens & visual exceptions: assert NO brand-wash, surface-paper, shadow-paper, or MusicPaper in ANY JSX file (Recursive, zero allowlist)
  const RETIRED_TOKENS_REGEX = /\b(MusicPaper|bg-brand-wash|border-brand-washBorder|bg-surface-paper-warm|bg-surface-paper|border-surface-paper-edge|shadow-paper|shadow-paper-hover|music-paper)\b/;

  function scanRetiredTokens(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanRetiredTokens(full);
      } else if (entry.isFile() && (entry.name.endsWith('.jsx') || entry.name.endsWith('.tsx'))) {
        const rel = path.normalize(path.relative(process.cwd(), full));
        const code = fs.readFileSync(full, 'utf8');
        const lines = code.split('\n');
        lines.forEach((line, idx) => {
          const trimmed = line.trim();
          if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return;
          const match = line.match(RETIRED_TOKENS_REGEX);
          if (match) {
            issues.push({
              file: rel,
              line: idx + 1,
              matched: match[0],
              message: `${rel} contains retired token/primitive '${match[0]}'. The Design System strictly enforces 3 canonical surfaces (canvas, panel, raised) with zero paper/notation visual exceptions. Use surface-panel or neutral-hover.`,
            });
          }
        });
      }
    }
  }
  for (const dir of SCAN_DIRECTORIES) {
    scanRetiredTokens(dir);
  }

  // 14. Standard AppPage usage on core overview and detail pages
  const OVERVIEW_PAGES = [
    'src/pages/Imports.jsx',
    'src/pages/Notifications.jsx',
    'src/pages/PracticeHistory.jsx',
    'src/pages/PracticeProgress.jsx',
    'src/pages/PracticeSummary.jsx',
    'src/pages/Settings.jsx',
    'src/pages/Help.jsx',
    'src/pages/Pricing.jsx',
    'src/pages/About.jsx',
  ];
  OVERVIEW_PAGES.forEach((rel) => {
    const p = path.resolve(rel);
    if (fs.existsSync(p)) {
      const code = fs.readFileSync(p, 'utf8');
      if (!code.includes('<AppPage') || !code.includes("from '@/components/patterns/AppPage'")) {
        issues.push({
          file: rel,
          line: 1,
          matched: 'Missing AppPage container',
          message: `${rel} must consume <AppPage> primitive for unified page structure and width.`,
        });
      }
    }
  });

  // 15. Planar Controls & Documentation Contracts (Button, IconButton, docs)
  const buttonPath = path.resolve('src/components/ui/button.jsx');
  if (fs.existsSync(buttonPath)) {
    const code = fs.readFileSync(buttonPath, 'utf8');
    if (/secondary:\s*"[^"]*shadow-xs/.test(code) || /outline:\s*"[^"]*shadow-xs/.test(code)) {
      issues.push({
        file: 'src/components/ui/button.jsx',
        line: 1,
        matched: 'shadow-xs in secondary/outline button',
        message: 'Button secondary and outline variants must be planar (no shadow-xs).',
      });
    }
  }

  const iconButtonPath = path.resolve('src/components/ui/icon-button.jsx');
  if (fs.existsSync(iconButtonPath)) {
    const code = fs.readFileSync(iconButtonPath, 'utf8');
    if (/outline:\s*'[^']*shadow-xs/.test(code) || /active:\s*\{[^}]*shadow-xs/.test(code)) {
      issues.push({
        file: 'src/components/ui/icon-button.jsx',
        line: 1,
        matched: 'shadow-xs in icon-button outline/active',
        message: 'IconButton outline and active variants must be planar (no shadow-xs).',
      });
    }
    if (code.includes('surface:')) {
      issues.push({
        file: 'src/components/ui/icon-button.jsx',
        line: 1,
        matched: 'surface in icon-button',
        message: 'IconButton surface variant is retired. Use tone="outline" instead.',
      });
    }
  }

  const dsDocPath = path.resolve('docs/design-system.md');
  if (fs.existsSync(dsDocPath)) {
    const code = fs.readFileSync(dsDocPath, 'utf8');
    if (code.includes('tone="surface"') || code.includes("tone='surface'")) {
      issues.push({
        file: 'docs/design-system.md',
        line: 1,
        matched: 'tone="surface" in docs/design-system.md',
        message: 'docs/design-system.md must not reference retired IconButton tone="surface".',
      });
    }
  }

  const tabsPath = path.resolve('src/components/ui/tabs.jsx');
  if (fs.existsSync(tabsPath)) {
    const code = fs.readFileSync(tabsPath, 'utf8');
    if (code.includes('shadow-xs')) {
      issues.push({
        file: 'src/components/ui/tabs.jsx',
        line: 1,
        matched: 'shadow-xs in tabs.jsx',
        message: 'TabsTrigger active state must be planar (no shadow-xs).',
      });
    }
  }

  const publicHeaderPath = path.resolve('src/components/public/PublicHeader.jsx');
  if (fs.existsSync(publicHeaderPath)) {
    const code = fs.readFileSync(publicHeaderPath, 'utf8');
    if (code.includes('shadow-xs')) {
      issues.push({
        file: 'src/components/public/PublicHeader.jsx',
        line: 1,
        matched: 'shadow-xs in PublicHeader.jsx',
        message: 'PublicHeader sticky shell must be planar (no shadow-xs).',
      });
    }
  }

  // 15c. Surface Interactive Model Simplification Guard
  // Scan across src/pages and src/components for any non-boolean interactive props on Surface
  function scanSurfaceInteractiveVariants(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanSurfaceInteractiveVariants(full);
      } else if (entry.isFile() && (entry.name.endsWith('.jsx') || entry.name.endsWith('.tsx'))) {
        const rel = path.normalize(path.relative(process.cwd(), full));
        const code = fs.readFileSync(full, 'utf8');
        const lines = code.split('\n');
        lines.forEach((line, idx) => {
          const trimmed = line.trim();
          if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return;
          const match = line.match(/\binteractive=(?:["']([^"']+)["']|\{["']([^"']+)["']\})/);
          if (match) {
            const val = match[1] || match[2];
            if (val !== 'true' && val !== 'false') {
              issues.push({
                file: rel,
                line: idx + 1,
                matched: `interactive="${val}"`,
                message: `${rel}:${idx + 1} <Surface> interactive prop must be a simple boolean. Custom card variant "${val}" is prohibited.`,
              });
            }
          }
        });
      }
    }
  }
  for (const dir of SCAN_DIRECTORIES) {
    scanSurfaceInteractiveVariants(dir);
  }

  // 16. Neutral Active Shadow Guard (Rule 25)
  // Recursive scan across src/pages and src/components: bg-neutral-muted must NEVER pair with shadow-xs or shadow-sm
  function scanNeutralActiveShadow(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanNeutralActiveShadow(full);
      } else if (entry.isFile() && (entry.name.endsWith('.jsx') || entry.name.endsWith('.tsx'))) {
        const rel = path.normalize(path.relative(process.cwd(), full));
        const code = fs.readFileSync(full, 'utf8');
        const lines = code.split('\n');
        lines.forEach((line, idx) => {
          const trimmed = line.trim();
          if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return;
          if (line.includes('ds-allow') || line.includes('ds-ignore')) return;
          if (line.includes('bg-neutral-muted') && (line.includes('shadow-xs') || line.includes('shadow-sm'))) {
            issues.push({
              file: rel,
              line: idx + 1,
              matched: 'bg-neutral-muted with shadow',
              message: `${rel}:${idx + 1} Neutral active state (bg-neutral-muted) must be strictly planar (no shadow-xs or shadow-sm).`,
            });
          }
        });
      }
    }
  }
  for (const dir of SCAN_DIRECTORIES) {
    scanNeutralActiveShadow(dir);
  }

  // 17. Standard Panel Shadow Allowlist (Rule 27)
  // Content panels, sections, headers, and list containers must be flat by default.
  // shadow-xs is restricted strictly to primary action primitives and core form controls.
  const ALLOWED_SHADOW_XS_FILES = new Set([
    // Primary / danger CTA action primitives
    path.normalize('src/components/ui/button.jsx'),
    path.normalize('src/components/ui/icon-button.jsx'),
    // Core form controls with subtle affordance
    path.normalize('src/components/ui/checkbox.jsx'),
    path.normalize('src/components/ui/input.jsx'),
    path.normalize('src/components/ui/input-otp.jsx'),
    path.normalize('src/components/ui/radio-group.jsx'),
    path.normalize('src/components/ui/select.jsx'),
    path.normalize('src/components/ui/slider.jsx'),
    path.normalize('src/components/ui/switch.jsx'),
    path.normalize('src/components/ui/textarea.jsx'),
  ]);

  function scanStandardPanelShadows(dir) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanStandardPanelShadows(full);
      } else if (entry.isFile() && (entry.name.endsWith('.jsx') || entry.name.endsWith('.tsx'))) {
        const rel = path.normalize(path.relative(process.cwd(), full));
        if (ALLOWED_SHADOW_XS_FILES.has(rel)) continue;
        const code = fs.readFileSync(full, 'utf8');
        const lines = code.split('\n');
        lines.forEach((line, idx) => {
          const trimmed = line.trim();
          if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return;
          if (line.includes('ds-allow') || line.includes('ds-ignore')) return;
          if (line.includes('shadow-xs') && !line.includes('drop-shadow-xs')) {
            issues.push({
              file: rel,
              line: idx + 1,
              matched: 'shadow-xs on standard panel/page element',
              message: `${rel}:${idx + 1} Standard panels, cards, and page elements must be planar. shadow-xs is restricted to approved action CTAs and form control primitives in ALLOWED_SHADOW_XS_FILES.`,
            });
          }
        });
      }
    }
  }
  for (const dir of SCAN_DIRECTORIES) {
    scanStandardPanelShadows(dir);
  }

  // 16. Surface component API governance (only panel, canvas, raised, and boolean interactive)
  const surfacePath = path.resolve('src/components/patterns/Surface.jsx');
  if (fs.existsSync(surfacePath)) {
    const code = fs.readFileSync(surfacePath, 'utf8');
    if (code.includes("tone: 'paper'") || code.includes("elevation: 'paper'") || code.includes("border: 'paper'") || code.includes("tone === 'paper'") || code.includes("elevation === 'paper'")) {
      issues.push({
        file: 'src/components/patterns/Surface.jsx',
        line: 1,
        matched: 'paper in Surface.jsx CVA',
        message: 'Surface component only supports canonical tones (panel, canvas, raised). Paper tokens are retired.',
      });
    }
    if (code.includes("'static-card'") || code.includes("'card'") || code.includes("'row'") || code.includes("'quiet'")) {
      issues.push({
        file: 'src/components/patterns/Surface.jsx',
        line: 1,
        matched: 'variant proliferation in Surface.jsx',
        message: 'Surface interactive variants must be simplified to boolean true/false. Custom card/row/quiet variants are prohibited.',
      });
    }
    if (code.includes('shadow-card-hover')) {
      issues.push({
        file: 'src/components/patterns/Surface.jsx',
        line: 1,
        matched: 'shadow-card-hover in Surface.jsx',
        message: 'Surface must not reference retired shadow-card-hover token.',
      });
    }

    // Verify non-actionable Practice StatCards have no interactive prop on Surface
    const practiceStatCardPath = path.resolve('src/components/practice/PracticeStatCard.jsx');
    if (fs.existsSync(practiceStatCardPath)) {
      const pscCode = fs.readFileSync(practiceStatCardPath, 'utf8');
      if (/<Surface[^>]*\binteractive\b/.test(pscCode)) {
        issues.push({
          file: 'src/components/practice/PracticeStatCard.jsx',
          line: 1,
          matched: 'interactive on Surface in PracticeStatCard',
          message: 'PracticeStatCard must not pass interactive to Surface. Non-actionable metric cards must own their hover grammar directly.',
        });
      }
    }

    const practiceHubPath = path.resolve('src/pages/PracticeHub.jsx');
    if (fs.existsSync(practiceHubPath)) {
      const phCode = fs.readFileSync(practiceHubPath, 'utf8');
      if (phCode.includes('interactive className="flex items-start justify-between" data-qa="practice-stat-card"')) {
        issues.push({
          file: 'src/pages/PracticeHub.jsx',
          line: 1,
          matched: 'interactive on non-actionable practice stat card',
          message: 'Non-actionable PracticeHub StatCards must not use interactive prop.',
        });
      }
    }
  }

  // 17. Documentation & AGENTS Truth Sync
  const agentsPath = path.resolve('AGENTS.md');
  if (fs.existsSync(agentsPath)) {
    const code = fs.readFileSync(agentsPath, 'utf8');
    const forbiddenAgentsPatterns = [
      'tone="panel|paper',
      'tone="paper"',
      'elevation="paper"',
      'border="paper"',
      '#98661B',
      '#98661b',
      '36 70% 35%',
      'brand-fill',
      'primitive-gold-700',
      'primitive-gold-600',
      'primitive-gold-800',
      'active:scale-[0.98]',
      'border-brand bg-neutral-muted text-ink-primary',
      'hover:-translate-y-1 hover:border-brand/40 hover:shadow-raised',
      'All 39 authorized recipes',
      'All 40 authorized recipes',
      'All 57 authorized recipes',
    ];
    forbiddenAgentsPatterns.forEach((p) => {
      if (code.includes(p)) {
        issues.push({
          file: 'AGENTS.md',
          line: 1,
          matched: p,
          message: `AGENTS.md exposes deprecated token or API '${p}'.`,
        });
      }
    });
  }

  const dsDocsPath = path.resolve('docs/design-system.md');
  if (fs.existsSync(dsDocsPath)) {
    const code = fs.readFileSync(dsDocsPath, 'utf8');
    const forbiddenDocsPatterns = [
      'elevation="paper"',
      'tone="paper"',
      'border="paper"',
      'secondary action with paper surface',
      '#98661B',
      '#98661b',
      '36 70% 35%',
      'brand-fill',
      'primitive-gold-700',
      'primitive-gold-600',
      'primitive-gold-800',
      'active:scale-[0.98]',
      'border-brand bg-neutral-muted text-ink-primary',
      'Inputs and Selects consume `h-control-lg`',
      'rounded-control` (12px)',
      'hover:-translate-y-0.5',
      'Navigation items and segmented controls use canonical neutral active states',
      'tactile card with lift',
    ];
    forbiddenDocsPatterns.forEach((p) => {
      if (code.includes(p)) {
        issues.push({
          file: 'docs/design-system.md',
          line: 1,
          matched: p,
          message: `docs/design-system.md mentions deprecated API or phrase '${p}'.`,
        });
      }
    });
  }

  return issues;
}
function verifyRenderingCodeTokens(issues = []) {
  const RENDERING_DIR = path.resolve('src/lib');
  if (!fs.existsSync(RENDERING_DIR)) return issues;

  const RENDERING_SIGNALS = [
    "getContext('2d')",
    'getContext("2d")',
    "createElement('canvas')",
    'createElement("canvas")',
    'createRoot',
    'XMLSerializer',
  ];

  const RAW_COLOR_REGEX = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;

  function scanRenderingDir(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanRenderingDir(full);
      } else if (entry.isFile() && /\.(js|jsx|ts|tsx)$/.test(entry.name)) {
        const code = fs.readFileSync(full, 'utf8');

        // Dynamically detect rendering modules without hardcoding specific filenames
        const isRenderingModule = RENDERING_SIGNALS.some((sig) => code.includes(sig));
        if (!isRenderingModule) continue;

        // Invariant 1: No duplicated token tables (e.g. hardcoded HSL mappings)
        if (/const\s+TOKENS\s*=\s*\{/.test(code) || /--foreground:\s*['"]\d+/.test(code)) {
          issues.push({
            file: path.relative(process.cwd(), full),
            line: 1,
            matched: 'hardcoded TOKENS map',
            message: 'Rendering code must not maintain a duplicate token map; resolve canonical CSS custom properties via resolveSemanticColor() or resolveRequiredSvgTokens().',
          });
        }

        // Invariant 2: No unannotated raw color literals (requires explicit // ds-allow: <reason>)
        const lines = code.split('\n');
        lines.forEach((line, idx) => {
          const trimmed = line.trim();
          if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
            if (/ds-allow:\s*\S+/.test(line)) return;
          }
          if (/ds-allow:\s*\S+/.test(line)) return;

          const matches = line.match(RAW_COLOR_REGEX);
          if (matches) {
            matches.forEach((m) => {
              issues.push({
                file: path.relative(process.cwd(), full),
                line: idx + 1,
                matched: m,
                message: `Unannotated raw color literal '${m}' found in rendering module. Resolve canonical token via resolveSemanticColor(), or annotate intentional output-specific color with '// ds-allow: <reason>'.`,
              });
            });
          }
        });
      }
    }
  }

  scanRenderingDir(RENDERING_DIR);
  return issues;
}

// Phase 9: Verify Button Semantic API & Page Appearance Ownership (Visual Freedom Contraction)
function verifyVisualFreedomContraction(issues = []) {
  const PAGES_DIR = path.resolve('src/pages');
  const SRC_DIR = path.resolve('src');

  // 1. Button API Invariants across all src files (.js, .jsx, .ts, .tsx):
  // - Ban legacy variant= attribute on Button (only intent is supported)
  // - Ban legacy variant aliases (variant="default|outline|ghost|destructive")
  // - Ban legacy button sizes (size="hero" or size="default")
  // - Ban stale hero documentation / preview references
  function scanButtonApi(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules' && entry.name !== '.git' && entry.name !== 'dist') {
          scanButtonApi(full);
        }
      } else if (entry.isFile() && /\.(jsx?|tsx?)$/.test(entry.name)) {
        const code = fs.readFileSync(full, 'utf8');
        const rel = path.relative(process.cwd(), full);

        const btnVariantMatches = code.matchAll(/<Button\b[^>]*\bvariant\s*=/g);
        for (const m of btnVariantMatches) {
          const line = code.slice(0, m.index).split('\n').length;
          issues.push({
            file: rel,
            line,
            matched: 'variant=',
            message: `Legacy Button 'variant' prop is retired. Use semantic 'intent' prop (primary, secondary, quiet, danger, subtle, link).`,
          });
        }

        const btnSizeMatches = code.matchAll(/<Button\b[^>]*\bsize=["'](hero|default)["']/g);
        for (const m of btnSizeMatches) {
          const line = code.slice(0, m.index).split('\n').length;
          issues.push({
            file: rel,
            line,
            matched: m[0],
            message: `Legacy Button size '${m[1]}' is retired. Button sizes are strictly canonical: 'xs', 'sm', 'md', 'lg', 'xl'.`,
          });
        }

        const staleHeroMatches = code.matchAll(/(?:hero:\s*52px|Size Hero)/gi);
        for (const m of staleHeroMatches) {
          const line = code.slice(0, m.index).split('\n').length;
          issues.push({
            file: rel,
            line,
            matched: m[0],
            message: `Stale 'hero 52px' reference detected. Button sizes are strictly canonical: 'xs' (28px), 'sm' (32px), 'md' (36px), 'lg' (40px), 'xl' (44px).`,
          });
        }
      }
    }
  }
  scanButtonApi(SRC_DIR);

  // 2. Comprehensive Page Appearance Ownership via AST-based Appearance Guard
  // Covers .js, .jsx, .ts, .tsx across src/pages/**
  // Enforces:
  // - Zero generic/arbitrary radii
  // - Zero direct shadow-overlay / shadow-raised on non-primitive elements
  // - Zero physical colors (bg-white/black)
  // - Zero Button / IconButton appearance overrides
  // - Zero DialogContent / DropdownMenuContent appearance overrides
  // - Unconditional enforcement (no ds-allow bypass for appearance rules)
  function scanPages(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanPages(full);
      } else if (entry.isFile() && /\.(jsx?|tsx?)$/.test(entry.name)) {
        const code = fs.readFileSync(full, 'utf8');
        const rel = path.relative(process.cwd(), full);
        const fileIssues = scanPageAppearanceContent(code, rel);
        issues.push(...fileIssues);
      }
    }
  }
  if (fs.existsSync(PAGES_DIR)) {
    scanPages(PAGES_DIR);
  }

  // 3. Shared Component Consumer Protection across src/components/**
  // Ensures non-owner feature/domain components obey Protected Primitive ownership
  // (Overlay padding/composition, Button/IconButton/Switcher composition, Surface/Badge ownership).
  const COMPONENTS_DIR = path.resolve('src/components');
  function scanComponentConsumers(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scanComponentConsumers(full);
      } else if (entry.isFile() && /\.(jsx?|tsx?)$/.test(entry.name)) {
        const code = fs.readFileSync(full, 'utf8');
        const rel = path.relative(process.cwd(), full);
        const fileIssues = scanComponentConsumerAppearance(code, rel);
        issues.push(...fileIssues);
      }
    }
  }
  if (fs.existsSync(COMPONENTS_DIR)) {
    scanComponentConsumers(COMPONENTS_DIR);
  }

  return issues;
}

let totalColorProvenanceFilesCount = 0;
function verifyCodebaseColorProvenance(issues = []) {
  const SRC_DIR = path.resolve('src');
  function scan(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        scan(full);
      } else if (entry.isFile() && /\.(jsx?|tsx?|css|html)$/.test(entry.name)) {
        totalColorProvenanceFilesCount++;
        const code = fs.readFileSync(full, 'utf8');
        const rel = path.relative(process.cwd(), full);
        const fileIssues = scanColorProvenanceContent(code, rel);
        issues.push(...fileIssues);
      }
    }
  }
  if (fs.existsSync(SRC_DIR)) {
    scan(SRC_DIR);
  }
  return issues;
}

export function verifyAriaInvalidPriority(issues = [], overrides = {}) {
  const TARGETS = [
    { file: 'src/components/ui/input.jsx', component: 'Input', tag: '<input' },
    { file: 'src/components/ui/textarea.jsx', component: 'Textarea', tag: '<textarea' },
    { file: 'src/components/ui/select.jsx', component: 'SelectTrigger', tag: '<SelectPrimitive.Trigger' },
    { file: 'src/components/ui/select.jsx', component: 'NativeSelect', tag: '<select' },
  ];

  for (const { file, component, tag } of TARGETS) {
    const content = overrides[file] !== undefined
      ? overrides[file]
      : fs.existsSync(path.resolve(file))
        ? fs.readFileSync(path.resolve(file), 'utf8')
        : null;
    if (!content) continue;
    const compMatch = content.match(new RegExp(`const\\s+${component}\\s*=\\s*React\\.forwardRef\\(([\\s\\S]*?)\\n\\s*const\\s+|const\\s+${component}\\s*=\\s*React\\.forwardRef\\(([\\s\\S]*)`));
    const block = compMatch ? (compMatch[1] || compMatch[2]) : content;
    const hasDestructuredAria = /'aria-invalid'\s*:\s*ariaInvalid[\s\S]*?\.\.\.props/.test(block);
    const ariaAfterSpread = new RegExp(`${tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?\\{\\.\\.\\.props\\}[\\s\\S]*?aria-invalid=\\{hasError\\s*\\?\\s*true\\s*:\\s*ariaInvalid\\}`).test(block);
    const hasDuplicateAria = (block.match(/\baria-invalid=/g) || []).length > 1;
    if (!hasDestructuredAria || !ariaAfterSpread || hasDuplicateAria) {
      issues.push({
        file,
        line: 1,
        matched: `${component} aria-invalid`,
        message: `${component} in ${file} must destructure 'aria-invalid': ariaInvalid before ...props and set aria-invalid={hasError ? true : ariaInvalid} after {...props} with zero duplicate attributes.`,
      });
    }
  }
  return issues;
}

export function verifyBatch1FormPrimitives(issues = [], overrides = {}) {
  const BATCH1_CHECKS = [
    {
      file: 'src/components/ui/input.jsx',
      required: ['h-control-xl', 'md:h-control-md', 'border-line-control', 'shadow-control', 'focus-visible:ring-brand'],
      forbidden: ['border-input', 'ring-ring', 'bg-background'],
    },
    {
      file: 'src/components/ui/textarea.jsx',
      required: ['border-line-control', 'shadow-control', 'focus-visible:ring-brand', 'hasError'],
      forbidden: ['border-input', 'ring-ring', 'bg-background'],
    },
    {
      file: 'src/components/ui/select.jsx',
      required: ['h-control-xl', 'md:h-control-md', 'min-h-control-xl', 'border-line-control', 'shadow-control', 'focus-visible:ring-brand', 'focus:bg-neutral-hover'],
      forbidden: ['border-input', 'ring-ring', 'bg-background', 'focus:bg-brand-soft'],
    },
    {
      file: 'src/components/ui/switch.jsx',
      required: ['bg-control-track', 'bg-brand', 'shadow-control', 'focus-visible:ring-brand'],
      forbidden: ['bg-input', 'ring-ring', 'ring-offset-background'],
    },
    {
      file: 'src/components/ui/checkbox.jsx',
      required: ['border-line-control', 'border-brand', 'shadow-control', 'focus-visible:ring-brand'],
      forbidden: ['border-input', 'ring-ring', 'bg-accent'],
    },
    {
      file: 'src/components/ui/radio-group.jsx',
      required: ['border-line-control', 'border-brand', 'shadow-control', 'focus-visible:ring-brand'],
      forbidden: ['border-input', 'ring-ring', 'bg-accent'],
    },
  ];

  BATCH1_CHECKS.forEach(({ file, required, forbidden }) => {
    const content = overrides[file] !== undefined
      ? overrides[file]
      : fs.existsSync(path.resolve(file))
        ? fs.readFileSync(path.resolve(file), 'utf8')
        : null;
    if (content === null) {
      issues.push({ file, line: 1, matched: 'Missing primitive', message: `Primitive file ${file} does not exist.` });
      return;
    }
    required.forEach((tok) => {
      if (!content.includes(tok)) {
        issues.push({ file, line: 1, matched: `Missing ${tok}`, message: `Batch 1 form primitive ${file} must consume unified Yueora token '${tok}'.` });
      }
    });
    forbidden.forEach((tok) => {
      const re = new RegExp(`(?<![a-zA-Z0-9_-])${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-zA-Z0-9_-])`);
      if (re.test(content)) {
        issues.push({ file, line: 1, matched: tok, message: `Batch 1 form primitive ${file} must not consume retired/legacy token '${tok}'.` });
      }
    });
  });

  verifyAriaInvalidPriority(issues, overrides);
  return issues;
}

const IS_MAIN_MODULE = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

function runAllChecks() {
  verifyNavigationAndSurfaceContracts(totalViolations);
  verifyContrastIntegrity(totalViolations);
  verifyBatch1FormPrimitives(totalViolations);
  verifyRenderingCodeTokens(totalViolations);
  verifyVisualFreedomContraction(totalViolations);
  verifyCodebaseColorProvenance(totalViolations);

  // Verify Authorized Visual Recipes (Numis-reference + Yueora-native) and 100% Component Provenance Coverage
  const recipeViolations = verifyVisualRecipes();
  totalViolations.push(...recipeViolations);
  const coverageViolations = verifyComponentProvenanceCoverage();
  totalViolations.push(...coverageViolations);

  if (totalViolations.length === 0) {
    console.log('✅ Design System integrity checks passed.');
    console.log(`   - Verified ${REQUIRED_TYPOGRAPHY.length} semantic typography roles in src/index.css`);
    console.log(`   - Verified ${Object.keys(YUEORA_SEMANTIC_COLOR_ALIASES).length} Yueora Foundations color tokens, ${Object.keys(YUEORA_COMPATIBILITY_COLOR_ALIASES).length} compatibility aliases, and ${Object.keys(ELEVATION_SHADOW_TOKENS).length} elevation shadow tokens in src/index.css`);
    console.log(`   - Verified full codebase color provenance & token contracts across ${totalColorProvenanceFilesCount} files in src/ (zero unknown physical colors)`);
    console.log(`   - Verified ${REQUIRED_SURFACE_AND_BRAND_TOKENS.length} canonical surface/brand tokens in src/index.css`);
    console.log(`   - Verified ${CANONICAL_CONTROL_TOKENS.length} canonical control tokens & ${REQUIRED_CONTROL_UTILITIES.length} utilities`);
    console.log(`   - Verified ${CANONICAL_ICON_TOKENS.length} canonical icon tokens & ${REQUIRED_ICON_UTILITIES.length} utilities`);
    console.log(`   - Verified primitive token consumption contracts (Button, IconButton, Input, SearchTrigger, ChoiceCard)`);
    console.log(`   - Verified document landmark integrity (AppShell/PublicShell own main, AppPage does not nest main)`);
    console.log(`   - Verified jsconfig exclusion integrity (zero excluded UI primitives imported by application)`);
    console.log(`   - Verified legacy color token retirement (zero legacy tokens in application pages or active primitives)`);
    console.log(`   - Verified zero direct primitive-* token utilities consumed in application JSX`);
    console.log(`   - Verified brand-soft vs brand-wash integrity (zero arbitrary bg-brand/opacity in application code)`);
    console.log(`   - Verified prohibited brand-soft contexts in named shared components (ChoiceCard, OptionGroup, VirtualKeyboard, SidebarNavItem, LibrarySubRail, Settings)`);
    console.log(`   - Verified zero dead chart-* tokens and zero retired tokens in tailwind.config.js`);
    console.log(`   - Verified planar navigation active states and planar secondary/outline buttons (Button, IconButton, Sidebar, Library, Performances, Pricing, Preview)`);
    console.log(`   - Verified planar shell & tab triggers (TabsTrigger, PublicHeader)`);
    console.log(`   - Verified Neutral Active Shadow Guard (zero bg-neutral-muted with shadow across all pages and components)`);
    console.log(`   - Verified Standard Panel planar standard & planar controls (buttons, inputs, and standard panels are flat by default)`);
    console.log(`   - Verified planar container integrity across core application pages (Notifications, Imports, About, Help, Library, DesignSystemPreview)`);
    console.log(`   - Verified Surface API simplification (zero paper tone/elevation in Surface component or consumers)`);
    console.log(`   - Verified retired paper tokens & MusicPaper completely removed from product code (zero exceptions)`);
    console.log(`   - Verified zero DialogTitle typography overrides & zero conflicting font-size overrides on semantic typography`);
    console.log('   - Verified Page Typography Ownership & Consumption (zero raw font-size, font-display, uppercase, or tracking across all pages in src/pages)');
    console.log(`   - Verified Button Semantic API & Visual Freedom Contraction (zero variant= props, zero legacy aliases, zero hero/default sizes)`);
    console.log(`   - Verified Page Appearance Ownership (zero arbitrary/generic radii, zero arbitrary/generic shadows, zero raw physical colors in src/pages)`);
    console.log(`   - Verified Button Visual Ownership Guard (zero button appearance overrides in page JSX)`);
    console.log(`   - Verified documentation and AI instruction truth sync (AGENTS.md & docs/design-system.md)`);
    console.log(`   - Verified zero banned full-width Landing surfaces`);
    console.log(`   - Verified retired tokens permanently removed and forbidden from product code`);
    console.log(`   - Verified standard AppPage adoption on core overview and detail pages`);
    console.log(`   - Verified visual-rendering token invariant across application rendering modules (src/lib)`);
    console.log(`   - Verified ${YUEORA_AUTHORIZED_RECIPES.length} authorized visual recipes (${YUEORA_NUMIS_RECIPES.length} numis-reference, ${YUEORA_NATIVE_RECIPES.length} yueora-native) and ${Object.keys(COMPONENT_PROVENANCE_INDEX).length} registered components (100% coverage)`);
    console.log('   - Verified Page Native Interactive Guard (zero raw button, select, textarea, or visible input in src/pages)');
    console.log(`   - Verified WCAG AA contrast integrity: all ${WCAG_AA_PASSING_PAIRS.length} text & UI boundary pairs pass >= 4.5:1 / >= 3.0:1 cleanly`);
    console.log(`   - Scanned ${scannedFilesCount} JSX files across ${SCAN_DIRECTORIES.length} root directories\n`);
    process.exit(0);
  } else {
    console.error(`⚠️ Found ${totalViolations.length} Design System violations:\n`);
    totalViolations.forEach((v) => {
      console.error(`  ${v.file}:${v.line} - [${v.matched}] ${v.message}`);
    });
    console.error('\nPlease resolve these violations by adhering to canonical tokens and primitives.\n');
    process.exit(1);
  }
}

if (IS_MAIN_MODULE) {
  runAllChecks();
}
