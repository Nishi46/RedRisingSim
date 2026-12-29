// Which world this is: the seed field, "new seed" (viewer.md § Timeline) and the Follow the books switch (§ The books).
// Each makes another world and throws this one away, so when that would lose interventions it asks first.

import { useEffect, useRef, useState } from 'react';
import { useViewer } from '../StoreContext';
import { CONTROL } from './fate/forms';
import { MAX_SEED, parseSeed } from '../urlState';
import { BooksNote, BooksSwitch } from './FollowBooks';

/** Short enough to read out and type back. */
const RANDOM_SEEDS = 1_000_000;

/** The world being asked for: another seed, or this one's other history. */
type Pending = { k: 'seed'; seed: number } | { k: 'books'; on: boolean };

const discardLabel = (p: Pending): string =>
  p.k === 'seed' ? `use seed ${String(p.seed)}` : p.on ? 'follow the books' : 'stop following';

export function SeedControl() {
  const seed = useViewer((s) => s.seed);
  const interventions = useViewer((s) => s.interventions.length);
  const newSeed = useViewer((s) => s.newSeed);
  const setFollowBooks = useViewer((s) => s.setFollowBooks);
  const played = useViewer((s) => s.run !== null);
  const hasBooks = useViewer((s) => s.book !== null);
  const [draft, setDraft] = useState<string | null>(null); // null = showing the current seed
  const [pending, setPending] = useState<Pending | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const booksSwitch = useRef<HTMLButtonElement>(null);
  const invalid = draft !== null && parseSeed(draft) === null;

  useEffect(() => {
    if (pending !== null) keep.current?.focus();
  }, [pending]);

  const go = (to: Pending) => {
    setPending(null);
    setDraft(null);
    if (to.k === 'seed') newSeed(to.seed);
    else setFollowBooks(to.on);
  };
  /** The question goes away when it's answered, so the focus returns to what asked it. */
  const refocus = () => {
    (pending?.k === 'books' ? booksSwitch : field).current?.focus();
  };
  const ask = (to: Pending) => {
    if (interventions > 0) setPending(to);
    else go(to);
  };
  const cancel = () => {
    setPending(null);
    setDraft(null);
    refocus();
  };

  return (
    <form
      className="relative flex flex-wrap items-center gap-x-1.5 min-[85rem]:max-w-[176px]"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const to = draft === null ? null : parseSeed(draft);
        if (to !== null && to !== seed) ask({ k: 'seed', seed: to });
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
          ask({ k: 'seed', seed: Math.floor(Math.random() * RANDOM_SEEDS) });
        }}
      >
        ⟳
      </button>
      {played ? (
        <BooksNote />
      ) : (
        hasBooks && (
          <BooksSwitch
            ref={booksSwitch}
            onFlip={(on) => {
              ask({ k: 'books', on });
            }}
          />
        )
      )}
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
                refocus();
              }}
            >
              Discard, {discardLabel(pending)}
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
