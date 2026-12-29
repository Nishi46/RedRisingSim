# Playing as a Gold (story outline)

Status: **approved 2026-12-28; all four acts built (G.1 to G.8)**. Next: the user plays Acts 2 to 4. Event ids, flags and numbers are proposals; the cards are the source of truth once written.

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
- **The end.** The car goes to Act 2. It leaves 25 points of exposure behind in Agea, so nobody is accused between the car and the gate.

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

### As built (ticket G.4)

The cards are in `src/content/events/heir/`: 38 for the beats and the confrontation (`act2Spine.ts`), 11 ambient (`act2Ambient.ts`), 4 callbacks (`act2Memory.ts`) and 3 answers to the world (`act2World.ts`). The tests are in `tests/content/heirAct2.test.ts`.

- **Seasons.** The beats open in the same seasons as the Red's act (`BEAT_FROM`), so the shared cards run beside them as they do there.
- **Arrival.** The gate takes 40 points of exposure and gives back 45 of morale. You may keep one thing from home.
- **The Passage** is with the friend from the birthday party if you made one, else somebody you cut, else a classmate you know, else a stranger. Only generated classmates are cast, so never Julian.
- **Two fires.** Titus has the big one if he is in your house. Otherwise it is a generated classmate, Adrius or Antonia, who has bought your parent's note and may come back with a knife. The other fire is your friend's.
- **Finding out** happens in the dark, in a blocked drain. If Titus has died at the Institute, you bury him. If there is nobody to find, the Proctors pass round a hat. `h2.spine.06_a_darrow` is kept for Darrow.
- **Placement** has your parent at the rail, or only the creditor if they are dead. Somebody nobody bids for is taken on by Augustus's clerk, so there is always a way through.
- **The confrontation** comes once at full exposure, and again if you get there twice. You can find a mistake in the file, let your parent answer for it, be saved once by Ares, or confess, which spares the house.
- **The Sons** send orders to an heir who is with them, and ask one who is apart once more.

| Flag | Values |
|---|---|
| `a2.arrived`, `a2.beat1`–`a2.beat6`, `a2.leader`, `a2.offers`, `a2.ares_saved` | as in the Red's act |
| `a2.placed` | a house's id, `fleet`, or `sons` |
| `h2.found`, `h2.found_did` | titus, none; kept, used, given (unset for none) |
| `h2.passage`, `h2.friend` | quick, waited, refused; it was the friend from the party |
| `h2.kept` | crest, pencil, strip, nothing |
| `h2.accused`, `h2.sons_quit` | the confrontation has come once; you left the Sons, who won't ask again |

Tags on people: `a2-rival`, `a2-friend`.

**Balance, random choices.** Canon off, 300 seeds: 71% of those who arrive reach Act 3 and 21% are exposed. The Red's figures over the same seeds are 72% and 22%. Of all the games begun, 55% of Golds and 39% of Reds reach Act 3, as more Reds are lost in Act 1. Canon on, 102 seeds: 70% and 20% (the Red: 71% and 25%). Always taking the loyal option at the beats: 86% reach Act 3. Always choosing the Sons: 47%, with half exposed.

## Act 3: The Court (7 beats, shared frame)

- **The oath** you swear is the one your parent swore.
- **A match.** A marriage is arranged for you. It is the act's new beat, in place of a feast.
- **The price.** Not whether you can hang Reds, but whether you will stop your sibling from doing it.
- **The file** on you holds true things you did, so it cannot be laughed off as a fairy tale.
- **The Strike** is a betrayal of everyone who shares your name. You can strike, or keep your place.

**As built (G.5).** The cards are in `src/content/events/heir/`: beats 1–6 and the confrontation in `act3Spine.ts`, the Strike in `act3Strike.ts`, the smaller cards and the news in `act3Ambient.ts`. The seasons, houses, odds and world effects are the Red's.

- **Orders.** With the Sons, a strip of cloth in your glove asks for something beside each order. Apart from them, only the house speaks. `a3.sons_trust` starts at 0 for an heir who is apart, 2 for one who is with them in a Gold house, and 3 when the Sons are the patron.
- **Misgivings.** `h3.doubt` (0–4) counts kindnesses that a loyal heir would not have done. From 2 up, an heir who is apart may go over at the Strike. So may anyone with a secret.
- **The match** sets `h3.match`. Whoever you married pays with your family after a Strike, by the contract's fourth clause.
- **The price** sets `h3.price`. The hanging goes ahead whoever holds the pen: your parent's name is enough. Only a warning (`let`) or a mislaid list can stop it.
- **The file** opens at something you really did. An heir with no secret gets the orders they signed, read out at dinner, and exposure isn't touched.
- **The Strike** says first that everyone with your name will pay. They pay when it fails, too. A loyal heir isn't asked: the mines rise without them. The knife comes only for one who swore to the Sons and broke it.
- **The confrontation** has four people who can speak for you, once: parent, sibling, match, keeper. Signing for it alone spares the family.
- **Other flags:** `h3.unsaid`, `h3.books_lost`, `h3.asked`, `h3.broke`, `h3.sibling_home`.

## Act 4: The War (7 beats, both sides)

The live war for Mars is used as built, with its three endings read from the map.

- **With the rising:** half your army will not take orders from a Gold. You earn it, or you use them.
- **With the Golds:** you defend a Society you know to be a lie, and your sibling fights beside you.
- **Beat 6, the one you knew,** is your sibling in command across the field, if they are alive.
- **You can still change sides once,** at beat 5.

New endings: *the last of your name*, *a Gold among the free*, *the good servant*, and *named a traitor*.

### As built (ticket G.6)

In `src/content/events/heir/act4*.ts`. The marches, the offers and the fields are made from the Red's own cards by `heirOf()` (`act4Shared.ts`), which keeps their gates, places, rolls and effects and changes the words. A balance pass on `events/act4/` therefore moves both.

- **Beat 1.** Rising: the quota books are on a table at Lykos, and only you can read the hand. Gold: at breakfast you are asked to tick twenty names.
- **What the family paid** comes by letter after your treason is out (`h4.spine.01_p*`), two letters at most.
- **Beat 3.** Rising: *I'll fight next to that. I won't fight under it.* Gold: a Red knows your signature from a rope.
- **Beat 5** is the only change of sides, from the Golds to the rising, with your soldiers or alone, as for the Red. The nurse asks, else the Red of the dyer's cellar, else Dancer, else a note in a hem. A loyal heir is asked too. Going over makes the family pay.
- **Beat 6.** Rising: your sibling, punished, estranged or neither (`h4.sibling`: crossed, stayed, spared, killed, talked). They can cross only if they doubt or you once stopped their hand. Then your match, the friend of the birthday party, a classmate, a stranger. Gold: the nurse behind the barricade, a name you took off a list, the miner you told about the rain, or your family's handwriting.
- **`h4.ending`** is set with `a4.ending` and `a4.fate`. A fifth ending was needed for whoever goes home: *the house*.

| `h4.ending` | What it is | What it costs |
|---|---|---|
| `free` | You carry flour, or stand trial, or die in the gallery with them | Everything you were |
| `servant` | You go on keeping the books, whoever won | Whoever is on the next list |
| `traitor` | You gave them something true | There is nowhere it is forgiven |
| `house` | You go home to whoever is left | What you know, and never mention |
| `last` | Nobody of your blood is living | The name stops with you |

- **The laced tent** (exposure 100, Gold side): owning up spares the family, and your parent can take the blame and die of it. An heir with nothing to hide has a milder card.

## Between the acts

The world can kill somebody at home in the fighting in any act after the first. `mourning.ts` tells it, once per person (`heir.mourned.*`), before nearly any other card.

Each act can be written on its own because it reads only what is listed here. The names are in `src/content/events/heir/shared.ts`.

- **The shared cards wait on the Red's flags,** so the heir's beats set the same ones: `a2.beat1`–`a2.beat6`, `a2.leader`, `a2.placed`, `a3.beat1`–`a3.beat7`, `a3.patron`, `a3.sons_trust`, `a3.ending`, `a4.side`, `a4.beat1`–`a4.beat7`, `a4.turned`, `a4.ending`, `a4.fate`.
- **`h.sons`** is where you stand with the Sons now, `with` or `apart`. Act 1 sets it, and any act may change it. When it is `apart`, orders come from your house, not the Sons.
- **`h1.sibling_doubt`** (0–4) goes on moving in every act. From 2 up, your sibling doubts.
- **`h2.found`** (titus, darrow, none) and **`h2.found_did`** (kept, used, given): what you found out about a classmate.
- **`h.darrow_in_class`** is set by the engine when the class gathers. The card in which you find him out is `h2.spine.06_a_darrow`; every other version of that beat comes after it.
- **`h3.match`** (married, promised, refused), with the tag `h3-match` on the person, and **`h3.price`** (stopped, signed, let).
- **Your sibling enters the Institute a year after you** and is back at Agea by Act 3. In Act 4 they command on the other side from yours, if they are alive.
- **Anyone may be dead by then,** or stripped, sent to Phobos, or have renounced you (`family.answered`, `events/family.ts`). Every beat has a version that needs nobody.
- **Whoever leaves an act** by the Strike, the Sons' knife or keeping their place does so as the Red does, with the same effects on the world.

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

**As built (G.8), 360 whole games with random choices** (240 free, 120 following the books): 283 reach the Institute, 187
the court and 97 the war. Exposure ends 22% of the runs that enter Act 2 and 27% of those that enter Act 3. Played as one
story, heirs came to the court far more worn down than the Reds, and 28% of them broke there: the oath now gives back 20
morale (`FRESH_HEART`), and it is 4%. The offers at Placement can be walked round only once.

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

*As built:* he joins at `enrol` if the books have had him Carved by then, which is about three games in four. His record keeps the truth, and `mask` on it says what the world is shown (`src/sim/events/mask.ts`): a card always casts him as a Gold, and the player's screens show him as one until `h2.found` is `'darrow'` or he has told you himself (`h4.darrow_told`). His cards are in `src/content/events/heir/darrow.ts`. In beat 6 you can also refuse to look: then `h2.found` is `'none'`, and nothing says what he is until he comes to you in Act 4. No card of Act 1 casts him, so that you never meet him under his own name first.
