# Design tokens: Living World Viewer

Ticket 2.1. Theme: **the holo-table of the Citadel of Light.** You look down at the Society the way a Gold
strategist would: worlds in the dark, dark-glass panels edged in gold, Roman inscription type, and the 14 Colors kept
for the people and places of the world. Once approved these become CSS variables in `src/viewer/theme/tokens.css` and
are binding for every viewer panel.

**Canon it draws on** (WORLD_BIBLE §1, §3, §5; sources in the screen doc): the Society's Roman forms (Latin names,
legions, standards, houses named for the gods), Luna and Hyperion as the seat of power, terraformed Mars with the Reds
kept beneath the crust (the Lie), He-3 shipped up through Phobos, the Rim far out at Saturn, and Color sigils worn on
the backs of the hands. **What it doesn't copy:** the official sigil designs and book-cover art. Every glyph here is
original.

Contrast ratios were computed (WCAG 2.1 relative luminance) against the glass as it renders, `--glass` composited on
`--space` (= `#0F0E0D`), where nearly all content sits.

## Space and surfaces

| Role | Token | Value | Usage |
|---|---|---|---|
| Space | `--space` | `#06070B` | App background, with a fixed starfield and a faint rust glow (Mars) |
| Glass | `--glass` | `rgb(16 15 13 / 0.86)` + 6 px backdrop blur | Every panel; the space behind shows faintly through (the 3D scene itself is drawn only inside the Worlds cell) |
| Label plate | `--label-plate` | `rgb(16 15 13 / 0.7)` | Behind every label in the 3D view, so text never sits straight on a planet or a glow |
| Glass raised | `--glass-raised` | `#1A1814` | Buttons, inputs, standards' cloth |
| Hairline | `--hairline` | `rgb(212 175 55 / 0.22)` | Panel borders, dividers, the scrubber track |
| Hairline strong | `--hairline-strong` | `rgb(212 175 55 / 0.55)` | Bracketed panel corners, hover borders |

Panels have a 2 px radius (cut stone, not pills), a gold hairline border and two bracketed corners (top-left and
bottom-right). There are 6 px gaps between panels, so the starfield runs between them.

## Text and signal colours

| Role | Token | Value | Usage | Contrast on glass |
|---|---|---|---|---|
| Text | `--text` | `#EEE7D6` | Body text, numbers | 15.6 |
| Text muted | `--text-muted` | `#ADA48E` | Labels, secondary text | 7.8 |
| Text faint | `--text-faint` | `#968D78` | Season stamps, eyebrows, map notes | 5.9 |
| Accent (gold) | `--accent` | `#D4AF37` | Primary button, selection, focus ring, timeline knob, chart cursor | 9.2 |
| Accent hover | `--accent-hover` | `#E6C453` | Primary button hover | — |
| He-3 | `--he3` | `#8FD3E8` | He-3 lanes (torchship traffic), quota tags, the He-3 chart | 11.6 |
| War | `--war` | `#EE6A5F` | War arcs, battle and war tags, errors, martial standards | 6.3 |
| Sons | `--sons` | `#E0483A` | The Sons of Ares, revolts, seizures | 4.7 |
| Ally | `--ally` | `#4CB38A` | Positive relations, pacts | 7.5 |
| Neutral | `--neutral` | `#6E685C` | Relation 0 | graphics only |
| Ring | `--ring` | `#C9C2B2` | Outline on dark marks (Obsidian, calm places) | 10.9 |
| Mars rust | `--mars-rust` | `#C4572F` | The crust cutaway's edge; decoration only | 4.4 |

Gold is both the UI accent and a Color of the world. The UI uses gold only for **interactive state** (selection,
focus, primary action, the timeline knob), never for data. Data drawn in gold means the Gold Color.

| Role | Token | Value | Usage | Contrast on glass |
|---|---|---|---|---|
| Event highlight | `--event` | `#EEE7D6` (same value as `--text`) | The dashed ring and label outline on everything a picked chronicle event refs. It marks data, so it is deliberately not gold; the selection keeps its gold rings. | 15.6 |

Text on the gold primary button is `--space` (`#06070B`), 9.6:1. The button is flat `--accent`, `--accent-hover` on
hover; no gradient.

## Worlds (decoration, never the only signal)

Planets are shaded discs (radial gradients) with their names in display type, so their colour never carries meaning
on its own.

| World | Token | Gradient |
|---|---|---|
| Mars, terraformed surface | `--world-mars` | `#B8653C → #8A3B20 → #3A140B`, a soft green `#6F8F52` wash at 55% (the made-green surface) and a thin rust atmosphere |
| Mars crust (the cutaway) | `--world-crust` | bands `#7A2E1A`, `#5A2214`, `#3A1A12` on `#2A0F09` |
| Earth | `--world-earth` | `#5E8FBD → #2F5B85 → #0D1B2A` |
| Luna, Phobos | `--world-luna` | `#D9D5CC → #4B4943` |
| Saturn (the Rim) | `--world-saturn` | `#E0C890 → #5C4A2A`, ring `#B49A6A` |

## The 14 Colors

Order follows WORLD_BIBLE §3 (highColors → midColors → lowColors), which is also `COLORS` in `src/sim/types.ts`. Each
Color's mark is a small **diamond pip** in its hue: an original, deliberately plain mark, not the canon sigil.

| Color | Token | Value | Contrast on glass | Note |
|---|---|---|---|---|
| Gold | `--c-gold` | `#D4AF37` | 9.2 | |
| Silver | `--c-silver` | `#B8BEC6` | 10.3 | |
| White | `--c-white` | `#F2EFE6` | 16.8 | |
| Copper | `--c-copper` | `#C07A3E` | 5.6 | |
| Blue | `--c-blue` | `#4C7BE0` | 4.8 | |
| Yellow | `--c-yellow` | `#E3C33A` | 11.1 | Close to Gold: always labelled |
| Green | `--c-green` | `#46A957` | 6.5 | |
| Violet | `--c-violet` | `#9B6FD6` | 5.2 | |
| Orange | `--c-orange` | `#E5822F` | 6.9 | |
| Gray | `--c-gray` | `#8A9097` | 6.0 | |
| Brown | `--c-brown` | `#8C6239` | 3.6 | Graphics only; pip ringed |
| Pink | `--c-pink` | `#E58FB0` | 8.2 | |
| Obsidian | `--c-obsidian` | `#4A4A58` | 2.2 | Pip always ringed with `--ring` |
| Red | `--c-red` | `#D0392E` | 4.0 | Graphics only; pip ringed; told apart from `--sons` by its label |

**Color is never the only signal.** Every Color is named next to its pip, people show their name on hover and in the
inspector, and the pyramid labels every row.

## Scene (the 3D Worlds view only)

Light and sky for the holo-table. Planet textures are mixed only from the `--world-*` stops above; the Mars
atmosphere is `--mars-rust` at 8%; the cutaway caps use `--world-mars` for the skin and `--world-crust` for the bands,
and the mine's lamps are `--heat-100`.

| Role | Token | Value | Usage |
|---|---|---|---|
| Sun | `--scene-sun` | `#F3D9A4` | The Sun's disc, its glow sprite and the key light |
| Ambient light | `--scene-ambient` | `#8A8070` at 0.95 | Keeps the night sides readable on the dark ground |
| Fill light | `--scene-fill` | `#B8C4D8` at 0.35 | A cool rim from the upper right, so worlds read as spheres |
| Stars | `--text` at 70% | `#EEE7D6` | The starfield `Points`, 1.1 px |
| Belt and orbits | `--text-faint` at 35–40% | `#968D78` | The Belt's rocks and the dashed orbits of Luna and Phobos |
| Luna's lit cities | `--glass-raised` emissive | `#1A1814` | A faint glow on Luna's dark side: it's built over |

**Line widths in the 3D view are in screen pixels:** war and revolt arcs 3 px at the System and Frame stops, 2 px at
World and Place stops; relation arcs 1.5–2.5 px by |value|; tethers and orbits 1 px.

## Data scales

**Unrest heat** (sequential; fills a place's diamond marker; 0 → 100):

| Stop | 0 | 25 | 50 | 75 | 100 |
|---|---|---|---|---|---|
| Token | `--heat-0` | `--heat-25` | `--heat-50` | `--heat-75` | `--heat-100` |
| Value | `#2B2721` | `#5C4426` | `#9A5A22` | `#D2652A` | `#F0503A` |

A calm place (heat-0) is dark on purpose: calm is quiet. Every place marker therefore has a 1.3 px `--ring` outline so
it never disappears, and a place in revolt also gets a pulsing `--sons` ring and a glow. The legend marks riot (65) and
revolt (80).

**Relation arcs** (diverging, −100 → 0 → +100): `--war` ← `--neutral` → `--ally`, interpolated in OKLCH. Hostile arcs
(< 0) are dashed, friendly arcs solid, and width grows with |value|. **War** is a thick solid `--war` arc that pulses;
a **revolt** is the same in `--sons`.

**He-3 lanes:** `--he3`, 2.5 px, round-capped dots that flow along the route (torchship traffic). Width scales with
the season's shipped volume.

## House standards

Factions are drawn as **standards**: a swallowtailed banner on a pole, the house's initial in Cinzel, and the name
below in small capitals. The banner grows with power (24 → 34 px).

| Temperament | Banner border |
|---|---|
| martial | `--war`, solid, 2.5 px |
| mercantile | `--c-silver`, dashed (6 3), 2.5 px |
| pious | `--c-white`, double (outer 1.2 px, inner 1 px) |
| cunning | `--c-violet`, dotted (2 3), 2.5 px |

- **The Sons of Ares** carry a torn standard (ragged fly edge) in `--sons` on crust-dark cloth, whatever their temperament, because a rebellion isn't a house.
- **A fallen house's** standard is lowered: 35% opacity, the banner tilted 20° and the name struck through. It stays where it stood, so the map doesn't jump.
- **The selected** standard gets two gold halo rings. A standard an event refs gets one dashed `--event` ring instead (both: gold only).

## Typography

Self-hosted (`@fontsource/*`), so there's no network at runtime; the app is local-only.

- **Inscription:** Cinzel 600, for the title, panel titles, tabs, place names on the map and standards. Roman capitals with wide tracking.
- **UI and body:** IBM Plex Sans 400/500/600.
- **Numbers and eyebrows:** IBM Plex Mono with tabular numerals, so the stats don't jitter between seasons.

| Style | Font | Size / weight / line | Tracking |
|---|---|---|---|
| Title | Cinzel | 17 / 600 / 20 | 0.16em |
| Panel title (h2) | Cinzel | 14 / 600 / 20, uppercase | 0.10em |
| Section (h3) | Cinzel | 12 / 600 / 16, uppercase, with a fading gold rule | 0.10em |
| Tab | Cinzel | 12 / 600 / 16, uppercase | 0.12em |
| Map place name | Cinzel | 12 / 600 | 0.22em |
| Eyebrow (Latin label) | Plex Mono | 10 / 500 / 14, uppercase, `--text-faint` | 0.18em |
| Body | Plex Sans | 13 / 400 / 20 | — |
| Small / labels | Plex Sans | 12 / 500 / 16 | — |
| Map note | Plex Sans italic | 11 / 400 | — |
| Numbers | Plex Mono | 13 / 400 / 20 | — |
| Event tag | Plex Mono | 9.5 / 600 / 16, uppercase, outlined | 0.08em |

**Latin eyebrows** sit above each panel title, as on a Roman inscription: *Specula* (lenses), *Inspectio*, *Chronica*,
*Causae*, *Imperium*, *Libri* (the books). They're decoration; the English title below always says what the panel is. The season readout
adds the year in Roman numerals (DCCLXVIII) under the readable one (Summer 768 PCE).

## Spacing, radius, elevation, motion

- **Spacing** (4 px base): `--space-1` 4 · `--space-2` 8 · `--space-3` 12 · `--space-4` 16 · `--space-6` 24 · `--space-8` 32. Panel gaps 6.
- **Radius:** panels, buttons and inputs 2 px; badges 999 px. Place markers are diamonds; factions are standards.
- **Elevation:** no drop shadows on panels; glass and hairlines separate them. Glows only carry meaning: the gold knob, the winning utility bar, a revolting place's heat glow. One shadow, `--shadow-pop: 0 8px 24px rgb(0 0 0 / 0.6)`, for popovers and the Hand of Fate dialog.
- **Motion:** 150 ms ease-out for hover and selection; war and revolt arcs pulse (1.6 s); He-3 dots flow (2.4 s). With `prefers-reduced-motion` nothing pulses or flows, and the map updates instantly.
