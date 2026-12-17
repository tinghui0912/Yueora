import { useState } from 'react';
import {
  Upload,
  FileMusic,
  Bell,
  Heart,
  Plus,
  Sparkles,
  Music,
} from 'lucide-react';
import { AppPage } from '@/components/patterns/AppPage';
import { PageHeader } from '@/components/patterns/PageHeader';
import { SectionHeader } from '@/components/patterns/SectionHeader';
import { Stepper } from '@/components/patterns/Stepper';
import { ChoiceCard } from '@/components/patterns/ChoiceCard';
import { Surface } from '@/components/patterns/Surface';
import { Notice } from '@/components/patterns/Notice';
import { InteractiveRow } from '@/components/patterns/InteractiveRow';
import BackLink from '@/components/patterns/BackLink';
import { FilterTabs, FilterTab } from '@/components/patterns/FilterTabs';
import { SegmentedControl, SegmentedControlItem } from '@/components/patterns/SegmentedControl';
import EmptyState from '@/components/patterns/EmptyState';
import { Separator } from '@/components/ui/separator';
import { TokenSwatch, TokenStateCard, ToggleSpecimen } from '@/components/design-system/TokenSwatch';
import MobileNav from '@/components/app-shell/MobileNav';
import AuthLayout from '@/components/AuthLayout';
import PublicPageHero from '@/components/public/PublicPageHero';
import MarketingCtaBand from '@/components/public/MarketingCtaBand';
import MarketingOverlapPanel from '@/components/public/MarketingOverlapPanel';
import ListenControl from '@/components/score/ListenControl';
import PlanComparisonTable from '@/components/commercial/PlanComparisonTable';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import {
  ToastProvider,
  ToastViewport,
  Toast,
  ToastTitle,
  ToastDescription,
  ToastClose,
} from '@/components/ui/toast';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Image } from '@/components/ui/image';
import SearchTrigger from '@/components/app-shell/SearchTrigger';
import CountBadge from '@/components/patterns/CountBadge';
import StatusIndicator from '@/components/patterns/StatusIndicator';
import Metric from '@/components/patterns/Metric';
import { ContinuumStep } from '@/components/public/ContinuumStep';
import { EditorToolButton } from '@/components/editor/EditorToolButton';
import FolderOptionRow from '@/components/library/FolderOptionRow';
import OptionGroup from '@/components/practice/OptionGroup';
import { ReviewIssueRow } from '@/components/recognition/ReviewIssueRow';
import NotificationRow from '@/components/notifications/NotificationRow';
import PracticeStatCard from '@/components/practice/PracticeStatCard';
import PracticeQuickLink from '@/components/practice/PracticeQuickLink';
import ScoreCard from '@/components/library/ScoreCard';
import Logo from '@/components/brand/Logo';
import { PracticeGlyph } from '@/components/brand/MusicalGlyphs';

export default function DesignSystemPreview() {
  const [activeStep, setActiveStep] = useState(2);
  const [selectedChoice, setSelectedChoice] = useState('pdf');
  const [inputValue, setInputValue] = useState('Debussy — Clair de Lune');
  const [hasError, setHasError] = useState(false);
  const [checkboxChecked, setCheckboxChecked] = useState(true);
  const [radioValue, setRadioValue] = useState('acoustic');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [switchChecked, setSwitchChecked] = useState(true);
  const [filterActive, setFilterActive] = useState('all');
  const [segmentedValue, setSegmentedValue] = useState('overview');
  const [optionValue, setOptionValue] = useState('full');
  const [editorTool, setEditorTool] = useState('select');

  return (
    <AppPage size="standard" className="space-y-12">
      <div className="pb-6" data-qa="ds-native-layout-patterns">
        <PageHeader
          title="Yueora Design System"
          description="Foundations, semantic tokens, and reusable primitives for sustainable UI engineering."
          primaryAction={
            <Button
              intent="secondary"
              size="sm"
              onClick={() => setHasError(!hasError)}
            >
              Toggle Form Error State
            </Button>
          }
        />
        <Separator className="mt-6" />
      </div>

      {/* 1. Typography Scale */}
      <section className="space-y-4">
        <SectionHeader
          title="Semantic Typography Scale"
          description="Every role owns font family, weight, size, line-height, and responsive optical scaling."
        />
        <Surface tone="panel" padding="md" divided className="space-y-4">
          <div className="pb-3">
            <span className="type-caption text-ink-secondary/70">type-hero-title (Editorial / Marketing Hero)</span>
            <p className="type-hero-title text-ink-primary">Play what you love.</p>
          </div>
          <div className="py-3">
            <span className="type-caption text-ink-secondary/70">type-marketing-title (Marketing Section Titles)</span>
            <p className="type-marketing-title text-ink-primary">Your music, not ours.</p>
          </div>
          <div className="py-3">
            <span className="type-caption text-ink-secondary/70">type-eyebrow (Public &amp; Editorial Overline)</span>
            <p className="type-eyebrow text-ink-tertiary">01 · Personal Repertoire Archive</p>
          </div>
          <div className="py-3">
            <span className="type-caption text-ink-secondary/70">type-editorial-quote (Philosophy &amp; Brand Quotes)</span>
            <p className="type-editorial-quote text-ink-primary">&ldquo;The music already on your piano stand is the music that deserves your devotion.&rdquo;</p>
          </div>
          <div className="py-3">
            <span className="type-caption text-ink-secondary/70">type-display</span>
            <p className="type-display text-ink-primary">Play what you love.</p>
          </div>
          <div className="py-3">
            <span className="type-caption text-ink-secondary/70">type-page-title</span>
            <p className="type-page-title text-ink-primary">Living Repertoire</p>
          </div>
          <div className="py-3">
            <span className="type-caption text-ink-secondary/70">type-section-title</span>
            <p className="type-section-title text-ink-primary">Recent Practice Sessions</p>
          </div>
          <div className="py-3">
            <span className="type-caption text-ink-secondary/70">type-subsection</span>
            <p className="type-subsection text-ink-primary">Clair de Lune · Suite bergamasque</p>
          </div>
          <div className="py-3">
            <span className="type-caption text-ink-secondary/70">type-body</span>
            <p className="type-body text-ink-primary">
              Yueora listens quietly to acoustic piano through your microphone, tracking where you are on the score.
            </p>
          </div>
          <div className="py-3">
            <span className="type-caption text-ink-secondary/70">type-body-small</span>
            <p className="type-body-small text-ink-secondary">
              Optical music recognition that understands phrasing, dynamics, and fingering.
            </p>
          </div>
          <div className="py-3">
            <span className="type-caption text-ink-secondary/70">type-label</span>
            <p className="type-label text-ink-primary">Piece Title or Folder Name</p>
          </div>
          <div className="py-3">
            <span className="type-caption text-ink-secondary/70">type-caption</span>
            <p className="type-caption text-brand">Paced Following · Bar 14</p>
          </div>
          <div className="py-3">
            <span className="type-caption text-ink-secondary/70">type-metadata</span>
            <p className="type-metadata text-ink-secondary">Last played Sunday · 2 takes preserved</p>
          </div>
          <div className="pt-3">
            <span className="type-caption text-ink-secondary/70">type-metric</span>
            <p className="type-metric text-ink-primary">3.5 hrs</p>
          </div>
        </Surface>
      </section>

      {/* 2. Color System & Interaction Matrix */}
      <section className="space-y-4">
        <SectionHeader
          title="Color System & Interaction Matrix"
          description="One canonical visual language. Creative cobalt is primary brand accent, coral/lilac/mint energize marketing, and neutral surfaces anchor the workspace."
        />
        <Surface tone="panel" padding="md" className="space-y-6">
          {/* Swatches */}
          <div className="space-y-2">
            <span className="type-caption text-ink-secondary/70">Canonical Color Roles</span>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-4">
              <TokenSwatch variant="canvas">
                <span className="type-caption text-ink-secondary">Canvas</span>
                <p className="type-metadata text-ink-tertiary">surface-canvas</p>
              </TokenSwatch>
              <TokenSwatch variant="panel">
                <span className="type-caption text-ink-primary">Panel</span>
                <p className="type-metadata text-ink-tertiary">surface-panel</p>
              </TokenSwatch>
              <Surface tone="raised" elevation="overlay" radius="control" padding="none" className="p-3 text-center">
                <span className="type-caption text-ink-primary">Raised</span>
                <p className="type-metadata text-ink-tertiary">Overlay / Menu</p>
              </Surface>
              <TokenSwatch variant="brand">
                <span className="type-caption text-brand-foreground">Brand Primary</span>
                <p className="type-metadata text-brand-foreground">Primary Cobalt</p>
              </TokenSwatch>
              <TokenSwatch variant="brand-soft">
                <span className="type-caption text-brand-soft-foreground">Brand Soft</span>
                <p className="type-metadata text-brand-soft-foreground">Compact Selection</p>
              </TokenSwatch>
              <TokenSwatch variant="subrail">
                <span className="type-caption text-ink-primary font-medium">SubRail</span>
                <p className="type-metadata text-ink-tertiary">Secondary Nav</p>
              </TokenSwatch>
              <TokenSwatch variant="neutral-muted">
                <span className="type-caption text-ink-secondary">Neutral Muted</span>
                <p className="type-metadata text-ink-tertiary">Passive / Track</p>
              </TokenSwatch>
              <TokenSwatch variant="neutral-hover">
                <span className="type-caption text-ink-primary">Neutral Hover</span>
                <p className="type-metadata text-ink-tertiary">Hover / Focus</p>
              </TokenSwatch>
            </div>
          </div>

          {/* State Matrix */}
          <Separator />
          <div className="space-y-3">
            <span className="type-caption text-ink-secondary/70">Component State Matrix</span>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <TokenStateCard label="Default" state="default">
                Item Default
              </TokenStateCard>
              <TokenStateCard label="Hover (Neutral)" state="hover">
                Item Hovered
              </TokenStateCard>
              <TokenStateCard label="Nav Active" state="nav-active" captionTone="primary">
                <StatusIndicator dot tone="brand" className="h-1.5 w-1.5" />
                Nav Active
              </TokenStateCard>
              <TokenStateCard label="Compact Selected" state="compact-selected" captionTone="brand">
                Badge / Chip
              </TokenStateCard>
              <TokenStateCard label="Large Selected" state="large-selected" captionTone="primary">
                <span>Row / Option</span>
                <StatusIndicator dot tone="brand" className="h-2 w-2" />
              </TokenStateCard>
              <TokenStateCard label="Disabled" state="disabled">
                Item Disabled
              </TokenStateCard>
            </div>
          </div>
        </Surface>
      </section>

      {/* 2. Button Primitives */}
      <section className="space-y-4">
        <SectionHeader
          title="Buttons & Intents"
          description="Semantic button roles with centralized sizing and accessible active states."
        />
        <Surface tone="panel" padding="md" className="space-y-6">
          <div className="space-y-2">
            <span className="type-caption text-ink-secondary/70">Intents</span>
            <div className="flex flex-wrap items-center gap-3">
              <Button intent="primary">Primary Action</Button>
              <Button intent="secondary">Secondary Action</Button>
              <Button intent="quiet">Quiet Button</Button>
              <Button intent="subtle">Subtle Action</Button>
              <Button intent="danger">Danger Action</Button>
              <Button intent="link">Text Link</Button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="type-caption text-ink-secondary/70">Sizes (xs: 28px, sm: 32px, md: 36px, lg: 40px, xl: 44px)</span>
            <div className="flex flex-wrap items-center gap-3">
              <Button intent="primary" size="xs">Size XS (28px)</Button>
              <Button intent="primary" size="sm" data-qa="button-sm"><Sparkles />Size SM (32px)</Button>
              <Button intent="primary" size="md" data-qa="button-md"><Sparkles />Size MD (36px Default)</Button>
              <Button intent="primary" size="lg" data-qa="button-lg"><Sparkles />Size LG (40px)</Button>
              <Button intent="primary" size="xl">Size XL (44px)</Button>
            </div>
          </div>

          <div className="space-y-2" data-qa="ds-native-icon-button">
            <span className="type-caption text-ink-secondary/70">Icon Buttons (IconButton)</span>
            <div className="flex flex-wrap items-center gap-3">
              <IconButton icon={Bell} size="xs" tone="quiet" label="Notifications XS" />
              <IconButton icon={Heart} size="sm" tone="outline" label="Favorite SM" />
              <IconButton icon={Plus} size="md" tone="outline" label="Add MD" />
              <IconButton icon={Sparkles} size="lg" tone="primary" label="Sparkles LG" />
            </div>
          </div>

          <div className="space-y-2">
            <span className="type-caption text-ink-secondary/70">Segmented Control (Tabs)</span>
            <Tabs defaultValue="all">
              <TabsList data-qa="design-system-tabs-list">
                <TabsTrigger value="all" data-qa="design-system-tabs-trigger">All items</TabsTrigger>
                <TabsTrigger value="active">Active</TabsTrigger>
                <TabsTrigger value="archived">Archived</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <div className="space-y-2">
            <span className="type-caption text-ink-secondary/70">Compact Controls (10px Rounded Control)</span>
            <div className="flex flex-wrap items-center gap-3">
              <Button intent="primary">Primary Control</Button>
              <Button intent="secondary">Secondary Control</Button>
              <ToggleSpecimen />
            </div>
          </div>
        </Surface>
      </section>

      {/* 3. Form Architecture */}
      <section className="space-y-4">
        <SectionHeader
          title="Form Field Composition"
          description="Consistent typography, label placement, error styling, and control heights."
        />
        <Surface tone="panel" padding="md" data-qa="ds-native-field">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Piece Title"
              htmlFor="demo-title"
              required
              description="Name as it appears on your sheet."
              error={hasError ? 'Title is required to save to repertoire.' : undefined}
            >
              <Input
                id="demo-title"
                value={inputValue}
                hasError={hasError}
                onChange={(e) => setInputValue(e.target.value)}
              />
            </Field>

            <Field
              label="Collection / Folder"
              htmlFor="demo-folder"
              description="Organize into a personal binder."
            >
              <NativeSelect id="demo-folder">
                <option>French Impressionism</option>
                <option>Sunday Morning Pieces</option>
                <option>Recital Preparation</option>
              </NativeSelect>
            </Field>
          </div>
        </Surface>
      </section>

      {/* 3b. Form & Selection Primitives (Pixel-Parity Specimen) */}
      <section className="space-y-4" data-qa="primitive-parity-section">
        <SectionHeader
          title="Selection & Overlay Primitives"
          description="Checkbox, Radio, Switch, Popover, Tooltip, Badges, and FilterTabs aligned with NumisCollection 12px baseline."
        />
        <Surface tone="panel" padding="md" className="space-y-6">
          {/* Checkbox & Radio & Switch */}
          <div className="grid gap-6 sm:grid-cols-3">
            {/* Checkbox specimen */}
            <div className="space-y-3">
              <span className="type-caption text-ink-secondary/70">Checkbox</span>
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={checkboxChecked}
                    onCheckedChange={(checked) => setCheckboxChecked(checked === true)}
                    data-qa="design-system-checkbox"
                  />
                  <span className="type-body-small text-ink-primary">Keep preserved take</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <Checkbox
                    checked={false}
                    data-qa="design-system-checkbox-unchecked"
                  />
                  <span className="type-body-small text-ink-secondary">Unchecked state</span>
                </label>
              </div>
            </div>

            {/* RadioGroup specimen */}
            <div className="space-y-3">
              <span className="type-caption text-ink-secondary/70">Radio Group</span>
              <RadioGroup
                value={radioValue}
                onValueChange={setRadioValue}
                data-qa="design-system-radio"
              >
                <label className="flex items-center gap-2 cursor-pointer">
                  <RadioGroupItem value="acoustic" id="ds-radio-acoustic" />
                  <span className="type-body-small text-ink-primary">Acoustic Piano</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <RadioGroupItem value="digital" id="ds-radio-digital" />
                  <span className="type-body-small text-ink-secondary">Digital / MIDI</span>
                </label>
              </RadioGroup>
            </div>

            {/* Switch specimen */}
            <div className="space-y-3">
              <span className="type-caption text-ink-secondary/70">Switch Toggle</span>
              <div className="space-y-2">
                <label className="flex items-center gap-3 cursor-pointer">
                  <Switch
                    checked={switchChecked}
                    onCheckedChange={setSwitchChecked}
                    data-qa="design-system-switch"
                  />
                  <span className="type-body-small text-ink-primary">Acoustic listening</span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <Switch
                    checked={false}
                    data-qa="design-system-switch-unchecked"
                  />
                  <span className="type-body-small text-ink-secondary">Muted</span>
                </label>
              </div>
            </div>
          </div>

          {/* Popover & Tooltip & FilterTabs */}
          <Separator />
          <div className="pt-2 grid gap-6 sm:grid-cols-3">
            {/* Popover specimen */}
            <div className="space-y-3">
              <span className="type-caption text-ink-secondary/70">Popover (shadow-md, rounded-md)</span>
              <div>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button intent="secondary" size="sm" data-qa="design-system-popover-trigger">
                      Open Popover
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent data-qa="design-system-popover">
                    <div className="space-y-2">
                      <p className="type-body-small font-semibold text-ink-primary">Popover Specimen</p>
                      <p className="type-caption text-ink-secondary">
                        Aligned to shadow-md and 10px radius (rounded-md).
                      </p>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            {/* Tooltip specimen */}
            <div className="space-y-3">
              <span className="type-caption text-ink-secondary/70">Tooltip (Canonical Numis brand tooltip)</span>
              <div>
                <TooltipProvider delayDuration={0}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button intent="quiet" size="sm" data-qa="design-system-tooltip-trigger">
                        Hover for Tooltip
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent data-qa="design-system-tooltip">
                      Preserved Take Details
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
            </div>

            {/* FilterTabs specimen */}
            <div className="space-y-3">
              <span className="type-caption text-ink-secondary/70">FilterTabs (role=group, aria-pressed)</span>
              <FilterTabs aria-label="Specimen filter" data-qa="design-system-filter-tabs">
                <FilterTab active={filterActive === 'all'} onClick={() => setFilterActive('all')}>
                  All
                </FilterTab>
                <FilterTab active={filterActive === 'takes'} onClick={() => setFilterActive('takes')}>
                  Takes
                </FilterTab>
                <FilterTab active={filterActive === 'notes'} onClick={() => setFilterActive('notes')}>
                  Notes
                </FilterTab>
              </FilterTabs>
            </div>
          </div>

          {/* Badges specimen */}
          <Separator />
          <div className="pt-2 space-y-3">
            <span className="type-caption text-ink-secondary/70">Badges (4 Canonical Visual Variants)</span>
            <div className="flex flex-wrap items-center gap-2" data-qa="design-system-badge-group">
              <Badge variant="default" data-qa="design-system-badge">Default Brand</Badge>
              <Badge variant="secondary">Secondary</Badge>
              <Badge variant="destructive">Destructive</Badge>
              <Badge variant="outline">Outline</Badge>
            </div>
          </div>

          {/* Overlays: Dialog, DropdownMenu & Sheet Specimens */}
          <Separator />
          <div className="pt-2 grid gap-6 sm:grid-cols-3">
            <div className="space-y-3">
              <span className="type-caption text-ink-secondary/70">Dialog Specimen (12px radius, shadow-lg, full border)</span>
              <div>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button intent="secondary" size="sm" data-qa="design-system-dialog-trigger">
                      Open Dialog Specimen
                    </Button>
                  </DialogTrigger>
                  <DialogContent data-qa="design-system-dialog">
                    <DialogHeader>
                      <DialogTitle>Dialog Specimen</DialogTitle>
                      <DialogDescription>
                        Aligned to shadow-lg, 12px radius, and full border line.
                      </DialogDescription>
                    </DialogHeader>
                  </DialogContent>
                </Dialog>
              </div>
            </div>

            <div className="space-y-3">
              <span className="type-caption text-ink-secondary/70">Dropdown Menu Specimen (8px item radius, submenu shadow-lg)</span>
              <div>
                <DropdownMenu open={dropdownOpen} onOpenChange={setDropdownOpen}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      intent="secondary"
                      size="sm"
                      data-qa="design-system-dropdown-trigger"
                      onClick={() => setDropdownOpen((prev) => !prev)}
                    >
                      Open Menu Specimen
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent data-qa="design-system-dropdown-content">
                    <DropdownMenuItem data-qa="design-system-dropdown-item">Menu Item Specimen</DropdownMenuItem>
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger data-qa="design-system-dropdown-subtrigger">
                        Submenu Options
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent data-qa="design-system-dropdown-subcontent">
                        <DropdownMenuItem>Submenu Action</DropdownMenuItem>
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            <div className="space-y-3">
              <span className="type-caption text-ink-secondary/70">Sheet Specimen (surface-raised, shadow-overlay, duration-base)</span>
              <div>
                <Sheet>
                  <SheetTrigger asChild>
                    <Button intent="secondary" size="sm" data-qa="design-system-sheet-trigger">
                      Open Sheet Specimen
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="bottom" data-qa="design-system-sheet" className="max-h-[70dvh] overflow-y-auto">
                    <SheetHeader>
                      <SheetTitle>Sheet Drawer Specimen</SheetTitle>
                      <SheetDescription>
                        Slide-out drawer panel owning bg-surface-raised, shadow-overlay, and hairline edge border.
                      </SheetDescription>
                    </SheetHeader>
                  </SheetContent>
                </Sheet>
              </div>
            </div>
          </div>

          {/* Toast Specimens (Default & Destructive) */}
          <Separator />
          <div className="pt-2 space-y-3">
            <span className="type-caption text-ink-secondary/70">Toast Specimens (Default &amp; Destructive)</span>
            <ToastProvider>
              <Toast variant="default" data-qa="design-system-toast">
                <div className="grid gap-1">
                  <ToastTitle>Take Preserved</ToastTitle>
                  <ToastDescription>Audio recording saved to your archive.</ToastDescription>
                </div>
                <ToastClose />
              </Toast>

              <Toast variant="destructive" data-qa="design-system-toast-destructive">
                <div className="grid gap-1">
                  <ToastTitle>Sync Failed</ToastTitle>
                  <ToastDescription>Could not sync audio take to cloud.</ToastDescription>
                </div>
                <ToastClose />
              </Toast>
              <ToastViewport className="relative top-auto left-auto right-auto bottom-auto max-h-none p-0 md:max-w-none grid gap-4 sm:grid-cols-2" />
            </ToastProvider>
          </div>
        </Surface>
      </section>

      {/* 4. Stepper & ChoiceCard Primitives */}
      <section className="space-y-4">
        <SectionHeader
          title="Flow Components: Stepper & ChoiceCard"
          description="Reusable multi-step flows and tactile option selection."
        />
        <Surface tone="panel" padding="md" className="space-y-6">
          <div data-qa="ds-native-stepper">
            <Stepper
              current={activeStep}
              steps={['Source', 'Files', 'Details', 'Confirm']}
              onStepClick={(step) => setActiveStep(step)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2" data-qa="ds-native-choice-card">
            <ChoiceCard
              icon={Upload}
              title="Upload PDF"
              description="One or more pages from your music stand or device."
              selected={selectedChoice === 'pdf'}
              onClick={() => setSelectedChoice('pdf')}
              badge={<Badge variant="default">Common</Badge>}
            />
            <ChoiceCard
              icon={FileMusic}
              title="Upload Images"
              description="High-resolution PNG or JPG photos of physical scores."
              selected={selectedChoice === 'images'}
              onClick={() => setSelectedChoice('images')}
            />
          </div>
        </Surface>
      </section>

      {/* 5. Unified Product Grammar & Surface Model */}
      <section className="space-y-4">
        <SectionHeader
          title="3 Canonical Surfaces"
          description="Same product, same visual grammar. Standard Panel is flat by default."
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Surface tone="canvas" padding="sm">
            <span className="type-caption text-ink-tertiary">1. App Canvas</span>
            <p className="type-subsection text-ink-primary mt-1">Surface Canvas</p>
            <p className="type-metadata text-ink-secondary mt-1">Warm ivory app backdrop (surface-canvas).</p>
          </Surface>

          <Surface tone="panel" padding="sm">
            <span className="type-caption text-brand">2. Universal Container</span>
            <p className="type-subsection text-ink-primary mt-1">Standard Panel</p>
            <p className="type-metadata text-ink-secondary mt-1">All cards, lists, forms, and musical notation containers (surface-panel). Flat by default.</p>
          </Surface>

          <Surface tone="raised" elevation="overlay" padding="none" className="p-4">
            <span className="type-caption text-ink-tertiary">3. Elevated Overlay</span>
            <p className="type-subsection text-ink-primary mt-1">Raised Overlay</p>
            <p className="type-metadata text-ink-secondary mt-1">Menus, dialogs, popovers (surface-raised).</p>
          </Surface>
        </div>

        {/* Live Pick up where you left off sample */}
        <Surface interactive padding="md">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Surface tone="canvas" radius="control" className="flex h-9 w-9 items-center justify-center">
                <Sparkles className="icon-sm text-brand" />
              </Surface>
              <div>
                <span className="type-caption text-brand">
                  Live Standard Panel Demo
                </span>
                <p className="type-subsection text-ink-primary">
                  Pick up where you left off · Clair de Lune
                </p>
                <p className="type-metadata text-ink-secondary">
                  Continue from bar 14 · Standard surface-panel with near-black indicator
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button intent="primary" size="sm">Resume playing</Button>
              <Button intent="secondary" size="sm">Score details</Button>
            </div>
          </div>
        </Surface>
      </section>

      {/* 6. Shell Controls */}
      <section className="space-y-4">
        <SectionHeader
          title="Shell Primitives"
          description="Search triggers, badges, and status indicators."
        />
        <Surface tone="panel" padding="md" className="space-y-4">
          <div className="flex flex-wrap items-center gap-4" data-qa="ds-native-search-trigger">
            <SearchTrigger label="Search" shortcut="⌘K" />
            <Badge variant="default">Musician Choice</Badge>
            <StatusIndicator tone="brand" label="Active Take" />
            <StatusIndicator tone="neutral" label="Syncing" />
            <Badge variant="outline">Draft</Badge>
          </div>
          <Separator />
          <div className="pt-1" data-qa="ds-native-back-link">
            <span className="type-caption text-ink-secondary/70 mb-2 block">BackLink Primitive</span>
            <BackLink to="/design-system" label="Back to Repertoire preview" />
          </div>
        </Surface>
      </section>

      {/* 7. Editorial Surface */}
      <section className="space-y-4">
        <SectionHeader
          title="Editorial Surface (Conversion Pattern)"
          description="Standard content panel container (bg-surface-panel border-line-subtle) with ambient background typography and tactile compact actions."
        />
        <Surface padding="lg" className="relative md:p-10 overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute -bottom-6 -right-6 select-none">
            {/* ds-allow: ambient oversized background typography showcase */}
            <span className="font-display italic text-8xl text-ink-primary/[0.04]">music</span>
          </div>
          <div className="relative z-10 max-w-xl">
            <p className="type-eyebrow text-ink-secondary mb-3">Sanctuary Callout</p>
            <h3 className="type-display font-medium text-ink-primary">Play what you love.</h3>
            <p className="mt-2 type-body-small text-ink-secondary">
              Warm off-white canvas and creative cobalt define identity. White panels anchor product focus. Expressive accents bring musical energy to brand storytelling.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button intent="primary" size="sm">
                Primary Action
              </Button>
              <Button intent="secondary" size="sm">
                Secondary Action
              </Button>
            </div>
          </div>
        </Surface>
      </section>

      {/* 8. Pattern Primitives: SegmentedControl & EmptyState */}
      <section className="space-y-4" data-qa="design-system-patterns-section">
        <SectionHeader
          title="Pattern Primitives: SegmentedControl & EmptyState"
          description="Tactile view switches and calm empty state messaging aligned to application grammar."
        />
        <Surface tone="panel" padding="md" className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2">
              <span className="type-caption text-ink-secondary/70">SegmentedControl — Regular (44px height, Numis Estimation parity)</span>
              <div>
                <SegmentedControl value={segmentedValue} onValueChange={setSegmentedValue} size="regular" aria-label="Demo regular view switch" data-qa="design-system-segmented-regular">
                  <SegmentedControlItem value="overview">Overview</SegmentedControlItem>
                  <SegmentedControlItem value="recordings">Recordings</SegmentedControlItem>
                  <SegmentedControlItem value="shared">Shared with me</SegmentedControlItem>
                </SegmentedControl>
              </div>
            </div>
            <div className="space-y-2">
              <span className="type-caption text-ink-secondary/70">SegmentedControl — Compact (32px height, Numis Dashboard parity)</span>
              <div>
                <SegmentedControl value={segmentedValue} onValueChange={setSegmentedValue} size="compact" aria-label="Demo compact view switch" data-qa="design-system-segmented-compact">
                  <SegmentedControlItem value="overview">Overview</SegmentedControlItem>
                  <SegmentedControlItem value="recordings">Recordings</SegmentedControlItem>
                  <SegmentedControlItem value="shared">Shared with me</SegmentedControlItem>
                </SegmentedControl>
              </div>
            </div>
          </div>

          <Separator />
          <div className="pt-2 space-y-3">
            <span className="type-caption text-ink-secondary/70">EmptyState Pattern</span>
            <Surface padding="lg">
              <EmptyState
                icon={Music}
                title="No preserved takes yet"
                description="When a practice take feels worth keeping, you can preserve it to revisit anytime."
                action={<Button intent="primary" size="md">Choose a piece to play</Button>}
              />
            </Surface>
          </div>
        </Surface>
      </section>

      {/* 9. Yueora-Native Pattern Registry & Card Runtime Parity */}
      <section className="space-y-4" data-qa="design-system-native-registry-section">
        <SectionHeader
          title="Yueora-Native Patterns & Card Runtime Parity"
          description="Registered native primitives, domain controls, and Numis-matched runtime card behavior."
        />
        <Surface tone="panel" padding="md" className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2" data-qa="ds-native-count-badge">
              <span className="type-caption text-ink-secondary/70">CountBadge Tones</span>
              <div className="flex items-center gap-2">
                <CountBadge tone="informational">2</CountBadge>
                <CountBadge tone="attention">4</CountBadge>
                <CountBadge tone="danger">1</CountBadge>
              </div>
            </div>

            <div className="space-y-2" data-qa="ds-native-status-indicator">
              <span className="type-caption text-ink-secondary/70">StatusIndicator Tones</span>
              <div className="flex flex-wrap items-center gap-2">
                <StatusIndicator tone="neutral" label="Draft" />
                <StatusIndicator tone="brand" label="Synced" />
                <StatusIndicator tone="danger" label="Attention" />
                <StatusIndicator tone="brand" label="Listening" pulse />
                <StatusIndicator dot tone="brand" />
              </div>
            </div>
          </div>

          <Separator />
          <div className="grid gap-6 sm:grid-cols-2 pt-1">
            <div className="space-y-2" data-qa="ds-native-metric">
              <span className="type-caption text-ink-secondary/70">Metric (Flat Editorial Display)</span>
              <Metric label="Calm session time" value="42 min" context="This week across 3 pieces" />
            </div>

            <div className="space-y-2" data-qa="ds-native-progressive-image">
              <span className="type-caption text-ink-secondary/70">Progressive Image Primitive</span>
              <Surface radius="control" className="inline-block overflow-hidden">
                <Image
                  src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='64' viewBox='0 0 160 64'><rect width='160' height='64' rx='8' fill='%23F3EFE8'/><path d='M16 24h128M16 32h128M16 40h128' stroke='%23C38322' stroke-width='1.5'/></svg>"
                  alt="Notation staff specimen"
                  className="h-16 w-40"
                />
              </Surface>
            </div>
          </div>

          <Separator />
          <div className="space-y-2 pt-1" data-qa="ds-native-notice-row">
            <span className="type-caption text-ink-secondary/70">Notice &amp; InteractiveRow Patterns</span>
            <div className="grid gap-3 sm:grid-cols-2">
              <Notice tone="neutral" padding="sm" className="type-body-small">
                Calm notice banner — neutral paper band for quota &amp; status copy.
              </Notice>
              <Notice tone="danger" padding="sm" className="type-body-small">
                Action notice banner — clear error communication using danger surface.
              </Notice>
            </div>
            <Surface divided>
              <InteractiveRow className="px-4 py-2.5 type-body-small">
                Planar interactive list row (neutral hover transition)
              </InteractiveRow>
              <InteractiveRow selected className="px-4 py-2.5 type-body-small">
                Planar selected list row
              </InteractiveRow>
            </Surface>
          </div>

          <Separator />
          <div className="space-y-2 pt-1" data-qa="ds-native-public-continuum">
            <span className="type-caption text-ink-secondary/70">Public ContinuumStep Pattern</span>
            <div className="max-w-sm">
              <ContinuumStep
                active
                onClick={() => {}}
                step="01"
                tag="Capture"
                title="Capture & Digitise"
                summary="Bring any sheet music into one calm sanctuary."
              />
            </div>
          </div>

          <Separator />
          <div className="grid gap-6 md:grid-cols-2 pt-1">
            <div className="space-y-3" data-qa="ds-native-repertoire-editor">
              <span className="type-caption text-ink-secondary/70">Repertoire &amp; Editor Controls</span>
              <div className="flex items-center gap-2">
                <EditorToolButton
                  tool={{ id: 'select', label: 'Select', icon: Music }}
                  active={editorTool === 'select'}
                  onClick={() => setEditorTool('select')}
                />
                <EditorToolButton
                  tool={{ id: 'note', label: 'Note', icon: Sparkles }}
                  active={editorTool === 'note'}
                  onClick={() => setEditorTool('note')}
                />
              </div>
              <FolderOptionRow name="Debussy Recital Binder" onClick={() => {}} />
            </div>

            <div className="space-y-3" data-qa="ds-native-practice-recognition">
              <span className="type-caption text-ink-secondary/70">Practice &amp; Recognition Patterns</span>
              <OptionGroup
                ariaLabel="Preview session scope"
                value={optionValue}
                onChange={setOptionValue}
                options={[
                  { value: 'full', label: 'Full piece play-through', description: 'Uninterrupted reading from bar 1' },
                  { value: 'loop', label: 'Section focus', description: 'Calm repetition on selected bars' },
                ]}
              />
              <ReviewIssueRow
                issue={{ id: 'iss-1', measure: 12, description: 'Natural accidental on beat 3', resolved: false }}
                active
                onClick={() => {}}
              />
            </div>
          </div>

          <Separator />
          <div className="grid gap-6 md:grid-cols-2 pt-1">
            <div className="space-y-2" data-qa="ds-native-mobile-nav">
              <span className="type-caption text-ink-secondary/70">Mobile Bottom Navigation Specimen</span>
              <Surface className="overflow-hidden">
                <MobileNav embedded />
              </Surface>
            </div>

            <div className="space-y-2" data-qa="ds-native-auth-shell">
              <span className="type-caption text-ink-secondary/70">Auth Layout Framing Specimen</span>
              <Surface className="overflow-hidden">
                <AuthLayout embedded title="Welcome back" subtitle="Archival auth shell specimen">
                  <p className="type-body-small text-ink-secondary">Minimal hairline authentication container.</p>
                </AuthLayout>
              </Surface>
            </div>
          </div>

          <Separator />
          <div className="space-y-4 pt-1" data-qa="ds-native-domain-showcase">
            <span className="type-caption text-ink-secondary/70">Brand, Feed, Playback &amp; Commercial Specimens</span>
            <div className="flex items-center gap-4">
              <Logo />
              <PracticeGlyph className="h-6 w-6 text-brand" />
            </div>
            <div data-qa="ds-native-notification-feed">
              <Surface divided>
                <NotificationRow
                  item={{
                    id: 'ntf-preview',
                    category: 'practice',
                    title: 'Weekly calm practice milestone reached',
                    body: 'Four sessions recorded this week.',
                    time: 'Today',
                    read: false,
                  }}
                  onOpen={() => {}}
                  onNavigate={() => {}}
                />
              </Surface>
            </div>
            <div data-qa="ds-native-media-playback">
              <Surface padding="sm">
                <ListenControl score={{ id: 'ds-preview', title: 'Clair de Lune', measures: 32, tempo: 80 }} />
              </Surface>
            </div>
            <div data-qa="ds-native-sharing-commercial">
              <PlanComparisonTable
                features={[{ key: 'scores', label: 'Scores in library' }]}
                plans={{
                  free: { scores: '3 scores' },
                  plus: { scores: '25 scores' },
                  pro: { scores: 'Unlimited' },
                }}
              />
            </div>
          </div>

          <Separator />
          <div className="space-y-4 pt-1" data-qa="ds-native-marketing-composition">
            <span className="type-caption text-ink-secondary/70">Public Support Composition Patterns (Hero, Overlap Panel &amp; CTA Band)</span>
            <Surface className="overflow-hidden">
              <PublicPageHero
                tone="lilac"
                border="b"
                align="center"
                density="overlap"
                eyebrow="PublicPageHero · Soft Lilac"
                title="Branded public introduction"
                description="Reusable public hero framing with StaffRibbon and overlay bridge clearance."
              />
              <MarketingOverlapPanel maxWidth="form" overlap="compact" padding="md">
                <p className="type-subsection text-ink-primary">MarketingOverlapPanel</p>
                <p className="mt-1 type-body-small text-ink-secondary">
                  Overlay-elevated white panel bridging the expressive hero boundary cleanly onto neutral canvas surfaces.
                </p>
              </MarketingOverlapPanel>
              <div className="pt-8">
                <MarketingCtaBand
                  tone="brand"
                  density="compact"
                  eyebrow="MarketingCtaBand"
                  title="Still need help?"
                  description="Brand Cobalt support climax paired with a raised white action surface."
                  actionTitle="Reach Yueora Support"
                  actionDescription="Direct contact guidance with canonical primary controls."
                >
                  <Button intent="primary" size="sm" type="button">Contact Us</Button>
                  <Button intent="secondary" size="sm" type="button">Browse Help</Button>
                </MarketingCtaBand>
              </div>
            </Surface>
          </div>

          <Separator />
          <div className="space-y-3 pt-1" data-qa="ds-card-parity-specimens">
            <span className="type-caption text-ink-secondary/70">Numis Runtime Card Parity (Practice StatCard, QuickLink & Repertoire ScoreCard — Zero Hover Lift)</span>
            <div className="grid gap-4 md:grid-cols-2">
              <PracticeStatCard title="Weekly Sessions" value="4" subtitle="Numis StatCard parity" icon={Music} />
              <PracticeQuickLink to="/practice/history" icon={Sparkles} title="Practice history" description="Numis QuickLink hover arrow" />
            </div>
            <div className="max-w-xs">
              <ScoreCard
                score={{
                  id: 'clair-de-lune',
                  title: 'Clair de Lune',
                  composer: 'Claude Debussy',
                  lastPlayed: 'yesterday',
                  lastMeasure: 14,
                  favorite: true,
                  ownership: 'mine',
                }}
                selected={false}
                onToggleSelect={() => {}}
              />
            </div>
          </div>
        </Surface>
      </section>
    </AppPage>
  );
}
