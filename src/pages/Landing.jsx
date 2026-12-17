import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '@/lib/AuthContext';
import {
  ArrowRight,
  ArrowDown,
  Check,
  Headphones,
  Repeat,
  Heart,
  Upload,
} from 'lucide-react';
import PublicShell from '@/components/public/PublicShell';
import Reveal from '@/components/public/Reveal';
import ContinuumStep from '@/components/public/ContinuumStep';
import MarketingSection, {
  HeroScrollIndicator,
  HeroMediaBadge,
  MarketingStatStrip,
} from '@/components/public/MarketingSection';
import MarketingFeatureCard from '@/components/public/MarketingFeatureCard';
import MarketingMediaFrame from '@/components/public/MarketingMediaFrame';
import MarketingOverlapPanel from '@/components/public/MarketingOverlapPanel';
import Surface from '@/components/patterns/Surface';
import StatusIndicator from '@/components/patterns/StatusIndicator';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import StaffRibbon from '@/components/visuals/StaffRibbon';
import RhythmGrid from '@/components/visuals/RhythmGrid';
import MarketingGraphic from '@/components/visuals/MarketingGraphic';
import heroMusicStandImg from '@/assets/landing/hero-music-stand.jpg';
import stepPaperScanImg from '@/assets/landing/step-paper-scan.jpg';
import scoreReviewOmrImg from '@/assets/landing/score-review-omr.jpg';
import repertoireCollectionImg from '@/assets/landing/repertoire-collection.jpg';
import practiceStandImg from '@/assets/landing/practice-stand-preview.jpg';
import preservedTakesImg from '@/assets/landing/preserved-takes-preview.jpg';
import privateSharingImg from '@/assets/landing/private-sharing-preview.jpg';
import { usePrototypeStore } from '@/stores/prototypeStore';
import { MarketingButton } from '@/components/public/MarketingButton';

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const scores = usePrototypeStore((s) => s.scores);
  const activeScores = scores.filter((s) => s.ownership !== 'trash');

  const primaryPlayDestination = isAuthenticated
    ? activeScores.length === 0
      ? '/add-score'
      : '/practice'
    : `/register?returnTo=${encodeURIComponent('/add-score')}`;

  // Active step in the continuous "Life of a Piece" journey
  const [activeStep, setActiveStep] = useState(0);

  const journeySteps = [
    {
      step: '01',
      title: 'Arrives as Paper or PDF',
      summary: 'A scan, photo, or digital file from your music stand.',
      description:
        'Bring the pieces you already care about. Whether it’s a dog-eared print of Debussy’s Clair de Lune, a phone photo of a score, or an exported MusicXML file, Yueora welcomes it without requiring proprietary sheet formats.',
      tag: 'Capture & Input',
      visual: 'scan',
    },
    {
      step: '02',
      title: 'Becomes an Interactive Score',
      summary: 'Optical music recognition that understands musical phrasing.',
      description:
        'Yueora interprets notes, staves, dynamics, and measure structures. You can refine pitches, durations, and fingering in the editor—turning static scans into an active musical score.',
      tag: 'Interpretation',
      visual: 'interactive',
    },
    {
      step: '03',
      title: 'Dwells in Your Repertoire',
      summary: 'A personal collection that remembers your history with the piece.',
      description:
        'Your scores don’t sit in generic cloud folders. They live in a personal music collection that remembers where you stopped, which sections you love, and the history you have built together over weeks and years.',
      tag: 'Repertoire Archive',
      visual: 'repertoire',
    },
    {
      step: '04',
      title: 'Practiced Without Pressure',
      summary: 'Calm acoustic listening that follows your playing.',
      description:
        'Open your piano stand and play. Yueora listens through your microphone, tracking where you are on the score and following your phrase. There are no punitive red error flashes, no grading percentages, and no artificial streak pressure.',
      tag: 'Practice Stand',
      visual: 'practice',
    },
    {
      step: '05',
      title: 'Preserved as a Memory',
      summary: 'Save the takes you cherish beside the sheet music.',
      description:
        'When an evening run of the piece feels warm and heartfelt, save the recording. Saved performances stay alongside your score, complete with your personal practice journal notes.',
      tag: 'Performance Archive',
      visual: 'memory',
    },
    {
      step: '06',
      title: 'Shared When You Choose',
      summary: 'A door you choose to open, private by default.',
      description:
        'Your musical journey remains entirely private. When you want to share a breakthrough take with your teacher or a loved one, open the door with one click—on your terms.',
      tag: 'Private Sharing',
      visual: 'sharing',
    },
  ];

  return (
    <PublicShell>
      {/* 1. HERO — Asymmetrical 12-Column Creative Music Technology Composition */}
      <MarketingSection id="top" tone="canvas" className="min-h-screen flex items-center">
        <StaffRibbon
          variant="hero"
          className="pointer-events-none absolute inset-x-0 top-16 h-14 md:top-20 md:h-44"
        />
        <MarketingGraphic
          kind="arc"
          tone="coral"
          position="hero-top-right"
        />
        <MarketingGraphic
          kind="arc"
          tone="lilac"
          position="hero-bottom-left"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center pt-36 pb-20 lg:py-24">
          {/* Left 7 Columns — Headline & Primary CTA */}
          <div className="lg:col-span-7 order-1">
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="type-eyebrow text-brand mb-5"
            >
              Creative Music Technology · Private by Default
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="type-hero-title text-ink-primary"
            >
              Play what
              <br />
              <span className="font-editorial italic text-brand">you love.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15 }}
              className="mt-6 max-w-xl type-marketing-body text-ink-secondary"
            >
              Bring the sheet music that already matters to you. Yueora turns physical pages into
              living interactive scores, holds your personal repertoire, follows your playing without
              judgment, and preserves the musical moments worth keeping.
            </motion.p>

            {/* Primary Actions */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.25 }}
              className="mt-9 flex flex-col sm:flex-row gap-4"
            >
              <MarketingButton asChild intent="primary" size="cta">
                <Link to={primaryPlayDestination}>
                  <span>Start playing</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </MarketingButton>
              <MarketingButton asChild intent="secondary" size="cta">
                <a href="#lifecycle">
                  <span>See the lifecycle</span>
                  <ArrowDown className="w-4 h-4 text-ink-tertiary" />
                </a>
              </MarketingButton>
            </motion.div>

            {/* Reassurance notes */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.35 }}
              className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 type-metadata text-ink-tertiary"
            >
              <span className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-brand" /> Start with 5 scores free
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-brand" /> PDF · Images · MusicXML
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-brand" /> 100% Private by default
              </span>
            </motion.div>
          </div>

          {/* Right 5 Columns — Layered Live Product Preview */}
          <div className="lg:col-span-5 order-2 flex justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.85, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-[320px] sm:max-w-[400px] lg:max-w-none"
            >
              <MarketingMediaFrame
                variant="layered"
                accent="lilac"
                label="Music Stand Preview"
                badge={<HeroMediaBadge>Clair de Lune</HeroMediaBadge>}
              >
                <Surface tone="canvas" radius="control" className="aspect-[4/3] overflow-hidden">
                  <img
                    src={heroMusicStandImg}
                    alt="Printed sheet music beside a tablet displaying digital grand-staff notation on a sunlit upright piano stand"
                    className="h-full w-full object-cover"
                  />
                </Surface>
                <div className="mt-4 flex items-center justify-between pt-2 type-metadata text-ink-secondary">
                  <span className="font-serif italic">Claude Debussy</span>
                  <span className="text-brand font-medium">Bar 14 · Acoustic Sync</span>
                </div>
              </MarketingMediaFrame>
            </motion.div>
          </div>
        </div>

        <HeroScrollIndicator href="#trust" />
      </MarketingSection>

      {/* 2. TRUST & SUPPORTING CAPABILITIES STRIP */}
      <MarketingSection id="trust" tone="panel" border="y" className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10">
          <Reveal>
            <p className="text-center type-eyebrow text-ink-tertiary mb-8">
              Built for musicians · Your music, not ours
            </p>
          </Reveal>

          <Reveal delay={0.05}>
            <MarketingStatStrip
              stats={[
                { value: '0', label: 'Streak pressure' },
                { value: 'Any', label: 'Score format accepted' },
                { value: 'Mic', label: 'Acoustic phrase listening' },
                { value: '100%', label: 'Private by default' },
              ]}
            />
          </Reveal>
        </div>
      </MarketingSection>

      {/* 3. THE CONNECTED LIFECYCLE — 6 Interactive Stages */}
      <MarketingSection id="lifecycle" tone="canvas" className="py-24 md:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-14">
              <div>
                <p className="type-eyebrow text-brand mb-3">
                  01 · The Musical Lifecycle
                </p>
                <h2 className="type-marketing-title text-balance max-w-2xl text-ink-primary">
                  A piece has a <span className="font-editorial italic">life</span> in Yueora.
                </h2>
              </div>
              <div className="flex items-end gap-6">
                <p className="type-marketing-body text-ink-secondary max-w-sm">
                  Follow how <span className="font-serif italic font-medium text-ink-primary">Clair de Lune</span> journeys
                  from a paper scan into a living performance memory.
                </p>
                <RhythmGrid variant="corner" className="hidden lg:block w-28 h-14 shrink-0" />
              </div>
            </div>
          </Reveal>

          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            {/* Steps list — 5 columns */}
            <div className="lg:col-span-5 space-y-3">
              {journeySteps.map((s, idx) => (
                <ContinuumStep
                  key={s.step}
                  step={s.step}
                  tag={s.tag}
                  title={s.title}
                  summary={s.summary}
                  description={s.description}
                  active={activeStep === idx}
                  onClick={() => setActiveStep(idx)}
                />
              ))}
            </div>

            {/* Dynamic Stage Preview — 7 columns */}
            <div className="lg:col-span-7">
              <MarketingMediaFrame variant="layered" accent="cobalt">
                {activeStep === 0 && (
                  <div>
                    <div className="flex items-center justify-between pb-4">
                      <p className="type-eyebrow text-ink-tertiary">Step 01 · Original Paper Scan</p>
                      <span className="type-body-small font-medium text-ink-primary">Debussy · Clair de Lune</span>
                    </div>
                    <Separator />
                    <Surface tone="canvas" radius="control" className="mt-6 aspect-[16/10] overflow-hidden">
                      <img
                        src={stepPaperScanImg}
                        alt="Open classical piano score resting on a sunlit wooden desk"
                        className="h-full w-full object-cover"
                      />
                    </Surface>
                    <p className="mt-4 text-center type-metadata text-ink-tertiary italic">
                      Physical sheet photographed on the music stand
                    </p>
                  </div>
                )}

                {activeStep === 1 && (
                  <div>
                    <div className="flex items-center justify-between pb-4">
                      <p className="type-eyebrow text-ink-tertiary">Step 02 · Interactive Score Review</p>
                      <Badge variant="default">OMR Recognized</Badge>
                    </div>
                    <Separator />
                    <Surface tone="canvas" radius="control" className="mt-6 aspect-[16/10] overflow-hidden">
                      <img
                        src={scoreReviewOmrImg}
                        alt="Optical music recognition score review screen highlighting converted piano notes in cobalt blue"
                        className="h-full w-full object-cover"
                      />
                    </Surface>
                    <div className="mt-4 flex items-center justify-between type-metadata text-ink-secondary">
                      <span>Key: D♭ Major · 9/8 Time</span>
                      <span className="text-brand font-semibold">Ready to play</span>
                    </div>
                  </div>
                )}

                {activeStep === 2 && (
                  <div>
                    <div className="flex items-center justify-between pb-4">
                      <p className="type-eyebrow text-ink-tertiary">Step 03 · Living Repertoire</p>
                      <span className="type-body-small font-medium text-ink-primary">Curated Collection</span>
                    </div>
                    <Separator />
                    <Surface tone="canvas" radius="control" className="mt-6 aspect-[16/10] overflow-hidden">
                      <img
                        src={repertoireCollectionImg}
                        alt="Printed sheet music folios beside a private digital piano repertoire collection"
                        className="h-full w-full object-cover"
                      />
                    </Surface>
                  </div>
                )}

                {activeStep === 3 && (
                  <div>
                    <div className="flex items-center justify-between pb-4">
                      <p className="type-eyebrow text-ink-tertiary">Step 04 · Acoustic Practice Stand</p>
                      <span className="type-body-small font-medium text-brand">Listening Live</span>
                    </div>
                    <Separator />
                    <Surface tone="canvas" radius="control" className="mt-6 aspect-[16/10] overflow-hidden">
                      <img
                        src={practiceStandImg}
                        alt="Tablet on a piano stand following grand-staff notation with cobalt measure highlighting"
                        className="h-full w-full object-cover"
                      />
                    </Surface>
                  </div>
                )}
                {activeStep === 4 && (
                  <div>
                    <div className="flex items-center justify-between pb-4">
                      <p className="type-eyebrow text-ink-tertiary">Step 05 · Preserved Takes</p>
                      <span className="type-body-small font-medium text-ink-primary">Private Archive</span>
                    </div>
                    <Separator />
                    <Surface tone="canvas" radius="control" className="mt-6 aspect-[16/10] overflow-hidden">
                      <img
                        src={preservedTakesImg}
                        alt="Piano keyboard beside saved rehearsal takes and acoustic waveforms"
                        className="h-full w-full object-cover"
                      />
                    </Surface>
                  </div>
                )}
                {activeStep === 5 && (
                  <div>
                    <div className="flex items-center justify-between pb-4">
                      <p className="type-eyebrow text-ink-tertiary">Step 06 · Private Sharing Door</p>
                      <span className="type-body-small font-medium text-ink-primary">Shared Only When You Choose</span>
                    </div>
                    <Separator />
                    <Surface tone="canvas" radius="control" className="mt-6 aspect-[16/10] overflow-hidden">
                      <img
                        src={privateSharingImg}
                        alt="Tablet displaying a private performance link beside studio headphones and sheet music"
                        className="h-full w-full object-cover"
                      />
                    </Surface>
                  </div>
                )}
              </MarketingMediaFrame>
            </div>
          </div>
        </div>
      </MarketingSection>

      {/* 4. THE PRACTICE STAND — Bold Asymmetric Split + Waveform + Accent Cards */}
      <MarketingSection id="practice" tone="panel" border="y" className="py-24 md:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left 5 Columns — Asymmetric Product Visual + Acoustic Waveform */}
          <Reveal className="lg:col-span-5" y={28}>
            <MarketingMediaFrame
              variant="asymmetric"
              accent="mint"
              label="Acoustic Practice Stand"
              badge={<Badge variant="secondary">Live Following</Badge>}
            >
              <Surface tone="canvas" radius="control" className="aspect-[16/10] overflow-hidden">
                <img
                  src={practiceStandImg}
                  alt="Acoustic Practice Stand highlighting the active piano measure in cobalt blue"
                  className="h-full w-full object-cover"
                />
              </Surface>
            </MarketingMediaFrame>
          </Reveal>

          {/* Right 7 Columns — Non-judgmental Practice Narrative & Feature Grid */}
          <div className="lg:col-span-7">
            <Reveal>
              <p className="type-eyebrow text-brand mb-4">
                02 · The Practice Stand
              </p>
              <h2 className="type-marketing-title text-balance text-ink-primary">
                Following your phrasing, <br />
                <span className="font-editorial italic">not policing your notes.</span>
              </h2>
            </Reveal>

            <Reveal delay={0.08}>
              <p className="mt-6 type-marketing-body text-ink-secondary max-w-xl">
                Traditional practice tools penalize every missed accidental with blaring red marks.
                Yueora listens quietly to acoustic piano through your microphone, tracking where you
                are on the score and following your phrase.
              </p>
            </Reveal>

            <Reveal delay={0.14}>
              <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <MarketingFeatureCard
                  tone="mint"
                  icon={Headphones}
                  title="Paced Following"
                  description="Respects expressive rubato, slowing down and accelerating naturally with you."
                />
                <MarketingFeatureCard
                  tone="brand-soft"
                  icon={Repeat}
                  title="Phrase Looping"
                  description="Select measures 14 to 22 with one tap to work through tricky transitions calmly."
                />
                <MarketingFeatureCard
                  tone="lilac"
                  icon={Heart}
                  title="Zero Accuracy Scoring"
                  description="No percentage grades, no stars, no shaming—just a quiet, supportive companion at the keys."
                  className="sm:col-span-2"
                />
              </div>
            </Reveal>
          </div>
        </div>
      </MarketingSection>

      {/* 5. PERSONAL REPERTOIRE — Asymmetrical Bento Showcase */}
      <MarketingSection id="repertoire" tone="canvas" className="py-24 md:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-14">
              <div>
                <p className="type-eyebrow text-brand mb-3">
                  03 · Personal Repertoire
                </p>
                <h2 className="type-marketing-title text-balance max-w-2xl text-ink-primary">
                  A music cabinet, <br />
                  <span className="font-editorial italic">not a cloud drive.</span>
                </h2>
              </div>
              <p className="type-marketing-body max-w-sm text-ink-secondary">
                Yueora doesn’t treat your music like generic files. Every piece is bound into living
                pages, complete with its practice timeline, saved takes, and personal notes.
              </p>
            </div>
          </Reveal>

          {/* Asymmetrical 12-Column Bento Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Primary Main Score Bento (7 Columns) */}
            <Reveal delay={0} className="lg:col-span-7 flex">
              <MarketingFeatureCard
                tone="neutral"
                interactive
                eyebrow="Debussy · Active Study"
                title="Clair de Lune"
                description="Suite bergamasque · Bar 14 · 2 takes preserved alongside your practice notes."
                footer="Personal Repertoire · Private Collection"
                className="w-full"
              >
                <Surface tone="canvas" radius="control" className="mt-6 aspect-[16/10] overflow-hidden">
                  <img
                    src={repertoireCollectionImg}
                    alt="Stacked sheet music folios beside a curated private repertoire tablet display"
                    className="h-full w-full object-cover"
                  />
                </Surface>
              </MarketingFeatureCard>
            </Reveal>

            {/* Right Supporting Bento Column (5 Columns) */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <Reveal delay={0.08} className="flex-1 flex">
                <MarketingFeatureCard
                  tone="lilac"
                  interactive
                  eyebrow="Satie · Polishing"
                  title="Gymnopédie No. 1"
                  description="Lent et douloureux · 3 takes preserved with fingerings synced."
                  className="w-full"
                >
                  <Surface tone="panel" radius="control" className="mt-4 aspect-[16/9] overflow-hidden">
                    <img
                      src={stepPaperScanImg}
                      alt="Printed piano score pages on a warm oak practice table"
                      className="h-full w-full object-cover"
                    />
                  </Surface>
                </MarketingFeatureCard>
              </Reveal>

              <Reveal delay={0.14}>
                <MarketingFeatureCard
                  tone="coral"
                  interactive
                  icon={Upload}
                  eyebrow="Import & Recognition"
                  title="Bring your own sheet music"
                  description="Drop a scan, camera photo, PDF, or MusicXML anytime to start playing."
                >
                  <div className="mt-5">
                    <MarketingButton asChild intent="secondary" size="md">
                      <Link to={primaryPlayDestination}>
                        <span>Add your first score</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </MarketingButton>
                  </div>
                </MarketingFeatureCard>
              </Reveal>
            </div>
          </div>
        </div>
      </MarketingSection>

      {/* 6. PRESERVED PERFORMANCES & INTIMATE SHARING */}
      <MarketingSection id="performances" tone="panel" border="y" className="py-24 md:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-14">
              <div>
                <p className="type-eyebrow text-brand mb-3">
                  04 · Preserved Moments &amp; Intimate Sharing
                </p>
                <h2 className="type-marketing-title text-balance max-w-2xl text-ink-primary">
                  Reflective memories, <br />
                  <span className="font-editorial italic">never vanity metrics.</span>
                </h2>
              </div>
              <p className="type-marketing-body max-w-sm text-ink-secondary">
                Music is not a productivity sprint. Preserve the takes you love beside your score and open
                the door only when you choose.
              </p>
            </div>
          </Reveal>

          <div className="grid gap-8 lg:grid-cols-2 min-w-0">
            <Reveal delay={0.05} className="min-w-0">
              <MarketingMediaFrame
                variant="layered"
                accent="lilac"
                label="Performance Memory & Progress"
                badge={<StatusIndicator tone="brand" label="Private Archive" />}
              >
                <Surface tone="canvas" radius="control" className="aspect-[16/10] overflow-hidden">
                  <img
                    src={preservedTakesImg}
                    alt="Preserved piano rehearsal takes stored privately beside acoustic waveforms"
                    className="h-full w-full object-cover"
                  />
                </Surface>
              </MarketingMediaFrame>
            </Reveal>

            <Reveal delay={0.1} className="min-w-0">
              <MarketingMediaFrame
                variant="layered"
                accent="mint"
                label="Private Sharing Door"
                badge={<RhythmGrid variant="card" className="h-8 w-20" />}
              >
                <Surface tone="canvas" radius="control" className="aspect-[16/10] overflow-hidden">
                  <img
                    src={privateSharingImg}
                    alt="Minimalist tablet interface for sharing a private piano performance link"
                    className="h-full w-full object-cover"
                  />
                </Surface>
              </MarketingMediaFrame>
            </Reveal>
          </div>
        </div>
      </MarketingSection>

      {/* 7. PRIVATE SANCTUARY BAND — Dedicated Cobalt Upper Layer Preceding Overlapping CTA */}
      <MarketingSection
        tone="brand"
        className="pt-20 md:pt-28 pb-36 sm:pb-44 md:pb-52"
        data-qa="landing-sanctuary-band"
      >
        <StaffRibbon
          variant="cta"
          inverse
          className="pointer-events-none absolute inset-x-0 top-6 h-40"
        />
        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 md:px-10 text-center">
          <h2 className="type-marketing-title text-balance max-w-2xl mx-auto text-brand-foreground">
            Made for quiet hours at the keys
          </h2>
          <p className="mt-4 type-marketing-body max-w-xl mx-auto text-brand-foreground">
            Every score, practice note, and rehearsal take stays yours—calm, acoustic, and private by default.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-4">
            <span className="flex items-center gap-2 type-body-small font-medium text-brand-foreground">
              <Check className="h-4 w-4" aria-hidden="true" />
              Paper &amp; PDF Scans
            </span>
            <span className="flex items-center gap-2 type-body-small font-medium text-brand-foreground">
              <Check className="h-4 w-4" aria-hidden="true" />
              MusicXML Import
            </span>
            <span className="flex items-center gap-2 type-body-small font-medium text-brand-foreground">
              <Check className="h-4 w-4" aria-hidden="true" />
              Acoustic Microphone Sync
            </span>
            <span className="flex items-center gap-2 type-body-small font-medium text-brand-foreground">
              <Check className="h-4 w-4" aria-hidden="true" />
              Zero Public Feed
            </span>
          </div>
        </div>
      </MarketingSection>

      {/* 8. FINAL MARGIN-STYLE OVERLAPPING CTA (Zero Images) */}
      <MarketingSection tone="canvas" className="pb-20 md:pb-24" data-qa="landing-final-cta">
        <MarketingOverlapPanel
          maxWidth="landing"
          overlap="deep"
          tone="panel"
          padding="lg"
          data-qa="landing-cta-card"
        >
          <div className="mx-auto max-w-2xl py-6 sm:py-10 md:py-12 text-center space-y-6">
            <p className="type-eyebrow text-brand">
              A Personal Sanctuary
            </p>
            <h2 className="type-marketing-title text-balance text-ink-primary">
              Play what you love.{' '}
              <span className="font-editorial italic text-brand">乐，是为了悦。</span>
            </h2>
            <p className="type-marketing-body text-ink-secondary max-w-xl mx-auto">
              Your music is waiting on your piano stand. Bring it into Yueora and start your
              journey with the pieces that already matter to you.
            </p>
            <div className="pt-2">
              <MarketingButton asChild intent="primary" size="cta">
                <Link to={primaryPlayDestination}>
                  <span>Start playing</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </MarketingButton>
            </div>
            <p className="type-metadata text-ink-tertiary">
              No card required for free tier · Private by default · Cancel anytime
            </p>
          </div>
        </MarketingOverlapPanel>
      </MarketingSection>
    </PublicShell>
  );
}
