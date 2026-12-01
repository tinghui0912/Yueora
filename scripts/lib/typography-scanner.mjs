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

export const RAW_TEXT_REGEX = /\btext-(?:(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl)\b|\[(?:[^\]]+)\])/g;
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
 * Explicit, machine-checkable registry of external Shared Components intentionally authorized
 * to accept a composition `className` prop across files.
 */
export const REGISTERED_EXTERNAL_CLASSNAME_APIS = [
  { file: /components\/ui\/[^/]+\.jsx$/, component: '*', prop: 'className', reason: 'Canonical shadcn/Numis UI primitive composition prop' },
  { file: /components\/patterns\/AppPage\.jsx$/, component: 'AppPage', prop: 'className', reason: 'Page container composition prop' },
  { file: /components\/patterns\/BackLink\.jsx$/, component: 'BackLink', prop: 'className', reason: 'Navigation link layout composition prop' },
  { file: /components\/patterns\/ChoiceCard\.jsx$/, component: 'ChoiceCard', prop: 'className', reason: 'Selection card container layout prop' },
  { file: /components\/patterns\/CountBadge\.jsx$/, component: 'CountBadge', prop: 'className', reason: 'Count badge placement composition prop' },
  { file: /components\/patterns\/EmptyState\.jsx$/, component: 'EmptyState', prop: 'className', reason: 'Empty state container layout prop' },
  { file: /components\/patterns\/FilterTabs\.jsx$/, component: '*', prop: 'className', reason: 'Filter tab bar & trigger layout prop' },
  { file: /components\/patterns\/InteractiveRow\.jsx$/, component: 'InteractiveRow', prop: 'className', reason: 'List row layout composition prop' },
  { file: /components\/patterns\/JourneyTimeline\.jsx$/, component: 'JourneyTimeline', prop: 'className', reason: 'Timeline wrapper layout prop' },
  { file: /components\/patterns\/Metric\.jsx$/, component: 'Metric', prop: 'className', reason: 'Metric display layout prop' },
  { file: /components\/patterns\/Notice\.jsx$/, component: 'Notice', prop: 'className', reason: 'Notice spacing & layout composition prop' },
  { file: /components\/patterns\/PageHeader\.jsx$/, component: 'PageHeader', prop: 'className', reason: 'Page header spacing prop' },
  { file: /components\/patterns\/SectionHeader\.jsx$/, component: 'SectionHeader', prop: 'className', reason: 'Section header spacing prop' },
  { file: /components\/patterns\/SegmentedControl\.jsx$/, component: '*', prop: 'className', reason: 'Segmented switcher layout prop' },
  { file: /components\/patterns\/StateMessage\.jsx$/, component: 'StateMessage', prop: 'className', reason: 'State message layout prop' },
  { file: /components\/patterns\/StatusIndicator\.jsx$/, component: 'StatusIndicator', prop: 'className', reason: 'Status pill/dot placement prop' },
  { file: /components\/patterns\/Stepper\.jsx$/, component: 'Stepper', prop: 'className', reason: 'Stepper spacing prop' },
  { file: /components\/patterns\/Surface\.jsx$/, component: '*', prop: 'className', reason: 'Surface & StretchedSurfaceLink layout prop' },
  { file: /components\/app-shell\/SearchTrigger\.jsx$/, component: 'SearchTrigger', prop: 'className', reason: 'Sidebar search trigger width prop' },
  { file: /components\/app-shell\/SidebarNavItem\.jsx$/, component: 'SidebarNavItem', prop: 'className', reason: 'Sidebar nav item layout prop' },
  { file: /components\/commercial\/OrderSummary\.jsx$/, component: 'OrderSummary', prop: 'className', reason: 'Checkout summary spacing prop' },
  { file: /components\/design-system\/TokenSwatch\.jsx$/, component: 'TokenSwatch', prop: 'className', reason: 'Token specimen layout prop' },
  { file: /components\/editor\/EditorToolButton\.jsx$/, component: 'EditorToolButton', prop: 'className', reason: 'Editor toolbar button layout prop' },
  { file: /components\/GoogleIcon\.jsx$/, component: 'GoogleIcon', prop: 'className', reason: 'Brand icon sizing prop' },
  { file: /components\/library\/RepertoireGrid\.jsx$/, component: 'RepertoireGrid', prop: 'className', reason: 'Library grid spacing prop' },
  { file: /components\/library\/ScorePreview\.jsx$/, component: 'ScorePreview', prop: 'className', reason: 'Score preview box layout prop' },
  { file: /components\/practice\/PracticeQuickLink\.jsx$/, component: 'PracticeQuickLink', prop: 'className', reason: 'Practice quick link card layout prop' },
  { file: /components\/public\/MarketingSection\.jsx$/, component: 'MarketingSection', prop: 'className', reason: 'Marketing section spacing prop' },
  { file: /components\/public\/Reveal\.jsx$/, component: 'Reveal', prop: 'className', reason: 'Scroll animation wrapper layout prop' },
  { file: /components\/recognition\/ReviewIssueRow\.jsx$/, component: 'ReviewIssueRow', prop: 'className', reason: 'Recognition issue row layout prop' },
  { file: /components\/(?:visuals|brand)\//, component: '*', prop: 'className', reason: 'Visual artwork & SVG mark sizing prop' },
];

export function isRegisteredExternalClassNameApi(filePath, componentName = null) {
  const norm = String(filePath || '').replace(/\\/g, '/');
  return REGISTERED_EXTERNAL_CLASSNAME_APIS.some((entry) => {
    if (!entry.file.test(norm)) return false;
    if (entry.component === '*') return true;
    return !componentName || componentName === entry.component || componentName === 'anonymous';
  });
}

export function splitBalancedClassTokens(str) {
  const tokens = [];
  let current = '';
  let depth = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '[') {
      depth++;
      current += ch;
    } else if (ch === ']') {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (/\s/.test(ch) && depth === 0) {
      if (current) {
        tokens.push(current);
        current = '';
      }
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);
  return tokens;
}

function splitTokenModifierAndBase(token) {
  let depth = 0;
  let lastColon = -1;
  for (let i = 0; i < token.length; i++) {
    const ch = token[i];
    if (ch === '[') depth++;
    else if (ch === ']') depth = Math.max(0, depth - 1);
    else if (ch === ':' && depth === 0) lastColon = i;
  }
  return lastColon >= 0 ? token.slice(lastColon + 1) : token;
}

const NAMED_FONT_SIZE_RE = /^text-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl|7xl)$/;
const COLOR_ARBITRARY_INNER_RE = /^(?:color:|#|rgb\(|rgba\(|hsl\(|hsla\(|oklch\(|oklab\(|lab\(|lch\(|color-mix\(|currentcolor$|transparent$|inherit$)/i;
const COLOR_VAR_NAME_RE = /^var\(\s*--[^)]*(?:color|ink|brand|danger|surface|foreground|border|ring|muted|secondary|primary|numis-)[^)]*\)$/i;
const FONT_SIZE_UNIT_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:px|rem|em|%|vw|vh|vmin|vmax|ch|ex|pt|pc|in|cm|mm|svw|lvw|dvw|svh|lvh|dvh)$/i;
const FONT_SIZE_FN_RE = /^(?:clamp|calc|min|max)\s*\(/i;

export function extractRawFontSizeTokens(fullClassStr) {
  const rawSizes = [];
  const ambiguousDynamic = [];
  const tokens = splitBalancedClassTokens(fullClassStr || '');

  for (const token of tokens) {
    const base = splitTokenModifierAndBase(token);
    if (NAMED_FONT_SIZE_RE.test(base)) {
      rawSizes.push(base);
      continue;
    }
    if (base.startsWith('text-[')) {
      if (!base.endsWith(']') || base.length <= 7) {
        ambiguousDynamic.push(base);
        continue;
      }
      const inner = base.slice(6, -1).trim();
      if (!inner) {
        ambiguousDynamic.push(base);
        continue;
      }
      if (/^length:/i.test(inner)) {
        rawSizes.push(base);
        continue;
      }
      if (COLOR_ARBITRARY_INNER_RE.test(inner) || COLOR_VAR_NAME_RE.test(inner)) {
        continue;
      }
      if (FONT_SIZE_UNIT_RE.test(inner) || FONT_SIZE_FN_RE.test(inner) || /^var\(/i.test(inner)) {
        rawSizes.push(base);
        continue;
      }
      ambiguousDynamic.push(base);
    }
  }

  return { rawSizes, ambiguousDynamic };
}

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
 * Recursively collects ReturnStatements inside a callback block WITHOUT crossing into nested functions.
 */
function collectBlockReturns(stmt, outReturns, state) {
  if (!stmt) return;
  if (
    stmt.type === 'FunctionDeclaration' ||
    stmt.type === 'FunctionExpression' ||
    stmt.type === 'ArrowFunctionExpression' ||
    stmt.type === 'ClassDeclaration' ||
    stmt.type === 'ClassExpression'
  ) {
    return;
  }
  switch (stmt.type) {
    case 'BlockStatement':
      for (const s of stmt.body) {
        collectBlockReturns(s, outReturns, state);
      }
      return;
    case 'ReturnStatement':
      outReturns.push(stmt);
      return;
    case 'IfStatement':
      collectBlockReturns(stmt.consequent, outReturns, state);
      collectBlockReturns(stmt.alternate, outReturns, state);
      return;
    case 'SwitchStatement':
      for (const c of stmt.cases) {
        for (const s of c.consequent) {
          collectBlockReturns(s, outReturns, state);
        }
      }
      return;
    case 'TryStatement':
      collectBlockReturns(stmt.block, outReturns, state);
      if (stmt.handler?.body) collectBlockReturns(stmt.handler.body, outReturns, state);
      if (stmt.finalizer) collectBlockReturns(stmt.finalizer, outReturns, state);
      return;
    case 'WhileStatement':
    case 'DoWhileStatement':
    case 'ForStatement':
    case 'ForInStatement':
    case 'ForOfStatement':
      collectBlockReturns(stmt.body, outReturns, state);
      return;
    case 'LabeledStatement':
      collectBlockReturns(stmt.body, outReturns, state);
      return;
    case 'WithStatement':
      state.hasUnresolvableControl = true;
      return;
    case 'ExpressionStatement':
      if (stmt.expression?.type === 'AssignmentExpression') {
        state.hasAssignment = true;
      }
      return;
    default:
      return;
  }
}

/**
 * Checks whether a specific target AST node (base, variant option, or compoundVariant item)
 * carries an immediate narrow ds-allow comment scoped exclusively to that node.
 */
function hasDirectNodeDsAllow(targetNode, dsAllowComments) {
  const startLine = targetNode?.loc?.start?.line;
  const endLine = targetNode?.loc?.end?.line;
  if (!startLine || !endLine) return false;
  return dsAllowComments.some((c) => {
    const cEnd = c.loc?.end?.line;
    if (cEnd !== startLine - 1 && (cEnd < startLine || cEnd > endLine)) return false;
    const m = c.value.match(/(?:ds-allow|ds-ignore):\s*([^\n\r*\/]+)/);
    return Boolean(m && !TRIVIAL_REASONS.test(m[1].trim()));
  });
}

function getEnclosingComponentName(scope) {
  let curr = scope;
  while (curr) {
    const block = curr.block;
    if (block) {
      if (block.type === 'FunctionDeclaration' && block.id?.name) {
        return block.id.name;
      }
      if ((block.type === 'FunctionExpression' || block.type === 'ArrowFunctionExpression') && curr.path?.parentPath) {
        const parent = curr.path.parentPath.node;
        if (parent.type === 'VariableDeclarator' && parent.id?.type === 'Identifier') {
          return parent.id.name;
        }
        // Handle React.forwardRef(function CompName(...) {}) or forwardRef((...) => ...)
        if (parent.type === 'CallExpression') {
          if (block.id?.name) return block.id.name;
          const outerVar = curr.path.parentPath.parentPath?.node;
          if (outerVar?.type === 'VariableDeclarator' && outerVar.id?.type === 'Identifier') {
            return outerVar.id.name;
          }
        }
      }
    }
    curr = curr.parent;
  }
  return 'anonymous';
}

/**
 * Recursively extracts class strings from AST nodes inside a className or CVA expression.
 * Returns static tokens and classifies analysis completeness ('static' | 'partial' | 'unanalyzable').
 */
function extractClassAstInfo(node, startScope, ctx = {}) {
  const {
    isPageScope = false,
    code = '',
    dsAllowComments = [],
    paramTracker = null,
  } = ctx;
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
    if (baseArg && !hasDirectNodeDsAllow(baseArg, dsAllowComments)) {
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
            if (hasDirectNodeDsAllow(optProp, dsAllowComments)) {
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
          if (hasDirectNodeDsAllow(itemObj, dsAllowComments)) {
            continue;
          }
          for (const cvProp of itemObj.properties) {
            if (cvProp.type !== 'ObjectProperty' && cvProp.type !== 'Property') {
              markUnanalyzable('cva compoundVariant spread');
              continue;
            }
            const cvKey = cvProp.key?.name || cvProp.key?.value;
            if (cvKey === 'class' || cvKey === 'className') {
              if (hasDirectNodeDsAllow(cvProp, dsAllowComments)) {
                continue;
              }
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
        const returns = [];
        const controlState = { hasUnresolvableControl: false, hasAssignment: false };
        collectBlockReturns(body, returns, controlState);
        if (controlState.hasUnresolvableControl || returns.length === 0) {
          markUnanalyzable(snippet(n));
        } else {
          for (const ret of returns) {
            if (!ret.argument) {
              markUnanalyzable(snippet(ret));
            } else {
              walk(ret.argument, scope);
            }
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
      if (binding && binding.kind === 'param') {
        if (n.name === 'className' && paramTracker) {
          const fnName = getEnclosingComponentName(scope);
          const flow = paramTracker.verifyForwardedClassName(fnName);
          if (flow.ok) {
            hasStatic = true;
            return;
          }
          markUnanalyzable(`${n.name} (${flow.reason})`);
          return;
        }
        markUnanalyzable(n.name);
        return;
      }
      markUnanalyzable(n.name);
      return;
    }
    if (n.type === 'MemberExpression') {
      // Check traceable props.className / rest.className parameter forwarding
      const propKey = !n.computed && n.property?.type === 'Identifier'
        ? n.property.name
        : n.computed && n.property?.type === 'StringLiteral'
          ? n.property.value
          : null;
      const obj = unwrapTsAndParens(n.object);
      if (propKey === 'className' && obj?.type === 'Identifier' && paramTracker) {
        const objBinding = findBindingInScope(scope, obj.name);
        if (objBinding && objBinding.kind === 'param') {
          const fnName = getEnclosingComponentName(scope);
          const flow = paramTracker.verifyForwardedClassName(fnName);
          if (flow.ok) {
            hasStatic = true;
            return;
          }
          markUnanalyzable(`${obj.name}.className (${flow.reason})`);
          return;
        }
      }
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
 * Checks whether a JSX element is covered by a narrow ds-allow comment scoped STRICTLY
 * to that exact element (no parent inheritance, no cross-sibling sharing, no file-top fallback).
 */
function findElementDsAllow(openingElement, comments, openingTagCountByLine = null) {
  const elemStartLine = openingElement.loc?.start?.line;
  if (!elemStartLine) return null;

  for (const c of comments) {
    const cStart = c.loc?.start?.line;
    const cEnd = c.loc?.end?.line;
    if (!cStart || !cEnd) continue;

    // Case 1: Leading comment immediately above this opening tag with no JSX tags starting on its lines
    const isLeadingPrevLine =
      cEnd === elemStartLine - 1 &&
      (!openingTagCountByLine ||
        (() => {
          for (let l = cStart; l <= cEnd; l++) {
            if ((openingTagCountByLine.get(l) || 0) > 0) return false;
          }
          return true;
        })());

    // Case 2: Inline comment on the exact opening tag line when only this element starts on that line
    const isUniqueSameLine =
      cStart === elemStartLine &&
      cEnd === elemStartLine &&
      (!openingTagCountByLine || (openingTagCountByLine.get(elemStartLine) || 0) <= 1);

    if (isLeadingPrevLine || isUniqueSameLine) {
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

    const { rawSizes, ambiguousDynamic } = extractRawFontSizeTokens(fullClassStr);
    for (const m of rawSizes) {
      rawFindings.push({
        type: 'raw-text-size',
        matched: m,
        line,
        file: filePath,
        message: `Raw font-size utility '${m}' in ${scopeType}. Consumers must use semantic type-* roles or provide a narrow, reasoned ds-allow: <reason> exception.`,
      });
    }
    for (const dynTok of ambiguousDynamic) {
      dynamicFindings.push({
        type: 'dynamic-unanalyzable-classname',
        status: 'partial',
        matched: dynTok,
        line,
        file: filePath,
        message: `Unrecognized or malformed arbitrary text-[...] utility '${dynTok}' in ${scopeType}. Static typography audit cannot prove safety.`,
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

  // Pre-pass: Collect JSX line counts, local component call sites, and className parameter defaults
  const openingTagCountByLine = new Map();
  const localCallSites = new Map();
  const defaultParamChecks = [];

  function inspectParamNode(paramNode, fnScope, fnName) {
    if (!paramNode) return;
    if (paramNode.type === 'AssignmentPattern') {
      const left = paramNode.left;
      const isClassNameParam = left?.type === 'Identifier' && left.name === 'className';
      if (isClassNameParam) {
        defaultParamChecks.push({
          fnName,
          node: paramNode.right,
          scope: fnScope,
          line: paramNode.loc?.start?.line || 1,
        });
      }
      inspectParamNode(left, fnScope, fnName);
      return;
    }
    if (paramNode.type === 'ObjectPattern') {
      for (const prop of paramNode.properties) {
        if (prop.type === 'ObjectProperty') {
          if (prop.key?.name === 'className' || prop.value?.name === 'className' || prop.value?.left?.name === 'className') {
            inspectParamNode(prop.value, fnScope, fnName);
          }
        }
      }
    }
  }

  function isClassNameExcludedRestSpread(attr, scope, enclosingFn) {
    if (scopeType !== 'component-consumer') return false;
    if (!isRegisteredExternalClassNameApi(filePath, enclosingFn)) return false;
    if (attr?.argument?.type !== 'Identifier') return false;
    const restName = attr.argument.name;
    const b = findBindingInScope(scope, restName);
    if (!b || b.constant === false || !b.path?.node) return false;

    let objPattern = null;
    if (b.path.node.type === 'ObjectPattern') {
      objPattern = b.path.node;
    } else if (b.path.node.type === 'RestElement' && b.path.parentPath?.node?.type === 'ObjectPattern') {
      objPattern = b.path.parentPath.node;
    } else if (b.path.parentPath?.node?.type === 'RestElement' && b.path.parentPath.parentPath?.node?.type === 'ObjectPattern') {
      objPattern = b.path.parentPath.parentPath.node;
    }
    if (!objPattern) return false;

    const hasMatchingRest = objPattern.properties.some(
      (p) => p.type === 'RestElement' && p.argument?.type === 'Identifier' && p.argument.name === restName
    );
    const hasClassNameDestructured = objPattern.properties.some(
      (p) =>
        p.type === 'ObjectProperty' &&
        ((p.key?.type === 'Identifier' && p.key.name === 'className') ||
          (p.key?.type === 'StringLiteral' && p.key.value === 'className'))
    );
    return hasMatchingRest && hasClassNameDestructured;
  }

  traverse(ast, {
    Function(fnPath) {
      const fnName = getEnclosingComponentName(fnPath.scope);
      for (const p of fnPath.node.params || []) {
        inspectParamNode(p, fnPath.scope, fnName);
      }
    },
    JSXOpeningElement(jsxPath) {
      const elem = jsxPath.node;
      const line = elem.loc?.start?.line;
      if (line) {
        openingTagCountByLine.set(line, (openingTagCountByLine.get(line) || 0) + 1);
      }
      if (elem.name?.type === 'JSXIdentifier' && /^[A-Z]/.test(elem.name.name)) {
        const targetName = elem.name.name;
        const callerFn = getEnclosingComponentName(jsxPath.scope);
        const hasSpread = elem.attributes.some(
          (a) => a.type === 'JSXSpreadAttribute' && !isClassNameExcludedRestSpread(a, jsxPath.scope, callerFn)
        );
        const classAttrNode = elem.attributes.find(
          (a) => a.type === 'JSXAttribute' && a.name && a.name.name === 'className'
        );
        if (!localCallSites.has(targetName)) {
          localCallSites.set(targetName, []);
        }
        localCallSites.get(targetName).push({
          line: line || 1,
          hasSpread,
          classNameAttrNode: classAttrNode,
          callerFn,
          callerScope: jsxPath.scope,
        });
      }
    },
  });

  const paramTracker = {
    verifyForwardedClassName(fnName, visitedFns = new Set()) {
      if (!fnName || visitedFns.has(fnName)) {
        return { ok: true };
      }
      visitedFns.add(fnName);

      const sites = localCallSites.get(fnName) || [];
      if (sites.some((s) => s.hasSpread)) {
        return { ok: false, reason: `JSX spread into <${fnName}> prevents static className proof` };
      }

      if (!isPageScope && isRegisteredExternalClassNameApi(filePath, fnName)) {
        return { ok: true };
      }

      if (sites.length === 0) {
        return {
          ok: false,
          reason: isPageScope
            ? 'unverified page className parameter'
            : `unregistered className parameter forwarding in <${fnName}>`,
        };
      }

      for (const site of sites) {
        if (site.classNameAttrNode) {
          // If caller forwards its own param into this local component, verify caller recursively
          const expr = unwrapTsAndParens(
            site.classNameAttrNode.value?.type === 'JSXExpressionContainer'
              ? site.classNameAttrNode.value.expression
              : site.classNameAttrNode.value
          );
          if (expr?.type === 'Identifier' && expr.name === 'className') {
            const b = findBindingInScope(site.callerScope, 'className');
            if (b && b.kind === 'param') {
              const up = this.verifyForwardedClassName(site.callerFn, visitedFns);
              if (!up.ok) return up;
            }
          }
        }
      }
      return { ok: true };
    },
  };

  // Validate parameter default values on className (always audited even when unused by callers)
  for (const dp of defaultParamChecks) {
    const info = extractClassAstInfo(dp.node, dp.scope, {
      isPageScope,
      code: content,
      dsAllowComments,
      paramTracker,
    });
    if (info.tokens.length > 0) {
      const str = info.tokens.map((t) => t.text).join(' ');
      evaluateExtractedClasses(str, dp.line);
    }
    if (info.status !== 'static') {
      dynamicFindings.push({
        type: 'dynamic-unanalyzable-classname',
        status: info.status,
        matched: info.unanalyzableExprs.join(', '),
        line: dp.line,
        file: filePath,
        message: `Dynamic or unanalyzable default className parameter in <${dp.fnName}> (${info.status}: ${info.unanalyzableExprs.join(', ')}).`,
      });
    }
  }

  traverse(ast, {
    CallExpression(path) {
      if (!isCvaCallee(path.node.callee)) return;

      const cvaLine = path.node.loc?.start?.line || 1;
      const info = extractClassAstInfo(path.node, path.scope, {
        isPageScope,
        code: content,
        dsAllowComments,
        paramTracker,
      });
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
      const elementLine = elem.loc?.start?.line || 1;

      const allow = findElementDsAllow(elem, dsAllowComments, openingTagCountByLine);
      if (allow && !allow.isTrivial) {
        // Strict node-local exception matched ONLY for this immediate JSX element
        return;
      }

      // Reject JSX spread on capitalized components in page/component consumers (cannot verify className source)
      if (
        (scopeType === 'page-consumer' || scopeType === 'component-consumer') &&
        elem.name?.type === 'JSXIdentifier' &&
        /^[A-Z]/.test(elem.name.name)
      ) {
        const enclosingFn = getEnclosingComponentName(path.scope);
        for (const attr of elem.attributes) {
          if (attr.type !== 'JSXSpreadAttribute') continue;
          if (isClassNameExcludedRestSpread(attr, path.scope, enclosingFn)) continue;
          dynamicFindings.push({
            type: 'dynamic-unanalyzable-classname',
            status: 'unanalyzable',
            matched: `{...${attr.argument?.name || 'props'}}`,
            line: attr.loc?.start?.line || elementLine,
            file: filePath,
            message: `JSX spread attribute on <${elem.name.name}> in ${scopeType} prevents static verification of forwarded className.`,
          });
        }
      }

      const classAttr = elem.attributes.find(
        (a) => a.type === 'JSXAttribute' && a.name && a.name.name === 'className'
      );
      if (!classAttr) return;

      const info = extractClassAstInfo(classAttr.value, path.scope, {
        isPageScope,
        code: content,
        dsAllowComments,
        paramTracker,
      });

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
