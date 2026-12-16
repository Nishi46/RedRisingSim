// The seed field and "new seed" (viewer.md § Timeline). A new seed throws the old world away, so when that would lose
// interventions it asks first.

import { useEffect, useRef, useState } from 'react';
import { useViewer } from '../StoreContext';
import { CONTROL } from './fate/forms';
import { MAX_SEED, parseSeed } from '../urlState';

/** Short enough to read out and type back. */
const RANDOM_SEEDS = 1_000_000;

export function SeedControl() {
  const seed = useViewer((s) => s.seed);
  const interventions = useViewer((s) => s.interventions.length);
  const newSeed = useViewer((s) => s.newSeed);
  const [draft, setDraft] = useState<string | null>(null); // null = showing the current seed
  const [pending, setPending] = useState<number | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const invalid = draft !== null && parseSeed(draft) === null;

  useEffect(() => {
    if (pending !== null) keep.current?.focus();
  }, [pending]);

  const go = (to: number) => {
    setPending(null);
    setDraft(null);
    newSeed(to);
  };
  const ask = (to: number) => {
    if (interventions > 0) setPending(to);
    else go(to);
  };
  const cancel = () => {
    setPending(null);
    setDraft(null);
    field.current?.focus();
  };

  return (
    <form
      className="relative flex items-center gap-1.5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const to = draft === null ? null : parseSeed(draft);
        if (to !== null && to !== seed) ask(to);
        else if (to === seed) setDraft(null);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') cancel();
      }}
    >
      <label className="eyebrow" htmlFor="seed">
        Seed
      </label>
      <input
        id="seed"
        ref={field}
        className={`${CONTROL} w-[92px]! font-mono`}
        inputMode="numeric"
        autoComplete="off"
        maxLength={10}
        value={draft ?? String(seed)}
        title="Type a seed and press Enter"
        aria-invalid={invalid}
        aria-describedby={invalid ? 'seed-error' : undefined}
        onChange={(e) => {
          setDraft(e.target.value);
        }}
        onBlur={() => {
          if (pending === null) setDraft(null);
        }}
      />
      <button
        type="button"
        className="btn"
        aria-label="New seed"
        title="New random seed"
        onClick={() => {
          ask(Math.floor(Math.random() * RANDOM_SEEDS));
        }}
      >
        ⟳
      </button>
      {invalid && (
        <p
          id="seed-error"
          role="alert"
          className="panel bg-space! absolute! top-full left-0 z-20 m-0 mt-2 w-max px-3 py-2 text-xs"
        >
          A seed is a whole number from 0 to {MAX_SEED}.
        </p>
      )}
      {pending !== null && (
        <div
          role="alertdialog"
          aria-labelledby="seed-ask"
          className="panel bg-space! absolute! top-full left-0 z-20 mt-2 w-max px-4 py-3"
        >
          <p id="seed-ask" className="m-0 mb-2.5 text-[13px]">
            Discard {interventions} {interventions === 1 ? 'intervention' : 'interventions'}?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn"
              onClick={() => {
                go(pending);
              }}
            >
              Discard, use seed {pending}
            </button>
            <button type="button" ref={keep} className="btn" onClick={cancel}>
              Keep
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
