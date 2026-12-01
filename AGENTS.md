# AGENTS.md

## Project Context

This is a Base44 app repository. Treat it as user-owned application code, keep changes focused on the user's request, and preserve existing project conventions.

Start with `README.md` for local setup, environment variables, and publish workflow.

## Base44 References

- CLI overview: https://docs.base44.com/developers/references/cli/get-started/overview.md
- Agent skills: https://docs.base44.com/developers/backend/overview/skills.md

If your agent supports Agent Skills, install or update Base44 skills before Base44-specific work:

```bash
npx skills add base44/skills
```

## Key Files

- `src/`: frontend application source.
- `src/api/base44Client.js`: frontend Base44 SDK client.
- `vite.config.js`: Vite config and Base44 Vite plugin setup.
- `.env.local`: local-only environment values; never commit secrets.

## Working Notes

- Use `base44 dev` as the default local development command when you need the local Base44 backend. It can run the backend and frontend together.
- When docs or code mention the frontend being started automatically, that usually means the Base44 project config includes `site.serveCommand`, for example `"serveCommand": "npm run dev"` in `base44/config.jsonc`.
- Use `npm run dev` only for frontend-only work against the hosted Base44 backend.
- Prefer the existing Base44 CLI workflow over adding new npm scripts for Base44-specific tasks.
- Reuse the existing SDK client and Vite plugin patterns before adding new Base44 integration paths.
- Run the relevant checks from `package.json` before finishing code changes.

## Yueora Design System Architecture & AI Coding Guardrails

Yueora enforces a strict multi-layer Design System. **Pages compose; the Design System decides appearance.**

### Architecture Freeze Policy
> **The Design System architecture is formally frozen. Do not redesign the visual system when adding a page or feature. Reuse existing semantic tokens and primitives first.**

### Golden Rule for Coding Agents
> **Do NOT manually create UI styles with arbitrary Tailwind when a Yueora primitive or semantic token exists.**

Before creating or styling any UI element:
1. **Search existing Design System primitives:**
   - Buttons: `<Button intent="primary|secondary|quiet|danger|subtle|link" size="xs|sm|md|lg|xl">` (Single semantic `intent` prop; sizes align 1:1 with the 5 canonical control tokens. Legacy `variant` prop and `hero` size are permanently retired. Pages compose; Button completely owns appearance. Do NOT override bg, border, radius, or shadow on Button via `className`).
   - Icon Buttons: `<IconButton icon={Icon} label="Accessible name" tone="quiet|outline|primary|danger" size="xs|sm|md|lg">`
   - Form Fields: `<Field label="..." htmlFor="..." description="..." error={...} required><Input ... /></Field>`
   - Selects: `<NativeSelect>` or Radix `<Select>`
   - Containers & Surfaces: `<AppPage size="form|standard|wide|compact|full">`, `<Surface tone="panel|canvas|raised" elevation="none|raised|overlay" padding="none|sm|md|lg" radius="container|control|none" border="subtle|brand|none" divided?>`, `<StretchedSurfaceLink>` (Prefer `<Surface>` over repeating `rounded-container border border-line-subtle bg-surface-panel`; boolean `border` on `<Surface>` is retired).
   - Badges & Notices: `<Badge variant="default|secondary|destructive|outline" shape="default|pill|counter">` (4 distinct zero-duplicate visual variants; `<StatusIndicator>` & `<CountBadge>` delegate pill/counter styling via `shape`), `<Notice tone="neutral|muted|dashed|danger" padding="none|sm|md|lg">` (`dashed` strictly scoped to `AddScore` camera guide & `ImportDetail` static upload/replace placeholder).
   - Flow, Layout & Notices: `<PageHeader>`, `<SectionHeader>`, `<Stepper>`, `<ChoiceCard>`, `<RepertoireGrid>`, `<Notice>`, `<InteractiveRow>`, `<MarketingSection>`, `<PlanComparisonTable>`, `<WeeklyMinutesChart>`, `<ScoreZoomViewport>`, `<PracticeSessionChrome>`
   - Switchers & Filters: `<SegmentedControl size="regular|compact">` + `<FilterTabs>` (Only 2 SegmentedControl sizes exist: `regular` from Numis `Estimation.jsx` [44px track / 36px item, `px-4 py-2`, 14px/500 text, 16px icon] and `compact` from Numis `Dashboard.jsx` [32px track / 24px item, `px-3 py-1`, 12px/500 text, 14px icon]; invalid `size` fails closed. `FilterTabs` is an independent filtering control, never a 3rd SegmentedControl size. Navigation is outside the switcher system. Pages choose density by interaction semantics while colors/states obey Numis provenance).
2. **Use semantic typography roles instead of raw font sizes (Page Typography Ownership Contract):**
   - **Pages compose. The Design System decides appearance.**
   - **Serif tells the story. Sans explains the product.** Playfair Display is reserved for identity, titles, musical voice, and reflective moments; Inter is for controls, reading copy, explanations, and metadata.
   - Public & marketing: `.type-hero-title`, `.type-marketing-title`, `.type-eyebrow`, `.type-editorial-quote`, `.type-marketing-body`
   - Titles: `.type-display`, `.type-page-title`, `.type-workspace-title`, `.type-section-title`, `.type-panel-title`, `.type-subsection`
   - Body & content: `.type-body`, `.type-body-small`, `.type-label`
   - Captions, compact UI & stats: `.type-caption`, `.type-stat-label`, `.type-metadata`, `.type-detail`, `.type-mobile-nav`, `.type-metric` (20 canonical roles; retired duplicate roles removed).
   - **Never combine** semantic typography with conflicting font sizes (e.g. do NOT write `type-page-title text-2xl`).
   - **Page Consumers (`src/pages/**`) and Shared Component Consumers (non-owner production `src/components/**`, including `PracticeSessionChrome.jsx`) must strictly consume semantic `type-*` roles.** Raw font-size utilities (`text-xs..7xl`, `text-[...]`), raw `font-display`, raw `uppercase`, raw `tracking-*`, redundant styles, redundant `leading-*`, and unanalyzable dynamic `className` expressions (`cva`/`clsx`/`ObjectExpression`/`const` tracing fail-closed) are banned and enforced by `npm run check:design-system` and `npm run audit:typography`.
   - **Four Typography Audit Scopes:** `page-consumer`, `component-consumer` (both enforced to `0` violations), `primitive-owner` (frozen Numis CVA/UI owners in `src/components/ui/{button,icon-button,badge,input,textarea,label,select,dialog,dropdown-menu,sheet,popover,tooltip,command,toggle,toast,tabs}.jsx`, `SegmentedControl.jsx`, `EmptyState.jsx`, `PracticeQuickLink.jsx`), and `visual-mockup` (`src/components/visuals/**`, `src/components/brand/**`). **Scope Separation:** Typography Scopes (`classifyTypographyScope`), Primitive Owners (`ui/*`, `patterns/*`, and registered provenance hosts like `PracticeStatCard` in `appearance-guard.mjs`), and the Component Provenance Registry (`COMPONENT_PROVENANCE_INDEX` governing 100% of active components) are distinct governance layers; reusable business components such as `PracticeSessionChrome.jsx` are strictly `component-consumer` in typography and NOT Primitive Owners.
   - **Typography Coverage & Dynamic Fail-Closed Rules:** Enforced by `scripts/lib/typography-scanner.mjs` across all raw Tailwind font scales (`text-xs..7xl`), important-modified sizes (`!text-xs`, `md:!text-xs`, `hover:!text-[...]`), and arbitrary CSS font sizes (`text-[1.25rem]`, `text-[clamp(...)]`, `text-[length:var(...)]` while permitting color/non-length tokens like `text-[#...]`, `!text-[#...]`), `cva()`, nested callback control-flow returns (stopping at inner nested functions), parameter defaults (`AssignmentPattern`), exact per-component `REGISTERED_EXTERNAL_CLASSNAME_APIS` tracing (no directory/component wildcards and no `anonymous` authorization), fail-closed recursive `verifyForwardedClassName` cycle detection (`unvisited/visiting/verified/failed`), and capitalized JSX spreads (permitting ONLY className-stripped rest spreads inside explicitly registered external wrapper APIs). Unanalyzable expressions fail closed.
   - Rare exceptions require an explicit, non-trivial `{/* ds-allow: <specific reason> */}` comment parsed identically by `parseDsAllowAnnotation()` across `typography-scanner.mjs`, `check-design-system.mjs`, and `audit-typography.mjs` — missing, empty, or trivial reasons fail everywhere and exemptions are scoped strictly to the single target JSX element or individual CVA entry (no parent inheritance, same-line second-tag inheritance, sibling leakage, or file-top global exemptions).
3. **Use semantic colors & respect the Color Contract:**
   - Text: `text-ink-primary`, `text-ink-secondary`, `text-ink-tertiary`, `text-ink-subtle`
   - Surfaces & 3 Canonical Surfaces:
     - Workspace Canvas: `bg-surface-canvas` (warm archive paper backdrop)
     - Standard Content Panel: `bg-surface-panel` (warm white, `border-line-subtle`, `rounded-container`). Flat by default; avoid automatic `shadow-xs` on static containers. All cards, list containers, sections, resume modules, pricing tiers, stats, and musical notation/score containers use standard panel. Musical notation is domain content, not a separate Design System surface.
     - Elevated Overlays / Menus: `bg-surface-raised` with `shadow-overlay` (or `shadow-raised`)
     - Secondary Navigation Shell (Implementation Detail): `bg-surface-subrail`, `border-line-subrail` for collection/folder subrails.
     - Brand Color Contract: Antique Bronze Gold (`--brand`: `36 70% 45%`) is primary identity tone. Primary CTA uses warm white text (`--brand-foreground`: `40 20% 98%`); brand accent icons and cues are `text-brand`.
   - Lines: `border-line-subtle`, `border-line-strong`, `border-line-subrail`
   - Navigation Active Contract: Canonical active is `bg-nav-active font-medium text-brand` with `text-brand` icon (NO shadow). Inactive is `text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary`.
   - Selection Contract (Large vs Compact):
     - **Compact Selection:** `bg-brand-soft text-brand-soft-foreground` (strictly for small chips, filter badges, compact tags, ChoiceCard badges where small surface area keeps it subordinate).
     - **Large Selection:** Wide rows, large selectable options, and full-width list items are **banned** from `bg-brand-soft`. Must use neutral selected surface (`bg-neutral-hover` or `bg-surface-panel`) paired with a brand indicator (`border-brand`, radio dot, or `text-brand` checkmark).
     - **Maximum 2 Brand Signals per selection state:** Never stack dark background + dark border + dark text + icon. Selection should be understood, not painted.
     - **Drag Targets:** Dragging state is not selection; use `border-brand bg-surface-canvas text-brand`, never `bg-brand-soft`.
     - **Control Toggles:** Domain toggles must consume canonical `Toggle` visual ownership (`Toggle variant="outline"`, active is `data-[state=on]:bg-brand-soft data-[state=on]:text-brand-soft-foreground`). Domain wrappers may own labels/behavior but may not invent their own chromatic or selected-state recipe.
   - Interaction & Hover Contract: Primitive owns its Numis-derived interaction recipe (e.g. Button primary uses `hover:bg-brand/90`, secondary uses `hover:bg-brand-soft`, quiet uses `hover:bg-brand-soft`). General neutral item hover across menus, dropdowns, list items, and links is strictly `bg-neutral-hover text-ink-primary`. Pages may NOT invent hover treatments.
   - Primary CTA: `bg-brand` (Antique Bronze Gold `#C38322`, `36 70% 45%`), `text-brand-foreground` (Warm White `hsl(40 20% 98%)` / `rgb(251, 250, 249)`), `shadow`, `hover:bg-brand/90`
   - Brand Accent: `text-brand` (Antique Bronze Gold `#C38322`), focus rings `focus-visible:ring-brand`, checkmarks, and active indicator cues.
   - Standard Form Controls: Default height is compact 36px (`h-control-md`, 10px `rounded-control`) for application-first density.
   - Interactive Surfaces (Numis StatCard-derived): `<Surface interactive>` provides subtle hover border and elevation (`hover:border-brand/30 hover:shadow-lg hover:shadow-brand/5 transition-all duration-300`; flat at rest, zero resting shadow, no translate/lift).
   - ScoreCard (Numis ItemCard-derived): Interactive repertoire card matching frozen Numis `ItemCard` runtime behavior (`hover:border-brand/40 hover:shadow-xl hover:shadow-brand/5 transition-all duration-300`; `group-hover:text-brand` title highlight; zero vertical lift `transform: none` because frozen Numis `motion.div animate={{ opacity: 1, y: 0 }}` emits inline `transform: none` overriding Tailwind `hover:-translate-y-1` in Chromium).
   - Neutral hovers & muted items: `bg-neutral-muted`, `hover:bg-neutral-hover` (warm ivory-gray, NEVER chromatic)
   - **Frozen Numis Reference Layer & Visual Truth Principle:**
     - **"Yueora owns semantic architecture. NumisCollection owns physical visual truth."**
     - Yueora owns: semantic token names, component APIs, primitive ownership, semantic patterns, domain components, page composition rules, accessibility semantics, guardrails, docs, test architecture.
     - NumisCollection owns: physical color values, approved color opacity recipes, canonical color combinations, primary primitive visual recipes, shadows/elevation recipes, hover/active/selected/motion behavior.
     - **Two Authorized Design Sources & Provenance Governance (`numis-reference` vs `yueora-native`):**
       - **A. `numis-reference`:** Whenever a counterpart exists in frozen `NumisCollection` (`efd2af4c5c1f8a2955b5c2c6d358cc9ecc3ec79c`), Yueora follows its frozen static + runtime browser-rendered behavior (resting, hover, focus, active/selected, disabled, transition, transform/position deltas, responsive behavior).
       - **B. `yueora-native`:** Permitted ONLY after a documented search of frozen NumisCollection (`sourceSearch`). Must be formally registered centrally in `scripts/lib/yueora-native-provenance.mjs` (unique ID, `rationale`, `intendedUsage`, 7-part `specs`, `allowedOwners`, `previewAnchor` in `DesignSystemPreview.jsx`) BEFORE page adoption. No page-level visual invention.
     - 32 semantic aliases and 19 compatibility aliases are locked 1:1 against frozen NumisCollection (`efd2af4c5c1f8a2955b5c2c6d358cc9ecc3ec79c`) in `src/index.css`. All `74` authorized recipes (`52` `numis-reference`, `22` `yueora-native`) and all `115` active components (`COMPONENT_PROVENANCE_INDEX`, 100% coverage) are verified by `scripts/lib/visual-recipe-guard.mjs` (plus live Dual-Runtime Chromium parity via `scripts/harness/`).
     - **Visual parity takes precedence over accessibility-driven recoloring.** Yueora does not define an independent visual palette. All visual color values derive strictly from the fixed NumisCollection reference commit. Retired custom tokens and unapproved physical colors are permanently removed.
     - **Contrast Truth:** Frozen Numis reference-preserved contrast pair: brand-foreground on brand has a computed contrast ratio of ~3.06:1. This is a known contrast limitation for ordinary small text and is intentionally preserved to maintain frozen Numis visual truth; accessibility improvements must not recolor the frozen palette. Frozen Numis reference-preserved muted-text pairs: ink-tertiary on panel (~4.44:1) and ink-tertiary on canvas (~4.26:1) are below the WCAG AA normal-text threshold in these reference combinations and are preserved as frozen visual truth. Yueora preserves Numis visual values as frozen truth and never recolors them.
     - **Dark Mode Policy:** Dark mode is NOT a production feature in Yueora V2. Do not introduce dormant promises or dark-mode-specific overrides that deviate from frozen Numis truth.
   - **Legacy tokens are permanently retired from product code:** NEVER use `bg-accent`, `bg-muted`, `text-muted-foreground`, `bg-primary`, `text-primary`, `bg-card`, `bg-background`, `text-foreground`, `border-border`, `border-input`, `ring-ring` in pages or domain components.
   - Never use arbitrary `bg-brand/10` or raw hex colors (`#...`) in application JSX.
4. **Appearance vs Composition Boundary:**
   - **Design System Owns:** color tokens, typography roles, font family & scale, control size (`control-xs..xl`), icon size (`icon-xs..xl`), radius (`radius-control|container|overlay`), surface model (`canvas|panel|raised`), border & line tokens, shadow language (`none|raised|overlay`), interaction & hover states, button appearance & intents (`primary`, `secondary`, `quiet`, `danger`, `subtle`, `link`), page width system (`AppPage`), navigation states, selection contracts.
   - **Page Owns:** content, content order, grid/flex structure, responsive columns, domain geometry, local spacing (`gap-*`, `space-y-*`, `mt-*`), data rendering.
   - **Do not pursue "zero className":** Standard composition layout utilities (`grid gap-4`, `flex items-center`) are legitimate page responsibilities. Visual drift occurs only when pages invent custom colors, fonts, shadows, borders, radii, or interaction states.
   - **Primitive Appearance Ownership Contract:**
     - `<Button>` and `<IconButton>` completely own visual styling (background, border, radius, height, padding, gap, typography, hover, active, focus states). Pages compose via `intent` and `size`. Controls use compact 10px `rounded-control` geometry with canonical primitive elevation (primary uses `shadow`, secondary/danger/subtle use `shadow-control`, quiet/link are flat). Enforced via a strict **Composition Allowlist**: page consumers may ONLY pass external composition layout utilities (`w-*`, `min-w-*`, `max-w-*`, `flex-1`, `shrink-0`, `self-*`, `m-*`) with responsive modifiers only (`sm:`, `md:`, `lg:`, `xl:`, `2xl:`). Arbitrary selector variants (`[&...]:`) and appearance utilities are strictly prohibited. Dynamic unanalyzable `className` expressions and JSX spread attributes (`{...props}`) fail closed. Protected identity cannot be evaded via namespace imports (`import * as ButtonUI`) or local aliases (`const ActionButton = Button`). Legacy `variant=` prop, legacy aliases, and `hero`/`default` sizes are permanently retired.
     - Overlay primitives (`DialogContent`, `DropdownMenuContent`, `DropdownMenuSubContent`, `PopoverContent`, `SheetContent`) completely own their appearance (surface, border, radius, elevation, padding) and internal positioning/safe-area styling. All 5 force `asChild={false}` and strip `asChild` + `style` props at runtime, AND `appearance-guard.mjs` enforces across `src/pages/**` AND non-owner `src/components/**` via the **Protected Primitive Consumer Guard**: `asChild` (outside explicit `asChild={false}`), consumer JSX `style={...}`, dynamic unanalyzable `className`, and JSX spread attributes (`{...props}`) fail closed across named, namespace, and local aliased imports; consumers may only pass approved sizing/overflow/margin/visibility constraints (`w-*`, `min-w-*`, `max-w-*`, `h-*`, `min-h-*`, `max-h-*`, `overflow-*`, `m-*`, `hidden`, `block`, `flex`, `inline-flex`) and use `padding="none"` instead of utility overrides. (`SheetContent side="bottom"` preserves `max(1.5rem, env(safe-area-inset-bottom))`; `index.html` intentionally omits `viewport-fit=cover` because fixed headers do not apply top/left/right safe-area insets. Headless Chromium `390x844` verifies computed `paddingBottom >= 24px`, bottom clearance `>= 24px`, and a simulated `34px` CSS `max()` probe, whereas real iOS Safari / standalone PWA hardware safe-area inset remains **Not Verified**.)
     - `<Surface>`, `<StretchedSurfaceLink>`, and registered pattern primitives (`<ChoiceCard>`, `<Stepper>`, `<BackLink>`, `<PageHeader>`, `<SectionHeader>`, `<AppPage>`, `<EmptyState>`, `<CountBadge>`, `<StatusIndicator>`, `<Metric>`, `<Notice>`, `<InteractiveRow>`, `<MarketingSection>`, `<PlanComparisonTable>`, `<WeeklyMinutesChart>`, `<ScoreZoomViewport>`, `<PracticeSessionChrome>`, `<LibraryMobileSubRail>`, `<PracticeStatCard>`, `<PracticeQuickLink>`, `<ScoreCard>`) completely own surface tones (`panel`, `canvas`, `raised`), container borders, radius, elevations (`none`, `raised`, `overlay`), and interaction/hover/motion identity. Page consumers MUST NOT pass background, border, radius, shadow, ring, hover, focus, active, transition, duration, ease, translate, or group utilities in `className`. Consumer `className` is strictly restricted to layout, grid, flex, position, and spacing composition with responsive modifiers only.
     - **A. Page Native DOM Guard (`src/pages/**`):** Raw `<button>`, `<select>`, `<textarea>`, and visible `<input>` (outside hidden file inputs and `import.meta.env.DEV && ...` simulator triggers) are banned; lowercase DOM elements and `<Link>` inside `src/pages/**` may NOT declare visual paint/surface/border/divider/radius/shadow/motion classes (`BANNED_DOM_VISUAL_BASE`), non-responsive modifiers, inline `style={{...}}`, dynamic unanalyzable `className`, or JSX spread attributes (`{...props}`). Pages compose structure and spacing; all visual treatments belong in registered Design System components.
     - **B. Protected Primitive Consumer Guard (`src/pages/**` + non-owner `src/components/**`):** Enforces composition allowlists, bans JSX `style={...}`, bans dynamic unanalyzable `className`, bans `{...props}` spreads, and enforces `Surface border`, `SegmentedControl size`, and `Notice tone` (`dashed` strictly scoped to `AddScore.jsx` and `ImportDetail.jsx`) across named imports, aliases, namespace imports, and `const` local aliases (mutable `let`/`var` aliases prohibited; no `/* ds-allow: ... */` bypass).
     - **C. Shared Component Provenance Guard (`src/components/**`):** Primitive Owners (`ui/*`, `patterns/*`, and registered provenance hosts such as `PracticeStatCard`'s `practice-stat-card-hover` `<Surface>`) are exempted from consumer restrictions solely for the primitive(s) they own (`isOwnerOfPrimitive`), while remaining bound by `COMPONENT_PROVENANCE_INDEX`, Numis/Native AST contracts, and `color-provenance-guard.mjs`.
     - **D. Typography Consumer Guard (`src/pages/**` + `src/components/**`):** `scripts/lib/typography-scanner.mjs` enforces `0` violations (`raw` including `!text-*` important modifiers and arbitrary `text-[...]` font sizes, `redundant`, `leading`, unanalyzable `dynamic`, and nested callback returns / unregistered or cyclic `className` forwarding / anonymous wrappers / consumer spreads) across `page-consumer` and `component-consumer` (including `PracticeSessionChrome.jsx`) with unified `parseDsAllowAnnotation()` node-local scoping, while auditing `primitive-owner` and `visual-mockup` separately in `audit:typography`.
     - **Browser QA Telemetry Gate (`scripts/capture-visual-qa.mjs`):** `evaluateQaTelemetry()` defaults fail-closed (`isLocalOfflineEnv: false`; never enabled by localhost alone). Offline exemptions activate ONLY under explicit `--offline-dev` or `YUEORA_QA_OFFLINE_ENV=true` on a loopback URL, and remain strictly limited to: same-origin `Document` `net::ERR_ABORTED` navigation aborts, exact `fonts.googleapis.com/css*` (`Stylesheet`) & `fonts.gstatic.com/s/*` (`Font`) failures, and per-request 1:1 correlated HTTP `404` -> single-use Base44 SDK 404 console errors across `public-settings/by-id/...`, `analytics/track/batch`, and `CreateFileSignedUrl`. All uncaught exceptions, React hook/`useRef` errors, HTTP `>=400`, Fetch/XHR/Image aborts, and stale/unbacked console errors fail closed.
     - `<SegmentedControl>`, `<SegmentedControlItem>`, `<FilterTabs>`, and `<FilterTab>` own their visual appearance, states, and shadows. Consumers may ONLY pass switcher layout composition utilities (`w-*`, `min-w-*`, `max-w-*`, `flex-1`, `flex-nowrap`, `flex-wrap`, `shrink-0`, `self-*`, `m-*`, `overflow-x-auto`, `no-scrollbar`) and valid `SegmentedControl` `size` (`"regular"` | `"compact"`).
     - Elevation belongs exclusively to `<Surface elevation="overlay|raised">` or dedicated primitives. Direct usage of `shadow-overlay` or `shadow-raised` on arbitrary `<div>` containers in `src/pages/**` is banned.
     - All appearance guardrails in Guard Domains A–C are enforced via AST analysis in `scripts/lib/appearance-guard.mjs` across all `.js`, `.jsx`, `.ts`, `.tsx` in `src/pages/**` AND non-owner `src/components/**`. Protected primitive identity is enforced order-independently across canonical named imports, import aliases, namespace member imports, and supported immutable `const` local aliases (fixed-point propagated). Mutable aliases (`let`/`var`) of protected primitives are prohibited. Comments like `/* ds-allow: ... */` are strictly prohibited from bypassing appearance or style guards.
   - **Page Native Interactive Guard & Domain Component Ownership:** Under `src/pages/**`, raw `<button>`, `<select>`, `<textarea>`, and visible `<input>` elements are strictly banned and enforced via AST analysis in `scripts/lib/appearance-guard.mjs`. Pages must compose canonical primitives (`<Button>`, `<IconButton>`, Radix/custom `<Select>`, `<NativeSelect>`, `<Textarea>`, `<Input>`, `<SearchInput>`) or dedicated domain components (`<FolderOptionRow>`, `<ReviewIssueRow>`, `<EditorToolButton>`, `<ContinuumStep>`, etc.). Only two exceptions are permitted: hidden file inputs (`type="file" className="hidden"`) for programmatic file picking via ref, and DEV QA/simulation triggers strictly gated behind `import.meta.env.DEV && (...)`.
   - **Planar & Radius Contract:** Pages MUST NOT use arbitrary radii (`rounded-[...]`) or generic Tailwind radii (`rounded`, `rounded-sm..3xl`, and directional variants). Only canonical semantic radii (`rounded-control`: 10px, `rounded-container`: 16px, `rounded-overlay`: 12px, and justified `rounded-full` for badges/pills/dots) are permitted in `src/pages/**`. Arbitrary shadows (`shadow-[...]`) and generic Tailwind shadows (`shadow-sm..2xl`) are banned in pages. Standard panels are flat by default. Overlays strictly use `shadow-overlay` or `shadow-raised`. Prefer `<Surface padding="...">` over raw container recipes.
5. **Production Auth & Product Truth Principles:**
   - **Production Auth Boundary:** Development conveniences (e.g. `?demo=true`, `loginViaDemo()`, `localStorage.yueora_demo_auth`) are strictly gated by `import.meta.env.DEV`. Production builds must never accept demo auth or fall back to demo sessions on login failure.
   - **Product Truth:** Product UI must never claim a capability that production code does not actually provide. Simulated readiness / progress must be strictly gated behind `import.meta.env.DEV`.
6. **Unified Product Grammar & Anti-Overdesign Principle:**
   - **Same product, same visual grammar.**
   - **Simple before expressive.**
   - **Consistent before distinctive.**
   - **If the standard treatment works, use it.**
   - **Semantic meaning does not automatically justify a different visual treatment.**
   - **Domain meaning does not automatically justify a new visual primitive.**
   - **A specialized content type is not automatically a specialized Design System surface.**
   - **Do not create a new surface, color, shadow, radius, card treatment, page width or component variant merely because a section is important, musical, premium, emotional, featured or memorable.**
   - **Visual differences must have functional necessity, not aesthetic preference.**
   - If two UI elements can look the same without hurting usability, they should look the same.
   - Prefer one reusable treatment over several "semantically expressive" treatments.
   - **When in doubt, use the standard panel (`surface-panel` + `border-line-subtle`).**
6. **Never expose debug / prototype simulation controls in production:**
   - Gate verification simulators behind `import.meta.env.DEV` or internal tooling.
7. Refer to `docs/design-system.md` and visit `/design-system` for interactive component examples and guidelines.
