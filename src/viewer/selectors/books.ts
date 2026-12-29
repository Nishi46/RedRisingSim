// What became of each beat of the books in the world on screen, in words (viewer.md § The books).

import {
  canonProgress,
  type CanonBook,
  type CanonBeat,
  type CanonProgress,
  type CanonStatus,
  type GameState,
  type WorldEvent,
} from '../../sim';

export const STATUS_WORDS: Record<CanonStatus, string> = {
  happened: 'Happened',
  otherwise: 'Happened another way',
  missed: 'Missed',
  waiting: 'Still to come',
  yours: 'Your story covers it',
};

/** Read from this season's state alone, so nothing later shows. A canon world is held against its own beats. */
export const booksSoFar = (state: GameState, book: CanonBook | null): CanonProgress[] => {
  const beats = state.canon ?? book;
  return beats ? canonProgress(state, beats) : [];
};

/** "2 of 4 came · 1 missed · 1 still to come". `turn` 0 adds how to begin. */
export function booksTally(progress: readonly CanonProgress[], turn: number): string {
  const count = (...statuses: CanonStatus[]) => progress.filter((p) => statuses.includes(p.status)).length;
  const came = count('happened', 'otherwise');
  const missed = count('missed');
  const waiting = count('waiting');
  const yours = count('yours');
  const all = came + missed + waiting;
  const story = `${String(yours)} in your story`;
  if (all === 0) return story;
  if (waiting === all) {
    return ['Nothing from the books yet.', yours > 0 && `${story}.`, turn === 0 && 'Press Play.']
      .filter(Boolean)
      .join(' ');
  }
  const parts = [
    `${String(came)} of ${String(all)} came`,
    missed > 0 && `${String(missed)} missed`,
    waiting > 0 && `${String(waiting)} still to come`,
    yours > 0 && story,
  ].filter(Boolean);
  return parts.join(' · ') + (waiting === 0 ? '. That is the whole list; the world goes on.' : '');
}

/** The beat that pushed this event into the world, or null if it came by itself. */
export const beatBehind = (state: Pick<GameState, 'canon'>, event: WorldEvent): CanonBeat | null =>
  state.canon?.beats.find((b) => event.tags.includes(`canon:${b.id}`)) ?? null;
