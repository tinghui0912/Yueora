import fs from 'node:fs';
import path from 'node:path';
import parser from '@babel/parser';
import traverseModule from '@babel/traverse';

const traverse = traverseModule.default || traverseModule;

export const SEMANTIC_ROLES = [
  'type-hero-title',
  'type-marketing-title',
  'type-eyebrow',
  'type-editorial-quote',
  'type-marketing-body',
  'type-display',
  'type-page-title',
  'type-section-title',
  'type-subsection',
  'type-body',
  'type-body-small',
  'type-label',
  'type-caption',
  'type-metadata',
  'type-metric',
  'type-detail',
  'type-workspace-title',
  'type-stat-label',
  'type-panel-title',
  'type-mobile-nav',
];

export const RAW_TEXT_REGEX = /\btext-(?:(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl)\b|\[\d+px\])/g;
export const FONT_DISPLAY_REGEX = /\bfont-display\b/g;
export const RAW_UPPERCASE_REGEX = /\buppercase\b/g;
export const RAW_TRACKING_REGEX = /\btracking-(?:(?:wide|wider|widest)\b|\[[^\]]+\])/g;
export const REDUNDANT_CAPTION_REGEX = /\b(?:(?:font-semibold|uppercase)\b|tracking-(?:(?:wide|wider|widest)\b|\[0\.2em\]))/g;
export const LEADING_OVERRIDE_REGEX = /\bleading-(?:(?:none|tight|snug|normal|relaxed|loose)\b|\[[^\]]+\])/g;
export const SEMANTIC_TYPE_REGEX = new RegExp(`\\b(${SEMANTIC_ROLES.join('|')})\\b`, 'g');

export const TRIVIAL_REASONS = /^(?:marketing|custom|looks better|test|override)$/i;

export const PRIMITIVE_TYPOGRAPHY_OWNERS = [
  /components\/ui\/(?:button|icon-button|badge|input|textarea|label|select|dialog|dropdown-menu|sheet|popover|tooltip|command|toggle|toast|tabs)\.jsx$/,
  /components\/patterns\/(?:SegmentedControl|EmptyState)\.jsx$/,
  /components\/practice\/PracticeQuickLink\.jsx$/,
];

export const VISUAL_MOCKUP_TYPOGRAPHY_PATHS = [
  /components\/(?:visuals|brand)\//,
];

/**
 * Classifies a file into its Design System typography governance scope.
 * @param {string} filePath
 * @returns {'page-consumer' | 'component-consumer' | 'primitive-owner' | 'visual-mockup'}
 */
export function classifyTypographyScope(filePath) {
  const norm = String(filePath || '').replace(/\\/g, '/');
  if (/(?:^|\/)src\/pages\//.test(norm) || norm.startsWith('pages/')) {
    return 'page-consumer';
  }
  if (PRIMITIVE_TYPOGRAPHY_OWNERS.some((rx) => rx.test(norm))) {
    return 'primitive-owner';
  }
  if (VISUAL_MOCKUP_TYPOGRAPHY_PATHS.some((rx) => rx.test(norm))) {
    return 'visual-mockup';
  }
  return 'component-consumer';
}

function unwrapTsAndParens(node) {
  let curr = node;
  while (
    curr &&
    (curr.type === 'TSAsExpression' ||
      curr.type === 'TSTypeAssertion' ||
      curr.type === 'TSNonNullExpression' ||
      curr.type === 'ParenthesizedExpression')
  ) {
    curr = curr.expression;
  }
  return curr;
}

function findBindingInScope(startScope, name) {
  let curr = startScope;
  while (curr) {
    if (curr.bindings && Object.prototype.hasOwnProperty.call(curr.bindings, name)) {
      return curr.bindings[name];
    }
    curr = curr.parent;
  }
  return null;
}

function isCvaCallee(node) {
  const unwrapped = unwrapTsAndParens(node);
  return Boolean(unwrapped && unwrapped.type === 'Identifier' && unwrapped.name === 'cva');
}

function resolveIdentifierToCvaCall(idNode, scope, seen = new Set()) {
  if (!idNode || idNode.type !== 'Identifier') return null;
  const binding = findBindingInScope(scope, idNode.name);
  if (!binding || binding.kind !== 'const' || !binding.path?.node?.init) return null;
  if (seen.has(binding)) return null;
  seen.add(binding);
  const init = unwrapTsAndParens(binding.path.node.init);
  if (init?.type === 'CallExpression' && isCvaCallee(init.callee)) {
    return { callNode: init, scope: binding.scope };
  }
  if (init?.type === 'Identifier') {
    return resolveIdentifierToCvaCall(init, binding.scope, seen);
  }
  return null;
}

function collectObjectProperties(objExpr, ctx, outProps, outDynamic) {
  for (const prop of objExpr.properties) {
    if (prop.type === 'ObjectProperty' || prop.type === 'Property') {
      outProps.push(prop);
    } else if (prop.type === 'SpreadElement') {
      outDynamic.push('object spread');
    }
  }
}

function resolveStaticObjects(node, scope, seen = new Set()) {
  const n = unwrapTsAndParens(node);
  if (!n) return null;
  if (n.type === 'ObjectExpression') {
    return [{ objNode: n, scope }];
  }
  if (n.type === 'Identifier') {
    const binding = findBindingInScope(scope, n.name);
    if (!binding || binding.kind !== 'const' || !binding.path?.node?.init || seen.has(binding)) {
      return null;
    }
    seen.add(binding);
    const res = resolveStaticObjects(binding.path.node.init, binding.scope, seen);
    seen.delete(binding);
    return res;
  }
  if (n.type === 'LogicalExpression' && (n.operator === '||' || n.operator === '??')) {
    const left = resolveStaticObjects(n.left, scope, seen);
    const right = resolveStaticObjects(n.right, scope, seen);
    if (left && right) return [...left, ...right];
    return null;
  }
  if (n.type === 'ConditionalExpression') {
    const c = resolveStaticObjects(n.consequent, scope, seen);
    const a = resolveStaticObjects(n.alternate, scope, seen);
    if (c && a) return [...c, ...a];
    return null;
  }
  if (n.type === 'MemberExpression') {
    const parents = resolveStaticObjects(n.object, scope, seen);
    if (!parents) return null;
    const out = [];
    for (const parent of parents) {
      const props = [];
      const dynProps = [];
      collectObjectProperties(parent.objNode, null, props, dynProps);
      if (dynProps.length > 0 || props.length === 0) return null;
      if (!n.computed && n.property?.type === 'Identifier') {
        const match = props.find((p) => (p.key?.name || p.key?.value) === n.property.name);
        const resolved = match ? resolveStaticObjects(match.value, parent.scope, seen) : null;
        if (!resolved) return null;
        out.push(...resolved);
      } else if (n.computed && n.property?.type === 'StringLiteral') {
        const match = props.find((p) => (p.key?.name || p.key?.value) === n.property.value);
        const resolved = match ? resolveStaticObjects(match.value, parent.scope, seen) : null;
        if (!resolved) return null;
        out.push(...resolved);
      } else {
        for (const p of props) {
          const resolved = resolveStaticObjects(p.value, parent.scope, seen);
          if (!resolved) return null;
          out.push(...resolved);
        }
      }
    }
    return out;
  }
  return null;
}

/**
 * Recursively extracts class strings from AST nodes inside a className or CVA expression.
 * Returns static tokens and classifies analysis completeness ('static' | 'partial' | 'unanalyzable').
 */
function extractClassAstInfo(node, startScope, { isPageScope = false, code = '' } = {}) {
  const tokens = [];
  const unanalyzableExprs = [];
  let hasStatic = false;
  let hasUnanalyzable = false;
  const visitedBindings = new Set();

  function addToken(text, loc) {
    if (typeof text === 'string' && text.length > 0) {
      tokens.push({ text, loc });
      if (text.trim().length > 0) {
        hasStatic = true;
      }
    }
  }

  function markUnanalyzable(label) {
    hasUnanalyzable = true;
    if (label && !unanalyzableExprs.includes(label)) {
      unanalyzableExprs.push(label);
    }
  }

  function snippet(n) {
    if (code && typeof n?.start === 'number' && typeof n?.end === 'number') {
      return code.slice(n.start, n.end).replace(/\s+/g, ' ').slice(0, 60);
    }
    return n?.name || n?.type || 'dynamic';
  }

  function walkObjectExpression(objNode, scope) {
    for (const prop of objNode.properties) {
      if (prop.type === 'ObjectProperty' || prop.type === 'Property') {
        if (prop.computed) {
          if (prop.key?.type === 'StringLiteral') {
            addToken(prop.key.value, prop.key.loc);
          } else {
            markUnanalyzable('computed object key');
          }
        } else if (prop.key?.type === 'Identifier') {
          addToken(prop.key.name, prop.key.loc);
        } else if (prop.key?.type === 'StringLiteral') {
          addToken(prop.key.value, prop.key.loc);
        } else {
          markUnanalyzable(snippet(prop.key));
        }
      } else if (prop.type === 'SpreadElement') {
        markUnanalyzable('object spread');
      } else {
        markUnanalyzable(snippet(prop));
      }
    }
  }

  function walkCvaDefinition(callNode, scope) {
    const baseArg = callNode.arguments?.[0];
    if (baseArg) {
      walk(baseArg, scope);
    }
    const configArg = unwrapTsAndParens(callNode.arguments?.[1]);
    if (!configArg) return;
    if (configArg.type !== 'ObjectExpression') {
      markUnanalyzable(`cva(${snippet(configArg)})`);
      return;
    }
    for (const prop of configArg.properties) {
      if (prop.type !== 'ObjectProperty' && prop.type !== 'Property') {
        markUnanalyzable('cva config spread');
        continue;
      }
      const keyName = prop.key?.name || prop.key?.value;
      if (keyName === 'variants') {
        const variantsObj = unwrapTsAndParens(prop.value);
        if (variantsObj?.type !== 'ObjectExpression') {
          markUnanalyzable('dynamic cva variants');
          continue;
        }
        for (const groupProp of variantsObj.properties) {
          if (groupProp.type !== 'ObjectProperty' && groupProp.type !== 'Property') {
            markUnanalyzable('cva variant group spread');
            continue;
          }
          const groupVal = unwrapTsAndParens(groupProp.value);
          if (groupVal?.type !== 'ObjectExpression') {
            markUnanalyzable(`dynamic cva variant group '${groupProp.key?.name || 'unknown'}'`);
            continue;
          }
          for (const optProp of groupVal.properties) {
            if (optProp.type !== 'ObjectProperty' && optProp.type !== 'Property') {
              markUnanalyzable('cva variant option spread');
              continue;
            }
            walk(optProp.value, scope);
          }
        }
      } else if (keyName === 'compoundVariants') {
        const arr = unwrapTsAndParens(prop.value);
        if (arr?.type !== 'ArrayExpression') {
          markUnanalyzable('dynamic cva compoundVariants');
          continue;
        }
        for (const el of arr.elements) {
          const itemObj = unwrapTsAndParens(el);
          if (!itemObj || itemObj.type !== 'ObjectExpression') {
            markUnanalyzable('dynamic cva compoundVariant entry');
            continue;
          }
          for (const cvProp of itemObj.properties) {
            if (cvProp.type !== 'ObjectProperty' && cvProp.type !== 'Property') {
              markUnanalyzable('cva compoundVariant spread');
              continue;
            }
            const cvKey = cvProp.key?.name || cvProp.key?.value;
            if (cvKey === 'class' || cvKey === 'className') {
              walk(cvProp.value, scope);
            }
          }
        }
      }
    }
  }

  function walkMemberExpression(memberNode, scope) {
    const resolvedObjs = resolveStaticObjects(memberNode.object, scope);
    if (!resolvedObjs || resolvedObjs.length === 0) {
      markUnanalyzable(snippet(memberNode));
      return;
    }

    for (const resolvedObj of resolvedObjs) {
      const props = [];
      const dynProps = [];
      collectObjectProperties(resolvedObj.objNode, null, props, dynProps);
      if (dynProps.length > 0) {
        markUnanalyzable(snippet(memberNode));
        continue;
      }
      if (!memberNode.computed && memberNode.property?.type === 'Identifier') {
        const propName = memberNode.property.name;
        const match = props.find((p) => (p.key?.name || p.key?.value) === propName);
        if (match) {
          walk(match.value, resolvedObj.scope);
        } else {
          markUnanalyzable(snippet(memberNode));
        }
      } else if (memberNode.computed && memberNode.property?.type === 'StringLiteral') {
        const propName = memberNode.property.value;
        const match = props.find((p) => (p.key?.name || p.key?.value) === propName);
        if (match) {
          walk(match.value, resolvedObj.scope);
        } else {
          markUnanalyzable(snippet(memberNode));
        }
      } else {
        if (props.length === 0) {
          markUnanalyzable(snippet(memberNode));
          continue;
        }
        for (const p of props) {
          walk(p.value, resolvedObj.scope);
        }
      }
    }
  }

  function walk(rawNode, scope) {
    const n = unwrapTsAndParens(rawNode);
    if (!n) return;

    if (n.type === 'StringLiteral') {
      addToken(n.value, n.loc);
      return;
    }
    if (n.type === 'NumericLiteral' || n.type === 'BooleanLiteral' || n.type === 'NullLiteral') {
      return;
    }
    if (n.type === 'JSXExpressionContainer') {
      walk(n.expression, scope);
      return;
    }
    if (n.type === 'TemplateLiteral') {
      for (let i = 0; i < n.quasis.length; i++) {
        const q = n.quasis[i];
        const raw = q.value?.raw ?? '';
        const nextExpr = n.expressions[i];
        const prevExpr = i > 0 ? n.expressions[i - 1] : null;
        // Detect interpolated token prefix/suffix like `text-${size}` or `${prefix}-xs`
        if (nextExpr && raw && !/\s$/.test(raw)) {
          markUnanalyzable(`template interpolation (${raw.split(/\s+/).pop()}\${...})`);
        }
        if (prevExpr && raw && !/^\s/.test(raw)) {
          markUnanalyzable(`template interpolation (\${...}${raw.split(/\s+/)[0]})`);
        }
        if (raw) {
          addToken(raw, q.loc);
        }
      }
      for (const expr of n.expressions) {
        walk(expr, scope);
      }
      return;
    }
    if (n.type === 'ArrayExpression') {
      for (const elem of n.elements) {
        if (elem?.type === 'SpreadElement') {
          markUnanalyzable('array spread');
        } else {
          walk(elem, scope);
        }
      }
      return;
    }
    if (n.type === 'ObjectExpression') {
      walkObjectExpression(n, scope);
      return;
    }
    if (n.type === 'ConditionalExpression') {
      walk(n.consequent, scope);
      walk(n.alternate, scope);
      return;
    }
    if (n.type === 'LogicalExpression') {
      if (n.operator === '&&') {
        walk(n.right, scope);
      } else {
        walk(n.left, scope);
        walk(n.right, scope);
      }
      return;
    }
    if (n.type === 'BinaryExpression') {
      if (n.operator === '+') {
        walk(n.left, scope);
        walk(n.right, scope);
      } else {
        markUnanalyzable(snippet(n));
      }
      return;
    }
    if (n.type === 'ArrowFunctionExpression' || n.type === 'FunctionExpression') {
      const body = unwrapTsAndParens(n.body);
      if (body && body.type !== 'BlockStatement') {
        walk(body, scope);
      } else if (body?.type === 'BlockStatement') {
        const returns = body.body.filter((s) => s.type === 'ReturnStatement');
        if (returns.length === 0) {
          markUnanalyzable(snippet(n));
        } else {
          for (const ret of returns) {
            walk(ret.argument, scope);
          }
        }
      }
      return;
    }
    if (n.type === 'CallExpression') {
      const callee = unwrapTsAndParens(n.callee);
      const calleeName = callee?.type === 'Identifier' ? callee.name : null;
      if (calleeName === 'cn' || calleeName === 'clsx' || calleeName === 'twMerge') {
        for (const arg of n.arguments) {
          if (arg?.type === 'SpreadElement') {
            markUnanalyzable('spread argument');
          } else {
            walk(arg, scope);
          }
        }
        return;
      }
      if (calleeName === 'cva') {
        walkCvaDefinition(n, scope);
        return;
      }
      const cvaDef = callee ? resolveIdentifierToCvaCall(callee, scope) : null;
      if (cvaDef) {
        // CVA definition itself is scanned via CallExpression visitor; also scan any caller overrides in args
        const optArg = unwrapTsAndParens(n.arguments?.[0]);
        if (optArg?.type === 'ObjectExpression') {
          for (const prop of optArg.properties) {
            if (prop.type === 'ObjectProperty' && (prop.key?.name === 'className' || prop.key?.name === 'class')) {
              walk(prop.value, scope);
            } else if (prop.type === 'SpreadElement') {
              markUnanalyzable('cva option spread');
            }
          }
        } else if (optArg && optArg.type !== 'Identifier') {
          markUnanalyzable(snippet(n));
        }
        // Mark hasStatic if CVA factory produced static definitions so calling it isn't reported as empty
        hasStatic = true;
        return;
      }
      markUnanalyzable(snippet(n));
      return;
    }
    if (n.type === 'Identifier') {
      if (n.name === 'undefined') return;
      const binding = findBindingInScope(scope, n.name);
      if (binding && binding.kind === 'const' && binding.path?.node?.init) {
        if (visitedBindings.has(binding)) return;
        visitedBindings.add(binding);
        walk(binding.path.node.init, binding.scope);
        visitedBindings.delete(binding);
        return;
      }
      if (binding && binding.kind === 'param' && !isPageScope && n.name === 'className') {
        // Standard React component className forwarding prop; call sites are checked statically
        hasStatic = true;
        return;
      }
      markUnanalyzable(n.name);
      return;
    }
    if (n.type === 'MemberExpression') {
      walkMemberExpression(n, scope);
      return;
    }

    markUnanalyzable(snippet(n));
  }

  walk(node, startScope);

  let status = 'static';
  if (hasUnanalyzable) {
    status = hasStatic ? 'partial' : 'unanalyzable';
  }
  return { tokens, status, unanalyzableExprs };
}

/**
 * Checks whether an element or attribute is covered by a narrow ds-allow comment.
 * Scope: The comment must be immediately associated with this element or its opening tag,
 * or its immediate parent JSX element.
 */
function findElementDsAllow(openingElement, comments, parentOpeningElement = null) {
  const elemStartLine = openingElement.loc?.start?.line;
  if (!elemStartLine) return null;

  for (const c of comments) {
    const commentEndLine = c.loc?.end?.line;
    // Check immediate element
    if (commentEndLine === elemStartLine || commentEndLine === elemStartLine - 1) {
      const match = c.value.match(/(?:ds-allow|ds-ignore):\s*([^\n\r*\/]+)/);
      if (match) {
        return {
          reason: match[1].trim(),
          raw: match[0].trim(),
          line: c.loc.start.line,
        };
      }
    }
    // Check immediate parent container element
    if (parentOpeningElement && parentOpeningElement.loc?.start?.line) {
      const parentStartLine = parentOpeningElement.loc.start.line;
      if (commentEndLine === parentStartLine || commentEndLine === parentStartLine - 1) {
        const match = c.value.match(/(?:ds-allow|ds-ignore):\s*([^\n\r*\/]+)/);
        if (match) {
          return {
            reason: match[1].trim(),
            raw: match[0].trim(),
            line: c.loc.start.line,
          };
        }
      }
    }
  }

  return null;
}

/**
 * Scans a single JSX/TSX file content for typography consumption and ownership.
 */
export function scanFile(filePath, content) {
  let ast;
  try {
    ast = parser.parse(content, {
      sourceType: 'module',
      plugins: ['jsx', 'typescript'],
    });
  } catch (err) {
    return {
      error: `Failed to parse AST: ${err.message}`,
      filePath,
      rawFindings: [],
      dynamicFindings: [],
      semanticUsages: [],
      redundantUsages: [],
      leadingOverrides: [],
      explicitExceptions: [],
    };
  }

  const rawFindings = [];
  const dynamicFindings = [];
  const semanticUsages = [];
  const redundantUsages = [];
  const leadingOverrides = [];
  const explicitExceptions = [];
  const scopeType = classifyTypographyScope(filePath);
  const isPageScope = scopeType === 'page-consumer';

  function resetRegexes() {
    RAW_TEXT_REGEX.lastIndex = 0;
    FONT_DISPLAY_REGEX.lastIndex = 0;
    RAW_UPPERCASE_REGEX.lastIndex = 0;
    RAW_TRACKING_REGEX.lastIndex = 0;
    REDUNDANT_CAPTION_REGEX.lastIndex = 0;
    LEADING_OVERRIDE_REGEX.lastIndex = 0;
    SEMANTIC_TYPE_REGEX.lastIndex = 0;
  }

  function evaluateExtractedClasses(fullClassStr, line) {
    if (!fullClassStr || !fullClassStr.trim()) return;
    resetRegexes();
    const semMatches = fullClassStr.match(SEMANTIC_TYPE_REGEX) || [];
    for (const sm of semMatches) {
      semanticUsages.push({ role: sm, line, file: filePath });
    }

    const rawTextMatches = fullClassStr.match(RAW_TEXT_REGEX) || [];
    for (const m of rawTextMatches) {
      rawFindings.push({
        type: 'raw-text-size',
        matched: m,
        line,
        file: filePath,
        message: `Raw font-size utility '${m}' in ${scopeType}. Consumers must use semantic type-* roles or provide a narrow, reasoned ds-allow: <reason> exception.`,
      });
    }

    const hasSemantic = new RegExp(`\\b(${SEMANTIC_ROLES.join('|')})\\b`).test(fullClassStr);
    const hasCaptionOrEyebrow = /\btype-(?:caption|eyebrow)\b/.test(fullClassStr);

    if (/\bfont-display\b/.test(fullClassStr) && !hasSemantic) {
      const matches = fullClassStr.match(/\bfont-display\b/g) || [];
      for (const m of matches) {
        rawFindings.push({
          type: 'raw-font-display',
          matched: m,
          line,
          file: filePath,
          message: `Raw '${m}' used without semantic type role. Serif/display typography must be owned by semantic type roles (e.g. type-page-title, type-section-title, type-subsection, type-editorial-quote, type-display).`,
        });
      }
    }

    if (/\buppercase\b/.test(fullClassStr) && !hasCaptionOrEyebrow) {
      rawFindings.push({
        type: 'raw-uppercase',
        matched: 'uppercase',
        line,
        file: filePath,
        message: `Raw uppercase utility used without type-caption or type-eyebrow. Micro-labels and tags must consume type-caption or type-eyebrow.`,
      });
    }

    const rawTrackMatches = fullClassStr.match(RAW_TRACKING_REGEX) || [];
    if (rawTrackMatches.length > 0 && !hasCaptionOrEyebrow) {
      for (const m of rawTrackMatches) {
        rawFindings.push({
          type: 'raw-tracking',
          matched: m,
          line,
          file: filePath,
          message: `Raw tracking utility '${m}' used without type-caption or type-eyebrow. Tracking belongs to the design system typography definitions.`,
        });
      }
    }

    if (/\btype-caption\b/.test(fullClassStr)) {
      const redundant = fullClassStr.match(REDUNDANT_CAPTION_REGEX);
      if (redundant) {
        redundantUsages.push({
          type: 'redundant-caption-style',
          matched: redundant.join(', '),
          line,
          file: filePath,
          message: `Redundant style '${redundant.join(', ')}' on type-caption. type-caption already defines uppercase, tracking-[0.2em], and font-weight: 600.`,
        });
      }
    }

    if (hasSemantic) {
      const leadingMatches = fullClassStr.match(LEADING_OVERRIDE_REGEX);
      if (leadingMatches) {
        leadingOverrides.push({
          type: 'leading-override',
          matched: leadingMatches.join(', '),
          line,
          file: filePath,
          message: `Redundant or conflicting line-height override '${leadingMatches.join(', ')}' on semantic role. Semantic typography roles own normal line-height.`,
        });
      }
    }
  }

  // Extract all unique ds-allow annotations in comments
  const seenComments = new Set();
  const dsAllowComments = [];
  for (const c of ast.comments || []) {
    const match = c.value.match(/(?:ds-allow|ds-ignore):\s*([^\n\r*\/]+)/);
    if (match) {
      const key = `${c.loc.start.line}:${match[0].trim()}`;
      if (!seenComments.has(key)) {
        seenComments.add(key);
        const reason = match[1].trim();
        const info = {
          file: filePath,
          line: c.loc.start.line,
          reason,
          raw: match[0].trim(),
          isTrivial: TRIVIAL_REASONS.test(reason),
        };
        explicitExceptions.push(info);
        dsAllowComments.push(c);
      }
    }
  }

  function hasCallSiteDsAllow(node) {
    const line = node.loc?.start?.line;
    if (!line) return false;
    return dsAllowComments.some((c) => {
      const endLine = c.loc?.end?.line;
      if (endLine !== line && endLine !== line - 1) return false;
      const m = c.value.match(/(?:ds-allow|ds-ignore):\s*([^\n\r*\/]+)/);
      return Boolean(m && !TRIVIAL_REASONS.test(m[1].trim()));
    });
  }

  traverse(ast, {
    CallExpression(path) {
      if (!isCvaCallee(path.node.callee)) return;
      if (hasCallSiteDsAllow(path.node)) return;
      const declParent = path.findParent((p) => p.isVariableDeclaration() || p.isExportDefaultDeclaration());
      if (declParent && hasCallSiteDsAllow(declParent.node)) return;

      const cvaLine = path.node.loc?.start?.line || 1;
      const info = extractClassAstInfo(path.node, path.scope, { isPageScope, code: content });
      const fullStr = info.tokens.map((t) => t.text).join(' ');
      evaluateExtractedClasses(fullStr, cvaLine);
      if (info.status !== 'static') {
        dynamicFindings.push({
          type: 'dynamic-unanalyzable-classname',
          status: info.status,
          matched: info.unanalyzableExprs.join(', '),
          line: cvaLine,
          file: filePath,
          message: `Dynamic/unanalyzable class expression (${info.status}: ${info.unanalyzableExprs.join(', ')}) inside cva() definition.`,
        });
      }
    },
    JSXOpeningElement(path) {
      const elem = path.node;
      const classAttr = elem.attributes.find(
        (a) => a.type === 'JSXAttribute' && a.name && a.name.name === 'className'
      );
      if (!classAttr) return;

      const parentElem = path.parentPath.findParent((p) => p.isJSXElement());
      const parentOpening = parentElem ? parentElem.node.openingElement : null;

      const allow = findElementDsAllow(elem, dsAllowComments, parentOpening);
      if (allow && !allow.isTrivial) {
        // Narrow exception matched for this immediate JSX element or its immediate container!
        return;
      }

      const elementLine = elem.loc?.start?.line || 1;
      const info = extractClassAstInfo(classAttr.value, path.scope, { isPageScope, code: content });

      // Always audit all statically extracted tokens (even in 'partial' expressions!)
      if (info.tokens.length > 0) {
        const fullClassStr = info.tokens.map((e) => e.text).join(' ');
        evaluateExtractedClasses(fullClassStr, elementLine);
      }

      // Fail-closed: dynamic/partial unanalyzable className expressions must surface explicitly
      if (info.status === 'unanalyzable' || info.status === 'partial') {
        dynamicFindings.push({
          type: 'dynamic-unanalyzable-classname',
          status: info.status,
          matched: info.unanalyzableExprs.join(', '),
          line: elementLine,
          file: filePath,
          message: `Unanalyzable dynamic className expression (${info.status}: ${info.unanalyzableExprs.join(', ')}) in ${scopeType}. Static typography audit cannot prove compliance; make classes static or add a narrow reasoned ds-allow comment.`,
        });
      }
    },
  });

  return {
    filePath,
    rawFindings,
    dynamicFindings,
    semanticUsages,
    redundantUsages,
    leadingOverrides,
    explicitExceptions,
  };
}

/**
 * Scans all JSX/TSX files in a directory.
 */
export function scanDirectory(dir, filter = null) {
  const discovered = [];

  function walk(current) {
    if (!fs.existsSync(current)) return;
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const e of entries) {
      const full = path.join(current, e.name);
      if (e.isDirectory()) {
        walk(full);
      } else if (e.isFile() && (e.name.endsWith('.jsx') || e.name.endsWith('.tsx'))) {
        discovered.push(full);
      }
    }
  }

  walk(dir);

  const scanned = [];
  for (const f of discovered) {
    const rel = path.relative(process.cwd(), f).replace(/\\/g, '/');
    if (filter && !rel.includes(filter)) continue;
    const content = fs.readFileSync(f, 'utf8');
    const res = scanFile(rel, content);
    scanned.push(res);
  }

  return {
    discoveredCount: discovered.length,
    scannedCount: scanned.length,
    results: scanned,
  };
}
