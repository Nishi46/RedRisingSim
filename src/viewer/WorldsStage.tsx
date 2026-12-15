// The centre cell. On the Worlds tab it will host the 3D scene (ticket 2.7, a lazy chunk) and its breadcrumb and
// buttons (2.8); the other tabs fill it in 2.13 and 2.14. For now it shows the frame and a breadcrumb at Sol.

import { useViewer } from './StoreContext';
import type { ViewerTab } from './worldStore';

const TAB_COPY: Record<ViewerTab, string> = {
  worlds: 'The worlds will hang here: the Core, Mars and the Rim.',
  ledgers: 'Power, unrest and He-3 over time.',
  society: 'The fourteen Colors, by population.',
  fate: 'Change one thing and watch the history that follows.',
};

export function WorldsStage() {
  const tab = useViewer((s) => s.view.tab);
  const cinematic = useViewer((s) => s.view.cinematic);
  const toggleCinematic = useViewer((s) => s.toggleCinematic);
  return (
    <main
      className={`relative min-h-0 ${cinematic ? 'col-span-full row-start-2' : 'col-start-2 row-start-2'}`}
      aria-label="The Worlds"
      id="view"
    >
      {tab === 'worlds' && (
        <nav
          className="absolute top-2 left-2 border border-hairline bg-glass px-3 py-1.5 font-display text-xs font-semibold tracking-[0.14em] uppercase"
          aria-label="Where you are"
        >
          <span aria-current="location">Sol</span>
        </nav>
      )}
      <p className="absolute inset-0 m-auto h-fit text-center text-text-faint italic">{TAB_COPY[tab]}</p>
      <div className="absolute right-2 bottom-2 flex gap-1">
        <button className="btn" aria-label="Cinematic mode" aria-pressed={cinematic} onClick={toggleCinematic}>
          ⛶
        </button>
      </div>
    </main>
  );
}
