import { Link } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { usePrototypeStore } from '@/stores/prototypeStore';
import PublicShell from '@/components/public/PublicShell';
import AppPage from '@/components/patterns/AppPage';
import Surface from '@/components/patterns/Surface';
import { Separator } from '@/components/ui/separator';
import MarketingSection from '@/components/public/MarketingSection';
import MarketingFeatureCard from '@/components/public/MarketingFeatureCard';
import MarketingMediaFrame from '@/components/public/MarketingMediaFrame';
import Reveal from '@/components/public/Reveal';
import ScoreStack from '@/components/visuals/ScoreStack';
import StaffRibbon from '@/components/visuals/StaffRibbon';
import AudioWaveform from '@/components/visuals/AudioWaveform';
import RhythmGrid from '@/components/visuals/RhythmGrid';
import MarketingGraphic from '@/components/visuals/MarketingGraphic';
import { Button } from '@/components/ui/button';
import { Music2, Heart, Eye, TrendingUp, Shield, ArrowRight } from 'lucide-react';

export default function About() {
  const { isAuthenticated } = useAuth();
  const scores = usePrototypeStore((s) => s.scores);
  const activeScoresCount = (scores || []).filter((s) => s.ownership !== 'trash').length;
  const ctaDestination = isAuthenticated ? (activeScoresCount > 0 ? '/practice' : '/add-score') : '/register';

  return (
    <PublicShell>
      <AppPage size="full" padding="none" data-qa="about-page">
        {/* 1. Asymmetric Brand Hero — Layered ScoreStack + Editorial Manifesto */}
        <MarketingSection tone="canvas" className="pt-28 pb-20 md:pt-36 md:pb-28">
          <StaffRibbon
            variant="subtle"
            className="pointer-events-none absolute inset-x-0 top-20 h-16 md:h-20"
          />
          <MarketingGraphic
            kind="arc"
            tone="lilac"
            position="about-top-right"
          />

          <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            {/* Left 5 Columns: Layered Sheet Music Visual */}
            <Reveal className="lg:col-span-5" y={28}>
              <MarketingMediaFrame
                variant="layered"
                accent="lilac"
                label="Personal Repertoire"
              >
                <ScoreStack
                  seed="about-score-clair"
                  title="Clair de Lune"
                  subtitle="Claude Debussy · Suite bergamasque"
                />
              </MarketingMediaFrame>
            </Reveal>

            {/* Right 7 Columns: Editorial Manifesto */}
            <div className="lg:col-span-7">
              <Reveal>
                <p className="type-eyebrow text-brand mb-4">
                  About · Why Yueora Exists
                </p>
                <h1 className="type-marketing-title text-balance text-ink-primary">
                  Music is meant to be enjoyed.
                </h1>
                <p className="mt-4 type-editorial-quote text-ink-secondary">
                  乐，是为了悦。
                </p>
              </Reveal>

              <Reveal delay={0.08}>
                <div className="mt-7 space-y-5 type-marketing-body text-ink-secondary max-w-xl">
                  <p>
                    You don’t have to play for an exam, a competition, or anyone else’s expectations.
                    Music in your home does not need to justify itself with certificates or daily practice streaks.
                  </p>
                  <p>
                    We built Yueora because modern practice tools treat music as an obligation: a syllabus to fulfill,
                    a streak to protect, and a stream of red error highlights telling you what you did wrong.
                  </p>
                  <p className="font-medium text-ink-primary">
                    We believe loving a piece is reason enough to play it.
                  </p>
                </div>
              </Reveal>

              <Reveal delay={0.14}>
                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <MarketingFeatureCard
                    tone="neutral"
                    eyebrow="Traditional Tools"
                    title="“Here is what you must practice.”"
                    description="A curriculum, a syllabus, daily streak badges, and forced grading matrices."
                  />
                  <MarketingFeatureCard
                    tone="brand-soft"
                    eyebrow="Yueora Sanctuary"
                    title="“What do you feel like playing?”"
                    description="You bring the sheet music that already matters to you. Everything follows from your devotion."
                  />
                </div>
              </Reveal>
            </div>
          </div>
        </MarketingSection>

        {/* 2. Etymology Section — The Sound & Meaning */}
        <MarketingSection tone="panel" border="y" className="py-24 md:py-32">
          <div className="max-w-7xl mx-auto px-6 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5">
              <Reveal>
                <p className="type-eyebrow text-brand mb-4">Etymology &amp; Philosophy</p>
                <h2 className="type-marketing-title text-ink-primary text-balance">
                  Why &ldquo;Yueora&rdquo;
                </h2>
                <div className="mt-6 flex items-baseline gap-4">
                  {/* ds-allow: decorative brand hanzi glyph artwork */}
                  <span className="font-editorial text-6xl md:text-7xl text-ink-primary font-medium">乐</span>
                  {/* ds-allow: decorative brand hanzi glyph artwork */}
                  <span className="text-xl text-brand font-serif italic">+</span>
                  {/* ds-allow: decorative brand hanzi glyph artwork */}
                  <span className="font-editorial text-6xl md:text-7xl text-ink-primary font-medium">悦</span>
                </div>
                <AudioWaveform compact className="mt-6 max-w-[220px]" />
              </Reveal>
            </div>

            <div className="lg:col-span-7">
              <Reveal delay={0.08}>
                <div className="space-y-5 type-marketing-body text-ink-secondary max-w-2xl">
                  <p>
                    In Chinese, <span className="font-medium text-ink-primary">乐 (yuè)</span> means music,
                    while <span className="font-medium text-ink-primary">悦 (yuè)</span> carries the idea of joy and quiet delight.
                  </p>
                  <p>
                    Different characters. The exact same sound.
                  </p>
                  <p>
                    For thousands of years in classical thought, music was never separated from happiness.
                    Over time, institutional pedagogy turned music into an exercise of discipline and stress.
                  </p>
                  <p className="type-editorial-quote text-ink-primary pt-2">
                    To us, they belong together: 乐，是为了悦。
                  </p>
                </div>
              </Reveal>
            </div>
          </div>
        </MarketingSection>

        {/* 3. Four Core Principles — Creative Accent Cards */}
        <MarketingSection tone="canvas" className="py-24 md:py-32">
          <div className="max-w-7xl mx-auto px-6 md:px-10">
            <Reveal>
              <div className="mb-14 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
                <div className="max-w-2xl">
                  <p className="type-eyebrow text-brand mb-3">Core Principles</p>
                  <h2 className="type-marketing-title text-ink-primary text-balance">
                    How we make design decisions.
                  </h2>
                </div>
                <RhythmGrid variant="corner" className="hidden md:block w-28 h-14 shrink-0" />
              </div>
            </Reveal>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <Reveal delay={0.04} y={24}>
                <MarketingFeatureCard
                  tone="brand-soft"
                  interactive
                  icon={Music2}
                  title="Choice over curriculum"
                  description="You decide what to play. No mandated progression, no grading hurdles, no arbitrary prerequisites."
                  footer="Autonomy"
                  className="h-full"
                />
              </Reveal>

              <Reveal delay={0.08} y={24}>
                <MarketingFeatureCard
                  tone="coral"
                  interactive
                  icon={Heart}
                  title="Joy over obligation"
                  description="Liking a piece is reason enough. You never have to justify playing a pop ballad or a favorite prelude."
                  footer="Affection"
                  className="h-full"
                />
              </Reveal>

              <Reveal delay={0.12} y={24}>
                <MarketingFeatureCard
                  tone="lilac"
                  interactive
                  icon={Eye}
                  title="Feedback without judgment"
                  description="Acoustic cues help you listen and hear where you stopped, without humiliating red failure marks."
                  footer="Listening"
                  className="h-full"
                />
              </Reveal>

              <Reveal delay={0.16} y={24}>
                <MarketingFeatureCard
                  tone="mint"
                  interactive
                  icon={TrendingUp}
                  title="Progress without pressure"
                  description="Progress is worth seeing, not worrying about. If you leave for two months, Yueora warmly welcomes you back."
                  footer="Serenity"
                  className="h-full"
                />
              </Reveal>
            </div>
          </div>
        </MarketingSection>

        {/* 4. Companion, Not Coach & Sanctuary Guarantees (Lilac Accent Band) */}
        <MarketingSection tone="lilac" border="y" className="py-24 md:py-32">
          <div className="max-w-7xl mx-auto px-6 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-6">
              <Reveal>
                <p className="type-eyebrow text-ink-primary mb-4">Philosophy</p>
                <h2 className="type-marketing-title text-ink-primary">
                  A companion, not a coach.
                </h2>
                <div className="mt-6 space-y-4 type-marketing-body text-ink-primary">
                  <p>
                    Yueora isn’t here to tell you whether you’ve practiced enough.
                  </p>
                  <p>
                    When you sit at your instrument, it helps you get back into the music.
                    When a bar feels difficult, it helps you isolate the phrase and loop it slowly.
                  </p>
                  <p>
                    If you haven’t played for a month, it doesn’t scold you with push notifications.
                    The sheet music will still be waiting right where you left it.
                  </p>
                </div>
              </Reveal>
            </div>

            <div className="lg:col-span-6">
              <Reveal delay={0.1}>
                <Surface tone="panel" elevation="raised" padding="lg" className="p-8 sm:p-10">
                  <div className="flex items-center gap-3 mb-6">
                    <Shield className="w-6 h-6 text-brand shrink-0" />
                    <h3 className="type-section-title text-ink-primary">
                      Your repertoire is private.
                    </h3>
                  </div>
                  <div className="space-y-4 type-body text-ink-secondary">
                    <p>
                      Your scores, recordings, and rehearsal notes belong exclusively to you.
                      We do not sell your practice audio, train public AI models on your private playing,
                      or transform your musical library into an open social feed.
                    </p>
                    <p>
                      When you want to share a take with a friend, teacher, or family member,
                      you open the door with an intimate private link—on your terms.
                    </p>
                  </div>
                  <Separator className="mt-8" />
                  <div className="pt-6 flex items-center justify-between type-metadata text-ink-tertiary">
                    <span>Encrypted Repertoire</span>
                    <span>Zero Public Discoverability</span>
                  </div>
                </Surface>
              </Reveal>
            </div>
          </div>
        </MarketingSection>

        {/* 5. Final Cobalt Conversion Block */}
        <MarketingSection tone="brand" className="py-24 md:py-32">
          <StaffRibbon
            variant="cta"
            inverse
            className="pointer-events-none absolute inset-x-0 top-6 h-40"
          />
          <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <Reveal>
                <p className="type-eyebrow text-brand-foreground/90 mb-4">
                  Start Your Sanctuary
                </p>
                <h2 className="type-marketing-title text-brand-foreground">
                  Play what you love.
                  <br />
                  <span className="font-editorial italic text-accent-lilac">
                    Bring the music that matters.
                  </span>
                </h2>
                <p className="mt-6 max-w-xl type-marketing-body text-brand-foreground/90">
                  Begin with whatever is sitting on your piano right now. Free to start, private forever.
                </p>
              </Reveal>
            </div>

            <div className="lg:col-span-5">
              <Reveal delay={0.08}>
                <Surface tone="panel" elevation="overlay" padding="lg" className="md:p-8 flex flex-col gap-3">
                  <Button
                    asChild
                    intent="primary"
                    size="xl"
                    className="w-full"
                  >
                    <Link to={ctaDestination}>
                      <span>Start playing free</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </Button>
                  {!isAuthenticated && (
                    <Button
                      asChild
                      intent="secondary"
                      size="xl"
                      className="w-full"
                    >
                      <Link to="/login">Sign into your repertoire</Link>
                    </Button>
                  )}
                </Surface>
              </Reveal>
            </div>
          </div>
        </MarketingSection>
      </AppPage>
    </PublicShell>
  );
}
