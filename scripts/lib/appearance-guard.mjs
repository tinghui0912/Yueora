import parser from '@babel/parser';
import traverseModule from '@babel/traverse';

const traverse = traverseModule.default || traverseModule;

// Canonical protected primitives & registered patterns set
export const SURFACE_COMPOSITION_PATTERNS = new Set([
  'Surface',
  'StretchedSurfaceLink',
  'ChoiceCard',
  'Stepper',
  'BackLink',
  'PageHeader',
  'SectionHeader',
  'AppPage',
  'EmptyState',
  'CountBadge',
  'StatusIndicator',
  'Metric',
  'PracticeStatCard',
  'PracticeQuickLink',
  'ScoreCard',
  'Notice',
  'InteractiveRow',
  'WeeklyMinutesChart',
  'ScoreZoomViewport',
  'MarketingSection',
  'MarketingFeatureCard',
  'MarketingMediaFrame',
  'PublicPageHero',
  'MarketingCtaBand',
  'MarketingOverlapPanel',
  'HelpCategoryCard',
  'StaffRibbon',
  'AudioWaveform',
  'RhythmGrid',
  'MarketingGraphic',
  'HeroScrollIndicator',
  'HeroMediaBadge',
  'MarketingStatStrip',
  'MarketingFaqList',
  'MarketingFaqGrid',
  'TokenSwatch',
  'TokenStateCard',
  'ToggleSpecimen',
  'Progress',
  'Separator',
  'Badge',
  'Avatar',
  'PlanComparisonTable',
  'PracticeWorkspaceHeader',
  'PracticeCountInOverlay',
  'PracticeRecBadge',
  'PracticeStatusBand',
  'LibraryMobileSubRail',
]);

export const OVERLAY_PRIMITIVES = new Set([
  'DialogContent',
  'DropdownMenuContent',
  'DropdownMenuSubContent',
  'PopoverContent',
  'SheetContent',
]);

export const PROTECTED_PRIMITIVES = new Set([
  'Button',
  'IconButton',
  'MarketingButton',
  ...OVERLAY_PRIMITIVES,
  'SegmentedControl',
  'SegmentedControlItem',
  'FilterTabs',
  'FilterTab',
  ...SURFACE_COMPOSITION_PATTERNS,
]);

// Allowed responsive modifiers for protected primitives
export const ALLOWED_RESPONSIVE_MODIFIERS = new Set(['sm', 'md', 'lg', 'xl', '2xl']);

// Allowed composition utilities on Button / IconButton
export const ALLOWED_BUTTON_COMPOSITION = /^(?:w-|min-w-|max-w-|flex-1$|flex-initial$|flex-auto$|flex-none$|shrink-0$|shrink$|grow-0$|grow$|self-(?:auto|start|end|center|stretch|baseline)$|-?m(?:t|b|l|r|x|y)?-)/;

// Allowed composition utilities on SegmentedControl / FilterTabs switchers
export const ALLOWED_SWITCHER_COMPOSITION = /^(?:w-|min-w-|max-w-|flex-1$|flex-initial$|flex-auto$|flex-none$|flex-wrap$|flex-nowrap$|shrink-0$|shrink$|grow-0$|grow$|self-(?:auto|start|end|center|stretch|baseline)$|-?m(?:t|b|l|r|x|y)?-|overflow-|no-scrollbar$)/;

// Authorized SegmentedControl size variants
export const ALLOWED_SEGMENTED_CONTROL_SIZES = new Set(['regular', 'compact']);

// Allowed composition utilities on DialogContent, DropdownMenuContent, DropdownMenuSubContent, PopoverContent, SheetContent
export const ALLOWED_OVERLAY_COMPOSITION = /^(?:w-|min-w-|max-w-|h-|min-h-|max-h-|overflow-(?:hidden|auto|scroll|visible|x-auto|y-auto|x-hidden|y-hidden)$|-?m(?:t|b|l|r|x|y)?-|hidden$|block$|flex$|inline-flex$)/;

// Banned appearance and motion properties on Surface & lowercase page DOM nodes
export const BANNED_SURFACE_APPEARANCE = /^(?:bg-|border(?:-|$)|divide(?:-|$)|rounded(?:-|$)|shadow(?:-|$)|ring(?:-|$)|outline(?:-|$)|backdrop-|opacity-|transition(?:-|$)|duration(?:-|$)|ease(?:-|$)|-?translate-(?:x|y)-|scale(?:-|$)|rotate(?:-|$)|animate(?:-|$)|fill(?:-|$)|stroke(?:-|$))/;

export const BANNED_DOM_VISUAL_BASE = /^(?:bg-|border(?:-|$)|divide(?:-|$)|rounded(?:-|$)|shadow(?:-|$)|ring(?:-|$)|outline(?:-|$)|transition(?:-|$)|duration(?:-|$)|ease(?:-|$)|-?translate(?:-|$)|scale(?:-|$)|rotate(?:-|$)|animate(?:-|$)|backdrop(?:-|$)|opacity(?:-|$)|fill(?:-|$)|stroke(?:-|$))/;

const ALLOWED_TEXT_LINK_HOVER = /^(?:hover:(?:underline|text-(?:ink-primary|ink-secondary|brand))|focus-visible:outline-none)$/;

// Allowed composition utilities on Surface & registered patterns (layout, grid, flex, spacing, visibility, semantic type roles; zero visual paint/border/radius/shadow/motion)
export const ALLOWED_SURFACE_COMPOSITION = /^(?:relative$|absolute$|fixed$|sticky$|inset-|top-|bottom-|left-|right-|z-|hidden$|w-|min-w-|max-w-|h-|min-h-|max-h-|aspect-|-?m(?:t|b|l|r|x|y)?-|p(?:t|b|l|r|x|y)?-|space-(?:x|y)-|grid$|grid-cols-|col-span-|col-start-|col-end-|row-span-|row-start-|row-end-|flex$|inline-flex$|inline-grid$|inline-block$|block$|inline$|flex-col$|flex-row$|flex-wrap$|flex-nowrap$|flex-1$|flex-initial$|flex-auto$|flex-none$|flex-shrink-0$|shrink-0$|shrink$|grow-0$|grow$|items-|justify-|content-|self-|gap-|select-none$|pointer-events-none$|no-scrollbar$|truncate$|text-(?:left|center|right|justify)$|overflow-|type-(?:hero-title|marketing-title|eyebrow|editorial-quote|marketing-body|display|page-title|section-title|subsection|body|body-small|label|caption|metadata|metric|detail|workspace-title|stat-label|panel-title|mobile-nav)$)/;

// Generic Tailwind radius regex (allowed: rounded-control, rounded-container, rounded-overlay, rounded-full)
export const GENERIC_RADIUS_REGEX = /(?<![a-zA-Z0-9_-])(rounded|rounded-(?:none|sm|md|lg|xl|2xl|3xl)|rounded-(?:t|b|l|r|tl|tr|bl|br)(?:-(?:none|sm|md|lg|xl|2xl|3xl))?)(?![a-zA-Z0-9_-])/;

// Physical surface colors regex
export const PHYSICAL_COLOR_REGEX = /(?<![a-zA-Z0-9_-])(bg-white(?:\/\d+)?|bg-black(?:\/\d+)?)(?![a-zA-Z0-9_-])/;

// Retired Yueora physical colors and tokens regex
export const RETIRED_COLOR_REGEX = /(?:#98661B|#98661b|#895814|#895814|#D39029|#d39029|36\s+70%\s+35%|\bbrand-fill\b|\bbrand-fill-hover\b|\bbrand-fill-foreground\b|\bbrand-hover\b|\bprimitive-gold-[0-9]+\b|\bprimitive-neutral-[0-9]+\b|\bprimitive-ink-[0-9]+\b)/i;

/**
 * Parses a class token into modifiers and base utility.
 * Detects arbitrary selector variants like [&>svg]:
 */
export function parseTokenModifiers(token) {
  const hasArbitraryVariant = /\[[^\]]*[&>_:*][^\]]*\]:/.test(token);
  const parts = token.split(':');
  const base = parts.pop();
  const modifiers = parts;

  return {
    token,
    base,
    modifiers,
    hasArbitraryVariant,
  };
}

/**
 * Extracts class tokens and detects dynamic unanalyzable expressions from an AST node.
 * Returns { tokens: Array<{ token: string, loc: SourceLocation }>, isDynamic: boolean, dynamicExpr: string }
 */
export function extractClassTokens(node) {
  const result = { tokens: [], isDynamic: false, dynamicExpr: null };
  if (!node) return result;

  function walk(n) {
    if (!n) return;
    if (n.type === 'StringLiteral') {
      const parts = n.value.trim().split(/\s+/).filter(Boolean);
      for (const p of parts) {
        result.tokens.push({ token: p, loc: n.loc });
      }
    } else if (n.type === 'JSXExpressionContainer') {
      walk(n.expression);
    } else if (n.type === 'TemplateLiteral') {
      for (const quasi of n.quasis) {
        if (quasi.value && quasi.value.raw) {
          const parts = quasi.value.raw.trim().split(/\s+/).filter(Boolean);
          for (const p of parts) {
            result.tokens.push({ token: p, loc: quasi.loc });
          }
        }
      }
      for (const expr of n.expressions) {
        walk(expr);
      }
    } else if (n.type === 'CallExpression') {
      const calleeName = n.callee.name;
      if (calleeName === 'cn' || calleeName === 'clsx') {
        for (const arg of n.arguments) {
          walk(arg);
        }
      } else {
        result.isDynamic = true;
        result.dynamicExpr = calleeName || 'CallExpression';
      }
    } else if (n.type === 'ArrayExpression') {
      for (const elem of n.elements) {
        walk(elem);
      }
    } else if (n.type === 'ObjectExpression') {
      for (const prop of n.properties) {
        if (prop.type === 'ObjectProperty' || prop.type === 'Property') {
          if (prop.computed) {
            if (prop.key.type === 'StringLiteral') {
              const parts = prop.key.value.trim().split(/\s+/).filter(Boolean);
              for (const p of parts) {
                result.tokens.push({ token: p, loc: prop.key.loc });
              }
            } else {
              result.isDynamic = true;
              result.dynamicExpr = 'computed object key';
            }
          } else {
            if (prop.key.type === 'Identifier') {
              result.tokens.push({ token: prop.key.name, loc: prop.key.loc });
            } else if (prop.key.type === 'StringLiteral') {
              const parts = prop.key.value.trim().split(/\s+/).filter(Boolean);
              for (const p of parts) {
                result.tokens.push({ token: p, loc: prop.key.loc });
              }
            } else {
              result.isDynamic = true;
              result.dynamicExpr = 'non-static object key';
            }
          }
        } else if (prop.type === 'SpreadElement') {
          result.isDynamic = true;
          result.dynamicExpr = 'object spread';
        }
      }
    } else if (n.type === 'ConditionalExpression') {
      walk(n.consequent);
      walk(n.alternate);
    } else if (n.type === 'LogicalExpression') {
      if (n.operator === '&&') {
        // Condition on left, classes on right
        walk(n.right);
      } else {
        walk(n.left);
        walk(n.right);
      }
    } else if (
      n.type === 'TSAsExpression' ||
      n.type === 'TSTypeAssertion' ||
      n.type === 'TSNonNullExpression' ||
      n.type === 'ParenthesizedExpression'
    ) {
      walk(n.expression);
    } else if (
      n.type === 'NullLiteral' ||
      n.type === 'BooleanLiteral' ||
      n.type === 'NumericLiteral'
    ) {
      // Safe non-string literal
    } else {
      result.isDynamic = true;
      result.dynamicExpr = n.name || n.type;
    }
  }

  walk(node);
  return result;
}

function isImportMetaDev(node) {
  if (!node) return false;
  return (
    node.type === 'MemberExpression' &&
    node.property?.name === 'DEV' &&
    node.object?.type === 'MemberExpression' &&
    node.object.property?.name === 'env' &&
    node.object.object?.type === 'MetaProperty'
  );
}

function isDevGated(jsxPath) {
  let curr = jsxPath;
  while (curr) {
    const node = curr.node;
    if (node) {
      if (node.type === 'LogicalExpression' && node.operator === '&&') {
        if (isImportMetaDev(node.left)) return true;
      }
      if (node.type === 'IfStatement') {
        if (isImportMetaDev(node.test)) return true;
      }
    }
    curr = curr.parentPath;
  }
  return false;
}

/**
 * Scans JSX/TSX content for Design System appearance ownership violations.
 * Evaluates without ds-allow bypass: appearance rules are strictly non-negotiable.
 *
 * @param {string} content
 * @param {string} filePath
 * @returns {Array<{ file: string, line: number, matched: string, message: string }>}
 */
// Canonical protected primitive module source mappings
const CANONICAL_SOURCES = [
  {
    match: /components\/ui\/button(?:\.jsx)?$/,
    name: 'Button',
    exports: new Set(['Button', 'buttonVariants']),
  },
  {
    match: /components\/ui\/icon-button(?:\.jsx)?$/,
    name: 'IconButton',
    exports: new Set(['IconButton', 'iconButtonVariants']),
  },
  {
    match: /components\/ui\/badge(?:\.jsx)?$/,
    name: 'Badge',
    exports: new Set(['Badge', 'badgeVariants']),
  },
  {
    match: /components\/ui\/dialog(?:\.jsx)?$/,
    name: 'DialogContent',
    memberMap: { DialogContent: 'DialogContent' },
    exports: new Set([
      'Dialog',
      'DialogPortal',
      'DialogOverlay',
      'DialogTrigger',
      'DialogClose',
      'DialogContent',
      'DialogHeader',
      'DialogFooter',
      'DialogTitle',
      'DialogDescription',
    ]),
  },
  {
    match: /components\/ui\/dropdown-menu(?:\.jsx)?$/,
    name: 'DropdownMenuContent',
    memberMap: {
      DropdownMenuContent: 'DropdownMenuContent',
      DropdownMenuSubContent: 'DropdownMenuSubContent',
    },
    exports: new Set([
      'DropdownMenu',
      'DropdownMenuTrigger',
      'DropdownMenuContent',
      'DropdownMenuItem',
      'DropdownMenuCheckboxItem',
      'DropdownMenuRadioItem',
      'DropdownMenuLabel',
      'DropdownMenuSeparator',
      'DropdownMenuShortcut',
      'DropdownMenuGroup',
      'DropdownMenuPortal',
      'DropdownMenuSub',
      'DropdownMenuSubContent',
      'DropdownMenuSubTrigger',
      'DropdownMenuRadioGroup',
    ]),
  },
  {
    match: /components\/ui\/popover(?:\.jsx)?$/,
    name: 'PopoverContent',
    memberMap: { PopoverContent: 'PopoverContent' },
    exports: new Set(['Popover', 'PopoverTrigger', 'PopoverContent', 'PopoverAnchor']),
  },
  {
    match: /components\/ui\/sheet(?:\.jsx)?$/,
    name: 'SheetContent',
    memberMap: { SheetContent: 'SheetContent' },
    exports: new Set([
      'Sheet',
      'SheetPortal',
      'SheetOverlay',
      'SheetTrigger',
      'SheetClose',
      'SheetContent',
      'SheetHeader',
      'SheetFooter',
      'SheetTitle',
      'SheetDescription',
    ]),
  },
  {
    match: /components\/patterns\/Surface(?:\.jsx)?$/,
    name: 'Surface',
    memberMap: {
      Surface: 'Surface',
      default: 'Surface',
      StretchedSurfaceLink: 'StretchedSurfaceLink',
    },
    exports: new Set(['Surface', 'StretchedSurfaceLink', 'default']),
  },
  {
    match: /components\/patterns\/SegmentedControl(?:\.jsx)?$/,
    name: 'SegmentedControl',
    memberMap: {
      SegmentedControl: 'SegmentedControl',
      SegmentedControlItem: 'SegmentedControlItem',
      default: 'SegmentedControl',
    },
    exports: new Set(['SegmentedControl', 'SegmentedControlItem', 'default']),
  },
  {
    match: /components\/patterns\/FilterTabs(?:\.jsx)?$/,
    name: 'FilterTabs',
    memberMap: {
      FilterTabs: 'FilterTabs',
      FilterTab: 'FilterTab',
      default: 'FilterTabs',
    },
    exports: new Set(['FilterTabs', 'FilterTab', 'default']),
  },
  {
    match: /components\/patterns\/ChoiceCard(?:\.jsx)?$/,
    name: 'ChoiceCard',
    exports: new Set(['ChoiceCard', 'default']),
  },
  {
    match: /components\/patterns\/Stepper(?:\.jsx)?$/,
    name: 'Stepper',
    exports: new Set(['Stepper', 'default']),
  },
  {
    match: /components\/patterns\/BackLink(?:\.jsx)?$/,
    name: 'BackLink',
    exports: new Set(['BackLink', 'default']),
  },
  {
    match: /components\/patterns\/PageHeader(?:\.jsx)?$/,
    name: 'PageHeader',
    exports: new Set(['PageHeader', 'default']),
  },
  {
    match: /components\/patterns\/SectionHeader(?:\.jsx)?$/,
    name: 'SectionHeader',
    exports: new Set(['SectionHeader', 'default']),
  },
  {
    match: /components\/patterns\/AppPage(?:\.jsx)?$/,
    name: 'AppPage',
    exports: new Set(['AppPage', 'default']),
  },
  {
    match: /components\/patterns\/EmptyState(?:\.jsx)?$/,
    name: 'EmptyState',
    exports: new Set(['EmptyState', 'default']),
  },
  {
    match: /components\/patterns\/CountBadge(?:\.jsx)?$/,
    name: 'CountBadge',
    exports: new Set(['CountBadge', 'default']),
  },
  {
    match: /components\/patterns\/StatusIndicator(?:\.jsx)?$/,
    name: 'StatusIndicator',
    exports: new Set(['StatusIndicator', 'default']),
  },
  {
    match: /components\/patterns\/Metric(?:\.jsx)?$/,
    name: 'Metric',
    exports: new Set(['Metric', 'default']),
  },
  {
    match: /components\/patterns\/Notice(?:\.jsx)?$/,
    name: 'Notice',
    exports: new Set(['Notice', 'default']),
  },
  {
    match: /components\/patterns\/InteractiveRow(?:\.jsx)?$/,
    name: 'InteractiveRow',
    exports: new Set(['InteractiveRow', 'default']),
  },
  {
    match: /components\/practice\/PracticeStatCard(?:\.jsx)?$/,
    name: 'PracticeStatCard',
    exports: new Set(['PracticeStatCard', 'default']),
  },
  {
    match: /components\/practice\/PracticeQuickLink(?:\.jsx)?$/,
    name: 'PracticeQuickLink',
    exports: new Set(['PracticeQuickLink', 'default']),
  },
  {
    match: /components\/library\/ScoreCard(?:\.jsx)?$/,
    name: 'ScoreCard',
    exports: new Set(['ScoreCard', 'default']),
  },
  {
    match: /components\/public\/MarketingButton(?:\.jsx)?$/,
    name: 'MarketingButton',
    exports: new Set(['MarketingButton', 'default']),
  },
  {
    match: /components\/help\/HelpSearchInput(?:\.jsx)?$/,
    name: 'HelpSearchInput',
    exports: new Set(['HelpSearchInput', 'default']),
  },
  {
    match: /components\/help\/HelpFormControls(?:\.jsx)?$/,
    name: 'HelpFormControls',
    exports: new Set(['HelpInput', 'HelpSelect', 'HelpTextarea']),
  },
];

export function isOwnerOfPrimitive(filePath, canonicalPrimitive) {
  const norm = String(filePath || '').replace(/\\/g, '/');
  // Registered Pattern Owner exception: PracticeStatCard owns `practice-stat-card-hover`
  // directly on its internal <Surface> per Numis StatCard provenance contract.
  if (canonicalPrimitive === 'Surface' && /components\/practice\/PracticeStatCard(?:\.jsx)?$/.test(norm)) {
    return true;
  }
  for (const cs of CANONICAL_SOURCES) {
    const owns =
      cs.name === canonicalPrimitive ||
      (cs.memberMap && Object.values(cs.memberMap).includes(canonicalPrimitive)) ||
      (cs.exports && cs.exports.has(canonicalPrimitive));
    if (owns && cs.match.test(norm)) {
      return true;
    }
  }
  return false;
}

export function scanComponentConsumerAppearance(content, filePath = 'src/components/anonymous.jsx') {
  return scanPageAppearanceContent(content, filePath, { mode: 'component' });
}

export function scanPageAppearanceContent(content, filePath = 'anonymous.jsx', options = {}) {
  const issues = [];
  const normFile = String(filePath || '').replace(/\\/g, '/');
  const isPageScope =
    options.mode === 'page'
      ? true
      : options.mode === 'component'
        ? false
        : !normFile.includes('components/');

  let ast;
  try {
    ast = parser.parse(content, {
      sourceType: 'module',
      plugins: ['jsx', 'typescript'],
    });
  } catch (err) {
    issues.push({
      file: filePath,
      line: 1,
      matched: 'AST Parse Error',
      message: `Failed to parse AST: ${err.message}`,
    });
    return issues;
  }

  // Ban stale hero documentation / preview references
  const staleHeroMatches = content.matchAll(/(?:hero:\s*52px|Size Hero)/gi);
  for (const m of staleHeroMatches) {
    const line = content.slice(0, m.index).split('\n').length;
    issues.push({
      file: filePath,
      line,
      matched: m[0],
      message: `Stale 'hero 52px' reference detected. Button sizes are strictly canonical: 'xs' (28px), 'sm' (32px), 'md' (36px), 'lg' (40px), 'xl' (44px).`,
    });
  }

  // Map local names and namespace identifiers to canonical primitives
  const localToCanonical = new Map();
  const namespaceImports = new Map();

  function resolveNamespaceMember(cs, memberName) {
    if (!cs || !cs.exports.has(memberName)) return null;
    if (cs.memberMap && cs.memberMap[memberName]) return cs.memberMap[memberName];
    if (cs.name === 'Button' && memberName === 'Button') return 'Button';
    if (cs.name === 'IconButton' && memberName === 'IconButton') return 'IconButton';
    if (SURFACE_COMPOSITION_PATTERNS.has(cs.name) && (memberName === cs.name || memberName === 'default')) {
      return cs.name;
    }
    return null;
  }

  // Pass 1: Build import bindings (named, default, and namespace imports)
  // Guarantees all module import bindings are known regardless of statement order
  traverse(ast, {
    ImportDeclaration(importPath) {
      const source = importPath.node.source.value;
      for (const spec of importPath.node.specifiers) {
        const local = spec.local.name;
        if (spec.type === 'ImportSpecifier') {
          const imported = spec.imported.name;
          for (const cs of CANONICAL_SOURCES) {
            if (cs.match.test(source)) {
              const resolved = resolveNamespaceMember(cs, imported);
              if (resolved) {
                localToCanonical.set(local, resolved);
              }
            }
          }
        } else if (spec.type === 'ImportDefaultSpecifier') {
          for (const cs of CANONICAL_SOURCES) {
            if (cs.match.test(source) && cs.exports.has('default')) {
              localToCanonical.set(local, cs.name);
            }
          }
        } else if (spec.type === 'ImportNamespaceSpecifier') {
          for (const cs of CANONICAL_SOURCES) {
            if (cs.match.test(source)) {
              namespaceImports.set(local, cs);
            }
          }
        }
      }
    },
  });

  function unwrapExpression(node) {
    let current = node;
    while (
      current &&
      (current.type === 'TSAsExpression' ||
        current.type === 'TSTypeAssertion' ||
        current.type === 'TSNonNullExpression' ||
        current.type === 'ParenthesizedExpression')
    ) {
      current = current.expression;
    }
    return current;
  }

  function resolveRhs(rawInit) {
    const init = unwrapExpression(rawInit);
    if (!init) return null;

    if (init.type === 'Identifier') {
      if (localToCanonical.has(init.name)) {
        return localToCanonical.get(init.name);
      }
      if (PROTECTED_PRIMITIVES.has(init.name)) {
        return init.name;
      }
    } else if (init.type === 'MemberExpression' && !init.computed) {
      if (init.object?.type === 'Identifier' && init.property?.type === 'Identifier') {
        const objName = init.object.name;
        const propName = init.property.name;
        if (namespaceImports.has(objName)) {
          const cs = namespaceImports.get(objName);
          return resolveNamespaceMember(cs, propName);
        }
      }
    }
    return null;
  }

  // Pass 2: Resolve supported local aliases and reject mutable aliases of protected primitives
  // Uses fixed-point propagation to handle declaration order independence and multi-hop aliases
  const declaratorCandidates = [];
  traverse(ast, {
    VariableDeclaration(declPath) {
      const kind = declPath.node.kind; // 'const' | 'let' | 'var'
      for (const decl of declPath.node.declarations) {
        declaratorCandidates.push({ kind, decl });
      }
    },
  });

  const reportedMutableNodes = new Set();
  let changed = true;
  let iterations = 0;
  // Structural upper bound: monotonic alias propagation over finite candidates must converge within |candidates| + 1
  const maxIterations = declaratorCandidates.length + 1;

  while (changed && iterations < maxIterations) {
    changed = false;
    iterations++;

    for (const { kind, decl } of declaratorCandidates) {
      const id = decl.id;
      const init = decl.init;
      if (!init || id.type !== 'Identifier') continue;

      const resolved = resolveRhs(init);
      if (!resolved) continue;

      if (kind === 'const') {
        if (!localToCanonical.has(id.name)) {
          localToCanonical.set(id.name, resolved);
          changed = true;
        }
      } else if (kind === 'let' || kind === 'var') {
        if (!reportedMutableNodes.has(decl)) {
          reportedMutableNodes.add(decl);
          issues.push({
            file: filePath,
            line: decl.loc?.start?.line || 1,
            matched: `${kind} ${id.name}`,
            message: `Mutable alias of protected primitive <${resolved}> via '${kind}' is prohibited. Use a const alias or canonical primitive import.`,
          });
        }
        if (!localToCanonical.has(id.name)) {
          localToCanonical.set(id.name, resolved);
          changed = true;
        }
      }
    }
  }

  // Fail closed: If alias propagation did not reach convergence within the structural bound,
  // we cannot safely guarantee primitive identity resolution.
  if (changed) {
    issues.push({
      file: filePath,
      line: 1,
      matched: 'Alias convergence failure',
      message: 'Protected primitive alias propagation did not converge; identity cannot be proven safe.',
    });
  }

  function resolveCanonical(elemNode) {
    if (!elemNode) return null;
    if (elemNode.type === 'JSXIdentifier') {
      const name = elemNode.name;
      if (localToCanonical.has(name)) {
        return localToCanonical.get(name);
      }
      if (PROTECTED_PRIMITIVES.has(name)) {
        return name;
      }
    } else if (elemNode.type === 'JSXMemberExpression') {
      if (elemNode.object.type === 'JSXIdentifier') {
        const objName = elemNode.object.name;
        const propName = elemNode.property?.name;
        if (namespaceImports.has(objName)) {
          const cs = namespaceImports.get(objName);
          const resolved = resolveNamespaceMember(cs, propName);
          if (resolved) return resolved;
        }
      }
    }
    return null;
  }

  // Pass 3: Inspect JSX elements
  traverse(ast, {
    JSXOpeningElement(path) {
      const canonicalPrimitive = resolveCanonical(path.node.name);
      const elemLine = path.node.loc?.start?.line || 1;
      const isComponentOwner = Boolean(!isPageScope && canonicalPrimitive && isOwnerOfPrimitive(filePath, canonicalPrimitive));
      const shouldEnforcePrimitive = Boolean(
        canonicalPrimitive && PROTECTED_PRIMITIVES.has(canonicalPrimitive) && !isComponentOwner
      );

      // Page Native Interactive Elements Guard (Phase 8)
      // Under src/pages/**, pages must compose canonical primitives or domain components.
      // Raw <button>, <select>, <textarea>, or visible <input> outside DEV/demo blocks are banned.
      if (isPageScope && path.node.name.type === 'JSXIdentifier') {
        const rawTag = path.node.name.name;
        if (rawTag === 'button') {
          if (!isDevGated(path)) {
            issues.push({
              file: filePath,
              line: elemLine,
              matched: '<button>',
              message: 'Raw <button> is banned in pages. Pages compose; use canonical primitive <Button>, <IconButton>, or dedicated domain components.',
            });
          }
        } else if (rawTag === 'select') {
          if (!isDevGated(path)) {
            issues.push({
              file: filePath,
              line: elemLine,
              matched: '<select>',
              message: 'Raw <select> is banned in pages. Pages compose; use canonical primitive <NativeSelect> or Radix <Select>.',
            });
          }
        } else if (rawTag === 'textarea') {
          if (!isDevGated(path)) {
            issues.push({
              file: filePath,
              line: elemLine,
              matched: '<textarea>',
              message: 'Raw <textarea> is banned in pages. Pages compose; use canonical form primitive <Textarea>.',
            });
          }
        } else if (rawTag === 'input') {
          if (!isDevGated(path)) {
            let isAllowedHiddenInput = false;
            for (const attr of path.node.attributes) {
              if (attr.type === 'JSXAttribute') {
                if (attr.name?.name === 'type' && (attr.value?.value === 'file' || attr.value?.value === 'hidden')) {
                  isAllowedHiddenInput = true;
                  break;
                }
                if (attr.name?.name === 'hidden' && (attr.value === null || attr.value?.value === true)) {
                  isAllowedHiddenInput = true;
                  break;
                }
                if (attr.name?.name === 'className' && typeof attr.value?.value === 'string' && attr.value.value.includes('hidden')) {
                  isAllowedHiddenInput = true;
                  break;
                }
              }
            }
            if (!isAllowedHiddenInput) {
              issues.push({
                file: filePath,
                line: elemLine,
                matched: '<input>',
                message: 'Raw visible <input> is banned in pages. Pages compose; use canonical form primitive <Input> or <SearchInput>.',
              });
            }
          }
        }
      }

      // 1. Button specific API checks
      if (shouldEnforcePrimitive && canonicalPrimitive === 'Button') {
        for (const attr of path.node.attributes) {
          if (attr.type === 'JSXAttribute') {
            if (attr.name.name === 'variant') {
              const line = attr.loc?.start?.line || elemLine;
              issues.push({
                file: filePath,
                line,
                matched: 'variant=',
                message: `Legacy Button 'variant' prop is retired. Use semantic 'intent' prop (primary, secondary, quiet, danger, subtle, link, inverse, inverse-secondary).`,
              });
            } else if (attr.name.name === 'size') {
              const val = attr.value?.value;
              if (val === 'hero' || val === 'default') {
                const line = attr.loc?.start?.line || elemLine;
                issues.push({
                  file: filePath,
                  line,
                  matched: `size="${val}"`,
                  message: `Legacy Button size '${val}' is retired. Button sizes are strictly canonical: 'xs', 'sm', 'md', 'lg', 'xl'.`,
                });
              }
            }
          }
        }
      }

      // 1b. SegmentedControl size contract check (only 'regular' | 'compact')
      if (shouldEnforcePrimitive && canonicalPrimitive === 'SegmentedControl') {
        for (const attr of path.node.attributes) {
          if (attr.type === 'JSXAttribute' && attr.name.name === 'size') {
            const line = attr.loc?.start?.line || elemLine;
            let sizeVal = null;
            if (attr.value?.type === 'StringLiteral') {
              sizeVal = attr.value.value;
            } else if (attr.value?.type === 'JSXExpressionContainer' && attr.value.expression?.type === 'StringLiteral') {
              sizeVal = attr.value.expression.value;
            }
            if (!sizeVal || !ALLOWED_SEGMENTED_CONTROL_SIZES.has(sizeVal)) {
              issues.push({
                file: filePath,
                line,
                matched: sizeVal ? `size="${sizeVal}"` : 'size={dynamic}',
                message: `Invalid SegmentedControl size '${sizeVal || 'dynamic'}'. Only 'regular' and 'compact' are authorized; third sizes or unvalidated fallbacks are forbidden.`,
              });
            }
          }
        }
      }

      // 1c. Surface border API contract check (strictly 'subtle' | 'brand' | 'none'; boolean compatibility retired)
      if (shouldEnforcePrimitive && canonicalPrimitive === 'Surface') {
        for (const attr of path.node.attributes) {
          if (attr.type === 'JSXAttribute' && attr.name.name === 'border') {
            const line = attr.loc?.start?.line || elemLine;
            const allowedBorders = new Set(['subtle', 'brand', 'none']);
            const reportInvalidBorder = (matched) => {
              issues.push({
                file: filePath,
                line,
                matched,
                message: `Legacy/invalid Surface 'border' prop (${matched}). Surface border is strictly 'subtle' | 'brand' | 'none'; boolean border props are retired.`,
              });
            };
            if (!attr.value) {
              reportInvalidBorder('border (boolean shorthand)');
            } else if (attr.value.type === 'StringLiteral') {
              if (!allowedBorders.has(attr.value.value)) {
                reportInvalidBorder(`border="${attr.value.value}"`);
              }
            } else if (attr.value.type === 'JSXExpressionContainer') {
              const expr = attr.value.expression;
              if (expr.type === 'BooleanLiteral') {
                reportInvalidBorder(`border={${expr.value}}`);
              } else if (expr.type === 'StringLiteral') {
                if (!allowedBorders.has(expr.value)) {
                  reportInvalidBorder(`border={"${expr.value}"}`);
                }
              } else if (expr.type === 'ConditionalExpression') {
                const c = expr.consequent;
                const a = expr.alternate;
                const cOk = c.type === 'StringLiteral' && allowedBorders.has(c.value);
                const aOk = a.type === 'StringLiteral' && allowedBorders.has(a.value);
                if (!cOk || !aOk) {
                  reportInvalidBorder('border={conditional}');
                }
              } else {
                reportInvalidBorder('border={dynamic}');
              }
            }
          }
        }
      }

      // 1d. Notice tone contract & strictly scoped 'dashed' consumer allowlist
      if (shouldEnforcePrimitive && canonicalPrimitive === 'Notice') {
        const normNoticeFile = String(filePath || '').replace(/\\/g, '/');
        const allowedNoticeTones = new Set(['neutral', 'muted', 'dashed', 'danger']);
        const dashedAuthorized =
          /(?:^|\/)src\/pages\/AddScore\.jsx$/.test(normNoticeFile) ||
          /(?:^|\/)src\/pages\/ImportDetail\.jsx$/.test(normNoticeFile);
        const checkToneValue = (val, line, matchedStr) => {
          if (!allowedNoticeTones.has(val)) {
            issues.push({
              file: filePath,
              line,
              matched: matchedStr,
              message: `Invalid Notice 'tone' prop (${matchedStr}). Allowed tones are strictly 'neutral' | 'muted' | 'dashed' | 'danger'.`,
            });
          } else if (val === 'dashed' && !dashedAuthorized) {
            issues.push({
              file: filePath,
              line,
              matched: matchedStr,
              message: `Notice tone="dashed" is strictly scoped to AddScore (camera viewfinder alignment guide) and ImportDetail (static upload/replace placeholder).`,
            });
          }
        };
        for (const attr of path.node.attributes) {
          if (attr.type === 'JSXAttribute' && attr.name.name === 'tone') {
            const line = attr.loc?.start?.line || elemLine;
            if (!attr.value) {
              issues.push({
                file: filePath,
                line,
                matched: 'tone (boolean shorthand)',
                message: `Invalid Notice 'tone' boolean shorthand. Specify 'neutral' | 'muted' | 'dashed' | 'danger'.`,
              });
            } else if (attr.value.type === 'StringLiteral') {
              checkToneValue(attr.value.value, line, `tone="${attr.value.value}"`);
            } else if (attr.value.type === 'JSXExpressionContainer') {
              const expr = attr.value.expression;
              if (expr.type === 'StringLiteral') {
                checkToneValue(expr.value, line, `tone={"${expr.value}"}`);
              } else if (
                expr.type === 'ConditionalExpression' &&
                expr.consequent.type === 'StringLiteral' &&
                expr.alternate.type === 'StringLiteral'
              ) {
                checkToneValue(expr.consequent.value, line, `tone="${expr.consequent.value}"`);
                checkToneValue(expr.alternate.value, line, `tone="${expr.alternate.value}"`);
              } else {
                issues.push({
                  file: filePath,
                  line,
                  matched: 'tone={dynamic}',
                  message: `Dynamic Notice 'tone' expression is prohibited. Notice tone must be statically verifiable ('neutral' | 'muted' | 'dashed' | 'danger').`,
                });
              }
            }
          }
        }
      }

      // 1e. Overlay asChild ownership closure (fail closed on truthy/dynamic asChild across consumers)
      if (shouldEnforcePrimitive && OVERLAY_PRIMITIVES.has(canonicalPrimitive)) {
        for (const attr of path.node.attributes) {
          if (attr.type === 'JSXAttribute' && attr.name.name === 'asChild') {
            const line = attr.loc?.start?.line || elemLine;
            let isExplicitFalse = false;
            let matched = 'asChild';
            if (attr.value?.type === 'JSXExpressionContainer') {
              const expr = unwrapExpression(attr.value.expression);
              if (expr?.type === 'BooleanLiteral' && expr.value === false) {
                isExplicitFalse = true;
              } else if (expr?.type === 'BooleanLiteral' && expr.value === true) {
                matched = 'asChild={true}';
              } else {
                matched = 'asChild={dynamic}';
              }
            } else if (attr.value) {
              matched = 'asChild={dynamic}';
            }
            if (!isExplicitFalse) {
              issues.push({
                file: filePath,
                line,
                matched,
                message: `Protected overlay primitive <${canonicalPrimitive}> prohibits '${matched}' in consumers. Overlay visual ownership cannot be delegated via Slot/asChild.`,
              });
            }
          }
        }
      }

      // 2. Reject spread attributes on protected primitives & page DOM/Link nodes (Fail Closed)
      const rawTagName = path.node.name.type === 'JSXIdentifier' ? path.node.name.name : null;
      const isPageDomOrLink = isPageScope && rawTagName && (/^[a-z]/.test(rawTagName) || rawTagName === 'Link');
      const scopeLabel = isPageScope ? 'page' : 'component consumer';

      if (shouldEnforcePrimitive || isPageDomOrLink) {
        for (const attr of path.node.attributes) {
          if (attr.type === 'JSXSpreadAttribute') {
            issues.push({
              file: filePath,
              line: attr.loc?.start?.line || elemLine,
              matched: `{...${attr.argument?.name || 'props'}}`,
              message: `JSX spread attribute on ${canonicalPrimitive ? `protected primitive <${canonicalPrimitive}>` : `page element <${rawTagName}>`} is prohibited${isPageScope ? '' : ' in component consumers'}. Appearance must be statically verifiable without spread evasion.`,
            });
          } else if ((isPageDomOrLink || shouldEnforcePrimitive) && attr.type === 'JSXAttribute' && attr.name.name === 'style') {
            issues.push({
              file: filePath,
              line: attr.loc?.start?.line || elemLine,
              matched: 'style={...}',
              message: isPageDomOrLink
                ? `Inline style={{...}} on page element <${rawTagName}> is banned. Encapsulate visual behavior in a registered Design System primitive or pattern.`
                : `Inline style={{...}} on protected primitive <${canonicalPrimitive}> is prohibited${isPageScope ? '' : ' in component consumers'}. Consumers may not override primitive visuals via style.`,
            });
          }
        }
      }

      // 3. ClassName checks across elements
      for (const attr of path.node.attributes) {
        if (attr.type === 'JSXAttribute' && attr.name.name === 'className') {
          const classData = extractClassTokens(attr.value);

          // Fail Closed: Dynamic unanalyzable className on ANY protected primitive or page DOM/Link element is rejected
          if (classData.isDynamic && (shouldEnforcePrimitive || isPageDomOrLink)) {
            const targetDesc = canonicalPrimitive ? `protected primitive <${canonicalPrimitive}>` : `page element <${rawTagName}>`;
            issues.push({
              file: filePath,
              line: attr.loc?.start?.line || elemLine,
              matched: classData.dynamicExpr || 'dynamic expression',
              message: `Dynamic unanalyzable className on ${targetDesc} (${classData.dynamicExpr || 'expression'}) is banned. Appearance must remain statically verifiable.`,
            });
          }

          // Evaluate individual extracted tokens
          for (const item of classData.tokens) {
            const token = item.token;
            const line = item.loc?.start?.line || elemLine;
            const { base, modifiers, hasArbitraryVariant } = parseTokenModifiers(token);

            // C-dom. Page-level Visual Invention Guard on lowercase DOM elements & <Link>
            if (isPageDomOrLink) {
              const isLinkElement = rawTagName === 'a' || rawTagName === 'Link';
              const nonResponsive = modifiers.find((m) => !ALLOWED_RESPONSIVE_MODIFIERS.has(m));
              const isApprovedLinkHover = isLinkElement && ALLOWED_TEXT_LINK_HOVER.test(token);

              if (hasArbitraryVariant) {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Arbitrary selector variant on page <${rawTagName}>: [${token}] is prohibited. Descendant and arbitrary visual styling belongs in Design System components.`,
                });
              } else if (nonResponsive && !isApprovedLinkHover) {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Page-level interaction styling on <${rawTagName}>: [${token}]. Interactive visuals, hover states, transitions, and focus rings must come from Design System primitives/patterns.`,
                });
              } else if (BANNED_DOM_VISUAL_BASE.test(base) || /^text-\[#[^\]]+\]$/.test(base)) {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Page-level visual invention on <${rawTagName}>: [${token}]. Pages compose structure and spacing; surfaces, borders, dividers, radii, shadows, motion, and paint utilities must come from registered Design System components.`,
                });
              }
            }

            // A. Button, IconButton & MarketingButton Composition Allowlist
            if (
              shouldEnforcePrimitive &&
              (canonicalPrimitive === 'Button' ||
                canonicalPrimitive === 'IconButton' ||
                canonicalPrimitive === 'MarketingButton')
            ) {
              if (hasArbitraryVariant) {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Arbitrary selector variant on <${canonicalPrimitive}> className: [${token}] is prohibited. Descendant and arbitrary styling must not be applied to primitives from page or component consumers.`,
                });
              } else {
                const nonResponsive = modifiers.find((m) => !ALLOWED_RESPONSIVE_MODIFIERS.has(m));
                if (nonResponsive) {
                  issues.push({
                    file: filePath,
                    line,
                    matched: token,
                    message: `Non-responsive modifier '${nonResponsive}' on <${canonicalPrimitive}> className: [${token}]. <${canonicalPrimitive}> completely owns appearance, hover, active, and focus states.`,
                  });
                } else if (!ALLOWED_BUTTON_COMPOSITION.test(base)) {
                  issues.push({
                    file: filePath,
                    line,
                    matched: token,
                    message: `Non-composition utility on <${canonicalPrimitive}>: [${token}]. <${canonicalPrimitive}> completely owns its visual appearance. Only external composition utilities (w-*, min-w-*, max-w-*, flex-1, shrink-0, self-*, m-*) are allowed.`,
                  });
                }
              }
            }

            // B. Overlay Primitives (DialogContent, DropdownMenuContent, DropdownMenuSubContent, PopoverContent, SheetContent) Composition Allowlist
            if (
              shouldEnforcePrimitive &&
              (canonicalPrimitive === 'DialogContent' ||
                canonicalPrimitive === 'DropdownMenuContent' ||
                canonicalPrimitive === 'DropdownMenuSubContent' ||
                canonicalPrimitive === 'PopoverContent' ||
                canonicalPrimitive === 'SheetContent')
            ) {
              if (hasArbitraryVariant) {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Arbitrary selector variant on <${canonicalPrimitive}> className: [${token}] is prohibited.`,
                });
              } else {
                const nonResponsive = modifiers.find((m) => !ALLOWED_RESPONSIVE_MODIFIERS.has(m));
                if (nonResponsive) {
                  issues.push({
                    file: filePath,
                    line,
                    matched: token,
                    message: `Non-responsive modifier '${nonResponsive}' on <${canonicalPrimitive}> className: [${token}]. Overlay primitives own interaction and focus appearance.`,
                  });
                } else if (!ALLOWED_OVERLAY_COMPOSITION.test(base)) {
                  issues.push({
                    file: filePath,
                    line,
                    matched: token,
                    message: `Non-composition utility on <${canonicalPrimitive}>: [${token}]. Primitive owns visual appearance (surface, border, shadow, radius, padding); consumer only declares dimensions/composition (w-*, max-w-*, overflow-*).`,
                  });
                }
              }
            }

            // D. Switcher Primitives (SegmentedControl, SegmentedControlItem, FilterTabs, FilterTab) Composition Allowlist
            if (
              shouldEnforcePrimitive &&
              (canonicalPrimitive === 'SegmentedControl' ||
                canonicalPrimitive === 'SegmentedControlItem' ||
                canonicalPrimitive === 'FilterTabs' ||
                canonicalPrimitive === 'FilterTab')
            ) {
              if (hasArbitraryVariant) {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Arbitrary selector variant on <${canonicalPrimitive}> className: [${token}] is prohibited.`,
                });
              } else {
                const nonResponsive = modifiers.find((m) => !ALLOWED_RESPONSIVE_MODIFIERS.has(m));
                if (nonResponsive) {
                  issues.push({
                    file: filePath,
                    line,
                    matched: token,
                    message: `Non-responsive modifier '${nonResponsive}' on <${canonicalPrimitive}> className: [${token}]. <${canonicalPrimitive}> completely owns appearance, colors, shadows, and interaction states.`,
                  });
                } else if (!ALLOWED_SWITCHER_COMPOSITION.test(base)) {
                  issues.push({
                    file: filePath,
                    line,
                    matched: token,
                    message: `Non-composition utility on <${canonicalPrimitive}>: [${token}]. Switcher appearance, padding, radii, colors, and shadows are owned by the Design System primitive.`,
                  });
                }
              }
            }

            // C. Surface & Registered Pattern Composition Allowlist & Appearance Protection
            if (shouldEnforcePrimitive && SURFACE_COMPOSITION_PATTERNS.has(canonicalPrimitive)) {
              if (hasArbitraryVariant) {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Arbitrary selector variant on <${canonicalPrimitive}> className: [${token}] is prohibited.`,
                });
              } else {
                const nonResponsive = modifiers.find((m) => !ALLOWED_RESPONSIVE_MODIFIERS.has(m));
                if (nonResponsive) {
                  issues.push({
                    file: filePath,
                    line,
                    matched: token,
                    message: `Non-responsive modifier '${nonResponsive}' on <${canonicalPrimitive}> className: [${token}]. <${canonicalPrimitive}> completely owns interaction states, hover, active, focus, and motion.`,
                  });
                } else if (BANNED_SURFACE_APPEARANCE.test(base)) {
                  issues.push({
                    file: filePath,
                    line,
                    matched: token,
                    message: `${canonicalPrimitive} appearance override in ${scopeLabel} JSX: [${token}]. <${canonicalPrimitive}> owns tone, border, radius, elevation, and motion; do not override via className.`,
                  });
                } else if (!ALLOWED_SURFACE_COMPOSITION.test(base)) {
                  issues.push({
                    file: filePath,
                    line,
                    matched: token,
                    message: `Non-composition utility on <${canonicalPrimitive}>: [${token}]. <${canonicalPrimitive}> owns appearance.`,
                  });
                }
              }
            }

            if (isPageScope) {
              // D. Direct page shadow tokens on non-primitive elements
              if (base === 'shadow-overlay' || base === 'shadow-raised') {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Direct shadow token '${token}' is banned in pages. Pages compose; elevated surfaces must be declared via <Surface elevation="..."> or canonical overlay primitives.`,
                });
              }

              // E. Arbitrary shadow
              if (/^shadow-\[[^\]]+\]$/.test(base)) {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Arbitrary shadow '${token}' is banned in pages. Shadows are reserved for elevated surfaces using canonical tokens: shadow-overlay or shadow-raised.`,
                });
              }

              // F. Generic Tailwind shadow
              if (/^shadow-(?:sm|md|lg|xl|2xl)$/.test(base) || base === 'shadow') {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Generic elevation '${token}' is banned in pages. Standard panels are flat by default. Overlays strictly use shadow-overlay or shadow-raised.`,
                });
              }

              // G. Arbitrary radius
              if (/^rounded-\[[^\]]+\]$/.test(base)) {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Arbitrary radius '${token}' is banned in pages. Pages compose; the Design System decides appearance via semantic radii (rounded-control, rounded-container, rounded-overlay, rounded-full).`,
                });
              }

              // H. Generic Tailwind radius
              if (GENERIC_RADIUS_REGEX.test(base)) {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Generic radius '${token}' is banned in pages. Pages compose; the Design System decides appearance via semantic radii (rounded-control, rounded-container, rounded-overlay, rounded-full).`,
                });
              }

              // I. Physical background colors
              if (PHYSICAL_COLOR_REGEX.test(base)) {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Physical color '${token}' is banned in pages. Surfaces must be mediated by semantic tokens (bg-surface-panel, bg-surface-canvas, text-white, text-ink-primary).`,
                });
              }
            }

            // J. Retired Yueora colors and tokens (all scanned scopes)
            if (isPageScope || shouldEnforcePrimitive) {
              if (RETIRED_COLOR_REGEX.test(token) || RETIRED_COLOR_REGEX.test(base)) {
                issues.push({
                  file: filePath,
                  line,
                  matched: token,
                  message: `Retired Yueora color/token '${token}' is banned. Only approved Numis reference colors and semantic tokens are permitted.`,
                });
              }
            }
          }
        }
      }
    },
  });

  return issues;
}
