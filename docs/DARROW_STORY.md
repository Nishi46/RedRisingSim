# Playing as Darrow (story outline)

Status: **approved** (2026-12-24). It is the content for tickets D.1–D.5 below. Event ids, flags and numbers are proposals; the cards are the source of truth once written.

Decisions (2026-12-24): Darrow gets **his own Act 1**, and Acts 2–3 are **shared** with the original Red, with Darrow-only lines where canon touches him. **Eo's fate is decided by the player's choices.** The Institute has a **light pull toward canon**: it leans, but choices and deaths can break it.

## Premise

New game asks who you are: **Darrow of Lykos**, or **an original Red of Lykos** (today's game, unchanged). The seed still builds the world, and from turn 1 it doesn't follow the books.

Darrow is sixteen, a Helldiver of Clan **Lambda**, married to **Eo** six months ago. His father **Dale** was hanged years ago for dancing the forbidden Reaping Dance. Eo believes Mars can be free, and is secretly pregnant (only her sister Dio knows). Act 1 is the canon road to her song and the gallows, and the player can leave that road.

When you play the original Red, Darrow stays a character the world runs, as now. When you play Darrow, the original Red's family (Sorcha, Tadhg, Brigid, Faolan) are just people of Omicron.

## Who Darrow is in the engine (ticket D.1)

- **A `darrow` PlayerDef** (`src/content/player.ts`): name "Darrow of Lykos", at Lykos, stats might 6, cunning 4, bearing 2, lore 2 (a gifted Helldiver, unschooled), health 85, morale 65. Starting opinions: Eo 85, Deanna 70, Kieran 65, Leanna 60, Loran 60, Dio 55, Narol 45. Sim tuning, not canon.
- **The player is bound to `npc_darrow`** (`PlayerDef.npc`). The world stops running that NPC: neither age nor battle kills him, he has no children the world invents, and no card casts him. His NPC record stays, so the chronicle and the viewer can still name him. The original Red binds to no NPC.
- **Family roles come from the PlayerDef** (`PlayerDef.kin`), not from fixed NPC tags. Today `player-family`, `parent`, `sibling`, `beloved` and `elder` sit on the Omicron NPCs in `src/content/npcs.ts`; they move to `lykosRed.kin`, and `darrow.kin` gives them to Lambda: Eo `beloved`, Deanna `parent`, Kieran `sibling` (a brother in the shared cards, so Leanna is a `sister`), Narol `elder`. So the shared cards that cast "your mother" or "your beloved" (Act 1 ambient, world reactions, Act 2–3 callbacks) cast the right family in either game. The world-only snapshot changes by those tags; the golden doesn't.
- **A `{player.clan}` placeholder** ("Omicron" or "Lambda", from the family's clan tag) for the shared lines that named Omicron.
- **A `playing` condition** (`{ k: 'playing', npc: 'npc_darrow' }`, or `npc: null` for the original Red). `forPlayer` (`src/content/events/playing.ts`) adds it to a whole list: the original Act 1 spine, and everything in `src/content/events/darrow/`.
- Saves: the player gains an optional `npc` field, so old saves load unchanged.

## Darrow's people

| Id | Name | Role in his story |
|---|---|---|
| `npc_eo` | Eo | His wife (`beloved`). Defiant, idealistic; secretly pregnant. Her fate is the act's branch |
| `npc_deanna` | Deanna | His mother (`parent`), Dale's widow |
| `npc_kieran` | Kieran | Older brother (`sibling`), married with children |
| `npc_leanna` | Leanna | Sister (`sibling`) |
| `npc_narol` | Narol | Paternal uncle (`elder`, `sons-contact`). Taught him the forbidden dances; works with the Sons |
| `npc_loran` | Loran | Cousin, Narol's son |
| `npc_dio` | Dio | Eo's younger sister; the only one who knows Eo is pregnant |
| Dale | (dead) | His father, hanged for the Reaping Dance; a memory, not an NPC |

The world runs all of them. Any of them may be dead before the spine reaches them, so every card that needs one has a fallback, as in the original Red's act.

## Darrow's Act 1 (6 beats, ticket D.2)

The same frame as `ACT1_STORY.md`: each beat sets `d1.beatN`, is gated by the one before plus a minimum turn, and the act ends at the Carving (`carve: gold`, `setAct: 2`). Target 10–15 seasons.

### 1. The Laurel (`d1.spine.01_laurel`, turn ≥ 0)
Darrow drives the clipDrill into a seam no one else will touch and makes a quota that should win the Laurel. Gamma wins anyway.
- *Push the drill deeper, into the gas* (might roll: pass → Lambda's best tally in years, morale +; fail → health −).
- *Stop at the safe line* (safe; Narol's opinion −: "Your father never stopped").
- *Ask Narol how Gamma always wins* (lore roll: pass → flag `d1.knows_laurel`).

### 2. Eo's garden (`d1.spine.02_garden`, turn ≥ 2)
Eo takes him through a vent shaft to a place Reds are forbidden: a garden, with real flowers. She asks him to want more than the mine.
- *Go with her* (flag `d1.garden`; Eo opinion +; a cunning roll decides whether a Gray saw them: fail → flag `d1.seen`).
- *Tell her it isn't worth her life* (Eo opinion −; flag `d1.refused_eo`).
- *Ask Narol to teach you your father's dance first* (flag `d1.knows_dance`).

### 3. Whispers (`d1.spine.03_whispers`, turn ≥ 4)
Narol (or Harmony, if he's gone) tests him for the Sons. The same three choices as the original Red's beat 3, in Darrow's voice: answer the code, report it, pretend not to understand.

### 4. Eo's song (`d1.spine.04_song`, turn ≥ 7)
The heart of the act. Variants, first eligible wins:
- **The garden was seen** (`d1.seen`): the Grays come for Eo.
- **After a crackdown or a missed quota at Lykos**: a public hanging, and Eo means to sing at it.
- **Otherwise:** a hanging for some small crime; Eo has been waiting for one.
- **If Eo is already dead in this world**: the beat falls to the original pattern (a cave-in or a hanging of Kieran), and the rest of the act runs as the "Eo hanged" branch.

Choices, which decide her fate:
- *Let her sing* (canon): Eo sings the forbidden song and is hanged (`kill`). She becomes a martyr: Lykos unrest +, resentment +, a holo carries her song. Sets `d1.eo_dead`.
- *Stop her before she sings* (bearing roll against Eo's defiance): pass → she lives, and her opinion falls hard (`d1.eo_silenced`); fail → she sings anyway, as above.
- *Take the garden on yourself* (only with `d1.garden`): Darrow confesses, and is slated to hang in her place. Eo lives (`d1.eo_lives`); beat 5 begins at his own gallows.

If Eo was hanged, a chained card: *cut her body down and bury her* (might roll: pass → he's hanged for it, which beat 5 fakes; fail → health −−, and he's hanged anyway) or *leave her for the Grays* (morale −−; may lead to `broken`).

Dio's secret: in the Eo-hanged branch, Dio tells him Eo was pregnant (a no-choice card; morale −; a memory, `witnessed`, on Dio).

### 5. Recruitment (`d1.spine.05_recruitment`, turn ≥ 9)
- **He was hanged** (for cutting her down, or in her place): he wakes in a Sons safehouse. Narol and Deanna pulled his feet, as the dead's family do, but the Sons had drugged the rope. Dancer and Harmony show him the surface: Mars is green, the Lie is real.
- **Eo lives**: Eo herself takes him to Narol. She has been with the Sons longer than he knew.
- If the Lie is already revealed in this world, the Sons offer a role, not a revelation (as in the original Red's beat 5).
- *Join* (`d1.joined`; move to Yorkton). *Refuse* (the Sons come back once; a second refusal ends the game as a **quiet life**: with Eo, "You and Eo grow old in the dark, and she never stops singing"; without her, as the original Red's).

### 6. The Carving (`d1.spine.06_carving`, Yorkton, turn ≥ 11)
The shared Carving chain (Mickey, Dancer, Matteo's lessons), with Darrow lines: Eo's last words, "Break the chains", if she's dead; a farewell to Eo if she lives. A living Eo knows the secret from here on (`knowsSecret`), a keeper the later acts can call on or lose.

### Darrow's ambient cards (about 8)
Lambda's own: Kieran's children, Loran's jokes, Deanna's silence about Dale, the vent shaft, a Gamma brawl, Eo's red flower (Haemanthus), Narol drunk on the anniversary of Dale's hanging, a dance in the dark. The original Red's ambient pool still plays too, cast with his family through `kin`.

### As built (ticket D.2)

The spine is `src/content/events/darrow/act1Spine.ts`, the ambient cards `act1Ambient.ts`. Where the cards differ from the outline above:

- **His own gallows is two scenes.** The rope follows beat 4 in the same season (`d1.spine.05_rope_*`), and he wakes in Yorkton; the safe house comes the next season. If he refuses there, he goes home to Lykos under another name.
- **Eo brings him to the Sons only if he silenced her.** An Eo who kept her song is alive only because he hanged for her, so he meets the Sons in the safe house and she sends him word there.
- **Two or three short cards in Yorkton** (`d1.spine.05_wait_*`) fill the seasons before the Carving, so no mine card comes while he waits. One is Dio's secret, for a Darrow who was hanged.
- **If the world killed Eo before beat 4**, both `d1.eo_dead` and `d1.eo_lost` are set. `d1.eo_lost` tells a later card not to say she sang. Beat 4 then takes Kieran, or a friend of the clan.
- `d1.eo_lives` says she was alive after beat 4. The world can still kill her later, so a card about her must cast her.
- **Three shared ambient cards are the original Red's only** (the brother's dare, the red flower, the loose talk at the still). Loran, Eo and Narol have their own versions.

## Acts 2–3: Darrow's lines (ticket D.3)

The shared spines run for both players. Where Darrow's canon touches them:
- **The Passage pairs him with Julian au Bellona** if Julian is alive and at the Institute (a Darrow variant of beat 1). Killing Julian leaves a memory on Cassius (`wronged`, written when Cassius learns it, not at the Passage), which unlocks a betrayal variant: Cassius learns who killed his brother. Otherwise the partner is the unnamed boy, as now.
- **Sorting leans to House Mars.** When Darrow's first-trial result would be "drawn by the seed", it is Mars if Mars exists; choosing Minerva still sorts him into Minerva. Cassius, Sevro and Titus are already Mars's canon members, so a Mars sorting puts him among them if they're alive.
- **Titus** is already a branch (another Carved Red who may know him). For Darrow it's the same card with his name.
- **Eo alive**: two or three callbacks in Acts 2–3: a coded letter from Lykos, Eo among the Sons, and Eo seized by the Grays, a lever someone can use against him (exposure, unless he risks rescuing her). At the Strike, a living Eo in the Sons raises their trust.
- **Eo dead**: her song comes back at the Strike as a no-roll line, and once in Act 3 as a holo of "Persephone" in a Gold salon.

### As built (tickets D.3 and D.5)

The cards are in `src/content/events/darrow/later.ts`.

- **Her song comes back only if she was hanged for it** (`d1.eo_dead` without `d1.eo_lost`). It is a card the season before the Strike, as is Eo raising the Sons' trust.
- **A failed try for Minerva also sorts him into Mars.** Beat 4 is Cassius's whenever Darrow killed Julian and Cassius lives.
- **A truce with Titus** (`a2.darrow.titus_truce`, added in the balance pass). Mars puts Darrow beside Titus, who recognises him and was a loose keeper in about half the runs reaching Act 3. The card returns until it is settled.
- **Cassius brings the file** (`a3.darrow.06_file_*`): beat 6 is his if Darrow killed Julian. If he knows, he offers a duel, and can instead be told the truth or murdered. If the lie at the ford held (`d2.cassius_lied`), he comes as a friend with the file unread.
- **Balance** (600 seeds each, random choices): Eo outlives beat 4 in 37% of runs. Exposure ends 24% of Darrow's Act 2 (26% for the original Red) and 28% of his Act 3 (24%), after Act 3's loose keepers were cut to 1 a season and the Oath's relief raised to 35.

## Endings (ticket D.4)

The same endings as the original Red's, named for Darrow. The run summary adds Eo's fate (hanged, silenced, lived; and at the end, alive or not). The quiet life has its Eo variant (beat 5).

## The game screen (ticket D.4)

New game gains a "Who are you?" choice: **Darrow of Lykos** or **an original Red of Lykos**, default the original Red. A short design addendum to `game.md`, through the design critic, then the build. The People tab shows his family under "Family" as it does for the original Red's.

## Tickets

| Ticket | What | Depends on |
|---|---|---|
| **D.1** | Engine: `PlayerDef.npc` binding, `PlayerDef.kin` and `clan`, the `playing` condition, `{player.clan}`; the `darrow` PlayerDef; move the Omicron family tags into `lykosRed.kin`. Tests first | — |
| **D.2** | Darrow's Act 1 spine and ambient cards; a scripted test that plays seed 42 to the Carving both with Eo hanged and with Eo alive | D.1 |
| **D.3** | Acts 2–3 Darrow lines: the Julian Passage, the Mars lean, Cassius's grudge, Eo callbacks | D.1 |
| **D.4** | The "Who are you?" choice (design addendum, critic, build), endings and the run summary | D.1 |
| **D.5** | Soak both players: Darrow's acts as long as the original Red's; Eo survives Act 1 in roughly 25–40% of runs with random choices | D.2–D.4 |

D.1 first; then D.2, D.3 and D.4 can run in parallel.
