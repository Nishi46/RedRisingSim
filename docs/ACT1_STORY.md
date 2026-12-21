# Act 1: Lykos (story outline, draft for approval)

Status: **draft** (ticket 3.5a). Nothing here is built yet. Once approved, it becomes the content for tickets 3.5 (spine) and 3.6 (ambient and world reactions). Event ids, flags and numbers are proposals.

## Premise

The player is an original young Red of Clan **Omicron**, a Helldiver's apprentice in the deep seams of Lykos, named per seed ("Orla of Lykos"). Darrow and Clan Lambda live two tunnels over: the world runs them on its own, so Darrow may rise, die or vanish while the player's story goes on beside his.

Act 1 follows the six beats of ARCHITECTURE.md §9 (Quota day → Family → Whispers of the Sons → **Tragedy** → Recruitment → **Carving**), and ends when the Sons of Ares Carve the player into a Gold (`carve`, then `setAct 2`). The beats are fixed; *how* each one plays out depends on the world the seed has built.

**Target length:** 10–15 seasons, 1–2 cards each (ARCHITECTURE §15, ticket 3.6).

## The player's own people (new content NPCs)

New, original Reds at Lykos, tagged `omicron` and `player-family`, so no event casts Darrow's family as the player's. Names are deliberately outside the filler name table, so adding them doesn't change any generated filler.

| Id | Name | Age | Traits | Tags | Role |
|---|---|---|---|---|---|
| `npc_sorcha` | Sorcha | 38 | stoic, kind | player-family, parent | The player's mother; a gear-tender who remembers the old songs |
| `npc_tadhg` | Tadhg | 19 | reckless, cheerful | player-family, sibling | Older brother, a Helldiver; the one most likely to do something brave and stupid |
| `npc_brigid` | Brigid | 16 | defiant, idealistic | player-family, beloved | The player's sweetheart (or new spouse: one choice in beat 2 decides). Believes Mars can be free |
| `npc_faolan` | Faolan | 55 | weary, cunning | omicron, elder | Clan elder; knows the Laurel is rigged |

Canon NPCs the act uses through tags, not by name: **Narol** (`sons-contact`), **Podginus** (`mine-magistrate`), **Dan the Ugly** (`garrison-captain`), **Dancer**, **Harmony** (`sons-cell`), **Mickey** (`carver`). If one of them is dead or gone in this seed, the role falls to whoever else fits (e.g. Harmony recruits if Narol was hanged in a crackdown).

## Spine (6 beats)

Each beat sets a flag (`a1.beat1` … `a1.beat6`) and is gated by the one before, plus a minimum turn so the world gets time to move.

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

### 4. Tragedy (`a1.spine.04_tragedy`, turn ≥ 6)
The heart of the act, and the beat the world shapes most. Variants, first eligible wins:
- **After a crackdown or a revolt at Lykos** (`happened: crackdown|revolt at here`, within 2): Dan the Ugly's Grays make an example. A `player-family` member (Brigid if married, otherwise Tadhg) is to be hanged.
- **After a quota shortfall** (`happened: quota_shortfall`): Podginus hangs a "saboteur" from Omicron to frighten the clans.
- **Otherwise:** a cave-in in the deep seam takes Tadhg.

Choices in the hanging variants: *sing the forbidden song at the gallows* (requires `a1.knows_song`; the dead becomes a martyr; Lykos unrest +, resentment +), *try to cut them down* (might roll: fail ends the game, `end: dead`; pass → hanged yourself but… see beat 5), *stay silent* (morale −−; may lead to `broken`).

The player's choice, and who died, go into the chronicle as **STORY** lines with the world events that caused them, so the viewer can trace "why was Brigid hanged" back to a war or a quota hike.

### 5. Recruitment (`a1.spine.05_recruitment`, turn ≥ 7)
The Sons come for the player: through Narol, or Harmony if he's gone. If the player tried to cut the body down, they fake the player's hanging (canon echo). They show the player the surface: Mars is green, the Lie is real.
- If the Lie is **already revealed** in this world (the Sons broadcast it), the scene changes: the player has seen the proof on a holo; the Sons offer a role, not a revelation.
- *Join* (flag `a1.joined`; move to Yorkton).
- *Refuse* (the Sons come back once, after more of the world's cruelty; a second refusal leads to `end: broken`, "you go back down into the dark").

### 6. Carving (`a1.spine.06_carving`, in Yorkton)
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
| **Carved** (continue to Act 2) | Beat 6 |
| **Dead** | Health 0 (mines, beatings, a failed gallows rescue) |
| **Broken** | Morale 0, or refusing the Sons twice |
| **Exposed** | Not in Act 1 (exposure starts mattering after the Carving) |

## Engine needs this outline adds

- A `world` condition for **the Lie revealed** (`lieRevealed`), so beat 5 can change. Small addition to the DSL.
- New content NPCs (the four above) in `src/content/npcs.ts`; the world snapshot changes, generated fillers don't.

## Open questions for you

1. Clan **Omicron** for the player, two tunnels from Lambda: fine, or another clan?
2. Should beat 4 ever take **Sorcha** (the mother), or only Brigid/Tadhg?
3. Should refusing the Sons twice end the game (`broken`), or let the player live out a quiet life as a different ending?
