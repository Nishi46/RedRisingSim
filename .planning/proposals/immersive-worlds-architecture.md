# Proposal: ARCHITECTURE.md changes for the Immersive Worlds view

**Status:** proposed, waiting for your approval. ARCHITECTURE.md is unchanged until you approve; once you do, these
edits go into it and this file is deleted.
**Design:** `.planning/design/screens/viewer.md` § Immersive Worlds, prototype
`.planning/design/screens/viewer/immersive.html`.
**Decisions already made:** camera stops, not free flight. The 2D map is the no-WebGL fallback only.

## 1. §2 Stack

Replace the "Connection graph" row and add four rows:

| Concern | Choice | Why |
|---|---|---|
| Worlds view (3D) | **three** 0.187 + **@react-three/fiber** 9 + **@react-three/drei** 10, in `src/viewer/scene/` only | Declarative three.js in React, so the scene re-renders from the same store and selectors as the panels. drei gives tested pieces (camera controls, `Html` labels, `Line`, `Billboard`) instead of hand-rolled ones. Loaded as a lazy chunk on the Worlds tab. |
| Worlds fallback (2D) | **SVG in React**, drawn from the same scene layout | Only when WebGL is missing or lost. No library needed for nine places and seven standards. |
| Fonts | **@fontsource/cinzel**, **@fontsource/ibm-plex-sans**, **@fontsource/ibm-plex-mono** | Bundled with the app: works offline, no CDN |
| E2E | **Playwright**, moved up from Phase 3 to Phase 2 | Drives the camera stops by keyboard, and the WebGL fallback by disabling WebGL |

Remove: **Cytoscape.js**. The world is laid out as geography, so a graph-layout library has nothing left to do;
`buildGraph` stays as the data model for both the 3D and the 2D views.

Keep: Recharts (Ledgers tab), Zustand, Immer, Tailwind + CSS variables.

Update the "Not used" paragraph: "No game engine: the 3D view is a few hundred objects on three.js through React, not
a game loop."

**Version note:** @react-three/fiber 9 accepts React `>=19 <19.4`. We're on 19.3.1, so pin React below 19.4 until
fiber widens its range.

**Guardrails (lint):**
- `three`, `@react-three/*` may be imported only from `src/viewer/scene/**`. That keeps three.js out of `src/sim` (no
  change: `src/sim` already bans React and the DOM) and out of the rest of the viewer, so the chunk split holds.
- `src/viewer/scene/**` imports the engine only through the `src/sim` barrel, like the rest of the viewer.

## 2. §10 The Living World Viewer

**§10 picture:** the middle region becomes "THE WORLDS (3D holo-table, camera stops: System › World › Place)"; the
filters column becomes "Lenses" plus the Society pyramid; tabs become **The Worlds · Ledgers · The Society · Hand of
Fate**.

**§10.1 Graph model.** Keep `buildGraph(state, filters)` and both tables. Change the "Visual" column and the last
paragraph:
- `color` nodes are drawn in the Society pyramid on the rail, not in the Worlds view.
- `faction` → a standard above its world; `location` → a marker on its body; `npc` → pips at their place (lens off by
  default).
- Replace "Node positions are preserved between ticks (Cytoscape `preset` layout…)" with: "Positions are fixed
  geography from `src/viewer/scene/layout.ts` (bodies, a latitude and longitude per place, standard anchors per
  world). Nothing moves between seasons except what changed. A place with no coordinates goes on a fallback ring."

**New §10.4 Worlds view (camera stops).**
- `CameraStop = { kind: 'system' } | { kind: 'world'; body: BodyId } | { kind: 'place'; id: LocId } | { kind: 'frame'; ids: string[] }`.
- `scene/navigation.ts` (pure, unit-tested): `parentOf(stop)`, `up(stop)`, `stopFor(entityId)`,
  `stopForEvent(eventEntities)`, which returns a Frame when the refs span more than one world.
- `scene/camera.ts` (pure): `viewFor(stop, layout, viewport)` gives a camera position and target. The viewport is the
  unobstructed centre cell, so stops frame their subject inside it.
- The r3f scene is a function of `(graph, layout, stop, selection, lenses)`. Playing changes the graph, never the stop,
  so the camera never moves on a season change.
- Flights are view-only animation; under `prefers-reduced-motion` they're cuts.
- WebGL is detected once at start and on context loss; failure renders `WorldsMap2D` from the same layout and props.

**§10.2 Interactions.** Replace "Click a node: opens the Inspector and highlights its neighborhood" with: "Click a
world: fly to it. Click a place: select it and dive. Click a standard: select the house and draw its relations.
Selecting anything outside the view (an inspector tie, a chronicle row, a cause) flies the camera to it. Clicking a
chronicle entry haloes its refs and frames them, across worlds if needed. Esc goes up one stop, H goes home, F toggles
cinematic mode."

**§10.3 Viewer store.** Add view state next to `selection`, outside the sim:

```ts
view: { tab: 'worlds' | 'ledgers' | 'society' | 'fate'; stop: CameraStop; cinematic: boolean; lenses: Lens[] };
```

`select(id)` sets the selection and, when the choice came from outside the scene, the stop (`stopFor(id)`), in one
action. URL state (`?seed=42&turn=80&stop=loc_lykos&select=fac_augustus`) covers the stop too.

## 3. §15 Phase 2 tickets (renumbered)

The logic tickets already built keep their work; the old 2.3 drops its Cytoscape view, and the UI work is split by
region so it can run in parallel after the shell exists.

| # | Ticket | Done when |
|---|---|---|
| 2.1 | Design: viewer layout, tokens, Immersive Worlds (`/spartan:ux prototype`) | The design-critic gate returns ACCEPT and you approve `viewer.md`, `tokens.md`, `immersive.html` and `prototype.html` |
| 2.2 | `worldStore` + playback loop *(built)* | Store tests: scrub back then forward gives identical states |
| 2.3 | `buildGraph` / `diffGraph` *(built; no Cytoscape view)* | Unit tests for node/edge mapping and diffs |
| 2.4 | Selectors for inspector, chronicle, ledgers *(built)* + interventions in the engine *(built)* | Selector tests pass; "kill Nero at season 10" changes the chronicle after it |
| 2.5 | App shell: tokens as CSS variables, bundled fonts, the grid, timeline bar wired to the store, tabs, glass panels, `view` state in the store, lint guardrails | `npm run dev` shows the shell on seed 42; play/step/scrub move the season readout; lint rejects `three`/r3f outside `src/viewer/scene/`, and rejects any import from `src/sim/` other than its `index.ts` barrel anywhere in `src/viewer/` |
| 2.6 | `scene/layout.ts` + `scene/navigation.ts` + `scene/camera.ts` + `scene/labels.ts` (pure) | Unit tests: every canon location has a position or lands on the fallback ring; `up` walks Place → World → System and Frame → System; `stopForEvent` frames a cross-world event; for a 836×566 cell at 1440×900, projecting the System stop puts the Sun's disc, Saturn's ring and every standard inside the cell, and the same holds for each World stop and for the Frame of `we_01278`; `placeLabels` on a fixture of 25 labels returns no two overlapping rects and none overlapping a marker, and a label with no free slot comes back as a ghost |
| 2.7 | Worlds scene (r3f, lazy chunk): bodies with token-only procedural textures, starfield, Belt, place markers, standards (incl. the lowered fallen state), tethers, pixel-width war and revolt arcs, He-3 lane with torchships, selection and event halos, DOM labels with the collision rule, render clipped to the cell, loading and chunk-failure cards | Seed 42 renders; stepping a season updates heat, arcs and torchships and leaves the camera position equal (to 1e-6); a house falling keeps its selection and gold rings; the 3D code is a separate chunk in `vite build`; ≥ 55 fps at 1440p measured with the perf overlay on a laptop; with the chunk blocked in Playwright, the failure card shows and the chronicle still works |
| 2.8 | Navigation: flights, orbit at the World stop, breadcrumb, ⌂ System, Esc/H/F/←/→ scoped to the view, focus after a stop change, the `role="status"` announcement, cinematic mode (with a floating inspector card for selections), live reduced-motion cuts, 44 px touch targets below 1024 px | Playwright drives System → Mars → Lykos → back with the keyboard only, checking focus lands on the subject and the status text after each move; H, F, ← and Esc typed in the chronicle filter and the Hand of Fate dialog do nothing to the view; Esc with the tooltip open only closes it; with reduced motion emulated every move is a cut, and toggling it on mid-flight ends the flight at its target |
| 2.9 | The Lykos cutaway and the Lie card | Entering Lykos opens the wedge, sinks the marker and shows the card; leaving closes it; a Playwright screenshot of seed 42 at season 125, `#stop=loc_lykos&instant=1`, at 1440×900 with SwiftShader, matches the baseline within 1% of pixels (`maxDiffPixelRatio: 0.01`) |
| 2.10 | 2D fallback (`WorldsMap2D`) from the same layout and props, inside the shell | With WebGL disabled in Playwright, the Worlds cell shows the flat map and its one-line note while the other panels stay; selecting Augustus gives it gold rings and picking `we_01278` gives the Sons, Lykos and the Rim dashed event rings |
| 2.11 | Inspector panel on the selectors, with ties that fly the camera | Clicking any standard, place or tie explains what it is and what it's tied to, and flies to ties |
| 2.12 | Chronicle + Why panels, halos and framing | Clicking a revolt shows its full chain of causes; a cross-world event frames every world it refs |
| 2.13 | Ledgers and Society tabs (Recharts) | Scrubbing to season 125 moves every chart's cursor to x = 125 and its tooltip shows that season's values from `factionSeries` / `he3Series` for seed 42 |
| 2.14 | Hand of Fate tab on the interventions | "Kill Nero au Augustus at season 10" from the UI visibly changes the history that follows |
| 2.15 | URL state, Playwright smoke, local production build | **Living World milestone:** run it locally, fly to any world in any seed, and ask "why?" about anything |

**Polish left from the design gate (round 2, all minor), to fix inside the named tickets:**
- 2.6/2.7: at the System stop, spread a world's standards to at least a 24 px gap before fitting; at Place stops,
  drop a banner whose pole sits under the breadcrumb (or ghost its label), as at Lykos; keep the Lie card an obstacle.
- 2.10: the flat map uses the same label placer, so captions sit at least 6 px off their rings and markers.
- 2.11: the inspector reserves a fixed sparkline column, so values stay right-aligned.

**Order and parallel work:** 2.5 first. Then 2.6 → 2.7 → (2.8, 2.9, 2.10 in parallel) on the Worlds side, while 2.11,
2.12, 2.13 and 2.14 go in parallel on the panels side. 2.15 last.

## 4. §16 Risks (add one row)

| Risk | Mitigation |
|---|---|
| The 3D view is slow on weaker GPUs, or WebGL is missing | Budget of about 60 draw calls and constant-size sprites; textures made once; the lazy chunk keeps the rest of the viewer fast; automatic 2D fallback on failure or context loss |
