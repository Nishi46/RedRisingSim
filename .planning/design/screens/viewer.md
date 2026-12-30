# Screen design: Living World Viewer

**Date**: 2026-12-15
**Status**: approved by the design critic; waiting for your approval
**Designer**: Claude (main agent)
**Critic**: design-critic agent (round 1 NEEDS CHANGES, round 2 ACCEPT)
**Verdict**: PASSED
**AI Assets**: no (all textures procedural, all glyphs original)

Ticket 2.1 (ARCHITECTURE.md §10). Tokens: `.planning/design/system/tokens.md`. Two prototypes, both on real seed 42
data:

- `.planning/design/screens/viewer/immersive.html`: **the Worlds view**, a 3D holo-table you fly through (see
  [Immersive Worlds](#immersive-worlds-the-3d-worlds-view)). Needs a network connection for three.js (prototype only).
- `.planning/design/screens/viewer/prototype.html`: the flat map, now **the no-WebGL fallback** only, plus the other
  panels in their static form.

**Who and why:** one person (you) watching a seeded world unfold, pausing on anything surprising and asking "why did
that happen?". So the screen optimises for three things, in order: **see the state** (the map and the timeline), **ask
why** (chronicle → causes, standard or place → inspector), and **poke it** (the Hand of Fate).

**The feel:** the holo-table in the Citadel of Light. You look down on the Society the way a Gold strategist would.
The worlds hang in the dark, the houses stand as Roman standards over their seats, He-3 moves as torchship traffic,
and Mars shows the Lie: a terraformed green surface with the Reds kept in the crust beneath it.

## Canon behind the look

From WORLD_BIBLE §1, §3 and §5, checked against outside sources where the bible was silent:
- **Roman forms:** Latin names, legions, standards, houses named for gods. Commentators describe the Society as built from ancient Roman and Greek forms ([Obta myth survey](https://omc.obta.al.uw.edu.pl/myth-survey/item/865)).
- **Luna and Hyperion:** the seat of House Lune and the Society's capital. Hyperion is "the Eternal City", governed from the Citadel of Light at the end of the Via Triumphia ([Red Rising wiki: Hyperion](https://red-rising.fandom.com/wiki/Hyperion)).
- **The Lie:** Mars was terraformed generations ago while the Reds mine beneath it (bible §1).
- **He-3 route:** Lykos → the docks and refineries of Phobos → Luna (bible §1, §5).
- **The Rim:** the Moon Lords of Jupiter's and Saturn's moons, far out (bible §1).
- **Color sigils:** worn on the backs of the hands; Gold's is a dot in a winged circle ([Goodreads note](https://www.goodreads.com/notes/34873380-red-rising/86096173-elaina-mcclendon-x1f4da-x1f338/f3afd982-cc8f-48a9-8c95-893b04891439), [Red Rising wiki: Color](https://red-rising.fandom.com/wiki/Color)). The official sigil designs are someone's artwork, so **the viewer uses its own plain diamond pips instead**.
- **Ares's spiked war helmet:** an icon of the rebellion ([TV Tropes](https://tvtropes.org/pmwiki/pmwiki.php/Characters/RedRisingSolarRepublic)). The Sons get a torn red standard; no helmet art is copied.

## Layout (≥ 1440 px, the primary target)

```
┌ Timeline (64) ──────────────────────────────────────────────────────────────────────────────────────┐
│ ▲ RED RISING  seed [42 ⟳]  ⏮ ◀ [❚❚ PAUSE] ▶ ⏭  1× 4× 16×  ━━━━━━━◆━━━━━━━━    Summer 768 PCE       │
│   LIVING WORLD                                                               DCCLXVIII · S125/200   │
├ Rail (256) ─────┬ THE WORLDS · LEDGERS · THE SOCIETY · HAND OF FATE ─────────┬ Inspector (356) ──────┤
│ SPECULA         │ IMPERIUM · not to scale                                     │ INSPECTIO             │
│ Lenses ☑ ☑      │  THE CORE          MARS (cutaway: Lykos)      ⫽   THE RIM   │ ⚑ House Augustus      │
│ The Society     │  Earth · Luna ← He-3 ← Phobos ← Lykos             Saturn    │ stats + sparkline     │
│   ◆Gold         │  standards over their seats, arcs between houses           │ Why its last move     │
│   … pyramid …   │                                                             │ Ties                  │
│ ◆Red ████████   │                                                             │ Recent events         │
├─────────────────┴──────────────────────────────┬──────────────────────────────┴───────────────────────┤
│ CHRONICA · The Chronicle  (filter)              │ CAUSAE · Why did this happen?                        │
│ [SEIZED] we_01293 Summer 768 The Sons seized…   │ Seized ← Battle ← Revolt + War ← Crackdown ← Shortfall│
└─────────────────────────────────────────────────┴──────────────────────────────────────────────────────┘
```

- CSS grid: rows `64px 1fr 286px`, columns `256px 1fr 356px`, with 6 px gaps over the starfield. The bottom dock is resizable (200 px to 50% of the height); the side panels collapse to 40 px rails.
- **Center tabs:** **The Worlds** (default) · **Ledgers** (the dashboards) · **The Society** (the full Color pyramid) · **Hand of Fate** (interventions). Only the center changes; the timeline, rail, inspector and chronicle stay put.

## Regions

### Timeline
- Brand mark: an original stepped-triangle glyph with a red dot at its heart (the Society, with a Red at the bottom).
- Seed field and "new seed" (⟳). Changing the seed asks first if interventions exist ("Discard 2 interventions?").
- Transport: ⏮ start · ◀ step back · **Play/Pause** (the one gold primary button) · ▶ step · ⏭ last computed season.
- Speed: 1× / 4× / 16× seasons per tick.
- Scrubber: a gold hairline. Computed seasons glow and seasons not yet computed are faint; the knob is a gold diamond. Marks above the line show revolts (`--sons`) and house falls (white), marks below show wars (`--war`), and outlined gold diamonds show interventions. Click a mark to jump to it.
- Readout: "Summer 768 PCE" in Cinzel, with "DCCLXVIII · season 125 / 200" under it in mono.
- Keyboard: Space play/pause · ←/→ step · Shift+←/→ ±10 · Home/End first / last computed season · Esc clears the
  selection. Where each applies is in the [Keyboard map](#keyboard-map).
- Below 1360 px the bar wraps and the scrubber takes a line of its own; at 1024–1231 px the readout shares it.

### The Worlds, flat fallback (shown only without WebGL; the main view is [Immersive Worlds](#immersive-worlds-the-3d-worlds-view))
Not to scale: distances are compressed, and the gap to the Rim is marked with a break (⫽ "the Belt").

- **The Core**, left: Earth with Luna on a dashed orbit. Luna carries the Hyperion marker.
- **Mars**, centre and largest: a terraformed surface (rust with a soft green wash and a thin atmosphere) carrying Agea, Yorkton, Olympia and the Institute. A **cutaway wedge** shows banded crust, with **Lykos** deep inside. A two-line italic note tells the Lie: "Above, the green Mars the Golds made generations ago. / Below, the Reds who are told the surface is still poison."
- **Phobos** on a dashed orbit around Mars.
- **The Rim**, far right: Saturn with its ring and moons, labelled "Moon Lords · Saturn".
- **Places** are diamond markers filled with unrest heat and always ringed. A place in revolt pulses a `--sons` ring and glows.
- **Standards** stand over their seats: Augustus over Agea, Bellona over Olympia, the Sovereign over Luna, Raa over the Rim. Houses with no seat (Julii, Telemanus) stand in the high orbit above Mars, labelled "no seat". The Sons' torn standard is planted in the crust beside Lykos, labelled with what they hold and their cells elsewhere.
- **Arcs:**
  - relations: curves between standards, styled per the tokens doc
  - wars: pulsing arcs
  - holdings: faint thin lines from a standard's pole to its places
  - **He-3 lanes:** flowing dots from Lykos, up through the crust, to Phobos and on to Luna, labelled with the season's shipped volume
- **People** (lens off by default): small Color pips clustered at their place, with the leader as a larger pip at the foot of the standard. Labels appear when zoomed in.
- **Colors aren't on the map.** They live in the Society pyramid on the rail. Selecting a Color highlights the places where its people live (the `lives_in` edges).
- **Layout is fixed geography, not a force layout.**
  - Each place has map coordinates kept in the viewer (`src/viewer/graph/positions.ts`), because worlds are view data, not sim content.
  - Each standard has an anchor relative to its seat.
  - ARCHITECTURE §10.1's stable-layout requirement holds by construction: nothing moves between seasons except what changed.
  - A place without coordinates (from new content) is placed on a ring at the edge of the map.
- **Interactions:**
  - Hover shows a tooltip (name and one key number).
  - Click selects: the inspector opens, the selection's ties are highlighted and everything else dims to 25%.
  - Selecting a chronicle event haloes its places and standards with the dashed `--event` ring (data, so not gold);
    the selection keeps its two gold rings.
  - Zoom (+, −, fit) sits bottom right; scrolling zooms toward the cursor.

### Rail: Lenses and the Society
- **Lenses** (filters) in two columns: Houses, Places, Relations, Holdings, Wars, He-3 lanes, People, Kinship (`member_of`/`leads`). Together they cover §10.1's node and edge types.
- **The Society:** a stepped ziggurat of the 14 Colors, Gold at the apex and Red at the base, in three tiers (*highColors*, *midColors*, *lowColors*) of growing width. Each step shows its pip, name and population share, with a translucent fill for population (log scale, since Red dwarfs Gold). Click a step to select that Color.
- **Legend:** the unrest scale with the riot and revolt thresholds, the arc styles and the He-3 lane.

### Inspector (*Inspectio*)
- **Header:** the house's standard (or a place's diamond, or a person's pip), its name in Cinzel, a one-line role ("ArchGovernor of Mars · seat Agea"), and badges for kind, temperament and state (at war / in revolt / fallen).
- **Stats:** label and mono value, with a sparkline of the main metric over the whole history and a gold dot at the current season.
- **Why its last move** (factions): the chosen action as a sentence with its utility, the runners-up as bars (the winner's bar glows gold), and the inputs that drove it. This answers the milestone's "clicking any faction shows why".
- **Ties:** at war with, facing revolt by, controls, ally and rival, leader. Each one is clickable.
- **Recent events:** the last five, each clickable.

### Chronicle (*Chronica*) and Why (*Causae*)
- **Chronicle:** a virtualised list, newest first.
  - Each row has an outlined **event tag** whose text names the type (SEIZED, BATTLE, WAR, REVOLT, QUOTA, HAND OF FATE…), then the `we_id`, the season and the text.
  - Filters: entity (follows the selection; clear it with ✕), type and text search.
- **Why:**
  - A one-line chain in gold mono at the top ("Seized ← Battle ← Revolt + War on the Rim ← Crackdown ← Shortfall").
  - Below it, the indented cause tree on a gold lineage line. Every row is clickable.
  - A repeated cause shows "(see above)" and isn't expanded again.
  - The depth limit is 12, with a "show deeper" link.

### Ledgers tab (the dashboards)
A 2×2 grid of charts on glass. Each has a gold cursor line at the current season, and clicking a chart scrubs to that season.
- House power over time: switch between power, wealth and military. There's one line per house, drawn in its temperament style, and a fallen house's line ends with a lowered-standard mark.
- The unrest heatmap: places × seasons, on the heat scale.
- He-3 produced, shipped and quota: He-3 lines, with the shortfall shaded in `--war`.
- The Sons' strength: cells and power.

### The Society tab
The rail's pyramid at full size. Each step shows its population, where those people live (a mini bar per place) and a trend sparkline. A toggle switches between log and linear scale. It follows the timeline cursor.

### Hand of Fate tab (interventions)
Named after the intervention event's own text, "A hand from outside the story".
- One form per kind: set the quota, strike a person dead, force a war, change a house's temperament, set oppression. Each has entity pickers and "at season [current]".
- Below the forms, the list of scheduled interventions, each removable with ✕.
- Applying one drops an outlined gold diamond on the scrubber and recomputes the history after it. The chronicle shows it with a HAND OF FATE tag, and it appears as a root in cause trees.

## Immersive Worlds (the 3D Worlds view)

The Worlds tab is a 3D holo-table: the solar system floats in the dark under the same glass panels, and **exploring
space is how you explore the simulation**. Click a world and the camera flies to it; click a place and you drop to it;
Esc always backs out. Every body, place, standard and torchship shows the season under the timeline cursor, and
anything you click still answers "why?".

### Why camera stops, not free flight
Free six-axis flight gets people lost, and a lost camera can't answer "why". So the camera only ever rests at one of a
few **stops**, and moves between them on an animated flight. At the World stop you can orbit and zoom within limits,
which is enough freedom to look around a planet without ever losing it.

```
System ──click a world──▶ World ──click a place──▶ Place
  ▲   ◀────── Esc ───────   ▲   ◀────── Esc ──────  │
  └──────────── H, ⌂ System, or the "Sol" crumb ────┘
Frame: a chronicle event whose places and houses span worlds frames all of them at once (Esc returns to System).
```

### The stops
| Stop | Camera | What you see | Labels |
|---|---|---|---|
| **System** | Fixed, three-quarter view from above the ecliptic, fitted so the Sun's disc, Saturn's ring and every standard sit inside the cell with a 6% margin | The Sun (glow, far left), the Core (Earth, Luna on a dashed orbit), Mars and Phobos centre and largest, the Belt as a scatter of rocks, the Rim (Saturn, rings, three moons) far right. Not to scale: distances are compressed. Standards at 60% size in an arc above each world. War arcs between standards. Torchships moving along the He-3 lane. Place markers are hidden here (they're read at the World stop) unless an event highlights them. | World names in Cinzel, plus the He-3 volume on the lane. Standards show their letter only; their names appear at the World stop or when an event highlights them. |
| **World** (Earth, Luna, Mars, the Rim) | Fitted to the world, its moons and its standards with an 8% margin; then orbits: drag to rotate, scroll to zoom from 1.6× its radius out to 1.6× the fitted distance, no pan | The world's surface; its places as diamond markers at fixed latitude and longitude; its moons and stations (Phobos from Mars, Luna from Earth); its standards, tethered by faint lines to the places they hold | Place names with their sub-line (*Valles Marineris*, *beneath the crust*); standard names; "no seat" under a landless house |
| **Place** | Fixed close view of one place | The place and its surroundings; the inspector opens on it. War arcs step back so the place reads cleanly. | The place, plus its neighbours on the same world |
| **Frame** | Fitted to every place and standard an event refs, with a 14% margin for their labels | All of them, wherever they are, with dashed `--event` halos; standards at 60% size | Only the haloed names, without sub-lines |

**Signature moment: the Lykos cutaway.** Arriving at Lykos peels a 42° wedge out of Mars:
- the two cut faces show the crust in bands, with a thin green skin on top (the terraformed surface) and the
  mine's glowing tunnels about two-thirds of the way down;
- the Lykos marker sinks into the cut and a red glow breathes around it;
- after the camera settles, a glass card fades in: *"Above, the green Mars the Golds made generations ago. / Below, the
  Reds who are told the surface is still poison."* (the second line in `--sons`).

Places whose ground the wedge removes (Agea, Yorkton, the Institute) are hidden while it is open.

Leaving Lykos closes the wedge. No other place has a cutaway, so the moment stays special.

### Layout is view data
- Bodies have fixed positions and radii; places have a latitude and longitude on their body
  (`src/viewer/scene/layout.ts`, which replaces the planned `graph/positions.ts`).
- **Standards** stand in an arc above their world: houses with a seat in the middle, landless houses (only Mars has
  them) at the ends, each tethered to its holdings. The Sons' torn standard stands off Mars's western limb (below Mars at the System stop, clear of Luna) at the
  equator, tethered down to what they hold: low enough to read as "below", clear of the dock at every stop. A
  standard's world is its seat's world; a landless house stands over Mars.
- A place with no coordinates (new content) goes on a fallback ring below Mars, so it still shows and can be clicked.
- Nothing moves between seasons except what changed, so ARCHITECTURE §10.1's stable-layout rule holds by construction.
- Standards, rings, halos and torchships keep a **constant size on screen** at every stop. Standards grow with power.
- The panels cover the edges of the canvas, so the camera's optical centre is shifted onto the unobstructed centre
  cell, and each stop is **fitted** to its subject inside that cell (one helper for System, World and Frame). The
  scene is drawn only inside the cell, so worlds and arcs stop at its edge instead of running under the glass.
- **Labels** sit on a 70% glass plate (`--label-plate`), at least 6 px clear of their mark. Each tries below, above,
  right and left of its mark and takes the first slot that hits no other label, marker, banner, the breadcrumb, the
  view buttons or the Lie card, and stays inside the cell. A label with no free slot becomes a ghost: invisible but
  still in the Tab and arrow order, and shown when focused. Selected and event-highlighted labels place first. A place
  label hides when its place is on the far side of its world or within ~10° of the limb, unless it's highlighted.
  A world's label sits below its disc (Saturn's below its ring).

### Encodings (all from tokens.md)
| Thing | Encoding |
|---|---|
| Place | Diamond filled by unrest heat; a `--ring` ring always; a pulsing `--sons` ring when in revolt |
| Standard | Swallowtail banner, border by temperament (martial solid red, mercantile dashed silver, pious double white, cunning dotted violet), house initial in Cinzel; the Sons get a torn red banner; a fallen house's standard is lowered as tokens.md says (35% opacity, tilted 20°, name struck through) and stays selectable |
| War | Pulsing `--war` arc between two standards, drawn in screen pixels: 3 px at System and Frame, 2 px at World and Place, so it never swells as the camera closes in; a revolt is the same in `--sons` |
| Relations | Only for the selected house, \|value\| ≥ 25: allies as solid `--ally` curves, hostiles as dashed `--war` curves, 1.5 px plus 1 px per 100 of \|value\| (never thinner than 1.5 px) |
| Holdings | Faint `--text-muted` tether from a standard to each place it controls |
| He-3 | A `--he3` lane Lykos → up through the crust → Phobos → Luna; torchship lights move along it, their number scaled by the season's shipped volume |
| Selection | Two gold rings on the selected thing; its label turns `--accent` with a gold outline. Selection is interactive state, so gold is allowed. |
| Event highlight | A dashed `--event` ring on every place and standard a picked chronicle event refs, and an `--event` outline on their labels. This is data, so never gold; a thing that is both selected and referenced shows the gold rings only. |
| Scene light and sky | `--scene-sun`, `--scene-ambient`, `--scene-fill`, the starfield in `--text`, the Belt and orbits in `--text-faint` (tokens.md § Scene). |

### Transitions
| Move | Motion |
|---|---|
| Fly between stops | 1.5 s plus up to 0.9 s more for long flights, ease-in-out cubic, on an arc that lifts the camera by 18% of the distance so it never passes through a world |
| Lykos wedge | Opens over about a second as the camera arrives; the Lie card fades in 0.9 s later |
| Orbiting | Damped |
| Season change while playing | **The camera never moves.** Heat, rings, arcs, tethers, torchship counts and standards update in place. |
| Ambient | War arcs pulse, revolt rings pulse, torchships drift along the lane |
| `prefers-reduced-motion` | Every flight is a cut, the wedge opens instantly, the Lie card shows at once; no pulsing, no drift (torchships sit still at fixed points on the lane). Halo and ring changes are always instant. The setting is read **live**: turning it on mid-flight ends the flight as a cut. |

### What drives it
The scene reads only what the other panels read: `buildGraph(state, filters)` for nodes and edges (control, wars,
relations, He-3 flows), `describeEntity` / `connections` / `explainDecision` for the inspector, and `filterChronicle` /
`eventEntities` / `traceCauses` for the chronicle and Why. There is no second data path. The camera stop is view state
in the store, next to the selection, so "select" and "fly" are one action:
- select in the scene → the inspector opens;
- select anywhere else (an inspector tie, a chronicle row, a cause-tree node) → the camera flies to it;
- select a chronicle event → `eventEntities` gives the event halos; if they span more than one world, the Frame stop.

### Interactions
- **Hover:** tooltip with the name and one key number (unrest for a place, power for a house).
- **Click:** a world flies to its World stop. A place selects it and dives (to the world first if you're at System). A
  standard selects the house and shows its relations. A drag is never a click.
- **Breadcrumb** top left of the view: `Sol › Mars › Lykos`. Every crumb but the last is a button. A framed event shows
  `Sol › Battle · 2 worlds`.
- **⌂ System** and **⛶ cinematic** buttons bottom right of the view.
- **Lenses** on the rail: house standards, places, wars and revolts, He-3 lanes, relations of the selection.
- **Cinematic mode (F):** the rail, inspector and dock go away; the timeline shrinks to play and the season readout;
  the view takes the whole window and the camera re-frames. F again brings the panels back.

### Keyboard map
**Scope.** The view's keys (←/→, H, F, Esc-goes-up) act only while focus is inside the Worlds view, or on nothing (the
page body). The season keys (Space, Shift+←/→, Home/End) act there and on the timeline. None of them fires in a text field, a select, a dialog (the Hand of Fate) or another panel, and never with
Ctrl, ⌘ or Alt held. Backspace does nothing in the view: it's too easy to hit while typing elsewhere.

| Key | Action |
|---|---|
| Tab / Shift+Tab | Move through everything; inside the view, every visible label (labels are real buttons), in the arrow order below |
| ← / → | Next / previous label at this stop, wrapping. Order: worlds from the Sun outward (Earth, Luna, Mars, the Rim), then places by world and north to south, then standards left to right. Ghost labels are included. |
| Enter / Space | Activate the focused label: fly to a world, dive to a place, select a house |
| Esc | Closes the innermost thing first: an open dialog or drawer, then the tooltip. Only if nothing is open, and focus is in the view, it goes up one stop (Place → World → System; Frame → System). |
| H | Home: the System stop |
| F | Cinematic mode on/off |
| Space | Play / pause, unless a button has focus: then it presses that button |
| Shift+← / Shift+→ | Back / on ten seasons |
| Home / End | The first season / the last computed one |
| ← / → on the timeline | Back / on a season. In the Worlds view they walk the labels instead; on another tab with nothing focused they step seasons |
| Esc at the System stop | Nothing left to back out of: clears the selection |

**Focus after a stop change.** A keyboard move keeps focus with its subject: diving to a place focuses that place's
label; Enter on a world focuses its first label; Esc from a place focuses that place's label at the World stop, and
Esc from a world focuses that world's label at System. A mouse move doesn't move focus. The focus ring is the 2 px
gold outline from the tokens, and focusing a label shows its tooltip.

**Screen readers.** Each label has an accessible name in a fixed format:
- world: "Mars, world, 6 places"
- place: "Lykos, place, unrest 100, in revolt, held by House Augustus"
- standard: "House Augustus, standard, cunning, power 53, at war"

The view has `aria-describedby` with the key help, and a polite `role="status"` region announces every stop change:
"The system. 4 worlds, 7 standards." or "Mars. 6 places, 5 standards." The He-3 note is decoration (`aria-hidden`);
its number is in the Ledgers.

**Panels scroll inside themselves.** The inspector, the chronicle and the Why panel each scroll on their own; the page
never scrolls. While more content sits below, the panel's bottom 28 px fade out (a mask), and the fade goes when you
reach the end. Long cause-tree lines wrap inside their indent instead of running off the edge.

### Immersive states
| State | Design |
|---|---|
| Default | Seed 42 at season 0, System stop, nothing selected |
| Loading | While the 3D chunk and textures load: the glass card "Charting the Society… / Building the worlds for Spring 737." covers only the Worlds cell. The timeline, rail, inspector and chronicle around it already work. |
| 3D chunk fails to load | In the Worlds cell, an alert card: "The worlds didn't load / The 3D view failed to download. The rest of the viewer works as usual." with **Try again** (primary) and **Use the flat map**. |
| Empty seed (season 0) | The full system with every place calm, no war arcs, no revolt rings; Chronicle says "The year is 737 PCE. Press Play." |
| Selection | Two gold rings and a gold label; the inspector fills; a selected house also draws its relations |
| Event picked | Dashed `--event` rings and outlined labels on everything it refs; the camera dives or frames (see What drives it); the selection is unchanged |
| Playing | The scene updates every season without moving the camera; a selection stays selected and keeps its halo |
| Revolt | The place's ring pulses `--sons`; a `--sons` arc from the Sons' standard to the house it rose against; Lykos also glows in the cutaway |
| War | A pulsing `--war` arc between the two standards; both show "at war" in the inspector |
| House fallen | Its standard is lowered (35% opacity, tilted 20°, name struck through) where it stood, so nothing jumps; its tethers and arcs go and its places re-tether to the throne. If it was selected it **stays selected**: the gold rings stay, and the inspector shows "Fell in Winter 770" over its history. If a Frame stop includes it, the frame keeps it and doesn't refit. It's still selectable and in the arrow order. |
| Reduced motion | Cuts instead of flights; no ambient motion; read live (see Transitions) |
| No WebGL | Detected on start: the whole shell is unchanged, and the Worlds cell shows the flat map instead of the 3D view, with the same selection (gold rings), event halos (dashed `--event`), lenses and click-to-select. A one-line note at its top says why: "Flat map: this browser can't draw the 3D view. Selection, the chronicle and the inspector work as usual." Camera moves become breadcrumb changes only. |
| Context lost mid-session | Same as No WebGL, keeping the current selection |

### Responsive (Immersive)
At 1024–1439 px the inspector becomes a drawer, so the view gets the width. Below 1024 px the view still works (tap =
click, one-finger drag orbits, pinch zooms), and the panels become sheets. As for the rest of the viewer, this is a
fallback, not a designed layout.

### Performance budget
- 60 fps at 1440p on a laptop GPU. About 60 draw calls at seed 42: six bodies plus three Rim moons, nine place
  markers and nine place rings, seven standards, seven tethers, two war or revolt arcs (up to five relation arcs for a
  selected house), one star `Points`, one Belt `Points`, about 14 torchship sprites, up to eight halos, two cutaway caps.
- Label placement is one pass per frame over about 25 labels; label sizes are measured once and cached.
- Textures are procedural and made once at load (Mars 1024×512, the others smaller). The production build may bake
  them to images at build time if startup is slow.
- The 3D code (three, react-three-fiber, drei and the scene) is a lazy chunk, loaded only when the Worlds tab opens.
- Labels are DOM buttons projected once a frame, hidden when they're behind their world or off-screen.

### The prototype
`immersive.html` opens on the System stop with real Summer 768 data (season 125: the Sons in revolt at Lykos, Augustus
at war with the Rim). Its URL hash sets the state for review:
`#stop=system|earth|luna|mars|saturn|<placeId>&select=<id>&event=<eventId>&instant=1&cinematic=1&nowebgl=1&loading=1&chunkfail=1`.

| Try | What it shows |
|---|---|
| Click Mars, then Lykos | System → Mars → the Lykos cutaway and the Lie card; the breadcrumb follows; Esc backs out |
| Click Augustus's standard at the Mars stop | The inspector fills with its stats, its last decision with alternatives, ties and recent events; its relations are drawn |
| Click a tie in the inspector | The camera flies to that house or place |
| Click "we_01278" in the chronicle | The Why panel shows its cause tree; the Sons, Augustus, Lykos, Raa and the Rim get dashed event halos and the camera frames Mars and Saturn together |
| Tab into the view, then ←/→, Enter, Esc | Labels in arrow order; Enter dives and keeps focus on the subject; Esc goes back up; the stop is announced |
| `#nowebgl=1&select=fac_augustus&event=we_01278` | The shell with the flat map in the Worlds cell: Augustus in gold, the event's refs dashed |
| `#loading=1`, `#chunkfail=1` | The loading card and the load-failure card, each inside the Worlds cell only |

Prototype-only shortcuts: three.js comes from a CDN, the timeline doesn't advance (Play only toggles), and Hyperion
sits on Luna as one place, as in the sim.

## States

| State | Design |
|---|---|
| Default | Seed 42 at season 0, paused, the map drawn, the inspector hint shown |
| Computing | Scrubbing to an uncomputed season, or replaying after an intervention, shows a thin gold progress line under the timeline and "Computing season 214…". Controls stay usable. The first load is instant (newGame). |
| Empty | Inspector: "Select a standard, a place or a world to see what it is and what it's tied to." Chronicle with no matches: "No events match. Clear filters." Why, with nothing selected: "Pick a chronicle entry to see why it happened." Season 0 chronicle: "The year is 737 PCE. Press Play." |
| Error | If the engine throws, playback stops and a `--war` banner says "The world crashed at season N (seed S)". It offers **Copy repro** (seed, season and interventions as JSON) and **Go back one season**. |
| Success | Intervention applied: a toast says "Nero au Augustus struck dead at Spring 739 · history recomputed". |
| Edge cases | A fallen house's standard is lowered and stays selectable. A leaderless house shows "Leaderless" in the inspector. With the People lens on (97 pips), labels stay hidden until you zoom in. Long names are truncated, with the full name in the tooltip. At the 500-season cap, Play is disabled and a tooltip explains why. A house with no seat stands in Mars's high orbit. |

## Responsive

This is a desktop analysis tool; the primary target is ≥ 1440 px.

| Width | Behaviour |
|---|---|
| ≥ 1440 | The full layout above |
| 1024–1439 | The inspector becomes a drawer from the right; the rail collapses to its pyramid icon |
| < 1024 (768, 375) | Single column: timeline (wrapping), map, then chronicle. The inspector is a bottom sheet. Usable for reading, not optimised. |

Mobile is supported only as a fallback, not designed for. Getting the 375 px layout right would cost real time for a
tool you'll use at a desk; say if you want it.

## Accessibility
- **Contrast:** all text is ≥ 4.5:1 on glass. Graphics are ≥ 3:1, except the Obsidian, Brown and Red pips, which are always ringed and labelled. Planets are decoration and carry text labels.
- **Keyboard:** every control is reachable in visual order. Map entities can also be reached through the inspector's ties, the pyramid and a "find" search (⌘K). The focus ring is a visible 2 px gold outline.
- **Colour is never the only signal:** hostile arcs are dashed, temperament shows in border pattern, Colors are named, event types are written on their tags, and wars and revolts are labelled in the inspector.
- **`prefers-reduced-motion`:** no pulsing arcs, no flowing lanes, no animated zoom, and camera flights become cuts.
- **Screen readers:** icon buttons have aria-labels, and a live region announces the season on step and play ("Summer 768"). Latin eyebrows are `aria-hidden`; the English titles are the accessible names.

## Your game in the viewer (addendum)

A saved game opens as a history, so you can watch your own run and see what your orders did to the world. The save's
choices are replayed from its seed; nothing is guessed, and a run whose cards have changed since is refused.

- **Open:** an **Open** button beside the seed field shows a small panel: **Your games** (autosave and slots that hold a
  game, each a full-width button with "Winter 743 · Darrow of Lykos · Act III" and when it was saved), then **Open a
  file…**. With no games: "No saved games in this browser." An error is one line in the same panel, in `--war`, and the
  panel stays open. While the run is replayed the buttons are disabled and the line reads "Replaying your game…".
- **From the game:** the end screen's **Watch this world go on** opens the run itself at its last season.
- **The run strip** sits above the timeline, where the crash banner goes (both can show; the crash comes first). It is a
  glass bar with a gold hairline, never `--war`: "**Darrow of Lykos** · Spring 737 to Winter 743", then what the season
  on the timeline is: "Your story is marked YOU." up to your last season, and after it "Your game stopped before this
  season. The world goes on without you." Two buttons: **Your last season** (only when you're not on it) and **See it without you**,
  which closes the game and shows the same season of the same seed as if you had never lived.
- **The timeline** of a run ends ten years after its last season, so your seasons fill most of the line.
- **YOU and FROM YOU:** in the Chronicle and the Why tree a row starts with a small outlined mono tag in
  `--event`: it marks data, so it isn't gold. **YOU** is an entry
  one of your cards wrote; **FROM YOU** is a world event that has one of those among its causes, at any depth. The words
  carry it, not the colour. A **Yours** toggle by the filters shows only these rows; early in a
  game there may be none: "Nothing of yours is in the chronicle yet." It says your story, not your orders: a death your
  card brought is yours too, though you didn't wish it.
- **On the scrubber** your entries are filled `--event` circles in the interventions' lane, merged like the other marks.
- **Hand of Fate** works from your last season on. Before it the season field says "Your game runs to Winter 743. Choose
  a season from 24 on."
- **Address bar:** `?run=auto&seed=7&turn=24`. If that slot is empty, or the game was opened from a file, a reload shows the seed
  on its own and a strip says why.
- **Focus:** the panel closes when focus leaves it. The strip's buttons go away when used, so focus moves to the season
  slider. If there are interventions, the strip says they go too when you leave.
- **States:** no saves, unreadable save (left out of the list), replaying, refused ("This game was played with older
  cards, so its history can't be rebuilt."), run open, past the run's end, link to a missing game.
- **Narrow:** the strip wraps, and below 1024 px the panel hangs from the whole timeline, edge to edge; buttons are 44 px tall below 1024 px, as everywhere. The marks
  on the scrubber stay small: the lanes have no room, and the slider, 44 px tall, reaches every season they do.

## The books (addendum: canon mode, ticket C.3)

A world can follow the books: the engine nudges it toward the novels' story, and never scripts it
(`docs/CANON_MODE.md`). The viewer adds two things: a **switch** that says which kind of world this is, and a **list**
of what happens in the books with what became of each in this world. The job is comparison: one seed, two histories,
one list. No book-cover art, no canon sigils, no new tokens.

### The switch: "Follow the books"
- **Where:** in the seed control, because seed and switch together say which world this is. From 1360 px,
  where the timeline is one line, it sits **under** the seed field, inside the bar's 64 px (field 30 px, switch 24 px),
  so the scrubber loses no width. Below that the bar wraps and has width to spare, so the switch sits **beside** the
  field and the bar grows no taller, which would cost the 3D view its labels. Below 1024 px it is 44 px tall.
- **Look:** a 28 × 14 px track with a square 10 px knob (cut stone, not a pill: 2 px radius), then the words in 12 px
  Plex Sans (Small). Off: outline and filled knob in `--text-muted`, knob on the left, words in `--text-muted`. On:
  outline and filled knob in `--accent`, knob on the right, words in `--text`. It is a control, so gold is allowed. The
  knob's place tells the state without colour.
- **What it does:** makes a new world from the **same seed**, and puts you on the **same season** of it, as "See it
  without you" does, so flipping it back and forth compares the two histories. The tab, lenses and cinematic mode
  stay; the selection and the picked event are cleared, the camera goes home and playback pauses, as with any new
  world. A new seed keeps the switch.
- **It always shows the world on screen.** There is no "set but not applied" state. While the question below is open
  it stays where it was.
- **Interventions:** the seed control's own question, "Discard 2 interventions?", with **Discard, follow the books** (or
  **Discard, stop following**) and **Keep**. Keep has the focus. Either answer returns focus to the control that asked.
- **Where there is no switch, words say it:** "Following the books" or "Not following the books", in Small
  `--text-muted`, plainly not a control. In a played game they stand in the switch's place by the seed field; in
  cinematic mode, which hides the seed control, beside the readout.
- **Tooltip and description:** "Makes this seed's world again, nudged toward the novels".
- **Address bar:** `canon=1`, only when on, and `tab=books` for the list. The link to a played game in canon mode has
  `canon=1` too, so if the save is gone the reload shows the right kind of world. **Copy repro** has `"canon": true`, only when on.

### The list: "The books so far"
- **Where:** a fifth tab, **Books**, after Hand of Fate. Fifteen beats with their events need the centre cell's
  room, and the dock under it, with the Chronicle and Why, is where an event opens. The panel is laid out like the
  other tabs', but its scroll area starts below the tab row, so rows never pass under the tabs, and its scroll area takes focus, so the keyboard
  can scroll it when no beat has an event yet.
- **The tab row** must stay clear of the breadcrumb: at 1440 px the cell is 824 px, so from there tabs have 8 px side
  padding instead of 12, about 500 px in all, which leaves the longest crumbs ("Sol › War declared · 2 worlds") room. At
  1024–1231 px they have 6 px and sit flush right, because the scene's labels keep clear of the tab row and House
  Bellona's name at Mars would lose its place.
- **Heading:** eyebrow *Libri*, title "The books so far", then one sentence for the kind of world and one for the
  tally (see States).
- **Rows,** in the books' order, one per beat, divided by hairlines. Two columns: the status (mark and words, 168 px),
  then the beat's title in Body `--text`. A beat that came opens up: under its title is one line for each event
  that brought it, "`Autumn 737` Eo of Lykos sang a forbidden song…", drawn like a row of the Why tree and pressed
  like one. The event's own words show *how* it came, which is the point of "another way". A beat that hasn't come is one
  quiet line, so fifteen rows read as a story filling in, not as a table. In a played game an event line carries its
  YOU or FROM YOU tag. A beat with two deaths, of which the world had already brought one by itself, shows only the
  event that completed it: that is what the engine reports.
- **On a free world every beat that came is "another way":** nothing pushed it, so even when it looks like the book it
  is the world's own. The sentence at the top says so.
- **Status is always in words,** with a mark of its own shape. None is gold (it's data), and none is red or green: a
  missed beat isn't an error.

| Status | Words | Mark (10 px) | Colour |
|---|---|---|---|
| happened | Happened | filled diamond | `--text` |
| otherwise | Happened another way | diamond, left half filled | `--text` |
| missed | Missed | a cross | `--text-muted`, title too |
| waiting | Still to come | hollow diamond | `--text-faint`, title `--text-muted` |
| yours | Your story covers it | filled circle, as on the scrubber | `--text-muted`, title too |

- **Pressing an event** picks it, as a Chronicle row does: the Why panel explains it, the Chronicle marks it, and the
  picked line has the same gold inset as a picked Chronicle row, with `aria-current`. You stay on the tab, and from 1024 px focus stays on the line. Below 1024 px the Why panel is
  under the fold, so focus moves to its heading, which scrolls it into view (at once, never animated) and has it read
  out. While the Books tab is open that panel then has a 44 px **Back to the books** button, which returns to the line
  that is still picked, or to the list if it no longer shows it.
- **Why says when the books had a hand.** For a picked event that a beat pushed, the Why panel adds one line under the
  chain, 12.5 px `--text`: "The books had a hand in this: Eo is hanged for her song." With no causes, that line stands
  in place of "A root event…".
- **It follows the timeline.** The list is read from the season on screen: scrub back and later beats are still to
  come again, even if they are already computed. It never gives a date for something that hasn't come.

### States
| State | Kind of world | Tally |
|---|---|---|
| Follows the books | "This world follows the books. It is nudged, not scripted: a beat can come late, differently, or never." | "2 of 15 came · 1 missed · 12 still to come" |
| Free world | "This world isn't following the books. Whatever came here, it reached by itself, so it counts as another way." | the same |
| Nothing yet (nothing came, nothing missed) | as above | "Nothing from the books yet." and, at season 0, "Press Play." |
| All settled (nothing still to come) | as above | "11 of 15 came · 4 missed. That is the whole list; the world goes on." It claims nothing about the novels' end, since the list may be shorter than they are. |
| Played game | "Your game isn't following the books." or, once games can (C.4), "Your game follows the books." | With all fifteen beats, six run in games and nine are the player's: "2 of 6 came · 1 missed · 3 still to come · 9 in your story". Today all five are the player's: "5 in your story". With beats that run but none come or missed: "Nothing from the books yet. 9 in your story." |
| Content without beats | no switch | "There are no books to compare this world with." (tests only; canon always has them) |

"Came" counts both ways of happening; the rows say which. Parts at zero are left out. **A played game has no switch:** its
world is already lived. "See it without you" keeps the game's kind of world. A crash leaves the list at the last good
season; the banner is unchanged.

### Widths
| Width | Switch | List |
|---|---|---|
| 1440 | Under the seed field, in the 64 px bar | Status and title columns; scrolls inside the cell. The inspector and rail stay. Tabs: 8 px side padding |
| 1024 | Beside the seed field; the bar is as tall as before | The same, wider |
| 768 | Beside the seed field, 44 px | Two columns; event lines 44 px tall or more, text wraps |
| 375 | The same | One column: status above title. Tabs: 11 px, no side padding below 640 px, wrapping onto two lines, five across |

No width scrolls sideways. Event lines wrap and are never cut off.

### Keyboard and screen readers
- The switch is a real button with `role="switch"` and `aria-checked`, after "New seed" in the Tab order. Space and
  Enter flip it, and focus stays on it. Space there never plays the timeline. Esc in the question means Keep.
- The list is an ordered list named "The books so far"; each item reads status, title, then its events. The
  scroll area and the events are the only Tab stops. Marks are `aria-hidden`; the words carry them.
- The tally is a polite `role="status"`, so while the tab is open a beat that lands is announced, and seasons in
  which nothing changes are not.
- The focus ring is the usual 2 px gold outline.

### Reduced motion
The knob's 150 ms slide is dropped by the global rule. Nothing in the list moves, pulses or fades in either setting.

## Two worlds: the Compare tab (tickets W.1, W.2)

**Status:** accepted by the design critic in round 2 (round 1: NEEDS CHANGES). Outline: `docs/COMPARE_WORLDS.md`.

One seed, two histories, on the same season. The job: *where did they part, and what is different now?* No new tokens.

### Which two
| Comparison | Offered when | This world | The other |
|---|---|---|---|
| Books | no played game is open | "Free world" or "Follows the books" | the other of the two |
| You | a played game is open | "Your game" | "Without you" |
| Your hand | there are interventions | "With your interventions" | "Untouched" |

- One comparison: the sides are only named. Two: a pair of buttons with `aria-pressed` chooses, the player's own life first, then their interventions, then the books.
- Only one thing ever differs: interventions stay in both worlds when the books or the player are being compared.
- **Put the other on screen** makes the other world the one the whole viewer shows, on the same season. It is a plain
  button, offered only without interventions, because swapping would throw them away. In a played game it says **See it
  without you**, as the strip does, since there is no way back to the game from there; the focus goes to the panel.
- A game still being played keeps its secret here too, on both sides.

### The panel
Laid out like Books: eyebrow *Comparatio*, title "Two worlds of seed 42", a sentence, then the tally in mono: "Parted in
Autumn 737 · differ: 4 of 12 places, 3 of 7 powers · 27 people alive in only one".

1. **Where they part.** The season, then what happened in each world that didn't in the other. If only one side has
   something, the other says "Nothing the other world doesn't have." **Go to Autumn 737** is the way there by touch.
2. **The map.** All places in id order. A place in the same hands in both is one quiet line, "House Augustus in both"; one
   that differs shows both holders in `--text`. So difference is told by words and shape, never colour alone.
3. **The powers.** The same rows with each one's head, "since Winter 742" when the seat has changed, or "Fallen".
4. **The living and the dead.** Named people alive in one world and dead in the other; generated ones and children
   born since as a number (a child's id is only its number in its own world, so children are told apart by name too).
5. **The news of last season.** What only one world had, and how much was the same.

- **Pressing an event of the world on screen** picks it, exactly as on the Books tab, with the same way back in small
  windows. Events of the other world are plain text: its causes aren't on screen.
- **Timeline:** while the tab is open a forked mark, `--event`, stands in the top lane where the worlds part. Its label is
  "The two worlds part, Autumn 737: …", and a click goes there.

### States
| State | What shows |
|---|---|
| Not parted yet | "Not parted yet. So far these two are the same, event for event." and, at season 0, "Press Play." The lists stay away: they would only say "in both" |
| Parted, little changed | the lists, mostly quiet lines |
| The other world broke | "The other world broke at Spring 741, so it can't be compared from that season on: *message*", in `--war`, as an alert |
| Nothing to compare with (content without books) | "There is no other world to hold this one against." (tests only) |

### Widths
From 1024 px three columns: name (168 px), this world, the other, with the sides named once in a heading that stays at the
top. Below that each row stacks, name then the two sides, each with its side's name in front: row by row, never world by
world. Event lines are at least 44 px tall there. Six tabs: padding 4 px and 0.06em tracking from 1440 px, so the longest
breadcrumb still fits; at 1024–1231 px 4 px and 0.02em, no wider than the five were, so House Bellona's name at Mars keeps its place; and two rows of three below 640 px.

### Keyboard and screen readers
A region named "Two worlds", the scroll area takes focus, `h3` for each part, lists for rows. Each side is read with its name.
Which two worlds these are is a polite status, so choosing or swapping is announced;
nothing else is, because the numbers change nearly every season. If the focused line goes with its season, the focus moves to the panel. No motion.

## Out of scope for Phase 2
- Compare two different seeds: they differ everywhere from the first day
- Saving and loading (§11); opening a game's save came later, see the addendum above
- Any game-layer UI
- Real planetary positions, or orbits that move over time: the map is a fixed diagram
- Free camera flight: the Worlds view uses camera stops
