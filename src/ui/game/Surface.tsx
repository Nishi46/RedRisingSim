// The strip across a card's top (game.md § Token additions, § Act 3 addendum): the crust in Act 1, the Gold frieze in
// Act 2, the frieze under a gold lintel in Act 3, and the endings' surfaces. Decoration only.
//
// At the Carving the crust dissolves into the gold rule (game.md § Motion), once: the first Act 2 strip drawn after an
// Act 1 one in this page carries data-shift="carving", which game.css animates. A reload straight into Act 2 has seen
// no Act 1 strip, so it doesn't replay; reduced motion makes it a cut. In Act 4 the strip is the side's: the risen crust,
// or the Gold frieze. The result that changes sides passes `turning`, and the frieze dissolves into the crust.

import { useEffect, useState } from 'react';
import type { Color, WarSide } from '../../sim';

/** 'court' is Act 2's frieze for someone born to it (the heir): never a change of face, so it has no Carving to play. */
export type SurfaceKind = 'act1' | 'court' | 'act2' | 'act3' | 'dark' | 'exposed' | 'rising';

/** The strip of an act, for a player born this Color (the Reds by default). */
export const actSurface = (act: number, side: WarSide | null = null, born: Color = 'red'): SurfaceKind =>
  side === 'rising' ? 'rising' : act >= 3 ? 'act3' : born === 'gold' ? 'court' : act >= 2 ? 'act2' : 'act1';

/** The last act strip drawn in this page (cards, results and endings remount the strip, so it lives here). */
let lastActStrip: SurfaceKind | null = null;

/** For tests: forget the last strip, as a fresh page would. */
export function resetSurfaceMemory(): void {
  lastActStrip = null;
}

export function Surface({ kind, turning = false }: { kind: SurfaceKind; turning?: boolean }) {
  const [carving] = useState(() => kind === 'act2' && lastActStrip === 'act1');
  useEffect(() => {
    if (kind === 'act1' || kind === 'court' || kind === 'act2' || kind === 'act3' || kind === 'rising')
      lastActStrip = kind;
  }, [kind]);
  return (
    <div
      className="game-surface"
      data-surface={kind}
      {...(carving ? { 'data-shift': 'carving' } : turning ? { 'data-shift': 'turning' } : {})}
      aria-hidden="true"
    />
  );
}
