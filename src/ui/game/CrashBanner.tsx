// The engine threw (game.md § Loading and crash): the viewer's banner pattern over the card. It says where, and hands
// over a repro: the seed, the choices and the card, plus the CLI line that replays them. Going back to the last
// autosave comes with saving (ticket 4.5).

import { useEffect, useRef, useState } from 'react';
import type { GameCrash } from '../../store/gameStore';

/** The repro as JSON. The CLI's --choices are 1-based; the store's are 0-based. */
export function crashRepro(crash: GameCrash, card: string | null): string {
  const replay = crash.choices.map((c) => String(c + 1)).join(',');
  const cli = `npm run simulate -- --interactive --seed ${String(crash.seed)}${replay ? ` --choices ${replay}` : ''}`;
  return JSON.stringify({ seed: crash.seed, choices: crash.choices, card, error: crash.message, cli }, null, 2);
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text); // missing outside https and localhost, and it can be refused
    return true;
  } catch {
    return false;
  }
}

export interface CrashBannerProps {
  crash: GameCrash;
  /** The season it crashed in, "Winter 738"; null before the first card. */
  season: string | null;
  /** The waiting card's id, if any. */
  card: string | null;
}

export function CrashBanner({ crash, season, card }: CrashBannerProps) {
  const repro = crashRepro(crash, card);
  const [tried, setTried] = useState<{ repro: string; ok: boolean } | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const outcome = tried?.repro === repro ? tried : null;
  const byHand = outcome?.ok === false;

  useEffect(() => {
    if (!byHand) return;
    field.current?.focus();
    field.current?.select();
  }, [byHand]);

  return (
    <div role="alert" className="game-banner">
      <p className="m-0">
        <b>
          The game crashed{season ? ` at ${season}` : ''} (seed {crash.seed}).
        </b>{' '}
        The choices are locked; the side tabs still work.
      </p>
      <div className="game-actions game-actions-start">
        <button
          type="button"
          className="btn"
          onClick={() => {
            void copy(repro).then((ok) => {
              setTried({ repro, ok });
            });
          }}
        >
          Copy repro
        </button>
        {outcome?.ok && <span className="text-xs text-text-muted">Copied.</span>}
      </div>
      {byHand && (
        <label className="mt-2 block w-full text-xs text-text-muted">
          The browser didn&apos;t allow copying. Copy it by hand:
          <textarea
            ref={field}
            readOnly
            rows={6}
            className="mt-1 block w-full resize-y rounded-panel border border-hairline bg-space px-2 py-1 font-mono text-xs text-text"
            value={repro}
          />
        </label>
      )}
    </div>
  );
}
