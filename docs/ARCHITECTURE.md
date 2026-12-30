# Red Rising Sim — Architecture & Build Plan

How the Red Rising Sim is built, from stack to formulas to tickets. Read [VISION.md](VISION.md) first for *what* it is; this document covers *how*.

> **Build order: the world comes first.** The first product is the **Living World Viewer**: the full world simulated with *no player*, running season by season, with an interactive view of how everything connects and *why* each change happened. The player game (events, acts, Passing) is built later on the same engine. Sections marked *(game, later)* describe that later layer; design for it now, but don't build it yet.

---

## 1. Guiding principles

1. **The simulation is a pure function.** `next = advance(state, input)`. No I/O, no clock, no `Math.random()`, and no React inside `src/sim/`. Everything else (UI, saves, scripts, LLM) wraps that function.
2. **Deterministic.** The same seed and the same choices always produce the same world. That makes bugs reproducible, enables golden tests, and makes shared seeds meaningful.
3. **Content is data, the engine is code.** Writers add events without touching the engine. The engine never contains story text.
4. **Shallow everywhere first.** Each system ships at v0.1 with a handful of variables. Depth is added only where playtesting shows it's missing.
5. **The state is plain JSON.** No classes, no Maps or Sets in state. Saving is `JSON.stringify`.

---

## 2. Stack

| Concern | Choice | Why |
|---|---|---|
| Language | **TypeScript** (strict, `noUncheckedIndexedAccess`) | The DSL and state model are large; types catch content bugs at compile time |
| Runtime | **Node LTS** (≥ 22) | For scripts and tooling only; the game itself runs in the browser |
| Build / dev server | **Vite** | Fast HMR, zero-config TS, static output |
| UI | **React** (latest stable) | Card and panel UI; large ecosystem |
| Styling | **Tailwind CSS** + CSS variables for design tokens | Fast iteration; the 14 Colors as tokens |
| UI state | **Zustand** | Tiny store that wraps the sim state; no boilerplate |
| Worlds view (3D) | **three** 0.187 + **@react-three/fiber** 9, in `src/viewer/scene/` only | Declarative three.js in React, so the scene re-renders from the same store and selectors as the panels. Labels are plain DOM buttons placed by our own collision logic, so no helper library (drei) is needed. Loaded as a lazy chunk on the Worlds tab. |
| Worlds fallback (2D) | **SVG in React**, drawn from the same scene layout | Only when WebGL is missing or lost. No library needed for nine places and seven standards. |
| Fonts | **@fontsource/cinzel**, **@fontsource/ibm-plex-sans**, **@fontsource/ibm-plex-mono** | Bundled with the app: works offline, no CDN |
| Charts | **Hand-drawn SVG in React** (`src/viewer/panels/ledgers/`) | Four small charts with a season cursor, temperament line styles and a heatmap: a shared frame in a fixed viewBox is simpler than a chart library, lays out the same in tests, and uses the tokens directly |
| Immutable updates | **Immer** (`produce`) inside the sim | Write readable "mutating" code while still returning new state; works headless |
| Unit tests | **Vitest** | Native to Vite, fast, same config |
| Property tests | **fast-check** | Invariants hold for random seeds and random choices |
| E2E (from Phase 2) | **Playwright** | Drives the camera stops by keyboard and the WebGL fallback by disabling WebGL; later, the game smoke test (new game → play 5 turns → save → reload) |
| Scripts | **tsx** | Run `scripts/*.ts` directly against `src/sim` |
| Lint / format | **ESLint** (typescript-eslint) + **Prettier** | `no-restricted-imports` keeps React out of `src/sim`, keeps `three` and `@react-three/*` inside `src/viewer/scene/`, and makes the viewer import the engine only through the `src/sim` barrel |
| CI | **GitHub Actions** | typecheck → lint → test → content-lint → build → mini-soak |
| Hosting | **Local only** (`npm run dev`, `vite preview`); optionally a private deploy behind auth | Personal fan project: never published |
| Phase 7 backend | One serverless function (Vercel / Cloudflare Worker) | Keeps the Claude API key off the client |

**Version note:** @react-three/fiber 9 accepts React `>=19 <19.4`. We're on 19.3.1, so React stays pinned below 19.4 until fiber widens its range.

**Not used, and why:** no game engine (the 3D view is a few hundred objects on three.js through React, not a game loop; the game itself is mostly text and panels). No Cytoscape: the world is laid out as geography, so a graph-layout library has nothing to do. No Redux (Zustand covers it). No database (localStorage plus JSON export). No ECS (about 40 NPCs and 9 locations don't need it; records are fine).

---

## 3. Repository layout

```
RedRisingSim/
├─ docs/                     VISION.md, ARCHITECTURE.md, CONTENT_GUIDE.md (Phase 2)
├─ src/
│  ├─ sim/                   ⟵ pure engine, NO React / DOM imports
│  │  ├─ types.ts            GameState and all entity types
│  │  ├─ rng.ts              seeded PRNG + stream derivation
│  │  ├─ constants.ts        tunables (thresholds, rates) in one place
│  │  ├─ advance.ts          public entry point: newGame(), advance(), getPending()
│  │  ├─ world/
│  │  │  ├─ tick.ts          worldTick orchestrator
│  │  │  ├─ economy.ts
│  │  │  ├─ society.ts       unrest / oppression / resentment / revolts
│  │  │  ├─ factionAI.ts
│  │  │  ├─ war.ts
│  │  │  └─ npcs.ts          aging, death, promotion
│  │  ├─ events/
│  │  │  ├─ dsl.ts           Condition / Effect / EventDef types
│  │  │  ├─ conditions.ts    evaluateCondition()
│  │  │  ├─ effects.ts       applyEffect()
│  │  │  ├─ cast.ts          role → NPC binding
│  │  │  ├─ select.ts        eligibility + weighted choice
│  │  │  ├─ family.ts        what a traitor's family pays (a Gold player)
│  │  │  └─ template.ts      "{friend.name}" rendering
│  │  ├─ chronicle.ts
│  │  ├─ save.ts             serialize / deserialize / migrate
│  │  └─ index.ts            public API barrel
│  ├─ content/
│  │  ├─ worldgen.ts         seeded initial world
│  │  ├─ names.ts            name tables per Color
│  │  ├─ factions.ts         house definitions
│  │  ├─ locations.ts
│  │  └─ events/
│  │     ├─ index.ts         registry (all events, keyed by id)
│  │     ├─ act1/            spine.ts, ambient-mine.ts, ambient-family.ts, sons.ts …
│  │     ├─ act2/
│  │     └─ world/           events reacting to revolts, wars, quotas (any act)
│  ├─ viewer/                ⟵ Living World Viewer (built FIRST)
│  │  ├─ worldStore.ts       zustand: history[], cursor, playing, speed, selection, filters
│  │  ├─ playback.ts         the play loop over worldStore
│  │  ├─ graph/              buildGraph(state) / diffGraph → nodes and edges (the data model for both Worlds views)
│  │  ├─ selectors/          inspector, chronicle and causes, ledgers (pure, tested)
│  │  ├─ scene/              the Worlds view: layout.ts, navigation.ts, camera.ts, labels.ts (pure) + the r3f scene
│  │  │                      (lazy chunk; the only place three.js may be imported) + WorldsMap2D (no-WebGL fallback)
│  │  ├─ panels/             Timeline, Inspector, Chronicle, Why, Ledgers, Society, HandOfFate
│  │  └─ ViewerApp.tsx
│  ├─ store/
│  │  └─ gameStore.ts        (game, later) zustand: state, choose(), newGame(), save/load
│  ├─ ui/                    (game, later)
│  │  ├─ App.tsx
│  │  ├─ screens/            TitleScreen, GameScreen, EndScreen
│  │  ├─ components/         EventCard, ChoiceButton, PlayerPanel, WorldPanel,
│  │  │                      FactionList, NpcList, ChronicleView, StatBar, ColorBadge
│  │  └─ theme/tokens.css
│  └─ main.tsx
├─ scripts/
│  ├─ simulate.ts            one seed, N turns, auto-chooser → prints chronicle + stats
│  ├─ soak.ts                many seeds → distribution report
│  └─ lint-content.ts        static checks on every EventDef
├─ tests/                    (or co-located *.test.ts) unit, property, golden
├─ e2e/                      Playwright (Phase 3+)
└─ .github/workflows/ci.yml
```

**Dependency direction (enforced by ESLint):** `viewer → sim ← content` and `ui → store → sim`. `content` imports only *types and helpers* from `sim`, and `sim` never imports `content`. Content is injected via `newGame({ seed, content })`, so tests can run the engine against tiny fixture content.

---

## 4. Data model

All IDs are prefixed strings (`npc_0012`, `fac_augustus`, `loc_lykos`) so they're readable in saves and logs.

```ts
type Color = 'gold' | 'silver' | 'white' | 'copper' | 'blue' | 'yellow' | 'green'
  | 'violet' | 'orange' | 'gray' | 'brown' | 'pink' | 'obsidian' | 'red';
type Temperament = 'martial' | 'mercantile' | 'pious' | 'cunning';
type Season = 0 | 1 | 2 | 3;            // turn % 4

interface GameState {
  version: number;                       // save schema version
  seed: number;
  turn: number;                          // 1 turn = 1 season
  rng: RngState;                         // { s: uint32 }, base stream state
  act: 1 | 2 | 3;
  status: 'playing' | 'dead' | 'exposed' | 'broken' | 'quiet' | 'won';  // quiet: the player turned away from the fight
  world: World;
  npcs: Record<NpcId, Npc>;
  chronicle: WorldEvent[];               // world history with causal links (see §7.6)
  // game layer, null/empty in world-only mode:
  player: Player | null;
  pending: PendingEvent | null;          // event card awaiting a choice
  eventHistory: Record<EventId, { lastFired: number; count: number }>;
  flags: Record<string, boolean | number | string>;  // story memory
  seasonCards: number;                   // cards drawn this season (1–2)
  lastResult: CardResult | null;         // what the player reads after the last choice, rendered
}

interface World {
  quota: number;                         // He-3 demanded per season by the Sovereign
  yearsShort: number;                    // yearly reckonings in a row the quota was missed
  locations: Record<LocId, Location>;
  factions: Record<FacId, Faction>;
  relations: Record<FacId, Record<FacId, number>>;   // -100..100, symmetric
  conflicts: Conflict[];                 // active wars
}

interface Location {
  id: LocId; name: string;
  controller: FacId;
  population: Partial<Record<Color, number>>;
  unrest: number;        // 0..100: visible anger
  oppression: number;    // 0..100: enforcement level
  resentment: number;    // 0..100: hidden; follows oppression a generation behind and raises unrest's floor
  he3Output: number;     // per season (0 for non-mining locations)
  garrison: number;      // military strength stationed here
}

interface Faction {
  id: FacId; name: string; kind: 'throne' | 'house' | 'rebellion';
  temperament: Temperament;
  power: number;         // 0..100: political standing
  wealth: number;        // unbounded, ≥ 0
  military: number;      // total strength (sum of garrisons + reserve)
  leader: NpcId;
  alive: boolean;
}

interface Npc {
  id: NpcId; name: string; color: Color; age: number; alive: boolean;
  faction: FacId | null; location: LocId;
  traits: Trait[];                       // 'brave' | 'greedy' | 'loyal' | 'cruel' | 'zealous' | …
  loyalty: number; ambition: number;     // 0..100
  opinionOfPlayer: number;               // -100..100
  knowsSecret: boolean;                  // knows the player is Red-born (Act 2+)
  tags: string[];                        // 'family', 'mentor', 'rival', 'sons-cell' …
}

interface Player {
  name: string;
  trueColor: 'red';
  presentedColor: Color;             // 'red' until the Carving
  stats: { might: number; cunning: number; bearing: number; lore: number }; // 1..10
  health: number; morale: number; exposure: number;   // 0..100
  location: LocId;
  reputation: Record<FacId, number>;     // -100..100
}

interface WorldEvent {
  id: string;                            // 'we_0142'
  turn: number;
  type: WorldEventType;                  // 'quota_shortfall' | 'crackdown' | 'revolt' | 'war_declared' | 'battle'
                                         // | 'control_change' | 'alliance' | 'scheme' | 'npc_death' | 'succession' | 'house_fall' …
  scope: 'world' | 'player';
  text: string;                          // "House Bellona seized Phobos"
  refs: EntityId[];                      // every entity involved → highlights in the graph
  causes: string[];                      // ids of earlier WorldEvents that led to this one
  deltas: { entity: EntityId; field: string; from: number; to: number }[];
  tags: string[];
}
```

**Why `resentment` exists:** it creates the central dynamic of the caste system for free. Crackdowns lower unrest now but feed resentment, which raises the floor of future unrest. The regime can win every season and still lose the decade.

---

## 5. Determinism & RNG

- **PRNG:** mulberry32 (32-bit state, fast, good enough for games), stored in `GameState.rng`.
- **Derived streams:** each subsystem draws from its own stream, `rngFor(state, 'economy' | 'factionAI' | 'war' | 'npcs' | 'events')`, seeded by `hash(seed, turn, streamName)`. Adding a random call to the war code then doesn't shift every event roll after it, so golden tests stay stable while systems evolve.
- **Banned in `src/sim`:** `Math.random`, `Date`, and iterating objects in insertion order where order affects results (always sort keys). ESLint rules enforce the first two.
- **Golden test:** `seed=42`, 200 turns, scripted "always pick choice 0" → snapshot of the chronicle text. If it changes, the change was either intended (update the snapshot in the same PR) or it's a bug.

---

## 6. Turn pipeline

**World-only mode (built first):** `advanceWorld(state) = worldTick(state); turn++`. There's no player, no events and no choices. The viewer just calls it repeatedly.

**Full game mode (later):**

```
advance(state, { choiceIndex })
 ├─ 1. resolveChoice          apply pending event's chosen effects (incl. dice rolls)
 ├─ 2. if pending chain → set next event, return   (multi-step scenes)
 ├─ 3. checkEndStates         health 0 → dead, exposure 100 → exposed, morale 0 → broken
 ├─ 4. worldTick              (only once per season, after the player's last event)
 │    ├─ economy.ts           produce → ship → pay → quota check
 │    ├─ society.ts           unrest/oppression/resentment drift, revolt checks
 │    ├─ factionAI.ts         each house picks one action
 │    ├─ war.ts               resolve active conflicts, start new ones
 │    └─ npcs.ts              aging (yearly), deaths, promotions
 ├─ 5. turn++
 └─ 6. selectEvent            choose next PendingEvent (spine beat > world reaction > ambient)
```

**Season structure:** each season shows **1–2 event cards** (a second card appears when a world reaction is eligible), and each card has 2–4 choices. Then the world ticks and the season ends. The UI shows a short "Season report" of the world chronicle entries from that tick.

**As built (Phase 3):** `startGame(state, events)`, `advance(state, { choice }, events)` and `getPending(state, events)` in `src/sim/events/advance.ts`. A chained card doesn't count toward the season's two; an `end` effect ends the game at once, while health/morale 0 or exposure 100 end it after the scene's last card. If no card is eligible the world ticks until one is (`MAX_IDLE_SEASONS`). The player is created from a `PlayerDef` passed to `newGame({ seed, content, player })`; today an original Red of Lykos (`lykosRed`) or Darrow (`darrow`, docs/DARROW_STORY.md). `PlayerDef.npc` binds the player to an existing NPC, whom the world then doesn't run (never cast, never dies of age or in battle); `PlayerDef.kin` tags the player's family in that game only. A `PlayerDef` may set starting `opinions` (the player's own family at Lykos starts fond of them); every other NPC starts at 0.

---

## 7. World systems (v0.1 formulas)

All constants live in `constants.ts`, so balancing is a one-file job. The numbers below are starting values to tune.

### 7.1 Economy
```
produced   = Σ mining locations: workers × PRODUCTIVITY × (1 − unrest / 200)
shipped    = produced × (1 − disruption)       // disruption from war/sabotage at Phobos
shortfall  = max(0, quota − shipped)
faction.wealth += shipped × share(faction)      // share by controlled locations + Sovereign tithe
faction.wealth += power × BASE_INCOME_PER_POWER  // houses and throne: estates and trade (×1.5 mercantile), so landless houses don't starve
faction.wealth −= military × UPKEEP             // can't pay: wealth 0 and DESERTION_RATE of the reserve deserts
if shortfall > quota × QUOTA_TOLERANCE:  Sovereign raises oppression at Lykos by shortfall × K_CRACKDOWN  (a `crackdown` caused by the `quota_shortfall`)
every 4 turns:
  if the quota was met that season:       quota *= (1 + QUOTA_GROWTH)   // the screw turns with success
  if missed QUOTA_PATIENCE years running: quota *= (1 − QUOTA_RELIEF)   // `quota_lowered`: she gives way late, and by a lot
```

**Trade routes (Phase 6, ticket 8.2, as built in `src/sim/world/routes.ts`).** He-3 no longer reaches the hub by magic. Each mining place ships along its shortest lane path to `SHIPPING_HUB` (`world.lanes`, `src/sim/world/lanes.ts`; content in `src/content/lanes.ts`; canon Lykos → Yorkton → Agea → Phobos; Bellona's Cydonia → Olympia → Agea → Phobos, so whoever holds Agea can blockade it). A place *between* the mine and the hub is *blocked* for the mine's holder while a conflict (war or revolt) targets it, while the Sons hold it, while its holder is at war with the mine's holder, or while its holder keeps a blockade there against the mine's holder. The mine itself and the hub are never blocked (a fight at the mine already costs output through unrest; the hub has its own `disruption`).
```
open    (nothing blocked)                    share = 1
detour  (shortest path avoiding blocked)     share = 1 − ROUTE_DETOUR_LOSS (0.2)
cut     (no way round)                       share = ROUTE_SMUGGLE_SHARE (0.4)    // smuggled out
shipped(mine) = output(mine) × share × (1 − disruption[hub])                       // the hub's disruption on top
value(mine)   = shipped(mine) × WEALTH_PER_HE3
Sovereign    += value × SOVEREIGN_TITHE
each place passed through (not mine, not hub; none when cut): its holder += value × ROUTE_TOLL_SHARE (0.05)
mine holder  += value − tithe − tolls
```
State: `world.routes[mine] = { path, status, since, blocked, cutEvent? }`, set on the first economy tick (so the generated world is unchanged); `world.blockades = [{ by, against, at, until, event }]`. Both are optional, so old saves load. A mine with no lane path to the hub at all (a world without lanes, as in the test fixture and old saves) ships exactly as before and gets no route. The ledger gains `lostOnRoute` (He-3 lost to detours and cuts, before the hub) and `tolls` when any mine has a route.

Events: a route going from open or detour to cut writes `route_cut`, caused by what closed each blocked place (the conflict's `war_declared`/`revolt` origin and the latest `battle` there, the `revolt`/`control_change` that gave the Sons the place, the origin of the war between holder and shipper, or the blockade's own event); refs are the mine, its holder, the blocked places, their holders and the attackers. A cut route that opens again (open or detour) writes `route_restored`, caused by the `route_cut` it ends (plus a `peace` or `control_change` at the reopened places this or last season). open ↔ detour writes nothing.

**`blockade`** (faction action, houses only, against houses only): a house that holds a place on a rival house's route, where closing it would cut the route outright (no detour), with relation ≤ `BLOCKADE_RELATION_MAX` (−30), not already blockading that rival there. Utility `blockadeBase (0.2) + blockadeHostility (0.4) × (BLOCKADE_RELATION_MAX − relation) / (100 + BLOCKADE_RELATION_MAX)`; cunning ×1.3. It closes the place to that rival's He-3 at once: the decision's event is the `route_cut` itself (tagged `blockade`, caused by the pair's recent quarrels, with the relation deltas), for `BLOCKADE_SEASONS` (4) seasons of shipping (`until = turn + 1 + BLOCKADE_SEASONS`), at relation `BLOCKADE_RELATION_COST` (−10) with the rival and `BLOCKADE_SOVEREIGN_COST` (−8) with the Sovereign. It lapses early if the house loses the place or either house falls. In the canon start Augustus holds the whole road, so routes and blockades only come into play once another house or the Sons take Yorkton or Agea, or a war is fought there.

### 7.2 Society
```
unrest     += K_QUOTA × quotaPressure + K_ATROCITY × atrocities − K_SUPPRESS × oppression
unrest      = max(unrest, resentment × 0.5)     // the floor
resentment += K_RESENT × (oppression − resentment) − K_HEAL × concessions
oppression  drifts toward the controller's policy (pious/martial houses run higher)
revolt if unrest > 80 and sonsStrength(loc) > garrison × 0.8
```
Resentment moves toward the oppression people live under: harsh rulers breed it, mild ones let it fade, and either way it takes a generation. Pressure therefore comes in cycles. A raised quota is missed, crackdowns and unrest feed each other until the town revolts or the Sovereign gives way, and then things ease until the quota climbs again. Riots fire on the season unrest crosses 65, not every season above it.
A revolt starts a `Conflict` (Sons of Ares vs the controller), fires a world chronicle entry, and makes revolt-reaction events eligible.

### 7.3 Faction AI (utility scoring)
Each house picks one action per season: `argmax(utility × temperamentWeight × noise(0.85–1.15))`. The action a faction chose last season scores `REPEAT_PENALTY` (40%) lower this season, so habits break and second choices get their turn; without it every faction repeats one move forever. Each decision is recorded on `world.decisions` with its inputs and top-3 alternatives.

| Action | Utility rises when… | Effect |
|---|---|---|
| `invest` | wealth high, military low | wealth → military |
| `ally` | shared enemy, relation > 0 | relation +, chronicle "pact" |
| `scheme` | rival's power > own, cunning | rival power −; on failure (roll), relation −− and scandal |
| `attack` | relation < −50, military ratio > 1.2, reserve ≥ `MARCH_RESERVE_MIN` (garrisons don't march) | starts a Conflict over the target's weakest location; the Sons' seized land can be attacked too |
| `petition` | power low, Sovereign relation high | power +, Sovereign relation + |
| `crackdown` | controls a location with high unrest | oppression + (which resentment follows), unrest − now |
| `blockade` | holds the only way on a hated rival house's He-3 route (§7.1) | the route is cut for `BLOCKADE_SEASONS`; relation − with the rival and the Sovereign |

The Sovereign uses the same machinery with different actions (`raiseQuota`, `arbitrate`, `punishHouse`). The Sons of Ares have `recruit`, `sabotage` and `riot`, and their strength grows with total resentment. They recruit at the most resentful place and riot at the angriest, where each cell they already have there counts as `SONS_NETWORK_PULL` (3) more (Phase 6, the grown map): they build on their network, so a second Red mine as bitter as Lykos doesn't draw them away from it.

### 7.4 War
```
battleStrength = committed × (1 + temperamentBonus) × rng(0.8, 1.2)
loser loses  military × LOSS_RATE, winner loses less
3 straight losses or military < threshold → location changes controller
battles at a location: unrest +, population −, npc death rolls for NPCs there
a faction with no locations and military < FALL_MILITARY → alive = false (chronicle: "House X falls")
```
- **Revolts.** The Sons fight with the cells at the location. A rising is local and sudden: the house relieves the garrison with `COMMIT_FRACTION` of its reserve only if that reserve isn't already fighting another war. So a war elsewhere is what lets a revolt succeed, and the deciding battle cites that war as a cause.
- **Exhaustion.** A war or revolt with no capture after `WAR_WEARINESS` seasons ends in `peace`. A rising that burns out leaves the town spent: unrest −`REVOLT_EXHAUSTION`, surviving cells scatter, resentment stays, so it can rise again later.
- **Reinforcement.** Each season a house tops up garrisons below `GARRISON_FLOOR` from its reserve (`REINFORCE_PER_SEASON` each), except where fighting is going on.
- **Children** (under `SUCCESSION_MIN_AGE`) never die in battle.
- **A freed town arms itself.** A successful revolt adds `REVOLT_MILITIA` to the surviving cells, so the Sons can hold what they take for some years.
- **Birthright.** Each location remembers who held it at the start (`homeOf`). A house attacks for its own lost land over lesser grudges (`CLAIM_RELATION_MAX`) and at worse odds (`CLAIM_MILITARY_RATIO`). Land the Sons hold can be attacked whatever the relation.
- **Land grants.** The Sovereign can give land that isn't her birthright to the landless house she favours most (`grantLand`; a `control_change` tagged `grant`), returning its birthright first. Without claims and grants, a house that lost its only seat could never recover, and the map froze.
- **Falls.** A house falls when it is landless and broken, or when its leader dies with no Gold to follow (§7.5). Either way its land escheats to the throne (`control_change` caused by the `house_fall`) and its conflicts end.

- **Campaigns (Phase 6, ticket 8.1).** A war is no longer one fight for one place. When a war (never a revolt) takes its target and the attacker still has the strength for it (reserve ≥ `CAMPAIGN_RESERVE_MIN` = 20 after the capture, and military ≥ `CAMPAIGN_MILITARY_RATIO` = 1.2 × the defender's), the same conflict marches on to the defender's weakest place one lane from the captured one (ties by id; never a place another conflict is fighting over): a `campaign_advance` caused by the `control_change` (refs: both factions, both places), with the loss streak reset. The conflict remembers it in `Conflict.campaign` (optional, so older saves load): the places taken in order, the turn of the last advance, and that event. Battles at the new target and the peace that ends the campaign cite the `campaign_advance`, and war weariness counts from the last advance, not the declaration (`WAR_WEARINESS` is "seasons without a capture"). A war marches on at most `CAMPAIGN_MAX_STEPS` = 2 times, so it takes at most three places. When the attacker is spent, the defender has no free land next door, or the cap is reached, the war ends with the capture, as a capture always did (no `peace` event). A capture by a campaign still escheats, frees and reinforces as before.
- **Supply (8.1).** An army fighting far from its own land is short of supply: the attacker's battle strength is × (1 − `SUPPLY_PENALTY_PER_LANE` × extra lanes), floored at `SUPPLY_FLOOR`, where extra lanes = lanes from its nearest held place to the target − 1 (`supplyLanes`/`supplyFactor` in `src/sim/world/supply.ts`; 0.1 and 0.6, so Lykos attacked from Olympia, three lanes, is −20%). A target no lane path reaches fights at the floor. A landless attacker, a revolt, and a world with no lanes (saves from before Phase 6) have no penalty. A battle fought at a penalty is tagged `overstretched`. Faction AI's choice of *where* to attack prefers the place with the fewest extra lanes (unreachable last), then the weakest garrison, then the lowest id; within one lane that is the old weakest-garrison rule. Whether to attack is unchanged.

#### The rising (Act 4, ticket A4.1)
While `world.rising` is set (only a card or canon mode, §7.7, sets it, so a free world with no player never has it and nothing below runs), the Sons of Ares are an army. The code is `src/sim/world/rising.ts`; the tunables are `RISING_*`.

- **Start.** `startRising` writes a `revolt` tagged `rising` (the `origin` every later march can be traced to), adds `RISING_RESERVE` to the Sons' reserve, and gives them Lykos with `RISING_GARRISON` through `takePlace` (a `control_change` caused by it). If they already hold Lykos, a siege of it goes on with its loss streak reset. `takePlace` ends every conflict over the place: the taker's own silently, as a capture does, anyone else's with a `peace`.
- **The theatre** is `RISING_THEATRE`: eight places on Mars, and Phobos. The Sons march only there, one lane from a theatre place they hold (`marchTargets`), and their campaigns stop at its edge.
- **Fighters.** Each theatre place they hold that isn't under attack sends `RISING_LEVY_BASE` + `RISING_LEVY_PER_THOUSAND` × its lowColors (in thousands) to their reserve each season, at most `RISING_LEVY_MAX` and never more than its lowColors in thousands. They pay upkeep like anyone, so with little wealth `DESERTION_RATE` of the reserve leaves each season and caps the army. They top garrisons up to `RISING_GARRISON_FLOOR`, the thinnest first.
- **Marching.** The Sons' faction AI gets the `attack` action: the uncontested march target with the best odds (`COMMIT_FRACTION` × reserve ÷ (garrison + the holder's relief)), if those are at least `RISING_MARCH_ODDS` and fewer than `RISING_MARCHES_MAX` of their marches are under way. A card's order (`openMarch`) needs only a legal, uncontested target.
- **Nobody sits behind enemy lines** (`fallBack`, `src/sim/events/travel.ts`). After each season's war, a player whose town has gone over to the other side moves to the nearest place their own side holds, with a story line that cites the change of hands; with nowhere to go they stay, in hiding.
- **The player's command decides how well their side fights** (`commandSway`). In every battle of the rising's war, the Sons (rising side) or whichever house faces them (Gold side) fight at × (1 + `COMMAND_SWAY` × (command − `COMMAND_PIVOT`) / 100): 0.5 at no command, 1 at 40, 1.75 at 100. Without it, good and bad play ended the war almost alike.
- **Their wars don't weary**, on either side. A war with the Sons ends when the place falls, or when the attacker loses a battle to which it brought less than `RISING_BREAK_OFF_ODDS` of the defender's force: a `peace` tagged `broken_off`, caused by the battle.
- **Houses strike back.** They attack the Sons by the usual rules, except that being marched on by them doesn't stop a house from marching on them too. Such a war cites how the Sons came to hold the place.
- **Held places calm down.** No quota pressure, no crackdown for a shortfall and no riots; unrest falls by `RISING_CALM` a season to resentment's floor, and oppression drifts to `RISING_OPPRESSION`. The Sons recruit and stir riots only in places they don't hold.
- **The outcome** (`risingOutcome`): `freed` when they hold Agea, Phobos and `RISING_FREED_OTHERS` more of the theatre, `crushed` when they hold none of it, else `truce`. The rising stays set after a defeat, and a revolt can still win a place back.


**The peace (Act 5, ticket E.1).** `makePeace` ends every war on the theatre's places, removes `world.rising` and sets
`world.peace` to its event. After that no house attacks the Sons, and the rising can't start again, in canon mode either.
Revolts still can: they are the mines' own. `advance` runs `EPILOGUE_STEP` world ticks after each Act 5 card, so replays and
the viewer see every season.

### 7.5 NPCs
- Age +1 every 4 turns. Death chance per year rises after 65 (Golds live long). War and revolt deaths are separate.
- Dead leaders are replaced by an adult (16+) of the faction; houses and the throne take only a Gold heir, while the Sons can be led by anyone. A house or the throne goes first to the dead head's blood (the same family name): their children's generation (at least `PARENT_AGE_MIN` younger), eldest first, then siblings and cousins, eldest first. With only children of the blood, a regent holds the seat (below). With none of the blood at all, or for the Sons, the most ambitious member takes the seat, and the succession is tagged `outsider`. With 30% chance the new leader's traits shift the faction's temperament, and a war that new leader declares cites the succession as a cause. A house with no heir of any age, or no one to hold the seat for a child, falls. The viewer's house panel shows who would inherit now (`pickSuccessor`).
- **Disputed successions** (Phase 6). After a house's or the throne's succession, its most ambitious other adult may dispute the seat if their ambition is at least `DISPUTE_MIN_AMBITION` and above the heir's: chance `DISPUTE_BASE_CHANCE` + (claimant − heir ambition) / 100, at most `DISPUTE_MAX_CHANCE`. The feud costs `DISPUTE_POWER_LOSS` power and `DISPUTE_RESERVE_LOSS` of the reserve at once (`succession_disputed`, caused by the `succession`), and the house takes no action while `faction.dispute` is set. After `DISPUTE_SEASONS` the claimant wins with chance claimant / (claimant + heir ambition + `DISPUTE_HEIR_EDGE`); the loser is driven out of the house (faction `null`), written as `dispute_ended` tagged `usurped` or `held`, caused by the dispute. If the claimant dies first the heir holds (`held`, also caused by the death); if the heir dies first the claimant takes the seat (a `succession` tagged `claimant`, caused by the death and the dispute).
- **Regencies** (Phase 6). When the dead head's blood is only children, or the house's only Golds are, a regent becomes the head and `faction.regency` names the eldest child as heir: the house's most ambitious adult Gold, else a guardian (its most loyal Gold, who moves to the house) sent by the throne or by the house on the best terms, as long as the sender keeps an heir of its own. It costs `REGENCY_POWER_LOSS` power and writes `regency`, caused by the death (tagged `guardian` if sent), not a `succession`, and the `newHead` cards read it as a seat inherited. When the heir turns 16 the regent yields (`succession` tagged `of-age`, caused by the `regency`), or refuses with chance `REGENT_REFUSE_BASE` + (ambition − loyalty) / 100, up to `REGENT_REFUSE_MAX`. A refusal is a disputed succession with the heir as the `rightful` claimant, who has the edge in the roll: `dispute_ended` is tagged `reclaimed` (followed by the heir's `succession`) or `kept`. A regent who dies is replaced; if the heir dies the next child follows, and with none left the regent keeps the seat (`regency_ended`).
- **Births.** Once a year, a *line* (a faction's people of one Color, or a town's lowColors) that has fewer people under `ELDER_AGE` than it started with may have a child: chance = `BIRTH_CHANCE_PER_MISSING` × how many it is short. The child needs a living parent aged `PARENT_AGE_MIN`–`PARENT_AGE_MAX` and takes their family name, Color, home and sometimes a trait. A Gold child of a house or the throne is a `birth` event. Elders don't count, so heirs arrive before the old generation dies. A house can still die out, through war or bad luck. The Institute's unaffiliated students have no line.
- Content gives thin houses a few generated Gold kin (`FillerSpec.family`).
- `opinionOfPlayer` changes only through effects. NPCs remember (tags such as `betrayed-by-player`) to enable callbacks later.

### 7.6 Causality, so you can see *why*
This is the core of the viewer, so it's designed into the engine from day one, not bolted on.

- Every system emits `WorldEvent`s for notable changes (threshold crossings, decisions, battles, deaths). Routine drift is recorded only as `deltas` on the next notable event.
- Each tick keeps a **cause index**: `latest[entityId][type] → eventId` for recent turns (window of about 8 seasons). When a system emits an event, it looks up the events that drove its inputs and records them as `causes`. Examples:
  - `crackdown` at Lykos ← `quota_shortfall` (same turn)
  - `quota_shortfall` ← `battle` at Phobos (disruption) ← `war_declared` Bellona vs Augustus ← `scheme` exposed
  - `revolt` at Lykos ← `crackdown` ×3 (resentment) + `quota_shortfall`
  - `succession` ← `npc_death` (leader) → temperament shift → `war_declared` two seasons later
  - `succession_disputed` ← `succession` → `dispute_ended` (`usurped` / `held`)
  - `regency` ← `npc_death` (leader) → `succession` (`of-age`) or `succession_disputed`
- Faction AI records its **reasoning**: the winning action, the top 3 utilities, and the inputs that drove them. The Inspector shows "House Bellona chose *attack* (0.82) over *invest* (0.61) because relation with Augustus is −72 and military ratio is 1.4".
- Unit-tested contract: every non-root event type must have ≥ 1 cause when its triggering conditions came from another event.

### 7.7 Canon mode
`newGame({ canon: true })` copies the books' fifteen *beats* from `src/content/canon.ts` into `state.canon`, and the world is nudged toward them (design: [CANON_MODE.md](CANON_MODE.md)). With `state.canon` unset nothing here runs, and its rolls have their own `canon` stream. The tunables are `CANON_*`; each beat's window and chance are in the content.

- **The pull** (`canonTick`, `src/sim/world/canonTick.ts`, first in the tick). A beat has a window, a chance, the beats it comes after, and `needs` (somebody alive or dead, a faction standing, led or at war, land held). Each season it is due and possible it rolls, so that by the end of the window it has come with its chance. What it `does` goes through the ordinary machinery:
  - `kill` writes an `npc_death`; a head's seat passes in the same tick by §7.5, disputes and regencies included.
  - `war` opens an ordinary conflict (`openWar`, `src/sim/world/declare.ts`, shared with faction AI), at the place faction AI would pick.
  - `seat` puts somebody at the head of a faction (`seat` in `npcs.ts`): a `succession`. Any regency or dispute there ends, and a seat they held elsewhere passes on as if they had died.
  - `rising` starts Act 4's rising (§7.4) with no player in it.
  - Smaller shifts (relations, a reserve, unrest, cells) are deltas on the beat's first event.
- **The shield** (`canonShield`) cuts a character's chance of dying in battle or of age until the books are done with them. **The steer** (`canonSteer`) raises a house's score for a choice the next beat needs.
- **Reading it back** (`canonProgress`). Every push is an ordinary event tagged `canon` and `canon:<id>`, so what became of a beat is read from the chronicle, never stored: *happened*, *otherwise* (events like its `alike` list came by themselves, at most `CANON_LATE` seasons after the window), *missed*, *waiting*, or *yours* (a game's own story covers it). It works on a free world too.
- **In a game** only beats marked `inGame` run, and nothing is ever done to the character being played. `inGame` can also be `{ playing, … }`: the beat runs in one player's game only, with its own chance, needs, deeds and line, and `secret` keeps from that player's screens what they haven't found out (the heir's game, where Darrow is Carved and joins their class behind a mask: `src/sim/events/mask.ts`). A beat with `afterClass` needs the player's classmates, so its window is counted from the start of Act 3 (`windowOf`), and its people are shielded until it is over. If the story ends before Act 3, the books' own dates apply again.
- **The rising with no player** is never declared over. In about a third of worlds it is crushed within two years; after ten, most of the others have freed Mars (§7.4).

---

## 8. Event DSL *(game, later)*

Events are typed objects. The TS types *are* the content schema, so the compiler catches typos.

```ts
interface EventDef {
  id: string;                              // 'a1.mine.cave_in'
  act: 1 | 2 | 3 | 'any';
  kind: 'spine' | 'world' | 'ambient';
  unique?: boolean;                        // fires at most once
  cooldown?: number;                       // turns before it can fire again
  weight?: number;                         // default 10
  weightMods?: { when: Condition; mul: number }[];
  cast?: Record<string, CastRole>;         // NPCs bound at selection time
  conditions?: Condition[];                // all must pass
  title: string;
  text: string;                            // "{friend.name} drags you from the rubble…"
  choices: ChoiceDef[];                    // 2..4
}

interface CastRole {
  color?: Color[]; tags?: string[]; faction?: FacId;
  sameLocationAsPlayer?: boolean; opinion?: [min: number, max: number];
  optional?: boolean;                      // if no NPC matches, the event is still eligible
}

interface ChoiceDef {
  label: string;
  requires?: Condition[];                  // shown but disabled if unmet (with a reason)
  effects: Effect[];
  resultText?: string;                     // shown after choosing
}

type Condition =
  | { k: 'stat'; stat: StatKey; op: Op; v: number }
  | { k: 'player'; field: 'health' | 'morale' | 'exposure'; op: Op; v: number }
  | { k: 'flag'; flag: string; op?: Op; v?: FlagValue }   // no op means "is set"
  | { k: 'loc'; loc: LocId | 'here'; field: 'unrest' | 'oppression' | 'garrison'; op: Op; v: number }
  | { k: 'faction'; fac: FacId; field: 'power' | 'wealth' | 'military' | 'alive'; op: Op; v: number | boolean }
  | { k: 'rep'; fac: FacId; op: Op; v: number }
  | { k: 'world'; field: 'atWar' | 'revoltActive' | 'quotaShortfall' | 'lieRevealed'; v: boolean }
  | { k: 'turn'; op: Op; v: number }
  | { k: 'cast'; role: string; field: 'opinion' | 'alive' | 'knowsSecret'; op: Op; v: number | boolean }
  | { k: 'all' | 'any'; of: Condition[] }
  | { k: 'not'; c: Condition };

type Effect =
  | { k: 'stat'; stat: StatKey; d: number }
  | { k: 'player'; field: 'health' | 'morale' | 'exposure'; d: number }
  | { k: 'flag'; flag: string; v: FlagValue }
  | { k: 'loc'; loc: LocId | 'here'; field: 'unrest' | 'oppression' | 'resentment'; d: number }
  | { k: 'rep'; fac: FacId; d: number }
  | { k: 'opinion'; role: string; d: number }
  | { k: 'npcTag'; role: string; tag: string }
  | { k: 'kill'; role: string; cause: string }
  | { k: 'reveal'; role: string }                          // NPC learns the secret
  | { k: 'move'; to: LocId }
  | { k: 'roll'; stat: StatKey; dc: number; pass: Effect[]; fail: Effect[]; passText?: string; failText?: string }
  | { k: 'chain'; event: string }                         // next card in the same scene
  | { k: 'chronicle'; text: string; scope?: 'world' | 'player' }
  | { k: 'setAct'; act: 2 | 3 }
  | { k: 'carve'; presentAs: Color }
  | { k: 'end'; status: 'won' | 'dead' | 'exposed' | 'broken' | 'quiet'; text: string };
```

**Rolls:** `d10 + stat ≥ dc` (stat 1–10, DC typically 8–16). Before choosing, the UI shows the odds as a word ("likely", "risky", "desperate"), not a number.

**Selection priority each card:**
1. A `chain` from the previous choice.
2. A **spine** event whose conditions pass. Spine beats are the act's backbone and are gated by turn/flags, e.g. `a1.spine.03_tragedy` requires `turn ≥ 6` and flag `a1.beat2`.
3. A **world** event, if the last tick produced something (revolt, war, quota crackdown), at 60% chance.
4. A weighted random **ambient** event.

**Content lint (`npm run lint:content`)** fails on: duplicate ids, `chain` to unknown ids, flags read but never set (and vice versa, as a warning), template vars not declared in `cast`, choices outside 2..4, and spine chains that can't be completed.

---

## 9. Acts & the Passing mechanic *(game, later)*

| | Act 1 – Lykos | Act 2 – The Institute |
|---|---|---|
| Location | `loc_lykos` (mostly) | `loc_institute` |
| Spine beats | ~6: Quota day → Family → Whispers of the Sons → **Tragedy** → Recruitment → Carving | ~7: Arrival → First trial → Faction forming → Betrayal → Siege → Unmasking threat → Placement |
| Ambient pool | ~20 (mine, family, clan politics, Gray patrols) | ~25 (rivals, training, highborn customs, sponsors) |
| Key meters | health, morale, Lykos unrest | **exposure**, reputation with houses, rival opinions |
| Ends | `carve` effect → `setAct 2` | placement with a house → MVP ending screen |

**Exposure rules (Act 2+):**
- Choices tagged as "Red instinct" (showing mercy to servants, knowing mining slang) give `exposure +5..15`.
- Each NPC with `knowsSecret` adds +1 exposure per season unless their opinion is ≥ 50.
- At 50+, "Suspicion" world events unlock. At 100, a confrontation event fires as a last chance; failing it means `end: exposed`.
- Bearing rolls are the main defense; Cunning rolls let you shift suspicion onto others.

**Tuned (tickets 5.3–5.4):** each loose keeper adds 3 a season, not 1; at 50+ the whispers add `WHISPERS_PER_SEASON` (4, later 3) a season; and every season of passing costs `PASSING_STRAIN_PER_SEASON` (3), so exposure climbs in every run and the cards must win it back. **Balance pass (ticket 5.6):** in Act 2 the Institute's medicine gives back `INSTITUTE_HEAL_PER_SEASON` (2) health a season, since nothing else heals the player and the act's big hits were landing on worn-out bodies; and a great house offers placement at reputation 15 (`PLACEMENT_REP`), not 20. A 300-seed soak with random choices: Act 2 averages 15.7 cards, deaths in it fall from 15% to 4%, exposure ends 20%, and 29% of wins are with a great house (from 8%). Always taking the first choice: deaths in Act 2 from 43% to 21%. **Act 3 balance (ticket 6.6):** the whispers belong to the Institute, so they stop in Act 3; the Oath takes `OATH_FRESH_START` (25, later 35) off exposure; Act 3's command gains are doubled (`COMMAND_GAIN` in `act3/spine.ts` and `act3/ambient.ts`); and the Act 3 confrontation rolls at `CONFRONT_DC` (10). A 300-seed soak of runs reaching Act 3: exposure ends 27% (random choices) and 20% (always the first), and the Strike is won about as often as it's lost with random choices (33 to 38) and twice as often with first choices (51 to 22). Act 3 averages 9–10 seasons and 11 cards. **Polish pass:** the whispers fell from 4 to 3 a season. A 600-seed soak per player, random choices: exposure ends 24% of the original Red's Act 2 and 20% of Darrow's, and 22% and 26% of their Act 3. **Regent cards:** six cards (`act2/regents.ts`, `act3/regents.ts`) follow the child a seat is held for, nearly always the throne's; over 300 seeds per player they are seen in 33% (original Red) and 20% (Darrow) of games reaching Act 2, with no clear change to endings or act lengths.

**NPC memory (Phase 6, tickets 7.1–7.3).** An NPC can remember what the player did to them: `Npc.memories` (optional, so older saves load) holds up to `MEMORY_MAX_PER_NPC` (6) entries of `{ kind, turn, event, note }`, oldest dropped first. The kinds are `saved`, `betrayed`, `spared`, `wronged`, `owed` and `witnessed`; the note is the player's own words ("you pulled her from the cave-in"). Cards write them with `{ k: 'remember', role, kind, note }` (the same card and kind again replaces the old one) and read them with the condition `{ k: 'remembers', role, kinds }` and the cast filter `remembers: [...]`, so a choice in Act 1 can come back in Acts 2 and 3 (`src/sim/events/memory.ts`). Memories touch only cards, not the world tick. The content lint checks the note's form and warns when a card waits on a kind no card ever makes.

**Act 3 rebalanced:** a loose keeper adds `EXPOSURE_PER_LOOSE_KEEPER_ACT3` (1) a season at court, and the Oath takes `OATH_FRESH_START` (35) off exposure.

**As built (ticket 5.1):** `src/sim/events/exposure.ts`. The game turn ticks the world with `gameTick` (the world tick, then the loose keepers' drift: `EXPOSURE_PER_LOOSE_KEEPER` each below `KEEPER_SAFE_OPINION`, only while passing in Act 2+); the world-only tick never drifts. Crossing `SUSPICION_EXPOSURE` upward (drift or a card) writes a `suspicion` chronicle event; at `CONFRONT_EXPOSURE` the scene's end shows the first eligible `trigger: 'confrontation'` card once (flag `exposure.confronted`, cleared when exposure drops below 100) before ending as `exposed`; dead still comes first. Triggered cards are never drawn normally. Content lint: a `redInstinct`-tagged choice must raise exposure; a confrontation card needs a choice that lowers exposure or ends the game.

**A Gold's secret (tickets G.1 and G.2, docs/GOLD_STORY.md).** The heir (`trueColor: 'gold'`) hides a deed, not a body. The flag `treason` (`TREASON_FLAG`), set by a card or by taking a choice tagged `treason`, makes them passing in any act; before it there is no secret for anyone to learn (`hasSecret`). When it is out (status `exposed`, or the effect `unmask`), `familyAnswers` (`src/sim/events/family.ts`) makes their house pay, once a game (flag `family.answered`): a `story` event for the summons, caused by the card's own last line and the latest `suspicion`, then one event per living relative caused by the summons. Each fate is one roll of the stream `events` with the subkey `family:<npc id>`, weighted by `FAMILY_FATES`: the parent is stripped of the quota books (45), killed (30) or renounces the player (25); other Gold kin are sent to Phobos as hostages (50), renounce (30), are killed (10) or barred from office (10); a servant is hanged (60), sent down to Lykos (30) or turned out (10). Nobody who thinks `FAMILY_STANDS_BY_OPINION` (50) or better of the player renounces them, nobody is sent where the Sons rule, and nobody pays in a town the Sons hold. The house that holds the town is named and in `refs`. Shared cards are sorted for the heir in each act's `gold.ts` (CONTENT_GUIDE § Cards for a Gold); a Red's games are unchanged by any of it.

**Act 3 orders (ticket 6.1):** `src/sim/events/command.ts`. Cards name a faction as a `FacRef`: an id, `'patron'` (the flag `a3.patron`, `PATRON_FLAG`) or `'patronEnemy'` (the patron's opponent in its oldest war); missing or fallen resolves to nobody, and the effect does nothing. The effects `force` (a faction's reserve, power or wealth), `garrison` and `war` (start: a `war_declared` event and an ordinary conflict the world tick fights; end: a `peace` event per war, as the war system makes peace) write chronicle events caused by the card, so world causality runs through the player's orders. The condition `atWar` asks whether a faction is in any war. The player's `command` meter (0..100) is optional on `Player` and reads as 0 while unset. In Act 3 the passing strain is `PASSING_STRAIN_ACT3` (2), and Gold medicine keeps healing. None of this runs in the world-only tick, so the golden snapshot is unchanged.

---

## 10. The Living World Viewer (built first)

One screen, four regions:

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Timeline: [seed 42] ⏮ ◀ ▶ ⏭  ▶Play  speed 1×/4×/16×   ─────●──────  Season 37 (Yr 9) │
├──────────────┬───────────────────────────────────────────┬───────────────────┤
│ Lenses       │   THE WORLDS (3D holo-table)              │ Inspector         │
│ ☑ Standards  │   camera stops: System › World › Place    │ (the selection)   │
│ ☑ Places     │   house standards over their worlds       │ stats + sparkline │
│ ☑ Wars       │   places on their world, heat = unrest    │ ties              │
│ ☑ He-3 lanes │   He-3 torchships Lykos → Phobos → Luna   │ recent events     │
│ The Society  │   wars as arcs; Lykos opens in cutaway    │ AI reasoning      │
│ (pyramid)    │   breadcrumb Sol › Mars › Lykos           │                   │
├──────────────┴───────────────────────────────────────────┴───────────────────┤
│ Chronicle feed (filter by tag/entity)   │  Causality trace for selected event │
│ S37 Revolt in Lykos     ◀ click        │  Revolt ← Crackdown ×3 ← Shortfall   │
│ S36 House Bellona falls                  │        ← Battle at Phobos ← War …  │
└─────────────────────────────────────────┴────────────────────────────────────┘
   Tabs: [The Worlds] [Ledgers] [The Society] [Hand of Fate]
   Design: .planning/design/screens/viewer.md and .planning/design/system/tokens.md
```

### 10.1 Graph model
`buildGraph(state, filters) → { nodes, edges }`, a pure function that's unit-tested.

| Node type | Represents | Visual |
|---|---|---|
| `color` | the 14 Colors | the Society pyramid on the rail (not in the Worlds view), sized by population, each in its own Color |
| `faction` | Sovereign, houses, Sons of Ares | a standard above its world: grows with power, border = temperament, lowered when fallen |
| `location` | 9 places | a marker on its body, fill = unrest heat |
| `npc` | ~40 canon characters + filler | pips at their place, lens off by default |

| Edge type | Between | Encoding |
|---|---|---|
| `relation` | faction ↔ faction | green→red by value, width by magnitude |
| `controls` | faction → location | solid |
| `at_war` | faction ↔ faction | thick red, animated |
| `he3_flow` | location → location → faction | width by He-3 volume per season |
| `member_of` / `leads` | npc → faction | thin / bold |
| `lives_in` | npc → location | dotted |
| `serves` | color → color | the caste hierarchy spine |

Positions are fixed geography from `src/viewer/scene/layout.ts` (bodies, a latitude and longitude per place, standard anchors per world). Nothing moves between seasons except what changed. A place with no coordinates goes on a fallback ring.

### 10.2 Interactions
- **Play / step / scrub:** the store keeps `history: GameState[]`. Immer's structural sharing keeps 500 seasons cheap. Scrubbing back just moves `cursor`; playing forward from a past cursor discards the future (the same seed regenerates it identically).
- **Click a world:** fly to it. **Click a place:** select it and dive. **Click a standard:** select the house and draw its relations. Selecting anything outside the view (an inspector tie, a chronicle row, a cause) flies the camera to it. **Click a chronicle entry:** haloes its `refs` and frames them, across worlds if needed, and shows the causality trace (walk `causes` recursively; render as a tree). Esc goes up one stop, H goes home, F toggles cinematic mode (keys act only while focus is in the Worlds view).
- **Ledgers tab:** faction power / wealth / military over time, unrest per location (line or heatmap), He-3 produced vs quota, and a Color pyramid by population.
- **Hand of Fate tab (sandbox "what if"):** set the quota, kill an NPC, force a war, change a house's temperament, raise oppression. Each intervention is recorded as a root `WorldEvent` (type `intervention`) so it shows in the causal chains. Determinism still holds, because interventions are part of the input log.
- **Compare**: one seed's two histories (with and without the books, the player or the interventions) on one tab, `docs/COMPARE_WORLDS.md`.

### 10.3 Viewer store
```ts
interface WorldViewerState {
  seed: number;
  history: GameState[];        // index = turn
  cursor: number;
  playing: boolean; speed: 1 | 4 | 16;
  selection: { kind: 'node'; id: string } | null;
  event: string | null;                    // the picked chronicle event, kept beside the selection
  filters: { nodeTypes: Set<NodeType>; edgeTypes: Set<EdgeType>; tags: string[] };
  interventions: { turn: number; action: Intervention }[];
  view: { tab: 'worlds' | 'ledgers' | 'society' | 'fate'; stop: CameraStop; cinematic: boolean; lenses: Lens[] };
}
```
View state lives next to `selection`, outside the sim. `select(id)` sets the selection and, when the choice came from outside the scene, the stop (`stopFor(id)`), in one action. URL state (`?seed=42&turn=80&stop=loc_lykos&select=fac_augustus`) covers the stop too, plus the picked event (`event=we_01278`) and the tab (`tab=ledgers`). `src/viewer/urlState.ts` reads it once at start and rewrites it with `replaceState` as the view changes (at most twice a second). Interventions aren't in it: a link always means the seed's untouched history.
Playback runs `advanceWorld` on a `requestAnimationFrame`/interval loop. If a tick ever takes over 16 ms, the sim moves into a Web Worker (unlikely at this size).

### 10.4 Worlds view (camera stops)
- `CameraStop = { kind: 'system' } | { kind: 'world'; body: BodyId } | { kind: 'place'; id: LocId } | { kind: 'frame'; ids: string[] }`. Camera stops, not free flight: you always know where you are and Esc always backs out.
- `scene/navigation.ts` (pure, unit-tested): `parentOf(stop)`, `up(stop)`, `stopFor(entityId)`, `stopForEvent(eventEntities)`, which returns a Frame when the refs span more than one world.
- `scene/camera.ts` (pure): `viewFor(stop, layout, viewport)` gives a camera position and target, fitted to the stop's subject inside the viewport, which is the unobstructed centre cell between the panels.
- `scene/labels.ts` (pure): places DOM labels without overlaps (below, above, right, left of the mark, else a focusable ghost).
- The r3f scene is a function of `(graph, layout, stop, selection, lenses)`. Playing changes the graph, never the stop, so the camera never moves on a season change.
- Flights are view-only animation; under `prefers-reduced-motion` (read live) they're cuts.
- WebGL is detected once at start and on context loss; failure renders `WorldsMap2D` from the same layout and props, inside the same shell.

---

## 10b. Game UI architecture *(game, later)*

```
App
├─ TitleScreen        new game (name + optional seed), continue, import save
├─ GameScreen
│  ├─ PlayerPanel     (left)   portrait, Color badge (presented vs true, the latter hidden after Carving), stats, meters
│  ├─ EventCard       (center) title, text, ChoiceButtons (disabled + reason if requires fails, roll odds word)
│  │                           → ResultView after choosing → "Continue"
│  ├─ SideTabs        (right)  World (locations: unrest bars, controller) | Factions (power/wealth/military, relations)
│  │                           | People (known NPCs, opinion) | Chronicle (filterable by tag/scope)
│  └─ SeasonReport    modal between seasons: what happened in the world
└─ EndScreen          cause, final chronicle, seed, "share seed"
```

- **Store:** `gameStore` holds `GameState` plus UI-only state (selected tab, last result). Its actions are `newGame(seed)`, `choose(i)`, `save(slot)`, `load(slot)` and `export()`. Each action calls the sim and replaces the state. **Components never compute game logic**; derived views come from selectors in `src/sim/selectors.ts`, which are pure and testable.
- **Fog of war:** panels show only what the player plausibly knows. Locations they haven't been to show rumors only (rounded values, "high unrest"). Implemented as a `visibleWorld(state)` selector, not a separate state.
- **Design:** run `/spartan:ux prototype` before building the game UI. Reuse the viewer tokens: each of the 14 Colors is rendered in its own color, on an industrial, grim base (Mars rust, Gold court luxury). Tokens go in `ui/theme/tokens.css`. Responsive down to 375px.
- **Accessibility:** choices are real buttons with keyboard shortcuts 1–4, `prefers-reduced-motion` is respected, and meters have text values (color is never the only signal).

---

## 11. Persistence

- **Format:** `{ version, savedAt, state }` as JSON. localStorage keys `rrsim.save.<slot>` (3 slots + an autosave every season).
- **Migrations:** `save.ts` holds `migrations: Record<fromVersion, (old) => new>`. Load runs them in sequence. Every schema change bumps `version` and adds a migration with a test.
- **Export/import:** download and upload a `.rrsim.json` file. This is also how bug reports get reproduced.
- **Size:** the chronicle is capped (oldest world entries compressed into a summary per year) so saves stay well under 1 MB.

---

## 12. Testing strategy

| Layer | What | Tool |
|---|---|---|
| Unit | Each system function: economy math, unrest floor, utility scoring, war resolution, condition/effect evaluators, template rendering | Vitest |
| Property | For random seeds × random choice sequences (200 turns): no NaN, all bounded values in range, populations ≥ 0, dead NPCs never cast, game always reaches a pending event or an end state | fast-check |
| Golden | seed 42 × 200 turns chronicle snapshot; seed 7 Act 1 playthrough with scripted choices | Vitest snapshots |
| Content | `lint-content` as a test, so CI fails on broken content | Vitest |
| Save | round-trip `deserialize(serialize(s))` deep-equals `s`; each migration has a fixture | Vitest |
| Soak | 50 seeds × 300 turns: crashes = 0; report revolts/run, houses eliminated, avg Act 1 length | `scripts/soak.ts` |
| E2E | New game → 5 turns → save → reload → same card | Playwright |

TDD per project rules: the sim test is written first for every system function. UI components get light tests (renders, disabled-choice reason shown).

---

## 13. Tooling & CI

`package.json` scripts:
```
dev            vite
build          tsc -b && vite build
test           vitest run
test:watch     vitest
typecheck      tsc -b --noEmit
lint           eslint .
lint:content   tsx scripts/lint-content.ts
simulate       tsx scripts/simulate.ts --seed 42 --turns 200
soak           tsx scripts/soak.ts --seeds 50 --turns 300
e2e            playwright test
```

`.github/workflows/ci.yml` on every PR: install → typecheck → lint → test (includes content + golden) → build → `soak --seeds 10 --turns 150`. No deploy step: this is a personal project.

Branching: `main` (always green) and `feature/<slug>` per ticket, with PRs even when working solo so CI runs.

---

## 14. Phase 7 — the Claude narrative layer (optional)

**Shelved.** It needs a paid API account. Card variants (CONTENT_GUIDE.md, "Variants") do the job without one; the newer
design is in `docs/NARRATION.md`. The sketch below is kept for the record.

```
Browser ──POST /api/narrate { eventId, renderedText, castDigest, worldDigest, tone }──▶ Serverless fn ──▶ Claude API
        ◀────────────── { text } (or 4xx/5xx → UI keeps templated text) ──────────────
```
- **The LLM only rewrites prose. It never changes state.** Choices and effects stay authored, so the game stays deterministic and testable.
- Input is a compact digest: the event's template text, cast names/traits/opinions, and the 3 most recent chronicle lines. Output is capped at about 120 words.
- Cache by a hash of the input, in memory plus localStorage, so replays and reloads don't re-bill.
- A settings toggle turns it off by default, and the game is fully playable without it. Model choice and cost are decided at Phase 7 (a small, fast model is likely enough).
- The API key lives only in the serverless environment and is never shipped to the client.

---

## 15. Build breakdown

Estimates assume evenings/weekends, solo. Each ticket is roughly one PR.

**Order:** Phase 0 (lore) → Phase 1 (world engine) → Phase 2 (viewer) = **the Living World milestone**. The game phases (3–7) come after, and only if you still want them once you've seen the world run.

### Phase 0 — World bible to data (≈ 1 weekend)
| # | Ticket | Done when |
|---|---|---|
| 0.1 | Canon world bible ([WORLD_BIBLE.md](WORLD_BIBLE.md)): resolve every *(verify)* item, confirm the faction set, locations and relations | No open *(verify)* items that affect sim data |
| 0.2 | Encode it as `content/` data: factions, locations, starting relations matrix, ~40 canon NPCs, plus name tables and filler specs (clans, officers, Institute cohort). Generating the filler needs the seeded RNG, so it happens in 1.3. Needs a minimal TypeScript toolchain and the entity types from `types.ts`, pulled forward from 1.1 and 1.2 | Data type-checks against `types.ts`; a validation test passes (leaders exist, relations symmetric, controllers valid) |

### Phase 1 — World engine, headless (≈ 2–3 weekends)
| # | Ticket | Done when |
|---|---|---|
| 1.1 | Project scaffold: Vite + React + TS strict, Vitest, ESLint (`src/sim` import bans), Prettier, tsx, CI workflow | `npm test`, `npm run build` and CI are green on an empty app |
| 1.2 | `types.ts`, `constants.ts`, `rng.ts` with stream derivation | RNG tests: same seed gives the same sequence; streams are independent |
| 1.3 | `content/` locations, factions, names + `worldgen.ts` (9 locations, Sovereign + 5 houses + Sons of Ares, ~40 canon NPCs + filler) | `newGame(seed)` is deterministic; snapshot of the generated world |
| 1.4 | `economy.ts` | Unit tests for production, shortfall → crackdown, quota growth |
| 1.5 | `society.ts` | Tests: oppression lowers unrest and raises resentment; floor holds; revolt triggers |
| 1.6 | `factionAI.ts` | Tests: temperament biases choice; each action's effect |
| 1.7 | `war.ts` | Tests: resolution, control transfer, faction death |
| 1.8 | `npcs.ts` + `chronicle.ts` | Aging, death, leader succession produce chronicle entries |
| 1.9 | Causality: cause index, `causes` on every emitted event, faction AI reasoning records (§7.6) | Tests: revolt traces back to a shortfall/crackdown; war traces back to relations and schemes |
| 1.10 | `tick.ts` + `advanceWorld` + `scripts/simulate.ts` (prints chronicle, `--why <eventId>` prints a cause tree) + `scripts/soak.ts` | **Milestone:** `npm run simulate` prints a readable 200-turn history with at least one revolt and a house rising or falling; soak has no crashes |
| 1.11 | Property tests + golden snapshot | Invariants pass for 100 random seeds |

### Phase 2 — Living World Viewer (≈ 3 weekends)
| # | Ticket | Done when |
|---|---|---|
| 2.1 | Design: viewer layout, tokens, Immersive Worlds (`/spartan:ux prototype`) *(done)* | The design-critic gate returns ACCEPT and you approve `viewer.md`, `tokens.md`, `immersive.html` and `prototype.html` |
| 2.2 | `worldStore` + playback loop *(built)* | Store tests: scrub back then forward gives identical states |
| 2.3 | `buildGraph` / `diffGraph` *(built; no Cytoscape view)* | Unit tests for node/edge mapping and diffs |
| 2.4 | Selectors for inspector, chronicle, ledgers *(built)* + interventions in the engine *(built)* | Selector tests pass; "kill Nero at season 10" changes the chronicle after it |
| 2.5 | App shell: tokens as CSS variables, bundled fonts, the grid, timeline bar wired to the store, tabs, glass panels, `view` state in the store, lint guardrails | `npm run dev` shows the shell on seed 42; play/step/scrub move the season readout; lint rejects `three`/r3f outside `src/viewer/scene/`, and rejects any import from `src/sim/` other than its `index.ts` barrel anywhere in `src/viewer/` |
| 2.6 | `scene/layout.ts` + `scene/navigation.ts` + `scene/camera.ts` + `scene/labels.ts` (pure) | Unit tests: every canon location has a position or lands on the fallback ring; `up` walks Place → World → System and Frame → System; `stopForEvent` frames a cross-world event; for a 836×566 cell at 1440×900, projecting the System stop puts the Sun's disc, Saturn's ring and every standard inside the cell, and the same holds for each World stop and for the Frame of `we_01278`; `placeLabels` on a fixture of 25 labels returns no two overlapping rects and none overlapping a marker, and a label with no free slot comes back as a ghost |
| 2.7 | Worlds scene (r3f, lazy chunk): bodies with token-only procedural textures, starfield, Belt, place markers, standards (incl. the lowered fallen state), tethers, pixel-width war and revolt arcs, He-3 lane with torchships, selection and event halos, DOM labels with the collision rule, render clipped to the cell, loading and chunk-failure cards | Seed 42 renders; stepping a season updates heat, arcs and torchships and leaves the camera position equal (to 1e-6); a house falling keeps its selection and gold rings; the 3D code is a separate chunk in `vite build`; ≥ 55 fps at 1440p measured with the perf overlay on a laptop; with the chunk blocked in Playwright, the failure card shows and the chronicle still works |
| 2.8 | Navigation: flights, orbit at the World stop, breadcrumb, ⌂ System, Esc/H/F/←/→ scoped to the view, focus after a stop change, the `role="status"` announcement, cinematic mode (with a floating inspector card for selections), live reduced-motion cuts, 44 px touch targets below 1024 px | Playwright drives System → Mars → Lykos → back with the keyboard only, checking focus lands on the subject and the status text after each move; H, F, ← and Esc typed in the chronicle filter and the Hand of Fate dialog do nothing to the view; Esc with the tooltip open only closes it; with reduced motion emulated every move is a cut, and toggling it on mid-flight ends the flight at its target |
| 2.9 | The Lykos cutaway and the Lie card | Entering Lykos opens the wedge, sinks the marker and shows the card; leaving closes it; a Playwright screenshot of seed 42 in a season of revolt (`REVOLT_SEASON` in `e2e/moments.ts`), at 1440×900 with SwiftShader, matches the baseline within 1% of pixels (`maxDiffPixelRatio: 0.01`) |
| 2.10 | 2D fallback (`WorldsMap2D`) from the same layout and props, inside the shell | With WebGL disabled in Playwright, the Worlds cell shows the flat map and its one-line note while the other panels stay; selecting Augustus gives it gold rings and picking `we_01278` gives the Sons, Lykos and the Rim dashed event rings |
| 2.11 | Inspector panel on the selectors, with ties that fly the camera | Clicking any standard, place or tie explains what it is and what it's tied to, and flies to ties |
| 2.12 | Chronicle + Why panels, halos and framing | Clicking a revolt shows its full chain of causes; a cross-world event frames every world it refs |
| 2.13 | Ledgers and Society tabs (SVG charts) | Scrubbing to season 125 moves every chart's cursor to x = 125 and its tooltip shows that season's values from `factionSeries` / `he3Series` for seed 42 |
| 2.14 | Hand of Fate tab on the interventions | "Kill Nero au Augustus at season 10" from the UI visibly changes the history that follows |
| 2.15 | URL state, seed control, 400 seasons, Playwright smoke (`e2e/milestone.spec.ts`) in CI, local production build (`npm start`) *(built)* | **Living World milestone:** run it locally, fly to any world in any seed, and ask "why?" about anything |

**Polish left from the design gate (round 2, all minor), to fix inside the named tickets:**
- 2.6/2.7: at the System stop, spread a world's standards to at least a 24 px gap before fitting; at Place stops,
  drop a banner whose pole sits under the breadcrumb (or ghost its label), as at Lykos; keep the Lie card an obstacle.
- 2.10: the flat map uses the same label placer, so captions sit at least 6 px off their rings and markers.
- 2.11: the inspector reserves a fixed sparkline column, so values stay right-aligned.

**Order and parallel work:** 2.5 first. Then 2.6 → 2.7 → (2.8, 2.9, 2.10 in parallel) on the Worlds side, while 2.11,
2.12, 2.13 and 2.14 go in parallel on the panels side. 2.15 last.

---

**Game phases (after the Living World milestone).**

### Phase 3 — Events & player, Act 1 (≈ 3 weekends)
| # | Ticket | Done when |
|---|---|---|
| 3.1 | DSL types + `conditions.ts` + `effects.ts` (incl. `roll`, `chain`) | Every Condition/Effect kind has a unit test |
| 3.2 | `cast.ts` + `template.ts` | Roles bind deterministically; missing var → content-lint error |
| 3.3 | `select.ts` + `advance.ts` (full pipeline, end states) | Spine > chain > world > ambient priority tested with fixture content |
| 3.4 | `lint-content.ts` + `docs/CONTENT_GUIDE.md` | Lint runs in CI; guide explains how to write an event |
| 3.5 | Act 1 spine (6 beats) | Scripted-choice test reaches `carve` |
| 3.6 | Act 1 ambient (~20) + world-reaction events (~6: revolt, crackdown, quota day, war news) | Soak: Act 1 averages 10–15 turns and every event fires in ≥ 1 of 50 seeds |
| 3.7 | `simulate --interactive` CLI (pick choices in the terminal) | **Milestone:** Act 1 can be played start to finish in the terminal. *Built:* the text is `src/sim/events/transcript.ts` (pure); `--choices 1,3,2` replays a game; until Act 2 exists a placeholder card ends the game after the Carving |

### Phase 4 — Web UI MVP (≈ 2–3 weekends)
| # | Ticket | Done when |
|---|---|---|
| 4.1 | `/spartan:ux prototype` → game screen designs reusing the viewer tokens (all states: loading, empty chronicle, end) | Design doc approved |
| 4.2 | `gameStore` + `selectors.ts` (incl. `visibleWorld`) | Store tests: choose → state advances; selectors are pure |
| 4.3 | GameScreen: PlayerPanel, EventCard, ChoiceButton, ResultView | Act 1 can be played with mouse and keyboard |
| 4.4 | SideTabs: World, Factions, People, Chronicle + SeasonReport | World changes are visible each season |
| 4.5 | Title/End screens, save slots, autosave, export/import, migrations scaffold | Round-trip test; reload resumes the same card |
| 4.6 | Game route in the same app | **Milestone:** Act 1 playable in the browser |

### Phase 5 — Act 2 & Passing (≈ 3–4 weekends)
| # | Ticket | Done when |
|---|---|---|
| 5.1 | Exposure mechanic + `knowsSecret` drift + suspicion world events | Unit tests for exposure sources; 100 triggers confrontation |
| 5.2 | Institute cohort generation (rivals, allies with house ties) | Deterministic cohort per seed. *As built:* effects `enrol` and `sort` (`src/sim/events/institute.ts`, numbers and the twelve houses in `constants.ts`, Bacchus dropped from the bible's thirteen). Sorting draws from the `institute` stream at turn 0, so a seed sorts its class the same way whatever season the player arrives; canon students go to their canon houses, generated ones fill the player's house to `MIN_HOUSEMATES` and spread at random. Tags `inst-<house>`, `housemate`, `house-leader`, `house-proctor`; flag `a2.house`; a cast role's `notTags` excludes. See CONTENT_GUIDE § The Institute |
| 5.3 | Act 2 spine (7 beats) | Scripted test reaches placement |
| 5.4 | Act 2 ambient (~25) | Soak: Act 2 averages 15–25 turns; exposure deaths 10–30% of runs |
| 5.5 | MVP ending screen + run summary | **Milestone:** full Acts 1–2 run, 30–45 min |
| 5.6 | Playtest round (you + a few friends) → balance pass in `constants.ts` | Notes logged; top 5 issues fixed |

### Phase 6 — Depth (picked from playtest data)
Candidates: a trade-route layer for economy, multi-location war campaigns, NPC grudges and memory callbacks, Act 3 (court politics plus command), dynasty/heir continuation.

### Phase 7 — Claude layer
7.1 serverless `/api/narrate` · 7.2 client toggle + cache + fallback · 7.3 prompt tuning against 20 fixture events.

---

## 16. Risks & mitigations

| Risk | Mitigation |
|---|---|
| **The world looks random instead of connected** (things change with no visible reason) | Causality is a first-class engine feature (§7.6) with tests; the viewer leads with causal traces, not raw numbers |
| **Content volume** (about 80 events for the MVP) is the real bottleneck, not code | Write the DSL and content guide early; template-heavy ambient events; Phase 7 LLM later adds variety |
| The world sim is invisible, so the player can't tell it matters | SeasonReport, world-reaction events, and the chronicle surface it; every major world change has a player-facing event |
| Balance spirals (instant revolt or a static world) | Constants in one file; soak distributions in CI; tune numbers before adding rules |
| Determinism breaks quietly | Derived RNG streams, golden tests, lint bans on `Math.random` and `Date` |
| Scope creep into Act 3, map, or graphics | Phases are gated: nothing in Phase 6 starts until the Phase 5 milestone is played by others |
| Save breakage as the schema evolves | Versioned saves + migration tests from day one |
| The 3D view is slow on weaker GPUs, or WebGL is missing | Budget of about 60 draw calls and constant-size sprites; textures made once; the lazy chunk keeps the rest of the viewer fast; automatic 2D fallback on failure or context loss |

---

## 17. Definition of done

### Living World milestone (first)
- [ ] Pick any seed and watch 300+ seasons unfold in the browser (play, pause, step, scrub)
- [ ] The Worlds view shows every faction and location with their live connections (the Colors in the Society pyramid, NPCs as an optional lens), and you can fly to any world and place
- [ ] Clicking any chronicle event shows the chain of causes behind it; clicking any faction shows why it made its last decision
- [ ] Different seeds produce visibly different histories (different houses fall, revolts in different eras)
- [ ] Interventions change the history that follows, and appear in causal chains
- [ ] CI green; runs locally with one command

### Game MVP (later)

- [ ] A new player can finish Acts 1–2 in the browser in 30–45 minutes
- [ ] Two runs with different seeds produce visibly different world histories
- [ ] At least 3 ways to fail (death, exposure, broken) and one MVP ending
- [ ] CI green: typecheck, lint, unit/property/golden/content tests, build, soak
- [ ] Saves survive reload and export/import
- [ ] Runs locally with one command
