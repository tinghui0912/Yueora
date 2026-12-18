# Yueora Design System & Frontend UI Architecture

> **Core Principle:** *Pages compose. The Design System decides appearance.*

Yueora is a **Creative Music Technology Workspace** (*"Play what you love"*). The Design System unites one shared brand foundation across three presentation systems — expressive **Brand & Marketing**, calm **Product Workspace**, and clear **Help & Knowledge** — grounded in warm off-white canvas (`#F7F7F4`), crisp white panels (`#FFFFFF`), Brand Cobalt (`#4656E8`), expressive Coral/Lilac/Mint marketing accents, Manrope display authority, Inter functional clarity, compact 10px controls, 16px cards, and accessible interaction without page-level visual drift.

---

## 1. System Layers

```text
Foundations (Tokens & CSS Variables)
↓
Semantic Tokens (Colors, Typography Roles, Control Heights, Icon Sizes, Radii, Shadows, Motion)
↓
Primitive Components (Button, IconButton, Input, Select, Field, Badge, BackLink)
↓
Yueora Semantic Components (Surface, Stepper, ChoiceCard, AppPage, PageHeader, SectionHeader)
↓
Domain Components (ScoreCard, PieceIdentity, JourneyTimeline, PracticeTransport, FollowFeedback, RepertoireGrid)
↓
Page Composition (What information appears, order, business logic, state)
```

---

## 2. Foundations & Semantic Tokens

### 2.1 Typography Scale

Repeated product hierarchy roles use semantic typography roles. Do not override a semantic typography role with conflicting manual font sizes.

- **Display Typography:** Manrope (`--font-display`, `--font-heading`) powers hero headlines, marketing chapters, workspace titles, section headings, and metric numbers.
- **Functional Typography:** Inter (`--font-body`) delivers legibility across all controls, forms, metadata, and body reading text.
- **Editorial Accent Typography:** Playfair Display (`--font-editorial`) is reserved for `.type-editorial-quote` reflective pull quotes.

| Semantic Class | Target Role | Baseline Size | Line Height | Tracking | Font Family |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `.type-hero-title` | Marketing page primary hero headline | `clamp(2.75rem, 6vw, 5rem)` | `1.03` | `-0.025em` | Manrope (800) |
| `.type-marketing-title` | Marketing chapter / section titles | `clamp(2.125rem, 4.2vw, 3.5rem)` | `1.08` | `-0.02em` | Manrope (700) |
| `.type-eyebrow` | Public and editorial overlines & chapter tags | `12px` (`0.75rem`) | `1.4` | `0.12em` | Inter (600, uppercase) |
| `.type-editorial-quote` | Philosophy, pull quotes & reflections | `clamp(1.25rem, 2vw, 1.625rem)` | `1.5` | Normal | Playfair Display (400, italic) |
| `.type-marketing-body` | Marketing lead paragraphs & introductory copy | `18px` (`1.125rem`) | `1.65` | Normal | Inter (400) |
| `.type-display` | Display headlines | `clamp(1.75rem, 3.2vw, 2.75rem)` | `1.1` | `-0.02em` | Manrope (700) |
| `.type-page-title` | Application page headings | Mobile `30px` (`1.875rem`), Desktop `36px` (`2.25rem`) | `1.2` / `1.15` | `-0.015em` | Manrope (700) |
| `.type-workspace-title` | Primary workspace route headings | `30px` (`1.875rem`) | `1.2` | `-0.015em` | Manrope (700) |
| `.type-section-title` | Major section headings | Mobile `22px` (`1.375rem`), Desktop `24px` (`1.5rem`) | `1.25–1.2` | `-0.01em` | Manrope (700) |
| `.type-panel-title` | Card, dialog & panel headings | `20px` (`1.25rem`) | `1.25` | `-0.01em` | Manrope (600) |
| `.type-subsection` | Subsections & card titles | `16px` (`1rem`) | `1.4` | Normal | Manrope (600) |
| `.type-body` | Primary reading text | `16px` (`1rem`) | `1.6` | Normal | Inter (400) |
| `.type-body-small` | Secondary UI copy & descriptions | `14px` (`0.875rem`) | `1.55` | Normal | Inter (400) |
| `.type-label` | Form labels & navigation items | `14px` (`0.875rem`) | `1.4` | Normal | Inter (500) |
| `.type-caption` | Micro-labels, step badges & editorial eyebrows | `11px` (`0.6875rem`) | `1.4` | `0.13em` | Inter (600, uppercase) |
| `.type-stat-label` | Stat card uppercase micro-headings *(DEFERRED -> local to `PracticeStatCard.jsx` in C2/C4)* | `14px` (`0.875rem`) | `1.3` | `0.05em` | Inter (500, uppercase) |
| `.type-metadata` | Timestamps, counters & helper text | `13px` (`0.8125rem`) | `1.45` | Normal | Inter (400) |
| `.type-detail` | Compact secondary descriptors & 12px UI labels | `12px` (`0.75rem`) | `1.4` | Normal | Inter (400) |
| `.type-mobile-nav` | Bottom navigation bar labels *(DEFERRED -> local to `MobileNav.jsx` in C2/C4)* | `10px` (`0.625rem`) | `1.2` | Normal | Inter (500) |
| `.type-metric` | Large reflective numbers & hours | Mobile `30px` (`1.875rem`), Desktop `32px` (`2rem`) | `1.1` | Tabular | Manrope (700) |

> [!NOTE] Caption vs. Metadata Boundary
> `.type-caption` is strictly for short uppercase micro-labels, category tags, table column headers, status badges, and overlines/eyebrows (uppercase, `0.13em` tracking). It must **never** be used for full sentences or toggle descriptions. For helper text, toggle descriptions, timestamps, and secondary explanatory sentences, always use `.type-metadata` (sentence case, natural tracking).

> [!IMPORTANT] Page Typography Ownership Contract
> **Pages compose. The Design System decides appearance.**
> - **Manrope states the music. Inter guides the work. Playfair speaks in rare editorial moments.** Manrope is reserved for headlines, titles, and metrics; Inter handles controls, reading copy, explanations, and metadata; Playfair Display is reserved for `.type-editorial-quote`.
> - All pages under `src/pages/**` must strictly consume the 20 canonical semantic `type-*` roles.
> - Raw font-size utilities (`text-xs..6xl`), raw `font-display`, raw `uppercase`, and raw tracking utilities are **banned** in page JSX and enforced by `npm run check:design-system`.
> - Rare exceptions (e.g. ambient oversized watermarks, OTP pin tracking) require an explicit, non-trivial `{/* ds-allow: <specific reason> */}` comment. Generic reasons like "marketing" or "custom" are prohibited and rejected by CI.
> - Shared domain components (e.g. `ScoreCanvas`, `VirtualKeyboard`) own domain-specific coordinate typography.

### 2.2 Color Vocabulary & Usage Contract

#### Yueora Foundations Architecture (3 Distinct Layers)

> **Yueora owns both its semantic architecture and its calibrated Foundations tokens, inspired by NumisCollection.**
>
> Yueora owns: calibrated WCAG AA physical colors (`src/index.css`), semantic token names, component APIs, primitive ownership, semantic patterns, domain components, page composition rules, accessibility semantics, guardrails, docs, and test architecture.
> NumisCollection (`efd2af4c5c1f8a2955b5c2c6d358cc9ecc3ec79c`) serves as our structural heritage reference for elevation recipes, surface warmth, and interaction feel — without requiring pixel parity or preserving below-AA frozen colors.
>
> **WCAG 2.1 AA Contrast Baseline:** Primary CTA (`brand-foreground` `#FFFFFF` on `brand` `#4656E8` rest & `brand/90` hover), tertiary ink (`--ink-tertiary` `223 12% 45%` on panel & canvas), accent surfaces (`coral`, `lilac`, `mint` with dark ink), destructive CTA (`--danger` `353 52% 50%`), and interactive UI control boundaries (`--line-control` `222 13% 52%`, `--control-track` `222 13% 49%`) all meet WCAG 2.1 AA (`>= 4.5:1` text / `>= 3.0:1` UI; 24 verified pairs in `check-design-system.mjs`).
>
> **Dark Mode Policy:** Dark mode is NOT a production feature in Yueora V2. No dormant promises or dark-mode-specific overrides exist.
>
> **Page Native Interactive Guard:** Under `src/pages/**`, raw `<button>`, `<select>`, `<textarea>`, and visible `<input>` elements are strictly banned. Pages compose canonical primitives and domain components.
>
> **Historical Numis Reference Policy:** NumisCollection (`efd2af4c5c1f8a2955b5c2c6d358cc9ecc3ec79c`, read-only fixtures under `scripts/fixtures/numis-frozen/`) serves strictly as provenance & structural reference metadata. Numis historical recipes never veto valid WCAG-passing Yueora Foundations tokens, shadows, or primitive refinements.
>
> All design tokens reside directly in `src/index.css` as direct Yueora Foundations tokens (`34` semantic tokens + `19` interim compatibility aliases; `:root` `--numis-*` coupling and zero-consumer `--neutral-muted-foreground` retired in C1).

The system is organized into 3 clean layers:

1. **Yueora Foundations CSS Tokens (`src/index.css`):**
   Direct HSL values for warm off-white canvas (`--surface-canvas` `#F7F7F4`), crisp white panels (`--surface-panel` `#FFFFFF`), Brand Cobalt (`--brand` `#4656E8`), marketing accents (`--accent-coral` `#F16F63`, `--accent-lilac` `#B9A8F5`, `--accent-mint` `#A6D9C8`), dark slate ink hierarchy (`--ink-primary`, `--ink-secondary`, `--ink-tertiary`), hairline dividers (`--line-subtle`), interactive control borders/tracks (`--line-control`, `--control-track`), and semantic feedback (`--success*`, `--warning*`, `--danger*`).
2. **Component & Feedback Recipes (`src/components/ui/**`):**
   - Status / Feedback Badges: `--success*`, `--warning*`, and `--danger*` semantic tokens plus Numis-derived emerald/amber/red utility recipes where applicable.
   - Overlays: Portal overlays (`AlertDialog`, `Dialog`, `Drawer`, `Sheet`) use `bg-black/80` backdrop.
   - SegmentedControl: Shared track (`bg-neutral-muted rounded-overlay p-1 select-none`), active card (`bg-surface-panel text-ink-primary shadow rounded-control`), and inactive text (`text-ink-tertiary hover:text-ink-primary transition-colors`) in two strictly bounded densities:
     - `size="regular"` (default): `min-h-control-md gap-2 px-4 py-2 text-sm [&_svg]:icon-sm` (44px track, 36px item, 16px/8px padding, 14px/500 label, 16px icon).
     - `size="compact"`: `min-h-6 gap-1.5 px-3 py-1 text-xs [&_svg]:icon-xs` (32px track, 24px item, 12px/4px padding, 12px/500 label, 14px icon).
   - StatCard Hover (Surface interactive): `border border-line-subtle/50 hover:border-brand/30 transition-all duration-300 hover:shadow-lg hover:shadow-brand/5` (flat at rest, zero resting shadow, no translate/lift).
   - ItemCard Hover (ScoreCard): `group bg-surface-panel rounded-container border border-line-subtle/50 hover:border-brand/40 transition-all duration-300 hover:shadow-xl hover:shadow-brand/5` (runtime parity: `transform: none` / zero vertical lift).
   - Dashboard Resting Content Panel (Surface tone="panel"): `bg-surface-panel rounded-container border border-line-subtle/50` (flat at rest, zero resting shadow).
3. **Yueora Semantic Aliases & Domain Abstractions:**
   - 3 Canonical Surfaces: `surface-canvas`, `surface-panel`, `surface-raised`.
   - Text Hierarchy: `ink-primary`, `ink-secondary`, `ink-tertiary`.
   - Brand & Interaction: `brand`, `brand-foreground`, `brand-soft`, `brand-soft-foreground`.
   - Domain Practice Roles: `practice-current` (`var(--brand)`), `practice-resyncing` (`var(--brand)`), `practice-following` (`var(--success)`), `practice-correct` (`var(--success)`). (`practice-waiting` & `practice-error` retired cleanly onto `ink-secondary` and `danger`).

#### Canonical Roles:

- **Ink (Text):**
  - `text-ink-primary`: Deep ink slate (`224 32% 17%`, `#1E2538`). Main titles, buttons, and high-emphasis reading copy.
  - `text-ink-secondary`: Cool slate secondary descriptions, timestamps, and labels (`224 12% 43%`).
  - `text-ink-tertiary`: Readable muted copy and metadata (`223 12% 45%`, WCAG AA `>= 4.5:1`).
  - `text-ink-subtle`: Strictly non-textual dividers and subtle glyphs.
- **General UI Surfaces (3 Canonical Surfaces):**
  - `bg-surface-canvas`: Global secondary & subtle backdrop canvas — crisp cool mist (`#F7F9FA` / `200 23% 97.5%`, aligned with Margin's muted surface).
  - `bg-surface-panel`: Clean white functional container surface (`#FFFFFF` / `0 0% 100%`) for primary nav sidebar, dialogs, cards, forms, inputs, resume modules, list panels, pricing cards, and musical notation containers. Flat by default (NO `shadow-xs`). Musical notation is domain content and uses this standard panel.
  - `bg-surface-raised`: Elevated overlay surface (menus, popovers, floating toolbars) with `shadow-overlay` or `shadow-raised`.
- **Secondary Navigation Shell (Implementation Detail):**
  - `bg-surface-subrail`, `border-line-subrail`: Distinct secondary navigation rail surface (`210 30% 96%`, `#F2F5F8`) and border for collection/folder exploration.
- **Lines & Borders:**
  - `border-line-subtle`: Cool quiet structural dividers and panel borders (`214 20% 91%`).
  - `border-line-strong`: Stronger borders for unfocused controls, switches, checkboxes (`var(--line-control)`).
  - `border-line-subrail`: Distinctive divider for secondary navigation rails.
  - `border-line-control`: Accessible UI border for interactive controls (`222 13% 52%`, `>= 3.0:1`).
- **Brand & Active States:**
  - `bg-brand`: Yueora Brand Cobalt (`#4656E8` / `234 78% 59%`) for primary CTA buttons, brand accent, focus rings, and active cues.
  - `text-brand-foreground`: Pure white text on primary CTA buttons (`hsl(0 0% 100%)` / `rgb(255, 255, 255)`).
  - `bg-brand-soft`: Soft cobalt wash (`233 100% 97%`) for compact selection.
  - `text-brand-soft-foreground`: Deep cobalt ink on `brand-soft` (`234 50% 37%`).
  - `bg-nav-active`: Opacity-based active navigation background (`hsl(var(--brand) / 0.1)`).
- **Marketing Accents (Public Marketing Components Only):**
  - `--accent-coral` (`5 84% 67%` / `#F16F63`), `--accent-lilac` (`253 79% 81%` / `#B9A8F5`), `--accent-mint` (`160 40% 75%` / `#A6D9C8`).
- **Neutral Quiet & Hover:**
  - `bg-neutral-muted`: Cool soft neutral (`210 25% 96%`) for passive badges, tab tracks, progress backgrounds.
  - `bg-neutral-hover`: Soft cool neutral hover state (`214 28% 93%`) for general interactive items, navigation links, and dropdown items.
- **Navigation Active Contract:**
  - Inactive: `text-ink-secondary hover:bg-neutral-hover hover:text-ink-primary`
  - Active: `bg-nav-active font-medium text-brand` with subtle `text-brand` icon cue (NO shadow).
- **Semantic Feedback:**
  - `text-success` / `bg-success` / `bg-success-soft`: Deep forest green (`158 62% 30%` / soft `158 42% 94%`) for positive musical confirmation.
  - `text-warning` / `bg-warning` / `bg-warning-soft`: Deep ochre amber (`30 79% 36%` / soft `34 75% 94%`) for pending or verification notices.
  - `text-danger` / `bg-danger`: Calibrated alert crimson (`353 52% 50%`).

#### Color Usage Matrix:

| UI Context | Default Surface | Hover Surface | Active / Selected | Border | Text |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Primary Button** | `bg-brand` | `hover:bg-brand/90` | `hover:bg-brand/90` | `border-transparent` | `text-brand-foreground` |
| **Secondary Button** | `bg-surface-panel` | `hover:bg-brand-soft` | `bg-neutral-muted` | `border-line-subtle` / `hover:border-brand/40` | `text-ink-primary` |
| **Quiet Button** | `transparent` | `hover:bg-brand-soft` | `bg-neutral-muted` | `border-transparent` | `hover:text-ink-primary` |
| **Danger Button** | `bg-danger` | `hover:bg-danger/90` | `bg-danger` | `border-transparent` | `text-danger-foreground` |
| **Dropdown Item** | `transparent` | `bg-neutral-hover` | `bg-neutral-muted` | `none` | `text-ink-primary` |
| **Tab Trigger** | `transparent` | `bg-neutral-hover` | `bg-surface-panel` | `none` | `text-ink-primary` |
| **Filter Pill (Compact)** | `transparent` | `bg-neutral-hover` | `bg-brand-soft` | `border-line-subtle` | `text-brand-soft-foreground` |
| **ChoiceCard (Large)** | `bg-surface-panel` | `bg-neutral-hover` | `bg-neutral-hover` | `border-brand` | `text-ink-primary` |
| **Standard Content Panel (Surface tone="panel")** | `bg-surface-panel` | — (flat at rest) | `border-brand` | `hover:border-brand/30` (if interactive) | `text-ink-primary` |
| **ScoreCard (ItemCard-derived)** | `bg-surface-panel` | `hover:border-brand/40` (`transform: none`) | `border-brand` (`ring-2`) | `hover:border-brand/40` | `text-ink-primary` (`group-hover:text-brand`) |
| **Form Input / Select / Textarea** | `bg-surface-panel` (36px field) | `hover:border-ink-tertiary` | `focus-visible:ring-1 focus-visible:ring-brand focus-visible:border-brand` | `border-line-control` (`hasError`: `border-danger`) | `text-ink-primary` |
| **Switch / Checkbox / Radio** | `--control-track` / `transparent` | `border-brand` / track hover | `focus-visible:ring-brand` | `bg-brand` / `border-brand` | `text-brand-foreground` / `text-brand` |
| **Neutral Badge** | `bg-neutral-muted` | — | — | `border-transparent` | `text-ink-secondary` |
| **Selected Badge (Compact)**| `bg-brand-soft` | — | — | `border-transparent` | `text-brand-soft-foreground` |

#### Yueora Direct Foundations Layer (C1):

Physical HSL definitions reside directly in `src/index.css` (Pages and domain components compose semantic tokens rather than consuming raw CSS variables).

| Semantic Role Token | Canonical HSL Value | Visual & Accessibility Role |
| :--- | :--- | :--- |
| `--surface-canvas` | `200 23% 97.5%` | Crisp cool mist secondary surface `#F7F9FA` |
| `--ink-primary` | `224 32% 17%` | Primary deep ink slate `#1E2538` |
| `--surface-panel`, `--surface-raised` | `0 0% 100%` | Crisp white content & raised surface `#FFFFFF` |
| `--brand` | `234 78% 59%` | Primary Brand Cobalt `#4656E8` |
| `--brand-foreground` | `0 0% 100%` | Pure white CTA foreground `#FFFFFF` |
| `--ink-secondary` | `224 12% 43%` | Secondary slate ink |
| `--neutral-muted` | `210 25% 96%` | Passive surface / segmented track |
| `--ink-tertiary` | `223 12% 45%` | Muted tertiary ink (WCAG AA `>= 4.5:1` on panel & canvas) |
| `--brand-soft` | `233 100% 97%` | Soft cobalt selection wash |
| `--brand-soft-foreground` | `234 50% 37%` | Deep cobalt ink on `brand-soft` |
| `--accent-coral` | `5 84% 67%` | Expressive Coral marketing accent `#F16F63` |
| `--accent-lilac` | `253 79% 81%` | Expressive Lilac marketing accent `#B9A8F5` |
| `--accent-mint` | `160 40% 75%` | Expressive Mint marketing accent `#A6D9C8` |
| `--danger` | `353 52% 50%` | Destructive CTA & error ink |
| `--line-subtle` | `214 20% 91%` | Hairline decorative container divider |
| `--line-control`, `--line-strong` | `222 13% 52%` | Interactive UI boundary (`>= 3.0:1`) |
| `--control-track` | `222 13% 49%` | Switch unchecked track (`>= 3.0:1`) |
| `--surface-subrail` | `210 30% 96%` | Collection subrail background `#F2F5F8` |
| `--neutral-hover` | `214 28% 93%` | General neutral hover tint |
| `--success` / `--success-soft` | `158 62% 30%` / `158 42% 94%` | Forest green confirmation & soft badge |
| `--warning` / `--warning-soft` | `30 79% 36%` / `34 75% 94%` | Deep ochre amber caution & soft badge |

#### Practice Domain Palette Mapping:

Practice runtime conveys musical feedback without looking like a rainbow arcade game:

| Practice Semantic Role | Mapped Foundations Token | Visual Purpose |
| :--- | :--- | :--- |
| `practice-following` | `--success` | Active listening lock on current note |
| `practice-correct` | `--success` | Accurately played note confirmation |
| `practice-resyncing` | `--brand` | Tempo drift / resyncing cursor cue |
| `practice-current` | `--brand` | Active sounding note / piano key illumination |

### 2.3 Unified Product Grammar & 3 General UI Surfaces

Authenticated application layout converges on 3 canonical surfaces with zero notation exceptions:

1. **App Canvas (`bg-surface-canvas`):** Crisp cool mist backdrop for secondary application shells and contrast strips (`hsl(200 23% 97.5%)` = `#F7F9FA`).
2. **Standard Content Panel (`bg-surface-panel`):** Universal clean container (`#FFFFFF`) with `border border-line-subtle/50` and `rounded-container` (flat by default, zero resting shadow, derived directly from NumisCollection `Dashboard.jsx:121`). All application cards, list containers, resume modules, stats, pricing cards, forms, and musical notation containers use this universal container.
3. **Floating Raised Overlays (`bg-surface-raised`):** Elevated overlay surface with `shadow-overlay` or `shadow-raised` (popovers, menus, modal dialogs, search trigger).

### 2.4 Public Visual Rhythm Contract & Composition Patterns

Public marketing and support pages are NOT required to strictly alternate neutral `canvas` and `panel` bands. Expressive sections are purposeful visual hierarchy tools paired with neutral reading bands (**color is not decoration; expressive bands mark page introductions, support moments, and conversion climaxes**). Authenticated Product Workspace pages retain the 3 canonical functional surfaces (`canvas`, `panel`, `raised`) and do NOT inherit marketing band rhythms.

Approved `<MarketingSection tone="...">` semantic roles:
- **`canvas` / `panel`:** Quiet reading, documentation bodies, article scanning, product explanations, FAQs, and `/contact` (`canvas` hero + `panel` overlap).
- **`brand` (`#4656E8`):** Primary hero statements, support climax (`Still need help?`), and conversion CTA bands (`MarketingCtaBand`).
- **`lilac` (`#B9A8F5`):** Soft welcoming support hero (`/help`), editorial philosophy emphasis, and guide discovery accents.
- **`coral` (`#F16F63`):** Warm expressive highlights and troubleshooting discovery accents.
- **`mint` (`#A6D9C8`):** Positive capability, repertoire, and account/billing discovery accents.

**Banned on full-width sections:** `bg-neutral-muted`.

#### Public Composition Patterns
- **`<PublicPageHero>`:** Standard page-level introduction composing `MarketingSection` (`canvas`, `panel`, `brand`, `lilac`, `coral`, `mint`), owning contrast-safe eyebrow/heading/copy foregrounds, `StaffRibbon` framing, centered/left/split alignments, and `compact | standard | overlap` vertical density.
- **`<MarketingOverlapPanel>`:** Bridges a hero boundary onto neutral `canvas` or `panel` reading surfaces using `<Surface tone="panel" elevation="overlay" border="subtle" radius="container">` and safe responsive negative top offsets without clipping keyboard focus rings.
- **`<MarketingCtaBand>`:** Centered full-bleed neutral conversion/support CTA band aligned with Margin's Pricing CTA (`SectionCTALayout4`), pairing a clean `canvas` (`border="t"`) section, centered `type-marketing-title` heading + brief copy, and centered `MarketingButton size="cta"` (`density="standard"` unified across `/about`, `/help`, and `/help/:slug`).
- **`<MarketingButton>`:** Dedicated spacious button primitive for Yueora's Marketing Shell (`PublicHeader`, `PublicMobileMenu`, `Landing`, `About`, `Pricing`), Help Center CTA bands (`/help`, `/help/:slug`), and Contact form CTA (`/contact`), distinct from App Shell's compact `<Button>` (`md` = `48px` / `h-12 px-6` preserving `14px` label scale; `cta` = `56px` / `h-14 px-8` matching Margin's `SectionCTA` and `Contact` proportions).
- **`<HelpSearchInput>`:** Dedicated spacious search input for HelpCenter Shell (`/help` hero), distinct from App Shell's compact `36px` form `<Input>` (`h-12 sm:h-14` = `48px` mobile / `56px` desktop, `shadow-raised`, `type-body` `16px` input text matching Margin's prominent input/CTA scale).
- **`<HelpInput>`, `<HelpSelect>`, `<HelpTextarea>`:** Dedicated spacious Contact form controls for HelpCenter Shell (`/contact`), distinct from App Shell's compact `36px` / `60px` form primitives (`48px` `h-12` single-line fields and `160px+` `min-h-40` message box with `type-body` `16px` input text matching Margin's Contact form proportions).

| Section | Content Role | Approved Tone |
| :--- | :--- | :--- |
| **Hero** | Asymmetric Product Hook ("Play what you love") | `panel` (`#FFFFFF`, with `StaffRibbon`, `coral` & `lilac` highlights) |
| **Trust Strip** | Quiet workflow credibility strip | `canvas` (`#F7F9FA`) |
| **Lifecycle** | 6-stage interactive score-to-performance continuum | `panel` (`#FFFFFF`) |
| **Practice Stand** | Interactive Phrase Following & Bento feature highlights | `canvas` (`#F7F9FA`, `coral` & `lilac` Bento accents) |
| **Repertoire** | Private score library, folders & edition Bento grid | `panel` (`#FFFFFF`, `mint` Bento accent) |
| **Preserved Takes** | Recording & private link showcase | `canvas` (`#F7F9FA`) |
| **Sanctuary Band** | Full-bleed pre-CTA trust/capability anchor (`pb-52` overlap apron) | `brand` |
| **Final CTA** | Image-free Margin-style overlapping CTA card | `panel` (`#FFFFFF` lower ground with `MarketingOverlapPanel` card overlapping Sanctuary Band) |

### 2.5 Shell Ownership & Boundary Model

Yueora separates concerns across explicit layout shells and route families:

| Shell | Route Ownership | Purpose |
| :--- | :--- | :--- |
| **`PublicShell`** | `/`, `/about`, `/pricing`, `/legal/*` | Marketing, company, pricing, and public legal pages (`LegalLayout` stays inside `PublicShell`). |
| **`HelpCenterShell`** | `/help`, `/help/:slug`, `/contact` | Knowledge base search, 3-column documentation reading, and support contact. |
| **`ExternalShell`** | `/s/:shareToken`, `/invite/:inviteToken` | Task-oriented external score sharing and invitation acceptance. |
| **`AuthShell`** | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/mfa` | Quiet, focused identity flows: account creation, password recovery, email-code verification, and TOTP sign-in challenge. |
| **`AppShell`** | `/library`, `/practice/*`, `/imports/*`, `/performances/*`, `/notifications`, `/add-score`, `/score/:scoreId`, `/score/:scoreId/setup` | Primary musician workspace with desktop sidebar, mobile bottom nav, Cmd+K search, and notifications. |
| **`SettingsShell`** | `/settings/*` | Quiet authenticated configuration shell (`Brand / Settings` + `Back to Yueora` + `UserAccountMenu`) without AppShell sidebar or mobile bottom nav. |
| **`CommercialFlowShell`** | `/plans`, `/payment/*` | Focused plan selection and checkout journeys. |
| **Fullscreen Workspaces** | `/score/:scoreId/edit`, `/score/:scoreId/practice`, `/review/:importId`, `/practice/:activityId/summary` | Intentional immersive workspaces outside persistent navigation chrome. |

Core architectural rules:
- Legal pages remain under `PublicShell`; Help Center remains under `HelpCenterShell`; share/invite remain under `ExternalShell`.
- Email verification (`/verify-email`) belongs to `AuthShell`, not `ExternalShell`.
- Settings belongs to `SettingsShell`, separate from normal `AppShell` workspace navigation.
- TOTP authenticator-app verification is the only supported two-factor authentication method; `/mfa` handles sign-in challenges only, while `/settings/security/*` owns two-factor management.

### 2.6 Canonical Control Scale & Icon Sizing

One visual decision has one owner. All interactive controls, inputs, and icon elements consume these exact dimensions:

| Size Key | Control Dimension | CSS Height Variable | Height & Min-Height Utilities | Width & Min-Width Utilities | Icon Size | Icon Utility |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `xs` | `28px` (`1.75rem`) | `--control-height-xs` | `.h-control-xs` / `.min-h-control-xs` | `.w-control-xs` / `.min-w-control-xs` | `14px` (`0.875rem`) | `.icon-xs` |
| `sm` | `32px` (`2.0rem`) | `--control-height-sm` | `.h-control-sm` / `.min-h-control-sm` | `.w-control-sm` / `.min-w-control-sm` | `16px` (`1.0rem`) | `.icon-sm` |
| `md` | `36px` (`2.25rem`) | `--control-height-md` | `.h-control-md` / `.min-h-control-md` | `.w-control-md` / `.min-w-control-md` | `18px` (`1.125rem`) | `.icon-md` |
| `lg` | `40px` (`2.5rem`) | `--control-height-lg` | `.h-control-lg` / `.min-h-control-lg` | `.w-control-lg` / `.min-w-control-lg` | `20px` (`1.25rem`) | `.icon-lg` |
| `xl` | `44px` (`2.75rem`) | `--control-height-xl` | `.h-control-xl` / `.min-h-control-xl` | `.w-control-xl` / `.min-w-control-xl` | `24px` (`1.5rem`) | `.icon-xl` |

### 2.6 Compact Geometry & Quiet Elevation Contract

- **Radius Tokens:**
  - Control radius: `--radius-control: 0.625rem` (`10px`) for inputs, selects, buttons, icon buttons, dropdown menus.
  - Container radius: `--radius-container: 1rem` (`16px`) for panels, cards, dialogs.
  - Overlay radius: `--radius-overlay: 0.75rem` (`12px`) for popovers, menus.
  - Button geometry: compact controls (`rounded-control: 10px`); primary uses `shadow`, secondary/danger/subtle use `shadow-control`, quiet/link are flat.
  - Badge geometry: compact badges (`rounded-control: 10px`).
  - **Zero Arbitrary & Generic Radii:** Arbitrary radius utilities (`rounded-[...]`) and generic Tailwind radius utilities (`rounded`, `rounded-sm..3xl`, and directional variants) are banned across all application pages in `src/pages/**`. Pages must strictly use semantic radii (`rounded-control`, `rounded-container`, `rounded-overlay`, and justified `rounded-full` for badges/pills/dots).
- **Quiet Elevation & Surface Tactility:** Controls and surfaces compose quiet elevation (`shadow-raised` / `shadow-overlay`). Standard content panels are flat by default (`surface-panel` + `border-line-subtle`). Repetitive panel patterns should compose `<Surface padding="...">`.
- **Surface Interactivity (Numis StatCard-derived):** `<Surface interactive>` provides subtle hover border and elevation (`hover:border-brand/30 hover:shadow-lg hover:shadow-brand/5 transition-all duration-300`; flat at rest, zero resting shadow, no translate/lift).
- **ScoreCard Interactivity (Numis ItemCard-derived):** `ScoreCard` matches frozen Numis `ItemCard` actual Chromium runtime behavior (`hover:border-brand/40 hover:shadow-xl hover:shadow-brand/5 transition-all duration-300`, `group-hover:text-brand` title highlight, `transform: none` / zero vertical lift due to frozen Numis `motion.div` inline `transform: none`).

---

## 3. Page Layout & Container System

Pages compose using `<AppPage size="...">` rather than arbitrary `max-w-*` strings:

| Size | Max Width | Semantic Purpose | Example Views |
| :--- | :--- | :--- | :--- |
| `compact` | `26rem` (416px) | Authentication dialogs, compact modals | Login, ResetPassword |
| `form` | `47rem` (~752px) | Multi-step wizards, focused forms, settings | AddScore, AccountSettings, Checkout |
| `standard` | `64rem` (1024px) | History lists, hub overviews, documentation | PracticeHub, PracticeHistory, Help |
| `wide` | `80rem` (1280px) | Full repertoire grids, score details | Library, ScoreDetail, Performances |
| `full` | `100%` | Immersive sheet workspaces | Editor, PracticeSession |

---

## 4. Component Primitives Guide

### 4.1 Button

Yueora enforces a contracted, single-owner Button API. **Pages compose; Button completely owns appearance.**

#### Canonical Yueora Button API
- **Geometry & Elevation:** Compact controls (`rounded-control: 10px`). Primary CTA uses `shadow`; secondary, danger, and subtle actions use `shadow-control`; quiet and link actions are flat.
- **Single Prop Contract:** Button exposes a single semantic prop: `intent`. The legacy `variant` prop and legacy aliases (`default`, `outline`, `ghost`, `destructive`) are permanently retired and banned in CI.
- **Intents:**
  - `primary`: Yueora Brand Cobalt (`#4656E8`) identity CTA with pure white text (`text-brand-foreground`: `hsl(0 0% 100%)` / `rgb(255, 255, 255)`), shadow, and `hover:bg-brand/90`.
  - `secondary`: Subtle line (`border-line-subtle`), transparent background, and `shadow-control` with hover accent. Maps 1:1 to Numis `outline`.
  - `quiet`: Subtle action with neutral hover (`hover:bg-brand-soft hover:text-brand-soft-foreground`). Maps 1:1 to Numis `ghost`.
  - `danger`: Destructive action aligned with Numis reference (`bg-danger text-danger-foreground shadow-control hover:bg-danger/90`). Maps 1:1 to Numis `destructive`.
  - `subtle`: Neutral muted action (`bg-neutral-muted`). Maps 1:1 to Numis `secondary`.
  - `link`: Inline text action with underline hover (`text-brand`). Maps 1:1 to Numis `link`.
- **Sizes (5 Canonical Tiers):** `xs` (`28px`), `sm` (`32px`), `md` (`36px`, default), `lg` (`40px`), `xl` (`44px`). Legacy `hero` (`52px`) and `default` sizes are retired; button sizes map 1:1 with the canonical control tokens `--control-height-xs..xl`.
- **Icon-Only Actions:** Dedicated primitive `<IconButton>` is used for all icon-only triggers.
- **Appearance Ownership:** Pages compose buttons via `intent` and `size`. Pages MUST NOT override button colors, borders, shadows, or radii in `className`.

| Size Key | Height Token | Typography Token | Icon Token | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `xs` | `h-control-xs` (`28px`) | `.type-caption` | `icon-xs` (`14px`) | Miniature inline action chips |
| `sm` | `h-control-sm` (`32px`) | `.type-body-small font-medium` | `icon-sm` (`16px`) | Compact secondary actions |
| `md` | `h-control-md` (`36px`) | `.type-body-small font-medium` | `icon-sm` (`16px`) | Standard buttons, dialog actions |
| `lg` | `h-control-lg` (`40px`) | `.type-body-small font-semibold`| `icon-md` (`18px`) | Large buttons, public header CTA |
| `xl` | `h-control-xl` (`44px`) | `.type-body-small font-semibold`| `icon-md` (`18px`) | Stand buttons, prominent hero actions |

```jsx
import { Button } from '@/components/ui/button';

// Primary call-to-action (brand gold)
<Button intent="primary" size="md">Save score</Button>

// Neutral secondary action
<Button intent="secondary" size="md">Cancel</Button>

// Quiet button for subtle inline actions
<Button intent="quiet" size="sm">Add page</Button>

// Destructive action
<Button intent="danger" size="md">Delete forever</Button>
```

### 4.2 IconButton

Owns touch target dimensions and child icon scaling with compact geometry (`rounded-control: 10px`):

| Variant Key | Dimensions | Icon Token |
| :--- | :--- | :--- |
| `xs` | `h-control-xs w-control-xs` (`28×28px`) | `icon-xs` (`14px`) |
| `sm` | `h-control-sm w-control-sm` (`32×32px`) | `icon-sm` (`16px`) |
| `md` | `h-control-md w-control-md` (`36×36px`) | `icon-md` (`18px`) |
| `lg` | `h-control-lg w-control-lg` (`40×40px`) | `icon-lg` (`20px`) |

```jsx
import { IconButton } from '@/components/ui/icon-button';
import { Bell, Heart, X } from 'lucide-react';

<IconButton icon={Bell} label="Notifications" tone="quiet" size="md" />
<IconButton icon={Heart} label="Favorite" tone="outline" size="md" />
<IconButton icon={X} label="Close" tone="danger" size="xs" />
```

### 4.3 BackLink

```jsx
import BackLink from '@/components/patterns/BackLink';

<BackLink to="/library" label="Back to Repertoire" />
```

### 4.4 SearchTrigger & Mobile Header Specifications

- **Topbar Height**: `56px` (`h-14`)
- **SearchTrigger**:
  - Height: `h-control-md min-h-control-md` (`36px`)
  - Width: `w-52` (`208px` laptop), `xl:w-56` (`224px` desktop), `2xl:w-60` (`240px` very wide desktop)
  - Icon: `icon-md` (`18px`)
  - Shortcut badge: `.type-caption`
- **Notification Utility**: `IconButton size="md"` (`36×36px` target, `icon-md` / `18px`)
- **Help Utility**: `IconButton size="md"` (`36×36px` target, `icon-md` / `18px`)
- **Account Trigger**: `h-control-md` (`36px` touch height), `32×32px` avatar, `icon-sm` (`16px`) ChevronDown

### 4.5 Form Field, Input & Select

Inputs, Textareas, Selects (`NativeSelect` / Radix `Select`), Switches, Checkboxes, and RadioGroups share one calibrated Foundations interactive grammar (`border-line-control`, `bg-surface-panel`, `shadow-control`, `focus-visible:ring-1 focus-visible:ring-brand`, `border-danger` + `aria-invalid` error state, `disabled:opacity-50 disabled:cursor-not-allowed`):

- **`Input`, `NativeSelect`, `SelectTrigger`**: `44px` (`h-control-xl`) on mobile (`< 768px`) and `36px` (`md:h-control-md`) on desktop (`>= 768px`) with `rounded-control` (`10px`) and `.type-body-small`.
- **`SelectItem`**: `44px` minimum height (`min-h-control-xl`) on mobile and compact `34px` (`md:min-h-0 md:py-1.5`) on desktop with neutral focus highlight (`bg-neutral-hover`) and `text-brand` indicator.
- **`Textarea`**: `min-h-[60px]` multi-line field (`>= 44px` on all viewports) supporting `hasError` and `aria-invalid`.
- **`Switch`**: Visual `36×20px` track (`bg-control-track` unchecked, `bg-brand` checked, `bg-surface-canvas` thumb) across desktop & mobile; mobile expands centered `::after` hit target to `44×44px` (`md:after:hidden`).
- **`Checkbox` / `RadioGroupItem` Touch Contract & Ownership Boundary:**
  - The **`Checkbox` / `RadioGroupItem` primitive** owns strictly visual appearance (`16×16px` box/circle, `border-line-control` unchecked, `bg-brand`/`border-brand` checked, plus bounded `24×24px` `after:-inset-1 md:after:hidden` mobile core hit guard so adjacent stacked controls never overlap). **`24×24px` does NOT satisfy the `44×44px` mobile interactive target requirement on its own.**
  - The **wrapping `<label>` or composite interactive row container** owns the full clickable target (`min-h-11 md:min-h-0` / `>= 44×44px` interactive target on mobile).
  - Pages and composite containers MUST NOT override primitive visuals (`border-*`, `bg-*`, `rounded-*`, `shadow-*`).
  - **Explicit C3 / C4 Call-Site TODOs (Deferred from Batch 1; NOT yet migrated):**
    - `src/components/performances/PerformanceSharing.jsx` (`52–59` `<RadioGroupItem>` inside compact `<label>` & `68–71` `<Checkbox>` inside `px-4 py-3` row) -> **C3**: add `min-h-11 md:min-h-0` on `<label>` options / verify row mobile touch height >= `44px` + clean association.
    - `src/pages/Library.jsx` (`344` favorites `<Checkbox>` inside compact `<label>`, `505` list-row standalone `<Checkbox>`) -> **C4**: wrap/expand interactive target container to `>= 44×44px` on mobile without colliding with row link navigation.
    - `src/components/library/ScoreCard.jsx` (`68–74` card-corner selection `<Checkbox>` next to favorite star) -> **C3**: implement dedicated `>= 44×44px` non-overlapping card selection hit wrapper/mode on mobile without crowding the favorite badge.
    - `src/pages/DesignSystemPreview.jsx` (`383–416` compact `<Checkbox>` / `<RadioGroupItem>` specimen `<label>` items) and any other unlabeled or compact wrapper call sites -> **C4 / C3 audit**: enforce `min-h-11 md:min-h-0` clickable label row (`>= 44px` mobile target) across every form/setting usage.

```jsx
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/select';

<Field
  label="Piece Title"
  htmlFor="title"
  required
  error={errors.title}
  description="As written on your original sheet music."
>
  <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} hasError={Boolean(errors.title)} />
</Field>

<Field label="Collection" htmlFor="folder">
  <NativeSelect id="folder" value={folder} onChange={(e) => setFolder(e.target.value)}>
    <option value="">No folder</option>
    {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
  </NativeSelect>
</Field>
```

### 4.6 Flow Components: Stepper & ChoiceCard

- `<Stepper>`: Step completion checkmark consumes `icon-xs` (`14px`), label consumes `.type-label`.
- `<ChoiceCard>`: Icon badge container consumes `h-control-md w-control-md` (`36×36px`) with `icon-md` (`18px`).

```jsx
import { Stepper } from '@/components/patterns/Stepper';
import { ChoiceCard } from '@/components/patterns/ChoiceCard';
import { Upload } from 'lucide-react';

<Stepper
  current={step}
  steps={['Source', 'Files', 'Details', 'Confirm']}
  onStepClick={(s) => setStep(s)}
/>

<ChoiceCard
  icon={Upload}
  title="Upload PDF"
  description="One or more pages from your device"
  selected={source === 'pdf'}
  onClick={() => setSource('pdf')}
/>
```

### 4.6b Switchers & Filter Controls (`SegmentedControl` vs `FilterTabs`)

- **`<SegmentedControl size="regular|compact">` (2 Densities Only):**
  - `size="regular"` (default, Numis `Estimation.jsx` parity): 44px container height, 36px item height (`px-4 py-2`), 14px medium text, 16px icon (`icon-sm`). Used for primary top-level view switches, pricing interval switches, and workspace mode switches (`Performances`, `Pricing`, `Editor`).
  - `size="compact"` (Numis `Dashboard.jsx` parity): 32px container height, 24px item height (`px-3 py-1`), 12px medium text, 14px icon (`icon-xs`). Used for dense toolbar/settings inline switches (`Library` Grid/List, `PreferencesSettings` Page fit).
  - Both share exact frozen Numis track/active/inactive/shadow/transition tokens. Invalid `size` throws synchronously at runtime and is statically blocked by `appearance-guard.mjs`. No 3rd size exists.
- **`<FilterTabs>` / `<FilterTab>` (Independent Filter Pills):**
  - Dedicated to non-segmented collection, media, notification, and category filtering (`Notifications`, `Imports`, `Performances` level-2 media filter, `Library` mobile/filter popover, `Help`).
  - Uses compact selection grammar (`bg-brand-soft text-brand-soft-foreground`) and does NOT count as a 3rd `SegmentedControl` density.
- **Exclusions & Selection Boundary:** Navigation (`Sidebar`, `FoldersPopover`, `Settings` sub-nav `<NavLink>`, `PublicHeader`, `BackLink`) belongs to the navigation system (`bg-nav-active text-brand`), not the switcher system. Pages choose between Regular SegmentedControl, Compact SegmentedControl, and `FilterTabs` by interaction semantics while obeying frozen Numis visual truth.

### 4.7 Surfaces: Surface

- Use `<Surface tone="panel">` for general application containers, dialogs, summaries, score workspaces, and cards (flat by default, zero resting shadow, derived directly from Numis `Dashboard.jsx:121`; use `elevation="raised"` or `elevation="overlay"` only when contextual elevation is required).
- `<Surface interactive>` (derived from Numis StatCard): `hover:border-brand/30 hover:shadow-lg hover:shadow-brand/5 transition-all duration-300` (flat at rest, zero resting shadow, no translate/lift).
- `ScoreCard` (derived from Numis ItemCard): `hover:border-brand/40 hover:shadow-xl hover:shadow-brand/5 transition-all duration-300` (zero vertical lift `transform: none`, matching frozen Numis `motion.div` runtime behavior).
- **Two Authorized Design Sources Governance:** Every active component in `src/components/**` is registered in `COMPONENT_PROVENANCE_INDEX` under either `numis-reference` (`51` recipes with runtime + source parity against `58` checked-in frozen NumisCollection fixtures and live Dual-Runtime Harness `scripts/harness/`) or `yueora-native` (`22` recipes in `YUEORA_NATIVE_RECIPES` with independent frozen `sourceSearch`, `rationale`, `intendedUsage`, structured 7-part `specs`, AST token/style/dynamic-class enforcement, `allowedOwners`, and `previewAnchor` specimens). (`73` authorized recipes across `131` registered components at `100%` coverage.)
- **Surface `border` & `Badge` & `Notice` Converged APIs:**
  - `<Surface border>` strictly accepts `'subtle' | 'brand' | 'none'` (boolean `border={false}` compatibility is permanently retired).
  - `<Badge>` exposes strictly 4 distinct zero-duplicate visual `variant`s (`'default'`, `'secondary'`, `'destructive'`, `'outline'`) plus 3 `shape`s (`'default'`, `'pill'`, `'counter'`); `<StatusIndicator>` and `<CountBadge>` delegate pill/counter chrome via `shape`.
  - `<Notice>` exposes strictly 4 distinct tones (`'neutral'`, `'muted'`, `'dashed'`, `'danger'`), with `'dashed'` scoped specifically to the `ImportDetail` static upload/replace placeholder banner and the `AddScore` optical camera viewfinder alignment guide (enforced fail-closed by `appearance-guard.mjs`).
- Musical notation is domain content and renders within the standard `Surface` container.
- **Do not** wrap every trivial element in a card. Let whitespace separate content naturally.

### 4.8 Primitive Appearance Ownership Contract

> **One visual decision has one owner. Primitives own appearance; pages own composition.**

1. **Button & IconButton Ownership:**
   - `<Button>` and `<IconButton>` completely own visual styling (background, border, radius, height, padding, gap, typography, hover, active, focus states).
   - Enforced via a strict **Composition Allowlist**: page consumers may ONLY pass external composition layout utilities (`w-*`, `min-w-*`, `max-w-*`, `flex-1`, `shrink-0`, `self-*`, `m-*`) with responsive modifiers only (`sm:`, `md:`, `lg:`, `xl:`, `2xl:`).
   - Arbitrary selector variants (`[&>svg]:`, `[&_svg]:`, `[&>*]:`) and non-composition utilities (e.g. `bg-*`, `text-*`, `border-*`, `shadow-*`, `ring-*`, `font-*`, `opacity-*`, `backdrop-*`, `animate-*`) are banned.
   - Dynamic or unanalyzable `className` expressions and JSX spread attributes (`{...props}`) on Button or IconButton are prohibited and fail closed across named, namespace, and local variable aliasing patterns.

2. **Overlay Primitive Ownership (`DialogContent`, `DropdownMenuContent`, `DropdownMenuSubContent`, `PopoverContent`, `SheetContent`):**
   - Each overlay primitive owns its exact frozen Numis-derived visual surface (`DialogContent`: `bg-surface-canvas border-line-subtle shadow-lg sm:rounded-dialog`; `PopoverContent`: `bg-surface-raised border-line-subtle rounded-md shadow-md`; `DropdownMenuContent`: `bg-surface-panel border-line-subtle/50 rounded-menu shadow-md`; `DropdownMenuSubContent`: `bg-surface-panel border-line-subtle/50 rounded-menu shadow-lg`; `SheetContent`: `bg-surface-raised border-line-subtle shadow-overlay duration-base`).
   - All 5 overlay components omit `asChild` and `style` from consumer prop contracts, strip them at runtime, and force `asChild={false}` on Radix Content primitives (`SheetContent side="bottom"` preserves `paddingBottom: max(1.5rem, env(safe-area-inset-bottom))`; `index.html` keeps standard `width=device-width, initial-scale=1.0` without `viewport-fit=cover` because fixed headers do not handle top/side insets. In QA, `390x844` headless Chromium verifies live `paddingBottom >= 24px`, `bottomClearance >= 24px`, and a clearly labeled simulated non-zero `34px` CSS `max()` probe, whereas real iOS Safari / standalone PWA hardware safe-area inset verification remains **Not Verified**).
   - Enforced across both `src/pages/**` AND non-owner `src/components/**` via the **Protected Primitive Consumer Guard**: truthy/shorthand/dynamic `asChild` (anything other than explicit `asChild={false}`), JSX `style={...}` (inline object literals, variables, conditionals, or dynamic expressions), dynamic unanalyzable `className`, and JSX spread attributes (`{...props}`) on all 5 overlay primitives fail closed across named, namespace, and local variable aliases. Consumers may only pass approved sizing, overflow, margin, and visibility constraints (`w-*`, `min-w-*`, `max-w-*`, `h-*`, `min-h-*`, `max-h-*`, `overflow-*`, `m-*`, `hidden`, `block`, `flex`, `inline-flex`) with responsive modifiers only, and use explicit props such as `padding="none"` instead of utility overrides.

3. **Surface, Notice & Registered Pattern Ownership (`<Surface>`, `<Notice>`, etc.):**
   - `<Surface>` completely owns surface tones (`panel`, `canvas`, `raised`), container border (`subtle | brand | none`), radius (`container | control | none`), elevations (`none`, `raised`, `overlay`), and interaction/hover/motion identity. Boolean `border` props are retired and fail closed.
   - `<Notice>` owns `neutral | muted | dashed | danger`, with `tone="dashed"` strictly limited to `AddScore.jsx` and `ImportDetail.jsx`.
   - Page and non-owner shared component consumers MUST NOT pass background, border, radius, shadow, ring, hover, focus, active, transition, duration, ease, translate, or group utilities in `className`, nor `style={...}` or `{...props}` spread props. Consumer `className` is strictly restricted to layout, grid, flex, position, and spacing composition with responsive modifiers only.

4. **Elevation Ownership (`shadow-overlay`, `shadow-raised`):**
   - Direct usage of `shadow-overlay` or `shadow-raised` on arbitrary `<div>` or layout elements in `src/pages/**` is banned.
   - Elevation belongs exclusively to canonical overlay primitives or `<Surface elevation="overlay|raised">`.

### 4.9 Four Independent Guard Domains

1. **A. Page Native DOM Guard (`src/pages/**`):**
   - Bans raw `<button>`, `<select>`, `<textarea>`, and visible `<input>` in `src/pages/**` (except hidden `type="file"` inputs and `import.meta.env.DEV && ...` simulator triggers).
   - Bans visual paint/surface/border/divider/radius/shadow/motion classes (`BANNED_DOM_VISUAL_BASE`), non-responsive interaction modifiers, inline `style={{...}}`, dynamic unanalyzable `className`, and `{...props}` spreads on lowercase DOM elements and `<Link>` in `src/pages/**`.

2. **B. Protected Primitive Consumer Guard (`src/pages/**` + non-owner `src/components/**`):**
   - Enforced by `scripts/lib/appearance-guard.mjs` across all protected primitives (`Button`, `IconButton`, `DialogContent`, `DropdownMenuContent`, `DropdownMenuSubContent`, `PopoverContent`, `SheetContent`, `SegmentedControl`, `SegmentedControlItem`, `FilterTabs`, `FilterTab`, `Surface`, `Badge`, `Notice`, and registered patterns).
   - Enforces composition allowlists, bans overlay `asChild` (anything except explicit `asChild={false}`), bans JSX `style={...}`, bans dynamic `className`, bans `{...props}` spreads, validates `Surface border` (`subtle | brand | none`), `SegmentedControl size` (`regular | compact`), and `Notice tone` (`neutral | muted | dashed | danger`, with `dashed` consumer scope strictly limited to `AddScore.jsx` and `ImportDetail.jsx`) across named, namespace, and `const` local aliases without `ds-allow` bypass.

3. **C. Shared Component Provenance Guard (`src/components/**`):**
   - Canonical Primitive Owners (`src/components/ui/*`, `src/components/patterns/*`) and explicitly registered provenance hosts (such as `PracticeStatCard` owning `practice-stat-card-hover` on `<Surface>`) are exempted from consumer class restrictions solely for the primitive(s) they own (`isOwnerOfPrimitive`).
   - All shared component implementations remain governed by `COMPONENT_PROVENANCE_INDEX`, frozen Numis reference recipes, `yueora-native-provenance.mjs` AST specs, and `color-provenance-guard.mjs` (`142` registered components, `74` authorized recipes: `51` `numis-reference`, `23` `yueora-native`).
   - **Governance Boundary Separation:** Typography Scopes (`classifyTypographyScope`), Primitive Owners (per-primitive consumer exemption in `appearance-guard.mjs` and `PRIMITIVE_TYPOGRAPHY_OWNERS`), and Component Provenance (`COMPONENT_PROVENANCE_INDEX`) are independent governance layers; reusable business components such as `PracticeSessionChrome.jsx` are strictly `component-consumer` in typography and NOT Primitive Owners.

4. **D. Typography Consumer Guard (`src/pages/**` + `src/components/**`):**
   - Audited and classified by `scripts/lib/typography-scanner.mjs` across four disjoint scopes:
     - **Page Consumer (`src/pages/**`):** Zero raw font sizes (`text-xs..7xl`, `!text-*` / `md:!text-*` important modifiers, and arbitrary `text-[...]` font sizes such as `text-[1.25rem]`, `text-[clamp(...)]`, `text-[length:var(...)]`), `font-display`, raw `uppercase`, raw `tracking-*`, redundant styles, redundant `leading-*`, or unanalyzable dynamic `className` expressions (`0` violations enforced; arbitrary colors like `text-[#C38322]` / `!text-[#C38322]` remain allowed).
     - **Shared Component Consumer (non-owner production `src/components/**`, including `PracticeSessionChrome.jsx`):** Zero raw/redundant/leading/dynamic typography violations (`0` violations enforced).
     - **Canonical Primitive Owner (`src/components/ui/{button,icon-button,badge,input,textarea,label,select,dialog,dropdown-menu,sheet,popover,tooltip,command,toggle,toast,tabs}.jsx`, `SegmentedControl.jsx`, `EmptyState.jsx`, `PracticeQuickLink.jsx`):** Owns frozen Numis/CVA base font rules; audited separately in `audit:typography`.
     - **Visual Mockup (`src/components/visuals/**`, `src/components/brand/**`):** Miniature/illustrative mockup artboard text; audited separately in `audit:typography`.
   - Traces `cva()` (`base`, `variants`, `compoundVariants`), `cn()`/`clsx()`, `ObjectExpression`, `ConditionalExpression`/`LogicalExpression`, `TemplateLiteral` (flagging adjacent `${...}` interpolations), `ArrowFunctionExpression`/function callbacks (recursively traversing nested `if/else`, `switch/case`, `try/catch/finally`, loop/block returns without crossing into inner functions), parameter defaults (`AssignmentPattern`), exact full repo-relative path (`normalizeRepoRelativePath`) + exact per-component `REGISTERED_EXTERNAL_CLASSNAME_APIS` entries (zero path-suffix matches, zero wildcards, zero `anonymous` matching, no directory-level trust), unregistered exported wrapper fail-closed boundary (`exportedBindings`), DFS cycle state machine (`unvisited`/`visiting`/`verified`/`failed`) in `verifyForwardedClassName` (failing closed on cycles while preserving verified private non-recursive DAG wrappers), capitalized JSX spreads (permitting ONLY className-stripped rest spreads inside registered external wrapper APIs), and multi-hop `const` bindings. Dynamic or ambiguous tokens (`text-[${size}]`) fail closed.
   - `parseDsAllowAnnotation()` unifies authorization across `typography-scanner.mjs`, `findElementDsAllow`, `hasDirectNodeDsAllow`, `check-design-system.mjs`, and `audit-typography.mjs`: missing, empty, or trivial reasons (`marketing`, `custom`, `test`, `override`, `looks better`) fail everywhere, and comments remain strictly scoped to the single target element or individual CVA entry (no parent, same-line second-tag, sibling, or file-top exemption).

4. **Elevation & Switcher Ownership (`shadow-overlay`, `shadow-raised`, `SegmentedControl`, `FilterTabs`):**
   - Direct usage of `shadow-overlay` or `shadow-raised` on arbitrary `<div>` or layout elements in `src/pages/**` is banned; elevation belongs exclusively to canonical overlay primitives or `<Surface elevation="overlay|raised">`.
   - `<SegmentedControl>`, `<SegmentedControlItem>`, `<FilterTabs>`, and `<FilterTab>` own their visual appearance, states, and shadows. Consumers may ONLY pass switcher layout composition utilities (`w-*`, `min-w-*`, `max-w-*`, `flex-1`, `flex-nowrap`, `flex-wrap`, `shrink-0`, `self-*`, `m-*`, `overflow-x-auto`, `no-scrollbar`) and valid `SegmentedControl` `size` (`"regular"` | `"compact"`). Dynamic unanalyzable values and spread props fail closed.

---

5. **Switcher Ownership (`SegmentedControl`, `SegmentedControlItem`, `FilterTabs`, `FilterTab`):**
   - Switcher primitives own background, active card shadow, padding, typography, radius, and transition states.
   - Page consumers may ONLY pass layout composition utilities (`w-*`, `min-w-*`, `max-w-*`, `flex-1`, `flex-nowrap`, `flex-wrap`, `shrink-0`, `self-*`, `m-*`, `overflow-x-auto`, `no-scrollbar`) and valid `SegmentedControl` `size` (`"regular"` | `"compact"`). Dynamic unanalyzable values and spread props fail closed.

6. **Page-Level Visual Invention, Inline Style, Dynamic Class & Spread Guard (`src/pages/**`):**
   - Lowercase DOM elements and `<Link>` inside `src/pages/**` must NOT declare paint, surface, border, divider, radius, shadow, or motion classes (`BANNED_DOM_VISUAL_BASE`) or non-responsive interaction modifiers (`hover:`, `focus:`, `active:`, etc.).
   - Inline `style={{...}}`, dynamic/unanalyzable `className` expressions, and JSX spread attributes (`{...props}`) on page DOM elements and `<Link>` fail closed in `scripts/lib/appearance-guard.mjs`. Pages own strictly layout grids, flex, alignment, and local spacing; visual treatments reside in registered components (`Notice`, `InteractiveRow`, `Surface`, `MarketingSection`, `PlanComparisonTable`, `WeeklyMinutesChart`, `ScoreZoomViewport`, `PracticeSessionChrome`, `FoldersPopover`, etc.).

## 5. Verification & Automated Guardrails

To verify Design System compliance:

```bash
# Automated Design System linter & token integrity validator (AST appearance guard)
npm run check:design-system

# Guardrail AST regression test suite (negative + positive production-guard fixtures; executed in CI)
npm run test:design-system-guardrails

# Dual-Runtime Visual Parity, fail-closed CDP telemetry gate (default isLocalOfflineEnv=false; --offline-dev or YUEORA_QA_OFFLINE_ENV=true required on loopback to allowlist same-origin Document navigation aborts, fonts.googleapis.com/css* / fonts.gstatic.com/s/* font requests, exact Base44 offline 404 endpoints, and Base44 404 console logs ONLY when paired with matching requestId + exact url within 5s; uncorrelatable CDP logs stay blocking), & screenshot verification
# Note: SheetContent mobile 390x844 verifies computed paddingBottom >= 24px, bottom clearance >= 24px, and a simulated 34px CSS max() probe; real iOS Safari/PWA hardware inset remains Not Verified (headless Chromium env(safe-area-inset-bottom) = 0px)
npm run capture:shots

# Codebase ESLint verification
npm run lint

# TypeScript / JSDoc typecheck
npm run typecheck

# Production build check
npm run build
```

The Design System interactive preview is accessible in development mode at `/design-system` (strictly gated behind `import.meta.env.DEV`).

---

## 6. Architecture Freeze Policy

The Yueora Design System architecture is **formally frozen**.

- **No New Layers or Paradigms:** The 6-tier architecture (Foundations → Semantic Tokens → Primitives → Yueora Patterns → Domain Components → Page Composition) is locked.
- **No Token Sprawl:** Do not introduce new color tokens, arbitrary surfaces, or redundant semantic variants. Reuse existing tokens.
- **Planar Panel Standard:** Standard panels and content containers are flat by default (`bg-surface-panel border-line-subtle rounded-container`). Ordinary content panels, list views, score stands, and settings forms must not add `shadow-xs`.
- **Navigation vs Segmented Controls:** Navigation items use canonical active navigation styling (`bg-nav-active font-medium text-brand` with `text-brand` icon and zero drop shadow), whereas `SegmentedControl` (`regular` and `compact`) replicates Numis switcher truth (`bg-neutral-muted` track with raised `bg-surface-panel text-ink-primary shadow` active item).
- **Zero Domain Surface Exceptions:** Sheet music and musical notation are domain content types, not separate Design System surfaces. All score rendering uses standard `surface-panel`.
- **Pages Compose:** Future feature development and page additions must compose existing primitives and semantic tokens rather than inventing page-level visual styles.
