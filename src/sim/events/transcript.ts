// The game as plain text, for playing in a terminal (`npm run simulate -- --interactive`, ticket 3.7). Pure: the
// script does the reading and printing, these build the lines.

import type { EndStatus, GameState } from '../types';
import { seasonLabel } from '../world/helpers';
import type { PendingView } from './advance';
import { requirePlayer } from './conditions';
import { newsHeard } from './mask';

const ENDINGS: Record<EndStatus, string> = {
  dead: 'You died.',
  broken: 'You broke.',
  exposed: 'You were found out.',
  quiet: 'You chose a quiet life.',
  won: 'You made it.',
};

/** "Spring 737 · Act 1 · Orla of Lykos at Lykos · health 80 · morale 60" */
export function statusLine(state: GameState): string {
  const p = requirePlayer(state, 'the status line');
  const place = state.world.locations[p.location]?.name ?? p.location;
  return [
    seasonLabel(state.turn, state.startYear),
    `Act ${String(state.act)}`,
    `${p.name} at ${place}`,
    `health ${String(p.health)}`,
    `morale ${String(p.morale)}`,
  ].join(' · ');
}

/** The waiting card: title, text, then the choices numbered from 1, with the odds of their rolls or why they're shut. */
export function cardLines(view: PendingView): string[] {
  const choices = view.choices.map((c, i) => {
    const odds = c.odds.length > 0 ? ` (${c.odds.join(', ')})` : '';
    const shut = c.enabled ? '' : ` [${lowerFirst(c.reason ?? 'not available')}]`;
    return `  ${String(i + 1)}. ${c.label}${odds}${shut}`;
  });
  return [view.title, '', view.text, '', ...choices];
}

/** The typed answer as a choice index, or what to say instead. */
export function parseChoice(input: string, view: PendingView): { choice: number } | { error: string } {
  const n = Number(input.trim());
  const count = view.choices.length;
  if (input.trim() === '' || !Number.isInteger(n) || n < 1 || n > count) {
    return { error: `Type a number from 1 to ${String(count)}, or q to quit.` };
  }
  const c = view.choices[n - 1];
  if (c && !c.enabled) return { error: `Choice ${String(n)} ${lowerFirst(c.reason ?? 'is not available')}.` };
  return { choice: n - 1 };
}

/**
 * What happened between two states: the choice's result texts, the story lines it wrote, the world's news from where
 * the player was or is (indented), then the ending, or the new status line while the game goes on.
 */
export function turnLines(before: GameState, after: GameState): string[] {
  const lines = [...(after.lastResult?.texts ?? [])];
  const places = new Set<string | undefined>([before.player?.location, after.player?.location]);
  for (const e of newsHeard(before, after)) {
    if (e.type === 'story') lines.push(e.text);
    else if (e.refs.some((r) => places.has(r))) lines.push(`  ${e.text}`);
  }
  if (after.status === 'playing') return [...lines, '', statusLine(after)];
  const endText = after.lastResult?.endText;
  return [...lines, ...(endText ? [endText] : []), `== ${ENDINGS[after.status]} ==`];
}

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}
