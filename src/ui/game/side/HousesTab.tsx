// The Houses tab (Domus; game.md § Side tabs): each house's standard, temperament, power as a rumour word, the wars the
// world knows of, and your reputation with it. The Sons appear only once you've met them (the selector decides).

import { useMemo } from 'react';
import { housesView, type HouseRow } from '../../../sim';
import { useGame } from '../GameStoreContext';
import { Eyebrow, ROW_LINE, RumourTag, signed, StandardGlyph } from './parts';

export function HousesTabView({ houses }: { houses: readonly HouseRow[] }) {
  return (
    <div>
      <Eyebrow>Domus</Eyebrow>
      {houses.length === 0 ? (
        <p className="empty">You haven't heard of any house yet.</p>
      ) : (
        <ul className="m-0 list-none p-0" aria-label="Houses">
          {houses.map((h) => {
            const rebellion = h.kind === 'rebellion';
            return (
              <li key={h.faction.id} className={`${ROW_LINE} grid-cols-1 gap-0.5 ${h.alive ? '' : 'text-text-faint'}`}>
                <span>
                  <StandardGlyph mark={{ initial: h.initial, temperament: h.temperament, rebellion }} />
                  <b className={`font-semibold ${h.alive ? '' : 'line-through'}`}>{h.faction.name}</b>
                  {!h.alive && <span className="text-xs"> · fallen</span>}
                </span>
                <span className="pl-7 text-xs text-text-muted">
                  {rebellion ? (
                    'a rising, not a house'
                  ) : (
                    <>
                      {h.temperament} · <i>{h.power}</i>
                      <RumourTag />
                    </>
                  )}
                  {h.reputation !== 0 && (
                    <>
                      {' · your standing '}
                      <span className="font-mono text-text tabular-nums">{signed(h.reputation)}</span>{' '}
                      {h.reputationWord}
                    </>
                  )}
                </span>
                {h.holds.length > 0 && <span className="pl-7 text-xs text-text-muted">holds {h.holds.join(', ')}</span>}
                {h.conflicts.map((c) => (
                  <span key={c} className="pl-7 text-xs text-war">
                    {c}
                  </span>
                ))}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function HousesTab() {
  const game = useGame((s) => s.game);
  const houses = useMemo(() => (game ? housesView(game) : null), [game]);
  if (!houses) return null;
  return <HousesTabView houses={houses} />;
}
