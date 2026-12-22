// The strip across a card's top (game.md § Token additions): the crust in Act 1, the Gold frieze in Act 2, and the
// endings' surfaces. Decoration only.

export type SurfaceKind = 'act1' | 'act2' | 'dark' | 'exposed';

export const actSurface = (act: number): SurfaceKind => (act >= 2 ? 'act2' : 'act1');

export function Surface({ kind }: { kind: SurfaceKind }) {
  return <div className="game-surface" data-surface={kind} aria-hidden="true" />;
}
