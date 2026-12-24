import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { canonContent } from './content';
import { restoreUrl, seedFromUrl, syncUrl } from './viewer/urlState';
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
  const [{ darrow, lykosRed }, { events }, { buildRegistry }, { createGameStore }, { GameApp }] = await Promise.all([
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
    others: [darrow],
  });
  return <GameApp store={store} />;
}

function viewer(): ReactNode {
  const { search } = window.location;
  const store = createWorldStore({
    content: canonContent,
    seed: seedFromUrl(search) ?? DEFAULT_SEED,
    maxSeasons: MAX_SEASONS,
  });
  restoreUrl(store, search);
  syncUrl(store);
  return <ViewerApp store={store} />;
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
const app = isGame(window.location.pathname) ? await game() : viewer();
createRoot(root).render(<StrictMode>{app}</StrictMode>);
