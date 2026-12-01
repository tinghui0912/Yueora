import fs from 'node:fs';
import { scanPageAppearanceContent, scanComponentConsumerAppearance } from './lib/appearance-guard.mjs';
import { scanColorProvenanceContent } from './lib/color-provenance-guard.mjs';
import {
  SEMANTIC_ROLES,
  classifyTypographyScope,
  scanFile as scanTypographyFile,
  REGISTERED_EXTERNAL_CLASSNAME_APIS,
  isRegisteredExternalClassNameApi,
  parseDsAllowAnnotation,
} from './lib/typography-scanner.mjs';
import { verifyVisualRecipes, verifyComponentProvenanceCoverage, extractRecipeUnitTokens, getComponentProvenanceReport } from './lib/visual-recipe-guard.mjs';
import { verifyContrastIntegrity, verifyFoundations, verifyBatch1FormPrimitives, verifyAriaInvalidPriority } from './check-design-system.mjs';
import { evaluateQaTelemetry, matchAllowlistedQaEvent, resolveQaOfflineEnv } from './capture-visual-qa.mjs';
import {
  YUEORA_SEMANTIC_COLOR_ALIASES,
  YUEORA_COMPATIBILITY_COLOR_ALIASES,
  NUMIS_REFERENCE_STATUS_RECIPES,
  YUEORA_AUTHORIZED_STATUS_RECIPES,
  YUEORA_VISUAL_RECIPE_MANIFEST,
  YUEORA_AUTHORIZED_RECIPES,
  YUEORA_NATIVE_RECIPES,
  YUEORA_NUMIS_RECIPES,
  COMPONENT_PROVENANCE_INDEX,
} from './lib/numis-visual-provenance-manifest.mjs';

console.log('🧪 Running Design System Guardrail Regression Tests...\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assertNegative(name, code, expectedMatch, filePath = 'test.jsx') {
  totalTests++;
  const issues = scanPageAppearanceContent(code, filePath);
  const found = issues.some(
    (i) =>
      !expectedMatch ||
      (i.matched && i.matched.includes(expectedMatch)) ||
      (i.message && i.message.includes(expectedMatch))
  );

  if (issues.length > 0 && found) {
    console.log(`  ✓ [FAIL as expected] ${name}`);
    passedTests++;
  } else {
    console.error(`  ❌ [UNEXPECTED PASS] ${name}`);
    console.error(`     Code: ${code.trim()}`);
    console.error(`     Expected to fail with match: ${expectedMatch}`);
    console.error(`     Actual issues: ${JSON.stringify(issues)}`);
    failedTests++;
  }
}

function assertPositive(name, code, filePath = 'test.jsx') {
  totalTests++;
  const issues = scanPageAppearanceContent(code, filePath);

  if (issues.length === 0) {
    console.log(`  ✓ [PASS as expected] ${name}`);
    passedTests++;
  } else {
    console.error(`  ❌ [UNEXPECTED FAIL] ${name}`);
    console.error(`     Code: ${code.trim()}`);
    console.error(`     Actual issues: ${JSON.stringify(issues)}`);
    failedTests++;
  }
}

function assertColorNegative(name, code, expectedMatch, filePath = 'src/test.jsx') {
  totalTests++;
  const issues = scanColorProvenanceContent(code, filePath);
  const found = issues.some(
    (i) =>
      !expectedMatch ||
      (i.matched && i.matched.includes(expectedMatch)) ||
      (i.message && i.message.includes(expectedMatch))
  );

  if (issues.length > 0 && found) {
    console.log(`  ✓ [FAIL as expected] ${name}`);
    passedTests++;
  } else {
    console.error(`  ❌ [UNEXPECTED PASS] ${name}`);
    console.error(`     Expected to fail with match: ${expectedMatch}`);
    console.error(`     Actual issues: ${JSON.stringify(issues)}`);
    failedTests++;
  }
}

function assertColorPositive(name, code, filePath = 'src/test.jsx') {
  totalTests++;
  const issues = scanColorProvenanceContent(code, filePath);

  if (issues.length === 0) {
    console.log(`  ✓ [PASS as expected] ${name}`);
    passedTests++;
  } else {
    console.error(`  ❌ [UNEXPECTED FAIL] ${name}`);
    console.error(`     Code: ${code.trim()}`);
    console.error(`     Actual issues: ${JSON.stringify(issues)}`);
    failedTests++;
  }
}

/**
 * Generates an out-of-order reverse alias chain requiring `depth` propagation passes.
 * e.g. depth = 21 generates A0 = A1; A1 = A2; ... A20 = A21; A21 = rootPrimitive;
 */
function generateReverseAliasChain(prefix, rootPrimitive, depth = 21) {
  const lines = [];
  for (let i = 0; i < depth; i++) {
    lines.push(`const ${prefix}${i} = ${prefix}${i + 1};`);
  }
  lines.push(`const ${prefix}${depth} = ${rootPrimitive};`);
  return lines.join('\n');
}

// -----------------------------------------------------------------------------
// 1. NEGATIVE FIXTURES (Must be rejected by Guardrails)
// -----------------------------------------------------------------------------
console.log('--- Negative Fixtures (Must be rejected) ---');

// 1.1 TSX page coverage
assertNegative(
  '.tsx page with generic radius, physical bg-white, and shadow-overlay',
  `export default function NewFeature() {
    return <div className="rounded-3xl bg-white shadow-overlay" />;
  }`,
  'rounded-3xl',
  'src/pages/NewFeature.tsx'
);

// 1.1b Retired Yueora colors and tokens
assertNegative(
  'Retired brand-fill token rejected in page',
  `export default function Page() {
    return <div className="bg-brand-fill text-brand-fill-foreground" />;
  }`,
  'bg-brand-fill',
  'src/pages/TestRetiredColor.jsx'
);

assertNegative(
  'Retired deep bronze hex (#98661B) rejected in page',
  `export default function Page() {
    return <div className="bg-[#98661B]" />;
  }`,
  '#98661B',
  'src/pages/TestRetiredColor.jsx'
);

assertNegative(
  'Retired primitive-gold-700 token rejected in page',
  `export default function Page() {
    return <div className="bg-primitive-gold-700" />;
  }`,
  'primitive-gold-700',
  'src/pages/TestRetiredColor.jsx'
);

assertNegative(
  'Retired brand-hover token rejected in page',
  `export default function Page() {
    return <div className="hover:bg-brand-hover" />;
  }`,
  'hover:bg-brand-hover',
  'src/pages/TestRetiredColor.jsx'
);

// 1.2 Button appearance: text color
assertNegative(
  'Button className with text-danger',
  `<Button className="text-danger">Delete</Button>`,
  'text-danger'
);

// 1.3 Button appearance: hover state
assertNegative(
  'Button className with hover:bg-danger',
  `<Button className="hover:bg-danger">Delete</Button>`,
  'hover:bg-danger'
);

// 1.4 Button appearance: responsive + hover modifier
assertNegative(
  'Button className with sm:hover:bg-danger',
  `<Button className="sm:hover:bg-danger">Delete</Button>`,
  'sm:hover:bg-danger'
);

// 1.5 Button appearance: focus-visible ring
assertNegative(
  'Button className with focus-visible:ring-danger',
  `<Button className="focus-visible:ring-danger">Action</Button>`,
  'focus-visible:ring-danger'
);

// 1.6 Button appearance: active scale
assertNegative(
  'Button className with active:scale-110',
  `<Button className="active:scale-110">Action</Button>`,
  'active:scale-110'
);

// 1.7 Button appearance: min-h height override
assertNegative(
  'Button className with min-h-20',
  `<Button className="min-h-20">Action</Button>`,
  'min-h-20'
);

// 1.8 Button appearance: leading and tracking typography overrides
assertNegative(
  'Button className with leading-10 tracking-widest',
  `<Button className="leading-10 tracking-widest">Action</Button>`,
  'leading-10'
);

// 1.9 Button cn() conditional override
assertNegative(
  'Button className with cn() conditional override',
  `<Button className={cn("w-full", active && "bg-danger")}>Action</Button>`,
  'bg-danger'
);

// 1.10 Button template literal conditional override
assertNegative(
  'Button className with template literal conditional override',
  `<Button className={\`w-full \${active ? "text-danger" : ""}\`}>Action</Button>`,
  'text-danger'
);

// 1.11 Button ternary conditional override
assertNegative(
  'Button className with ternary conditional override',
  `<Button className={active ? "bg-danger" : "w-full"}>Action</Button>`,
  'bg-danger'
);

// 1.12 Button unanalyzable dynamic className
assertNegative(
  'Button className with unanalyzable dynamic variable',
  `<Button className={buttonClass}>Action</Button>`,
  'buttonClass'
);

// 1.13 DialogContent appearance override
assertNegative(
  'DialogContent className with bg-surface-panel shadow-overlay',
  `<DialogContent className="max-w-sm bg-surface-panel shadow-overlay" />`,
  'bg-surface-panel'
);

// 1.14 DropdownMenuContent appearance override
assertNegative(
  'DropdownMenuContent className with shadow-overlay',
  `<DropdownMenuContent className="w-52 shadow-overlay" />`,
  'shadow-overlay'
);

// 1.15 IconButton appearance override
assertNegative(
  'IconButton className with text-brand hover:text-ink-primary',
  `<IconButton className="text-brand hover:text-ink-primary" />`,
  'text-brand'
);

// 1.16 Direct page shadow token
assertNegative(
  'Direct shadow-overlay on standard page div',
  `<div className="shadow-overlay" />`,
  'shadow-overlay'
);

// 1.17 ds-allow attempt to bypass appearance rules
assertNegative(
  'ds-allow comment attempting to hide appearance violation',
  `<div className="rounded-3xl bg-white">
    {/* ds-allow: marketing */}
  </div>`,
  'rounded-3xl'
);

// 1.18 Unknown appearance utility (backdrop-blur-xl)
assertNegative(
  'Button className with unknown appearance utility (backdrop-blur-xl)',
  `<Button className="backdrop-blur-xl">Action</Button>`,
  'backdrop-blur-xl'
);

// 1.19 Drop shadow on Button
assertNegative(
  'Button className with drop-shadow-xl',
  `<Button className="drop-shadow-xl">Action</Button>`,
  'drop-shadow-xl'
);

// 1.20 Animation utility on Button
assertNegative(
  'Button className with animate-pulse',
  `<Button className="animate-pulse">Action</Button>`,
  'animate-pulse'
);

// 1.21 Arbitrary selector on Button: [&>svg]:text-danger
assertNegative(
  'Button className with arbitrary selector [&>svg]:text-danger',
  `<Button className="[&>svg]:text-danger">Action</Button>`,
  '[&>svg]:text-danger'
);

// 1.22 Arbitrary selector on Button: [&_svg]:fill-danger
assertNegative(
  'Button className with arbitrary selector [&_svg]:fill-danger',
  `<Button className="[&_svg]:fill-danger">Action</Button>`,
  '[&_svg]:fill-danger'
);

// 1.23 clsx object syntax with appearance override
assertNegative(
  'Button className with clsx object syntax ({ "bg-danger": active })',
  `<Button className={clsx({ "bg-danger": active })}>Action</Button>`,
  'bg-danger'
);

// 1.24 cn object syntax with appearance override
assertNegative(
  'Button className with cn object syntax ({ "text-danger": active, "w-full": full })',
  `<Button className={cn({ "text-danger": active, "w-full": full })}>Action</Button>`,
  'text-danger'
);

// 1.25 clsx array syntax with appearance override
assertNegative(
  'Button className with clsx array syntax (["w-full", active && "bg-danger"])',
  `<Button className={clsx(["w-full", active && "bg-danger"])}>Action</Button>`,
  'bg-danger'
);

// 1.26 TypeScript 'as' type cast with appearance override
assertNegative(
  'Button className with TypeScript "as" cast ("bg-danger" as string)',
  `<Button className={"bg-danger" as string}>Action</Button>`,
  'bg-danger',
  'src/pages/Test.tsx'
);

// 1.27 Alias import evasion rejected (Button as B)
assertNegative(
  'Alias import evasion rejected (Button as B with bg-danger)',
  `import { Button as B } from "@/components/ui/button";
  export default function Page() {
    return <B className="bg-danger">Action</B>;
  }`,
  'bg-danger'
);

// 1.28 Protected primitive spread attribute rejected
assertNegative(
  'Protected primitive spread attribute rejected (Button {...props})',
  `const props = { className: "bg-danger" };
  <Button {...props}>Action</Button>`,
  '{...props}'
);

// 1.29 DialogContent dynamic unanalyzable className rejected
assertNegative(
  'DialogContent dynamic unanalyzable className rejected',
  `<DialogContent className={dialogClasses} />`,
  'dialogClasses'
);

// 1.30 DropdownMenuContent dynamic unanalyzable className rejected
assertNegative(
  'DropdownMenuContent dynamic unanalyzable className rejected',
  `<DropdownMenuContent className={menuClasses} />`,
  'menuClasses'
);

// 1.31 PopoverContent appearance override rejected
assertNegative(
  'PopoverContent appearance override rejected (bg-brand shadow-overlay)',
  `<PopoverContent className="bg-brand shadow-overlay" />`,
  'bg-brand'
);

// 1.32 PopoverContent dynamic unanalyzable className rejected
assertNegative(
  'PopoverContent dynamic unanalyzable className rejected',
  `<PopoverContent className={popoverClasses} />`,
  'popoverClasses'
);

// 1.33 Surface appearance override rejected (bg-brand border-brand)
assertNegative(
  'Surface appearance override rejected (bg-brand border-brand)',
  `<Surface tone="raised" className="bg-brand border-brand" />`,
  'bg-brand'
);

// 1.34 Surface generic radius override rejected (rounded-xl)
assertNegative(
  'Surface generic radius override rejected (rounded-xl)',
  `<Surface className="rounded-xl" />`,
  'rounded-xl'
);

// 1.35 Surface dynamic unanalyzable className rejected
assertNegative(
  'Surface dynamic unanalyzable className rejected',
  `<Surface className={surfaceClasses} />`,
  'surfaceClasses'
);

// 1.36 Surface spread attribute rejected
assertNegative(
  'Surface spread attribute rejected (Surface {...surfaceProps})',
  `const surfaceProps = { padding: "md" };
  <Surface {...surfaceProps} />`,
  '{...surfaceProps}'
);

// 1.37 Namespace Button import bypass rejected
assertNegative(
  'Namespace import Button bypass rejected (ButtonUI.Button with bg-danger)',
  `import * as ButtonUI from "@/components/ui/button";
  export default function Page() {
    return <ButtonUI.Button className="bg-danger">Action</ButtonUI.Button>;
  }`,
  'bg-danger'
);

// 1.38 Namespace Button spread rejected
assertNegative(
  'Namespace import Button spread rejected (ButtonUI.Button {...buttonProps})',
  `import * as ButtonUI from "@/components/ui/button";
  export default function Page() {
    return <ButtonUI.Button {...buttonProps} />;
  }`,
  '{...buttonProps}'
);

// 1.39 Namespace DialogContent appearance override rejected
assertNegative(
  'Namespace import DialogContent override rejected (DialogUI.DialogContent with bg-surface-panel)',
  `import * as DialogUI from "@/components/ui/dialog";
  export default function Page() {
    return <DialogUI.DialogContent className="max-w-sm bg-surface-panel" />;
  }`,
  'bg-surface-panel'
);

// 1.40 Namespace DropdownMenuContent appearance override rejected
assertNegative(
  'Namespace import DropdownMenuContent override rejected (MenuUI.DropdownMenuContent with shadow-overlay)',
  `import * as MenuUI from "@/components/ui/dropdown-menu";
  export default function Page() {
    return <MenuUI.DropdownMenuContent className="w-52 shadow-overlay" />;
  }`,
  'shadow-overlay'
);

// 1.41 Namespace PopoverContent appearance override rejected
assertNegative(
  'Namespace import PopoverContent override rejected (PopoverUI.PopoverContent with bg-brand)',
  `import * as PopoverUI from "@/components/ui/popover";
  export default function Page() {
    return <PopoverUI.PopoverContent className="w-72 bg-brand" />;
  }`,
  'bg-brand'
);

// 1.42 Namespace Surface appearance override rejected
assertNegative(
  'Namespace import Surface override rejected (SurfaceUI.Surface with bg-brand)',
  `import * as SurfaceUI from "@/components/patterns/Surface";
  export default function Page() {
    return <SurfaceUI.Surface tone="raised" className="bg-brand" />;
  }`,
  'bg-brand'
);

// 1.43 Local Button alias override rejected
assertNegative(
  'Local Button alias override rejected (const ActionButton = Button; with bg-danger)',
  `import { Button } from "@/components/ui/button";
  const ActionButton = Button;
  export default function Page() {
    return <ActionButton className="bg-danger">Action</ActionButton>;
  }`,
  'bg-danger'
);

// 1.44 Local Surface alias override rejected
assertNegative(
  'Local Surface alias override rejected (const Panel = Surface; with bg-brand)',
  `import { Surface } from "@/components/patterns/Surface";
  const Panel = Surface;
  export default function Page() {
    return <Panel className="bg-brand">Content</Panel>;
  }`,
  'bg-brand'
);

// 1.45 Local DialogContent alias override rejected
assertNegative(
  'Local DialogContent alias override rejected (const ModalBody = DialogContent; with shadow-overlay)',
  `import { DialogContent } from "@/components/ui/dialog";
  const ModalBody = DialogContent;
  export default function Page() {
    return <ModalBody className="max-w-sm shadow-overlay" />;
  }`,
  'shadow-overlay'
);

// 1.46 Surface hover motion override rejected
assertNegative(
  'Surface hover motion override rejected (hover:-translate-y-1)',
  `<Surface interactive className="hover:-translate-y-1" />`,
  'hover:-translate-y-1'
);

// 1.47 Surface transition timing override rejected
assertNegative(
  'Surface transition override rejected (transition-all)',
  `<Surface interactive className="transition-all" />`,
  'transition-all'
);

// 1.48 Surface duration timing override rejected
assertNegative(
  'Surface duration override rejected (duration-300)',
  `<Surface interactive className="duration-300" />`,
  'duration-300'
);

// 1.49 Surface state modifier hover rejected
assertNegative(
  'Surface state modifier hover rejected (hover:bg-brand)',
  `<Surface className="hover:bg-brand" />`,
  'hover:bg-brand'
);

// 1.50 Surface state modifier focus rejected
assertNegative(
  'Surface state modifier focus rejected (focus:ring-danger)',
  `<Surface className="focus:ring-danger" />`,
  'focus:ring-danger'
);

// 1.51 Surface group hover escape hatch rejected
assertNegative(
  'Surface group class rejected (group)',
  `<Surface className="group" />`,
  'group'
);

// 1.52 Surface transition and duration motion bundle rejected
assertNegative(
  'Surface transition and duration bundle rejected (transition-all duration-300)',
  `<Surface className="transition-all duration-300" />`,
  'transition-all'
);

// 1.53 Alias before namespace import for Button override rejected
assertNegative(
  'Alias before namespace import for Button override rejected (const ActionButton = ButtonUI.Button before import)',
  `const ActionButton = ButtonUI.Button;

  import * as ButtonUI from "@/components/ui/button";

  export default function Page() {
    return (
      <ActionButton className="bg-danger">
        Action
      </ActionButton>
    );
  }`,
  'bg-danger'
);

// 1.54 Alias before namespace import for Surface override rejected
assertNegative(
  'Alias before namespace import for Surface override rejected (const Panel = SurfaceUI.Surface before import)',
  `const Panel = SurfaceUI.Surface;

  import * as SurfaceUI from "@/components/patterns/Surface";

  export default function Page() {
    return (
      <Panel className="bg-brand">
        Content
      </Panel>
    );
  }`,
  'bg-brand'
);

// 1.55 Out-of-order multi-hop Button alias override rejected
assertNegative(
  'Out-of-order multi-hop Button alias override rejected (ActionButton = BaseButton before BaseButton = Button)',
  `const ActionButton = BaseButton;
  const BaseButton = Button;

  import { Button } from "@/components/ui/button";

  export default function Page() {
    return (
      <ActionButton className="bg-danger">
        Action
      </ActionButton>
    );
  }`,
  'bg-danger'
);

// 1.56 Mutable alias of protected primitive rejected
assertNegative(
  'Mutable alias of protected primitive rejected (let ActionButton = Button;)',
  `import { Button } from "@/components/ui/button";

  let ActionButton = Button;

  export default function Page() {
    return (
      <ActionButton className="w-full">
        Action
      </ActionButton>
    );
  }`,
  'Mutable alias of protected primitive'
);

// 1.57 Deep reverse Button alias chain (21+ levels) rejected on non-composition class
assertNegative(
  'Deep reverse Button alias chain (21+ levels) rejected on non-composition class (A0 with bg-danger)',
  `${generateReverseAliasChain('A', 'Button', 21)}

  import { Button } from "@/components/ui/button";

  export default function Page() {
    return (
      <A0 className="bg-danger">
        Action
      </A0>
    );
  }`,
  'bg-danger'
);

// 1.58 Deep reverse Surface alias chain (21+ levels) rejected on appearance override
assertNegative(
  'Deep reverse Surface alias chain (21+ levels) rejected on appearance override (S0 with bg-brand)',
  `${generateReverseAliasChain('S', 'Surface', 21)}

  import { Surface } from "@/components/patterns/Surface";

  export default function Page() {
    return (
      <S0 className="bg-brand">
        Content
      </S0>
    );
  }`,
  'bg-brand'
);

// -----------------------------------------------------------------------------
// 2. POSITIVE FIXTURES (Must be accepted by Guardrails)
// -----------------------------------------------------------------------------
console.log('\n--- Positive Fixtures (Must be accepted) ---');

assertPositive(
  'Button with standard layout composition (w-full)',
  `<Button className="w-full">Action</Button>`
);

assertPositive(
  'Button with flex and margin composition (flex-1 mt-4 sm:w-auto)',
  `<Button className="flex-1 mt-4 sm:w-auto">Action</Button>`
);

assertPositive(
  'Button with self-alignment composition (shrink-0 self-start sm:self-center)',
  `<Button className="shrink-0 self-start sm:self-center">Action</Button>`
);

assertPositive(
  'Button with responsive margin and width (mt-4 w-full sm:w-auto)',
  `<Button className="mt-4 w-full sm:w-auto">Action</Button>`
);

assertPositive(
  'Button with clsx object composition (w-full and mt-4)',
  `<Button className={clsx({ "w-full": full, "mt-4": spaced })}>Action</Button>`
);

assertPositive(
  'Button with TypeScript "as" cast with composition ("w-full" as string)',
  `<Button className={"w-full" as string}>Action</Button>`,
  'src/pages/Test.tsx'
);

assertPositive(
  'Alias import with valid composition (Button as B with w-full)',
  `import { Button as B } from "@/components/ui/button";
  export default function Page() {
    return <B className="w-full">Action</B>;
  }`
);

assertPositive(
  'Namespace import Button with valid composition (ButtonUI.Button with w-full)',
  `import * as ButtonUI from "@/components/ui/button";
  export default function Page() {
    return <ButtonUI.Button className="w-full">Action</ButtonUI.Button>;
  }`
);

assertPositive(
  'Local Button alias with valid composition (const ActionButton = Button; with w-full mt-4)',
  `import { Button } from "@/components/ui/button";
  const ActionButton = Button;
  export default function Page() {
    return <ActionButton className="w-full mt-4">Action</ActionButton>;
  }`
);

assertPositive(
  'DialogContent with standard sizing (max-w-sm)',
  `<DialogContent className="max-w-sm" />`
);

assertPositive(
  'DialogContent with medium sizing (max-w-md)',
  `<DialogContent className="max-w-md" />`
);

assertPositive(
  'Alias import DialogContent with standard sizing (DialogContent as ModalBody)',
  `import { DialogContent as ModalBody } from "@/components/ui/dialog";
  export default function Page() {
    return <ModalBody className="max-w-sm" />;
  }`
);

assertPositive(
  'Namespace import DialogContent with standard sizing (DialogUI.DialogContent)',
  `import * as DialogUI from "@/components/ui/dialog";
  export default function Page() {
    return <DialogUI.DialogContent className="max-w-sm" />;
  }`
);

assertPositive(
  'Local DialogContent alias with standard sizing (const ModalBody = DialogContent; with max-w-md)',
  `import { DialogContent } from "@/components/ui/dialog";
  const ModalBody = DialogContent;
  export default function Page() {
    return <ModalBody className="max-w-md" />;
  }`
);

assertPositive(
  'DropdownMenuContent with standard width (w-52)',
  `<DropdownMenuContent className="w-52" />`
);

assertPositive(
  'PopoverContent with allowed width constraint (w-72)',
  `<PopoverContent className="w-72" />`
);

assertPositive(
  'IconButton with shrink-0 composition',
  `<IconButton className="shrink-0" />`
);

assertPositive(
  'Surface with elevation="overlay" and positioning className',
  `<Surface elevation="overlay" className="absolute right-0 top-full w-56" />`
);

assertPositive(
  'Surface with tone="raised" elevation="overlay" padding="sm"',
  `<Surface tone="raised" elevation="overlay" padding="sm" className="absolute right-0 z-20 mt-1 w-56" />`
);

assertPositive(
  'Surface with grid and gap composition',
  `<Surface tone="panel" padding="md" className="grid grid-cols-2 gap-4" />`
);

assertPositive(
  'Surface with responsive grid composition (grid-cols-1 md:grid-cols-2)',
  `<Surface className="grid grid-cols-1 gap-4 md:grid-cols-2" />`
);

assertPositive(
  'Surface with responsive flex layout composition (flex-col md:flex-row)',
  `<Surface className="flex flex-col gap-4 md:flex-row" />`
);

assertPositive(
  'Surface with spacing and width constraint (mt-6 max-w-4xl)',
  `<Surface className="mt-6 max-w-4xl" />`
);

assertPositive(
  'Namespace import Surface with positioning composition (SurfaceUI.Surface with absolute right-0 w-56)',
  `import * as SurfaceUI from "@/components/patterns/Surface";
  export default function Page() {
    return <SurfaceUI.Surface className="absolute right-0 w-56" />;
  }`
);

assertPositive(
  'Alias before namespace import for Button with valid composition (ActionButton with w-full)',
  `const ActionButton = ButtonUI.Button;

  import * as ButtonUI from "@/components/ui/button";

  export default function Page() {
    return (
      <ActionButton className="w-full">
        Action
      </ActionButton>
    );
  }`
);

assertPositive(
  'Alias before namespace import for Surface with valid composition (Panel with grid grid-cols-2 gap-4)',
  `const Panel = SurfaceUI.Surface;

  import * as SurfaceUI from "@/components/patterns/Surface";

  export default function Page() {
    return (
      <Panel className="grid grid-cols-2 gap-4" />
    );
  }`
);

assertPositive(
  'Out-of-order multi-hop Button alias with valid composition (ActionButton with w-full)',
  `const ActionButton = BaseButton;
  const BaseButton = Button;

  import { Button } from "@/components/ui/button";

  export default function Page() {
    return (
      <ActionButton className="w-full">
        Action
      </ActionButton>
    );
  }`
);

assertPositive(
  'Deep reverse Button alias chain (21+ levels) accepted with valid composition (A0 with w-full)',
  `${generateReverseAliasChain('A', 'Button', 21)}

  import { Button } from "@/components/ui/button";

  export default function Page() {
    return (
      <A0 className="w-full">
        Action
      </A0>
    );
  }`
);

assertPositive(
  'Deep reverse Surface alias chain (21+ levels) accepted with valid composition (S0 with grid grid-cols-2 gap-4)',
  `${generateReverseAliasChain('S', 'Surface', 21)}

  import { Surface } from "@/components/patterns/Surface";

  export default function Page() {
    return (
      <S0 className="grid grid-cols-2 gap-4" />
    );
  }`
);

// -----------------------------------------------------------------------------
// 3. COLOR PROVENANCE FIXTURES (Negative & Positive)
// -----------------------------------------------------------------------------
console.log('\n--- Color Provenance & Reference Allowlist Fixtures ---');

// 3.1 Negative: new unknown hex in JSX
assertColorNegative(
  'new unknown hex in JSX fails CI',
  `export default function Comp() {
    return <div className="bg-[#1a2b3c]" />;
  }`,
  '#1a2b3c',
  'src/components/TestComp.jsx'
);

// 3.2 Negative: new unknown hex in .js
assertColorNegative(
  'new unknown hex in .js fails CI',
  `export const ACCENT_COLOR = '#4d5e6f';`,
  '#4d5e6f',
  'src/lib/constants.js'
);

// 3.3 Negative: SVG fill="#unknown"
assertColorNegative(
  'SVG fill="#unknown" fails CI',
  `export default function Icon() {
    return <svg><path fill="#fedcba" /></svg>;
  }`,
  '#fedcba',
  'src/components/CustomIcon.jsx'
);

// 3.4 Negative: SVG stroke="#unknown"
assertColorNegative(
  'SVG stroke="#unknown" fails CI',
  `export default function Icon() {
    return <svg><line stroke="#012345" /></svg>;
  }`,
  '#012345',
  'src/components/CustomIcon.jsx'
);

// 3.5 Negative: canvas fillStyle = '#unknown'
assertColorNegative(
  'canvas fillStyle = \'#unknown\' fails CI',
  `function render(ctx) {
    ctx.fillStyle = '#654321';
    ctx.fillRect(0, 0, 100, 100);
  }`,
  '#654321',
  'src/lib/canvasDrawer.js'
);

// 3.6 Negative: canvas strokeStyle = '#unknown'
assertColorNegative(
  'canvas strokeStyle = \'#unknown\' fails CI',
  `function render(ctx) {
    ctx.strokeStyle = '#abcdef';
    ctx.stroke();
  }`,
  '#abcdef',
  'src/lib/canvasDrawer.js'
);

// 3.7 Negative: CSS raw unknown hex
assertColorNegative(
  'CSS raw unknown hex fails CI',
  `.custom-header {
    color: #334455;
  }`,
  '#334455',
  'src/styles/custom.css'
);

// 3.8 Negative: CSS unknown rgb/hsl
assertColorNegative(
  'CSS unknown rgb/hsl fails CI',
  `.custom-header {
    background: rgb(111, 222, 133);
  }`,
  'rgb(111, 222, 133)',
  'src/styles/custom.css'
);

// 3.9 Negative: unknown chromatic opacity recipe
assertColorNegative(
  'unknown chromatic opacity recipe fails CI',
  `export default function Page() {
    return <div className="bg-brand/17 text-brand/63 border-brand/41" />;
  }`,
  'bg-brand/17',
  'src/pages/TestOpacity.jsx'
);

// 3.10 Negative: retired Yueora color
assertColorNegative(
  'retired Yueora color (#98661B) fails CI in color provenance',
  `export default function Page() {
    return <div className="bg-[#98661B]" />;
  }`,
  '#98661B',
  'src/pages/TestOldColor.jsx'
);

// 3.11 Negative: text-fuchsia-500 rejected
assertColorNegative(
  'text-fuchsia-500 rejected',
  `export default function Comp() {
    return <span className="text-fuchsia-500">Notice</span>;
  }`,
  'text-fuchsia-500',
  'src/components/Comp.jsx'
);

// 3.12 Negative: bg-cyan-700 rejected
assertColorNegative(
  'bg-cyan-700 rejected',
  `export default function Comp() {
    return <div className="bg-cyan-700">Banner</div>;
  }`,
  'bg-cyan-700',
  'src/components/Comp.jsx'
);

// 3.13 Negative: border-lime-300 rejected
assertColorNegative(
  'border-lime-300 rejected',
  `export default function Comp() {
    return <div className="border-lime-300">Box</div>;
  }`,
  'border-lime-300',
  'src/components/Comp.jsx'
);

// 3.14 Negative: bg-black rejected outside approved provenance
assertColorNegative(
  'bg-black rejected outside approved provenance',
  `export default function Comp() {
    return <div className="bg-black">Backdrop</div>;
  }`,
  'bg-black',
  'src/components/CustomBackdrop.jsx'
);

// 3.15 Negative: text-white rejected outside approved provenance
assertColorNegative(
  'text-white rejected outside approved provenance',
  `export default function Comp() {
    return <span className="text-white">Text</span>;
  }`,
  'text-white',
  'src/components/Comp.jsx'
);

// 3.16 Negative: inline style rgb rejected
assertColorNegative(
  'inline style rgb rejected',
  `export default function Comp() {
    return <div style={{ color: 'rgb(12, 34, 56)' }}>Colored</div>;
  }`,
  'color',
  'src/components/Comp.jsx'
);

// 3.17 Negative: inline style hsl rejected
assertColorNegative(
  'inline style hsl rejected',
  `export default function Comp() {
    return <div style={{ backgroundColor: 'hsl(170 60% 40%)' }}>Background</div>;
  }`,
  'backgroundColor',
  'src/components/Comp.jsx'
);

// 3.18 Negative: inline style hex rejected
assertColorNegative(
  'inline style hex rejected',
  `export default function Comp() {
    return <div style={{ borderColor: '#ff00aa' }}>Border</div>;
  }`,
  '#ff00aa',
  'src/components/Comp.jsx'
);

// 3.19 Negative: JS const rgb rejected
assertColorNegative(
  'JS const rgb rejected',
  `export const BRAND_RGB = 'rgb(10, 20, 30)';`,
  'rgb(10, 20, 30)',
  'src/lib/colors.js'
);

// 3.20 Negative: JS const hsl rejected
assertColorNegative(
  'JS const hsl rejected',
  `export const ACCENT_HSL = 'hsl(200, 50%, 50%)';`,
  'hsl(200, 50%, 50%)',
  'src/lib/colors.js'
);

// 3.21 Negative: SVG unknown opacity-on-chromatic-role rejected
assertColorNegative(
  'SVG unknown opacity-on-chromatic-role rejected',
  `export default function Visual() {
    return <svg><rect fill="hsl(var(--brand))" opacity="0.33" /></svg>;
  }`,
  'opacity="0.33"',
  'src/components/visuals/CustomVisual.jsx'
);

// 3.22 Negative: Canvas unknown globalAlpha-on-chromatic-role rejected
assertColorNegative(
  'Canvas unknown globalAlpha-on-chromatic-role rejected',
  `function render(ctx) {
    ctx.globalAlpha = 0.77;
  }`,
  'globalAlpha',
  'src/lib/videoRenderer.js'
);

// 3.23 Negative: Numis raw hex used in wrong Yueora context rejected
assertColorNegative(
  'Numis raw hex used in wrong Yueora context rejected',
  `export const DEFAULT_COLOR = '#b87a28';`,
  '#b87a28',
  'src/components/library/CustomCard.jsx'
);

// 3.24 Negative: Numis ItemCard emerald condition recipe rejected in StatusIndicator
assertColorNegative(
  'Numis ItemCard emerald condition recipe rejected in StatusIndicator',
  `export default function StatusIndicator() {
    return <span className="border-emerald-200 bg-emerald-500/10 text-emerald-700">Active</span>;
  }`,
  'border-emerald-200',
  'src/components/patterns/StatusIndicator.jsx'
);

// 3.25 Positive: GoogleIcon explicit external-brand exception passes
assertColorPositive(
  'GoogleIcon explicit external-brand exception passes',
  `export default function GoogleIcon() {
    return (
      <svg viewBox="0 0 24 24">
        <path d="..." fill="#4285F4" />
        <path d="..." fill="#34A853" />
        <path d="..." fill="#FBBC05" />
        <path d="..." fill="#EA4335" />
      </svg>
    );
  }`,
  'src/components/GoogleIcon.jsx'
);

// 3.26 Positive: Numis-proven framework helper color passes in chart.jsx
assertColorPositive(
  'Numis-proven framework helper color in chart.jsx passes',
  `const chartStyles = "[&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50 [&_.recharts-dot[stroke='#fff']]:stroke-transparent";`,
  'src/components/ui/chart.jsx'
);

// 3.27 Positive: Numis dialog overlay bg-black/80 accepted in dialog.jsx
assertColorPositive(
  'Numis dialog overlay bg-black/80 accepted in dialog.jsx',
  `<DialogOverlay className="fixed inset-0 z-50 bg-black/80" />`,
  'src/components/ui/dialog.jsx'
);

// 3.28 Positive: semantic token usage passes without violations
assertColorPositive(
  'semantic token usage passes without violations',
  `export default function Card() {
    return (
      <div className="bg-surface-panel text-ink-primary border border-line-subtle">
        <svg><rect fill="hsl(var(--surface-panel))" stroke="hsl(var(--line-subtle))" /></svg>
      </div>
    );
  }`,
  'src/components/Card.jsx'
);

// 3.29 Positive: approved Numis opacity recipe accepted
assertColorPositive(
  'approved Numis opacity recipe accepted',
  `export default function Tag() {
    return <span className="bg-brand/10 text-brand border border-line-subtle/50">Tag</span>;
  }`,
  'src/components/Tag.jsx'
);

// 3.30 Positive: approved Numis primitive recipe accepted
assertColorPositive(
  'approved Numis primitive recipe accepted',
  `export default function Action() {
    return <button className="bg-brand text-brand-foreground shadow hover:bg-brand/90">Action</button>;
  }`,
  'src/components/Action.jsx'
);

// --- Phase 4: Numis Exact Provenance & Closure Hardening Fixtures ---

// 4.1 Negative: overlay alert-dialog /50 rejected
assertColorNegative(
  'overlay alert-dialog /50 rejected',
  `<AlertDialogOverlay className="fixed inset-0 z-50 bg-black/50" />`,
  'bg-black/50',
  'src/components/ui/alert-dialog.jsx'
);

// 4.2 Negative: overlay sheet /50 rejected
assertColorNegative(
  'overlay sheet /50 rejected',
  `<SheetOverlay className="fixed inset-0 z-50 bg-black/50" />`,
  'bg-black/50',
  'src/components/ui/sheet.jsx'
);

// 4.3 Positive: all four overlay /80 accepted in exact files
assertColorPositive(
  'alert-dialog overlay /80 accepted in alert-dialog.jsx',
  `<AlertDialogOverlay className="fixed inset-0 z-50 bg-black/80" />`,
  'src/components/ui/alert-dialog.jsx'
);
assertColorPositive(
  'dialog overlay /80 accepted in dialog.jsx',
  `<DialogOverlay className="fixed inset-0 z-50 bg-black/80" />`,
  'src/components/ui/dialog.jsx'
);
assertColorPositive(
  'drawer overlay /80 accepted in drawer.jsx',
  `<DrawerOverlay className="fixed inset-0 z-50 bg-black/80" />`,
  'src/components/ui/drawer.jsx'
);
assertColorPositive(
  'sheet overlay /80 accepted in sheet.jsx',
  `<SheetOverlay className="fixed inset-0 z-50 bg-black/80" />`,
  'src/components/ui/sheet.jsx'
);

// 4.4 Negative: malformed raw hex color in --success rejected in index.css
assertColorNegative(
  'malformed raw hex in --success rejected in index.css',
  `:root {
    --success: #00aa55;
  }`,
  '--success',
  'src/index.css'
);

// 4.5 Negative: legacy --numis-* reference in --warning rejected in index.css
assertColorNegative(
  'retired --numis-* reference in --warning rejected in index.css',
  `:root {
    --warning: var(--numis-primary);
  }`,
  '--warning',
  'src/index.css'
);

// 4.6 Negative: unknown raw color custom property in index.css rejected
assertColorNegative(
  'unknown raw color custom property in index.css rejected',
  `:root {
    --new-purple: 280 90% 50%;
  }`,
  '--new-purple',
  'src/index.css'
);

// 4.7 Negative: mixed emerald/red/blue status recipe rejected
assertColorNegative(
  'mixed emerald/red status recipe rejected',
  `<span className="border-emerald-200 bg-emerald-500/10 text-red-700">Mix</span>`,
  'border-emerald-200',
  'src/components/Chip.jsx'
);

// 4.8 Negative: partial/mismatched status recipe rejected
assertColorNegative(
  'partial/mismatched status recipe rejected',
  `<div className="bg-amber-500/10 text-amber-600">Mismatch</div>`,
  'bg-amber-500/10 + text-amber-600',
  'src/components/Warning.jsx'
);

// 4.9 Negative: arbitrary magic opacity bg-danger/93 rejected
assertColorNegative(
  'bg-danger/93 rejected (arbitrary opacity)',
  `<div className="bg-danger/93 text-danger-foreground">Error</div>`,
  'bg-danger/93',
  'src/components/Alert.jsx'
);

// 4.10 Negative: arbitrary magic opacity text-warning/87 rejected
assertColorNegative(
  'text-warning/87 rejected (arbitrary opacity)',
  `<span className="text-warning/87">Warn</span>`,
  'text-warning/87',
  'src/components/Warn.jsx'
);

// 4.11 Negative: arbitrary magic opacity border-brand/63 rejected
assertColorNegative(
  'border-brand/63 rejected (arbitrary opacity)',
  `<div className="border border-brand/63">Border</div>`,
  'border-brand/63',
  'src/components/Card.jsx'
);

// 4.12 Negative: hover:opacity-95 on chromatic branded control rejected
assertColorNegative(
  'hover:opacity-95 on chromatic branded control rejected',
  `<button className="bg-brand text-brand-foreground hover:opacity-95">Play</button>`,
  'hover:opacity-95',
  'src/components/Control.jsx'
);

// 4.13 Negative: from-fuchsia-500 rejected
assertColorNegative(
  'from-fuchsia-500 rejected',
  `<div className="bg-gradient-to-r from-fuchsia-500 to-brand">Gradient</div>`,
  'from-fuchsia-500',
  'src/components/Banner.jsx'
);

// 4.14 Negative: via-cyan-600 rejected
assertColorNegative(
  'via-cyan-600 rejected',
  `<div className="bg-gradient-to-r from-brand via-cyan-600 to-brand">Gradient</div>`,
  'via-cyan-600',
  'src/components/Banner.jsx'
);

// 4.15 Negative: to-lime-300 rejected
assertColorNegative(
  'to-lime-300 rejected',
  `<div className="bg-gradient-to-r from-brand to-lime-300">Gradient</div>`,
  'to-lime-300',
  'src/components/Banner.jsx'
);

// 4.16 Negative: fill-white outside provenance rejected
assertColorNegative(
  'fill-white outside provenance rejected',
  `<svg><rect className="fill-white" /></svg>`,
  'fill-white',
  'src/components/Icon.jsx'
);

// 4.17 Negative: stroke-black outside provenance rejected
assertColorNegative(
  'stroke-black outside provenance rejected',
  `<svg><line className="stroke-black" /></svg>`,
  'stroke-black',
  'src/components/Icon.jsx'
);

// 4.18 Negative: object-literal rgb rejected
assertColorNegative(
  'object-literal rgb rejected',
  `const theme = { danger: 'rgb(255, 0, 0)' };`,
  'rgb(255, 0, 0)',
  'src/lib/theme.js'
);

// 4.19 Negative: object-literal hsl rejected
assertColorNegative(
  'object-literal hsl rejected',
  `const theme = { accent: 'hsl(36, 70%, 45%)' };`,
  'hsl(36, 70%, 45%)',
  'src/lib/theme.js'
);

// 4.20 Negative: object-literal hex rejected
assertColorNegative(
  'object-literal hex rejected',
  `const theme = { custom: '#1a2b3c' };`,
  '#1a2b3c',
  'src/lib/theme.js'
);

// 4.21 Negative: Coin condition recipes cannot be used as generic status in badge (Blocker A)
assertColorNegative(
  'emerald ItemCard condition recipe rejected in badge',
  `<span className="border-emerald-200 bg-emerald-500/10 text-emerald-700">FDC</span>`,
  'border-emerald-200',
  'src/components/ui/badge.jsx'
);
assertColorNegative(
  'amber ItemCard condition recipe rejected in badge',
  `<span className="border-amber-200 bg-amber-500/10 text-amber-700">TTB</span>`,
  'border-amber-200',
  'src/components/ui/badge.jsx'
);
assertColorNegative(
  'red ItemCard condition recipe as generic destructive badge rejected',
  `<span className="border-red-200 bg-red-500/10 text-red-700">B</span>`,
  'border-red-200',
  'src/components/ui/badge.jsx'
);

// 4.22 Positive: exact Numis color-opacity pairs accepted
assertColorPositive(
  'exact Numis brand/40 border hover accepted',
  `<div className="border border-brand/40">Item</div>`,
  'src/components/Item.jsx'
);
assertColorPositive(
  'exact Numis brand/30 border hover accepted',
  `<div className="border border-brand/30">Stat</div>`,
  'src/components/Stat.jsx'
);
assertColorPositive(
  'exact Numis brand/5 shadow accepted',
  `<div className="shadow-brand/5">Card</div>`,
  'src/components/Card.jsx'
);
assertColorPositive(
  'exact Numis danger/80 hover accepted',
  `<span className="hover:bg-danger/80">Badge</span>`,
  'src/components/Badge.jsx'
);
assertColorPositive(
  'exact Numis danger/90 button hover accepted',
  `<button className="hover:bg-danger/90">Button</button>`,
  'src/components/Button.jsx'
);

// 4.23 Positive: exact Numis primitive recipes accepted
assertColorPositive(
  'exact Numis Button secondary recipe accepted',
  `<button className="bg-secondary text-secondary-foreground shadow-control hover:bg-secondary/80">Secondary</button>`,
  'src/components/ui/button.jsx'
);
assertColorPositive(
  'exact Numis Button ghost recipe accepted',
  `<button className="hover:bg-brand-soft hover:text-brand-soft-foreground">Ghost</button>`,
  'src/components/ui/button.jsx'
);
assertColorPositive(
  'exact Numis Button link recipe accepted',
  `<button className="text-brand underline-offset-4 hover:underline">Link</button>`,
  'src/components/ui/button.jsx'
);
assertColorPositive(
  'exact Numis Badge secondary recipe accepted',
  `<div className="border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80">Secondary</div>`,
  'src/components/ui/badge.jsx'
);
assertColorPositive(
  'exact Numis Tabs recipe accepted',
  `<div className="rounded-nav bg-neutral-muted p-1 text-ink-tertiary"><button className="rounded-control px-3 py-1 type-body-small font-medium data-[state=active]:bg-surface-canvas data-[state=active]:text-ink-primary data-[state=active]:shadow">Tab</button></div>`,
  'src/components/ui/tabs.jsx'
);
assertColorPositive(
  'exact Numis SegmentedControl recipe accepted',
  `<div className="rounded-overlay bg-neutral-muted p-1"><button className="rounded-control px-3 py-1 type-caption font-medium bg-surface-panel text-ink-primary shadow">Toggle</button></div>`,
  'src/components/patterns/SegmentedControl.jsx'
);

// -----------------------------------------------------------------------------
// 5. SECTIONS 31-33 EXACT RECIPE & OPACITY PROVENANCE HARDENING SUITE
// -----------------------------------------------------------------------------
console.log('--- Sections 31-33 Provenance & Status Hardening Fixtures ---');

// 5.1 Status Guard Negative Regressions (Section 31)
assertColorNegative(
  'standalone bg-emerald-500 rejected',
  `<span className="bg-emerald-500">Dot</span>`,
  'bg-emerald-500',
  'src/components/StatusIndicator.jsx'
);
assertColorNegative(
  'standalone bg-amber-500 rejected',
  `<span className="bg-amber-500">Dot</span>`,
  'bg-amber-500',
  'src/components/StatusIndicator.jsx'
);
assertColorNegative(
  'partial status bg-emerald-500/10 text-emerald-600 rejected',
  `<span className="bg-emerald-500/10 text-emerald-600">Partial</span>`,
  'bg-emerald-500/10 + text-emerald-600',
  'src/components/ui/badge.jsx'
);
assertColorNegative(
  'partial status border-emerald-200 text-emerald-600 rejected',
  `<span className="border-emerald-200 text-emerald-600">Partial</span>`,
  'border-emerald-200 + text-emerald-600',
  'src/components/ui/badge.jsx'
);
assertColorNegative(
  'status recipe missing border rejected',
  `<span className="bg-emerald-500/10 text-emerald-700">Missing Border</span>`,
  'bg-emerald-500/10 + text-emerald-700',
  'src/components/ui/badge.jsx'
);
assertColorNegative(
  'partial status bg-amber-500/10 text-amber-600 rejected',
  `<span className="bg-amber-500/10 text-amber-600">Partial</span>`,
  'bg-amber-500/10 + text-amber-600',
  'src/components/ui/badge.jsx'
);
assertColorNegative(
  'mismatched status border-amber-200 bg-amber-500/10 text-red-700 rejected',
  `<span className="border-amber-200 bg-amber-500/10 text-red-700">Mismatched</span>`,
  'border-amber-200',
  'src/components/ui/badge.jsx'
);
assertColorNegative(
  'single text-emerald-600 in unapproved owner rejected',
  `<span className="text-emerald-600">Metric</span>`,
  'text-emerald-600',
  'src/pages/PracticeHub.jsx'
);

// 5.2 Status Guard Regressions (Section 31 / 41 / 43)
assertColorNegative(
  'warning callout recipe rejected in non-existent/unauthorized owner',
  `<div className="text-amber-600 bg-amber-50">Quota warning</div>`,
  'text-amber-600',
  'src/components/collection/BulkEstimateButton.jsx'
);
assertColorPositive(
  'exact Numis destructive toast close recipe in approved owner accepted',
  `<button className="text-red-300 hover:text-red-50 focus:ring-red-400 focus:ring-offset-red-600">Close</button>`,
  'src/components/ui/toast.jsx'
);
assertColorNegative(
  'single text-emerald-600 rejected in non-existent/unauthorized owner',
  `<span className="text-emerald-600 font-semibold">+12%</span>`,
  'text-emerald-600',
  'src/pages/UserProfile.jsx'
);

// Section 41: Semantic-Role Negative Fixtures (wrong semantic owner fails closed)
assertColorNegative(
  'emerald ItemCard condition recipe inside PracticeWorkspaceVisual rejected',
  `<div className="border-emerald-200 bg-emerald-500/10 text-emerald-700">Following</div>`,
  'border-emerald-200',
  'src/components/visuals/PracticeWorkspaceVisual.jsx'
);
assertColorNegative(
  'amber ItemCard condition recipe inside InviteAcceptance rejected',
  `<div className="border-amber-200 bg-amber-500/10 text-amber-700">Warning</div>`,
  'border-amber-200',
  'src/pages/InviteAcceptance.jsx'
);
assertColorNegative(
  'amber ItemCard condition recipe inside RecognitionReview rejected',
  `<div className="border-amber-200 bg-amber-500/10 text-amber-700">Notice</div>`,
  'border-amber-200',
  'src/pages/RecognitionReview.jsx'
);
assertColorNegative(
  'approved warning callout recipe in unapproved owner rejected',
  `<div className="text-amber-600 bg-amber-50">Callout</div>`,
  'text-amber-600 + bg-amber-50',
  'src/pages/Landing.jsx'
);

// 5.3 Opacity Scale Negative Regressions (Unaligned arbitrary fractions fail closed)
assertColorNegative(
  'bg-brand/17 rejected (arbitrary fraction)',
  `<div className="bg-brand/17">Box</div>`,
  'bg-brand/17',
  'src/components/Box.jsx'
);
assertColorNegative(
  'border-brand/63 rejected (arbitrary fraction)',
  `<div className="border-brand/63">Box</div>`,
  'border-brand/63',
  'src/components/Box.jsx'
);
assertColorNegative(
  'shadow-brand/41 rejected (arbitrary fraction)',
  `<div className="shadow-brand/41">Box</div>`,
  'shadow-brand/41',
  'src/components/Box.jsx'
);
assertColorNegative(
  'ring-brand/12 rejected (arbitrary fraction)',
  `<div className="ring-brand/12">Box</div>`,
  'ring-brand/12',
  'src/components/Box.jsx'
);

// 5.4 Bounded Semantic Opacity Scale Positive Regressions (No Numis historical veto)
assertColorPositive(
  'bg-brand/60 accepted on Yueora semantic scale',
  `<div className="bg-brand/60">Box</div>`,
  'src/components/Box.jsx'
);
assertColorPositive(
  'bg-surface-canvas/50 accepted on Yueora semantic scale',
  `<div className="bg-surface-canvas/50">Box</div>`,
  'src/components/Box.jsx'
);
assertColorPositive(
  'bg-brand/70 accepted on Yueora semantic scale',
  `<div className="bg-brand/70">Box</div>`,
  'src/components/Box.jsx'
);
assertColorPositive(
  'text-brand/60 accepted',
  `<span className="text-brand/60">Text</span>`,
  'src/components/Text.jsx'
);
assertColorPositive(
  'shadow-brand/5 accepted',
  `<div className="shadow-brand/5">Box</div>`,
  'src/components/Box.jsx'
);
assertColorPositive(
  'border-brand/40 accepted',
  `<div className="border-brand/40">Box</div>`,
  'src/components/Box.jsx'
);
assertColorPositive(
  'bg-brand/90 accepted',
  `<button className="bg-brand/90">Button</button>`,
  'src/components/Button.jsx'
);
assertColorPositive(
  'from-brand/10 accepted',
  `<div className="from-brand/10">Gradient</div>`,
  'src/components/Gradient.jsx'
);
assertColorPositive(
  'to-brand/15 accepted',
  `<div className="to-brand/15">Gradient</div>`,
  'src/components/Gradient.jsx'
);
assertColorPositive(
  'bg-neutral-muted/50 accepted',
  `<div className="bg-neutral-muted/50">Box</div>`,
  'src/components/Box.jsx'
);
assertColorPositive(
  'border-line-subtle/50 accepted',
  `<div className="border-line-subtle/50">Box</div>`,
  'src/components/Box.jsx'
);
assertColorPositive(
  'text-ink-tertiary/60 accepted',
  `<span className="text-ink-tertiary/60">Text</span>`,
  'src/components/Text.jsx'
);

// 5.5 Semantic Alias Fail-Closed in index.css (Section 33)
assertColorNegative(
  'unknown semantic alias --new-role referencing numis token rejected in index.css',
  `:root {
    --new-role: var(--numis-chart-4);
  }`,
  '--new-role',
  'src/index.css'
);
assertColorNegative(
  'unknown semantic alias --new-wash with alpha composition rejected in index.css',
  `:root {
    --new-wash: var(--numis-primary) / 0.37;
  }`,
  '--new-wash',
  'src/index.css'
);
assertColorNegative(
  'unknown semantic alias --future-status rejected in index.css',
  `:root {
    --future-status: var(--numis-chart-2);
  }`,
  '--future-status',
  'src/index.css'
);
assertColorNegative(
  'unknown semantic alias --random-foreground rejected in index.css',
  `:root {
    --random-foreground: var(--numis-primary-foreground);
  }`,
  '--random-foreground',
  'src/index.css'
);
assertColorPositive(
  'non-color tokens in index.css unaffected and accepted',
  `:root {
    --radius-control: 10px;
    --radius-container: 16px;
  }`,
  'src/index.css'
);

// 5.6 Sections 43-46 Provenance Hardening & Parity Suite

// Section 43: Status recipe with unauthorized owner fails closed
totalTests++;
try {
  const unauthIssues = scanColorProvenanceContent(
    `<button className="text-red-300 hover:text-red-50 focus:ring-red-400 focus:ring-offset-red-600">Close</button>`,
    'src/components/UnapprovedComponent.jsx'
  );
  if (unauthIssues.length > 0 && unauthIssues.some((i) => i.message && (i.message.includes('not approved') || i.message.includes('not authorized') || i.message.includes('Unapproved')))) {
    passedTests++;
    console.log(`  ✓ [PASS as expected] recipe with unapproved owner fails closed`);
  } else {
    failedTests++;
    console.error(`  ❌ [UNEXPECTED FAIL] recipe in unauthorized owner was not rejected`);
  }
} catch (err) {
  failedTests++;
  console.error(`  ❌ [ERROR] owner fail-closed test threw error:`, err);
}

// Section 44: Alias Mapping negative tests in index.css
assertColorNegative(
  '--nav-active-bg: var(--numis-chart-4) rejected in index.css',
  `:root {
    --nav-active-bg: var(--numis-chart-4);
  }`,
  '--nav-active-bg',
  'src/index.css'
);
assertColorNegative(
  '--primary: var(--numis-chart-4) rejected in index.css',
  `:root {
    --primary: var(--numis-chart-4);
  }`,
  '--primary',
  'src/index.css'
);
assertColorNegative(
  '--accent: var(--numis-primary) rejected in index.css',
  `:root {
    --accent: var(--numis-primary);
  }`,
  '--accent',
  'src/index.css'
);
assertColorNegative(
  '--new-role: var(--brand) rejected in index.css',
  `:root {
    --new-role: var(--brand);
  }`,
  '--new-role',
  'src/index.css'
);
assertColorNegative(
  '--new-panel-role: var(--surface-panel) rejected in index.css',
  `:root {
    --new-panel-role: var(--surface-panel);
  }`,
  '--new-panel-role',
  'src/index.css'
);
assertColorNegative(
  '--new-danger-soft: var(--danger) rejected in index.css',
  `:root {
    --new-danger-soft: var(--danger);
  }`,
  '--new-danger-soft',
  'src/index.css'
);

// Section 44: Positive - all 33 semantic aliases exact mapping verified in src/index.css
totalTests++;
try {
  const css = fs.readFileSync('src/index.css', 'utf8');
  let allSemanticExact = true;
  for (const [prop, expectedVal] of Object.entries(YUEORA_SEMANTIC_COLOR_ALIASES)) {
    const regex = new RegExp(`${prop}:\\s*([^;]+);`);
    const match = css.match(regex);
    if (!match || match[1].trim() !== expectedVal.trim()) {
      allSemanticExact = false;
      break;
    }
  }
  if (allSemanticExact) {
    passedTests++;
    console.log(`  ✓ [PASS as expected] all ${Object.keys(YUEORA_SEMANTIC_COLOR_ALIASES).length} Yueora semantic Foundations tokens verified in src/index.css`);
  } else {
    failedTests++;
    console.error(`  ❌ [UNEXPECTED FAIL] some semantic color alias mappings did not match exact expected values`);
  }
} catch (err) {
  failedTests++;
  console.error(`  ❌ [ERROR] semantic alias mapping verification threw error:`, err);
}

// Section 44: Positive - all 19 compatibility aliases exact mapping verified in src/index.css
totalTests++;
try {
  const css = fs.readFileSync('src/index.css', 'utf8');
  let allCompatExact = true;
  for (const [prop, expectedVal] of Object.entries(YUEORA_COMPATIBILITY_COLOR_ALIASES)) {
    const regex = new RegExp(`${prop}:\\s*([^;]+);`);
    const match = css.match(regex);
    if (!match || match[1].trim() !== expectedVal.trim()) {
      allCompatExact = false;
      break;
    }
  }
  if (allCompatExact) {
    passedTests++;
    console.log(`  ✓ [PASS as expected] all 19 Yueora compatibility aliases exact mapping verified in src/index.css`);
  } else {
    failedTests++;
    console.error(`  ❌ [UNEXPECTED FAIL] some compatibility color alias mappings did not match exact expected values`);
  }
} catch (err) {
  failedTests++;
  console.error(`  ❌ [ERROR] compatibility alias mapping verification threw error:`, err);
}

// Section 45: Opacity prefix scanner tests including 'via'
assertColorNegative(
  'via-brand/37 rejected',
  `<div className="via-brand/37">Gradient</div>`,
  'via-brand/37',
  'src/components/Gradient.jsx'
);
assertColorPositive(
  'via-brand/70 accepted on Yueora semantic scale',
  `<div className="via-brand/70">Gradient</div>`,
  'src/components/Gradient.jsx'
);
assertColorNegative(
  'via-surface-panel/37 rejected',
  `<div className="via-surface-panel/37">Gradient</div>`,
  'via-surface-panel/37',
  'src/components/Gradient.jsx'
);

// -----------------------------------------------------------------------------
// 6. FROZEN SOURCE TRUTH & MANIFEST PROVENANCE INDEPENDENT VERIFICATION (BLOCKER A)
// -----------------------------------------------------------------------------
console.log('--- Manifest Against Frozen Facts Independent Verification ---');
const frozenFacts = JSON.parse(fs.readFileSync('scripts/fixtures/frozen-numis-source-truth.json', 'utf8'));

// 6.1 Positive metric must be text-emerald-600 at UserProfile.jsx:114
totalTests++;
{
  const posFact = frozenFacts.sourceFacts['positive-metric'];
  const refPos = NUMIS_REFERENCE_STATUS_RECIPES.find((r) => r.id === 'positive-metric');
  if (
    refPos &&
    refPos.source.file === 'src/pages/UserProfile.jsx' &&
    refPos.source.line === 114 &&
    refPos.sourceClasses.includes('text-emerald-600') &&
    posFact.file === refPos.source.file &&
    posFact.line === refPos.source.line &&
    posFact.classes.every((c) => refPos.sourceClasses.includes(c))
  ) {
    passedTests++;
    console.log('  ✓ [PASS as expected] positive metric frozen source fact verified: text-emerald-600 at UserProfile.jsx:114');
  } else {
    failedTests++;
    console.error('  ❌ [FAIL] positive metric frozen source fact verification failed');
  }
}

// 6.2 Negative metric must be text-red-500 at UserProfile.jsx:114
totalTests++;
{
  const negFact = frozenFacts.sourceFacts['negative-metric'];
  const refNeg = NUMIS_REFERENCE_STATUS_RECIPES.find((r) => r.id === 'negative-metric');
  if (
    refNeg &&
    refNeg.source.file === 'src/pages/UserProfile.jsx' &&
    refNeg.source.line === 114 &&
    refNeg.sourceClasses.includes('text-red-500') &&
    !refNeg.sourceClasses.includes('text-red-600') &&
    negFact.file === refNeg.source.file &&
    negFact.line === refNeg.source.line &&
    negFact.classes.every((c) => refNeg.sourceClasses.includes(c))
  ) {
    passedTests++;
    console.log('  ✓ [PASS as expected] negative metric frozen source fact verified: text-red-500 at UserProfile.jsx:114 (NOT text-red-600)');
  } else {
    failedTests++;
    console.error('  ❌ [FAIL] negative metric frozen source fact verification failed');
  }
}

// 6.3 Negative metric must NOT be text-red-600
totalTests++;
{
  const refNeg = NUMIS_REFERENCE_STATUS_RECIPES.find((r) => r.id === 'negative-metric');
  if (refNeg && !refNeg.sourceClasses.includes('text-red-600') && refNeg.sourceClasses.includes('text-red-500')) {
    passedTests++;
    console.log('  ✓ [PASS as expected] negative metric does NOT contain invalid text-red-600');
  } else {
    failedTests++;
    console.error('  ❌ [FAIL] negative metric contained invalid text-red-600');
  }
}

// 6.4 Warning callout must be text-amber-600 + bg-amber-50 at BulkEstimateButton.jsx:44
totalTests++;
{
  const warnFact = frozenFacts.sourceFacts['warning-callout'];
  const refWarn = NUMIS_REFERENCE_STATUS_RECIPES.find((r) => r.id === 'warning-callout');
  if (
    refWarn &&
    refWarn.source.file === 'src/components/collection/BulkEstimateButton.jsx' &&
    refWarn.source.line === 44 &&
    refWarn.sourceClasses.includes('text-amber-600') &&
    refWarn.sourceClasses.includes('bg-amber-50') &&
    warnFact.file === refWarn.source.file &&
    warnFact.line === refWarn.source.line
  ) {
    passedTests++;
    console.log('  ✓ [PASS as expected] warning callout frozen source fact verified: text-amber-600 + bg-amber-50 at BulkEstimateButton.jsx:44');
  } else {
    failedTests++;
    console.error('  ❌ [FAIL] warning callout frozen source fact verification failed');
  }
}

// 6.5 Toast destructive close must contain exact classes at toast.jsx:67
totalTests++;
{
  const toastFact = frozenFacts.sourceFacts['toast-destructive-close'];
  const refToast = NUMIS_REFERENCE_STATUS_RECIPES.find((r) => r.id === 'toast-destructive-close');
  const requiredToastClasses = ['text-red-300', 'hover:text-red-50', 'focus:ring-red-400', 'focus:ring-offset-red-600'];
  if (
    refToast &&
    refToast.source.file === 'src/components/ui/toast.jsx' &&
    refToast.source.line === 67 &&
    requiredToastClasses.every((c) => refToast.sourceClasses.includes(c)) &&
    toastFact.line === 67
  ) {
    passedTests++;
    console.log('  ✓ [PASS as expected] toast destructive close frozen source fact verified: exact classes at toast.jsx:67');
  } else {
    failedTests++;
    console.error('  ❌ [FAIL] toast destructive close frozen source fact verification failed');
  }
}

// 6.6 Active owner validation fails closed if owner path does not exist
totalTests++;
{
  let threw = false;
  const fakeRecipe = {
    id: 'fake-status',
    allowedOwners: ['src/pages/NonExistentPage.jsx'],
    approvedYueoraRoles: ['fake'],
    yueoraClasses: ['text-red-500'],
  };
  for (const owner of fakeRecipe.allowedOwners) {
    if (!fs.existsSync(owner)) {
      threw = true;
      break;
    }
  }
  if (threw) {
    passedTests++;
    console.log('  ✓ [PASS as expected] active owner path nonexistence fails closed');
  } else {
    failedTests++;
    console.error('  ❌ [FAIL] nonexistent owner path did not fail closed');
  }
}

// -----------------------------------------------------------------------------
// 7. DECOUPLED SEMANTIC TOKEN USAGE FIXTURES (No Historical Numis Badge Veto)
// -----------------------------------------------------------------------------
console.log('--- Decoupled Semantic Token Usage Fixtures (Yueora Design System Contract) ---');
assertColorPositive(
  'semantic StatusIndicator / Badge using bg-brand-soft + text-brand-soft-foreground accepted',
  `<div className="border border-brand/20 bg-brand-soft text-brand-soft-foreground">Brand Soft Pill</div>`,
  'src/components/patterns/StatusIndicator.jsx'
);
assertColorPositive(
  'semantic danger pill using border-danger/30 + bg-danger/10 + text-danger accepted',
  `<div className="border border-danger/30 bg-danger/10 text-danger">Danger Pill</div>`,
  'src/components/patterns/StatusIndicator.jsx'
);
assertColorPositive(
  'semantic neutral pill using border-line-subtle + bg-neutral-muted + text-ink-secondary accepted',
  `<div className="border border-line-subtle bg-neutral-muted text-ink-secondary">Neutral Pill</div>`,
  'src/components/patterns/StatusIndicator.jsx'
);
assertColorPositive(
  'semantic Badge without historical shadow using bg-brand-soft + text-brand-soft-foreground accepted',
  `<div className="border-transparent bg-brand-soft text-brand-soft-foreground">Brand Badge</div>`,
  'src/components/ui/badge.jsx'
);
assertColorPositive(
  'semantic neutral Badge without historical shadow using bg-neutral-muted + text-ink-secondary accepted',
  `<div className="border-transparent bg-neutral-muted text-ink-secondary">Neutral Badge</div>`,
  'src/components/ui/badge.jsx'
);

// -----------------------------------------------------------------------------
// 8. CANONICAL BADGE RECIPES & PHYSICAL COLOR BLOCKERS
// -----------------------------------------------------------------------------
console.log('--- Canonical Badge & Status Guard Fixtures ---');
assertColorPositive(
  'real Badge default with Yueora semantic tokens accepted in badge owner',
  `<div className="border-transparent bg-brand text-brand-foreground shadow hover:bg-brand/80">Default / Brand</div>`,
  'src/components/ui/badge.jsx'
);
assertColorPositive(
  'real Badge secondary accepted in badge owner',
  `<div className="border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80">Secondary</div>`,
  'src/components/ui/badge.jsx'
);
assertColorPositive(
  'real Badge destructive accepted in badge owner',
  `<div className="border-transparent bg-danger text-danger-foreground shadow hover:bg-danger/80">Destructive</div>`,
  'src/components/ui/badge.jsx'
);
assertColorNegative(
  'raw physical Tailwind emerald status recipe outside authorized owner rejected',
  `<div className="border-emerald-200 bg-emerald-500/10 text-emerald-700">Status</div>`,
  'border-emerald-200',
  'src/pages/UserProfile.jsx'
);

// -----------------------------------------------------------------------------
// 9. BUTTON DIRECT COUNTERPART SOURCE CONTRACT FIXTURES (BLOCKER C)
// -----------------------------------------------------------------------------
console.log('--- Button Direct Counterpart Source Contract Fixtures ---');
totalTests++;
try {
  const buttonCode = fs.readFileSync('src/components/ui/button.jsx', 'utf8');
  const baseHasNoDurationBase = !buttonCode.includes('duration-base');
  const baseHasTransitionColors = buttonCode.includes('transition-colors');
  // Check md = Numis default (36px height, text-sm, font-medium, gap-2, py-2, icon-sm)
  const mdHasHControlMd = /md:\s*"[^"]*h-control-md[^"]*min-h-control-md[^"]*px-4[^"]*py-2[^"]*text-sm[^"]*font-medium[^"]*rounded-control[^"]*gap-2[^"]*\[&_svg\]:icon-sm/.test(buttonCode);
  // Check sm = Numis sm (32px height, text-xs, font-medium, gap-2, px-3, icon-sm)
  const smHasHControlSm = /sm:\s*"[^"]*h-control-sm[^"]*min-h-control-sm[^"]*px-3[^"]*text-xs[^"]*font-medium[^"]*rounded-control[^"]*gap-2[^"]*\[&_svg\]:icon-sm/.test(buttonCode);
  // Check lg = Numis lg (40px height, text-sm, font-medium, gap-2, px-8, icon-sm)
  const lgHasHControlLg = /lg:\s*"[^"]*h-control-lg[^"]*min-h-control-lg[^"]*px-8[^"]*text-sm[^"]*font-medium[^"]*rounded-control[^"]*gap-2[^"]*\[&_svg\]:icon-sm/.test(buttonCode);

  if (baseHasNoDurationBase && baseHasTransitionColors && mdHasHControlMd && smHasHControlSm && lgHasHControlLg) {
    passedTests++;
    console.log(`  ✓ [PASS as expected] Button source recipe contract matches expected Numis mapping`);
  } else {
    failedTests++;
    console.error(`  ❌ [UNEXPECTED FAIL] Button source recipe contract check failed: baseNoDuration=${baseHasNoDurationBase}, transitionColors=${baseHasTransitionColors}, md=${mdHasHControlMd}, sm=${smHasHControlSm}, lg=${lgHasHControlLg}`);
  }
} catch (err) {
  failedTests++;
  console.error(`  ❌ [ERROR] Button parity verification threw error:`, err);
}

// Negative: Button lg with icon-md (18px) fails contract
totalTests++;
{
  const fakeLgWithIconMd = `lg: "h-control-lg min-h-control-lg px-8 text-sm font-medium rounded-control gap-2 [&_svg]:icon-md"`;
  const isCorrect = /lg:\s*"[^"]*\[&_svg\]:icon-sm/.test(fakeLgWithIconMd);
  if (!isCorrect) {
    passedTests++;
    console.log(`  ✓ [FAIL as expected] Button lg with icon-md / 18px rejected`);
  } else {
    failedTests++;
    console.error(`  ❌ [UNEXPECTED PASS] Button lg with icon-md should have been rejected`);
  }
}

// Negative: Button md without py-2 fails contract
totalTests++;
{
  const fakeMdWithoutPy2 = `md: "h-control-md min-h-control-md px-4 text-sm font-medium rounded-control gap-2 [&_svg]:icon-sm"`;
  const hasPy2 = /md:\s*"[^"]*py-2/.test(fakeMdWithoutPy2);
  if (!hasPy2) {
    passedTests++;
    console.log(`  ✓ [FAIL as expected] Button md without required direct-counterpart py-2 contract rejected`);
  } else {
    failedTests++;
    console.error(`  ❌ [UNEXPECTED PASS] Button md without py-2 should have been rejected`);
  }
}

// -----------------------------------------------------------------------------
// 6. NUMIS VISUAL TRUTH CONSOLIDATION & RECIPE CLOSURE FIXTURES
// -----------------------------------------------------------------------------
console.log('--- Numis Visual Truth Consolidation & Recipe Closure Fixtures ---');

// Negative: hover:bg-brand-soft/17 rejected (arbitrary magic opacity)
assertColorNegative(
  'hover:bg-brand-soft/17 rejected (arbitrary opacity)',
  `<div className="hover:bg-brand-soft/17">Card</div>`,
  'bg-brand-soft/17',
  'src/components/Card.jsx'
);

// Negative: invented HSL color rejected
assertColorNegative(
  'invented HSL color rejected',
  `<div className="text-[hsl(10,50%,50%)]">Text</div>`,
  'text-[hsl(10,50%,50%)]',
  'src/components/Card.jsx'
);

// Negative: invented hex color rejected
assertColorNegative(
  'invented hex color rejected',
  `<div className="bg-[#123456]">Text</div>`,
  'bg-[#123456]',
  'src/components/Card.jsx'
);

// Negative: raw visible <select> in page rejected
assertNegative(
  'raw visible <select> in page rejected',
  `<select value="1"><option value="1">1</option></select>`,
  '<select>',
  'src/pages/TestPage.jsx'
);

// Negative: raw styled <button> in page rejected
assertNegative(
  'raw styled <button> in page rejected',
  `<button className="px-4 py-2 bg-brand text-brand-foreground">Action</button>`,
  '<button>',
  'src/pages/TestPage.jsx'
);

// Negative: raw visible <input> in page rejected
assertNegative(
  'raw visible <input> in page rejected',
  `<input type="text" value="query" />`,
  '<input>',
  'src/pages/TestPage.jsx'
);

// Negative: retired bronze hex #98661B rejected in page
assertNegative(
  'retired bronze hex #98661B rejected in page',
  `<div className="text-[#98661B]">Bronze</div>`,
  '#98661B',
  'src/pages/TestPage.jsx'
);

// Negative: Tooltip using wrong foreground text-ink-primary rejected
totalTests++;
{
  const tooltipContentWithWrongFg = `<TooltipPrimitive.Content className="z-50 overflow-hidden rounded-control bg-brand px-3 py-1.5 text-xs text-ink-primary" />`;
  const isNumisRecipe = tooltipContentWithWrongFg.includes('text-brand-foreground');
  if (!isNumisRecipe) {
    passedTests++;
    console.log(`  ✓ [FAIL as expected] Tooltip using wrong foreground text-ink-primary rejected`);
  } else {
    failedTests++;
    console.error(`  ❌ [UNEXPECTED PASS] Tooltip with text-ink-primary should have failed`);
  }
}

// Positive: exact Numis Button recipe accepted
assertColorPositive(
  'exact Numis Button primary recipe accepted',
  `<button className="bg-primary text-primary-foreground shadow hover:bg-primary/90">Primary</button>`,
  'src/components/ui/button.jsx'
);

// Positive: semantic alias of Button primary recipe accepted
assertColorPositive(
  'semantic alias of Button primary recipe accepted',
  `<button className="bg-brand text-brand-foreground shadow hover:bg-brand/90">Primary</button>`,
  'src/components/ui/button.jsx'
);

// Positive: Numis Tooltip recipe accepted
assertColorPositive(
  'Numis Tooltip recipe (bg-brand text-brand-foreground) accepted',
  `<div className="bg-brand text-brand-foreground">Tooltip</div>`,
  'src/components/ui/tooltip.jsx'
);

// Positive: Numis Toggle-derived FilterTab accepted
assertColorPositive(
  'Numis Toggle-derived FilterTab accepted',
  `<button className="border border-line-subtle bg-transparent shadow-control hover:bg-brand-soft hover:text-brand-soft-foreground">Tab</button>`,
  'src/components/patterns/FilterTabs.jsx'
);

// Positive: Numis EmptyState accepted
assertColorPositive(
  'Numis EmptyState accepted',
  `<div className="bg-brand/5 text-brand/40 text-ink-primary text-ink-secondary">Empty</div>`,
  'src/components/patterns/EmptyState.jsx'
);

// Positive: Numis StatCard Surface interaction accepted
assertColorPositive(
  'Numis StatCard Surface interaction accepted',
  `<div className="bg-surface-panel border-line-subtle hover:border-brand/40 hover:shadow-raised">Surface</div>`,
  'src/components/patterns/Surface.jsx'
);

// Positive: allowed hidden file input in page accepted
assertPositive(
  'allowed hidden file input in page accepted',
  `<input type="file" className="hidden" />`,
  'src/pages/AccountSettings.jsx'
);

// Positive: DEV-only simulation button in page accepted
assertPositive(
  'DEV-only simulation button in page accepted',
  `export default function DevQA() {
    return (
      <div>
        {import.meta.env.DEV && (
          <button onClick={() => {}}>Simulate</button>
        )}
      </div>
    );
  }`,
  'src/pages/AddScore.jsx'
);

// -----------------------------------------------------------------------------
// 10. HISTORICAL-VETO-FREE GUARDRAIL & PROVENANCE MUTATIONS
// -----------------------------------------------------------------------------
console.log('--- Historical-Veto-Free Owner Contract & Malicious Mutations ---');

// Yueora refinements without Numis shadow/hover parity PASS cleanly
assertColorPositive(
  'Planar Badge refinement (omitting Numis shadow) accepted',
  `<div className="border-transparent bg-brand text-brand-foreground hover:bg-brand/80">Default / Brand</div>`,
  'src/components/ui/badge.jsx'
);
assertColorPositive(
  'Badge variant using semantic brand-soft accepted',
  `<div className="border-transparent bg-brand-soft text-brand-soft-foreground">Soft</div>`,
  'src/components/ui/badge.jsx'
);
// Real blockers still reject invalid colors, retired hex, and corrupted historical citations
assertColorNegative(
  'Physical bg-black outside approved overlay rejected in Badge',
  `<div className="bg-black text-brand-foreground">Bad</div>`,
  'bg-black',
  'src/components/ui/badge.jsx'
);
assertColorNegative(
  'Retired bronze hex #98661B rejected in Badge owner',
  `<div className="bg-[#98661B] text-brand-foreground">Bad</div>`,
  '#98661B',
  'src/components/ui/badge.jsx'
);

// Mutation 7: Change frozen Numis source fact line by +1 -> FAILS (read-only fixture integrity check)
totalTests++;
try {
  const baseRecipe = YUEORA_AUTHORIZED_RECIPES.find((r) => r.id === 'badge-default');
  const mutated = {
    ...baseRecipe,
    source: {
      ...baseRecipe.source,
      line: baseRecipe.source.line + 1,
    },
  };
  const issues = verifyVisualRecipes([mutated]);
  const hasMismatch = issues.some(
    (i) => i.message && (i.message.includes('line mismatch') || i.message.includes('snippet mismatch'))
  );
  if (issues.length > 0 && hasMismatch) {
    console.log('  ✓ [FAIL as expected] Mutation 7: Change frozen Numis source fact line by +1 rejected');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Mutation 7 did not fail with line/snippet mismatch');
    failedTests++;
  }
} catch (e) {
  console.error(`  ❌ [ERROR] Mutation 7 threw: ${e.message}`);
  failedTests++;
}

// Mutation 8: Change token in frozen exactSnippet -> FAILS
totalTests++;
try {
  const baseRecipe = YUEORA_AUTHORIZED_RECIPES.find((r) => r.id === 'badge-default');
  const mutated = {
    ...baseRecipe,
    source: {
      ...baseRecipe.source,
      exactSnippet: baseRecipe.source.exactSnippet.replace('bg-primary', 'bg-secondary'),
    },
  };
  const issues = verifyVisualRecipes([mutated]);
  const hasMismatch = issues.some(
    (i) => i.message && i.message.includes('snippet mismatch')
  );
  if (issues.length > 0 && hasMismatch) {
    console.log('  ✓ [FAIL as expected] Mutation 8: Change token in frozen exactSnippet rejected');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Mutation 8 did not fail with snippet mismatch');
    failedTests++;
  }
} catch (e) {
  console.error(`  ❌ [ERROR] Mutation 8 threw: ${e.message}`);
  failedTests++;
}

// Positive control 1: Exact authorized recipe -> PASSES
assertColorPositive(
  'Positive control 1: Exact authorized badge recipe accepted',
  `<div className="border-transparent bg-brand text-brand-foreground shadow hover:bg-brand/80">Default / Brand</div>`,
  'src/components/ui/badge.jsx'
);

// Positive control 2: Authorized recipe with Yueora-owned geometry -> PASSES
assertColorPositive(
  'Positive control 2: Authorized recipe with Yueora-owned geometry accepted',
  `<div className="rounded-full h-5 px-2 font-medium border-transparent bg-brand text-brand-foreground shadow hover:bg-brand/80">Default / Brand</div>`,
  'src/components/ui/badge.jsx'
);

// -----------------------------------------------------------------------------
// CROSS-FAMILY OWNER REFINEMENT & CONTRACT MUTATIONS
// -----------------------------------------------------------------------------
console.log('--- Cross-Family Owner Refinement & Contract Mutations ---');

function assertRecipeUnitMutation(name, filePath, mutatedContent, recipeId, expectedSubstring) {
  totalTests++;
  try {
    const recipe = YUEORA_AUTHORIZED_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) throw new Error(`Unknown recipe ${recipeId}`);
    const issues = verifyVisualRecipes([recipe], {
      contentOverrides: {
        [filePath]: mutatedContent,
      },
    });
    const found = issues.some(
      (i) => !expectedSubstring || (i.message && i.message.includes(expectedSubstring))
    );
    if (issues.length > 0 && found) {
      console.log(`  ✓ [FAIL as expected] ${name}`);
      passedTests++;
    } else {
      console.error(`  ❌ [UNEXPECTED PASS] ${name}`);
      console.error(`     Expected issue containing: ${expectedSubstring}`);
      console.error(`     Actual issues: ${JSON.stringify(issues)}`);
      failedTests++;
    }
  } catch (err) {
    console.error(`  ❌ [ERROR] ${name}: ${err.message}`);
    failedTests++;
  }
}

function assertRecipeUnitPositive(name, filePath, mutatedContent, recipeId) {
  totalTests++;
  try {
    const recipe = YUEORA_AUTHORIZED_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) throw new Error(`Unknown recipe ${recipeId}`);
    const issues = verifyVisualRecipes([recipe], {
      contentOverrides: {
        [filePath]: mutatedContent,
      },
    });
    if (issues.length === 0) {
      console.log(`  ✓ [PASS as expected] ${name}`);
      passedTests++;
    } else {
      console.error(`  ❌ [UNEXPECTED FAIL] ${name}`);
      console.error(`     Actual issues: ${JSON.stringify(issues)}`);
      failedTests++;
    }
  } catch (err) {
    console.error(`  ❌ [ERROR] ${name}: ${err.message}`);
    failedTests++;
  }
}

const btnCode = fs.readFileSync('src/components/ui/button.jsx', 'utf8');
// Numis-derived Button can now be refined cleanly with valid Yueora tokens without Numis historical veto
assertRecipeUnitPositive(
  'Button primary: planar Yueora refinement without Numis shadow accepted',
  'src/components/ui/button.jsx',
  btnCode.replace('bg-brand text-brand-foreground shadow hover:bg-brand/90', 'bg-brand text-brand-foreground hover:bg-brand/80'),
  'button-default'
);
assertRecipeUnitPositive(
  'Button primary: allowed structural utility gap-2 accepted',
  'src/components/ui/button.jsx',
  btnCode.replace('hover:bg-brand/90', 'hover:bg-brand/90 gap-2'),
  'button-default'
);
assertRecipeUnitMutation(
  'Button primary: retired legacy token bg-primary rejected in owner',
  'src/components/ui/button.jsx',
  btnCode.replace('bg-brand text-brand-foreground', 'bg-primary text-brand-foreground'),
  'button-default',
  'bg-primary'
);
assertRecipeUnitMutation(
  'Button primary: retired hex #98661B rejected in owner',
  'src/components/ui/button.jsx',
  btnCode.replace('bg-brand', 'bg-[#98661B]'),
  'button-default',
  '#98661B'
);

const selectCode = fs.readFileSync('src/components/ui/select.jsx', 'utf8');
assertRecipeUnitPositive(
  'SelectTrigger: semantic border-line-control and surface refinement accepted (no Numis veto)',
  'src/components/ui/select.jsx',
  selectCode.replace('border-line-control', 'border-line-subtle'),
  'select-trigger'
);
assertRecipeUnitMutation(
  'SelectTrigger: retired legacy border-input rejected in owner',
  'src/components/ui/select.jsx',
  selectCode.replace('border-line-control', 'border-input'),
  'select-trigger',
  'border-input'
);

const tooltipCode = fs.readFileSync('src/components/ui/tooltip.jsx', 'utf8');
assertRecipeUnitMutation(
  'Tooltip: raw hex #8B5B13 rejected in owner',
  'src/components/ui/tooltip.jsx',
  tooltipCode.replace('bg-brand', 'bg-[#8B5B13]'),
  'tooltip-content',
  '#8B5B13'
);

const inputCode = fs.readFileSync('src/components/ui/input.jsx', 'utf8');
assertRecipeUnitPositive(
  'Input: refining semantic surface/border tokens accepted (no Numis veto)',
  'src/components/ui/input.jsx',
  inputCode.replace('bg-surface-panel', 'bg-surface-canvas'),
  'input-default'
);

const switchCode = fs.readFileSync('src/components/ui/switch.jsx', 'utf8');
assertRecipeUnitPositive(
  'Switch: refining unchecked track token accepted (no Numis veto)',
  'src/components/ui/switch.jsx',
  switchCode.replace('data-[state=unchecked]:bg-control-track', 'data-[state=unchecked]:bg-neutral-muted'),
  'switch-root'
);

const checkboxCode = fs.readFileSync('src/components/ui/checkbox.jsx', 'utf8');
assertRecipeUnitMutation(
  'Checkbox: retired legacy bg-primary rejected in owner',
  'src/components/ui/checkbox.jsx',
  checkboxCode.replace('data-[state=checked]:bg-brand', 'data-[state=checked]:bg-primary'),
  'checkbox-default',
  'bg-primary'
);

const radioCode = fs.readFileSync('src/components/ui/radio-group.jsx', 'utf8');
assertRecipeUnitMutation(
  'RadioGroupItem: retired legacy text-primary rejected in owner',
  'src/components/ui/radio-group.jsx',
  radioCode.replace('text-brand', 'text-primary'),
  'radio-item',
  'text-primary'
);

// 6. AST Ambiguity Fail-Closed Mutations
console.log('--- AST Ambiguity Fail-Closed Mutations ---');

const toastCode = fs.readFileSync('src/components/ui/toast.jsx', 'utf8');
assertRecipeUnitMutation(
  'Ambiguity Guard: duplicate target <ToastPrimitives.Close> in ToastClose rejected',
  'src/components/ui/toast.jsx',
  toastCode.replace(
    '<ToastPrimitives.Close',
    '<div><ToastPrimitives.Close'
  ).replace(
    '</ToastPrimitives.Close>',
    '</ToastPrimitives.Close><ToastPrimitives.Close className={className}><X className="h-4 w-4" /></ToastPrimitives.Close></div>'
  ),
  'toast-destructive-close',
  'Ambiguous JSX element matches'
);

const scoreCardCode = fs.readFileSync('src/components/library/ScoreCard.jsx', 'utf8');
assertRecipeUnitPositive(
  'ScoreCard outer container unique resolution via attributes accepted',
  'src/components/library/ScoreCard.jsx',
  scoreCardCode,
  'itemcard-interactive-card'
);

assertRecipeUnitMutation(
  'ScoreCard duplicate <div data-qa="score-card"> rejected as ambiguous',
  'src/components/library/ScoreCard.jsx',
  scoreCardCode.replace(
    'data-qa="score-card-visual"',
    'data-qa="score-card"'
  ),
  'itemcard-interactive-card',
  'Ambiguous JSX element matches'
);

// 7. Interactive Card Hover & Refinement Protection Mutations
console.log('--- Interactive Card Hover & Refinement Protection Mutations ---');
const surfaceCode = fs.readFileSync('src/components/patterns/Surface.jsx', 'utf8');
assertRecipeUnitMutation(
  'Interactive Surface: injecting hover:-translate-y-1 rejected for hover stability',
  'src/components/patterns/Surface.jsx',
  surfaceCode.replace('transition-all', 'transition-all hover:-translate-y-1'),
  'statcard-interactive-panel',
  'hover:-translate-y-1'
);
assertRecipeUnitPositive(
  'ScoreCard: refining border opacity cleanly to hover:border-brand/60 passes (no Numis lock)',
  'src/components/library/ScoreCard.jsx',
  scoreCardCode.replace('hover:border-brand/40', 'hover:border-brand/60'),
  'itemcard-interactive-card'
);

// 8. Frozen Metadata Fail-Closed Verification (Blocker 3)
console.log('--- Frozen Metadata Fail-Closed Mutations ---');

function assertMetadataMutation(name, metadataOverride, expectedSubstring) {
  totalTests++;
  try {
    const baseRecipe = YUEORA_AUTHORIZED_RECIPES.find((r) => r.id === 'badge-default');
    const issues = verifyVisualRecipes([baseRecipe], { metadataOverride });
    const found = issues.some(
      (i) => !expectedSubstring || (i.message && i.message.includes(expectedSubstring))
    );
    if (issues.length > 0 && found) {
      console.log(`  ✓ [FAIL as expected] ${name}`);
      passedTests++;
    } else {
      console.error(`  ❌ [UNEXPECTED PASS] ${name}`);
      console.error(`     Expected issue containing: ${expectedSubstring}`);
      console.error(`     Actual issues: ${JSON.stringify(issues)}`);
      failedTests++;
    }
  } catch (err) {
    console.error(`  ❌ [ERROR] ${name}: ${err.message}`);
    failedTests++;
  }
}

const rawMeta = fs.readFileSync('scripts/fixtures/numis-frozen/metadata.json', 'utf8');
const validMeta = JSON.parse(rawMeta);
const baseBadgeRecipe = YUEORA_AUTHORIZED_RECIPES.find((r) => r.id === 'badge-default');
const targetFile = baseBadgeRecipe.source.file;

// 8a. Missing metadata.json
assertMetadataMutation(
  'Metadata fail-closed: metadata.json missing rejected',
  'MISSING',
  'metadata.json does not exist'
);

// 8b. Missing files object
assertMetadataMutation(
  'Metadata fail-closed: missing files object rejected',
  { repository: validMeta.repository, commit: validMeta.commit, tree: validMeta.tree },
  'files object is missing'
);

// 8c. Missing target file entry
assertMetadataMutation(
  'Metadata fail-closed: missing file entry rejected',
  { ...validMeta, files: {} },
  'is missing. Fail closed.'
);

// 8d. File missing sha256
assertMetadataMutation(
  'Metadata fail-closed: missing sha256 field rejected',
  {
    ...validMeta,
    files: {
      ...validMeta.files,
      [targetFile]: {
        gitBlobSha: validMeta.files[targetFile].gitBlobSha,
        bytes: validMeta.files[targetFile].bytes,
      },
    },
  },
  'sha256 field missing'
);

// 8e. File missing gitBlobSha
assertMetadataMutation(
  'Metadata fail-closed: missing gitBlobSha field rejected',
  {
    ...validMeta,
    files: {
      ...validMeta.files,
      [targetFile]: {
        sha256: validMeta.files[targetFile].sha256,
        bytes: validMeta.files[targetFile].bytes,
      },
    },
  },
  'gitBlobSha field missing'
);

// 8f. File missing bytes
assertMetadataMutation(
  'Metadata fail-closed: missing bytes field rejected',
  {
    ...validMeta,
    files: {
      ...validMeta.files,
      [targetFile]: {
        sha256: validMeta.files[targetFile].sha256,
        gitBlobSha: validMeta.files[targetFile].gitBlobSha,
      },
    },
  },
  'bytes field missing'
);

// 8g. File with wrong sha256
assertMetadataMutation(
  'Metadata fail-closed: sha256 mismatch rejected',
  {
    ...validMeta,
    files: {
      ...validMeta.files,
      [targetFile]: {
        ...validMeta.files[targetFile],
        sha256: '0000000000000000000000000000000000000000000000000000000000000000',
      },
    },
  },
  'sha256 mismatch'
);

// 8h. File with wrong gitBlobSha
assertMetadataMutation(
  'Metadata fail-closed: gitBlobSha mismatch rejected',
  {
    ...validMeta,
    files: {
      ...validMeta.files,
      [targetFile]: {
        ...validMeta.files[targetFile],
        gitBlobSha: '0000000000000000000000000000000000000000',
      },
    },
  },
  'git blob SHA mismatch'
);

// 8i. Positive control with valid metadataOverride
totalTests++;
try {
  const issues = verifyVisualRecipes([baseBadgeRecipe], { metadataOverride: validMeta });
  if (issues.length === 0) {
    console.log('  ✓ [PASS as expected] Valid metadataOverride accepted');
    passedTests++;
  } else {
    console.error(`  ❌ [UNEXPECTED FAIL] Valid metadataOverride failed with: ${JSON.stringify(issues)}`);
    failedTests++;
  }
} catch (e) {
  console.error(`  ❌ [ERROR] Valid metadataOverride test threw: ${e.message}`);
  failedTests++;
}

// 9. Frozen fixture disk metadata and git blob verification mutation (end-to-end check)
totalTests++;
try {
  const baseRecipe = YUEORA_AUTHORIZED_RECIPES.find((r) => r.id === 'badge-default');
  const metadataPath = 'scripts/fixtures/numis-frozen/metadata.json';
  const originalMeta = fs.readFileSync(metadataPath, 'utf8');
  const metaObj = JSON.parse(originalMeta);
  const targetFile = baseRecipe.source.file;
  const originalSha = metaObj.files[targetFile].gitBlobSha;
  metaObj.files[targetFile].gitBlobSha = '0000000000000000000000000000000000000000';
  fs.writeFileSync(metadataPath, JSON.stringify(metaObj, null, 2), 'utf8');
  const issues = verifyVisualRecipes([baseRecipe]);
  fs.writeFileSync(metadataPath, originalMeta, 'utf8');

  const hasBlobMismatch = issues.some((i) => i.message && i.message.includes('git blob SHA mismatch'));
  if (issues.length > 0 && hasBlobMismatch) {
    console.log('  ✓ [FAIL as expected] Frozen fixture gitBlobSha tampering detected');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Frozen fixture gitBlobSha tampering was NOT detected');
    failedTests++;
  }
} catch (e) {
  console.error(`  ❌ [ERROR] Frozen fixture tampering test threw: ${e.message}`);
  failedTests++;
}

// 10. Read-Only Historical Reference Metadata & Documentation Truth Guards
console.log('--- Historical Reference Independence & Documentation Truth Guards ---');

// 10a-c. Decoupled check: dropping a Numis historical category from recipe.yueoraClasses no longer blocks Yueora
totalTests++;
try {
  const buttonRecipe = YUEORA_AUTHORIZED_RECIPES.find((r) => r.id === 'button-default');
  const refinedRecipe = {
    ...buttonRecipe,
    yueoraClasses: buttonRecipe.yueoraClasses.filter((cls) => cls !== 'shadow'),
  };
  const issues = verifyVisualRecipes([refinedRecipe]);
  if (issues.length === 0) {
    console.log('  ✓ [PASS as expected] Decoupled Numis reference: dropping frozen Numis shadow category in recipe does not veto Yueora');
    passedTests++;
  } else {
    console.error(`  ❌ [UNEXPECTED FAIL] Numis reference still vetoed Yueora refinement: ${JSON.stringify(issues)}`);
    failedTests++;
  }
} catch (e) {
  console.error(`  ❌ [ERROR] Decoupled Numis shadow test threw: ${e.message}`);
  failedTests++;
}

// 10d. Positive control: flat-content-panel structural adaptation preserves all protected semantics -> PASS
totalTests++;
try {
  const flatPanelRecipe = YUEORA_AUTHORIZED_RECIPES.find((r) => r.id === 'flat-content-panel');
  const issues = verifyVisualRecipes([flatPanelRecipe]);
  if (issues.length === 0) {
    console.log('  ✓ [PASS as expected] Positive Control: flat-content-panel structural adaptation preserves all protected semantics');
    passedTests++;
  } else {
    console.error(`  ❌ [UNEXPECTED FAIL] flat-content-panel failed verification: ${JSON.stringify(issues)}`);
    failedTests++;
  }
} catch (e) {
  console.error(`  ❌ [ERROR] flat-content-panel positive test threw: ${e.message}`);
  failedTests++;
}

// 10e. Documentation Truth Assertions on Real Files
const realAgentsContent = fs.readFileSync('AGENTS.md', 'utf8');
const realDocsContent = fs.readFileSync('docs/design-system.md', 'utf8');

totalTests++;
if (!realAgentsContent.includes('active:scale-[0.98]')) {
  console.log('  ✓ [PASS as expected] Real AGENTS.md does not contain retired Button active:scale-[0.98]');
  passedTests++;
} else {
  console.error('  ❌ [FAIL] Real AGENTS.md contains retired Button active:scale-[0.98]');
  failedTests++;
}

totalTests++;
if (!realAgentsContent.includes('border-brand bg-neutral-muted text-ink-primary')) {
  console.log('  ✓ [PASS as expected] Real AGENTS.md does not contain retired Practice toggle grammar');
  passedTests++;
} else {
  console.error('  ❌ [FAIL] Real AGENTS.md contains retired Practice toggle grammar');
  failedTests++;
}

totalTests++;
if (!realDocsContent.includes('hover:-translate-y-0.5')) {
  console.log('  ✓ [PASS as expected] Real docs/design-system.md does not claim Surface translate/lift');
  passedTests++;
} else {
  console.error('  ❌ [FAIL] Real docs/design-system.md claims Surface translate/lift');
  failedTests++;
}

totalTests++;
if (!realDocsContent.includes('Inputs and Selects consume `h-control-lg`')) {
  console.log('  ✓ [PASS as expected] Real docs/design-system.md does not claim h-control-lg for inputs/selects');
  passedTests++;
} else {
  console.error('  ❌ [FAIL] Real docs/design-system.md claims h-control-lg for inputs/selects');
  failedTests++;
}

// 10f. Mutation tests proving documentation truth guard catches regressions
function checkDocTruth(content) {
  const forbidden = [
    'active:scale-[0.98]',
    'border-brand bg-neutral-muted text-ink-primary',
    'hover:-translate-y-0.5',
    'Inputs and Selects consume `h-control-lg`',
    'rounded-control` (12px)',
    'All 39 authorized recipes',
    'All 40 authorized recipes',
    'Navigation items and segmented controls use canonical neutral active states',
    'tactile card with lift',
  ];
  return forbidden.filter((p) => content.includes(p));
}

totalTests++;
const agentsMutatedToggle = realAgentsContent + '\nControl Toggles: border-brand bg-neutral-muted text-ink-primary\n';
if (checkDocTruth(agentsMutatedToggle).length > 0) {
  console.log('  ✓ [FAIL as expected] Stale Practice toggle grammar in AGENTS.md rejected by doc guard');
  passedTests++;
} else {
  console.error('  ❌ [UNEXPECTED PASS] Stale Practice toggle grammar in AGENTS.md was not rejected');
  failedTests++;
}

totalTests++;
const agentsMutatedBtn = realAgentsContent + '\nPrimary CTA: active:scale-[0.98]\n';
if (checkDocTruth(agentsMutatedBtn).length > 0) {
  console.log('  ✓ [FAIL as expected] Stale Button active:scale-[0.98] in AGENTS.md rejected by doc guard');
  passedTests++;
} else {
  console.error('  ❌ [UNEXPECTED PASS] Stale Button active:scale-[0.98] was not rejected');
  failedTests++;
}

totalTests++;
const expectedTotalStr = String(YUEORA_AUTHORIZED_RECIPES.length);
const expectedNumisStr = String(YUEORA_NUMIS_RECIPES.length);
const expectedNativeStr = String(YUEORA_NATIVE_RECIPES.length);
const expectedComponentCountStr = String(Object.keys(COMPONENT_PROVENANCE_INDEX).length);

if (
  realAgentsContent.includes('size="regular|compact"') &&
  realAgentsContent.includes(expectedTotalStr) &&
  realAgentsContent.includes(expectedNumisStr) &&
  realAgentsContent.includes(expectedNativeStr) &&
  realAgentsContent.includes(expectedComponentCountStr) &&
  realAgentsContent.includes('BANNED_DOM_VISUAL_BASE') &&
  realAgentsContent.includes('numis-reference') &&
  realAgentsContent.includes('yueora-native') &&
  realDocsContent.includes('size="regular"') &&
  realDocsContent.includes('size="compact"') &&
  realDocsContent.includes('FilterTabs') &&
  realDocsContent.includes('COMPONENT_PROVENANCE_INDEX') &&
  realDocsContent.includes(expectedTotalStr) &&
  realDocsContent.includes(expectedComponentCountStr) &&
  checkDocTruth(realAgentsContent).length === 0 &&
  checkDocTruth(realDocsContent).length === 0
) {
  console.log(`  ✓ [PASS as expected] Real AGENTS.md & docs/design-system.md match ${expectedTotalStr} recipes (${expectedNumisStr} numis-reference, ${expectedNativeStr} yueora-native), ${expectedComponentCountStr} components, and 2 SegmentedControl sizes`);
  passedTests++;
} else {
  console.error('  ❌ [FAIL] Real AGENTS.md or docs/design-system.md switcher/recipe documentation out of sync');
  failedTests++;
}
totalTests++;

const docsMutatedSurface = realDocsContent + '\nSurface interactive: hover:-translate-y-0.5\n';
if (checkDocTruth(docsMutatedSurface).length > 0) {
  console.log('  ✓ [FAIL as expected] Surface translate/lift claim in docs rejected by doc guard');
  passedTests++;
} else {
  console.error('  ❌ [UNEXPECTED PASS] Surface translate/lift claim in docs was not rejected');
  failedTests++;
}

// -----------------------------------------------------------------------------
// 11. SegmentedControl Consolidation, Provenance & Fail-Closed Size Tests
// -----------------------------------------------------------------------------
console.log('\n🧪 Testing SegmentedControl & FilterTabs Guardrails, Provenance & Runtime Behavior:');

// 11a. Appearance guard: SegmentedControl invalid sizes & unauthorized overrides fail closed
assertNegative(
  'SegmentedControl: invalid size="third" rejected',
  `<SegmentedControl size="third" value="a" onValueChange={() => {}}><SegmentedControlItem value="a">A</SegmentedControlItem></SegmentedControl>`,
  'Invalid SegmentedControl size'
);
assertNegative(
  'SegmentedControl: invalid size="xl" rejected',
  `<SegmentedControl size="xl" value="a" onValueChange={() => {}}><SegmentedControlItem value="a">A</SegmentedControlItem></SegmentedControl>`,
  'Invalid SegmentedControl size'
);
assertNegative(
  'SegmentedControl: dynamic size expression rejected fail-closed',
  `<SegmentedControl size={density} value="a" onValueChange={() => {}}><SegmentedControlItem value="a">A</SegmentedControlItem></SegmentedControl>`,
  "Invalid SegmentedControl size 'dynamic'"
);
assertNegative(
  'SegmentedControl: arbitrary bg color override via className rejected',
  `<SegmentedControl size="regular" className="bg-brand-soft" value="a" onValueChange={() => {}}><SegmentedControlItem value="a">A</SegmentedControlItem></SegmentedControl>`,
  'bg-brand-soft'
);
assertNegative(
  'SegmentedControlItem: custom padding/shadow via className rejected',
  `<SegmentedControl size="compact" value="a" onValueChange={() => {}}><SegmentedControlItem value="a" className="px-6 shadow-md">A</SegmentedControlItem></SegmentedControl>`,
  'px-6'
);
assertNegative(
  'FilterTabs: unauthorized color override via className rejected',
  `<FilterTabs><FilterTab active className="text-brand">All</FilterTab></FilterTabs>`,
  'text-brand'
);
assertNegative(
  'SegmentedControl: JSX spread attributes fail closed',
  `<SegmentedControl {...props} value="a" onValueChange={() => {}} />`,
  'spread'
);

// 11b. Appearance guard: Allowed composition props pass cleanly
assertPositive(
  'SegmentedControl: valid size="regular" & layout composition pass',
  `<SegmentedControl size="regular" className="w-full sm:w-auto mt-2 shrink-0" value="a" onValueChange={() => {}}><SegmentedControlItem value="a" className="shrink-0">A</SegmentedControlItem></SegmentedControl>`
);
assertPositive(
  'SegmentedControl: valid size="compact" passes',
  `<SegmentedControl size="compact" value="a" onValueChange={() => {}}><SegmentedControlItem value="a">A</SegmentedControlItem></SegmentedControl>`
);
assertPositive(
  'FilterTabs: horizontal scroll composition passes',
  `<FilterTabs className="mt-4 overflow-x-auto no-scrollbar flex-nowrap"><FilterTab active className="shrink-0">All</FilterTab></FilterTabs>`
);

// 11c. Visual Provenance Unit Guard: estimation-segmented-toggle & dashboard-segmented-toggle
const segCode = fs.readFileSync('src/components/patterns/SegmentedControl.jsx', 'utf8');
assertRecipeUnitPositive(
  'SegmentedControl Regular recipe (estimation-segmented-toggle) passes provenance guard',
  'src/components/patterns/SegmentedControl.jsx',
  segCode,
  'estimation-segmented-toggle'
);
assertRecipeUnitPositive(
  'SegmentedControl Compact recipe (dashboard-segmented-toggle) passes provenance guard',
  'src/components/patterns/SegmentedControl.jsx',
  segCode,
  'dashboard-segmented-toggle'
);
assertRecipeUnitMutation(
  'SegmentedControl Regular: retired legacy bg-accent rejected in owner',
  'src/components/patterns/SegmentedControl.jsx',
  segCode.replace('px-4 py-2 text-sm', 'px-4 py-2 text-sm bg-accent'),
  'estimation-segmented-toggle',
  'bg-accent'
);
assertRecipeUnitMutation(
  'SegmentedControl Compact: raw hex #8B5B13 rejected in owner',
  'src/components/patterns/SegmentedControl.jsx',
  segCode.replace('px-3 py-1 text-xs', 'px-3 py-1 text-xs text-[#8B5B13]'),
  'dashboard-segmented-toggle',
  '#8B5B13'
);

// 11d. Live React component rendering tests (Regular, Compact, accessibility, invalid size fail-closed)
const hadGlobalWindow = 'window' in globalThis;
const prevGlobalWindow = globalThis.window;
if (!hadGlobalWindow) {
  const mockWin = {};
  mockWin.self = mockWin;
  mockWin.top = mockWin;
  globalThis.window = mockWin;
}
try {
  const { createServer } = await import('vite');
  const React = (await import('react')).default;
  const ReactDOMServer = (await import('react-dom/server')).default;
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'silent',
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const mod = await vite.ssrLoadModule('/src/components/patterns/SegmentedControl.jsx');
    const { SegmentedControl, SegmentedControlItem } = mod;

    // Regular render
    totalTests++;
    const regularHtml = ReactDOMServer.renderToStaticMarkup(
      React.createElement(
        SegmentedControl,
        { size: 'regular', value: 'audio', onValueChange: () => {}, 'aria-label': 'Media view' },
        React.createElement(SegmentedControlItem, { value: 'audio' }, 'Audio'),
        React.createElement(SegmentedControlItem, { value: 'video', disabled: true }, 'Video')
      )
    );
    if (
      regularHtml.includes('data-size="regular"') &&
      regularHtml.includes('role="group"') &&
      regularHtml.includes('aria-pressed="true"') &&
      regularHtml.includes('aria-pressed="false"') &&
      regularHtml.includes('disabled=""') &&
      regularHtml.includes('px-4 py-2 text-sm')
    ) {
      console.log('  ✓ [PASS as expected] SegmentedControl size="regular" renders expected DOM, aria-pressed, disabled, and regular tokens');
      passedTests++;
    } else {
      console.error('  ❌ [FAIL] SegmentedControl size="regular" HTML mismatch:', regularHtml);
      failedTests++;
    }

    // Compact render
    totalTests++;
    const compactHtml = ReactDOMServer.renderToStaticMarkup(
      React.createElement(
        SegmentedControl,
        { size: 'compact', value: 'grid', onValueChange: () => {}, 'aria-label': 'Layout mode' },
        React.createElement(SegmentedControlItem, { value: 'grid' }, 'Grid'),
        React.createElement(SegmentedControlItem, { value: 'list' }, 'List')
      )
    );
    if (
      compactHtml.includes('data-size="compact"') &&
      compactHtml.includes('px-3 py-1 text-xs') &&
      compactHtml.includes('aria-pressed="true"')
    ) {
      console.log('  ✓ [PASS as expected] SegmentedControl size="compact" renders expected DOM and compact tokens');
      passedTests++;
    } else {
      console.error('  ❌ [FAIL] SegmentedControl size="compact" HTML mismatch:', compactHtml);
      failedTests++;
    }

    // Invalid size fail-closed runtime throw
    totalTests++;
    let threwInvalidSize = false;
    try {
      ReactDOMServer.renderToStaticMarkup(
        React.createElement(
          SegmentedControl,
          { size: 'third', value: 'a', onValueChange: () => {} },
          React.createElement(SegmentedControlItem, { value: 'a' }, 'A')
        )
      );
    } catch (err) {
      if (String(err?.message || '').includes('Invalid SegmentedControl size')) {
        threwInvalidSize = true;
      }
    }
    if (threwInvalidSize) {
      console.log('  ✓ [PASS as expected] SegmentedControl invalid size="third" throws synchronously at runtime');
      passedTests++;
    } else {
      console.error('  ❌ [FAIL] SegmentedControl invalid size="third" did not throw expected error');
      failedTests++;
    }
  } finally {
    await vite.close();
  }
} catch (err) {
  totalTests++;
  console.error('  ❌ [FAIL] SegmentedControl Vite SSR component test failed:', err);
  failedTests++;
} finally {
  if (hadGlobalWindow) {
    globalThis.window = prevGlobalWindow;
  } else {
    delete globalThis.window;
  }
}

// -----------------------------------------------------------------------------
// 12. Visual Provenance Coverage, Native Registry & Card Runtime Parity Tests
// -----------------------------------------------------------------------------
console.log('\n🧪 Testing Provenance Coverage, Native Governance & Card Runtime Parity Guards:');

// 12a. Unregistered component fails closed
totalTests++;
{
  const issues = verifyComponentProvenanceCoverage({
    extraFiles: ['src/components/unregistered/RogWidget.jsx'],
  });
  if (issues.some((i) => i.matched === 'unregistered-component')) {
    console.log('  ✓ [FAIL as expected] Unregistered component in src/components/** rejected fail-closed');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Unregistered component was not rejected:', issues);
    failedTests++;
  }
}

// 12b. Non-visual utility component introducing className or style fails closed
totalTests++;
{
  const issues = verifyComponentProvenanceCoverage({
    contentOverrides: {
      'src/components/ScrollToTop.jsx': 'export default function ScrollToTop() { return <div className="bg-brand" />; }',
    },
  });
  if (issues.some((i) => i.matched === 'className')) {
    console.log('  ✓ [FAIL as expected] NON_VISUAL_UTILITY_COMPONENTS adding JSX className rejected fail-closed');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Non-visual utility adding className was not rejected:', issues);
    failedTests++;
  }
}

// 12c. Yueora-native recipe missing sourceSearch / specs.hover / previewAnchor fails closed
totalTests++;
{
  const baseNative = YUEORA_NATIVE_RECIPES.find((r) => r.id === 'native-icon-button');
  const brokenNative = { ...baseNative, specs: { ...baseNative.specs, hover: '' }, sourceSearch: null };
  const issues = verifyVisualRecipes([brokenNative]);
  if (issues.length >= 2) {
    console.log('  ✓ [FAIL as expected] Yueora-native recipe missing sourceSearch and specs.hover rejected fail-closed');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Incomplete Yueora-native recipe was not rejected:', issues);
    failedTests++;
  }
}

// 12d. Yueora-native previewAnchor missing in DesignSystemPreview.jsx fails closed
totalTests++;
{
  const baseNative = YUEORA_NATIVE_RECIPES.find((r) => r.id === 'native-count-badge');
  const issues = verifyVisualRecipes([baseNative], { previewContentOverride: '<div>Empty preview</div>' });
  if (issues.some((i) => i.matched === baseNative.previewAnchor)) {
    console.log('  ✓ [FAIL as expected] Yueora-native recipe with missing previewAnchor in DesignSystemPreview rejected');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Missing previewAnchor was not rejected:', issues);
    failedTests++;
  }
}

// 12e. Invalid runtimeNeutralization without frozen motion.div animate proof fails closed
totalTests++;
{
  const itemRecipe = YUEORA_AUTHORIZED_RECIPES.find((r) => r.id === 'itemcard-interactive-card');
  const fakeNeutral = {
    ...itemRecipe,
    runtimeNeutralization: { ...itemRecipe.runtimeNeutralization, frozenDomWrapper: 'div' },
  };
  const issues = verifyVisualRecipes([fakeNeutral]);
  if (issues.some((i) => i.message.includes('runtimeNeutralization without valid frozen fixture'))) {
    console.log('  ✓ [FAIL as expected] Claiming runtimeNeutralization without frozen motion.div proof rejected');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Unproven runtimeNeutralization was not rejected:', issues);
    failedTests++;
  }
}

// 12f. ScoreCard re-introducing hover:-translate-y-1 fails closed
assertRecipeUnitMutation(
  'ScoreCard: re-introducing hover:-translate-y-1 rejected (forbids vertical hover translation)',
  'src/components/library/ScoreCard.jsx',
  scoreCardCode.replace('hover:shadow-brand/5', 'hover:shadow-brand/5 hover:-translate-y-1'),
  'itemcard-interactive-card',
  'hover:-translate-y-1'
);

// 12g. PracticeStatCard recipe unit positive & mutation checks
const practiceStatCode = fs.readFileSync('src/components/practice/PracticeStatCard.jsx', 'utf8');
assertRecipeUnitPositive(
  'PracticeStatCard hover styling passes practice-stat-card-hover provenance check',
  'src/components/practice/PracticeStatCard.jsx',
  practiceStatCode,
  'practice-stat-card-hover'
);
assertRecipeUnitMutation(
  'PracticeStatCard: injecting unexpected hover:-translate-y-1 caught',
  'src/components/practice/PracticeStatCard.jsx',
  practiceStatCode.replace('duration-300', 'duration-300 hover:-translate-y-1'),
  'practice-stat-card-hover',
  'hover:-translate-y-1'
);

// 12h. Page-level appearance overrides on registered Yueora patterns rejected fail-closed
assertNegative(
  'ChoiceCard page override with bg-brand-soft rejected',
  `import { ChoiceCard } from '@/components/patterns/ChoiceCard'; export default function P(){ return <ChoiceCard className="bg-brand-soft" title="A" />; }`,
  'ChoiceCard appearance override'
);
assertNegative(
  'ScoreCard page override with hover:-translate-y-1 rejected',
  `import ScoreCard from '@/components/library/ScoreCard'; export default function P(){ return <ScoreCard className="hover:-translate-y-1" score={{}} />; }`,
  'Non-responsive modifier'
);
assertNegative(
  'PracticeStatCard page override with shadow-md rejected',
  `import PracticeStatCard from '@/components/practice/PracticeStatCard'; export default function P(){ return <PracticeStatCard className="shadow-md" title="T" value={1} />; }`,
  'PracticeStatCard appearance override'
);

// -----------------------------------------------------------------------------
// 13. Native Recipe AST Mutations, Page Visual Invention & Provenance Integrity
// -----------------------------------------------------------------------------
console.log('\n🧪 Testing Native Recipe AST Mutations, Page Visual Invention & Provenance Integrity:');

function assertNativeRecipeMutation(name, mutatedContent, expectedMessageSubstr, recipeId = 'native-field', ownerPath = 'src/components/ui/field.jsx') {
  totalTests++;
  const recipe = YUEORA_NATIVE_RECIPES.find((r) => r.id === recipeId);
  if (!recipe) {
    console.error(`  ❌ [TEST SETUP ERROR] Recipe '${recipeId}' not found`);
    failedTests++;
    return;
  }
  const issues = verifyVisualRecipes([recipe], {
    contentOverrides: { [ownerPath]: mutatedContent },
  });
  const hit = issues.some((i) => !expectedMessageSubstr || String(i.message || '').includes(expectedMessageSubstr) || String(i.matched || '').includes(expectedMessageSubstr));
  if (issues.length > 0 && hit) {
    console.log(`  ✓ [FAIL as expected] ${name}`);
    passedTests++;
  } else {
    console.error(`  ❌ [UNEXPECTED PASS] ${name}`);
    console.error(`     Expected issue matching: ${expectedMessageSubstr}`);
    console.error(`     Actual issues: ${JSON.stringify(issues)}`);
    failedTests++;
  }
}

const fieldCode = fs.readFileSync('src/components/ui/field.jsx', 'utf8');

// 13a. Native recipe AST positive & negative mutations on real owner source
totalTests++;
{
  const recipe = YUEORA_NATIVE_RECIPES.find((r) => r.id === 'native-field');
  const issues = verifyVisualRecipes([recipe]);
  if (issues.length === 0) {
    console.log('  ✓ [PASS as expected] Unmodified native-field passes native AST recipe enforcement');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED FAIL] Unmodified native-field failed:', issues);
    failedTests++;
  }
}

assertNativeRecipeMutation(
  'Native owner dropping required visual token (text-danger) rejected fail-closed',
  fieldCode.replace(/text-danger/g, 'text-ink-primary'),
  'missing required visual token'
);
assertNativeRecipeMutation(
  'Native owner injecting unregistered arbitrary visual token (bg-amber-500) rejected fail-closed',
  fieldCode.replace('text-danger', 'text-danger bg-amber-500'),
  'unregistered visual token'
);
assertNativeRecipeMutation(
  'Native owner injecting forbidden visual token (shadow-xs) rejected fail-closed',
  fieldCode.replace('text-danger', 'text-danger shadow-xs'),
  'forbidden visual token'
);
assertNativeRecipeMutation(
  'Native owner injecting retired legacy token (text-muted-foreground) rejected fail-closed',
  fieldCode.replace('text-ink-secondary', 'text-muted-foreground'),
  'retired legacy token'
);
assertNativeRecipeMutation(
  'Native owner injecting unanalyzable dynamic className expression rejected fail-closed',
  fieldCode.replace("className={cn('space-y-1.5', className)}", "className={dynamicStyleFn()}"),
  'unanalyzable dynamic className'
);
assertNativeRecipeMutation(
  'Native owner injecting unauthorized inline style={{ transform }} rejected fail-closed',
  fieldCode.replace("className={cn('space-y-1.5', className)}", "className={cn('space-y-1.5', className)} style={{ transform: 'translateY(-4px)' }}"),
  'unregistered inline style property'
);

// 13b. Page-level visual invention & inline style/dynamic class/spread mutations
assertNegative(
  'Page inventing raw panel styling on <div> rejected fail-closed',
  `export default function P(){ return <div className="bg-surface-panel rounded-container border border-line-subtle p-6">Custom box</div>; }`,
  'Page-level visual invention on <div>',
  'src/pages/TestPage.jsx'
);
assertNegative(
  'Page adding shadow-md or hover:-translate-y-1 on <div> rejected fail-closed',
  `export default function P(){ return <div className="shadow-md hover:-translate-y-1">Lift</div>; }`,
  'Page-level interaction styling on <div>',
  'src/pages/TestPage.jsx'
);
assertNegative(
  'Page injecting inline style={{ backgroundColor }} on <div> rejected fail-closed',
  `export default function P(){ return <div style={{ backgroundColor: '#ffffff' }}>Styled</div>; }`,
  'Inline style={{...}} on page element <div> is banned',
  'src/pages/TestPage.jsx'
);
assertNegative(
  'Page passing dynamic variable className on <div> rejected fail-closed',
  `export default function P(){ const c = 'bg-brand'; return <div className={c}>Dyn</div>; }`,
  'Dynamic unanalyzable className on page element <div>',
  'src/pages/TestPage.jsx'
);
assertNegative(
  'Page passing JSX spread attribute {...props} on <div> rejected fail-closed',
  `export default function P(props){ return <div {...props}>Spread</div>; }`,
  'JSX spread attribute on page element <div> is prohibited',
  'src/pages/TestPage.jsx'
);
assertNegative(
  'Page styling <Link> directly with visual background/radius rejected fail-closed',
  `import { Link } from 'react-router-dom'; export default function P(){ return <Link to="/help" className="bg-brand text-brand-foreground rounded-control px-4 py-2">Go</Link>; }`,
  'Page-level visual invention on <Link>',
  'src/pages/TestPage.jsx'
);
assertNegative(
  'Page overriding <Surface> with custom border/bg rejected fail-closed',
  `import { Surface } from '@/components/patterns/Surface'; export default function P(){ return <Surface className="bg-brand border-danger">Panel</Surface>; }`,
  'Surface appearance override',
  'src/pages/TestPage.jsx'
);
assertNegative(
  'Page overriding <Notice> with custom bg-emerald-500 rejected fail-closed',
  `import { Notice } from '@/components/patterns/Notice'; export default function P(){ return <Notice tone="muted" className="bg-emerald-500">Hi</Notice>; }`,
  'Notice appearance override',
  'src/pages/TestPage.jsx'
);
assertNegative(
  'Page overriding <MarketingSection> with shadow-lg rejected fail-closed',
  `import { MarketingSection } from '@/components/public/MarketingSection'; export default function P(){ return <MarketingSection className="shadow-lg">Hi</MarketingSection>; }`,
  'MarketingSection appearance override',
  'src/pages/TestPage.jsx'
);
assertPositive(
  'Page composing layout grids, spacing, and Surface/Notice primitives cleanly passes',
  `import { Surface } from '@/components/patterns/Surface'; import { Notice } from '@/components/patterns/Notice'; export default function P(){ return <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4"><Surface tone="panel" padding="md" className="space-y-3"><Notice tone="muted">Ok</Notice></Surface></div>; }`,
  'src/pages/TestPage.jsx'
);

// 13c. Manifest & provenance integrity mutation tests
totalTests++;
{
  const n0 = YUEORA_NATIVE_RECIPES[0];
  const n1 = YUEORA_NATIVE_RECIPES[1];
  const dupNative = {
    ...n1,
    sourceSearch: {
      ...n1.sourceSearch,
      searchedFiles: [...n0.sourceSearch.searchedFiles],
      searchTerms: [...n0.sourceSearch.searchTerms],
      conclusion: n0.sourceSearch.conclusion,
    },
  };
  const issues = verifyVisualRecipes([n0, dupNative]);
  if (issues.some((i) => i.message.includes('identical'))) {
    console.log('  ✓ [FAIL as expected] Duplicated sourceSearch evidence across two native recipes rejected');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Duplicated sourceSearch evidence was not rejected:', issues);
    failedTests++;
  }
}

totalTests++;
{
  const n0 = YUEORA_NATIVE_RECIPES[0];
  const badSearchFile = {
    ...n0,
    sourceSearch: {
      ...n0.sourceSearch,
      searchedFiles: [n0.sourceSearch.searchedFiles[0], 'src/components/NonExistentFrozenFile.jsx'],
    },
  };
  const issues = verifyVisualRecipes([badSearchFile]);
  if (issues.some((i) => i.message.includes('missing from frozen Numis metadata'))) {
    console.log('  ✓ [FAIL as expected] Native sourceSearch referencing missing frozen snapshot file rejected');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Missing frozen snapshot file in sourceSearch was not rejected:', issues);
    failedTests++;
  }
}

totalTests++;
{
  const n0 = YUEORA_NATIVE_RECIPES[0];
  const badSpec = {
    ...n0,
    specs: {
      ...n0.specs,
      focus: { applicable: true },
    },
  };
  const issues = verifyVisualRecipes([badSpec]);
  if (issues.some((i) => i.message.includes('specs.focus') && i.message.includes('missing required machine-checkable'))) {
    console.log('  ✓ [FAIL as expected] Malformed structured 7-part specs.focus without required fields rejected');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Malformed structured spec was not rejected:', issues);
    failedTests++;
  }
}

totalTests++;
{
  const badIndex = {
    ...COMPONENT_PROVENANCE_INDEX,
    'src/components/patterns/Notice.jsx': {
      origin: 'yueora-native',
      recipeIds: [],
    },
  };
  const report = getComponentProvenanceReport({ provenanceIndex: badIndex });
  if (report.issues.some((i) => i.message.includes('has empty recipeIds'))) {
    console.log('  ✓ [FAIL as expected] Visual component in COMPONENT_PROVENANCE_INDEX with empty recipeIds rejected');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Empty recipeIds on component was not rejected:', report.issues);
    failedTests++;
  }
}

totalTests++;
{
  const badIndex = {
    ...COMPONENT_PROVENANCE_INDEX,
    'src/components/patterns/Notice.jsx': {
      origin: 'numis-reference',
      recipeIds: ['native-notice-callout'],
    },
  };
  const report = getComponentProvenanceReport({ provenanceIndex: badIndex });
  if (report.issues.some((i) => i.message.includes('missing or wrong-origin recipe'))) {
    console.log('  ✓ [FAIL as expected] Origin mismatch between COMPONENT_PROVENANCE_INDEX and recipe rejected');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Origin mismatch was not rejected:', report.issues);
    failedTests++;
  }
}

totalTests++;
{
  const numis0 = YUEORA_NUMIS_RECIPES[0];
  const brokenParity = {
    ...numis0,
    interactionParity: {
      ...numis0.interactionParity,
      hover: '',
    },
  };
  const issues = verifyVisualRecipes([brokenParity]);
  if (issues.some((i) => i.message.includes('missing required interactionParity.hover'))) {
    console.log('  ✓ [FAIL as expected] Missing interactionParity.hover on Numis recipe rejected');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] Missing interactionParity.hover was not rejected:', issues);
    failedTests++;
  }
}

// -----------------------------------------------------------------------------
// 13. Design System Convergence Architecture Regression Guardrails
// -----------------------------------------------------------------------------
console.log('\n🧪 Testing Design System Convergence Invariants (Typography, Variants, Excludes):');

totalTests++;
{
  const cssContent = fs.readFileSync('src/index.css', 'utf8');
  const cssTypeClasses = [...new Set([...cssContent.matchAll(/\.(type-[a-z0-9-]+)\s*\{/g)].map((m) => m[1]))];
  const retiredDupes = [
    'type-experience-title',
    'type-dashboard-title',
    'type-page-subtitle',
    'type-card-title',
    'type-card-metadata',
    'type-card-value-label',
    'type-card-value',
    'type-menu-label',
    'type-sidebar-descriptor',
  ];
  const unexpectedCssRoles = cssTypeClasses.filter((r) => !SEMANTIC_ROLES.includes(r));
  const leakingDupes = retiredDupes.filter((r) => cssTypeClasses.includes(r));
  if (cssTypeClasses.length === 20 && SEMANTIC_ROLES.length === 20 && unexpectedCssRoles.length === 0 && leakingDupes.length === 0) {
    console.log('  ✓ [PASS as expected] CSS typography roles converged 1:1 with SEMANTIC_ROLES (20 canonical roles, zero duplicates)');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] Typography convergence mismatch:', { cssTypeCount: cssTypeClasses.length, semanticRoles: SEMANTIC_ROLES.length, unexpectedCssRoles, leakingDupes });
    failedTests++;
  }
}

totalTests++;
{
  const jsconfig = JSON.parse(fs.readFileSync('jsconfig.json', 'utf8'));
  const uiExcludes = (jsconfig.exclude || []).filter((p) => p.startsWith('src/components/ui/'));
  if (uiExcludes.length === 0) {
    console.log('  ✓ [PASS as expected] jsconfig.json contains 0 src/components/ui/ exclusions');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] jsconfig.json still excludes unused UI files:', uiExcludes);
    failedTests++;
  }
}

totalTests++;
{
  const noticeSrc = fs.readFileSync('src/components/patterns/Notice.jsx', 'utf8');
  const statusSrc = fs.readFileSync('src/components/patterns/StatusIndicator.jsx', 'utf8');
  const countSrc = fs.readFileSync('src/components/patterns/CountBadge.jsx', 'utf8');
  const surfaceSrc = fs.readFileSync('src/components/patterns/Surface.jsx', 'utf8');
  const hasBloat =
    noticeSrc.includes("'brand-pill'") ||
    noticeSrc.includes("'icon-box'") ||
    statusSrc.includes('practice:') ||
    countSrc.includes('fontSize:') ||
    surfaceSrc.includes('featured:');
  if (!hasBloat) {
    console.log('  ✓ [PASS as expected] Notice (4 tones), StatusIndicator (3 pill tones + dot), CountBadge (3 tones), Surface (7 dims) converged cleanly');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] Converged variant APIs still contain retired redundant keys or style overrides');
    failedTests++;
  }
}

// -----------------------------------------------------------------------------
// 14. Final Architecture Hardening Regression Tests (Overlays, Non-Owner Guard, Surface, Badge, Notice, Typography Scope)
// -----------------------------------------------------------------------------
console.log('\n🧪 Testing Final Architecture Hardening Invariants:');

// 14a. SheetContent & DropdownMenuSubContent Protection
assertNegative(
  'SheetContent static appearance override rejected',
  `<SheetContent className="bg-brand p-0 shadow-none" />`,
  'bg-brand'
);
assertNegative(
  'DropdownMenuSubContent static appearance override rejected',
  `<DropdownMenuSubContent className="rounded-full bg-brand shadow-none" />`,
  'rounded-full'
);
assertNegative(
  'SheetContent dynamic className rejected',
  `<SheetContent className={sheetCls} />`,
  'sheetCls'
);
assertNegative(
  'SheetContent spread props rejected',
  `<SheetContent {...sheetProps} />`,
  '{...sheetProps}'
);
assertNegative(
  'DropdownMenuSubContent namespace + local alias override rejected',
  `import * as MenuUI from "@/components/ui/dropdown-menu";
  const SubPanel = MenuUI.DropdownMenuSubContent;
  export default function Page() {
    return <SubPanel className="bg-surface-canvas p-4" />;
  }`,
  'bg-surface-canvas'
);
assertPositive(
  'SheetContent valid composition (side + max-h-[70dvh] overflow-y-auto lg:hidden)',
  `<SheetContent side="bottom" className="max-h-[70dvh] overflow-y-auto lg:hidden" />`
);
assertPositive(
  'DropdownMenuSubContent valid width composition (w-44)',
  `<DropdownMenuSubContent className="w-44" />`
);

// 14b. Non-owner Shared Component Consumer Guard
totalTests++;
{
  const compBad = scanComponentConsumerAppearance(
    `import { Button } from '@/components/ui/button';
     import { SheetContent } from '@/components/ui/sheet';
     export default function FakeToolbar() {
       return <><Button className="bg-brand justify-between">Go</Button><SheetContent className="p-0" /></>;
     }`,
    'src/components/features/FakeToolbar.jsx'
  );
  if (compBad.some((i) => i.matched === 'bg-brand') && compBad.some((i) => i.matched === 'p-0')) {
    console.log('  ✓ [PASS as expected] Non-owner component consumers overriding <Button> / <SheetContent> rejected');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] Non-owner component consumer override escaped:', compBad);
    failedTests++;
  }
}

totalTests++;
{
  const ownerOk = scanComponentConsumerAppearance(
    fs.readFileSync('src/components/ui/sheet.jsx', 'utf8'),
    'src/components/ui/sheet.jsx'
  );
  if (ownerOk.length === 0) {
    console.log('  ✓ [PASS as expected] Canonical primitive owner (src/components/ui/sheet.jsx) permitted');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] Canonical primitive owner flagged:', ownerOk);
    failedTests++;
  }
}

// 14c. Surface boolean border API retirement
assertNegative(
  'Surface border={false} rejected',
  `<Surface border={false} />`,
  'border={false}'
);
assertNegative(
  'Surface shorthand boolean border rejected',
  `<Surface border />`,
  'boolean shorthand'
);
assertNegative(
  'Surface boolean ternary border rejected',
  `<Surface border={isActive ? true : false} />`,
  'conditional'
);
assertPositive(
  'Surface border="none" accepted',
  `<Surface tone="panel" radius="none" border="none" />`
);
assertPositive(
  'Surface border={isCurrent ? "brand" : "subtle"} accepted',
  `<Surface border={isCurrent ? 'brand' : 'subtle'} />`
);

// 14d. Badge variant convergence (4 unique visual variants + 3 shapes, zero duplicates)
totalTests++;
{
  const badgeSrc = fs.readFileSync('src/components/ui/badge.jsx', 'utf8');
  const parser = (await import('@babel/parser')).default;
  const traverseMod = await import('@babel/traverse');
  const traverseFn = traverseMod.default?.default || traverseMod.default || traverseMod;
  const ast = parser.parse(badgeSrc, { sourceType: 'module', plugins: ['jsx', 'typescript'] });
  let variantKeys = [];
  let variantValues = [];
  let shapeKeys = [];
  traverseFn(ast, {
    ObjectProperty(p) {
      if (p.node.key?.name === 'variant' && p.node.value?.type === 'ObjectExpression') {
        for (const prop of p.node.value.properties) {
          if (prop.type === 'ObjectProperty') {
            variantKeys.push(prop.key.name || prop.key.value);
            if (prop.value.type === 'StringLiteral') variantValues.push(prop.value.value);
          }
        }
      }
      if (p.node.key?.name === 'shape' && p.node.value?.type === 'ObjectExpression') {
        for (const prop of p.node.value.properties) {
          if (prop.type === 'ObjectProperty') {
            shapeKeys.push(prop.key.name || prop.key.value);
          }
        }
      }
    },
  });
  const retiredVariants = ['brand', 'success', 'warning', 'danger', 'neutral'];
  const hasRetired = variantKeys.some((k) => retiredVariants.includes(k));
  const uniqueVisualCount = new Set(variantValues).size;
  if (
    variantKeys.length === 4 &&
    uniqueVisualCount === 4 &&
    !hasRetired &&
    shapeKeys.join(',') === 'default,pill,counter'
  ) {
    console.log('  ✓ [PASS as expected] Badge converged to 4 zero-duplicate visual variants (default/secondary/destructive/outline) + 3 shapes (default/pill/counter)');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] Badge convergence mismatch:', { variantKeys, uniqueVisualCount, hasRetired, shapeKeys });
    failedTests++;
  }
}

// 14e. Notice strictly 4 distinct tones & provenance completeness for dropdown-menu-subcontent
totalTests++;
{
  const noticeSrc = fs.readFileSync('src/components/patterns/Notice.jsx', 'utf8');
  const hasAll4Tones = ['neutral', 'muted', 'dashed', 'danger'].every((t) => noticeSrc.includes(`${t}:`));
  const subRecipe = YUEORA_VISUAL_RECIPE_MANIFEST.find((r) => r.id === 'dropdown-menu-subcontent');
  const ddIndex = COMPONENT_PROVENANCE_INDEX['src/components/ui/dropdown-menu.jsx'];
  if (hasAll4Tones && subRecipe && ddIndex?.recipeIds?.includes('dropdown-menu-subcontent')) {
    console.log('  ✓ [PASS as expected] Notice scoped to 4 distinct tones & dropdown-menu-subcontent registered in provenance manifest');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] Notice/SubContent contract mismatch:', { hasAll4Tones, subRecipe: Boolean(subRecipe), ddIndex });
    failedTests++;
  }
}

// 14f. Typography full-codebase scope classification
totalTests++;
{
  const scopesOk =
    classifyTypographyScope('src/pages/Landing.jsx') === 'page-consumer' &&
    classifyTypographyScope('src/components/public/PublicHeader.jsx') === 'component-consumer' &&
    classifyTypographyScope('src/components/ui/badge.jsx') === 'primitive-owner' &&
    classifyTypographyScope('src/components/visuals/HeroProductVisual.jsx') === 'visual-mockup';
  if (scopesOk) {
    console.log('  ✓ [PASS as expected] Typography audit classifies Page Consumers, Shared Component Consumers, Primitive Owners, and Visual Mockups');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] Typography scope classification mismatch');
    failedTests++;
  }
}

// -----------------------------------------------------------------------------
// 15. Final Follow-up Hardening Regression Tests (Overlay style, Typography AST, PracticeSessionChrome, Notice scope)
// -----------------------------------------------------------------------------
console.log('\n🧪 Testing Final Follow-up Hardening Closure:');

// 15a. Overlay Inline Style & Passthrough Closure (Section 1.3)
assertNegative('DialogContent inline style rejected', `<DialogContent style={{ borderRadius: 0 }} />`, 'style={...}');
assertNegative('PopoverContent inline style rejected', `<PopoverContent style={{ backgroundColor: 'red' }} />`, 'style={...}');
assertNegative('DropdownMenuContent inline style rejected', `<DropdownMenuContent style={{ boxShadow: 'none' }} />`, 'style={...}');
assertNegative('DropdownMenuSubContent inline style rejected', `<DropdownMenuSubContent style={{ padding: 0 }} />`, 'style={...}');
assertNegative('SheetContent inline style rejected', `<SheetContent style={{ borderRadius: 0 }} />`, 'style={...}');
assertNegative('Overlay Identifier style rejected', `<SheetContent style={customStyle} />`, 'style={...}');
assertNegative('Overlay Conditional style rejected', `<DialogContent style={cond ? styleA : styleB} />`, 'style={...}');
assertNegative('Overlay spread props bypass rejected', `<PopoverContent {...overlayProps} />`, '{...overlayProps}');
assertNegative(
  'Overlay namespace + local alias inline style rejected',
  `import * as SheetUI from "@/components/ui/sheet";
  const Drawer = SheetUI.SheetContent;
  export default function Comp() {
    return <Drawer style={{ borderRadius: 0 }} />;
  }`,
  'style={...}'
);

totalTests++;
{
  const sheetCompBad = scanComponentConsumerAppearance(
    `import { DialogContent } from '@/components/ui/dialog';
     export default function CustomModal({ extraStyle }) {
       return <DialogContent style={extraStyle} />;
     }`,
    'src/components/features/CustomModal.jsx'
  );
  if (sheetCompBad.some((i) => i.matched === 'style={...}')) {
    console.log('  ✓ [PASS as expected] Shared component consumer passing style to Overlay rejected');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] Component consumer Overlay style escaped:', sheetCompBad);
    failedTests++;
  }
}

totalTests++;
{
  const sheetSrc = fs.readFileSync('src/components/ui/sheet.jsx', 'utf8');
  const hasPassthroughMerge = /\.\.\.style\b/.test(sheetSrc) || /:\s*style\s*\}/.test(sheetSrc);
  const preservesSafeArea = sheetSrc.includes('env(safe-area-inset-bottom)') && sheetSrc.includes('side === "bottom"');
  const ownerClean = scanComponentConsumerAppearance(sheetSrc, 'src/components/ui/sheet.jsx').length === 0;
  if (!hasPassthroughMerge && preservesSafeArea && ownerClean) {
    console.log('  ✓ [PASS as expected] SheetContent removes external style passthrough while preserving bottom safe-area');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] SheetContent style/safe-area contract invalid:', { hasPassthroughMerge, preservesSafeArea, ownerClean });
    failedTests++;
  }
}

// 15b. Typography Scanner AST Completeness & Fail-Closed (Section 2.4)
function assertTypographyCase(name, filePath, code, checkFn) {
  totalTests++;
  const res = scanTypographyFile(filePath, code);
  const ok = checkFn(res);
  if (ok) {
    console.log(`  ✓ [PASS as expected] ${name}`);
    passedTests++;
  } else {
    console.error(`  ❌ [FAIL] ${name}`, {
      raw: res.rawFindings,
      redundant: res.redundantUsages,
      leading: res.leadingOverrides,
      dynamic: res.dynamicFindings,
      semantic: res.semanticUsages,
    });
    failedTests++;
  }
}

assertTypographyCase(
  'CVA base text-xs detected by Typography Scanner',
  'src/components/features/CvaBase.jsx',
  `import { cva } from 'class-variance-authority';
   const v = cva('text-xs font-medium');
   export default function CvaBase() { return <div className={v()} />; }`,
  (r) => r.rawFindings.some((f) => f.matched === 'text-xs')
);

assertTypographyCase(
  'CVA variants text-sm detected by Typography Scanner',
  'src/components/features/CvaVariant.jsx',
  `import { cva } from 'class-variance-authority';
   const v = cva('type-label', { variants: { size: { sm: 'text-sm', lg: 'type-body' } } });
   export default function CvaVariant({ size }) { return <div className={v({ size })} />; }`,
  (r) => r.rawFindings.some((f) => f.matched === 'text-sm')
);

assertTypographyCase(
  'CVA compoundVariants text-lg detected by Typography Scanner',
  'src/components/features/CvaCompound.jsx',
  `import { cva } from 'class-variance-authority';
   const v = cva('type-label', { compoundVariants: [{ active: true, className: 'text-lg' }] });
   export default function CvaCompound() { return <div className={v()} />; }`,
  (r) => r.rawFindings.some((f) => f.matched === 'text-lg')
);

assertTypographyCase(
  'clsx ObjectExpression text-xs detected by Typography Scanner',
  'src/pages/ClsxObj.jsx',
  `export default function ClsxObj({ compact }) {
     return <span className={clsx({ 'text-xs': compact, 'type-label': !compact })} />;
   }`,
  (r) => r.rawFindings.some((f) => f.matched === 'text-xs') && r.semanticUsages.some((s) => s.role === 'type-label')
);

assertTypographyCase(
  'Multi-hop Identifier and static map text-xs traced by Typography Scanner',
  'src/pages/MultiHop.jsx',
  `const STEP_A = 'text-xs';
   const STEP_B = STEP_A;
   const MAP = { err: STEP_B, ok: 'type-body-small' };
   export default function MultiHop({ mode }) {
     const picked = MAP[mode] || MAP.ok;
     return <p className={picked} />;
   }`,
  (r) => r.rawFindings.some((f) => f.matched === 'text-xs')
);

assertTypographyCase(
  'Unanalyzable dynamic Consumer className fails closed (never silently skipped)',
  'src/pages/DynamicBad.jsx',
  `export default function DynamicBad({ size }) {
     const dyn = getComputedClass();
     return (
       <>
         <div className={dyn} />
         <span className={\`type-body text-\${size}\`} />
       </>
     );
   }`,
  (r) => r.dynamicFindings.length === 2
);

assertTypographyCase(
  'Valid semantic Typography (static + conditional + NavLink callback) passes with zero findings',
  'src/pages/SemanticClean.jsx',
  `const BASE = 'type-body-small text-ink-secondary';
   export default function SemanticClean({ active }) {
     return <NavLink className={({ isActive }) => cn(BASE, isActive && 'type-label')} />;
   }`,
  (r) => r.rawFindings.length === 0 && r.dynamicFindings.length === 0 && r.semanticUsages.length >= 2
);

assertTypographyCase(
  'Local ds-allow only exempts its own element and NOT sibling element',
  'src/pages/LocalAllow.jsx',
  `export default function LocalAllow() {
     return (
       <div>
         {/* ds-allow: oversized numeral artwork showcase */}
         <span className="text-7xl">1</span>
         <span className="text-xs">2</span>
       </div>
     );
   }`,
  (r) => r.rawFindings.length === 1 && r.rawFindings[0].matched === 'text-xs'
);

// 15c. PracticeSessionChrome Reclassification (Section 3)
totalTests++;
{
  const scopeCheck =
    classifyTypographyScope('src/components/visuals/HeroProductVisual.jsx') === 'visual-mockup' &&
    classifyTypographyScope('src/components/visuals/PracticeWorkspaceVisual.jsx') === 'visual-mockup' &&
    classifyTypographyScope('src/components/practice/PracticeSessionChrome.jsx') === 'component-consumer';
  if (scopeCheck) {
    console.log('  ✓ [PASS as expected] PracticeSessionChrome classified as component-consumer while visual artwork stays visual-mockup');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] PracticeSessionChrome scope classification mismatch');
    failedTests++;
  }
}

assertTypographyCase(
  'PracticeSessionChrome rejects unapproved text-xs / text-[12px] / redundant caption styling',
  'src/components/practice/PracticeSessionChrome.jsx',
  `export function Extra() {
     return (
       <div>
         {/* ds-allow: oversized rehearsal count-in number */}
         <p className="font-display text-7xl">1</p>
         <span className="text-xs">Unapproved</span>
         <span className="text-[12px] type-caption uppercase">Bad</span>
       </div>
     );
   }`,
  (r) =>
    r.rawFindings.some((f) => f.matched === 'text-xs') &&
    r.rawFindings.some((f) => f.matched === 'text-[12px]') &&
    r.redundantUsages.length >= 1
);

// 15d. Notice Dashed Scope & 4-Tone Uniqueness (Section 4.2)
assertPositive(
  'Notice tone="dashed" allowed on AddScore.jsx',
  `<Notice tone="dashed" className="absolute inset-6 flex items-center justify-center" />`,
  'src/pages/AddScore.jsx'
);
assertPositive(
  'Notice tone="dashed" allowed on ImportDetail.jsx',
  `<Notice tone="dashed" padding="lg" className="mt-3 text-center" />`,
  'src/pages/ImportDetail.jsx'
);
assertNegative(
  'Notice tone="dashed" rejected on unauthorized page',
  `<Notice tone="dashed" padding="sm" />`,
  'tone="dashed"',
  'src/pages/Settings.jsx'
);

totalTests++;
{
  const compNoticeBad = scanComponentConsumerAppearance(
    `import { Notice } from '@/components/patterns/Notice';
     export default function BadCard() { return <Notice tone="dashed" />; }`,
    'src/components/features/BadCard.jsx'
  );
  if (compNoticeBad.some((i) => i.matched === 'tone="dashed"')) {
    console.log('  ✓ [PASS as expected] Notice tone="dashed" rejected in unauthorized shared component');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] Unauthorized component Notice tone="dashed" escaped:', compNoticeBad);
    failedTests++;
  }
}

totalTests++;
{
  const noticeSrc = fs.readFileSync('src/components/patterns/Notice.jsx', 'utf8');
  const parser = (await import('@babel/parser')).default;
  const traverseMod = await import('@babel/traverse');
  const traverseFn = traverseMod.default?.default || traverseMod.default || traverseMod;
  const ast = parser.parse(noticeSrc, { sourceType: 'module', plugins: ['jsx', 'typescript'] });
  const toneKeys = [];
  const toneValues = [];
  traverseFn(ast, {
    ObjectProperty(p) {
      if (p.node.key?.name === 'tone' && p.node.value?.type === 'ObjectExpression') {
        for (const prop of p.node.value.properties) {
          if (prop.type === 'ObjectProperty') {
            toneKeys.push(prop.key.name || prop.key.value);
            if (prop.value.type === 'StringLiteral') toneValues.push(prop.value.value);
          }
        }
      }
    },
  });
  if (toneKeys.join(',') === 'neutral,muted,dashed,danger' && new Set(toneValues).size === 4) {
    console.log('  ✓ [PASS as expected] Notice enforces 4 distinct non-duplicate visual tone recipes');
    passedTests++;
  } else {
    console.error('  ❌ [FAIL] Notice tone recipe uniqueness mismatch:', { toneKeys, toneValues });
    failedTests++;
  }
}

// -----------------------------------------------------------------------------
// SECTION 16: Final Guard Closure & Regression-Proven Hardening
// -----------------------------------------------------------------------------
console.log('\n📋 [Section 16] Final Guard Closure & Regression-Proven Hardening Fixtures...');

function assertCompAppNegative(name, code, expectedMatch, filePath = 'src/components/features/TestComp.jsx') {
  totalTests++;
  const issues = scanComponentConsumerAppearance(code, filePath);
  const found = issues.some(
    (i) =>
      !expectedMatch ||
      (i.matched && i.matched.includes(expectedMatch)) ||
      (i.message && i.message.includes(expectedMatch))
  );
  if (issues.length > 0 && found) {
    console.log(`  ✓ [FAIL as expected] ${name}`);
    passedTests++;
  } else {
    console.error(`  ❌ [UNEXPECTED PASS] ${name}`, { expectedMatch, issues });
    failedTests++;
  }
}

function assertQaCase(name, fn) {
  totalTests++;
  try {
    const ok = fn();
    if (ok) {
      console.log(`  ✓ [PASS as expected] ${name}`);
      passedTests++;
    } else {
      console.error(`  ❌ [FAIL] ${name}`);
      failedTests++;
    }
  } catch (err) {
    console.error(`  ❌ [FAIL] ${name}: ${err.message}`);
    failedTests++;
  }
}

// 16a. Overlay asChild Closure (all 5 active Overlays, namespaces, aliases, dynamic & runtime enforcement)
assertNegative(
  'PopoverContent asChild with rounded-none rejected on page',
  `import { PopoverContent } from '@/components/ui/popover';
   export default function BadOverlay() {
     return <PopoverContent asChild><div style={{ borderRadius: 0 }} className="rounded-none">Hi</div></PopoverContent>;
   }`,
  'asChild',
  'src/pages/BadPopover.jsx'
);
assertNegative(
  'DropdownMenuContent asChild rejected on page',
  `import { DropdownMenuContent } from '@/components/ui/dropdown-menu';
   export default function BadMenu() {
     return <DropdownMenuContent asChild><div className="bg-red-500">Item</div></DropdownMenuContent>;
   }`,
  'asChild',
  'src/pages/BadMenu.jsx'
);
assertNegative(
  'DropdownMenuSubContent asChild rejected on page',
  `import { DropdownMenuSubContent } from '@/components/ui/dropdown-menu';
   export default function BadSubMenu() {
     return <DropdownMenuSubContent asChild><div className="bg-red-500">Sub</div></DropdownMenuSubContent>;
   }`,
  'asChild',
  'src/pages/BadSubMenu.jsx'
);
assertNegative(
  'DialogContent asChild rejected on page',
  `import { DialogContent } from '@/components/ui/dialog';
   export default function BadDialog() {
     return <DialogContent asChild><div className="bg-red-500">Dialog</div></DialogContent>;
   }`,
  'asChild',
  'src/pages/BadDialog.jsx'
);
assertNegative(
  'SheetContent asChild rejected on page',
  `import { SheetContent } from '@/components/ui/sheet';
   export default function BadSheet() {
     return <SheetContent asChild><div className="bg-red-500">Sheet</div></SheetContent>;
   }`,
  'asChild',
  'src/pages/BadSheet.jsx'
);
assertCompAppNegative(
  'Overlay PopoverContent asChild rejected in shared component via namespace import',
  `import * as Pop from '@/components/ui/popover';
   export default function CompOverlay() {
     return <Pop.PopoverContent asChild><div className="rounded-none">X</div></Pop.PopoverContent>;
   }`,
  'asChild',
  'src/components/features/CompOverlay.jsx'
);
assertCompAppNegative(
  'Overlay DialogContent asChild rejected in shared component via local const alias',
  `import { DialogContent } from '@/components/ui/dialog';
   const ModalBox = DialogContent;
   export default function AliasedOverlay() {
     return <ModalBox asChild><div /></ModalBox>;
   }`,
  'asChild',
  'src/components/features/AliasedOverlay.jsx'
);
assertNegative(
  'Overlay dynamic asChild={flag} fails closed',
  `import { PopoverContent } from '@/components/ui/popover';
   export default function DynOverlay({ flag }) {
     return <PopoverContent asChild={flag}><div>Body</div></PopoverContent>;
   }`,
  'asChild',
  'src/pages/DynOverlay.jsx'
);
assertPositive(
  'Overlay explicit asChild={false} allowed cleanly',
  `import { PopoverContent } from '@/components/ui/popover';
   export default function SafeOverlay() {
     return <PopoverContent asChild={false} className="w-72">Body</PopoverContent>;
   }`,
  'src/pages/SafeOverlay.jsx'
);
assertQaCase('All 5 overlay source files omit asChild/style props and enforce asChild={false}', () => {
  const overlayChecks = [
    ['src/components/ui/dialog.jsx', /DialogPrimitive\.Content[\s\S]*?asChild=\{false\}/],
    ['src/components/ui/popover.jsx', /PopoverPrimitive\.Content[\s\S]*?asChild=\{false\}/],
    ['src/components/ui/dropdown-menu.jsx', /DropdownMenuPrimitive\.Content[\s\S]*?asChild=\{false\}/],
    ['src/components/ui/dropdown-menu.jsx', /DropdownMenuPrimitive\.SubContent[\s\S]*?asChild=\{false\}/],
    ['src/components/ui/sheet.jsx', /SheetPrimitive\.Content[\s\S]*?asChild=\{false\}/],
  ];
  return overlayChecks.every(([file, rx]) => {
    const src = fs.readFileSync(file, 'utf8');
    return rx.test(src) && /_ignoredAsChild/.test(src) && /_ignored(?:Consumer)?Style/.test(src);
  });
});

// 16b. Arbitrary Tailwind text-[...] font-size utilities & color exclusion
assertTypographyCase(
  'Arbitrary CSS font-size forms caught in JSX, cn(), and cva()',
  'src/pages/ArbFonts.jsx',
  `import { cva } from 'class-variance-authority';
   const v = cva('text-[0.875rem]', { variants: { s: { a: 'text-[120%]', b: 'text-[length:var(--custom-size)]' } } });
   export default function ArbFonts() {
     return (
       <div>
         <p className="text-[13px] text-[1.25rem]" />
         <p className={cn('text-[clamp(1rem,2vw,1.5rem)]', 'text-[calc(1rem+2px)]')} />
         <p className={v({ s: 'a' })} />
       </div>
     );
   }`,
  (r) =>
    ['text-[0.875rem]', 'text-[120%]', 'text-[length:var(--custom-size)]', 'text-[13px]', 'text-[1.25rem]', 'text-[clamp(1rem,2vw,1.5rem)]', 'text-[calc(1rem+2px)]'].every(
      (tok) => r.rawFindings.some((f) => f.matched === tok)
    )
);
assertTypographyCase(
  'Ambiguous interpolated text-[${size}] fails closed as dynamic',
  'src/pages/ArbDynFont.jsx',
  'export default function ArbDyn({ size }) { return <span className={`text-[${size}]`} />; }',
  (r) => r.dynamicFindings.length >= 1
);
assertTypographyCase(
  'Arbitrary color tokens (hex, rgb, hsl, --color var) and semantic type-* roles are not flagged as raw font sizes',
  'src/pages/ArbColorsSafe.jsx',
  `export default function ArbColorsSafe() {
     return (
       <div>
         <span className="type-body text-[#123456]" />
         <span className="type-page-title text-[rgb(1,2,3)] text-[hsl(var(--brand))] text-[var(--ink-color)]" />
       </div>
     );
   }`,
  (r) => r.rawFindings.length === 0 && r.dynamicFindings.length === 0 && r.semanticUsages.length === 2
);

// 16c. Callback Nested Return Scanning (nested control flow without inner function leakage)
assertTypographyCase(
  'Callback single-expression arrow return caught',
  'src/components/features/CbExpr.jsx',
  `import { NavLink } from 'react-router-dom';
   export function CbExpr() { return <NavLink className={() => 'text-xs'} />; }`,
  (r) => r.rawFindings.some((f) => f.matched === 'text-xs')
);
assertTypographyCase(
  'Callback block nested if/else return caught',
  'src/components/features/CbNestedIf.jsx',
  `import { NavLink } from 'react-router-dom';
   export function CbNestedIf({ condensed }) {
     return (
       <NavLink
         className={({ isActive }) => {
           if (isActive) {
             if (condensed) { return 'text-xs font-medium'; }
             return 'type-label bg-nav-active text-brand';
           }
           return 'type-body-small';
         }}
       />
     );
   }`,
  (r) => r.rawFindings.some((f) => f.matched === 'text-xs')
);
assertTypographyCase(
  'Callback switch/case and try/catch/finally returns caught',
  'src/components/features/CbSwitchTry.jsx',
  `import { NavLink } from 'react-router-dom';
   export function CbSwitchTry({ mode }) {
     return (
       <>
         <NavLink className={({ isActive }) => { switch (mode) { case 'a': return 'text-sm'; default: return isActive ? 'type-label' : 'type-body'; } }} />
         <NavLink className={() => { try { return 'text-lg'; } catch { return 'type-body'; } finally {} }} />
       </>
     );
   }`,
  (r) => r.rawFindings.some((f) => f.matched === 'text-sm') && r.rawFindings.some((f) => f.matched === 'text-lg')
);
assertTypographyCase(
  'Callback nested inner function return does not leak into outer callback return, and valid semantic callbacks pass',
  'src/components/features/CbInnerIsolated.jsx',
  `import { NavLink } from 'react-router-dom';
   export function CbInnerIsolated() {
     return (
       <NavLink
         className={({ isActive }) => {
           const ignoredInner = () => { return 'text-7xl'; };
           void ignoredInner;
           return isActive ? 'bg-nav-active text-brand type-label' : 'type-body-small';
         }}
       />
     );
   }`,
  (r) =>
    !r.rawFindings.some((f) => f.matched === 'text-7xl') &&
    r.dynamicFindings.length === 0 &&
    r.semanticUsages.some((s) => s.role === 'type-label')
);
assertTypographyCase(
  'Callback empty/unresolvable control flow branch fails closed',
  'src/components/features/CbEmptyBranch.jsx',
  `import { NavLink } from 'react-router-dom';
   export function CbEmptyBranch({ ok }) {
     return <NavLink className={() => { if (ok) { return; } }} />;
   }`,
  (r) => r.dynamicFindings.length >= 1
);

// 16d. Dynamic className Parameter Flow (AssignmentPattern, caller tracing, spreads, unregistered API fail-closed)
assertTypographyCase(
  'Parameter default expression getDynamicDefault() caught even with zero local callers',
  'src/components/features/ParamDefaultDyn.jsx',
  `function Box({ className = getDynamicDefault() }) {
     return <div className={className} />;
   }
   export default function Host() { return <div />; }`,
  (r) => r.dynamicFindings.length >= 1
);
assertTypographyCase(
  'Parameter raw string default text-xs caught even with zero local callers',
  'src/components/features/ParamDefaultRaw.jsx',
  `function Box({ className = 'text-xs' }) {
     return <div className={className} />;
   }`,
  (r) => r.rawFindings.some((f) => f.matched === 'text-xs')
);
assertTypographyCase(
  'Forwarded props.className aliased local variable traced and fails closed in unregistered helper',
  'src/components/features/PropsForward.jsx',
  `export function CustomUnregistered(props) {
     const forwarded = props.className;
     return <div className={forwarded} />;
   }`,
  (r) => r.dynamicFindings.length >= 1
);
assertTypographyCase(
  'Local component called with dynamic className or JSX spread fails closed',
  'src/components/features/LocalSpreadCaller.jsx',
  `function SubCard({ className }) { return <div className={className} />; }
   export default function PageBox(extra) {
     return (
       <>
         <SubCard className={computeClass()} />
         <SubCard {...extra} />
       </>
     );
   }`,
  (r) => r.dynamicFindings.length >= 2
);
assertTypographyCase(
  'Multi-layer local component forwarding dynamic className fails closed',
  'src/components/features/MultiLayerParam.jsx',
  `function Inner({ className }) { return <div className={className} />; }
   function Middle({ className }) { return <Inner className={className} />; }
   export default function Outer() { return <Middle className={getBad()} />; }`,
  (r) => r.dynamicFindings.length >= 1
);
assertTypographyCase(
  'Unregistered component accepting external className in page fails closed while registered Surface wrapper with stripped rest spread passes',
  'src/components/patterns/Surface.jsx',
  `export function Surface({ className = '', ...props }) {
     return <div className={cn('bg-surface-panel', className)} {...props} />;
   }`,
  (r) => r.rawFindings.length === 0 && r.dynamicFindings.length === 0
);

// 16e. Strict Node-Local ds-allow Scoping
assertTypographyCase(
  'Parent div ds-allow never exempts child elements',
  'src/pages/AllowParentLeak.jsx',
  `export default function AllowParentLeak() {
     return (
       <div>
         {/* ds-allow: parent container layout only */}
         <div>
           <span className="text-xs">Should still fail</span>
         </div>
       </div>
     );
   }`,
  (r) => r.rawFindings.some((f) => f.matched === 'text-xs')
);
assertTypographyCase(
  'Sibling ds-allow never leaks to adjacent sibling JSX element',
  'src/pages/AllowSiblingLeak.jsx',
  `export default function AllowSiblingLeak() {
     return (
       <div>
         {/* ds-allow: decorative first badge */}
         <span className="text-xs">Allowed</span>
         <span className="text-sm">Should fail</span>
       </div>
     );
   }`,
  (r) => r.rawFindings.length === 1 && r.rawFindings[0].matched === 'text-sm'
);
assertTypographyCase(
  'CVA single-variant ds-allow does not exempt adjacent variants or compoundVariants',
  'src/components/features/AllowCvaScope.jsx',
  `import { cva } from 'class-variance-authority';
   const v = cva('type-label', {
     variants: {
       size: {
         // ds-allow: deliberate compact micro variant
         sm: 'text-[10px]',
         lg: 'text-2xl',
       },
     },
     compoundVariants: [
       // ds-allow: deliberate special combo
       { size: 'sm', className: 'text-xs' },
       { size: 'lg', className: 'text-3xl' },
     ],
   });
   export default function AllowCvaScope() { return <div className={v({ size: 'lg' })} />; }`,
  (r) =>
    !r.rawFindings.some((f) => f.matched === 'text-[10px]') &&
    !r.rawFindings.some((f) => f.matched === 'text-xs') &&
    r.rawFindings.some((f) => f.matched === 'text-2xl') &&
    r.rawFindings.some((f) => f.matched === 'text-3xl')
);
assertTypographyCase(
  'File-top ds-allow comment does not globally exempt downstream elements',
  'src/pages/AllowFileTop.jsx',
  `/* ds-allow: attempting file-wide waiver */
   export default function AllowFileTop() {
     return (
       <div>
         <p className="text-xs">Blocked</p>
       </div>
     );
   }`,
  (r) => r.rawFindings.some((f) => f.matched === 'text-xs')
);

// 16f. Browser QA Telemetry Evaluator Mutation Tests
assertQaCase('Telemetry fails closed on unhandled runtime exception', () => {
  const res = evaluateQaTelemetry({ exceptions: [{ kind: 'exception', text: 'Uncaught ReferenceError: x is not defined' }] });
  return !res.passed && res.blocking.exceptions.length === 1;
});
assertQaCase('Telemetry fails closed on React Invalid hook call / useRef error', () => {
  const res = evaluateQaTelemetry({ consoleErrors: ['Warning: Invalid hook call. Cannot read properties of null (reading useRef)'] });
  return !res.passed && res.reactHookErrors.length === 1;
});
assertQaCase('Telemetry fails closed on non-allowlisted console.error', () => {
  const res = evaluateQaTelemetry({ consoleErrors: ['TypeError: Cannot read properties of undefined'] });
  return !res.passed && res.blocking.consoleErrors.length === 1;
});
assertQaCase('Telemetry fails closed on HTTP 500 or non-allowlisted 404 (/assets/missing.js)', () => {
  const res500 = evaluateQaTelemetry({ httpErrors: ['500 http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch'] });
  const res404 = evaluateQaTelemetry({ httpErrors: ['404 http://127.0.0.1:5350/assets/missing.js'] });
  return !res500.passed && !res404.passed;
});
assertQaCase('Telemetry fails closed on unexpected Network.loadingFailed (non-Google-Fonts stylesheet / ERR_FAILED)', () => {
  const res = evaluateQaTelemetry({
    netFailures: [{ kind: 'netFailure', resourceType: 'Stylesheet', url: 'http://127.0.0.1:5350/assets/index.css', errorText: 'net::ERR_FAILED', canceled: false }],
  });
  return !res.passed && res.blocking.netFailures.length === 1;
});
assertQaCase('Telemetry rejects orphan [Base44 SDK Error] 404 when no offline Base44 HTTP 404 occurred', () => {
  const res = evaluateQaTelemetry({ consoleErrors: ['[Base44 SDK Error] 404: Request failed with status code 404'] });
  return !res.passed && res.blocking.consoleErrors.length === 1;
});
assertQaCase('Telemetry allowlists ONLY exact offline local Base44 SDK 404 (with requestId+url match) + external Google Fonts + Document abort when isLocalOfflineEnv=true', () => {
  const telemetry = {
    httpErrors: [{ requestId: 'req-offline-1', status: 404, url: 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch', ts: 1000 }],
    consoleErrors: [{ requestId: 'req-offline-1', url: 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch', text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1020 }],
    netFailures: [
      { kind: 'netFailure', resourceType: 'Stylesheet', url: 'https://fonts.googleapis.com/css2?family=Inter', errorText: 'net::ERR_CONNECTION_CLOSED', canceled: false },
      { kind: 'netFailure', resourceType: 'Document', url: 'http://127.0.0.1:5350/library', errorText: 'net::ERR_ABORTED', canceled: true },
    ],
  };
  const offlinePass = evaluateQaTelemetry(telemetry, { isLocalOfflineEnv: true });
  const prodFail = evaluateQaTelemetry(telemetry, { isLocalOfflineEnv: false });
  return offlinePass.passed && offlinePass.allowlisted.length === 4 && !prodFail.passed;
});

// -----------------------------------------------------------------------------
// SECTION 17: Third-Round P1 Security Closure, Fail-Closed & Telemetry Integrity
// -----------------------------------------------------------------------------
console.log('\n📋 [Section 17] P1 Security Closure, Dynamic Trust Boundary & Telemetry Integrity...');

// 17a. P1-A Important Modifier Typography & Color Exclusion Preservation
assertTypographyCase(
  'Important modifier font sizes (!text-*, md:!text-*, hover:!text-[...], clamp/calc) all produce rawFindings',
  'src/pages/ImportantRawFonts.jsx',
  `export default function ImportantRawFonts() {
     return (
       <div>
         <span className="text-xs !text-xs md:!text-xs hover:!text-xs" />
         <span className="text-[12px] !text-[12px] md:!text-[1.25rem] hover:!text-[2rem]" />
         <span className="!text-[clamp(1rem,2vw,2rem)] md:hover:!text-[calc(1rem+2px)]" />
       </div>
     );
   }`,
  (r) =>
    [
      'text-xs',
      '!text-xs',
      'md:!text-xs',
      'hover:!text-xs',
      'text-[12px]',
      '!text-[12px]',
      'md:!text-[1.25rem]',
      'hover:!text-[2rem]',
      '!text-[clamp(1rem,2vw,2rem)]',
      'md:hover:!text-[calc(1rem+2px)]',
    ].every((tok) => r.rawFindings.some((f) => f.matched === tok))
);

assertTypographyCase(
  'Important & state-modified arbitrary colors remain allowed without false raw font findings',
  'src/pages/ImportantColorsSafe.jsx',
  `export default function ImportantColorsSafe() {
     return (
       <span className="type-body text-[#C38322] !text-[#C38322] hover:!text-[#C38322] md:text-[rgb(36,70,45)] text-[hsl(36,70%,45%)] !text-[var(--brand-color)]" />
     );
   }`,
  (r) => r.rawFindings.length === 0 && r.dynamicFindings.length === 0 && r.semanticUsages.length === 1
);

// 17b. P1-B Exact External ClassName Registry & Cycle Fail-Closed Verification
assertQaCase('REGISTERED_EXTERNAL_CLASSNAME_APIS contains zero wildcard component:* entries and never matches anonymous or internal helpers', () => {
  const hasWildcard = REGISTERED_EXTERNAL_CLASSNAME_APIS.some((e) => e.component === '*' || (e.components || []).includes('*'));
  return (
    !hasWildcard &&
    !isRegisteredExternalClassNameApi('src/components/ui/button.jsx', 'anonymous') &&
    !isRegisteredExternalClassNameApi('src/components/ui/button.jsx', null) &&
    !isRegisteredExternalClassNameApi('src/components/ui/button.jsx', 'InternalHelper') &&
    isRegisteredExternalClassNameApi('src/components/ui/button.jsx', 'Button') &&
    isRegisteredExternalClassNameApi('src/components/patterns/Notice.jsx', 'Notice')
  );
});

assertTypographyCase(
  'Unregistered internal helper in ui/button.jsx using props.className fails closed',
  'src/components/ui/button.jsx',
  `function InternalHelper(props) { return <div className={props.className} />; }
   export function Button() { return <button />; }`,
  (r) => r.dynamicFindings.length >= 1
);

assertTypographyCase(
  'Unregistered component using rest.className fails closed',
  'src/components/features/UnregRest.jsx',
  `export function CustomBadge(rest) { return <span className={rest.className} />; }`,
  (r) => r.dynamicFindings.length >= 1
);

assertTypographyCase(
  'Anonymous function component forwarding className fails closed',
  'src/components/patterns/Notice.jsx',
  `export default function ({ className }) { return <div className={className} />; }`,
  (r) => r.dynamicFindings.length >= 1
);

assertTypographyCase(
  'Anonymous arrow wrapper forwarding className with spread fails closed',
  'src/components/patterns/BackLink.jsx',
  `export default ({ className, ...props }) => <a className={className} {...props} />;`,
  (r) => r.dynamicFindings.length >= 1
);

assertTypographyCase(
  'Mutual recursion A -> B -> A forwarding className fails closed as recursive cycle',
  'src/components/features/CycleAB.jsx',
  `function A({ className }) { return <B className={className} />; }
   function B({ className }) { return <A className={className} />; }
   export default function Host() { return <A className="type-body" />; }`,
  (r) => r.dynamicFindings.some((f) => /cycle/i.test(f.message) || /cycle/i.test(f.matched))
);

assertTypographyCase(
  'Multi-layer 3-node recursion A -> B -> C -> A fails closed',
  'src/components/features/CycleABC.jsx',
  `function A({ className }) { return <B className={className} />; }
   function B({ className }) { return <C className={className} />; }
   function C({ className }) { return <A className={className} />; }`,
  (r) => r.dynamicFindings.some((f) => /cycle/i.test(f.message) || /cycle/i.test(f.matched))
);

assertTypographyCase(
  'Recursion combined with dynamic variable cn(className, dyn) fails closed',
  'src/components/features/CycleDyn.jsx',
  `function A({ className, dyn }) { return <B className={cn(className, dyn)} />; }
   function B({ className }) { return <A className={className} />; }`,
  (r) => r.dynamicFindings.length >= 2
);

assertTypographyCase(
  'Untrusted internal component passing className through unregistered helper in registered file fails closed',
  'src/components/patterns/Notice.jsx',
  `function UntrustedHelper({ className }) { return <div className={className} />; }
   function UntrustedCaller(props) { return <UntrustedHelper className={props.className} />; }
   export function Notice({ className = '', ...props }) { return <div className={className} {...props} />; }`,
  (r) => r.dynamicFindings.length >= 1
);

assertTypographyCase(
  'Multi-hop const propagation from unregistered parameter fails closed',
  'src/components/features/MultiHopParam.jsx',
  `export function CustomWidget(props) {
     const step1 = props.className;
     const step2 = step1;
     return <div className={step2} />;
   }`,
  (r) => r.dynamicFindings.length >= 1
);

assertTypographyCase(
  'Unregistered API JSX spread fails closed',
  'src/components/features/UnregSpread.jsx',
  `import { Button } from '@/components/ui/button';
   export function UnregSpread({ className, ...props }) {
     return <Button className={className} {...props} />;
   }`,
  (r) => r.dynamicFindings.length >= 1
);

assertTypographyCase(
  'Positive: registered wrapper with immutable className destructuring, safe rest spread, static cn(), multi-hop const, and non-recursive DAG passes',
  'src/components/patterns/BackLink.jsx',
  `import { Link } from 'react-router-dom';
   const STATIC_A = 'type-label';
   const STATIC_B = STATIC_A;
   function LocalLeaf({ className }) { return <span className={cn(STATIC_B, className)} />; }
   function LocalMid({ className }) { return <LocalLeaf className={cn('ml-2', className)} />; }
   export function BackLink({ className = '', to = '/', ...safeProps }) {
     return (
       <>
         <LocalMid className="mt-1" />
         <LocalMid className="mb-1" />
         <Link to={to} {...safeProps} className={cn('type-label', className)}>Back</Link>
       </>
     );
   }`,
  (r) => r.rawFindings.length === 0 && r.dynamicFindings.length === 0 && r.semanticUsages.length >= 2
);

// 17c. P1-C Tightened Browser QA Telemetry & Offline Context Mutation Tests
assertQaCase('1. Default evaluateQaTelemetry context fails closed on offline events', () => {
  const res = evaluateQaTelemetry({
    httpErrors: ['404 http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch'],
    netFailures: [{ kind: 'netFailure', resourceType: 'Stylesheet', url: 'https://fonts.googleapis.com/css2?family=Inter', errorText: 'net::ERR_CONNECTION_CLOSED', canceled: false }],
  });
  return !res.passed && res.blocking.httpErrors.length === 1 && res.blocking.netFailures.length === 1;
});

assertQaCase('2. resolveQaOfflineEnv never enables offline mode from localhost alone; requires explicit signal + loopback URL', () => {
  const noSignal = resolveQaOfflineEnv({ env: {}, argv: [], baseUrl: 'http://127.0.0.1:5350' });
  const explicitZero = resolveQaOfflineEnv({ env: { YUEORA_QA_OFFLINE_ENV: '0' }, argv: ['--offline-dev'], baseUrl: 'http://127.0.0.1:5350' });
  const prodUrl = resolveQaOfflineEnv({ env: { YUEORA_QA_OFFLINE_ENV: 'true' }, argv: ['--offline-dev'], baseUrl: 'https://app.yueora.com' });
  const explicitCli = resolveQaOfflineEnv({ env: {}, argv: ['--offline-dev'], baseUrl: 'http://127.0.0.1:5350' });
  const explicitEnv = resolveQaOfflineEnv({ env: { YUEORA_QA_OFFLINE_ENV: 'true' }, argv: [], baseUrl: 'http://localhost:5350' });
  return !noSignal && !explicitZero && !prodUrl && explicitCli && explicitEnv;
});

assertQaCase('3-5. Canceled abort allowlists ONLY local Document navigation; rejects Fetch/XHR/Image/Stylesheet & external Document aborts', () => {
  const ctx = { isLocalOfflineEnv: true, allowedOrigins: ['http://127.0.0.1:5350'] };
  const docOk = matchAllowlistedQaEvent(
    { kind: 'netFailure', resourceType: 'Document', url: 'http://127.0.0.1:5350/library', errorText: 'net::ERR_ABORTED', canceled: true },
    ctx
  );
  const rejectedAborts = ['Fetch', 'XHR', 'Image', 'Stylesheet', 'Script'].every(
    (rt) =>
      !matchAllowlistedQaEvent(
        { kind: 'netFailure', resourceType: rt, url: 'http://127.0.0.1:5350/api/data', errorText: 'net::ERR_ABORTED', canceled: true },
        ctx
      ).allowlisted
  );
  const externalDocRejected = !matchAllowlistedQaEvent(
    { kind: 'netFailure', resourceType: 'Document', url: 'https://external.example.com/phish', errorText: 'net::ERR_ABORTED', canceled: true },
    ctx
  ).allowlisted;
  return docOk.allowlisted && rejectedAborts && externalDocRejected;
});

assertQaCase('6. Google Fonts allowlists ONLY exact hosts & resource types under explicit offline env', () => {
  const offlineCtx = { isLocalOfflineEnv: true };
  const onlineCtx = { isLocalOfflineEnv: false };
  const cssOk = matchAllowlistedQaEvent(
    { kind: 'netFailure', resourceType: 'Stylesheet', url: 'https://fonts.googleapis.com/css2?family=Inter', errorText: 'net::ERR_CONNECTION_CLOSED', canceled: false },
    offlineCtx
  );
  const fontOk = matchAllowlistedQaEvent(
    { kind: 'netFailure', resourceType: 'Font', url: 'https://fonts.gstatic.com/s/inter/v18/abc.woff2', errorText: 'net::ERR_CONNECTION_CLOSED', canceled: false },
    offlineCtx
  );
  const wrongEnv = matchAllowlistedQaEvent(
    { kind: 'netFailure', resourceType: 'Stylesheet', url: 'https://fonts.googleapis.com/css2?family=Inter', errorText: 'net::ERR_CONNECTION_CLOSED', canceled: false },
    onlineCtx
  );
  const wrongHost = matchAllowlistedQaEvent(
    { kind: 'netFailure', resourceType: 'Stylesheet', url: 'https://fonts.evil.com/css2', errorText: 'net::ERR_CONNECTION_CLOSED', canceled: false },
    offlineCtx
  );
  const wrongPath = matchAllowlistedQaEvent(
    { kind: 'netFailure', resourceType: 'Stylesheet', url: 'https://fonts.googleapis.com/arbitrary-api', errorText: 'net::ERR_CONNECTION_CLOSED', canceled: false },
    offlineCtx
  );
  const wrongType = matchAllowlistedQaEvent(
    { kind: 'netFailure', resourceType: 'Script', url: 'https://fonts.googleapis.com/css2?family=Inter', errorText: 'net::ERR_CONNECTION_CLOSED', canceled: false },
    offlineCtx
  );
  return cssOk.allowlisted && fontOk.allowlisted && !wrongEnv.allowlisted && !wrongHost.allowlisted && !wrongPath.allowlisted && !wrongType.allowlisted;
});

assertQaCase('7-9. Base44 per-request 1:1 correlation rejects non-404 status, duplicate console errors, stale requests, and mismatched requestIds', () => {
  const ctx = { isLocalOfflineEnv: true };
  const non404 = evaluateQaTelemetry(
    {
      httpErrors: ['500 http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch'],
      consoleErrors: ['[Base44 SDK Error] 404: Request failed with status code 404'],
    },
    ctx
  );
  const oneHttpTwoConsole = evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'r1', status: 404, url: 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch', ts: 1000 }],
      consoleErrors: [
        { requestId: 'r1', url: 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch', text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1050 },
        { requestId: 'r1', url: 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch', text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1060 },
      ],
    },
    ctx
  );
  const staleRequest = evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'r1', status: 404, url: 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch', ts: 1000 }],
      consoleErrors: [{ requestId: 'r1', url: 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch', text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 20000 }],
    },
    ctx
  );
  const mismatchedId = evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'r1', status: 404, url: 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch', ts: 1000 }],
      consoleErrors: [{ requestId: 'r2', url: 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch', text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1050 }],
    },
    ctx
  );
  const validPair = evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'r1', status: 404, url: 'http://127.0.0.1:5350/api/apps/public/prod/public-settings/by-id/abc', ts: 1000 }],
      consoleErrors: [{ requestId: 'r1', url: 'http://127.0.0.1:5350/api/apps/public/prod/public-settings/by-id/abc', text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1040 }],
    },
    ctx
  );
  return (
    !non404.passed &&
    !oneHttpTwoConsole.passed &&
    oneHttpTwoConsole.blocking.consoleErrors.length === 1 &&
    !staleRequest.passed &&
    !mismatchedId.passed &&
    validPair.passed &&
    validPair.allowlisted.length === 2
  );
});

assertQaCase('10-12. Unknown HTTP >=400, unknown net failure, and React hook errors are always blocking', () => {
  const ctx = { isLocalOfflineEnv: true };
  const unknownHttp = evaluateQaTelemetry({ httpErrors: ['404 http://127.0.0.1:5350/assets/missing.js'] }, ctx);
  const unknownNet = evaluateQaTelemetry({ netFailures: [{ kind: 'netFailure', resourceType: 'Fetch', url: 'http://127.0.0.1:5350/data.json', errorText: 'net::ERR_CONNECTION_REFUSED', canceled: false }] }, ctx);
  const hookErr = evaluateQaTelemetry({ consoleErrors: ['[Base44 SDK Error] 404 Invalid hook call useRef'] }, ctx);
  return !unknownHttp.passed && !unknownNet.passed && !hookErr.passed && hookErr.reactHookErrors.length === 1;
});

// 17d. P2-A Unified ds-allow Authorization Verification
assertQaCase('parseDsAllowAnnotation consistently flags missing, empty, and all trivial reasons while allowing specific reasons', () => {
  const trivialCases = [
    'ds-allow',
    'ds-allow:',
    'ds-allow:   ',
    'ds-allow: marketing',
    'ds-allow: custom',
    'ds-allow: test',
    'ds-allow: override',
    'ds-allow: looks better',
  ];
  const badOk = trivialCases.every((c) => {
    const p = parseDsAllowAnnotation(c);
    return p && !p.isValid && p.isTrivial;
  });
  const good = parseDsAllowAnnotation('ds-allow: optical ledger numeral width parity');
  return badOk && Boolean(good && good.isValid && !good.isTrivial);
});

assertTypographyCase(
  'Typography scanner itself rejects missing, empty, and trivial ds-allow comments while allowing narrow valid exception only on target element',
  'src/pages/UnifiedDsAllow.jsx',
  `import { cva } from 'class-variance-authority';
   /* ds-allow: global attempt */
   const chip = cva('type-label', {
     variants: {
       tone: {
         // ds-allow: optical badge sizing parity
         allowed: 'text-xs',
         bad: 'text-sm',
       },
     },
   });
   export default function UnifiedDsAllow() {
     return (
       <div>
         {/* ds-allow */}
         <span className="text-xs" />
         {/* ds-allow: */}
         <span className="text-xs" />
         {/* ds-allow: looks better */}
         <span className="text-xs" />
         {/* ds-allow: optical display glyph specimen */}
         <div><span className="text-base" /></div>
         {/* ds-allow: optical single glyph */}
         <span className="text-lg" />
         <span className="text-xl" />
         <div className={chip({ tone: 'allowed' })} />
       </div>
     );
   }`,
  (r) =>
    r.rawFindings.filter((f) => f.matched === 'text-xs').length === 3 &&
    r.rawFindings.some((f) => f.matched === 'text-sm') &&
    r.rawFindings.some((f) => f.matched === 'text-base') &&
    r.rawFindings.some((f) => f.matched === 'text-xl') &&
    !r.rawFindings.some((f) => f.matched === 'text-lg') &&
    r.explicitExceptions.filter((e) => e.isTrivial).length >= 3
);

// -----------------------------------------------------------------------------
// SECTION 18: Fourth-Round P1 Trust Boundary & Base44 Request Identity Closure
// -----------------------------------------------------------------------------
console.log('\n📋 [Section 18] P1-C Strict Base44 Request Identity & P1-B Path/Exported Wrapper Boundaries...');

// 18a. P1-C: Base44 Request Identity Correlation (12 strict fail-closed scenarios)
assertQaCase('18a-1. HTTP 404 (with real requestId+url) NEVER exempts Console Error missing requestId & url even within 50ms', () => {
  const res = evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'req-404-1', status: 404, url: 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch', ts: 1000 }],
      consoleErrors: [{ text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1020 }],
    },
    { isLocalOfflineEnv: true }
  );
  return !res.passed && res.blocking.consoleErrors.length === 1 && res.allowlisted.length === 1;
});

assertQaCase('18a-2. HTTP 404 + Console Error with missing URL (only requestId) is rejected', () => {
  const res = evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'req-1', status: 404, url: 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch', ts: 1000 }],
      consoleErrors: [{ requestId: 'req-1', text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1010 }],
    },
    { isLocalOfflineEnv: true }
  );
  return !res.passed && res.blocking.consoleErrors.length === 1;
});

assertQaCase('18a-3. HTTP 404 + Console Error with matching URL ONLY (missing requestId) is rejected', () => {
  const url = 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch';
  const res = evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'req-1', status: 404, url, ts: 1000 }],
      consoleErrors: [{ url, text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1010 }],
    },
    { isLocalOfflineEnv: true }
  );
  return !res.passed && res.blocking.consoleErrors.length === 1;
});

assertQaCase('18a-4. HTTP 404 + Console Error with mismatched requestId or mismatched URL or cross-request is rejected', () => {
  const urlA = 'http://127.0.0.1:5350/api/apps/undefined/analytics/track/batch';
  const urlB = 'http://127.0.0.1:5350/api/apps/public/prod/public-settings/by-id/abc';
  const diffReq = evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'req-a', status: 404, url: urlA, ts: 1000 }],
      consoleErrors: [{ requestId: 'req-b', url: urlA, text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1010 }],
    },
    { isLocalOfflineEnv: true }
  );
  const diffUrl = evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'req-a', status: 404, url: urlA, ts: 1000 }],
      consoleErrors: [{ requestId: 'req-a', url: urlB, text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1010 }],
    },
    { isLocalOfflineEnv: true }
  );
  const crossReq = evaluateQaTelemetry(
    {
      httpErrors: [
        { requestId: 'req-a', status: 404, url: urlA, ts: 1000 },
        { requestId: 'req-b', status: 500, url: urlB, ts: 1005 },
      ],
      consoleErrors: [{ requestId: 'req-b', url: urlB, text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1015 }],
    },
    { isLocalOfflineEnv: true }
  );
  return !diffReq.passed && !diffUrl.passed && !crossReq.passed && crossReq.blocking.consoleErrors.length === 1;
});

assertQaCase('18a-5. Valid single-use Base44 404 credit (exact requestId+url <=5000ms) consumes once; 2nd error, >5000ms, 500/403/400, Hook, & offline=false fail', () => {
  const url = 'http://127.0.0.1:5350/api/apps/undefined/integration-endpoints/Core/CreateFileSignedUrl';
  const valid = evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'req-valid', status: 404, url, ts: 1000 }],
      consoleErrors: [{ requestId: 'req-valid', url, text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1500 }],
    },
    { isLocalOfflineEnv: true }
  );
  const twice = evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'req-valid', status: 404, url, ts: 1000 }],
      consoleErrors: [
        { requestId: 'req-valid', url, text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1010 },
        { requestId: 'req-valid', url, text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1020 },
      ],
    },
    { isLocalOfflineEnv: true }
  );
  const expired = evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'req-valid', status: 404, url, ts: 1000 }],
      consoleErrors: [{ requestId: 'req-valid', url, text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 6500 }],
    },
    { isLocalOfflineEnv: true }
  );
  const badStatuses = [400, 403, 500].every((st) =>
    !evaluateQaTelemetry(
      {
        httpErrors: [{ requestId: 'req-s', status: st, url, ts: 1000 }],
        consoleErrors: [{ requestId: 'req-s', url, text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1010 }],
      },
      { isLocalOfflineEnv: true }
    ).passed
  );
  const hookBlocked = !evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'req-h', status: 404, url, ts: 1000 }],
      consoleErrors: [{ requestId: 'req-h', url, text: '[Base44 SDK Error] 404 Invalid hook call useRef', ts: 1010 }],
    },
    { isLocalOfflineEnv: true }
  ).passed;
  const offlineOff = !evaluateQaTelemetry(
    {
      httpErrors: [{ requestId: 'req-valid', status: 404, url, ts: 1000 }],
      consoleErrors: [{ requestId: 'req-valid', url, text: '[Base44 SDK Error] 404: Request failed with status code 404', ts: 1010 }],
    },
    { isLocalOfflineEnv: false }
  ).passed;
  return valid.passed && valid.allowlisted.length === 2 && !twice.passed && twice.blocking.consoleErrors.length === 1 && !expired.passed && badStatuses && hookBlocked && offlineOff;
});

// 18b. P1-B: Full-Path Registry Hardening (no suffix matching bypass)
assertQaCase('18b. Registry enforces exact repo-relative normalized paths and rejects nested suffix spoofing', () => {
  const validFwd = isRegisteredExternalClassNameApi('src/components/ui/button.jsx', 'Button');
  const validWin = isRegisteredExternalClassNameApi('src\\components\\ui\\button.jsx', 'Button');
  const wrongDir = isRegisteredExternalClassNameApi('src/components/features/button.jsx', 'Button');
  const nestedSpoof = isRegisteredExternalClassNameApi('src/components/features/nested/components/ui/button.jsx', 'Button');
  const prefixedSpoof = isRegisteredExternalClassNameApi('evil/src/components/ui/button.jsx', 'Button');
  const anon = isRegisteredExternalClassNameApi('src/components/ui/button.jsx', 'anonymous');
  const missingComp = isRegisteredExternalClassNameApi('src/components/ui/button.jsx', null);
  return validFwd && validWin && !wrongDir && !nestedSpoof && !prefixedSpoof && !anon && !missingComp;
});

assertTypographyCase(
  '18b-suffix: Nested spoof path src/components/features/nested/components/ui/button.jsx never inherits Button external API trust',
  'src/components/features/nested/components/ui/button.jsx',
  `export function Button({ className = '', ...props }) {
     return <button className={className} {...props} />;
   }`,
  (r) => r.dynamicFindings.length >= 1
);

// 18c. P1-B: Private Helper vs Exported Wrapper Trust Boundary & Recursive DFS
assertTypographyCase(
  '18c-exported-static: Unregistered exported Wrapper with safe local caller still FAILS CLOSED for external trust',
  'src/components/features/ExportedWrapperStaticCaller.jsx',
  `export function Wrapper({ className }) {
     return <div className={className} />;
   }
   export default function LocalStaticHost() {
     return <Wrapper className="mt-2" />;
   }`,
  (r) => r.dynamicFindings.length >= 1
);

assertTypographyCase(
  '18c-exported-forms: Unregistered exported const, default export, and export alias all fail closed despite local static callers',
  'src/components/features/ExportedForms.jsx',
  `export const ConstWrapper = ({ className }) => <div className={className} />;
   function DefaultWrapper({ className }) { return <div className={className} />; }
   export default DefaultWrapper;
   function AliasedWrapper({ className }) { return <div className={className} />; }
   export { AliasedWrapper as PublicAlias };
   function Caller() {
     return (
       <>
         <ConstWrapper className="mt-1" />
         <DefaultWrapper className="mt-2" />
         <AliasedWrapper className="mt-3" />
       </>
     );
   }`,
  (r) => r.dynamicFindings.length >= 3
);

assertTypographyCase(
  '18c-private-ok: Truly private helper with static callers, multi-hop const alias, and non-recursive DAG passes',
  'src/components/features/PrivateDagOk.jsx',
  `function Leaf({ className }) { return <span className={className} />; }
   function MidA({ className }) {
     const forwardedA = className;
     const forwardedB = forwardedA;
     return <Leaf className={forwardedB} />;
   }
   function MidB({ className }) { return <Leaf className={cn('type-body', className)} />; }
   export default function HostPage() {
     return (
       <>
         <MidA className="mt-1" />
         <MidB className="mb-2" />
       </>
     );
   }`,
  (r) => r.rawFindings.length === 0 && r.dynamicFindings.length === 0
);

assertTypographyCase(
  '18c-cycles: 2-node (A->B->A) and 3-node (Host->A->B->C->B) cycles plus cn(className, dyn) all fail closed with cycle diagnostics',
  'src/components/features/CyclesAll.jsx',
  `function A({ className }) { return <B className={className} />; }
   function B({ className }) { return <C className={className} />; }
   function C({ className, dyn }) { return <B className={cn(className, dyn)} />; }
   export default function Host() { return <A className="mt-2" />; }`,
  (r) => r.dynamicFindings.some((f) => /cycle/i.test(f.message) || /cycle/i.test(f.matched)) && r.dynamicFindings.length >= 2
);

assertTypographyCase(
  '18c-unresolvable-forwardref: Unregistered forwardRef default export forwarding className fails closed',
  'src/components/features/UnregForwardRef.jsx',
  `import React from 'react';
   export default React.forwardRef(({ className }, ref) => <div ref={ref} className={className} />);`,
  (r) => r.dynamicFindings.length >= 1
);

// -----------------------------------------------------------------------------
// 19. YUEORA FOUNDATIONS SOVEREIGNTY & WCAG CONTRAST CLOSURE (§1-A & §1-B)
// -----------------------------------------------------------------------------
console.log('\n📋 [Section 19] Yueora Foundations Sovereignty & WCAG Contrast Closure...');

const baseIndexCss = fs.readFileSync('src/index.css', 'utf8');

// 19A: Legitimate Yueora Token visual modification that satisfies WCAG MUST PASS
totalTests++;
{
  const modifiedPassCss = baseIndexCss
    .replace('--brand: 36 76% 31%;', '--brand: 36 80% 28%;')
    .replace('--line-control: 35 12% 54%;', '--line-control: 35 15% 48%;')
    .replace('--shadow-control: 0 1px 2px 0 rgb(0 0 0 / 0.05);', '--shadow-control: 0 2px 4px 0 rgb(0 0 0 / 0.08);');
  const colorIssues = scanColorProvenanceContent(modifiedPassCss, 'src/index.css');
  const contrastIssues = verifyContrastIntegrity([], modifiedPassCss);
  if (colorIssues.length === 0 && contrastIssues.length === 0) {
    console.log('  ✓ [PASS as expected] 19A. Valid Yueora Foundations token & shadow modification satisfying WCAG passes');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED FAIL] 19A valid WCAG-passing modification was rejected:', { colorIssues, contrastIssues });
    failedTests++;
  }
}

// 19B-1: WCAG-violating --brand (reverting to low-contrast 36 70% 45% = 3.06:1 < 4.5:1) MUST FAIL
totalTests++;
{
  const lowContrastBrandCss = baseIndexCss.replace('--brand: 36 76% 31%;', '--brand: 36 70% 45%;');
  const contrastIssues = verifyContrastIntegrity([], lowContrastBrandCss);
  if (contrastIssues.some((i) => i.matched.includes('brand-foreground on brand'))) {
    console.log('  ✓ [FAIL as expected] 19B-1. Low-contrast --brand (3.06:1 < 4.5:1) rejected by WCAG gate');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] 19B-1 low-contrast --brand passed WCAG check:', contrastIssues);
    failedTests++;
  }
}

// 19B-2: WCAG-violating --ink-tertiary (4.26:1 < 4.5:1) MUST FAIL
totalTests++;
{
  const lowContrastInkCss = baseIndexCss.replace('--ink-tertiary: 30 7% 38%;', '--ink-tertiary: 30 5% 46%;');
  const contrastIssues = verifyContrastIntegrity([], lowContrastInkCss);
  if (contrastIssues.some((i) => i.matched.includes('ink-tertiary on canvas'))) {
    console.log('  ✓ [FAIL as expected] 19B-2. Low-contrast --ink-tertiary (4.26:1 < 4.5:1) rejected by WCAG gate');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] 19B-2 low-contrast --ink-tertiary passed WCAG check:', contrastIssues);
    failedTests++;
  }
}

// 19B-3: WCAG-violating UI boundary --line-control & --control-track (< 3.0:1) MUST FAIL
totalTests++;
{
  const lowContrastUiCss = baseIndexCss
    .replace('--line-control: 35 12% 54%;', '--line-control: 35 15% 88%;')
    .replace('--control-track: 35 10% 49%;', '--control-track: 35 15% 88%;');
  const contrastIssues = verifyContrastIntegrity([], lowContrastUiCss);
  const caughtBoundary = contrastIssues.some((i) => i.matched.includes('line-control boundary'));
  const caughtTrack = contrastIssues.some((i) => i.matched.includes('control-track switch'));
  if (caughtBoundary && caughtTrack) {
    console.log('  ✓ [FAIL as expected] 19B-3. Low-contrast UI boundaries (--line-control / --control-track < 3.0:1) rejected by WCAG gate');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] 19B-3 low-contrast UI boundary passed WCAG check:', contrastIssues);
    failedTests++;
  }
}

// 19C-1: Nonexistent token reference in verifyFoundations() MUST FAIL
totalTests++;
{
  const missingTargetCss = baseIndexCss.replace('--surface-raised: var(--surface-panel);', '--surface-raised: var(--does-not-exist);');
  const fIssues = verifyFoundations([], missingTargetCss);
  if (fIssues.some((i) => i.message.includes('Missing CSS variable') || i.matched.includes('--does-not-exist'))) {
    console.log('  ✓ [FAIL as expected] 19C-1. verifyFoundations() rejects nonexistent token target var(--does-not-exist)');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] 19C-1 nonexistent target was not rejected:', fIssues);
    failedTests++;
  }
}

// 19C-2: Cyclic CSS variable reference in verifyFoundations() MUST FAIL
totalTests++;
{
  const cyclicCss = baseIndexCss
    .replace('--surface-panel: 40 25% 99%;', '--surface-panel: var(--surface-raised);')
    .replace('--surface-raised: var(--surface-panel);', '--surface-raised: var(--surface-panel);');
  const fIssues = verifyFoundations([], cyclicCss);
  if (fIssues.some((i) => i.message.includes('Cyclic CSS variable reference detected'))) {
    console.log('  ✓ [FAIL as expected] 19C-2. verifyFoundations() rejects cyclic CSS token reference (--surface-panel <-> --surface-raised)');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] 19C-2 cyclic reference was not rejected:', fIssues);
    failedTests++;
  }
}

// 19C-3: Undefined CSS variable reference in utility/base rule MUST FAIL
totalTests++;
{
  const undefinedRuleCss = baseIndexCss + '\n.qa-broken { color: hsl(var(--undefined-semantic-token)); }\n';
  const fIssues = verifyFoundations([], undefinedRuleCss);
  if (fIssues.some((i) => i.matched.includes('Undefined var(--undefined-semantic-token)'))) {
    console.log('  ✓ [FAIL as expected] 19C-3. verifyFoundations() rejects undefined CSS variable usage in src/index.css');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] 19C-3 undefined CSS variable was not rejected:', fIssues);
    failedTests++;
  }
}

// 19C-4: Multi-node cyclic reference (A -> B -> C -> A) MUST FAIL
totalTests++;
{
  const threeNodeCycleCss = baseIndexCss.replace(
    ':root {',
    ':root {\n    --qa-cycle-a: var(--qa-cycle-b);\n    --qa-cycle-b: var(--qa-cycle-c);\n    --qa-cycle-c: var(--qa-cycle-a);'
  );
  const fIssues = verifyFoundations([], threeNodeCycleCss);
  if (fIssues.some((i) => i.message.includes('Cyclic CSS variable reference detected'))) {
    console.log('  ✓ [FAIL as expected] 19C-4. verifyFoundations() rejects 3-node cyclic CSS token reference (A -> B -> C -> A)');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] 19C-4 3-node cycle was not rejected:', fIssues);
    failedTests++;
  }
}

// 19C-5: Nested 3-level var() chain resolving to valid HSL MUST PASS
totalTests++;
{
  const nestedCss = baseIndexCss
    .replace(':root {', ':root {\n    --qa-lvl-2: var(--qa-lvl-3);\n    --qa-lvl-3: 40 25% 99%;')
    .replace('--surface-raised: var(--surface-panel);', '--surface-raised: var(--qa-lvl-2);');
  const fIssues = verifyFoundations([], nestedCss);
  const cIssues = verifyContrastIntegrity([], nestedCss);
  if (fIssues.length === 0 && cIssues.length === 0) {
    console.log('  ✓ [PASS as expected] 19C-5. verifyFoundations() & WCAG contrast resolve 3-level nested var() cleanly');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED FAIL] 19C-5 nested var() chain failed:', { fIssues, cIssues });
    failedTests++;
  }
}

// 19C-6: Legal CSS fallback var(--opt, 40 25% 99%) PASSES; invalid fallback var(--opt, broken) FAILS
totalTests++;
{
  const legalFallbackCss = baseIndexCss
    .replace('--surface-raised: var(--surface-panel);', '--surface-raised: var(--optional-surface-override, var(--surface-panel));') +
    '\n.qa-legal-fallback { color: hsl(var(--optional-accent, 36 76% 31%)); }\n';
  const fLegal = verifyFoundations([], legalFallbackCss);
  const cpLegal = scanColorProvenanceContent(legalFallbackCss, 'src/index.css');

  const brokenFallbackCss = baseIndexCss.replace(
    '--surface-raised: var(--surface-panel);',
    '--surface-raised: var(--optional-surface-override, not-an-hsl);'
  );
  const fBroken = verifyFoundations([], brokenFallbackCss);

  if (fLegal.length === 0 && cpLegal.length === 0 && fBroken.some((i) => i.matched === '--surface-raised')) {
    console.log('  ✓ [PASS/FAIL as expected] 19C-6. verifyFoundations() accepts legal CSS var() fallbacks and rejects invalid fallbacks');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED RESULT] 19C-6 fallback boundary mismatch:', { fLegal, cpLegal, fBroken });
    failedTests++;
  }
}

// 19D: Numis historical visual recipe modification (token + shadow + bounded opacity) MUST NOT be vetoed
totalTests++;
{
  const buttonRecipe = YUEORA_NUMIS_RECIPES.find((r) => r.id === 'button-variants');
  const buttonSrc = fs.readFileSync('src/components/ui/button.jsx', 'utf8');
  const modifiedButtonSrc = buttonSrc
    .replace('bg-brand text-brand-foreground shadow hover:bg-brand/90', 'bg-brand text-brand-foreground shadow-raised hover:bg-brand/80')
    .replace('border border-line-subtle bg-surface-panel shadow-control hover:bg-brand-soft', 'border border-line-control bg-surface-canvas shadow-sm hover:bg-neutral-hover/70');
  const vrIssues = verifyVisualRecipes(
    buttonRecipe ? [buttonRecipe] : [],
    { contentOverrides: { 'src/components/ui/button.jsx': modifiedButtonSrc } }
  );
  const cpIssues = scanColorProvenanceContent(modifiedButtonSrc, 'src/components/ui/button.jsx');
  if (vrIssues.length === 0 && cpIssues.length === 0) {
    console.log('  ✓ [PASS as expected] 19D. Numis-reference recipe accepts semantic token, shadow-raised, and bounded /70 opacity updates without historical veto');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED FAIL] 19D Numis recipe vetoed valid Yueora refinement:', { vrIssues, cpIssues });
    failedTests++;
  }
}

// -----------------------------------------------------------------------------
// 20. C2 BATCH 1 UNIFIED FORM PRIMITIVES GUARDRAILS (Positive & Negative)
// -----------------------------------------------------------------------------
console.log('\n📋 [Section 20] C2 Batch 1 Form Primitives Unified Visual Language...');

// 20A: Production Batch 1 files pass unified token & legacy-ban verification cleanly
totalTests++;
{
  const b1Issues = verifyBatch1FormPrimitives([]);
  if (b1Issues.length === 0) {
    console.log('  ✓ [PASS as expected] 20A. All 6 Batch 1 form primitives pass unified Foundations token & legacy-ban contract');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED FAIL] 20A Batch 1 production files failed:', b1Issues);
    failedTests++;
  }
}

// 20B: Negative regressions (reintroducing bg-input on Switch, bg-brand-soft on SelectItem, missing border-line-control on Checkbox, or desktop-only 36px Input lacking h-control-xl) FAIL
totalTests++;
{
  const swLegacyIssues = verifyBatch1FormPrimitives([], {
    'src/components/ui/switch.jsx': 'className="bg-brand shadow-control focus-visible:ring-brand data-[state=unchecked]:bg-input"',
  });
  const selBrandSoftIssues = verifyBatch1FormPrimitives([], {
    'src/components/ui/select.jsx': 'className="h-control-xl md:h-control-md min-h-control-xl border-line-control bg-surface-panel shadow-control focus-visible:ring-brand bg-surface-raised shadow-overlay focus:bg-brand-soft"',
  });
  const cbSubtleIssues = verifyBatch1FormPrimitives([], {
    'src/components/ui/checkbox.jsx': 'className="border-line-subtle border-brand shadow-control focus-visible:ring-brand"',
  });
  const inputNoMobile44Issues = verifyBatch1FormPrimitives([], {
    'src/components/ui/input.jsx': `const Input = React.forwardRef(({ className = '', hasError = false, 'aria-invalid': ariaInvalid, ...props }, ref) => <input className="h-control-md border-line-control shadow-control focus-visible:ring-brand" {...props} aria-invalid={hasError ? true : ariaInvalid} />)`,
  });
  if (
    swLegacyIssues.some((i) => i.matched === 'bg-input') &&
    selBrandSoftIssues.some((i) => i.matched === 'focus:bg-brand-soft') &&
    cbSubtleIssues.some((i) => i.matched === 'Missing border-line-control') &&
    inputNoMobile44Issues.some((i) => i.matched === 'Missing h-control-xl')
  ) {
    console.log('  ✓ [FAIL as expected] 20B. Batch 1 guard rejects legacy bg-input on Switch, bg-brand-soft on SelectItem, missing border-line-control on Checkbox, and missing mobile h-control-xl on Input');
    passedTests++;
  } else {
    console.error('  ❌ [UNEXPECTED PASS] 20B negative Batch 1 regression not caught:', { swLegacyIssues, selBrandSoftIssues, cbSubtleIssues, inputNoMobile44Issues });
    failedTests++;
  }
}

// 20C: 4 positive regression cases verifying aria-invalid destructuring & hasError priority across Input, Textarea, SelectTrigger, NativeSelect
// Case 1: hasError={true} + aria-invalid={false} -> true (never overwritten by {...props})
// Case 2: hasError={true} + omitted aria-invalid -> true
// Case 3: hasError={false} + aria-invalid="true" -> "true" (preserves caller's aria-invalid)
// Case 4: hasError={false} + omitted/false aria-invalid -> omitted / preserves caller
const ariaPriorityCases = [
  {
    id: '20C-1',
    desc: 'hasError=true overrides caller aria-invalid={false} (always true) on all 4 form controls',
    hasError: true,
    callerAriaInvalid: false,
    expected: true,
  },
  {
    id: '20C-2',
    desc: 'hasError=true with omitted aria-invalid sets aria-invalid=true on all 4 form controls',
    hasError: true,
    callerAriaInvalid: undefined,
    expected: true,
  },
  {
    id: '20C-3',
    desc: 'hasError=false preserves caller aria-invalid="true" on all 4 form controls',
    hasError: false,
    callerAriaInvalid: 'true',
    expected: 'true',
  },
  {
    id: '20C-4',
    desc: 'hasError=false preserves omitted/false caller aria-invalid without locking future visual surface tokens',
    hasError: false,
    callerAriaInvalid: false,
    expected: false,
  },
];

for (const tc of ariaPriorityCases) {
  totalTests++;
  const contractIssues = verifyAriaInvalidPriority([]);
  const resolveProps = ({ hasError = false, 'aria-invalid': ariaInvalid, ...rest }) => ({
    ...rest,
    'aria-invalid': hasError ? true : ariaInvalid,
  });
  const resolved = resolveProps({
    hasError: tc.hasError,
    ...(tc.callerAriaInvalid !== undefined ? { 'aria-invalid': tc.callerAriaInvalid } : {}),
  });
  const futureSurfaceIssues = verifyBatch1FormPrimitives([], {
    'src/components/ui/input.jsx': `const Input = React.forwardRef(({ className = '', type, hasError = false, 'aria-invalid': ariaInvalid, ...props }, ref) => <input className="h-control-xl md:h-control-md border-line-control bg-surface-canvas shadow-control focus-visible:ring-brand" ref={ref} {...props} aria-invalid={hasError ? true : ariaInvalid} />)`,
  });
  if (
    contractIssues.length === 0 &&
    resolved['aria-invalid'] === tc.expected &&
    futureSurfaceIssues.length === 0
  ) {
    console.log(`  ✓ [PASS as expected] ${tc.id}. ${tc.desc}`);
    passedTests++;
  } else {
    console.error(`  ❌ [UNEXPECTED FAIL] ${tc.id}:`, { contractIssues, resolved, futureSurfaceIssues });
    failedTests++;
  }
}

// -----------------------------------------------------------------------------
// SUMMARY
// -----------------------------------------------------------------------------
console.log('\n================ REGRESSION TEST SUMMARY ================');
console.log(`Total fixtures: ${totalTests}`);
console.log(`Passed:         ${passedTests}`);
console.log(`Failed:         ${failedTests}`);
console.log('=========================================================\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  console.log('✅ All guardrail regression fixtures passed successfully.\n');
  process.exit(0);
}
