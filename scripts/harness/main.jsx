import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, Banknote, Coins } from 'lucide-react';
import './harness.css';
import StatCard from '../fixtures/numis-frozen/src/components/collection/StatCard.jsx';
import ItemCard from '../fixtures/numis-frozen/src/components/collection/ItemCard.jsx';

const SAMPLE_COIN = {
  id: 'frozen-coin-1',
  name: '20 Francs Marianne Coq',
  country: 'France',
  year: 1912,
  condition: 'SUP',
  metal: 'or',
  rarity: 'peu_commune',
  estimated_value: 460,
  purchase_price: 380,
};

function FrozenNumisHarnessApp() {
  const [chartMode, setChartMode] = useState('country');
  const [activeType, setActiveType] = useState('coin');

  return (
    <div
      data-qa="frozen-harness-ready"
      className="min-h-screen bg-background text-foreground p-6 md:p-10 max-w-6xl mx-auto space-y-10"
    >
      <header>
        <h1 className="font-heading text-3xl font-bold text-foreground">
          Frozen NumisCollection Reference Runtime Harness
        </h1>
        <p className="text-muted-foreground font-body mt-1 break-words">
          Compiles checked-in fixtures from tinghui0912/NumisCollection (commit efd2af4c)
        </p>
      </header>

      {/* 1. Frozen StatCard fixture */}
      <section className="space-y-3">
        <h2 className="font-heading text-lg font-semibold">Frozen StatCard</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div data-qa="frozen-stat-card-wrap">
            <StatCard
              title="Total Pieces"
              value="42"
              subtitle="18 coins · 24 notes"
              icon={Coins}
              delay={0}
            />
          </div>
        </div>
      </section>

      {/* 2. Frozen ItemCard fixture */}
      <section className="space-y-3">
        <h2 className="font-heading text-lg font-semibold">Frozen ItemCard</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div data-qa="frozen-item-card-wrap">
            <ItemCard
              item={SAMPLE_COIN}
              type="coin"
              index={0}
              onClick={() => {}}
            />
          </div>
        </div>
      </section>

      {/* 3. Frozen Dashboard QuickLink markup (Dashboard.jsx L216-232) */}
      <section className="space-y-3">
        <h2 className="font-heading text-lg font-semibold">Frozen QuickLink</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <a
            href="#coins"
            onClick={(e) => e.preventDefault()}
            className="group"
            data-qa="frozen-quick-link-group"
          >
            <div
              data-qa="frozen-quick-link-card"
              className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl p-6 border border-primary/10 flex items-center justify-between hover:border-primary/30 transition-all"
            >
              <div className="flex items-center gap-4">
                <Coins className="w-8 h-8 text-primary" data-qa="frozen-quick-link-icon" />
                <div>
                  <p className="font-heading font-semibold text-foreground" data-qa="frozen-quick-link-title">
                    Voir les pièces
                  </p>
                  <p className="text-sm text-muted-foreground font-body" data-qa="frozen-quick-link-desc">
                    18 pièces dans la collection
                  </p>
                </div>
              </div>
              <ArrowRight
                className="w-5 h-5 text-primary group-hover:translate-x-1 transition-transform"
                data-qa="frozen-quick-link-arrow"
              />
            </div>
          </a>
        </div>
      </section>

      {/* 4. Frozen Switchers: Compact (Dashboard.jsx L125-139) & Regular (Estimation.jsx L42-55) */}
      <section className="space-y-4">
        <h2 className="font-heading text-lg font-semibold">Frozen Switchers</h2>
        <div className="flex flex-wrap items-center gap-6">
          <div
            data-qa="frozen-compact-switcher"
            className="flex gap-1 bg-muted rounded-lg p-1 w-fit"
          >
            {[
              { key: 'country', label: 'Pays' },
              { key: 'type', label: 'Type' },
              { key: 'category', label: 'Catégorie' },
            ].map(({ key, label }) => (
              <button
                key={key}
                type="button"
                data-qa={`frozen-compact-item-${key}`}
                data-active={chartMode === key ? 'true' : 'false'}
                onClick={() => setChartMode(key)}
                className={`px-3 py-1 rounded-md text-xs font-body font-medium transition-colors ${
                  chartMode === key
                    ? 'bg-card shadow text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div
            data-qa="frozen-regular-switcher"
            className="flex gap-1 bg-muted/50 rounded-xl p-1 w-fit"
          >
            <button
              type="button"
              data-qa="frozen-regular-item-coin"
              data-active={activeType === 'coin' ? 'true' : 'false'}
              onClick={() => setActiveType('coin')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-body font-medium transition-colors ${
                activeType === 'coin'
                  ? 'bg-card shadow text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Coins className="w-4 h-4" /> Pièce
            </button>
            <button
              type="button"
              data-qa="frozen-regular-item-banknote"
              data-active={activeType === 'banknote' ? 'true' : 'false'}
              onClick={() => setActiveType('banknote')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-body font-medium transition-colors ${
                activeType === 'banknote'
                  ? 'bg-card shadow text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Banknote className="w-4 h-4" /> Billet
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<FrozenNumisHarnessApp />);
