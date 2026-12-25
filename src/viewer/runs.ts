// A played game, opened as a history (viewer.md § Your game in the viewer). The viewer knows nothing of saves: the app
// entry hands it a RunSource that lists the games, replays one and words what went wrong.

import type { GameState } from '../sim';

/** What the address calls a game opened from a file: a reload can't open it again. */
export const FILE_RUN = 'file';

/** A game as the viewer shows it: every season from 0 to the one it stands in. */
export interface OpenedRun {
  /** Which save it came from, for the address bar; null when it was a file. */
  slot: string | null;
  seasons: readonly GameState[];
}

export type OpenResult = { ok: true; run: OpenedRun } | { ok: false; error: string };

export interface RunOption {
  slot: string;
  /** "Winter 743 · Darrow of Lykos · Act III" */
  label: string;
  /** "autosaved today 14:02" */
  note: string;
}

export interface RunSource {
  list: () => RunOption[];
  open: (slot: string) => Promise<OpenResult>;
  /** A picked file; only its text is read. */
  openFile: (file: { text: () => Promise<string> }) => Promise<OpenResult>;
}
