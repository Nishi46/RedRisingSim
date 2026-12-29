// The viewer's way to the player's saves: main.tsx hands it in, since the viewer itself reaches only the engine. The
// event cards are a separate chunk, loaded when a game is opened.

import { canonContent, darrow, heir, lykosRed } from './content';
import { buildRegistry } from './sim';
import { openRun, type RunError } from './store/run';
import { browserStorage, readSlot, SLOTS, summarize } from './store/save';
import { loadErrorText, slotLine, slotWhen } from './ui/game/saveCopy';
import { FILE_RUN, type OpenResult, type RunSource } from './viewer/runs';

/** Long enough for "Replaying your game…" to reach the screen before the replay holds the page. */
const PAINT_MS = 30;

const errorText = (e: RunError): string =>
  e.k === 'changed' ? 'This game was played with older cards, so its history can’t be rebuilt.' : loadErrorText(e);

async function replay(text: string, slot: string | null): Promise<OpenResult> {
  const cards = await import('./content/events').catch(() => null);
  if (!cards) return { ok: false, error: 'The story cards couldn’t be loaded. Reload the page and try again.' };
  const { events } = cards;
  await new Promise((resolve) => setTimeout(resolve, PAINT_MS));
  const result = openRun(text, {
    content: canonContent,
    events: buildRegistry(events),
    players: [lykosRed, darrow, heir],
  });
  return result.ok
    ? { ok: true, run: { slot, seasons: result.seasons } }
    : { ok: false, error: errorText(result.error) };
}

export function browserRuns(): RunSource {
  const storage = browserStorage();
  return {
    list: () =>
      SLOTS.flatMap((slot) => {
        const { save } = summarize(slot, readSlot(storage, slot));
        return save ? [{ slot: String(slot), label: slotLine(save), note: slotWhen(slot, save) }] : [];
      }),
    open: async (name) => {
      if (name === FILE_RUN) return { ok: false, error: 'A game opened from a file has to be opened again.' };
      const slot = SLOTS.find((s) => String(s) === name);
      const text = slot === undefined ? null : readSlot(storage, slot);
      return text === null ? { ok: false, error: 'That saved game isn’t in this browser.' } : replay(text, name);
    },
    openFile: async (file) => {
      const text = await file.text().catch(() => null);
      return text === null ? { ok: false, error: 'That file couldn’t be read.' } : replay(text, null);
    },
  };
}
