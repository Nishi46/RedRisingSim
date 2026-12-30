# Places you can stand in (outline, draft for approval)

Status: **draft**. Only a prototype exists: `.planning/design/screens/places/prototype.html` (open it in a browser; its
source is beside it, `node .planning/design/screens/places/build.mjs` rebuilds it).

## The problem

- Fly to a place in the viewer and there is nothing there: a flat colour with a diamond on it. Only Lykos has a cutaway.
- The world gets about a third of the window; panels have the rest.
- The game shows no world at all: a card on black, and place names in a list.

## Decided

- **Both the viewer and the game,** sharing the same places.
- **Each place is a scene you look around in,** from one fixed spot. No walking.
- **The world fills the window,** with panels over it when you need them.
- Not now: free flight, sound, events that play out.

## A place

All twelve are drawn in code, from shared parts (rock, city, stone, banners, crowds, fire, ships). No downloaded models or pictures.

| Place | Where you stand | What you see |
|---|---|---|
| Lykos | a ledge over the Common | the township, the lamps, the broadcast, the drill over the shaft |
| Agea | a terrace of the governor's city | the Citadel in its canyon, the river, traffic |
| Yorkton | a Bazaar roof | stalls and awnings below, factory stacks, crowded streets |
| Olympia | the steps of the eagle house | a white city on a mountainside above the clouds |
| The Institute | a ridge over the valley | river, forest, castles, one with smoke above it |
| Phobos | a dock gantry | ships in their cradles, refinery flames, Mars filling the sky |
| Luna / Hyperion | an avenue | towers without end, the Citadel of Light, Earth above |
| Earth | a shore | sea, an old city half drowned, a new one behind it |
| The Rim | an ice field | domes, a sulphur plain, Jupiter |
| Cydonia | the pit's edge | an open mine cut in steps, its cranes and its road |
| Elysium | an estate wall | terraces, orchards, a big plain house |
| Hellas | a market quay | warehouses, scales, freight airships |

Where the bible says nothing about a place's look, this is the sim's own invention, and will be marked so there.

**The live world shows:** the holder's banners; fires, smoke and crowds in a revolt; dimmed lights and soldiers under a
crackdown; ships massed overhead in a battle; the drill still when no He-3 ships. All of it is read from the state, so a scene
never shows something the simulation didn't do. The season sets the light.

**Things to press:** two to four per place, as real buttons (the seat, the garrison, the people, the mine). In the viewer
they open the inspector or the Why panel.

## The viewer

The Worlds view takes the whole window. The timeline becomes a slim bar; Lenses, Inspector, Chronicle and Why slide in over the
world and go away again. The other tabs keep their panels. Flying to a place goes down through cloud or rock into its scene; Esc
comes back up. The Lykos cutaway stays, as the way down. Because the planets get bigger on screen, Mars also gets relief, clouds
and city lights.

## The game

The place you are in is behind your card, in its present state, and changes when you travel. The card moves to one side; You and
the World tabs fold to the edges. Only the place you are in is drawn, so nothing tells you what you couldn't know. The text always
sits on a solid panel, never straight on the picture.

## Limits

- One scene exists at a time and is freed when you leave. Target: 60 frames a second on this laptop, and an easier drawing
  quality chosen by itself when it falls under 40.
- No WebGL, or a failed download: today's flat map and today's plain game screen.
- Reduced motion: no flight, sway, flicker or drift. Every scene has words for a screen reader.
- The 3D code still loads only when needed; the game's first card shows before it arrives.
- `three` may today be used only in `src/viewer/scene/`. The shared places need their own folder, `src/places/`, and that rule widened.

## Tickets

| # | Ticket | Done when |
|---|---|---|
| P.1 | The frame: arrive, look around, `placeView(state, id)` (what a scene may show), quality, fallbacks; Lykos and Agea | both work in the viewer; tests for `placeView` and for freeing a scene |
| P.2 | Four places: Yorkton, Olympia, the Institute, Phobos | shown calm, in revolt and taken; browser tests |
| P.3 | Six places: Luna, Earth, the Rim, Cydonia, Elysium, Hellas | the same |
| P.4 | The viewer fills the window, and a better Mars | design addendum passes the critic; four widths |
| P.5 | The place behind the card in the game | the same, for all five acts |
| P.6 | A pass over all twelve by eye, and speed | screenshots reviewed; frame rates written down |

P.1 comes first. P.2 to P.5 can then go to four agents in parallel.
