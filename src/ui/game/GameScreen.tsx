// The game screen (game.md § Layout, § Responsive): the top bar, You, the card column (the card, its result or the
// end screen) and the side tabs. The side tabs
// come in as `side` (the integrator passes SideTabs), shown as the right column, as a drawer under 1280 px, and as a
// full-screen sheet under 768 px, where a bottom bar (Card · World · People · Chronicle · You) replaces the columns.
// This file reads the store; the pieces it renders take plain view props and compute no game logic.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  actShown,
  behindResult,
  chronicleView,
  endWords,
  EPILOGUE_ACT,
  playerView,
  runSummary,
  seasonLabel,
  warView,
  yearsAfter,
  type ChronFilter,
  type GameState,
  type SideTab,
} from '../../sim';
import '../../viewer/styles/app.css';
import { CrashBanner } from './CrashBanner';
import { EndScreen, type StoryLine } from './EndScreen';
import { CardSkeleton, EventCard, PRESS_MS } from './EventCard';
import { endingOf } from './endings';
import { trapTab } from './focus';
import './game.css';
import { GameMenu } from './GameMenu';
import { useGame, useGameStore } from './GameStoreContext';
import { DRAWER, REDUCED_MOTION, SHEETS, useMediaQuery } from './media';
import { PlayerPanel, StatusStrip } from './PlayerPanel';
import { ResultView } from './ResultView';
import { TABS_BUTTON_ID, TopBar } from './TopBar';
import { WAR_BUTTON_ID, type Front } from './war';
import type { NewGameChoice } from '../../store/gameStore';

type Pane = 'card' | 'world' | 'people' | 'chronicle' | 'you';
const BAR: readonly (readonly [Pane, string])[] = [
  ['card', 'Card'],
  ['world', 'World'],
  ['people', 'People'],
  ['chronicle', 'Chronicle'],
  ['you', 'You'],
];
const barId = (p: Pane) => `game-bar-${p}`;
const SIDE_ID = 'game-side';
const STRIP_ID = 'game-status-strip';
const TYPING = 'input:not([type=checkbox]), select, textarea';

/** The player's chronicle, oldest first, for the end screen. */
function storyOf(game: GameState): StoryLine[] {
  return chronicleView(game, 'yours')
    .reverse()
    .flatMap((s) => s.entries.map((e) => ({ id: e.id, season: s.season, text: e.text })));
}

export interface GameScreenProps {
  side: ReactNode;
  /** The end screen's New game: the title's new-game form. Without it, New game goes back to the title. */
  onNewGame?: () => void;
}

export function GameScreen({ side, onNewGame }: GameScreenProps) {
  const state = useGame((s) => s.game);
  const pending = useGame((s) => s.pending);
  const result = useGame((s) => s.result);
  const choices = useGame((s) => s.choices);
  const busy = useGame((s) => s.busy);
  const crash = useGame((s) => s.crash);
  const tab = useGame((s) => s.tab);
  const changedTabs = useGame((s) => s.changedTabs);
  const menuOpen = useGame((s) => s.menuOpen);
  const numberKeys = useGame((s) => s.numberKeys);
  const autosave = useGame((s) => s.autosave);
  const store = useGameStore();
  const actions = useMemo(() => {
    const now = () => store.getState();
    return {
      choose: (i: number) => {
        now().choose(i);
      },
      continueOn: () => {
        now().continueOn();
      },
      setTab: (t: SideTab) => {
        now().setTab(t);
      },
      setChronFilter: (f: ChronFilter) => {
        now().setChronFilter(f);
      },
      setMenuOpen: (open: boolean) => {
        now().setMenuOpen(open);
      },
      newGame: (input: NewGameChoice) => {
        now().newGame(input);
      },
      toTitle: () => {
        now().toTitle();
      },
    };
  }, [store]);
  const { choose, continueOn, setTab, setChronFilter, setMenuOpen, newGame, toTitle } = actions;

  // The result of the war's last card is still Act 4's; the years after start with the next one.
  const game = useMemo(
    () => (state && result ? behindResult(state, result.settlesWar === true) : state),
    [state, result],
  );
  const player = useMemo(() => (game?.player ? playerView(game) : null), [game]);
  const season = game ? seasonLabel(game.turn, game.startYear) : null;
  const act = game ? actShown(game) : 1;
  const years = useMemo(() => (game ? yearsAfter(game) : null), [game]);
  /** On every card and result of the years after the war: how it ended, which they wear and the first one offers. */
  const after = useMemo(
    () =>
      game?.act === EPILOGUE_ACT && game.ending
        ? endingOf(game.ending.status, runSummary(game), game.player?.name ?? '')
        : null,
    [game],
  );
  const place = player && !player.away && !player.dead ? player.location.name : null;
  const born = player?.trueColor;
  const war = useMemo(() => (game ? warView(game) : null), [game]);

  const drawerWide = useMediaQuery(DRAWER);
  const sheets = useMediaQuery(SHEETS);
  const reduced = useMediaQuery(REDUCED_MOTION);
  const [sideOpen, setSideOpen] = useState(false);
  const [youOpen, setYouOpen] = useState(false);
  const sideModal = drawerWide && sideOpen;
  const youModal = sheets && youOpen;
  const keysBlocked = menuOpen || sideModal || youModal;
  const returnTo = useRef<string>(TABS_BUTTON_ID);
  const sideRef = useRef<HTMLElement>(null);
  const youRef = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  const openSide = (from: string) => {
    returnTo.current = from;
    setYouOpen(false);
    setSideOpen(true);
  };
  const closeSide = () => {
    // The war row's button is in the card column, which a sheet makes inert: it can take focus only once that is drawn.
    if (returnTo.current === WAR_BUTTON_ID) {
      flushSync(() => {
        setSideOpen(false);
      });
      document.getElementById(WAR_BUTTON_ID)?.focus();
      return;
    }
    setSideOpen(false);
    if (sideRef.current?.contains(document.activeElement)) document.getElementById(returnTo.current)?.focus();
  };
  const openYou = (from: string) => {
    returnTo.current = from;
    setSideOpen(false);
    setYouOpen(true);
  };
  const closeYou = () => {
    setYouOpen(false);
    if (youRef.current?.contains(document.activeElement)) document.getElementById(returnTo.current)?.focus();
  };

  // Focus goes into a drawer or sheet when it opens.
  useEffect(() => {
    if (!sideModal) return;
    const box = sideRef.current;
    const target =
      box?.querySelector<HTMLElement>('[role=tab][aria-selected=true]') ??
      box?.querySelector<HTMLElement>('button, [tabindex="0"]');
    target?.focus();
  }, [sideModal]);
  useEffect(() => {
    if (youModal) youRef.current?.querySelector<HTMLElement>('button')?.focus();
  }, [youModal]);

  // Closing the menu, however it closes, returns focus to the Menu button; after a Load or an Import it goes to the
  // loaded card's title (or its result's, or its ending's) instead.
  const wasOpen = useRef(menuOpen);
  const loaded = useRef(false);
  const cardCol = useRef<HTMLElement>(null);
  useEffect(() => {
    if (wasOpen.current && !menuOpen) {
      const title = loaded.current ? cardCol.current?.querySelector<HTMLElement>('h1[tabindex="-1"]') : null;
      (title ?? menuButton.current)?.focus();
      loaded.current = false;
    }
    wasOpen.current = menuOpen;
  }, [menuOpen]);

  // Esc closes the menu, else an open drawer or sheet, else opens the menu.
  const latest = useRef({ menuOpen, sideModal, youModal, closeSide, closeYou, setMenuOpen });
  useEffect(() => {
    latest.current = { menuOpen, sideModal, youModal, closeSide, closeYou, setMenuOpen };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat || e.defaultPrevented) return;
      if (e.target instanceof Element && e.target.closest(TYPING)) return;
      const now = latest.current;
      e.preventDefault();
      if (now.menuOpen) now.setMenuOpen(false);
      else if (now.sideModal) now.closeSide();
      else if (now.youModal) now.closeYou();
      else now.setMenuOpen(true);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const showTab = (t: SideTab, from: string) => {
    setTab(t);
    openSide(from);
  };
  /** The war row's button: the World tab, in its drawer or sheet where there is one, with focus on the tab. */
  const showWar = () => {
    if (drawerWide) showTab('world', WAR_BUTTON_ID);
    else {
      flushSync(() => {
        setTab('world');
      });
      sideRef.current?.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus();
    }
  };
  const moreNews = () => {
    // In Act 4 Meanwhile is the news of all Mars, which the player's own place doesn't cover.
    setChronFilter(war ? 'all' : 'here');
    showTab('chronicle', sheets ? barId('chronicle') : TABS_BUTTON_ID);
  };
  const pane: Pane = youOpen ? 'you' : sideOpen && sheets ? (tab === 'houses' ? 'world' : tab) : 'card';

  const slotOfGame = useGame((s) => s.slotOfGame);
  const over = game !== null && game.status !== 'playing';
  // The run itself when a save holds it, else the seed's world without the player.
  const run = useMemo(() => (over ? slotOfGame() : null), [over, slotOfGame]);

  // The Strike's result is still Act 3's; the war shows from the morning after on, and not if the story stopped there.
  const warSide = result?.opensWar || after ? null : (player?.side ?? null);
  const front: Front | null =
    warSide !== null && war && player ? { side: warSide, standard: player.standard, war, onShow: showWar } : null;

  const end = game ? endWords(game) : { text: null, closing: null };
  let center: ReactNode;
  if (!game) center = <CardSkeleton act={act} />;
  else if (result)
    center = (
      <ResultView
        key={`result-${String(choices.length)}`}
        result={result}
        season={seasonLabel(result.turn, game.startYear)}
        act={act}
        place={player?.location.name ?? ''}
        side={warSide}
        front={front}
        born={born}
        after={after}
        passed={game.turn - result.turn}
        numberKeys={numberKeys}
        keysBlocked={keysBlocked}
        busy={busy}
        onContinue={continueOn}
        onMoreNews={moreNews}
      />
    );
  else if (game.status !== 'playing')
    center = (
      <EndScreen
        status={game.status}
        summary={runSummary(game)}
        endText={end.text}
        closing={end.closing}
        story={storyOf(game)}
        seed={game.seed}
        player={{ name: game.player?.name ?? '', npc: game.player?.npc ?? null }}
        canon={game.canon !== undefined}
        choices={choices}
        season={seasonLabel(game.turn, game.startYear)}
        viewerHref={`/?${run === null ? '' : `run=${String(run)}&`}seed=${String(game.seed)}&turn=${String(game.turn)}${game.canon ? '&canon=1' : ''}`}
        onNewGame={onNewGame ?? toTitle}
        onPlayAgain={() => {
          newGame({
            seed: game.seed,
            name: game.player?.name ?? '',
            npc: game.player?.npc ?? null,
            canon: game.canon !== undefined,
          });
        }}
        onTitle={toTitle}
      />
    );
  else if (pending && season)
    center = (
      <EventCard
        key={`card-${String(choices.length)}`}
        card={pending}
        season={season}
        act={act}
        side={warSide}
        front={front}
        born={born}
        after={after}
        busy={busy}
        locked={crash !== null}
        numberKeys={numberKeys}
        keysBlocked={keysBlocked}
        pressMs={reduced ? 0 : PRESS_MS}
        onChoose={choose}
      />
    );
  else center = <CardSkeleton act={act} side={warSide} front={front} born={born} after={after} />;

  return (
    <div className="game-app" data-act={act >= 2 ? '2' : '1'}>
      <TopBar
        season={season}
        act={game ? act : null}
        years={years}
        place={place}
        menuButton={menuButton}
        onMenu={() => {
          setMenuOpen(true);
        }}
        tabsOpen={sideOpen}
        tabsChanged={changedTabs.length > 0}
        onTabs={() => {
          if (sideOpen) closeSide();
          else openSide(TABS_BUTTON_ID);
        }}
        autosave={
          autosave === null || !game
            ? null
            : autosave.k === 'failed'
              ? autosave
              : { k: 'saved', season: seasonLabel(autosave.turn, game.startYear) }
        }
      />
      {player && (
        <StatusStrip
          player={player}
          open={youOpen}
          onToggle={() => {
            if (youOpen) closeYou();
            else openYou(STRIP_ID);
          }}
        />
      )}
      <main className="game-cols">
        <aside
          ref={youRef}
          className="game-col game-you-col panel"
          data-open={youOpen || undefined}
          aria-label="You"
          role={youModal ? 'dialog' : undefined}
          aria-modal={youModal || undefined}
          onKeyDown={youModal ? trapTab : undefined}
        >
          {youModal && <SheetClose label="Close your panel" onClick={closeYou} />}
          {player && <PlayerPanel player={player} changes={result?.changes ?? []} />}
        </aside>
        <section
          ref={cardCol}
          className="game-col game-cardcol"
          aria-label="The card"
          inert={sheets && (sideOpen || youOpen)}
          data-result={result ? '' : undefined}
        >
          {crash && <CrashBanner crash={crash} season={season} card={pending?.event ?? null} />}
          {center}
        </section>
        <aside
          ref={sideRef}
          id={SIDE_ID}
          className="game-col game-side panel"
          data-open={sideOpen || undefined}
          aria-label="Where you stand"
          role={sideModal ? 'dialog' : undefined}
          aria-modal={sideModal || undefined}
          onKeyDown={sideModal ? trapTab : undefined}
        >
          {sideModal && <SheetClose label="Close the tabs" onClick={closeSide} />}
          {side}
        </aside>
      </main>
      <nav className="game-bottombar" aria-label="Screens">
        {BAR.map(([p, label]) => (
          <button
            key={p}
            type="button"
            id={barId(p)}
            aria-current={pane === p ? 'page' : undefined}
            onClick={() => {
              if (p === 'card') {
                if (sideOpen && returnTo.current === WAR_BUTTON_ID) {
                  closeSide();
                  return;
                }
                setSideOpen(false);
                setYouOpen(false);
              } else if (p === 'you') openYou(barId(p));
              else showTab(p, barId(p));
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {menuOpen && (
        <GameMenu
          onLoaded={() => {
            loaded.current = true;
          }}
        />
      )}
    </div>
  );
}

function SheetClose({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="game-sheet-close" aria-label={label} onClick={onClick}>
      ✕
    </button>
  );
}
