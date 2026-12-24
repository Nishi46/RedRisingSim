// The strip across a card's top (game.md § Token additions, § Act 3 addendum): the crust in Act 1, the Gold frieze in
// Act 2, the frieze under a gold lintel in Act 3, and the endings' surfaces. Decoration only.
//
// At the Carving the crust dissolves into the gold rule (game.md § Motion), once: the first Act 2 strip drawn after an
// Act 1 one in this page carries data-shift="carving", which game.css animates. A reload straight into Act 2 has seen
// no Act 1 strip, so it doesn't replay; reduced motion makes it a cut.

import { useEffect, useState } from 'react';

export type SurfaceKind = 'act1' | 'act2' | 'act3' | 'dark' | 'exposed' | 'rising';

export const actSurface = (act: number): SurfaceKind => (act >= 3 ? 'act3' : act >= 2 ? 'act2' : 'act1');

/** The last act strip drawn in this page (cards, results and endings remount the strip, so it lives here). */
let lastActStrip: SurfaceKind | null = null;

/** For tests: forget the last strip, as a fresh page would. */
export function resetSurfaceMemory(): void {
  lastActStrip = null;
}

export function Surface({ kind }: { kind: SurfaceKind }) {
  const [carving] = useState(() => kind === 'act2' && lastActStrip === 'act1');
  useEffect(() => {
    if (kind === 'act1' || kind === 'act2' || kind === 'act3') lastActStrip = kind;
  }, [kind]);
  return (
    <div
      className="game-surface"
      data-surface={kind}
      {...(carving ? { 'data-shift': 'carving' } : {})}
      aria-hidden="true"
    />
  );
}
