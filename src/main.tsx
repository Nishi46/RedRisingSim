import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { canonContent } from './content';
import { restoreUrl, seedFromUrl, syncUrl } from './viewer/urlState';
import { ViewerApp } from './viewer/ViewerApp';
import { createWorldStore } from './viewer/worldStore';
import './viewer/styles/app.css';

const DEFAULT_SEED = 42;
/** A century. */
const MAX_SEASONS = 400;

const { search } = window.location;
const store = createWorldStore({
  content: canonContent,
  seed: seedFromUrl(search) ?? DEFAULT_SEED,
  maxSeasons: MAX_SEASONS,
});
restoreUrl(store, search);
syncUrl(store);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
createRoot(root).render(
  <StrictMode>
    <ViewerApp store={store} />
  </StrictMode>,
);
