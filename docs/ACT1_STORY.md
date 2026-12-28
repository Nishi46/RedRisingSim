# Act 1: Lykos (story outline, draft for approval)

Status: **approved** (ticket 3.5a). It is the content for tickets 3.5 (spine) and 3.6 (ambient and world reactions). Event ids, flags and numbers are proposals; the cards in `src/content/events/act1/` are the source of truth once written.

Decisions: the player is of Clan **Omicron**; the tragedy never takes Sorcha; refusing the Sons twice is a **quiet-life ending** (`end: quiet`), not `broken`.

## Premise

The player is an original young Red of Clan **Omicron**, a Helldiver's apprentice in the deep seams of Lykos, named per seed ("Orla of Lykos"). Darrow and Clan Lambda live two tunnels over: the world runs them on its own, so Darrow may rise, die or vanish while the player's story goes on beside his.

Act 1 follows the six beats of ARCHITECTURE.md §9 (Quota day → Family → Whispers of the Sons → **Tragedy** → Recruitment → **Carving**), and ends when the Sons of Ares Carve the player into a Gold (`carve`, then `setAct 2`). The beats are fixed; *how* each one plays out depends on the world the seed has built.

**Target length:** 10–15 seasons, 1–2 cards each (ARCHITECTURE §15, ticket 3.6).

## The player's own people (new content NPCs)

New, original Reds at Lykos, tagged `omicron` (and the three closest `player-family`), so no event casts Darrow's family as the player's. Names are outside the filler name table, so adding them doesn't change any generated filler. They start fond of the player (`lykosRed.opinions`: Sorcha 70, Tadhg 60, Brigid 55, Faolan 20).

The world runs them like anyone else: in seed 42's 200-season run Tadhg falls in the Lykos rising of Autumn 750. Within Act 1 one of them may die before the spine reaches them, so every card that needs one has a fallback.

| Id | Name | Age | Traits | Tags | Role |
|---|---|---|---|---|---|
| `npc_sorcha` | Sorcha | 38 | stoic, kind | player-family, omicron, parent | The player's mother; a gear-tender who remembers the old songs. The tragedy never takes her |
| `npc_tadhg` | Tadhg | 19 | reckless, cheerful | player-family, omicron, sibling, helldiver | Older brother, a Helldiver; the one most likely to do something brave and stupid |
| `npc_brigid` | Brigid | 16 | defiant, idealistic | player-family, omicron, beloved | The player's sweetheart (or new spouse: one choice in beat 2 decides). Believes Mars can be free |
| `npc_faolan` | Faolan | 55 | weary, cunning | omicron, elder | Clan elder; knows the Laurel is rigged |

Canon NPCs the act uses through tags, not by name: **Narol** (`sons-contact`), **Podginus** (`mine-magistrate`), **Dan the Ugly** (`garrison-captain`), **Dancer**, **Harmony** (`sons-cell`), **Mickey** (`carver`). If one of them is dead or gone in this seed, the role falls to whoever else fits (e.g. Harmony recruits if Narol was hanged in a crackdown).

## Spine (6 beats)

Each beat sets a flag (`a1.beat1` … `a1.beat4`; then `a1.joined` gates the Carving) and is gated by the one before, plus a minimum turn so the world gets time to move. The turns are `BEAT_FROM` in `src/content/events/act1/spine.ts`.

### 1. Quota day (`a1.spine.01_quota_day`, turn ≥ 0)
The Laurel is announced; Gamma wins again; Omicron's rations are cut.
- *Dig the dangerous seam to make quota* (might roll: pass → Lykos meets more quota, morale +; fail → health −, Tadhg hurt).
- *Accept the cut quietly* (morale −, safe).
- *Ask elder Faolan why Gamma always wins* (lore roll: pass → learns the Laurel is rigged, flag `a1.knows_laurel`).

### 2. Family (`a1.spine.02_family`, turn ≥ 2)
A night at home: Sorcha sings a forbidden song under her breath; Brigid speaks of the surface.
- *Marry Brigid at the next clan gathering* (flag `a1.married`; morale +; raises the stakes of beat 4).
- *Tell Brigid to keep her dreams quiet* (her opinion −; she's safer).
- *Learn the forbidden song from Sorcha* (flag `a1.knows_song`; exposure stays 0 in Act 1 but it matters later).

### 3. Whispers of the Sons (`a1.spine.03_whispers`, turn ≥ 4)
Someone tagged `sons-contact` (Narol by default) tests the player: a coded word, a dropped tool, a question about Ares.
- *Answer the code* (cunning roll: pass → Sons reputation +, flag `a1.sons_contact`).
- *Report it to the Grays* (Augustus reputation +, Sons −, morale −; the Sons remember: later recruitment is harder).
- *Pretend not to understand* (nothing now; the beat can come back once).

### 4. Tragedy (`a1.spine.04_tragedy`, turn ≥ 7)
The heart of the act, and the beat the world shapes most. Variants, first eligible wins:
- **After a revolt at Lykos** (`happened: revolt at here`, within 2): the rising is put down and the Grays hang a rebel.
- **After a riot at Lykos**: Dan the Ugly's Grays make an example.
- **After a missed quota** (`world: quotaShortfall`): Podginus hangs a "saboteur" from Omicron to frighten the clans.
- **Otherwise:** a cave-in in the deep seam.

The victim is Brigid if married, otherwise Tadhg; the other one if that one is dead; a clan friend if both are. Never Sorcha.

*As built:* a crackdown alone doesn't pick the hanging, because every missed quota is cracked down on. Lykos meets its quota for the first few seasons, then misses it in most seasons (about 80% by turn 7), so the tragedy is usually the quota hanging, sometimes the cave-in (a season with no recent shortfall), and rarely the riot hanging (in a 200-run random playthrough: quota 136, cave-in 58, riot 6).

Choices in the hanging variants: *sing the forbidden song at the gallows* (requires `a1.knows_song`; the dead becomes a martyr; Lykos unrest +, resentment +), *try to cut them down* (might roll: fail ends the game, `end: dead`; pass → hanged yourself but… see beat 5), *stay silent* (morale −−; may lead to `broken`).

The player's choice, and who died, go into the chronicle as **STORY** lines with the world events that caused them, so the viewer can trace "why was Brigid hanged" back to a war or a quota hike.

### 5. Recruitment (`a1.spine.05_recruitment`, turn ≥ 9)
The Sons come for the player: through Narol, or Harmony if he's gone. If the player tried to cut the body down, they fake the player's hanging (canon echo). They show the player the surface: Mars is green, the Lie is real.
- If the Lie is **already revealed** in this world (the Sons broadcast it), the scene changes: the player has seen the proof on a holo; the Sons offer a role, not a revelation.
- *Join* (flag `a1.joined`; move to Yorkton).
- *Refuse* (the Sons come back once, after more of the world's cruelty; a second refusal leads to `end: quiet`, "you go back down into the dark": the player lives out a life in the mines, an ending rather than a defeat).

**The wait in Yorkton** (`a1.spine.05_wait_*`). The seasons between joining and the Carving (three at most, if the player is hanged at the tragedy) have their own cards, so nothing from the mines comes there: word of home (hanged or widowed), what an informer owes, the open sky, the cellar, and the wall of names. The last three have no cast or extra conditions, so there is always one left.

### 6. Carving (`a1.spine.06_carving`, in Yorkton, turn ≥ 11)
Mickey's workshop. Dancer explains the plan: a Red among the Golds.
- Short chain of cards: the pain, the first look in the mirror, Matteo's lessons (bearing roll: sets starting bearing for Act 2).
- Ends with `carve: gold`, `setAct: 2`.

## Ambient pool (~20, Act 1)

Grouped by theme, weighted by the world:
- **The mines (6):** gas pocket, a drill jams, a pitviper in the seam, a rival clan steals a cart, a Helldiver race, a double shift for Gamma's quota.
- **Family and clan (6):** Sorcha's cough, Tadhg's dare, a clan wedding, a birth, a funeral dance, Brigid's red flower.
- **The Grays and Coppers (4):** a ration audit, a Gray who's almost kind, Podginus's tax, a random search. (More likely when Lykos oppression is high.)
- **The Sons' shadow (4):** a slogan scratched in a tunnel, a missing miner, a coded song, Narol drunk and talking too much. (More likely when the Sons' cells at Lykos are strong.)

## World reactions (~6, any act, `world/`)

Cards that respond to what the world just did, each citing the world event that caused it:
1. **Revolt at Lykos** (`happened: revolt at here`): join the rising, hide your family, or inform.
2. **Crackdown at Lykos** (`happened: crackdown at here`): curfews, beatings, a neighbour taken.
3. **Quota raised** (`happened: quota_raised`): longer shifts, morale −.
4. **War news** (`happened: war_declared`): Grays pulled off Lykos to fight; a gap in the guard.
5. **A new ArchGovernor** (`happened: succession` involving Augustus): rumours about the new master.
6. **The Lie revealed** (`happened: lie_revealed`): the holo broadcast reaches the mines; the clans erupt. Changes beat 5.

## Ways to end Act 1

| End | How |
|---|---|
| **Carved** (continue to Act 2) | Beat 6. Until Act 2 is written, a placeholder card (`src/content/events/act2/`) then ends the game as `won`, "to be continued" |
| **Dead** | Health 0 (mines, beatings, a failed gallows rescue) |
| **Broken** | Morale 0 |
| **A quiet life** | Refusing the Sons twice (`end: quiet`) |
| **Exposed** | Not in Act 1 (exposure starts mattering after the Carving) |

## Engine additions for this act (done)

- A `world` condition `lieRevealed`, so beat 5 can change.
- The `quiet` ending (`end: quiet`, `GameStatus` `'quiet'`).
- Starting `opinions` on `PlayerDef`, so the player's family starts fond of them.
- The four NPCs above in `src/content/npcs.ts`. The world snapshot gains them; generated fillers don't change. The golden history gains their deaths in the world's battles and old age, and three Yorkton casualties move.
