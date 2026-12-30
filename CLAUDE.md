# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

Red Rising Sim is a deterministic simulation of Pierce Brown's *Red Rising* Society, starting ~737 PCE. It is a **personal, non-commercial fan project: never publish or deploy it publicly.**

Phases 0 and 1 are done: the canon world is typed data in `src/content/`, and the headless engine in `src/sim/` runs it season by season with no player. Phase 2 (the Living World Viewer, `src/viewer/`) is built: its design is approved (`.planning/design/screens/viewer.md`, binding tokens in `.planning/design/system/tokens.md`, prototypes in `.planning/design/screens/viewer/`), and it has the shell, panels, 3D Worlds scene with its navigation and the Lykos cutaway, flat fallback map, and URL state (`urlState.ts`). It also has marks on the timeline, an engine-crash banner with Copy repro (`store.crash`), a Compare tab that holds a world against the other history of its seed (`docs/COMPARE_WORLDS.md`, `store.otherWorld()`), and a layout for windows down to 375 px (`responsive.tsx`). three.js and `@react-three/*` may be used only in `src/viewer/scene/`. The game (Phases 4–6) is built: Acts 1–4 and a short epilogue (Act 5, `docs/EPILOGUE_STORY.md`) are played at `/play` (design `.planning/design/screens/game.md`), from `src/ui/game/` over the game store `src/store/gameStore.ts` (saves in `src/store/save.ts`) and the pure fog-of-war selectors `src/sim/selectors.ts`; the viewer stays at `/`. The player is an original Red (`lykosRed`) or Darrow (`darrow`, `docs/DARROW_STORY.md`); cards only Darrow sees are in `src/content/events/darrow/`. A third player, a true-born Gold (`heir`, `docs/GOLD_STORY.md`), has their own cards for all four acts in `src/content/events/heir/`, and shared cards are sorted for them in each act's `gold.ts`. In a game that follows the books Darrow may be in the heir's class under a mask (`src/sim/events/mask.ts`): anything that shows people or news to the player reads the state through `asSeen`. The design docs are the source of truth, so read the relevant one before building anything:

- `docs/VISION.md`: what it is, core decisions, roadmap, verification goals
- `docs/CANON_MODE.md`: canon mode, the *Follow the books* switch on a new world or game (off by default; beats in `src/content/canon.ts`, engine in `src/sim/world/canon.ts` and `canonTick.ts`)
- `docs/ARCHITECTURE.md`: stack, data model, formulas, repo layout, and the ticket breakdown (§15). Work proceeds ticket by ticket (≈ one PR each).
- `docs/WORLD_BIBLE.md`: canon lore. Sections tagged **[SIM]** (§4 powers, §5 locations, §6 starting relations, §7 characters) become data in `src/content/`. Numbers there are sim tuning, not canon. Items marked *(verify)* are unconfirmed canon that either doesn't affect sim data or sits next to an explicit sim choice. Decisions on the faction set and locations are in its §11.

## Build order

The world comes first: it must run and stay explainable with no player (`npm run simulate`, the viewer at `/`), and the game is built on top of it. Sections of ARCHITECTURE.md marked *(game, later)* (event DSL, acts and Passing, game UI) describe code that now exists. Only the Claude narrative layer (§14, Phase 7) is **not built**: it is shelved because it needs a paid API, and card `variants` (`docs/CONTENT_GUIDE.md`) replaced it.

## Commands

Node ≥ 22 (`.nvmrc`; run `nvm use`). npm is the package manager.

```
npm test               # vitest run   (single test: npx vitest run tests/sim/war.test.ts -t "name")
npm run typecheck      # tsc -b over tsconfig.sim (src/sim, src/content, tests; no DOM), .app (viewer; DOM, JSX), .node (vite config, scripts)
npm run lint           # eslint . (strict type-checked; src/sim bans Math.random, Date, I/O, React and content imports)
npm run lint:content   # static checks on every event card (src/content/events) against the canon world; exits 1 on errors
npm run format         # prettier --write .   (format:check in CI; Markdown is not formatted)
npm start              # production build, served at localhost:4173 only
npm run dev / build    # vite; build = tsc -b && vite build
npm run test:e2e       # Playwright in the installed Chrome, against its own build (E2E_PORT=4181 for a parallel run; `-- --update-snapshots` redraws the Lykos baseline after a deliberate visual change)
npm run simulate -- --seed 42 --turns 200            # print the chronicle (--summary for the end state; --canon follows the books)
npm run simulate -- --seed 42 --turns 200 --why we_00123   # cause tree of one event
npm run simulate -- --interactive --seed 42                # play the game in the terminal (--choices 1,3,2 replays choices first; --darrow plays as Darrow, --heir as the Gold)
npm run soak -- --seeds 50 --turns 300               # many seeds: fails on crash/NaN/out-of-range; prints how often revolts, wars, falls happen
npm run test:properties                              # property tests on 100 seeds each (~50 s; npm test runs them on 20)
```

CI (`.github/workflows/ci.yml`) runs format check, lint, content lint, typecheck, test, build, the 100-seed property tests and a 10-seed mini soak, plus the Playwright tests in a second job, on every push to main and every PR. The Lykos screenshot is compared on macOS only. How to write an event, and what the content lint checks: `docs/CONTENT_GUIDE.md`.

## Architecture rules that span the codebase

- **`src/sim/` is a pure function**: `advanceWorld(state)` for a season of the world alone, `advance(state, { choice }, events)` for a turn of the game. No I/O, React, DOM, `Date` or `Math.random` there. ESLint enforces it (restricted imports, globals and properties).
- **Dependency direction:** `viewer → sim ← content`, and `ui → store → sim`. `sim` never imports `content`; content is injected via `newGame({ seed, content })` so tests can use tiny fixture content.
- **Determinism is a hard requirement.** There is no stored RNG state: `rngFor(state, stream, subkey?)` (`src/sim/rng.ts`) builds a mulberry32 stream from `hash(seed, turn, stream, subkey)`, so a roll added in one system never shifts another's. Pass an entity id as `subkey` for per-entity rolls. Iterate in sorted id order (`sortedIds`, `livingFactions`, `controlledLocations` already sort). Interventions are part of the input log.
- **State is plain JSON**: no classes, Maps or Sets in `GameState`. Immer `produce` for updates. IDs are prefixed strings (`npc_0012`, `fac_augustus`, `loc_lykos`).
- **Content vs state:** content gives definitions (`NpcDef` omits runtime fields); `newGame` in `src/sim/worldgen.ts` builds the `GameState` and generates filler NPCs. Factions store only `reserve`; total military is always computed by `militaryOf()` (reserve + garrisons of controlled locations) and never stored. NPC secrets (WORLD_BIBLE §8) are carried as NPC tags, and the content test pins who holds each one.
- **Engine tunables live in `src/sim/constants.ts`**; don't inline magic numbers in system code. Numbers that belong to one card or act (check difficulties, weights, exposure changes) are named constants in their content file, such as `OATH_FRESH_START` in `src/content/events/act3/spine.ts`, so a balance pass may touch both.
- **Causality is first-class, not bolted on.** Every notable change emits a `WorldEvent` with `causes` (ids of earlier events), `refs` and `deltas`. A per-tick cause index (`latest[entityId][type] → eventId`, ~8-season window) supplies the causes. Faction AI records its reasoning (winning action, top-3 utilities, driving inputs). Contract: every non-root event type has ≥ 1 cause when triggered by another event.
- **World tick order:** economy → society → factionAI → war → npcs, all inside one Immer `produce` in `src/sim/world/tick.ts`. Each system is `(draft: GameState) => void` in `src/sim/world/<system>.ts`; shared lookups live in `world/helpers.ts`, and a house's fall (escheat to the throne, end its conflicts) in `world/fall.ts`. Formulas are in ARCHITECTURE.md §7. The key dynamic: oppression lowers unrest now but builds hidden `resentment`, which raises unrest's floor.
- **Emitting events:** use `emit(draft, { type, text, refs, causes, deltas, tags })` from `src/sim/chronicle.ts`; find causes with `findCause(state, entityId, type)`. Text is a chronicle line with names, not ids, and no season prefix (the season comes from `event.turn`). Every entity involved goes in `refs`, or later systems can't find the event as a cause.
- **Shallow everywhere first:** every system exists at v0.1 as a few numbers and simple rules; add depth only where the running world shows it's missing.

## Testing expectations

TDD: write the sim test first for every system function. System tests build a small world with `fixtureState(mutate)` from `tests/fixtures/world.ts` and run one system with `runSystem(state, system)`. Derive expected numbers from `constants.ts` instead of hard-coding them, so tuning doesn't break tests.

- `tests/sim/causality.test.ts` checks that the four §7.6 cause chains come out of the full tick.
- `tests/sim/properties.test.ts` holds the fast-check invariants (no NaN, ranges, dead NPCs and factions never act, causes point backwards).
- `tests/sim/worldgen.test.ts` snapshots the whole generated seed 42 world in `tests/sim/__snapshots__/world-seed42.json`; update it the same way when worldgen or content changes on purpose.
- `tests/sim/golden.test.ts` holds the golden snapshot: the seed 42 × 200-season chronicle in `tests/sim/__snapshots__/golden-seed42-200.txt`. `golden-canon-seed42-200.txt` is the same world in canon mode (`canon.test.ts`). Any engine behaviour change alters them. If the change is deliberate, update it in the same PR with `npx vitest run tests/sim/golden.test.ts -u` and read the diff; otherwise a change is a bug.
- Viewer tests that need a revolt, a cross-world war or a fallen house use the hand-built `crisisState()` / `rimFallenState()` from `tests/fixtures/crisis.ts`, never a pinned seed 42 season. The browser tests' moments are in `e2e/moments.ts`; a balance change means updating that file and the Lykos baseline.
- After balance changes, run `npm run soak` and compare the distributions.
