# Canon mode

Status: **built** (tickets C.1–C.5). The decisions and the measured results are in the last two sections; how the engine works is in ARCHITECTURE.md §7.7.

Canon mode is a switch on a new world. It nudges history toward the books, so you can watch a near-canon run and compare it with a free one from the same seed. **Off by default; with it off, nothing changes** and both snapshots stay as they are.

It pushes and never scripts. A beat can come late, come differently or not come at all, and the world says which.

## How canon is the world today?

200 free worlds, 10 years each:

| In the books | In the free sim |
|---|---|
| Augustus and Bellona go to war | 98% of worlds within 5 years. Needs no help |
| Eo is hanged in 737 | Never by design. She is dead within 10 years in 6% of worlds |
| Julian dies in the Passage, 738 | Dead within 2 years in 4%, by other causes |
| Cassius lives through all three books | Dead within 5 years in **26%** |
| Tiberius and Karnus die in the battle for Mars, ~742 | Dead within 5 years in 22% and 18% |
| Nero is killed by his son, ~742 | Dead within 5 years in 9%; Adrius heads the house in all of those |
| The Reds rise, 743 | Any revolt at all within 10 years: 10% |

So the feud looks after itself. What is missing is **the people** (some die too early, some never on time) and **the Reds**.

## The beats

Order and events come from the plot summaries of the three novels on Wikipedia. The years after 738 are a sim choice: they follow a fan timeline that puts the end of *Golden Son* in March 742 and the start of *Morning Star* in 743 *(verify)*.

"In games" says whether the beat also runs when somebody is playing (see below).

| Beat | Window | What the push does | In games |
|---|---|---|---|
| `eo` Eo is hanged for her song | 737 | A hanging at Lykos; resentment and the Sons' cells rise | no: Act 1 has it |
| `carved` Darrow "dies" and is Carved | 737–738 | He leaves the mine and joins the Sons, in secret | no |
| `julian` Julian dies in the Passage | 738 | He dies; Cassius's hatred is recorded | no: Act 2 has it |
| `institute` Titus and Pax die at the Institute | 738–739 | They die there; relations between Telemanus and Adrius fall | no |
| `lancer` Darrow wins, and serves Augustus | 739 | He joins House Augustus as a Gold | no |
| `summit` A duel on Luna turns the feud into war | 740–741 | Augustus and Bellona at war; the throne sides with Bellona | yes, with no duellist named |
| `lorn` Lorn is drawn back in | 741 | He joins Augustus's side | yes |
| `rain` The battle for Mars: Tiberius and Karnus fall | 741–742 | Augustus is favoured in that war; both are likely to die in it | yes |
| `triumph` Adrius kills Lorn and Nero, and takes the house | 742 | Agrippina and Fitchner die too, and Fitchner is unmasked as Ares | yes |
| `ares` Sevro leads the Sons | 742 | He succeeds his father | yes |
| `rim` The Rim breaks with the throne | 742–743 | Relations collapse; war is likely | yes |
| `rising` The Reds rise | 743 | Starts Act 4's rising in a world with no player | no: that is your Strike |
| `ilium` Roque dies at Jupiter | 743 | He dies fighting for the throne | no |
| `luna` Octavia, Aja and Adrius die | 743–744 | All three are likely to die, if the rising still stands | no |
| `mustang` Virginia is Sovereign | 744 | She takes the throne | no |

It stops there. After 744 the world runs free from wherever it has got to.

**Left out:** Quinn, Ragnar, Victra's capture, the bombs on Luna. The sim has no such people or weapons, and canon mode adds none.

## How it pushes

Three tools, all small and all in one new system:

1. **Shield.** Until a character's last beat, their chance of dying in battle or of age is × 0.1. This stops Cassius dying in 739. It never blocks a card or something you do in Hand of Fate.
2. **Pull.** Inside its window a beat has a chance each season, rising toward the end. It fires only if the world still allows it: `rain` needs that war and a living Tiberius. If the window closes first, the beat is **missed**, and any beat that depends on it is missed too, unless the world got there by itself.
3. **Steer.** Houses choose their own actions as now, but those the next beat needs score × 1.5.

**Every push is visible.** It is an ordinary chronicle event with ordinary causes, plus the tag `canon`. *Why?* shows it like anything else, and says plainly when the books had a hand in it.

**Target, over 200 seeds:** each beat happens in 60–85% of runs, a typical run lands 9–12 of the 15, and fewer than 1 in 20 lands them all.

## What you see

- **New world (viewer):** a *Follow the books* switch beside the seed. It goes in the link as `canon=1`.
- **The books so far:** a list of the beats, each marked *happened*, *happened another way*, *missed* or *still to come*, with its season and a link to the event. A free world can show the same list, and **that is the comparison**: one seed, two histories, one list of fifteen beats.
- **New game:** the same switch, for either character.

It gets a design addendum and the design-critic review before it is built.

## In a game

The story you play already covers Darrow's part of the books, so canon mode keeps out of its way:

- **Your choices always win.** A card can kill, save or betray anyone, shield or not. A beat you have made impossible is missed.
- Only the beats marked *yes* run: the great houses' war, the Triumph and the Rim go on around you.
- **The Triumph and Sevro's helm wait for your class.** Adrius and Sevro are students beside you, and your year at the Institute runs later than the books'. So those two beats come in Act 3, a few seasons after you swear your oath, and three cards show them from where you stand (`src/content/events/act3/books.ts`). Until then the people they need stay shielded.
- The shield helps most here. The classmates the books made famous are far more likely to be alive when you reach the Institute.
- **As an original Red** you take Darrow's place in the story, as now. He stays a miner at Lykos.
- **As a Gold** (`docs/GOLD_STORY.md`, "Darrow in your class") four more beats run, only in that game, because Darrow may turn up in your class:
  - *Eo is hanged* comes as it does in a world without a player. If your own list hanged her first, that counts, however late it was.
  - *Darrow is Carved* follows her death, but only while you are still at home. If she died late, its window opens late and is as long as ever.
  - *Julian dies in the Passage* waits until Darrow has joined your class, and then comes at the next season. Without him your story covers the Passage.
  - *Darrow serves Augustus* comes one to three seasons after you graduate, if he is alive.

  In code this is `inGame: { playing, … }` on a beat (`InOneGame` in `src/sim/types.ts`); `inGame: true` still means anyone's game.
- **You are not told about him.** Until your character finds out, the game leaves out the news of the Carving, shows him as the Gold he passes for, and lists these beats as covered by your story (`src/sim/events/mask.ts`). The viewer does the same when it opens an unfinished game. Once the game is over it shows everything.

One cost: Nero, Lorn, Tiberius and Karnus are likely to be gone by the end of Act 3, and Adrius may well head your patron's house. Acts 3–4 must hold up under that, so the soak runs with canon mode on as well.

## Engine

- `newGame({ …, canon: true })` copies the beats from `src/content/canon.ts` into `state.canon` (optional, so old saves load). `sim` still never imports content.
- `canonTick` in `src/sim/world/canonTick.ts` runs before the economy and returns at once if `state.canon` is unset. Shield and steer (`src/sim/world/canon.ts`) are one lookup each in the war, NPC and faction AI systems.
- Its rolls use their own `canon` stream, keyed by beat id, so they shift no other roll.
- What happened to each beat is read from the chronicle and the world, and not stored.
- Tunables (`CANON_SHIELD`, `CANON_STEER`, `CANON_LATE`) are in `constants.ts`; each beat's window and chance are in the content.

## Tickets

| # | Ticket | Done when |
|---|---|---|
| C.1 | The engine: beats, shield, pull, steer; the first five beats | Tests for each tool. Both snapshots unchanged with it off; a second golden with it on |
| C.2 | The other ten beats, including the rising with no player | Every beat can fire, and can be missed; causes hold |
| C.3 | The switch, `canon=1`, *The books so far* | Design addendum passes the critic; browser test; works on a free world too |
| C.4 | In games: the switch on New game, saves, opening a run in the viewer | A canon game replays exactly; property tests pass with it on |
| C.5 | Balance | The targets above over 200 seeds; act endings within a few points of today's over 600 |

C.1 comes first. After it, C.2 and C.3 can run in parallel, then C.4 and C.5.

## Risks

- **A script in disguise.** If every canon run looks alike, it has failed. The 1-in-20 ceiling is there to catch that.

## Decisions

1. **How hard to push:** each beat in 60–85% of runs.
2. **Where:** the viewer and games.
3. **How far:** through *Morning Star* (744).

## Results

**Worlds**, 1,200 seeds × 8 years, happened or happened another way:

| eo | carved | julian | institute | lancer | summit | lorn | rain | triumph | ares | rim | rising | ilium | luna | mustang |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 84% | 71% | 62% | 63% | 61% | **87%** | 61% | 68% | 68% | 61% | 85% | 79% | 63% | 68% | 61% |

A run lands 10.4 beats on average, and 3–6% of runs land all fifteen, depending on the seeds: right at the 1-in-20 ceiling. `summit` is over the target because the feud often starts that war by itself; three later beats hang on it, so lowering its push would drop them under 60%.

**The rising with no player** lasts long enough for what follows and always settles: of 164 worlds that had one, 33% saw it crushed within two years, and after ten 66% had freed Mars.

**Games**, 900 seeds for each character, random choices, canon mode off → on:

| | Original Red | Darrow |
|---|---|---|
| Exposed in Act 2 | 20% → 24% | 21% → 24% |
| Exposed in Act 3 | 22% → 28% | 26% → 29% |
| Won | 13% → 12% | 16% → 14% |
| Famous classmates alive when Act 3 begins, of nine | 8.1 → 8.3 | 7.5 → 7.7 |

In games that last into 744, each of the six beats lands in 60–87%.
