// The ending (game.md § End screen), minimal: the heading and the end text on the ending's surface. The full end
// screen (your story, the replay, the actions) is ticket 4.5.

import { useRef } from 'react';
import type { EndStatus } from '../../sim';
import { useFocusOn } from './focus';
import { paragraphs } from './format';
import { Surface, type SurfaceKind } from './Surface';

const ENDINGS: Record<EndStatus, { heading: string; sub?: string; surface: SurfaceKind }> = {
  dead: { heading: 'You died.', surface: 'dark' },
  broken: { heading: 'You broke.', surface: 'dark' },
  exposed: { heading: 'You were found out.', surface: 'exposed' },
  quiet: { heading: 'You chose a quiet life.', surface: 'act1' },
  won: { heading: 'You made it.', sub: 'To be continued.', surface: 'act2' },
};

export function EndPlaceholder({ status, endText }: { status: EndStatus; endText: string | null }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const end = ENDINGS[status];
  useFocusOn(heading, status);
  return (
    <article className="game-card panel" aria-labelledby="game-end-heading" data-ending={status}>
      <Surface kind={end.surface} />
      <div className="game-card-in">
        <span className="eyebrow" aria-hidden="true">
          Finis
        </span>
        <h1 ref={heading} id="game-end-heading" className="game-end-h" tabIndex={-1}>
          {end.heading}
          {end.sub && <span className="game-end-sub">{end.sub}</span>}
        </h1>
        {endText !== null &&
          paragraphs(endText).map((p, i) => (
            <p key={i} className="game-story">
              {p}
            </p>
          ))}
      </div>
    </article>
  );
}
