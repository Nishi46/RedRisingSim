# STRATA — Vision & World Bible (v0)

> Working title. A living caste-society world, inspired by *Red Rising* but set in an original world. **Built world-first:** the simulated world and an interactive viewer of how it all connects come before the player game.
>
> World bible (lore, factions, characters, starting data): [WORLD_BIBLE.md](WORLD_BIBLE.md) · Technical design and build plan: [ARCHITECTURE.md](ARCHITECTURE.md)

## Pitch

You are born in the **Delve**, the lowest stratum of a society engineered into seven castes, mining the ore that powers the worlds above you. The world keeps moving whether you act or not: great houses scheme, quotas tighten, revolts flare, wars start. You climb, infiltrate, betray and survive. Each run creates a different history, and your life is one thread in it.

**What makes it different:** a real simulated world sits underneath the event cards. Houses, economy and unrest change independently, and the events you see are drawn from that state. Your choices push the world, and the world pushes back.

**Signature mechanic: Passing.** At the end of Act 1 you are physically Reshaped to pass as a high caste. From then on an **Exposure** meter rises with risky choices, slips, and NPCs who know your secret. Getting exposed means death, or a desperate escape.

## Core decisions

| Decision | Choice |
|---|---|
| Player role | One individual character, with the world simulated around them |
| Systems | Caste society, political intrigue, war, economy. All present, all shallow at first |
| Format | Web app (Vite + React + TS), small MVP first |
| Setting | Original world: no canon names, characters or places |
| Game feel | Turn-based: each turn is a season with 2–3 event choices |
| Player arc | Rise from below: always start in the lowest stratum |
| AI | Deterministic sim first. Claude-written prose added later as an optional layer |

**Scope rule:** every system exists from v0.1 as a few numbers and simple rules. Depth comes only after the core loop is fun.

## World

**Setting:** the settled moons of a gas giant, **Vael**. About 300 years after colonization, the founders genetically split humanity into fixed strata. The key resource is **lumen ore**, a fusion fuel mined deep beneath the moon **Kesh**.

### The seven strata (highest → lowest)

| Stratum | Role |
|---|---|
| **Crown** | Engineered rulers. Great houses, the Keystone Throne |
| **Lance** | Soldiers, enforcers, bodyguards |
| **Quill** | Administrators, law, scholars, spies |
| **Shaper** | Scientists, doctors, body-sculptors (the people who do the Reshaping) |
| **Hand** | Pilots, merchants, artisans |
| **Hearth** | Servants, entertainers, laborers |
| **Delve** | Miners, told they are the noble pioneers of the colony |

### Factions (MVP)
- **The Keystone Throne**: a ruler chosen for life by the houses, who balances them against each other
- **Four Crown houses**, each with a temperament: *martial*, *mercantile*, *pious*, *cunning*: **Ardane**, **Corvel**, **Sethra**, **Malvain**
- **The Unbound**: an underground rebellion that spans the lower strata

### Locations (MVP)
1. The Delve: mine-colony deep under Kesh
2. Kesh surface city
3. Lance garrison
4. The Proving grounds: the Crown academy
5. Hesper: the capital moon
6. Ore-shipping station

## Player arc

1. **Act 1 – The Delve** (~10–15 turns): mining life, family, quotas, a tragedy. The Unbound recruit you. Ends with the Reshaping.
2. **Act 2 – The Proving** (~15–25 turns): you enter the Crown academy among highborn youths. Alliances, rivalries, brutal trials, Exposure risk. Ends when you are placed with a house.
3. **Act 3 – The Court & the War** *(post-MVP)*: open-ended intrigue and command. Endings: topple, reform, seize, or die trying.

**Fail states:** death, exposure, or being broken (morale reaches 0).

## Simulation model (v0.1)

| System | State | Rules per turn |
|---|---|---|
| Caste society | Per location: population by stratum, `unrest` 0–100, `oppression` 0–100 | Unrest rises with quota pressure and atrocities, falls with oppression and concessions. Above a threshold → riot/revolt |
| Economy | Per location `oreOutput`; per faction `wealth`; global `quota` | Ore → shipped → funds houses. Unmet quota → crackdown, unrest goes up |
| Intrigue | Factions: `power`, `wealth`, `temperament`, relation matrix (−100…100). ~40 NPCs: stratum, traits, loyalty, ambition, opinion of player, alive | Utility AI: each house picks one action per turn (ally, scheme, attack, invest) |
| War | Faction `military` per location | Low relations + martial house → conflict; strength vs strength plus randomness; feeds back into power, unrest, deaths |
| Player | Might, Cunning, Bearing, Lore; `health`, `morale`, `exposure`; true vs presented stratum; faction reputation; relationships; secrets | Changed only by event effects |

**Turn pipeline:** `worldTick` (economy → faction AI → unrest → conflicts) → `selectEvents` (weighted by world state, location, act) → player chooses → `applyEffects` → `chronicle.append`.

**The Chronicle** is a running text history of the world ("Season 14: House Ardane seized the shipping station…"). Each run produces its own legend.

## Architecture

- Vite + React + TypeScript, Tailwind, Zustand, Vitest. No backend; saves go in localStorage.
- `src/sim/` is **pure TypeScript with no React imports**, and deterministic given a seed. It runs headless for tests and balancing.
- Events are **data**: `{ id, act, conditions, weight, text, choices[{ label, requires?, effects[] }] }` with `{npc.name}` templating.

```
src/sim/        pure engine (types, rng, world, tick, factionAI, economy, unrest, war, events, effects, chronicle)
src/content/    worldgen, names, events/act1, events/act2
src/ui/         EventCard, PlayerPanel, WorldPanel, Chronicle, NpcList
src/store/      zustand store + save/load
scripts/        simulate.ts (headless balance runner)
```

## Roadmap

**First: the Living World.** The whole world runs by itself, season by season, with no player. A browser viewer shows a connection graph of strata, houses, locations and people; dashboards over time; a chronicle where clicking any event shows the chain of causes behind it; and "what if" interventions.

| Phase | Deliverable |
|---|---|
| 0. World bible | Lore expanded and encoded as data: houses, leaders, feuds, locations, key NPCs |
| 1. World engine | All 4 systems plus causality, running headless (`npm run simulate`) |
| 2. Living World Viewer | Graph, timeline playback, inspector, causal traces, dashboards, interventions; deployed |

**Later: the game** (only if still wanted after seeing the world run)

| Phase | Deliverable |
|---|---|
| 3. Events + player | Event engine, Act 1 playable in the terminal |
| 4. Game UI | Act 1 playable in the browser |
| 5. Act 2 + Passing | Full MVP run, Acts 1–2 |
| 6. Depth | Chosen from playtesting |
| 7. Claude layer | Optional LLM prose |

Ticket-level breakdown: [ARCHITECTURE.md §15](ARCHITECTURE.md#15-build-breakdown).

## Verification

- Determinism: same seed + same choices → identical state.
- Invariants: no negative populations, values stay in range, dead NPCs never appear, content lint passes on all events.
- Soak: 50 seeds × 300 turns with no crashes; report revolt and house-elimination distributions.
- Playtest in the browser; save/load round-trips; `npm run build` passes before each commit.

## Open questions

- Names: see the open questions in [WORLD_BIBLE.md](WORLD_BIBLE.md) §11
- What the Act 1 tragedy is (it should be the emotional engine of the whole run)
- Stat names: keep Might / Cunning / Bearing / Lore?
