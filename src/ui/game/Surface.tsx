// The strip across a card's top (game.md § Token additions, § Act 3 addendum): the crust in Act 1, the Gold frieze in
// Act 2, the frieze under a gold lintel in Act 3, and the endings' surfaces. Decoration only.

export type SurfaceKind = 'act1' | 'act2' | 'act3' | 'dark' | 'exposed' | 'rising';

export const actSurface = (act: number): SurfaceKind => (act >= 3 ? 'act3' : act >= 2 ? 'act2' : 'act1');

export function Surface({ kind }: { kind: SurfaceKind }) {
  return <div className="game-surface" data-surface={kind} aria-hidden="true" />;
}
