// Who the player is, in words (game.md § Who are you? addendum): the new-game form's choices, and how a replay names
// its player on the command line.

import { DARROW_NPC, type NpcId } from '../../sim';

export interface WhoChoice {
  npc: NpcId | null;
  label: string;
  /** One line on what differs. */
  line: string;
  /** The player's fixed name; null when the player names them. */
  name: string | null;
}

export const WHO: readonly WhoChoice[] = [
  {
    npc: null,
    label: 'An original Red of Lykos',
    line: 'A new face in Clan Omicron, with a family of your own. The world decides what Darrow does.',
    name: null,
  },
  {
    npc: DARROW_NPC,
    label: 'Darrow of Lykos',
    line: 'A Helldiver of Clan Lambda, married to Eo. Your choices weigh on what becomes of her.',
    name: 'Darrow of Lykos',
  },
];

/** "Darrow of Lykos", or "Doran of Lykos, an original Red": an original can be given any name, Darrow's included. */
export const playedAs = (name: string, npc: NpcId | null): string => (npc === null ? `${name}, an original Red` : name);

/** The terminal command that replays a game. `choices` is the store's 0-based log; the CLI counts from 1. */
export function replayCommand(game: {
  seed: number;
  choices: readonly number[];
  npc: NpcId | null;
  canon?: boolean;
}): string {
  const books = game.canon ? ' --canon' : '';
  const who = game.npc === DARROW_NPC ? ' --darrow' : '';
  const choices = game.choices.length > 0 ? ` --choices ${game.choices.map((c) => String(c + 1)).join(',')}` : '';
  return `npm run simulate -- --interactive${who}${books} --seed ${String(game.seed)}${choices}`;
}
