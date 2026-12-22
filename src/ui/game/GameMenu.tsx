// The menu (game.md § Menu): Save to three slots (an occupied one asks before overwriting), Load from them or the
// autosave (leaving a game in progress asks first), Settings, Export and Import, Back to title, and Close. Errors show
// inline under the section they came from, in --war, with a way out. Focus goes to the heading on open and stays
// inside; Esc (handled by the screen), Close and a save shut it, and the screen returns focus to the Menu button.
// After a Load or an Import, onLoaded tells the screen to put focus on the loaded card's title instead.

import { useEffect, useRef, useState, type Ref } from 'react';
import { seasonLabel } from '../../sim';
import { exportFileName, type SlotId } from '../../store/save';
import { useFocusOn, trapTab } from './focus';
import { useGame, useGameStore } from './GameStoreContext';
import { findSlot, loadErrorText, saveErrorText } from './saveCopy';
import { download } from './saveFiles';
import { ErrorLine, ImportButton, SlotButton } from './SaveParts';

const SAVE_SLOTS = [1, 2, 3] as const;
const LOAD_SLOTS: readonly SlotId[] = ['auto', ...SAVE_SLOTS];

export interface GameMenuProps {
  /** A game was loaded or imported: the screen moves focus to its card. */
  onLoaded?: () => void;
}

type Ask = { k: 'overwrite'; slot: 1 | 2 | 3 } | { k: 'leave'; slot: SlotId } | null;

export function GameMenu({ onLoaded }: GameMenuProps) {
  const store = useGameStore();
  const game = useGame((s) => s.game);
  const slots = useGame((s) => s.slots);
  const saveError = useGame((s) => s.saveError);
  const loadError = useGame((s) => s.loadError);
  const autosave = useGame((s) => s.autosave);
  const numberKeys = useGame((s) => s.numberKeys);
  const heading = useRef<HTMLHeadingElement>(null);
  const confirmFirst = useRef<HTMLButtonElement>(null);
  const [ask, setAsk] = useState<Ask>(null);
  /** Where the last load was tried, so its error shows there. */
  const [loadFrom, setLoadFrom] = useState<'load' | 'import'>('load');
  useFocusOn(heading, true);
  useEffect(() => {
    if (ask) confirmFirst.current?.focus();
  }, [ask]);
  // Closing the menu, however it closes, clears its errors.
  useEffect(
    () => () => {
      store.getState().clearErrors();
    },
    [store],
  );

  const now = () => store.getState();
  const close = () => {
    now().setMenuOpen(false);
  };
  const save = (slot: 1 | 2 | 3) => {
    setAsk(null);
    if (now().save(slot)) close();
  };
  const loaded = () => {
    onLoaded?.();
    close();
  };
  const load = (slot: SlotId) => {
    setAsk(null);
    setLoadFrom('load');
    if (now().load(slot)) loaded();
  };
  const exportGame = () => {
    const file = now().exportSave();
    if (file) download(file.fileName, file.text);
  };
  const inProgress = game?.status === 'playing';
  const leaveText =
    autosave?.k === 'saved' && game
      ? `Leave this game? It was autosaved in ${seasonLabel(autosave.turn, game.startYear)}.`
      : "Leave this game? It hasn't been autosaved.";
  const loadable = LOAD_SLOTS.map((s) => findSlot(slots, s)).filter((s) => s.save !== null || s.unreadable);

  return (
    <div
      className="game-scrim"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        className="game-dialog panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-menu-heading"
        onKeyDown={trapTab}
      >
        <span className="eyebrow" aria-hidden="true">
          Tabularium
        </span>
        <h2 ref={heading} id="game-menu-heading" className="panel-title" tabIndex={-1}>
          Menu
        </h2>

        {game && (
          <section aria-labelledby="game-menu-save">
            <h3 id="game-menu-save" className="section-title">
              Save
            </h3>
            {SAVE_SLOTS.map((slot) => {
              const summary = findSlot(slots, slot);
              const occupied = summary.save !== null || summary.unreadable;
              const asking = ask?.k === 'overwrite' && ask.slot === slot;
              return (
                <div key={slot}>
                  <SlotButton
                    summary={summary}
                    action={occupied ? 'Overwrite' : 'Save here'}
                    expanded={occupied ? asking : undefined}
                    onPress={() => {
                      if (occupied) setAsk(asking ? null : { k: 'overwrite', slot });
                      else save(slot);
                    }}
                  />
                  {asking && (
                    <Confirm
                      label={`Overwrite slot ${String(slot)}?`}
                      yes="Yes, overwrite"
                      no="Keep it"
                      noRef={confirmFirst}
                      onYes={() => {
                        save(slot);
                      }}
                      onNo={() => {
                        setAsk(null);
                      }}
                    />
                  )}
                </div>
              );
            })}
            {saveError && (
              <ErrorLine>
                {saveErrorText(saveError)}{' '}
                <button type="button" className="game-link" onClick={exportGame}>
                  Export instead
                </button>
                .
              </ErrorLine>
            )}
          </section>
        )}

        <section aria-labelledby="game-menu-load">
          <h3 id="game-menu-load" className="section-title">
            Load
          </h3>
          {loadable.length === 0 && <p className="game-small text-text-faint">No saves yet.</p>}
          {loadable.map((summary) => {
            const asking = ask?.k === 'leave' && ask.slot === summary.slot;
            return (
              <div key={summary.slot}>
                <SlotButton
                  summary={summary}
                  action="Load"
                  expanded={inProgress ? asking : undefined}
                  onPress={(slot) => {
                    if (inProgress) setAsk(asking ? null : { k: 'leave', slot });
                    else load(slot);
                  }}
                />
                {asking && (
                  <Confirm
                    label="Leave this game?"
                    text={leaveText}
                    yes="Yes, leave it"
                    no="Stay"
                    noRef={confirmFirst}
                    onYes={() => {
                      load(summary.slot);
                    }}
                    onNo={() => {
                      setAsk(null);
                    }}
                  />
                )}
              </div>
            );
          })}
          {loadError && loadFrom === 'load' && <ErrorLine>{loadErrorText(loadError)}</ErrorLine>}
        </section>

        <section aria-labelledby="game-menu-settings">
          <h3 id="game-menu-settings" className="section-title">
            Settings
          </h3>
          <label className="game-check">
            <input
              type="checkbox"
              checked={numberKeys}
              onChange={(e) => {
                now().setNumberKeys(e.target.checked);
              }}
            />
            Number keys 1–4 choose, and Enter continues, while the card has focus
          </label>
        </section>

        <section aria-labelledby="game-menu-move">
          <h3 id="game-menu-move" className="section-title">
            Move a game
          </h3>
          <div className="game-actions game-actions-start">
            {game && (
              <button type="button" className="btn game-btn game-wrap" onClick={exportGame}>
                Export <span className="game-small text-text-faint">{exportFileName(game)}</span>
              </button>
            )}
            <ImportButton
              onText={(text) => {
                setAsk(null);
                setLoadFrom('import');
                if (now().importSave(text)) loaded();
              }}
            />
          </div>
          {loadError && loadFrom === 'import' && <ErrorLine>{loadErrorText(loadError)}</ErrorLine>}
        </section>

        <div className="game-actions">
          <button
            type="button"
            className="btn game-btn game-ghost"
            onClick={() => {
              now().toTitle();
            }}
          >
            Back to title
          </button>
          <button type="button" className="btn game-btn" aria-keyshortcuts="Escape" onClick={close}>
            Close{' '}
            <span className="text-text-faint" aria-hidden="true">
              Esc
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

/** Asked inline under a slot. Focus starts on the safe answer. */
function Confirm(p: {
  label: string;
  text?: string;
  yes: string;
  no: string;
  noRef: Ref<HTMLButtonElement>;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div className="game-confirm" role="group" aria-label={p.label}>
      <span className="game-small">{p.text ?? p.label}</span>
      <button type="button" className="btn btn-primary game-btn" onClick={p.onYes}>
        {p.yes}
      </button>
      <button ref={p.noRef} type="button" className="btn game-btn game-ghost" onClick={p.onNo}>
        {p.no}
      </button>
    </div>
  );
}
