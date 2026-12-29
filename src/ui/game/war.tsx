// Act 4's words and small pieces on the card (game.md § Act 4 on the game screen): the side line, the war row over
// every card, and how a holder and a place are written. The selectors decide every fact; only wording lives here.

import type { FactionMark, HolderRef, NamedRef, PlaceNote, WarOutcome, WarSide, WarView } from '../../sim';
import { StandardGlyph, standardOf } from './side/parts';

/** The war row's button: closing the World tab it opened gives focus back to it. */
export const WAR_BUTTON_ID = 'game-war-button';

export const OUTCOME_WORDS: Record<WarOutcome, string> = {
  freed: 'Mars freed',
  truce: 'a truce',
  crushed: 'the rising crushed',
};

/** A name inside a line: "The Sons of Ares" → "the Sons of Ares". At the start of one it keeps its capital. */
export const mid = (name: string): string => name.replace(/^The /, 'the ');

/** The Sons of Ares hold; every house, the Sovereign and the Rim holds. */
const holds = (holder: HolderRef): string => (holder.mark.kind === 'rebellion' ? 'hold' : 'holds');

/** "House Telemanus holds it · by road from Yorkton": what a choice's place means. */
export function placeNoteWords({ holder, location, named, from }: PlaceNote): string {
  const who = `${holder.name} ${holds(holder)} ${named ? 'it' : mid(location.name)}`;
  if (from === null) return who;
  return `${who} · by ${from.lane === 'surface' ? 'road' : 'lift'} from ${mid(from.location.name)}`;
}

export const SIDE_LINE: Record<WarSide, string> = {
  rising: 'With the rising',
  gold: 'With the Society, still hidden',
};

/** Which side you are on: the same standard and the same words in the You panel and on the card. */
export function SideLine({ side, standard }: { side: WarSide; standard: FactionMark }) {
  return (
    <div className="game-sideline">
      <StandardGlyph mark={standardOf(standard)} />
      {SIDE_LINE[side]}
    </div>
  );
}

/** What the war row shows. `standard` is null once the player's own side line would be a lie (the mask is off). */
export interface Front {
  side: WarSide;
  standard: FactionMark | null;
  war: WarView;
  /** Opens the war in the World tab. */
  onShow: () => void;
}

export function WarRow({ side, standard, war, onShow }: Front) {
  const count = `Sons hold ${String(war.held)} of 9 · ${OUTCOME_WORDS[war.outcome]}`;
  return (
    <div className="game-warrow">
      {standard && <SideLine side={side} standard={standard} />}
      <button
        type="button"
        id={WAR_BUTTON_ID}
        className="game-link game-warlink"
        aria-label={`${count}${war.phase === 'on' ? ' if it ended this season' : ''}. Show the war in the World tab`}
        onClick={onShow}
      >
        {count}
      </button>
    </div>
  );
}

/** Under the title of a card about one place: who holds it, and whether it is being fought over. */
export function PlaceLine({ place }: { place: PlaceNote }) {
  return (
    <p className="game-placeline">
      <StandardGlyph mark={standardOf(place.holder.mark)} />
      <b>{place.location.name}</b> · held by {mid(place.holder.name)}
      {place.fought && ' · fought over'}
    </p>
  );
}

const COUNT = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'] as const;
/** The nine places, where a sentence would rather count than list. */
const LISTED_MAX = 3;

/** "Agea, Lykos and Phobos". */
export function listed(places: readonly NamedRef[]): string {
  const names = places.map((h) => mid(h.name));
  const last = names.pop() ?? '';
  return names.length > 0 ? `${names.join(', ')} and ${last}` : last;
}

/** "Agea, Lykos and Phobos", else "five of the nine places". */
export function placesWords(held: readonly NamedRef[]): string {
  if (held.length > LISTED_MAX) return `${COUNT[held.length] ?? String(held.length)} of the nine places`;
  return listed(held);
}

/** Mars freed, by what the Sons hold: Agea and Phobos are always among it. */
export function freedWords(held: readonly NamedRef[]): string {
  if (held.length >= 9) return 'The Sons hold all nine places.';
  return `The Sons hold Agea, Phobos and ${COUNT[held.length - 2] ?? String(held.length - 2)} more.`;
}
