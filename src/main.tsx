import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { canonContent } from './content';
import { browserRuns } from './runSource';
import { canonFromUrl, restoreUrl, runFromUrl, seedFromUrl, syncUrl } from './viewer/urlState';
import { ViewerApp } from './viewer/ViewerApp';
import { createWorldStore } from './viewer/worldStore';
import './viewer/styles/app.css';

// Two apps on one page (ticket 4.6): the game at /play, the Living World Viewer everywhere else. The viewer starts up
// exactly as it always has; the game and its event cards are a separate chunk, loaded only at /play.

const DEFAULT_SEED = 42;
/** A century. */
const MAX_SEASONS = 400;
const GAME_PATH = '/play';

const isGame = (pathname: string): boolean => pathname === GAME_PATH || pathname.startsWith(`${GAME_PATH}/`);

async function game(): Promise<ReactNode> {
  const [{ darrow, heir, lykosRed }, { events }, { buildRegistry }, { createGameStore }, { GameApp }] =
    await Promise.all([
      import('./content'),
      import('./content/events'),
      import('./sim'),
      import('./store/gameStore'),
      import('./ui/game/GameApp'),
    ]);
  document.title = 'Red Rising · Fabula';
  const store = createGameStore({
    content: canonContent,
    events: buildRegistry(events),
    player: lykosRed,
    others: [darrow, heir],
  });
  return <GameApp store={store} />;
}

async function viewer(): Promise<ReactNode> {
  const { search } = window.location;
  const runs = browserRuns();
  const linked = runFromUrl(search);
  const opened = linked === null ? null : await runs.open(linked);
  const store = createWorldStore({
    content: canonContent,
    seed: seedFromUrl(search) ?? DEFAULT_SEED,
    maxSeasons: MAX_SEASONS,
    canon: canonFromUrl(search),
  });
  if (opened?.ok) store.getState().openRun(opened.run);
  restoreUrl(store, search);
  syncUrl(store);
  const notice =
    opened && !opened.ok ? `${opened.error} This is seed ${String(store.getState().seed)}, without you.` : undefined;
  return <ViewerApp store={store} runs={runs} notice={notice} />;
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
const app = isGame(window.location.pathname) ? await game() : await viewer();
createRoot(root).render(<StrictMode>{app}</StrictMode>);
