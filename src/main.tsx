import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { canonContent } from './content';

// Placeholder until the Living World Viewer (Phase 2).
function App() {
  const { factions, locations, npcs, startYear } = canonContent;
  return (
    <main>
      <h1>Red Rising Sim</h1>
      <p>
        {startYear} PCE: {factions.length} factions, {locations.length} locations, {npcs.length} named characters.
      </p>
      <p>The world engine runs headless for now: npm run simulate.</p>
    </main>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
