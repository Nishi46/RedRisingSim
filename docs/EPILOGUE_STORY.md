# The years after (story outline, draft for approval)

Status: **built** (tickets E.1–E.6). Decided: **short, with years passing**; **the people first, then the place**; **everyone who lives plays it**. Event ids, flags and numbers are proposals.

## Premise

The war is over, and nobody has told you what to do on the next day. Act 1 was about losing people, Act 2 lying, Act 3 power, Act 4 what you will do to win. This is about **who you are to the people who are left**, and whether you can stand to be ordinary.

About ten years, in 6–8 cards. No new meters, no enemy, and no way to lose.

## What has to change first

**Today the peace is false.** The war's last card ends the game but leaves the Sons' army switched on. Running 90 finished wars on for five years:

| How the war ended | Places the Sons hold at the end (of nine) | Five years later |
|---|---|---|
| Mars freed | about 6 | 9 |
| The truce | about 3 | about 7 |
| Crushed | 0 | 0 |

So a "truce" ends with the Sons owning nearly all of Mars. In a trial on 46 finished wars, with the rising switched off and its wars stopped, the borders stayed where they were for ten years (6.2 → 6.3 places freed, 3.1 → 2.9 under a truce). Nearly everybody who remembers the player was still alive too: about six people a game.

- **The peace:** a new effect ends the rising, stops the wars on Mars, and writes one chronicle event that says so, caused by the last battle.
- It applies only when a player plays on into the epilogue. Canon mode's rising, with no player, is left alone.

## From Act 4 into the epilogue

- The endings where you live no longer end the game. Their text stays as it is and becomes that card's result.
- Next comes one bridging card, **The next morning**. Its last choice is **Let the story end here**, which gives today's ending, word for word.
- **Exceptions:** the endings at beat 1 of Act 4 ("Let the story end here"), and every loss before the war's reading, stay as they are.
- **If you died at the reading,** there is one closing page and nothing to choose: some years on, what is said about you, and by whom. It is picked by the outcome and by who is left alive.
- Some endings already look years ahead ("by the fourth year they are still standing up"). The epilogue starts after them, so nothing is told twice or taken back.
- Games already finished in old saves stay finished.

## Spine (6 beats)

Each card is some years after the one before. The living world runs every season in between, so births, deaths and new house heads are real.

| Beat | When | What it is |
|---|---|---|
| 1. **The next morning** | at once | What do you do with your hands? Take a post, take a trade, or go away. This sets where you live |
| 2. **Somebody at the door** | 2 years | The living person with the strongest memory of you comes to settle it: one you saved, betrayed, owe, or wronged |
| 3. **The place** | 4 years | One thing is to be built or kept, and there is only enough for one: a school, a wall of names, the old machinery, or bread. It depends on who holds the town you live in |
| 4. **Home** | 6 years | Your family, or whoever you have instead. If nobody is left, the place where they were |
| 5. **The one who asks** | 8 years | Somebody too young to remember it asks what you did in the war. You can tell it true, tell it kindly, or say it was somebody else |
| 6. **The last page** | 10 years | No choice that changes anything. A quiet scene built from your earlier answers, then the end screen |

Up to two more cards can come in between, from a pool of about ten: an old enemy grown fat, a statue that looks nothing like you, a song that has you in it, a Gray who can't sleep, a letter that took nine years.

### By outcome

| | Mars freed | The truce | Crushed |
|---|---|---|---|
| **You led the rising** | People stand up when you come in | A border you can walk to in a day | In hiding, under a dead man's number |
| **You stayed a Gold** | On Luna, or on Mars without the face | You signed it, and half your friends won't dine with you | A hero, with a day named after you |

### By character

- **The original Red:** Sorcha, Tadhg or Brigid, whoever is alive. Someone in the clan has your old frysuit.
- **Darrow:** Eo, if she lives, is a person with ten years of her own opinions. If she doesn't, her song has reached places she never saw, with the words wrong. Cassius, if alive, can be the one at the door.
- **The Gold:** `h4.ending` leads (free, servant, traitor, house, last). The book is still there, and somebody has to decide who keeps it. A sibling who crossed or stayed can be the one at the door, and *One who asks* may ask to be shown a page.

## Meters

Health, morale and the rest stay on the You panel, but nothing in the epilogue can end the game early. Exposure is no longer shown: whatever you still hide, nobody is hunting for it.

## Screen

- The top bar shows the year, and a line between cards says how many have passed.
- The World tab shows Mars as the peace left it.
- **The end screen** keeps today's heading, then adds one closing line from beat 6. "Your run" gains *The years after*: where you lived, what was built, who came to the door.
- It goes through the design critic first.

## Engine

- `setAct 5`, and a `peace` effect (above).
- An effect that lets several seasons pass. Every season is a normal world tick, so an opened save still shows each one in the viewer.
- The usual end checks are off in Act 5.
- A way to cast **the person who remembers you most**, by the kind of memory.

## Tickets

- **E.1** Engine: the peace, passing seasons, Act 5, and the new cast. First, with tests.
- **E.2** Content: the bridge, beats 1–6 and the closing page for the original Red and Darrow.
- **E.3** Content: the same for the Gold.
- **E.4** Content: the small pool.
- **E.5** Screen, with the design addendum and critic gate.
- **E.6** Balance and a reading pass of at least 60 games.

E.2–E.5 can go to four agents in parallel once E.1 is in.

**Size:** about 60–75 new cards. A player sees 6–8 of them.

## Targets

- No epilogue ends early, crashes, or casts somebody dead, over 600 games.
- Every combination of character, side and outcome has a full set of beats.
- Under a truce or a freed Mars, the places held change by no more than one in ten years, on average.
- Acts 1–4 deal the same cards as before, and the golden and world snapshots don't change.

**A limit to know about:** you have to finish the war to see it. With random choices about one game in nine does.

## As built

- Each card lets two years pass (`EPILOGUE_STEP`, 8 seasons), so the beats fall 0, 2, 4, 6, 8 and 10 years after the war.
- A small card (`act5/small.ts`) comes in the same season as beats 2 and 4, so a survivor sees eight cards.
- The peace is kept: once `world.peace` is set, no house marches on the Sons and the rising can't start again. A mine the
  Society kept can still rise by itself, which moved the Sons' border in 5 of 71 games.
- 39 beats for the Reds (6 only Darrow's), 42 for the heir, 22 small cards, and a plain fallback for every beat.
- E.6, whole games with random choices on fresh seeds: every survivor reached the last page. Places the Sons hold, at the
  peace and ten years on: freed 5.8 and 6.0, truce 3.1 and 3.2, crushed 0 and 0. One fallback in 48 epilogues.
