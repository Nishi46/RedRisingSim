// The words for saves (game.md § Menu, § Title screen): the error copy, fixed by the design, and how a slot reads.

import type { LoadError, SaveError, SlotId, SlotSummary } from '../../store/save';
import { roman, savedWhen } from './format';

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

type Saved = NonNullable<SlotSummary['save']>;

/** "Winter 738 · Doran of Lykos · Act I". */
export const slotLine = (save: Saved): string => `${save.season} · ${save.name} · Act ${roman(save.act)}`;

/** A row's second line: "saved today 14:02", with who they are first for an original Red, who can have any name. */
export const slotNote = (slot: SlotId, save: Saved, now?: Date): string =>
  `${save.npc === null ? 'an original Red · ' : ''}${slotWhen(slot, save, now)}`;

/** "autosaved today 14:31" for the autosave, "saved yesterday 21:40" for a slot. */
export const slotWhen = (slot: SlotId, save: Saved, now?: Date): string =>
  `${slot === 'auto' ? 'autosaved' : 'saved'} ${savedWhen(save.savedAt, now)}`;

export const findSlot = (slots: readonly SlotSummary[], slot: SlotId): SlotSummary =>
  slots.find((s) => s.slot === slot) ?? { slot, save: null, unreadable: false };
