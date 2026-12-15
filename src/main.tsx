import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { canonContent } from './content';
import { ViewerApp } from './viewer/ViewerApp';
import { createWorldStore } from './viewer/worldStore';
import './viewer/styles/app.css';

const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 200 });

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
createRoot(root).render(
  <StrictMode>
    <ViewerApp store={store} />
  </StrictMode>,
);
