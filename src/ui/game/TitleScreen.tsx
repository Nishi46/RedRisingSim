// The title screen (game.md § Title screen): one glass panel left of centre over the crust horizon. On first run New
// game is the primary, with the viewer as a link; with saves, Continue (the latest save) is the primary, then New game,
// Load (the slots), Import a save… and the viewer. New game opens an inline form: who you are, a name, a seed with a random-seed
// button, Start and Cancel. A failed load or import shows its error inline.

import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import '../../viewer/styles/app.css';
import type { NewGameChoice } from '../../store/gameStore';
import type { SlotSummary } from '../../store/save';
import './game.css';
import { useGame, useGameStore } from './GameStoreContext';
import { ErrorLine, ImportButton, SlotButton } from './SaveParts';
import { loadErrorText, slotWhen } from './saveCopy';
import { playedAs, WHO } from './who';

const MAX_SEED = 4_294_967_295;

/** A typed seed: blank → null (pick one), a whole number in range → it, anything else → 'bad'. */
function parseSeed(text: string): number | null | 'bad' {
  const t = text.trim();
  if (t === '') return null;
  if (!/^\d{1,10}$/.test(t)) return 'bad';
  const n = Number(t);
  return n <= MAX_SEED ? n : 'bad';
}
const randomSeed = (): number => Math.floor(Math.random() * (MAX_SEED + 1));

/** The save Continue picks up: the most recent readable one, the autosave on a tie. */
function latest(slots: readonly SlotSummary[]): SlotSummary | null {
  let best: SlotSummary | null = null;
  for (const s of slots) {
    if (!s.save) continue;
    if (
      !best?.save ||
      s.save.savedAt > best.save.savedAt ||
      (s.save.savedAt === best.save.savedAt && s.slot === 'auto')
    )
      best = s;
  }
  return best;
}

type Mode = 'start' | 'new' | 'load';

export function TitleScreen({ startWith }: { startWith?: 'new' }) {
  const store = useGameStore();
  const slots = useGame((s) => s.slots);
  const loadError = useGame((s) => s.loadError);
  const [mode, setMode] = useState<Mode>(startWith ?? 'start');
  const now = () => store.getState();

  useEffect(() => {
    store.getState().refreshSlots();
  }, [store]);

  const resume = latest(slots);
  const saves = slots.filter((s) => s.save !== null || s.unreadable);

  return (
    <div className="game-title-screen">
      <div className="game-horizon" aria-hidden="true" />
      <main className="game-title-panel panel" aria-labelledby="game-title-heading">
        <span className="eyebrow" aria-hidden="true">
          Fabula
        </span>
        <h1 id="game-title-heading" className="game-title-big">
          RED RISING
        </h1>
        <p className="game-title-line">A Red of Lykos, a mine under a green world.</p>

        {mode === 'new' ? (
          <NewGameForm
            onStart={(choice) => {
              now().newGame(choice);
            }}
            onCancel={() => {
              setMode('start');
            }}
          />
        ) : resume?.save ? (
          <>
            <button
              type="button"
              className="btn btn-primary game-btn game-continue-save"
              onClick={() => {
                now().load(resume.slot);
              }}
            >
              Continue
              <span className="game-small">
                {resume.save.season} · {playedAs(resume.save.name, resume.save.npc)} ·{' '}
                {slotWhen(resume.slot, resume.save)}
              </span>
            </button>
            <div className="game-actions game-actions-start">
              <button
                type="button"
                className="btn game-btn"
                onClick={() => {
                  setMode('new');
                }}
              >
                New game
              </button>
              <button
                type="button"
                className="btn game-btn"
                aria-expanded={mode === 'load'}
                onClick={() => {
                  setMode(mode === 'load' ? 'start' : 'load');
                }}
              >
                Load
              </button>
              <ImportButton
                onText={(text) => {
                  now().importSave(text);
                }}
              />
            </div>
            {mode === 'load' && (
              <ul className="game-slot-list" aria-label="Saves">
                {saves.map((s) => (
                  <li key={s.slot}>
                    <SlotButton
                      summary={s}
                      action="Load"
                      onPress={(slot) => {
                        now().load(slot);
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-primary game-btn game-title-new"
              onClick={() => {
                setMode('new');
              }}
            >
              New game
            </button>
            {saves.length > 0 && (
              <ul className="game-slot-list" aria-label="Saves">
                {saves.map((s) => (
                  <li key={s.slot}>
                    <SlotButton
                      summary={s}
                      action="Load"
                      onPress={(slot) => {
                        now().load(slot);
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {loadError && mode !== 'new' && <ErrorLine>{loadErrorText(loadError)}</ErrorLine>}
        {mode !== 'new' && (
          <p className="game-title-viewer">
            <a className="game-link" href="/">
              Watch the world without you
            </a>{' '}
            <span className="game-small text-text-faint">· the Living World Viewer</span>
          </p>
        )}
      </main>
    </div>
  );
}

function NewGameForm({ onStart, onCancel }: { onStart: (choice: NewGameChoice) => void; onCancel: () => void }) {
  const playable = useGame((s) => s.playable);
  const choices = WHO.filter((w) => playable.includes(w.npc));
  const [npc, setNpc] = useState(playable[0] ?? null);
  const who = WHO.find((w) => w.npc === npc);
  const label = who?.label ?? '';
  const fixedName = who?.name ?? null;
  // The name typed for each choice, by its label, so one's never becomes another's.
  const [names, setNames] = useState<Partial<Record<string, string>>>({});
  const name = names[label] ?? '';
  const [seed, setSeed] = useState('');
  const [bad, setBad] = useState(false);
  const books = useGame((s) => s.books);
  const [canon, setCanon] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  // The form's first control: the chosen radio, which is also where Tab enters the group.
  useEffect(() => {
    form.current?.querySelector<HTMLInputElement>('input:checked, input')?.focus();
  }, []);
  // In a short window the panel scrolls, and the seed's error would push Start out of it: keep the foot in view.
  useEffect(() => {
    const panel = form.current?.closest('.game-title-panel');
    if (bad && panel) panel.scrollTop = panel.scrollHeight;
  }, [bad]);

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    const parsed = parseSeed(seed);
    if (parsed === 'bad') {
      setBad(true);
      return;
    }
    onStart({ seed: parsed ?? randomSeed(), name: fixedName === null ? name.trim() : '', npc, canon });
  };

  return (
    <form ref={form} onSubmit={submit} aria-label="New game">
      {choices.length > 1 && (
        <fieldset className="game-who">
          <legend>Who are you?</legend>
          {choices.map((w, i) => {
            const id = `game-new-who-${String(i)}`;
            return (
              <label key={id} className="game-who-row">
                <input
                  type="radio"
                  name="game-new-who"
                  checked={w.npc === npc}
                  aria-labelledby={id}
                  aria-describedby={`${id}-line`}
                  onChange={() => {
                    setNpc(w.npc);
                  }}
                />
                <span id={id} className="game-who-name">
                  {w.label}
                </span>
                <span id={`${id}-line`} className="game-who-line">
                  {w.line}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
      <div className="game-field">
        <label htmlFor="game-new-name">{who?.nameLabel}</label>
        <input
          id="game-new-name"
          className="game-input"
          placeholder={who?.placeholder}
          autoComplete="off"
          readOnly={fixedName !== null}
          value={fixedName ?? name}
          onChange={(e) => {
            const typed = e.target.value;
            setNames((n) => ({ ...n, [label]: typed }));
          }}
        />
      </div>
      <div className="game-field">
        <label htmlFor="game-new-seed">Seed</label>
        <div className="flex gap-2">
          <input
            id="game-new-seed"
            className="game-input flex-1"
            inputMode="numeric"
            placeholder="Random"
            autoComplete="off"
            aria-describedby="game-new-seed-help"
            aria-invalid={bad || undefined}
            value={seed}
            onChange={(e) => {
              setSeed(e.target.value);
              setBad(false);
            }}
          />
          <button
            type="button"
            className="btn game-btn"
            aria-label="Random seed"
            title="Random seed"
            onClick={() => {
              setSeed(String(randomSeed()));
              setBad(false);
            }}
          >
            <span aria-hidden="true">⟳</span>
          </button>
        </div>
        <span id="game-new-seed-help" className="game-help">
          The same seed and the same choices tell the same story.
        </span>
        {bad && <ErrorLine>A seed is a whole number from 0 to {MAX_SEED}.</ErrorLine>}
      </div>
      {books && (
        <div>
          <label className="game-check game-books">
            <input
              type="checkbox"
              checked={canon}
              aria-describedby="game-new-books-help"
              onChange={(e) => {
                setCanon(e.target.checked);
              }}
            />
            Follow the books
          </label>
          <span id="game-new-books-help" className="game-help">
            Wars and deaths in the world around you are nudged toward the novels. Your choices still come first.
          </span>
        </div>
      )}
      <div className="game-actions game-actions-start">
        <button type="submit" className="btn btn-primary game-btn">
          Start
        </button>
        <button type="button" className="btn game-btn game-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
