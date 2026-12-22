// Pieces the menu and the title screen share (game.md § Menu, § Title screen): a slot button, the Import button with
// its hidden file input, and an inline error line.

import { useRef, useState, type ReactNode, type Ref } from 'react';
import type { SlotId, SlotSummary } from '../../store/save';
import { readText } from './saveFiles';
import { slotLine, slotName, slotWhen } from './saveCopy';

export interface SlotButtonProps {
  summary: SlotSummary;
  /** "Overwrite", "Save here", "Load". */
  action: string;
  onPress: (slot: SlotId) => void;
  buttonRef?: Ref<HTMLButtonElement>;
  expanded?: boolean;
}

export function SlotButton({ summary, action, onPress, buttonRef, expanded }: SlotButtonProps) {
  const { slot, save, unreadable } = summary;
  return (
    <button
      ref={buttonRef}
      type="button"
      className="game-slot"
      aria-expanded={expanded}
      onClick={() => {
        onPress(slot);
      }}
    >
      <span className="eyebrow">{slotName(slot)}</span>
      {save ? (
        <span>
          <b className="font-semibold">{slotLine(save)}</b>
          <span className="game-small block text-text-faint">{slotWhen(slot, save)}</span>
        </span>
      ) : (
        <span className="text-text-muted">{unreadable ? "A save that can't be read" : 'Empty slot'}</span>
      )}
      <span className="game-small text-text-muted">{action}</span>
    </button>
  );
}

/** Inline, in --war, announced. */
export function ErrorLine({ children }: { children: ReactNode }) {
  return (
    <p className="game-err" role="alert">
      {children}
    </p>
  );
}

/** "Import a save…": opens the file picker and hands the file's text on. */
export function ImportButton({ onText }: { onText: (text: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'idle' | 'reading' | 'unreadable'>('idle');
  return (
    <>
      <button
        type="button"
        className="btn game-btn"
        onClick={() => {
          input.current?.click();
        }}
      >
        Import a save…
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Import a save file"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setState('reading');
          readText(file).then(
            (text) => {
              setState('idle');
              onText(text);
            },
            () => {
              setState('unreadable');
            },
          );
        }}
      />
      {state === 'reading' && <span className="game-small text-text-faint">Reading the save…</span>}
      {state === 'unreadable' && <ErrorLine>The browser couldn&apos;t read that file.</ErrorLine>}
    </>
  );
}
