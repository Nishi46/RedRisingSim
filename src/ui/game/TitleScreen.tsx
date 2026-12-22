// The title screen (game.md § Title screen): one glass panel left of centre over the crust horizon. On first run New
// game is the primary, with the viewer as a link; with saves, Continue (the latest save) is the primary, then New game,
// Load (the slots), Import a save… and the viewer. New game opens an inline form: a name, a seed with a random-seed
// button, Start and Cancel. A failed load or import shows its error inline.

import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import '../../viewer/styles/app.css';
import type { SlotSummary } from '../../store/save';
import './game.css';
import { useGame, useGameStore } from './GameStoreContext';
import { ErrorLine, ImportButton, SlotButton } from './SaveParts';
import { loadErrorText, slotWhen } from './saveCopy';

const MAX_SEED = 4_294_967_295;
const NAME_PLACEHOLDER = 'Doran of Lykos';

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
            onStart={(seed, name) => {
              now().newGame({ seed, name });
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
                {resume.save.season} · {resume.save.name} · {slotWhen(resume.slot, resume.save)}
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

function NewGameForm({ onStart, onCancel }: { onStart: (seed: number, name: string) => void; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [seed, setSeed] = useState('');
  const [bad, setBad] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  useEffect(() => {
    nameField.current?.focus();
  }, []);

  const submit = (e: SyntheticEvent) => {
    e.preventDefault();
    const parsed = parseSeed(seed);
    if (parsed === 'bad') {
      setBad(true);
      return;
    }
    onStart(parsed ?? randomSeed(), name.trim());
  };

  return (
    <form onSubmit={submit} aria-label="New game">
      <div className="game-field">
        <label htmlFor="game-new-name">Your name (or leave it to the clan)</label>
        <input
          ref={nameField}
          id="game-new-name"
          className="game-input"
          placeholder={NAME_PLACEHOLDER}
          autoComplete="off"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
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
