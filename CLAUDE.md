# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

Red Rising Sim is a deterministic simulation of Pierce Brown's *Red Rising* Society, starting ~737 PCE. It is a **personal, non-commercial fan project: never publish or deploy it publicly.**

The repo is in **Phase 0 (planning)**. There is no code, `package.json` or tooling yet; only design docs. They are the source of truth, so read the relevant one before building anything:

- `docs/VISION.md`: what it is, core decisions, roadmap, verification goals
- `docs/ARCHITECTURE.md`: stack, data model, formulas, repo layout, and the ticket breakdown (§15). Work proceeds ticket by ticket (≈ one PR each).
- `docs/WORLD_BIBLE.md`: canon lore. Sections tagged **[SIM]** (§4 powers, §5 locations, §6 starting relations, §7 characters) become data in `src/content/`. Numbers there are sim tuning, not canon. Items marked *(verify)* are unconfirmed canon that either doesn't affect sim data or sits next to an explicit sim choice. Decisions on the faction set and locations are in its §11.

## Build order

The **Living World Viewer comes first** (Phases 0–2): the world runs with no player, and you watch, inspect and trace causes. Everything marked *(game, later)* in ARCHITECTURE.md (event DSL, player, acts, Passing/exposure, `ui/`, `store/`, Claude narrative layer) is designed for but **not built** until after the Living World milestone. Don't scaffold game-layer code early.

## Planned commands (from ARCHITECTURE.md §13, once ticket 1.1 lands)

```
npm run dev            # vite
npm run build          # tsc -b && vite build
npm test               # vitest run   (single test: npx vitest run path/to/file.test.ts -t "name")
npm run typecheck
npm run lint
npm run simulate       # tsx scripts/simulate.ts --seed 42 --turns 200  (--why <eventId> prints a cause tree)
npm run soak           # tsx scripts/soak.ts --seeds 50 --turns 300
npm run lint:content   # game phase
```

Note: the docs say `npm`, but `.claude/settings.json` allow-lists `pnpm` commands. Settle on one package manager in ticket 1.1.

## Architecture rules that span the codebase

- **`src/sim/` is a pure function**: `next = advanceWorld(state)` (later `advance(state, input)`). No I/O, React, DOM, `Date` or `Math.random` there. ESLint `no-restricted-imports` enforces it.
- **Dependency direction:** `viewer → sim ← content`, and `ui → store → sim`. `sim` never imports `content`; content is injected via `newGame({ seed, content })` so tests can use tiny fixture content.
- **Determinism is a hard requirement.** Seeded mulberry32 stored in `GameState.rng`; each subsystem draws from its own derived stream, `rngFor(state, 'economy' | 'factionAI' | 'war' | 'npcs' | 'events')`, seeded by `hash(seed, turn, stream)`, so adding a roll in one system doesn't shift the others. Always sort object keys before iterating where order affects results. Interventions are part of the input log.
- **State is plain JSON**: no classes, Maps or Sets in `GameState`. Immer `produce` for updates. IDs are prefixed strings (`npc_0012`, `fac_augustus`, `loc_lykos`).
- **All tunables live in `src/sim/constants.ts`.** Balancing is a one-file job; don't inline magic numbers in system code.
- **Causality is first-class, not bolted on.** Every notable change emits a `WorldEvent` with `causes` (ids of earlier events), `refs` and `deltas`. A per-tick cause index (`latest[entityId][type] → eventId`, ~8-season window) supplies the causes. Faction AI records its reasoning (winning action, top-3 utilities, driving inputs). Contract: every non-root event type has ≥ 1 cause when triggered by another event.
- **World tick order:** economy → society → factionAI → war → npcs. Formulas are in ARCHITECTURE.md §7. The key dynamic: oppression lowers unrest now but builds hidden `resentment`, which raises unrest's floor.
- **Shallow everywhere first:** every system exists at v0.1 as a few numbers and simple rules; add depth only where the running world shows it's missing.

## Testing expectations

TDD: write the sim test first for every system function. Beyond unit tests (Vitest), the plan requires fast-check property tests (no NaN, values in range, populations ≥ 0, dead NPCs never act), a golden snapshot (seed 42 × 200 turns chronicle text: update it deliberately in the same PR, otherwise a change is a bug), and the soak script (no crashes; report revolt/house-fall distributions).
