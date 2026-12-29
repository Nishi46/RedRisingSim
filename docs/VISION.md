# Red Rising Sim — Vision

> A living simulation of Pierce Brown's *Red Rising* Society, starting at the opening of the first book (~737 PCE) and diverging from there. **Built world-first:** the simulated world and an interactive viewer of how it all connects come before any player game.
>
> **Personal, non-commercial fan project.** Canon names, characters and places belong to their author. Run it locally and don't publish it.
>
> World bible (canon lore, factions, characters, starting data): [WORLD_BIBLE.md](WORLD_BIBLE.md) · Technical design and build plan: [ARCHITECTURE.md](ARCHITECTURE.md)

## Pitch

The Society at its height: Octavia au Lune rules from Luna, Nero au Augustus governs Mars, and the Bellona–Augustus feud simmers. Under Mars, Red clans dig helium-3 for a Lie. Press play and watch it run, season by season. Quotas tighten, Lykos hangs its dissenters, the Sons of Ares recruit, houses scheme and go to war, and the Rim watches. Click anything to see what it's connected to, and click any event to see the chain of causes behind it.

Every seed is an alternate history. Sometimes Eo lives, sometimes Bellona breaks Augustus, sometimes the Lie is exposed years early.

**Later, the game:** play as Darrow, or as an original Red, inside that living world. You'd be Carved into a Gold and try to pass among the Peerless.

## Core decisions

| Decision | Choice |
|---|---|
| First product | **Living World Viewer**: the world runs by itself with no player; you watch, inspect, trace causes and intervene |
| Setting | **Canon *Red Rising***: real Colors, houses, characters and places, starting at the beginning of book one |
| Systems | Color society, political intrigue, war, economy. All present, all shallow at first |
| Format | Local web app (Vite + React + TS) |
| Divergence | Full: the sim doesn't force book events. Canon mode ([CANON_MODE.md](CANON_MODE.md)), off by default, nudges a new world or game toward them |
| Game (later) | Turn-based event cards; play as Darrow or an original Red; Carving + passing as a Gold |
| AI | Deterministic sim. Claude-written prose added later as an optional layer |

**Scope rule:** every system exists from v0.1 as a few numbers and simple rules. Depth comes only after the world is interesting to watch.

## World summary

Details are in [WORLD_BIBLE.md](WORLD_BIBLE.md).

- **The fourteen Colors**, from Gold (rulers) to Red (miners). The lowColors (Red, Pink, Brown, Obsidian) carry the most resentment.
- **Powers:**
  - the Sovereign (Octavia au Lune, House Lune)
  - House Augustus (Mars)
  - House Bellona
  - House Telemanus
  - House Julii
  - the Rim (House Raa and the Moon Lords)
  - the Sons of Ares
- **Locations:** Lykos, Yorkton, Agea, Olympia, the Institute, Phobos, Luna/Hyperion, Earth, the Rim.
- **The core lever:** the Lie of Mars. Helium-3 flows from Lykos to Phobos and then to Luna and the houses, and quota pressure pushes the mines toward revolt.

## Simulation model (v0.1)

| System | State | Rules per turn |
|---|---|---|
| Color society | Per location: population by Color, `unrest`, `oppression`, hidden `resentment` (0–100) | Quota pressure and hangings raise unrest; oppression suppresses it now but builds resentment, which raises its floor. Above a threshold → riot or revolt |
| Economy | Per location `he3Output`; per faction `wealth`; global `quota` | He-3 → Phobos → Luna and the houses. A shortfall → crackdown → unrest |
| Intrigue | Factions: `power`, `wealth`, `temperament`, relation matrix (−100…100). ~40 canon NPCs plus generated filler | Utility AI: each power picks one action per season (ally, scheme, attack, invest, petition, crackdown) |
| War | Faction `military`, garrisons per location | Low relations + willing faction → conflict; resolved by strength plus randomness; feeds power, unrest and deaths |
| Causality | Every notable change records its causes | Lets you click any event and trace *why* it happened |

**The Chronicle** is the running history of each run: "Summer 739: House Bellona's legions seized Yorkton after Augustus's Gray cohorts were recalled to Lykos."

## Roadmap

**First: the Living World**

| Phase | Deliverable |
|---|---|
| 0. World bible | Canon lore checked and encoded as data |
| 1. World engine | All 4 systems plus causality, running headless (`npm run simulate`) |
| 2. Living World Viewer | Graph, timeline playback, inspector, causal traces, dashboards, interventions; runs locally |

**Later: the game** (only if still wanted after seeing the world run)

| Phase | Deliverable |
|---|---|
| 3. Events + player | Event engine; Lykos act playable in the terminal |
| 4. Game UI | Lykos act playable in the browser |
| 5. Institute act + passing | Carving, Exposure, the Institute |
| 6. Depth | Chosen from playtesting |
| 7. Claude layer | Optional LLM prose |

Ticket-level breakdown: [ARCHITECTURE.md §15](ARCHITECTURE.md#15-build-breakdown).

## Verification

- Determinism: same seed (+ same interventions) → identical history.
- Invariants: no negative populations, values stay in range, dead NPCs never act.
- Soak: 50 seeds × 300 seasons with no crashes; report distributions (revolts, house falls, the Lie revealed).
- Causality: every revolt and war traces back to at least one cause.

## Open questions

See [WORLD_BIBLE.md §11](WORLD_BIBLE.md#11-open-questions-for-you).
