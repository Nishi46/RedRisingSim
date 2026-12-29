# Act 4: The Rising (story outline)

Status: **built** (tickets A4.1–A4.6). One rule was added in the balance pass: the player's Command sways every battle of the war (`commandSway`, ARCHITECTURE.md §7.4), because without it good and bad play ended the war almost alike. Event ids, flags and numbers are proposals; once written, the cards in `src/content/events/act4/` are the source of truth.

Decisions: **both sides play it, as one shared war**; **the live map decides the ending**; **the same length as Acts 2–3** (10–14 seasons, 15–25 cards, with about 25 ambient cards).

## Premise

Act 3 ended on the Strike: you turned what you had built against the Society, or you kept it. Act 4 is the war that follows, seen from the side you chose.

- **The rising side.** Your secret is out. You lead Reds who have never held a rifle against people who have never lost one, and every place you take has to be held, fed and governed.
- **The Gold side.** The mines rise without you. You are a Peerless with a command, so you are ordered to put them down, and you are still a Red with a face to protect.

Act 1 was about losing people, Act 2 about lying well, Act 3 about power. Act 4 is about **what you will do to win**, and who is left to live in what you win.

## Why it needs the world to change

Today the Strike's ending says the rising "does not stop", but in the world it does. Of 300 random-choice games, 30 ended with a won Strike and 26 by keeping power. Running each world on for four years:

| Four years later | After a won Strike (30) | After keeping power (26) |
|---|---|---|
| The Sons hold any land | 2 | 1 |
| Median Sons reserve | 10 at the end → 2 | 0 → 0 |

The Sons never held anything but Lykos. They have no way to march: they can only take a town where a revolt breaks out, and a house then retakes it. So the engine comes first (below).

## From Act 3 into Act 4

- The Strike's success and "keep the power you built" no longer end the game. Each leads to one bridging card, **the morning after**.
- That card's last choice is **let the story end here**, which gives today's ending. Nobody has to play on, and Act 3 keeps its endings.
- A failed Strike, the Sons' knife and every other Act 3 loss still end the game.
- Games already finished in old saves stay finished.

## The live war

- **The rising** is a new, optional part of the world state, switched on only by Act 4. A world with no player never has one, so the golden snapshot stays the same.
- **It opens with Lykos in the Sons' hands**, on both sides, as a chronicle event caused by the Strike (or, on the Gold side, by the mines rising without you).
- **While it is on, the Sons are an army.** They can march one lane from land they hold, land they hold sends them fighters each season, and their wars don't burn out from weariness. Houses and the throne march to take places back, as they already do.
- **Your orders are real.** On the rising side you choose the next target from the map: Yorkton, then Agea or Elysium, and so on along the lanes. On the Gold side you are given a place to hold or retake, and can do it well, badly or not at all.
- **Nine places on Mars and its moon matter:** Lykos, Yorkton, Agea, Olympia, Cydonia, Elysium, Hellas, the Institute and Phobos. Luna, Earth and the Rim are out of reach.

### How the map decides the ending

Read at the last beat:

| The map | Rising side | Gold side |
|---|---|---|
| **Mars freed:** the Sons hold Agea, Phobos and at least two more | Won: the Society is off Mars | Your side has lost: go down with it, flee to Luna, or take off the face |
| **The truce:** the Sons hold something, but not that | Won, smaller: a free Lykos and a border | You sign for the Society, across the table from people you grew up with |
| **Crushed:** the Sons hold nothing | You die with the rising, or go back underground | Won, and the bitterest ending: a hero of the Society |

## Spine (7 beats)

Each sets `a4.beatN` and waits for the one before and a number of seasons, as in Acts 2–3.

| Beat | Rising side | Gold side |
|---|---|---|
| 1. **The morning after** | Lykos is yours. Who speaks for it, and what happens to the magistrate? | The mines have risen, and the officers at your table want an example made |
| 2. **The first march** | Choose the target; the first real battle order | You are given a town to hold, and the Reds in it know nothing about you |
| 3. **The mask** | Your people learn what the Carver made. Some will not follow a Gold face | Someone on the other side recognises how you talk |
| 4. **What winning costs** | A Gold city full of lowColors stands between you and Agea's lift | The order comes to gas a tunnel |
| 5. **The offer** | A house offers to change sides, for a price the clans will hate | The Sons ask one last time: **you can still change sides here** |
| 6. **The one you knew** | A friend from the Institute commands the other army | Your family, or your clan, is behind the barricade |
| 7. **The last field** | The final battle order, then the map is read | The same field, from the other side |

Changing sides at beat 5 moves you to the rising side for beats 6 and 7. It is the only switch.

**Darrow** plays the same spine with his own lines: Eo beside him or her song on the barricades, Cassius as the friend at beat 6 if he lives, and Narol and Dancer in the cells.

## Meters

- **Exposure:** gone on the rising side, since everyone knows. It stays on the Gold side, and the war makes it worse.
- **Command:** carried over from Act 3. It is now the army: spent on battle orders, regained by winning, feeding and paying people.
- **The Sons' trust:** carried over. On the rising side, low trust means cells that act without you.
- **Health and morale:** as before.

## Ambient pool (about 25)

- **Rising side (9):** bread for a freed town, a captured Gray who wants to join, looters, a clan feud over the Laurel, the first school, a Gold child found in a cellar, a hero who is a liar, a funeral, a song that has changed its words.
- **Gold side (9):** a hanging list to sign, a Gray who won't fire, officers who are enjoying it, a Red servant who vanishes, a medal, letters home for the dead, a spy hunt in your own staff, a truce for the wounded, a Pink with a message.
- **Both (7):** news from the front, a house that falls, Phobos goes dark, refugees on the road, the Sovereign speaks, somebody who remembers you, winter.

## Engine additions

- `world.rising` (optional) and the Sons' marching, recruiting and wars while it is on.
- Effects: start the rising, take a place, and order a march on a place the card's cast has chosen.
- Casting a place from the map ("the next place we can march on"), so one card works for any target.
- A condition that counts the places a side holds, for the last beat.
- `setAct 4`, and exposure rules that stop once your secret is public.
- The viewer needs nothing new: these are ordinary wars with causes, and opened saves already mark what your orders caused.

## Tickets

- **A4.1** Engine: the rising, its effects and conditions, with tests. Comes first.
- **A4.2** Content: the bridge and beats 1–4, both sides.
- **A4.3** Content: beats 5–7, the change of sides and the endings, with Darrow's lines.
- **A4.4** Content: the ambient pool.
- **A4.5** Game screen: which side you're on, the places held, the new endings and "Your run". Design addendum and the design-critic gate first.
- **A4.6** Balance, over 600 games.

A4.2–A4.5 can run in parallel once A4.1 is in.

## Targets for A4.6

- On the rising side, each of the three outcomes comes up in at least 15% of games with random choices, and careful play frees Mars more often than not.
- Without you the rising can still win or lose: on the Gold side no outcome is above 70%.
- Act 4 lasts 10–14 seasons; losses to health, morale and exposure together stay at 10–30%.
- Acts 1–3 play as before, and the golden snapshot doesn't change.

**A limit to know about:** with random choices only about one game in five gets this far (56 of 300), so Act 4 is for players who win Act 3.
