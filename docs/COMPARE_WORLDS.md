# Comparing two worlds

Status: **built** (W.1, W.2). The viewer only; the engine and the game don't change. The screen's design is in
`.planning/design/screens/viewer.md`, "Two worlds".

## What it is

One seed, two histories, on one screen: where they first part, and what is different now. Today you can flip *Follow the
books* on and off, but you have to remember the other world yourself.

## Which two worlds

| Comparison | The world on screen | The other one |
|---|---|---|
| **With and without the books** | either kind | the other kind, same seed |
| **With and without you** | a played game | the same seed as if you had never lived |
| **With and without your hand** | a world with interventions | the same world, untouched |

The last two answer the question the viewer can't answer now: *what did I change?* Two unrelated seeds are left out: they
differ everywhere from the first day, so a list of differences says nothing.

## Is there enough to see?

60 seeds, free against following the books, 12 places, 7 powers and the 104 people alive at the start:

| After | Places in other hands | Powers with another head, or fallen | People alive in one world only |
|---|---|---|---|
| 5 years | 0.4 | 0.9 | 5.9 |
| 10 years | 4.4 | 4.3 | 27 |
| 15 years | 6.7 | 4.5 | 29.4 |
| 20 years | 7.2 | 4.6 | 29.8 |

The news differs from about the third season and the map from about the fifth year. So the first five years are nearly the
same story, and the panel must be good at saying "not much yet".

## Screen

**A sixth tab, Compare, and not two 3D views.** Two holo-tables would each be half as wide, twice the work for the graphics
card, and you would still have to spot the differences yourself. The timeline drives both worlds, so they are always on the
same season.

1. **The heading** says which two worlds these are, with a choice of the comparisons that apply.
2. **Where they parted:** the first event that is in one history and not in the other, from each side. Pressing one from the
   world on screen picks it, as in the Chronicle.
3. **The map:** the places in a small grid, with who holds each in both worlds. Only the ones that differ stand out.
4. **The heads:** each house, who leads it in each world, and since when.
5. **The living and the dead:** named people alive in one world and dead in the other. Generated people are a number.
6. **The news of this season,** in two columns.
7. **Swap** puts the other world on screen, on the same season. It is offered only while there are no interventions, since
   swapping would throw them away.

Below 1024 px the two columns stack, place by place, never world by world. A mark on the timeline shows where they parted.

## How

- A second history in the store, worked out only while the tab is open, up to the season on screen.
- A pure selector, `compareWorlds(a, b)`, does all the comparing, so it is tested without a screen.
- Nothing new in the address bar but `tab=compare`: a link leaves interventions out, so only one comparison ever applies to it.
- A played game that is still going must not give away what its player hasn't found out: the same mask as today.

## Tickets

| # | Ticket | Done when |
|---|---|---|
| W.1 | The second history in the store, and `compareWorlds` | Tests: the parting point, each list, a crash in either world, the mask |
| W.2 | The Compare tab, the timeline mark and the address bar | Design addendum passes the critic; browser test at three widths |

W.1 comes first, since the tab needs its result. It is one agent's work, or mine; there is little to gain from splitting it.
