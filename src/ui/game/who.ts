// Who the player is, in words (game.md § Who are you? addendum): the new-game form's choices, and how a replay names
// its player on the command line.

import { DARROW_NPC, HEIR_NPC, type NpcId } from '../../sim';

export interface WhoChoice {
  npc: NpcId | null;
  label: string;
  /** One line on what differs. */
  line: string;
  /** The player's fixed name; null when the player names them. */
  name: string | null;
  /** The name box: its label, and an example. */
  nameLabel: string;
  placeholder: string;
}

export const WHO: readonly WhoChoice[] = [
  {
    npc: null,
    label: 'An original Red of Lykos',
    line: 'A new face in Clan Omicron, with a family of your own. The world decides what Darrow does.',
    name: null,
    nameLabel: 'Your name (or leave it to the clan)',
    placeholder: 'Doran of Lykos',
  },
  {
    npc: DARROW_NPC,
    label: 'Darrow of Lykos',
    line: 'A Helldiver of Clan Lambda, married to Eo. Your choices weigh on what becomes of her.',
    name: 'Darrow of Lykos',
    nameLabel: 'Your name',
    placeholder: 'Darrow of Lykos',
  },
  {
    npc: HEIR_NPC,
    label: 'A Gold of a small house',
    line: 'A house in debt. Your family pays for what you do.',
    name: null,
    // newGame adds the house's name to a bare first name.
    nameLabel: 'First name (your house’s is added), or blank',
    placeholder: 'Portia',
  },
];

/** What the player is, for the ones who can be given any name, Darrow's included; null for Darrow. */
export const whatTheyAre = (npc: NpcId | null): string | null =>
  npc === null ? 'an original Red' : npc === HEIR_NPC ? 'a Gold of a small house' : null;

/** "Darrow of Lykos", "Doran of Lykos, an original Red" or "Portia au Valerii, a Gold of a small house". */
export const playedAs = (name: string, npc: NpcId | null): string => {
  const what = whatTheyAre(npc);
  return what === null ? name : `${name}, ${what}`;
};

/** The terminal command that replays a game. `choices` is the store's 0-based log; the CLI counts from 1. */
export function replayCommand(game: {
  seed: number;
  choices: readonly number[];
  npc: NpcId | null;
  canon?: boolean;
}): string {
  const books = game.canon ? ' --canon' : '';
  const who = game.npc === DARROW_NPC ? ' --darrow' : game.npc === HEIR_NPC ? ' --heir' : '';
  const choices = game.choices.length > 0 ? ` --choices ${game.choices.map((c) => String(c + 1)).join(',')}` : '';
  return `npm run simulate -- --interactive${who}${books} --seed ${String(game.seed)}${choices}`;
}
