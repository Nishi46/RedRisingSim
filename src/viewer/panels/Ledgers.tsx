// The Ledgers tab (viewer.md § Ledgers): four charts on glass over the computed seasons, each with the gold cursor at
// the timeline's season and its values pinned underneath. Clicking a chart scrubs to that season.

import { useViewer } from '../StoreContext';
import { He3Chart } from './ledgers/He3Chart';
import { HousePowerChart } from './ledgers/HousePowerChart';
import { SonsChart } from './ledgers/SonsChart';
import { UnrestHeatmap } from './ledgers/UnrestHeatmap';

export function Ledgers() {
  const computed = useViewer((s) => s.history.length);
  return (
    <section
      className="absolute inset-0 overflow-auto px-6 pt-14 pb-6 max-lg:px-3 max-lg:pt-3 max-lg:pb-16"
      aria-label="Ledgers"
    >
      <span className="eyebrow" aria-hidden="true">
        Rationes
      </span>
      <h2 className="panel-title">Ledgers</h2>
      {computed < 2 && (
        <p className="empty">Only season 0 is computed. Press Play or scrub ahead and the ledgers fill in.</p>
      )}
      <div className="grid gap-1.5 lg:grid-cols-2">
        <HousePowerChart />
        <UnrestHeatmap />
        <He3Chart />
        <SonsChart />
      </div>
    </section>
  );
}
