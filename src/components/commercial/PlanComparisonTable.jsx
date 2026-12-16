import React from 'react';
import { Check } from 'lucide-react';
import { Surface } from '@/components/patterns/Surface';

function renderVal(v) {
  if (v === true) return <Check className="mx-auto h-4 w-4 text-ink-primary" />;
  if (v === false) return <span className="text-ink-tertiary">—</span>;
  return v;
}

/**
 * PlanComparisonTable — side-by-side plan capability comparison matrix.
 * @param {{ features?: Array<{ key: string, label: string }>, plans?: Record<string, any> }} props
 */
export default function PlanComparisonTable({ features = [], plans = {} }) {
  return (
    <Surface className="overflow-x-auto">
      <table className="w-full type-body-small">
        <thead>
          <tr className="border-b border-line-subtle bg-neutral-muted/40">
            <th className="px-6 py-4 text-left font-medium text-ink-secondary">Feature</th>
            <th className="px-6 py-4 text-center font-medium text-ink-primary">Free</th>
            <th className="px-6 py-4 text-center font-medium text-ink-primary bg-neutral-muted/30">Plus</th>
            <th className="px-6 py-4 text-center font-medium text-ink-primary">Pro</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line-subtle">
          {features.map((f) => (
            <tr key={f.key} className="hover:bg-neutral-hover transition-colors">
              <td className="px-6 py-4 text-ink-secondary">{f.label}</td>
              <td className="px-6 py-4 text-center text-ink-primary">{renderVal(plans.free?.[f.key])}</td>
              <td className="px-6 py-4 text-center font-medium text-ink-primary bg-neutral-muted/30">{renderVal(plans.plus?.[f.key])}</td>
              <td className="px-6 py-4 text-center font-medium text-ink-primary">{renderVal(plans.pro?.[f.key])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Surface>
  );
}
