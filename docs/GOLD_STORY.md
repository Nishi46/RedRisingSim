# Playing as a Gold (story outline)

Status: **approved 2026-12-28; G.1 to G.3 built**, with the part of G.7 that Act 1 needs. Next: the user plays Act 1, then G.4 to G.8. Event ids, flags and numbers are proposals; the cards are the source of truth once written.

Decided (2026-12-28): the third character is a **true-born Gold of the 542nd class**, **someone new** named by the seed, with **four full acts**.

## Premise

The Red's question is *can I pass for one of them?* The Gold's is *what do I owe, now that I know?*

You are sixteen, the child of a small, indebted house sworn to Augustus. Your family keeps the quota books for the mine at Lykos. You have the blood, the manners and the scar to come. Nobody will ever doubt what you are. What you are hiding is **what you have done**.

The same world runs around you. Lykos is a line in a ledger until you go down and see it.

## What makes it a different game

| | The Red | The Gold |
|---|---|---|
| The secret | Your body: a Carved face | Your acts: treason, one at a time |
| Exposure starts | When you are Carved | With the first thing you hide, in Act 1 |
| Weakness | Manners, slang, history | You have a family, and they pay for what you do |
| What people want | To find out who you are | Your name, your vote, your marriage, your silence |
| The Sons | Your own people | Strangers with good reason to hate you, who may never trust you |
| Red instinct choices | Pity that gives you away | **Conscience** choices: the same cost in exposure, a different reason |

**The family is the new idea.** A parent, a sibling and the Brown who raised you are people in the world. They age, remember and can die. If you are named a traitor, they fall with you.

## Your people

They are added to the world only in this player's game, so every other world and snapshot stays as it is.

| Role | Who | Why they matter |
|---|---|---|
| Parent | Head of your house | Loves you, signs the hanging lists, and thinks both are duty |
| Sibling | A year younger | Believes everything the Institute teaches. Learns from you, whichever way you go |
| Nurse | A Brown who raised you | Carries messages for the Sons. The first secret you keep |
| Darrow, Eo and Lykos | As the world has them | You see their story from above |
| Titus | A Carved Red in your own class | You may be the one who finds him out |

## Act 1: The Ledger (6 beats, 10–12 seasons)

All new. Home is Agea; two beats go down to Lykos.

1. **The Laurel.** Your parent takes you to Lykos to hand the Laurel to Gamma. You have seen the books, and Gamma did not win it. *Hand it over, ask aloud, or slip the true count to the clan that did.*
2. **The Lie.** You say something about the parks at Agea to a miner, and see that they have no idea there is a surface. Your parent explains, kindly, why they must never be told.
3. **The nurse.** You find a message sewn into a hem. *Burn it, deliver it, or report the one who raised you.* From here you have something to hide.
4. **The list.** Somebody at Lykos is to hang, and your parent wants your name on the order beside their own. It is time you learned. Who it is comes from the world; it can be Eo.
5. **The Sons.** A Red in a dyer's cellar has no reason to believe you. *Work for them, help once and no more, or walk away.* Walking away does not end the game: what you hid is still hidden.
6. **The black car.** The Institute sends for you. What you say to each of your family is what they will remember.

### As built (ticket G.3)

The cards are in `src/content/events/heir/`: 28 for the beats and the confrontation (`act1Spine.ts`), 26 ambient (`act1Ambient.ts`), 5 callbacks (`act1Memory.ts`) and 6 answers to the world (`act1World.ts`). `index.ts` shows them to the heir only. The tests are in `tests/content/heirAct1.test.ts`.

- **Seasons.** Beats open at turns 0, 2, 4, 6, 9 and 11, so the car comes in the twelfth season.
- **Nobody is needed.** Each beat has versions in order of preference (`_a_`, `_b_`…). The last one needs nobody alive and nothing of the world.
- **You stay at Agea.** Trips to Lykos are told in the card and the player is never moved, so the shared cards that need a Red beside you don't come up.
- **The list** holds, in this order: a miner you told about the rain, Eo if Lykos is restless, or one of the clans. If you refuse, your sibling signs. The hanging is a real death and stirs Lykos.
- **Treason** is set by the first thing you hide or do against the Society: telling the miner (beat 2), the hem (beat 3), or later. Exposure rises only on a choice that sets it, or on a card that needs it. A loyal heir can finish the act with none.
- **The Board comes to breakfast** at full exposure. You can lie, let your parent take it, name the nurse, or confess. The first leaves the secret where it is, the middle two cost a life, and confessing ends the game and spares the house.
- **The end.** The car ends the game as won for now. Ticket G.4 replaces it, at the comment `TICKET G.4 REPLACES THIS` in `act1Spine.ts`.

| Flag | Values |
|---|---|
| `h1.beat1`–`h1.beat6` | set as each beat is done |
| `h1.laurel` | handed, asked, slipped, caught |
| `h1.lie` | joke, told, silent |
| `h1.nurse`, `h1.nurse_gone` | burned, delivered, reported; the Board has the nurse, who may still be alive |
| `h1.list`, `h1.hanged` | signed, refused, struck, bought; who was on it (eo, clan, told), not whether they died |
| `h1.sibling_signed`, `h1.sibling_stopped` | your sibling signed in your place; and gave it up because of you |
| `h1.sons`, `h1.cellar_told` | sworn, helped, refused; you gave the Board the address |
| `h1.sibling`, `h1.sibling_told` | what you said at the car (doubt, duty, truth); they know of the treason |
| `h1.parent`, `h1.parent_took` | duty, quarrel, silence; they took the blame and died of it |
| `h1.hem`, `h1.questioned`, `h1.horse_sold`, `h1.silver_gone` | something of the Sons' is in your coat; the Board has been once; small things sold or given up |
| `h1.debt`, `h1.sibling_doubt` | numbers, 0–6 and 0–4 |

Tags on people: `h1-told`, `h1-listed`, `h1-cellar`, `h1-clerk`, `h1-friend`.

**Balance, random choices.** Canon off, 300 seeds: 80% reach the car, 8% are exposed, 13% break. Canon on, 100 seeds: 80%, 10%, 10%. Always taking the loyal option at the beats (100 seeds): 87% reach the car and 13% break. Dying of wounds is possible but rare. `h1.world.holo` and `h1.world.broadcast` never came up in those games. The first waits for the books' hanging of Eo, which doesn't run for the heir yet, and the second for the Lie to come out inside the act.

## Act 2: The Institute (7 beats, shared frame)

The same year, trials and houses as today. What changes:

- **The Passage.** You are not a Red killing a Gold. You are killing somebody you have met at birthday parties, and everybody you know has done it.
- **Faction and betrayal.** Your classmates know your family's debts, and use them.
- **The unmasking beat is turned round.** You find out what Titus is. *Keep it, use it, or give him up.*
- **Placement.** A house bids for you by paying off your family. Refusing costs them, not only you.

## Act 3: The Court (7 beats, shared frame)

- **The oath** you swear is the one your parent swore.
- **A match.** A marriage is arranged for you. It is the act's new beat, in place of a feast.
- **The price.** Not whether you can hang Reds, but whether you will stop your sibling from doing it.
- **The file** on you holds true things you did, so it cannot be laughed off as a fairy tale.
- **The Strike** is a betrayal of everyone who shares your name. You can strike, or keep your place.

## Act 4: The War (7 beats, both sides)

The live war for Mars is used as built, with its three endings read from the map.

- **With the rising:** half your army will not take orders from a Gold. You earn it, or you use them.
- **With the Golds:** you defend a Society you know to be a lie, and your sibling fights beside you.
- **Beat 6, the one you knew,** is your sibling in command across the field, if they are alive.
- **You can still change sides once,** at beat 5.

New endings: *the last of your name*, *a Gold among the free*, *the good servant*, and *named a traitor*.

## What can be reused

A word search, not a hand check, of the smaller cards in Acts 2–4 found 99 of 131 that never mention a Red past. Those are candidates to share, once each is read with a Gold in mind. The main beats of all four acts need new writing.

**Estimate:** about 120–145 new cards, counting the loyal path and Darrow in the class. That is by far the largest piece since Act 4, and likely larger.

## Engine

- `PlayerDef` gains the player's true Color, which is fixed as Red today, and a name drawn from the Gold table.
- `PlayerDef` gains its own people, added at world creation for this player only.
- The `playing` condition tells players apart by NPC. The original Red and this Gold have none, so it needs a character id. Old saves load as the original Red.
- A `family` rule: exposure at 100, or the Strike, has consequences for relatives the world can carry out and the chronicle can explain.
- Anything that assumes a Carved player (the *You* panel, end screen, keeper texts) is checked for a Gold.

## Tickets

| # | Ticket | Done when |
|---|---|---|
| G.1 | The engine: Color, own people, character id, family consequences | Tests for each; every snapshot unchanged; old saves load |
| G.2 | Sort every shared card: usable, needs a Gold wording, or Red only | No card shown to a Gold assumes a Red past; a test keeps it so |
| G.3 | Act 1 | Plays from the Laurel to the black car |
| G.4 | Act 2 beats and about 8 cards, and Darrow in the class | Every placement can be reached; nothing on screen names him a Red before you find out |
| G.5 | Act 3 beats and about 8 cards, with a loyal version of the Sons' orders | Strike, no strike and never with the Sons all work |
| G.6 | Act 4 beats, both sides, and the endings | All three map outcomes on both sides |
| G.7 | The screens: *Who are you?*, the family, the endings | Design addendum passes the critic; browser tests |
| G.8 | Balance and a reading pass | The targets below |

G.1 and G.2 come first. Then G.3–G.7 can run in parallel, and G.8 is last.

**Targets, random choices, 600 seeds:** exposure ends 10–30% of Act 2 and Act 3 runs, as for the others. About as many Golds as Reds reach Act 4. In a good share of games at least one relative is lost because of a choice.

## Risks

- **A Red with better manners.** If most cards read the same, it isn't worth playing. The family and the turned-round beats have to carry it, so Act 1 is written first and read before the rest.
- **An easy life.** With no accent to hide, a Gold could coast. Pressure has to come from debts, family and the Sons' distrust.
- **A saviour story.** The Reds free themselves. The Gold can help, fail them or stand in the way, and is never the one who gives them their freedom.

## Decisions (2026-12-28)

1. **You start innocent.** The first secret is the nurse's message (Act 1, beat 3).
2. **You can stay loyal to the end.** The Sons may be refused every time.
3. **Darrow can be in your class,** in a game that follows the books.

### What a loyal Gold plays

- Beat 5 of Act 1 can be refused, and so can every later approach. Exposure still counts what you hid before that, and what conscience choices add.
- **Someone who hides nothing has little exposure,** so the pressure moves to morale and family: what you sign, and what your sibling learns from it.
- Each act's orders from the Sons need a loyal version, given by your house. At the Strike, the Sons rise without you, as they do today when a Red keeps their power.
- Act 4 on the Golds' side is the loyal ending's home. Changing sides at beat 5 stays open to a loyal Gold: it is the last time anyone asks.

### Darrow in your class

- Only with *Follow the books* on, and only for this character. Eo's hanging and Darrow's Carving then run as the books' events do, at their usual chance, so some games won't have him.
- If he is Carved in time, he joins the 542nd under his Gold face, and is in the class like any other student. The Passage pairs him with Julian if both are alive.
- You are not told. The game calls him a Carved Red only once your character has found out; until then the *People* tab and the news you see must not give it away.
- He can be your friend, your rival or your secret. Without him, Titus carries the beat in which you find out what a classmate is.
