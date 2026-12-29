// The words for saves (game.md § Menu, § Title screen): the error copy, fixed by the design, and how a slot reads.

import type { LoadError, SaveError, SlotId, SlotSummary } from '../../store/save';
import { actName, savedWhen } from './format';
import { whatTheyAre } from './who';

export function loadErrorText(e: LoadError): string {
  switch (e.k) {
    case 'not-a-save':
      return "That file isn't a Red Rising save.";
    case 'too-new':
      return `This save is from a newer version (v${String(e.version)}); this one reads up to v${String(e.supported)}.`;
    case 'damaged':
      return "This save is damaged and can't be loaded.";
  }
}

/** The text before the "Export instead" way out. */
export function saveErrorText(e: SaveError): string {
  return e.k === 'full' ? "Couldn't save: browser storage is full." : "Couldn't save: this browser won't keep saves.";
}

/** "Slot 2", "Auto". */
export const slotName = (slot: SlotId): string => (slot === 'auto' ? 'Auto' : `Slot ${String(slot)}`);

/** How a game in canon mode is named, on its saves and at its end. */
export const FOLLOWS_BOOKS = 'follows the books';

type Saved = NonNullable<SlotSummary['save']>;

/** "Winter 738 · Doran of Lykos · Act I", or "… · After the war". */
export const slotLine = (save: Saved): string => `${save.season} · ${save.name} · ${actName(save.act)}`;

/** A row's second line: "saved today 14:02", with what they are first for a player who can have any name. */
export const slotNote = (slot: SlotId, save: Saved, now?: Date): string =>
  [whatTheyAre(save.npc), slotWhen(slot, save, now)].filter(Boolean).join(' · ');

/** "autosaved today 14:31" for the autosave, "saved yesterday 21:40" for a slot; the kind of world first if it's canon. */
export const slotWhen = (slot: SlotId, save: Saved, now?: Date): string =>
  `${save.canon ? `${FOLLOWS_BOOKS} · ` : ''}${slot === 'auto' ? 'autosaved' : 'saved'} ${savedWhen(save.savedAt, now)}`;

export const findSlot = (slots: readonly SlotSummary[], slot: SlotId): SlotSummary =>
  slots.find((s) => s.slot === slot) ?? { slot, save: null, unreadable: false };
