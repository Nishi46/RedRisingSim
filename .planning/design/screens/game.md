# Screen design: the game (Act 1 in the browser)

**Date**: 2026-12-22
**Status**: approved by the design critic; the §10b deviations and token additions await the user
**Designer**: Claude (main agent)
**Critic**: design-critic agent
**Verdict**: PASSED in round 2 (round 1: NEEDS CHANGES, 16 items, all addressed below)
**AI Assets**: no (no images; every glyph is original CSS or SVG)

Ticket 4.1 (ARCHITECTURE.md §10b, §11). Tokens: `.planning/design/system/tokens.md`. They are binding, and this doc
adds only the type styles and act surfaces listed in [Token additions](#token-additions-for-approval). Prototype:
`.planning/design/screens/game/prototype.html`. It uses real seed 42 text: the cards, results and world news are copied
from `npm run simulate -- --interactive --seed 42 --choices 1,1,1,1,1,1,1,1`, and the side panels show that game's
state in Winter 738.

**Who and why:** one person playing a Red of Lykos through Act 1, about 12 to 20 cards a game, often more than once
with different choices. The screen optimises for three things, in order:
1. **Read the card and choose.** The story is the screen. Everything else is there when you want it and quiet when you don't.
2. **See what your choice did.** This covers your health and morale, the people who changed, and what the world did this season.
3. **Know where you stand in the world.** Lykos's unrest, who holds what, who you know and how they feel about you. You see this as a Red would: exact for the mine, rumours for elsewhere.

**The feel:** the viewer is the Gold strategist's holo-table. The game starts underneath it. Act 1 is played from the
mine, so the same glass and hairlines sit over the **crust**: the card's header carries the crust bands and a rust edge,
and gold is kept for what you can press. After the Carving (Act 2) the card's surface turns to the court: the crust
strip becomes a frieze of the Gold Color (`--c-gold` columns on `--glass-raised`), and the player's Color badge reads Gold. That shift is the story of the game,
told by the surface. It uses only colours that already exist in the tokens. The frieze is `--c-gold`, **the Gold Color as data** (you are now presented as Gold), not the UI accent, so it keeps the tokens' rule that the accent marks only interactive state.

## What changes from ARCHITECTURE §10b (for your approval)

1. **No SeasonReport modal.** A game averages 1.4 cards per season, so a modal between seasons would add a click to
   almost every card. Instead, the result view has a **"Meanwhile"** block: this season's world news that touches
   where you are, plus anything big elsewhere. The full report lives in the Chronicle tab. The engine already
   provides this split: `turnLines` gives results, story lines and world news. When several seasons pass between two
   cards, Meanwhile groups the news by season, each under its own season header, at most 4 lines per season, with
   "+N more in the Chronicle" under any season that has more.
2. **The title screen links to the Living World Viewer** ("Watch the world without you"). The end screen links to it
   too, at the seed and season where your game ended. Both live in one app (ticket 4.6).
3. **The true Color isn't hidden from you.** §10b says the true Color is "hidden after Carving". The player knows
   they're Red, so the badge shows **Gold** large and **born Red** small, marked as a secret. "Hidden" means hidden
   from the world: Act 2's exposure meter shows how close the world is to finding out.

## Screen inventory

| # | Screen | States | Priority |
|---|---|---|---|
| 1 | Title | first run (no saves), continue + slots, importing, import error, new-game form | must-have |
| 2 | Game: card | loading the first card, card waiting, choice focused, disabled choice with its reason, risky choice | must-have |
| 3 | Game: result | result + changes + Meanwhile, a quiet season (no news), several seasons passed, a death result leading to the end screen | must-have |
| 4 | Game: side tabs | World (fog of war; at Lykos and, in Act 2, at Yorkton), Houses, People (with the dead), Chronicle (empty, filled, filter with no entries), the drawer at 1024 and 768 | must-have |
| 5 | Game menu | save to a slot (empty, occupied → overwrite confirm), load, export, import, storage error | must-have |
| 6 | End | dead, broken, exposed, quiet, won ("to be continued") | must-have |
| 7 | Engine crash | banner with Copy repro, going back to the last autosave | must-have |
| 8 | Act 2 surface | the card after the Carving (court surface, Gold badge, exposure meter) | must-have (it's in the build already: Lessons, To be continued) |

## Layout (≥ 1280 px)

```
┌ Top bar (56) ───────────────────────────────────────────────────────────────────────────────────────┐
│ ▲ RED RISING        WINTER 738 PCE · ACT I · LYKOS          autosaved · Winter 738        [☰ Menu]  │
├ You (288) ─────────────┬ The card (fluid, text max 62ch) ────────────────────┬ Side tabs (360) ───────┤
│ SUM · You              │ ▓▒░ crust strip, rust edge ░▒▓                      │ WORLD HOUSES PEOPLE    │
│ Doran of Lykos         │ FATUM · Winter 738                                  │ CHRONICLE              │
│ ◆ Red · Clan Omicron   │                                                     │                        │
│ at Lykos               │ A SABOTEUR FOR THE QUOTA                            │ LYKOS (you are here)   │
│                        │                                                     │ unrest 56 ███████░░░   │
│ Health   60 ██████░░░░ │ The quota fell short again, and the magistrate      │ oppression 66          │
│ Morale   78 ████████░░ │ needs a culprit before the Golds ask why. … It is   │ held by House Augustus │
│                        │ Brigid, who talked about the sky as if she had      │ quota 86.5 / 100 short │
│ Might    5 ▪▪▪▪▪       │ seen it.                                            │                        │
│ Cunning  4 ▪▪▪▪        │                                                     │ ELSEWHERE (rumours)    │
│ Bearing  2 ▪▪          │ [1] Sing the forbidden song at the gallows          │ Olympia  "restless"    │
│ Lore     4 ▪▪▪▪        │     needs something from earlier in your story      │ Yorkton  "quiet"       │
│                        │ [2] Cut the body down               RISKY           │ …                      │
│ Known to               │ [3] Catch the eye of the Sons in the crowd          │                        │
│ Sons of Ares  +16      │ [4] Stand still and watch                           │                        │
│                        │                                     1–4 to choose   │                        │
└────────────────────────┴─────────────────────────────────────────────────────┴────────────────────────┘
```

- CSS grid: rows `56px 1fr`; columns `288px minmax(480px, 1fr) 360px`; 6 px gaps over the starfield (as in the viewer). Each column scrolls on its own; the card column centres its content with a `62ch` measure.
- **The card is the only big thing on the screen.** Its title is the largest type in the app (Card title, 24 px). The side columns use the viewer's sizes, so the card wins the hierarchy without ornament.
- **Latin eyebrows** as in the viewer: *Sum* (you), *Fatum* (the card), *Orbis* (world), *Domus* (houses), *Gens* (people), *Chronica*. They're `aria-hidden`.

## Regions

### Top bar
- Left: the ▲ mark and RED RISING in Cinzel (as in the viewer).
- Centre: the season readout in Cinzel 14 caps, `WINTER 738 PCE · ACT I · LYKOS`, with the year in Roman numerals in Plex Mono 10 below it (DCCXXXVIII), as in the viewer.
- Right: the autosave status in `--text-faint` ("autosaved · Winter 738", or "saving…". Under 1024 px it shrinks to a 6 px `--ally` dot whose accessible name and tooltip carry the text; a `--war` "Autosave failed: storage is full" with a **Fix** link that opens the menu), and the **Menu** button (ghost, `☰ Menu`, also `Esc`; it never wraps).
- Under 768 px the season readout leaves the centre: the brand's subtitle becomes the short season, "Winter 738 · Act I", so the season is always on screen.

### You (*Sum*, the PlayerPanel)
- **Name** in Cinzel 17 (Title style), and **Color badge**: the diamond pip + "Red" + "Clan Omicron". The Red pip is ringed (tokens rule).
- **Where you are:** "at Lykos". It changes to "at Yorkton" after the Sons take you, with a one-line note in the result.
- **Meters:** Health and Morale, 0–100. Each shows its label, its number in Plex Mono and a 6 px bar on `--glass-raised`: health in `--text`, morale in `--ring`. (Not `--he3`: that colour means He-3 and the quota everywhere else.) Exposure joins them in Act 2 in `--sons`, with "how close the world is to finding you out". After a choice, a **delta chip** appears beside the number for that result: Plex Mono 11/16 600, a 1 px border in its colour, 2 px radius, `−10` in `--war` or `+5` in `--ally`, always with its sign, so colour isn't the only signal. It stays until the next card.
- **Stats:** Might, Cunning, Bearing, Lore, 1–10. The number is shown, plus square pips (filled `--text-muted`, empty `--hairline`). A one-line tooltip says what each is for ("Bearing: how you carry yourself; helps you pass as Gold").
- **Known to:** the player's reputation with each faction that isn't 0, as signed numbers with a word (`Sons of Ares +16 · noticed`). Empty state: "No one of note knows your name yet."

### The card (*Fatum*, the EventCard and ChoiceButtons)
- **Act surface:** in Act 1, a 6 px strip across the card's top in the `--world-crust` bands, with a 1 px `--mars-rust` lower edge. In Act 2 it's a 1 px `--hairline-strong` gold rule instead.
- **Eyebrow:** `FATUM · WINTER 738` (Plex Mono 10).
- **Title:** Cinzel 24/600/30, tracking 0.06em, set in sentence case ("A saboteur for the quota"). Cinzel has no lowercase, so this renders as a full capital followed by small capitals. That is deliberate: it keeps the inscription look of the viewer and is quieter than forcing full capitals, while the size, not the case, makes the card title the loudest thing on screen.
- **Text:** Plex Sans 17/28 (Story body, new), `--text`, max 62ch. Paragraph breaks are kept.
- **Choices:** one full-width button each, stacked, 8 px apart, min-height 52 px.
  - The **key cap** `1` on the left: 28×28, Plex Mono 13/600, a 1 px `--hairline-strong` box, 2 px radius. The label is Plex Sans 15/22 500, `--text`.
  - The odds word sits on the right as an outlined tag (the viewer's Event tag style): `LIKELY` `--ally`, `RISKY` `--text`, `DESPERATE` `--war`, each written out. (Risky isn't `--he3`, which already means He-3 and the quota.) A choice with no roll has no tag.
  - **Rest:** `--glass-raised`, hairline border.
  - **Hover and focus:** `--hairline-strong` border, and the key cap fills `--accent` with `--space` text. Focus also gets the viewer's 2 px gold outline.
  - **Disabled:** label in `--text-muted` and an empty key cap. The reason sits below the label in Plex Sans 13/18 `--text-faint`, italic on desktop and upright under 768 px: "needs something from earlier in your story". It's the only explanation of the lock, so it's never smaller than 13 px. The button is `aria-disabled`, still focusable, and the reason is in its accessible description.
  - **Pressed:** the chosen button stays gold-bordered for 150 ms; the others fade to 40%; then the result replaces the card. From the first press until the result shows, every further click, key and key repeat is ignored, so a choice can't be taken twice.
- **Hint:** under the choices, faint: "Press 1–4 to choose". It's hidden under 768 px, where there are no keys to press.
- There is **no primary gold button on a card.** Every choice is equal; gold is for focus and the one you take.

### The result (ResultView, with Meanwhile)
It replaces the card in place: the same column, the same strip, so the eye doesn't travel. It's a `region` labelled by its heading (the card's title, `tabindex=-1`) and described by the result text. **Focus moves to that heading**, so a screen reader reads the payoff first: the result, the changes, your story and Meanwhile, in reading order. Continue is the next Tab stop.
- **Eyebrow:** `QUOD FECISTI · WINTER 738`, then the choice you took, quoted small in `--text-muted` ("You chose: Catch the eye of the Sons in the crowd").
- **Result text** in Story body. Roll results read as prose. The odds aren't repeated here, since the text already says how it went.
- **What changed:** a row of chips ("Morale 78 → 68", "Brigid: hanged"), with the numbers in Plex Mono. People who die get a struck-through name chip in `--war` with the word "dead".
- **Your story:** chronicle lines that name you ("Brigid was hanged at Lykos. The Sons of Ares marked who gave the order."), in Plex Sans italic, with a 2 px `--mars-rust` left rule.
- **Meanwhile:** a section (h3, Cinzel 12 caps, *Interea* eyebrow) with the season's world news about where you are, one line each, an Event tag first (`SHORTFALL`, `CRACKDOWN`, `RIOT`, `RECRUIT`). Up to 4 lines, then "+2 more in the Chronicle" (a link to the tab, filtered to this season). Quiet season: "A quiet season in Lykos." in `--text-faint`.
- **Continue:** the one primary gold button on the screen, right-aligned, `Continue ⏎`. `Enter` or `Space` presses it while focus is on the result itself (its heading or text), never while focus is on another control. Under 768 px it is full width and sticks to the bottom of the card column, above the bottom bar, so it's never below the fold.

### Side tabs
Four tabs (Cinzel 12 caps, as in the viewer): **World · Houses · People · Chronicle**. Arrow keys move between them (ARIA tabs). A dot on a tab marks a real change since the last card: a place's unrest band moved, someone's opinion or life changed, or new entries were written. It clears when you open the tab. The tab's accessible name gets "(changed)" while the dot shows. On the first card no tab has a dot.

**World (*Orbis*, fog of war through `visibleWorld`)**
- **Where you are** comes first, in exact numbers: unrest (heat bar from the tokens' scale + number + the riot/revolt ticks), oppression, garrison, who holds it, and this season's quota line ("86.5 shipped of 100 · short").
- **Elsewhere** follows in rumour form: one row per place, the name, the controller's standard initial, and a word in italics ("quiet", "restless", "rioting", "in revolt") from the rounded value, with "rumour" written on the row. No bars, because you don't know the numbers. The words come from the selector, and the design fixes the bands: 0–24 quiet, 25–49 uneasy, 50–64 restless, 65–79 rioting, ≥ 80 in revolt.
- **"You are here" follows you.** After the Sons take you to Yorkton, Yorkton is the exact block at the top. Places you've been but left (Lykos, then Yorkton) move to a **Where you've been** list (built in ticket 5.6 from the player's `left` record; newest first): exact numbers frozen at the season you left, labelled "as of Summer 739". Everywhere else stays rumour, and the hint line changes from "What reaches the mines" to "What reaches a Gold's ears".

**Houses (*Domus*)**
- Each house's standard (the tokens' banner styles), name, temperament, power as a rumour word ("strong"), and wars the world knows of ("at war with House Bellona over Olympia"). The Sons appear only once you've met them (`a1.sons_contact`), and then with your reputation.
- Your reputation per house, signed.

**People (*Gens*)**
- Known people: family first, then everyone a card has cast. Each row has the Color pip, name, role ("your mother", "Clan Omicron's elder", "from Lambda, talks too much"), and opinion of you as a word with its number (devoted ≥ 60, warm 20–59, neutral −19–19, cold −59 to −20, hostile ≤ −60) on a short diverging bar (`--war` ← `--neutral` → `--ally`).
- The dead stay on the list, struck through, with how and when ("hanged · Winter 738"), in `--text-faint`.
- Empty state (not reachable in Act 1, but designed): "You don't know anyone yet."

**Chronicle (*Chronica*)**
- A filter row: **Your story · Lykos · Everywhere** (segmented, default "Your story").
- Entries grouped by season (newest first), with the season header in Plex Mono 10 caps. Tags as in the viewer.
- Empty (Spring 737, first card): "Nothing is written yet. Your story starts on Laurel day."
- A filter with no entries: "Nothing here yet. Try Everywhere."

### Menu (dialog)
A dialog (`--shadow-pop`, the only shadow) with focus trapped inside and `Esc` to close. It has five sections:
- **Save:** three slots. An empty slot reads "Empty slot", and pressing it saves. An occupied slot shows its season, name, act and when it was saved, in local time ("Winter 738 · Doran of Lykos · Act I · saved today 14:02"); pressing it asks inline "Overwrite slot 2? Yes / Keep it".
- **Load:** the same three slots plus the autosave. Loading a game in progress asks "Leave this game? It was autosaved in Winter 738."
- **Export:** downloads `red-rising-seed42-winter738.rrsim.json`.
- **Import:** a file picker.
- **Settings:** one checkbox, on by default: "Number keys 1–4 choose, and Enter continues, while the card has focus". Turning it off removes every single-key shortcut (WCAG 2.1.4).
- **Back to title.**

Focus moves to the dialog's heading when it opens, `Tab` cycles inside it, and closing it (Close, `Esc`, or after a save) returns focus to the Menu button. After **Load** or **Import**, focus goes to the loaded card's title. After **New game** on the title screen, focus goes to the first card's title.

There are four error states, each shown inline under its section in `--war` with a way out:
- storage is full: "Couldn't save: browser storage is full. Export instead.";
- the file isn't a save: "That file isn't a Red Rising save.";
- the save is from a newer version: "This save is from a newer version (v7); this one reads up to v5.";
- the save is damaged: "This save is damaged and can't be loaded."

### Title screen
- Full-bleed starfield, with the crust bands as a low horizon across the bottom third. Over it, one glass panel, left of centre (not centred; it sits on the horizon like a sign): RED RISING in Cinzel 32, the eyebrow *Fabula*, and one line: "A Red of Lykos, a mine under a green world."
- **First run:** the primary button is **New game**, and a secondary link is **Watch the world without you** (the viewer).
- **With saves:** the primary is **Continue** ("Winter 738 · Doran of Lykos · autosaved today 14:02"), then New game, Load (the slots), Import, and the viewer link.
- **New game form** (inline, not a new page):
  - **Name**, optional, with a placeholder from the Red names, and a label that stays visible: "Your name (or leave it to the clan)".
  - **Seed**, optional, with a dice button for a random one. The help text says "The same seed and the same choices tell the same story."
  - **Start**.
- **Importing:** a progress line. An error shows inline, as in the menu.

### End screen
It takes the card column's place; the side tabs stay, so you can look at the world you left. The heading is the ending
in Cinzel 32, written out in full, and the surface changes with the ending:

| Ending | Heading | Surface |
|---|---|---|
| dead | You died. | Crust strip goes dark (`--world-crust` darkest band only), no gold anywhere except focus |
| broken | You broke. | Same as dead |
| exposed | You were found out. | `--sons` rule |
| quiet | You chose a quiet life. | Crust strip, unchanged |
| won, placed with a house | You were placed. *Peerless Scarred, with House X.* | The Gold frieze (the court surface) |
| won, the Sovereign's fleet | You were placed. *Peerless Scarred, in the Sovereign's fleet.* | The Gold frieze |
| won, the Sons pull you out | You made it out. *The Sons pulled you back from the Institute.* | The Gold frieze |

Below the heading:
- the end text in Story body;
- **Your story:** the player chronicle, oldest first, as a short column;
- **Your run** (ticket 5.5, `runSummary`): each act with where it was played and its seasons; from Act 2, the house you were sorted into, exposure at the end ("64 of 100"), who knew your secret ("Fitchner au Barca, kept it · Titus, might talk"), and the known people you lost. A label/value list; below 768 px each label sits above its value;
- **This game:** "Seed 42 · 9 choices · Winter 738", then "Replay: 1 · 1 · 1 · 1 · 1 · 1 · 1 · 1 · 2" with **Copy seed** and **Copy replay** ghost buttons. The copied replay is the whole terminal command (ticket D.4; it was the comma list before);
- **actions:** one left-aligned row: **New game** (the only gold button), Play seed 42 again, Watch this world go on (the viewer at seed 42, Winter 738), Back to title (ghost). They wrap as a row, never as a staircase.

### Loading and crash
- **Loading the first card:** `startGame` can run the world for a few seasons before a card is eligible. It's fast, but not instant on a slow machine. The card column shows its strip, the eyebrow "FATUM · …" and three hairline skeleton lines (no shimmer under reduced motion), plus "The mine wakes…" in `--text-faint`. The side panels render at once from the state.
- **Engine crash:** the viewer's banner pattern. A `--war` banner over the card says "The game crashed at Winter 738 (seed 42)". It offers **Copy repro** (seed, choices, card id as JSON) and **Go back to the last autosave**. Choices are disabled, and the side tabs still work.

## Responsive

| Width | Layout |
|---|---|
| ≥ 1280 | Three columns as above |
| 1024–1279 | The side tabs become a drawer from the right (a `Tabs` button in the top bar with the change dot); You stays as a 256 px column. The drawer traps focus while open, closes on `Esc`, and returns focus to the Tabs button. |
| 768–1023 | One column, max 680 px, centred. You becomes a **status strip** under the top bar (name · pip · Health 60 · Morale 78, one line; tap to expand the full panel in place). The tabs are a drawer. |
| 375–767 | One column, full width with 16 px padding. A status strip as above, then the card. Choices are full width and at least 56 px tall. The tabs and You move to a **bottom bar** with text labels: Card · World · People · Chronicle · You. World, People and Chronicle open one full-screen sheet with all four tabs across its top, so **Houses** is one tap from World. You opens the full player panel. The menu is a full-screen sheet. Sheets trap focus and return it to the bar button they came from. Every control is at least 48 px tall here. |

Design rules that hold at every size:
- The card text never goes below 16 px. At 375 px, Story body is 16/26 and the Card title is 20/26.
- The choice key caps stay visible on mobile (as numbers to read, not keys to press), so desktop and mobile look like one game.
- No horizontal scroll at any width. Long names wrap; they're never cut off in the card.
- The status strip (768 and below) is one line, 44 px tall, and a button that opens the full panel.
- Under 768 px the card column has bottom padding equal to the sticky Continue (64 px), so the last Meanwhile line scrolls clear of it.
- The autosave dot never reports by colour alone: when a save fails, the dot is replaced by the visible text "save failed", in `--war`, which opens the menu.

## Motion

| Element | Animation | Trigger | Duration | Easing |
|---|---|---|---|---|
| Card | fade in + 8 px rise | new card | 220 ms | ease-out |
| Chosen choice | others fade to 40% | choose | 150 ms | ease-out |
| Result | cross-fade with the card, in place | after choose | 200 ms | ease-out |
| Delta chips | fade in, numbers count from old to new | result shown | 400 ms | ease-out |
| Meanwhile lines | stagger fade | result shown | 120 ms + 60 ms each | ease-out |
| Tab change dot | single pulse, once | season changes | 600 ms | ease-in-out |
| Season readout | cross-fade | new season | 200 ms | ease-out |
| Act shift (Carving) | crust strip dissolves into the gold rule | first Act 2 card | 1200 ms, once per game | ease-in-out |
| Skeleton | slow opacity pulse | loading | 1.5 s loop | ease-in-out |

**Reduced motion:** everything is an instant change, numbers jump to their final value, and the act shift is a cut.
It's read live, as in the viewer.

## Accessibility

- **Keyboard:**
  - **Shortcuts are scoped to the card.** `1`–`4` choose (enabled choices only) and `Enter`/`Space` continue only while focus is on the card or result itself, its heading, a choice, or nowhere yet. They do nothing while focus is on a tab, a link, the Menu button, inside the menu or a sheet, or in a text field. A setting in the menu turns them off (WCAG 2.1.4). Key repeats are ignored.
  - `Esc` opens and closes the menu. `Tab` follows the visual order (top bar, You, card, tabs). Tabs move with the arrow keys.
  - After a choice, focus moves to the result's heading. After Continue, it moves to the new card's title (`tabindex=-1`), so a screen reader reads each from the top.
- **Screen readers:**
  - The card is an `article` labelled by its title, and the choices are a `list` of buttons.
  - A disabled choice's reason is its `aria-describedby`, and the odds word is part of the button's name ("Cut the body down, risky").
  - A polite live region announces the season when it changes ("Winter 738"). The card and result are read by moving focus to their headings, not by the live region, so nothing is read twice.
  - The Latin eyebrows are `aria-hidden`.
- **Contrast:** all text uses the tokens' text colours on glass (≥ 5.9:1).
  - Disabled labels use `--text-muted` (7.8:1), so they're still readable; disabled is shown by the empty key cap and the reason line, not by dim text.
  - Odds tags are outlined text in `--ally` 7.5, `--he3` 11.6 and `--war` 6.3.
- **Colour is never the only signal:** meters show their numbers, deltas their signs, odds their words, opinions their words, dead people the word "dead" as well as the strike, and rumour rows the word "rumour".
- **Touch:** every control is at least 44 px tall (buttons, inputs, tabs, segmented filters, slots, the status strip) and at least 48 px under 768 px, with choices at least 56 px. A checkbox counts by its whole label row (44 px).
- **Reading:** the card measure is ≤ 62ch, and the line height is 1.65.

## Token additions (for approval)

These go into `tokens.md` under a new "Game" section, and into `ui/theme/tokens.css`. They introduce no new colours.

| Style / token | Value | Why |
|---|---|---|
| Card title | Cinzel 24 / 600 / 30, tracking 0.06em, sentence case (20/26 under 768 px) | The card is the screen; the viewer's largest heading is 17 px |
| Story body | Plex Sans 17 / 400 / 28 (16/26 under 768 px), max 62ch | Narrative text read for minutes at a time; 13 px is for panels |
| Choice label | Plex Sans 15 / 500 / 22 | Between body and story; clearly a button |
| End heading | Cinzel 32 / 600 / 38, tracking 0.06em (26/32 under 768 px) | The ending is the biggest moment |
| Disabled reason | Plex Sans 13 / 400 / 18, italic (upright under 768 px), `--text-faint` | The only explanation of a locked choice |
| Key cap | 28 × 28, Plex Mono 13 / 600, 1 px `--hairline-strong`, 2 px radius; filled `--accent` with `--space` text on hover and focus | The number key of a choice |
| Delta chip | Plex Mono 11 / 16 / 600, 1 px border in its colour, 2 px radius, sign always shown | A meter's change after a choice |
| `--crust-1` … `--crust-4` | `#7A2E1A`, `#5A2214`, `#3A1A12`, `#2A0F09` | Names for the four `--world-crust` bands, already in tokens.md as hex values, so CSS can use them |
| `--act1-surface` | a 6 px strip of `--crust-1`→`--crust-2`→`--crust-3`→`--crust-2`→`--crust-1`, with a 1 px `--mars-rust` lower edge | Act 1, the mine |
| `--act2-surface` | a 6 px frieze: `--glass-raised` with a 2 px `--c-gold` column every 12 px, 1 px `--c-gold` lower edge | Act 2, the court. It is the Gold Color as data, not the accent |
| Ending surfaces | dead/broken: 6 px `--crust-4` with a `--crust-3` edge; exposed: 1 px `--sons` rule | Endings |
| `--act3-surface` (6.5) | 8 px: a 2 px `--c-gold` top rule (the lintel) over the `--act2-surface` frieze, with its 1 px `--c-gold` lower edge | Act 3, the court proper; and the kept-your-power ending |
| `--rising-surface` (6.5) | the 6 px `--act1-surface` crust with a 1 px `--sons` lower edge instead of `--mars-rust` | The Rising ending: the mine, risen |
| Trust line (6.5) | Plex Sans 13 / 400 / 18, `--text-muted`, after a 6 px `--sons` diamond pip | The Sons' trust in the You panel; it feeds the Strike's odds, so it reads as data, not a footnote |
| `--rising-surface` on cards (A4.5) | unchanged value | Until Act 4 only an ending's strip; now also the strip of the rising side's cards |
| Side line (A4.5) | Plex Sans 13 / 500 / 18, `--text`, after a 20 × 22 standard | Which side you are on, in the You panel and on the card |
| Place line, choice note (A4.5) | Plex Sans 13 / 400 / 18, upright, `--text-muted`; the place's name 500 `--text` | A card's place, and what a choice's place or ending means |
| War row's button, "or stop here", the heading over the three rows, their "held" words (A4.5) | Plex Sans 12 / 500 / 16 | The Small / labels style, unchanged |
| Place plate (A4.5) | name 12 / 500 / 16 `--text`; holder 12 / 400 / 16 `--text-muted`; "changed hands" and "fought over" 12 / 600 / 16 `--text` | Small / labels in three weights: what it is, whose it is, what is happening to it |
| Fighting list, the last line under the three rows (A4.5) | Plex Sans 12 / 400 / 16, `--text-muted` and `--text-faint`; the place's name 500 `--text` | As the memory line |
| War sentence, the three rows' labels, the confirm (A4.5) | Plex Sans 13 / 400 / 20, `--text`; the outcome 600 | The Body style |
| Held plate (A4.5) | `--crust-3` fill, 1 px `--text-muted` border | The Sons' places on the war map, by shape as well as colour |

Tints used in the prototype, all from existing tokens, listed so a developer doesn't have to guess:
- `--war` at 8% behind the crash banner, and at 50% as the border of a "dead" chip;
- `--accent` at 8% for row dividers inside panels (half of `--hairline`'s 22%);
- `--text` at 70% for the stars (as in the viewer);
- `--glass` with no alpha (`#100F0D`) as the solid background of the drawer, the sheets and the menu, which sit over other panels where a see-through glass would be unreadable;
- the mobile Continue's fade, from `#100F0D` at 0% to 100%;
- `--crust-4` at 0–35% for the title screen's horizon fade.

## Self-check

1. **Generic AI template?** No. There are no cards in a grid, no gradient hero and no icon row. One story column carries the screen, and the act surface changes with the plot.
2. **Hierarchy:** the card title, then the text, then the choices. The side columns use small type. One gold button per state (Continue; New game or Continue on the title).
3. **Accent:** gold marks only focus, the chosen key cap and the one primary action. Data stays in its own colours.
4. **Whitespace:** the 62ch measure, 24 px card padding, 8 px between choices. The side panels are dense, as in the viewer.
5. **Copy:** every string is real game text or plain UI words. Nothing like "Begin your journey".
6. **Personality:** the viewer's Roman glass over Mars crust, grim in Act 1 and gilded in Act 2.
7. **States:** first run, loading, waiting, focused, disabled, risky, result, quiet season, several seasons passed, empty chronicle, empty filter, every tab, the drawer, every ending, the menu and its errors, crash, and Act 2.

## Round 1 of the design gate, and what changed

| # | Critic's issue | Change |
|---|---|---|
| 1 | Focus skipped the result text | Focus goes to the result's heading; the result is a labelled region |
| 2 | Targets under 44 px | Every control ≥ 44 px, ≥ 48 px on mobile; checked in the prototype by script |
| 3 | Global single-key shortcuts (WCAG 2.1.4), Enter hijacked | Scoped to the card, a setting to turn them off, focus return specified |
| 4 | 768 px top bar wrapped; no season at 375 | Autosave becomes a dot under 1024; the season moves to the brand line under 768 |
| 5 | No Houses on mobile; Continue below the fold | Sheets carry all four tabs; Continue sticks above the bottom bar |
| 6 | `--he3` meant He-3, morale and risky at once | Morale in `--ring`, Risky in `--text` |
| 7 | Act 2 shift too weak, and gold as decoration | A `--c-gold` frieze, the Gold Color as data |
| 8 | Act 2 World tab still said Lykos | "You are here" follows you; a "Where you've been" list |
| 9 | Tabs and drawer not shown | Prototype states for Houses, People, Chronicle (both empty states) and the drawer |
| 10 | Season skips unspecified | Meanwhile groups by season, 4 lines each |
| 11 | 12 px italic reason | 13/18, upright on mobile |
| 12 | Token additions incomplete | Mobile end heading, crust names, key cap, delta chip, disabled reason, the tints |
| 13 | "Not all caps" was wrong for Cinzel | Reasoning corrected; small capitals kept deliberately |
| 14 | End actions stair-stepped | One left-aligned row, readable replay |
| 15 | Dots always lit | Dots only for real changes, cleared on open |
| 16 | Double trigger | Input ignored from the first press until the result shows |

## Out of scope for 4.1–4.6

- Portraits: none until a style is decided; the Color pip and name stand in. No canon art.
- Sound.
- Settings beyond reduced motion, which is read from the OS.
- Act 2 cards beyond the placeholder (Phase 5). The Act 2 surface is designed now, because the Carving cards already exist.
- Sharing anything online: the project is local-only. "Copy seed" and "Copy replay" only copy to the clipboard.

## Round 2: accepted, with build notes for 4.3–4.5

1. Add a screenshot of the Act 2 World tab when building (the round 2 shot showed the Chronicle tab).
2. The Chronicle filter label is now "Everywhere", so it fits at 360 px.
3. Bottom padding under the sticky Continue (added above, under Responsive).
4. A failed autosave is shown as text, not just a coloured dot (added above).

## Act 3 addendum (ticket 6.5)

Act 3 (`docs/ACT3_STORY.md`) is the court and command: the player serves a patron, builds forces of their own and ends
on the Strike. The screen keeps its layout; five things change. No new colours; the new surfaces and the trust line's
style are in [Token additions](#token-additions-for-approval). Prototype states: **Game: Act 3 card**, **End: the
Rising**, **End: kept your power**, **End: died striking**, **End: the Sons' knife**.

### You panel
- **Where you are** gains the patron, as text: "at Agea · serving House Augustus", "serving the Sovereign's fleet",
  "serving the Sons of Ares". No standard glyph here: the patron's glyph is already in Known to. Read from `a3.patron`.
- **Command** joins the meters in Act 3, after Exposure: label, Plex Mono number, a 6 px bar in `--c-gold` (your
  strength as a Gold, the Gold Color as data like the Act 2 frieze; not `--accent`, which stays for what you can press),
  and the delta chip like the others. Under it, in the meter-note style (11/16 italic, `--text-faint`): "forces loyal to
  you, not to your patron".
- **The Sons' trust** is one line under the meters in the trust-line style (a `--sons` pip, then Plex Sans 13/18
  `--text-muted`): "The Sons trust you fully" (rung 3), "trust you" (2), "doubt you" (1), "have given up on you" (0).
  Words, not a number: it is a relationship, and the Strike's odds depend on it. If the Sons of Ares have been destroyed
  the line reads "The Sons are gone".
- **Before the Oath** (Act 3's first season): Command shows from 0, since it is a meter of the act; the patron and the
  trust line are hidden until the Oath sets them.
- **Status strip** (768–1023) adds `Command 38` after Morale. Under 768 px the strip keeps Health and Morale only; the
  full panel (the You button) has the rest, and the result's chips (below) show every change.

### The card
- `--act3-surface`: the Act 2 frieze under a gold lintel. Act 2 was the Institute's halls; Act 3 is the court proper.
  The difference is small on purpose (the player is still among Golds); "ACT III" in the top bar carries the rest.

### The result's chips
Two new chips in What changed, in the existing chip style:
- **Command 38 → 44**, as a meter;
- **The Sons trust you → doubt you**, when the trust rung moves (not when the Oath first sets it).

### End screen
New rows in the table above, read from `a3.ending` (`rising`, `gold`, `fallen`, `knifed`):

| Ending | Heading | Surface |
|---|---|---|
| won, the Rising (`rising`) | You rose. *The mines are burning, and the Sons have their Gold.* Struck alone (trust 0, or the Sons destroyed): *The mines are burning, and you lit them alone.* | `--rising-surface` |
| won, kept your power (`gold`) | You kept your power. *Peerless Scarred, with House X. A Red no one will ever know.* (fleet: *in the Sovereign's fleet*; Sons: *still among the Golds*). The last sentence becomes *A Red someone may yet name.* when a living keeper might talk, and *The Sons have named you traitor.* after surviving their knife | `--act3-surface` |
| dead, the Strike failed (`fallen`) | You died. *The Strike failed.* | Dead's surface |
| dead, the Sons' knife (`knifed`) | You died. *The Sons' knife found you.* | Dead's surface |
| exposed in Act 3 | You were found out. (unchanged) | `--sons` rule |

A win that ended Act 2 (a save from before Act 3 existed) keeps its Act 2 heading.

**Your run** keeps its built labels ("Sorted into", "Knew your secret") and, for a game that reached Act 3, shows all
three acts: Act I, Act II, and Act III ("The Court · 12 seasons · served House Augustus"). Then **The Strike** ("struck,
and won" / "struck, and failed" / "you chose not to strike", which covers the knife; left out if the game ended before
it), **Command at the end** ("64 of 100") and **The Sons** in the past tense: "had given up on you", "doubted you",
"trusted you", "trusted you fully", or "were gone". Each act's seasons are counted from that act's own start (the
engine now records when each act began).

### Accessibility
- Command's bar is `role="img"` with "Command 38 of 100", like the others; its chip says "Command up 6".
- The trust line and the trust chip are text, read in order; their meaning is in the words, not the colour.
- The new surfaces are decoration (`aria-hidden`), as before.


### Act 3 review: accepted in round 2
Round 1 asked for six changes (the knife's own ending, the Rising struck alone, Command and trust chips, the states
before the Oath and with the Sons gone, the trust line's style, and the doc and prototype matching); all are above. Two
build notes from round 2 are done: the Command note uses the meter-note style, and no trust chip shows once the Sons
are gone.

## NPC memory addendum (ticket 7.3)

People now remember what you did to them (`Npc.memories`, ARCHITECTURE.md § NPC memory): each memory is a kind
(`saved`, `betrayed`, `spared`, `wronged`, `owed`, `witnessed`), a season and a note in your own words ("you pulled her
from the cave-in"). Cards read them later, so a choice in Act 1 can come back in Act 3. The player sees them in two
places: under the person in the People tab, and as a chip in the result that made one. No new colours and no new type
styles; everything below uses the existing ones. Prototype states: **Tabs: People with memories**, **Tabs: People with
memories, one opened**, **Game: result, someone will remember**.

### People tab
Under a known person's row, on its own line spanning the row, their most recent memory:

```
Tadhg · your brother, a helldiver                       +55 warm  ━━━━
  Remembers you took the blame for his short count · Autumn 738
  and 2 more ▾
```

- **The line** reads as a sentence: "Remembers" + the note + " · " + the season. The note is written as the end of that
  sentence (second person, lower case, no full stop), so there is no colon and no label. Small / labels style (Plex Sans
  12/16), weight 400, `--text-muted`, with the season in the same style after a middle dot (as the dead's "hanged ·
  Winter 738"). It's indented 17 px, so it starts under the name, not under the pip. Long notes wrap; they are never
  cut, at any width.
- **More than one memory:** a disclosure button under the line, "and 2 more" with a ▾ (▴ when open), Small / labels 12/16
  500 in `--text-muted`, turning `--text` on hover. It's a real `<button>` with `aria-expanded` and `aria-controls`, at
  least 44 px tall (48 under 768 px) by padding, taking its own space (no negative block margins, so its hit area and
  focus ring never overlap the memory lines), so it meets the touch rule; it's left-aligned, the width of its text plus
  padding. Opened, it lists the older memories under the newest, newest first, each "you … · Season", in the same
  style. Closed by default; it stays open while the tab stays mounted. I chose a disclosure over a tooltip because a
  tooltip can't be read on touch and is easy to miss with a screen reader; the count is visible text, so nothing is
  hidden behind hover.
- **No memories:** no line at all. A row never says "remembers nothing": most people remember nothing, and a line on
  every row would bury the ones that matter.
- **The dead keep their line**, in the dead row's `--text-faint`, with the verb in the past: "Remembered you pulled
  her from the cave-in · Spring 737". It is **not** struck through. The strike already says one thing on that row (this
  person is dead, beside the word "dead"); striking the memory would read as "this didn't happen" or "this no longer
  counts", and what you did to someone isn't undone by their death. The past tense says they're gone without hiding the
  words. Their disclosure works the same way.
- **Order of the row:** name and role, opinion (or "dead · how · when"), then the memory line, then "and N more". The
  opinion stays on the first line so the list still scans by feeling.

### Result: the memory chip
When a choice makes a living known person remember something (a new memory, or the same card and kind again), What
changed gets one chip per person, after the opinion chips, in the existing chip style (hairline border, `--glass-raised`,
no colour):

- **"Mara will remember that."** Always that sentence, for every kind and for a replaced memory, with the name in
  `--text` and the rest in the chip's colour (it is a chip of text, like the trust chip).
- **The kind is not shown.** The kinds are the engine's categories for cards to test (`remembers: ['betrayed']`), not
  words for the player. The note already says what happened, in the player's words, and the result text above the
  chips has just told it. A label like "betrayed" or "witnessed" would add a verdict the story didn't make ("owed" and
  "witnessed" also read as jargon). So no colour and no kind word: there is no signal that colour could be the only
  carrier of.
- **The note isn't in the chip**, which stays short so the chip row wraps cleanly at 375 px. The note is one tap away in
  the People tab, whose tab dot lights (People's dot now also covers a new memory).
- **Nobody new, no chip:** if the person died in the same choice (the death chip says enough) or isn't someone the
  People tab lists, no memory chip. Two memories for one person in one choice make one chip.

### Accessibility
- The memory line is plain text inside the person's list item, so a screen reader reads it with the row.
- "and 2 more" is a button named "and 2 more memories of Tadhg" (`aria-label`, starting with the visible text, so a
  list of buttons says whose memories they are), with `aria-expanded`; its list of older memories is `aria-controls`'d
  and has `aria-label="Older memories of Tadhg"`.
- The chip is text ("Mara will remember that."), read in order with the other chips.

### Responsive
- 1440 and 1024 (drawer) and 768 (drawer): as above at the side column's width (360 px), the line wraps under the name.
- 375 (sheet): the same, full width; the long note wraps to three or four lines and the button is 48 px tall.

## Who are you? addendum (ticket D.4)

A new game can now be played as **Darrow of Lykos** as well as an original Red (`docs/DARROW_STORY.md`). Three places
change: the new-game form, the rows that name a save, and the end screen. No new colours and no new type styles.
Prototype states: **Title: new-game form**, **Title: new-game form, Darrow**, **Title: with saves, Load open**, **End:
Darrow, a quiet life with Eo**, **… who no longer sings**, **… without Eo**, **End: Darrow died**, **End: Darrow broke**,
**End: Darrow was found out**, **End: Darrow, the Rising**.

The You panel and the People tab need no design change: they already read the clan and the family from the state, so
Darrow's say "Clan Lambda" and list his own people by their roles (your wife, your mother, your brother, your sister, your
uncle, your cousin). The prototype shows a shortened list.

### New-game form
In order: Who are you?, the name, the seed, Start and Cancel.

- **"Who are you?"** is a `fieldset` with a visible `legend` in the field-label style (Plex Sans 12/16 500,
  `--text-muted`) and two native radio buttons, each inside a full-width row that is its label:

  | Choice | Line under it |
  |---|---|
  | **An original Red of Lykos** (default) | A new face in Clan Omicron, with a family of your own. The world decides what Darrow does. |
  | **Darrow of Lykos** | A Helldiver of Clan Lambda, married to Eo. Your choices weigh on what becomes of her. |

  - The row: `--glass-raised`, a 1 px `--hairline` border, 2 px radius, 12 px padding, 8 px between rows, at least 56 px
    tall. The radio is 20 px with `accent-color: --accent`, as the menu's checkbox. `color-scheme: dark` keeps the
    unchosen one from being a white disc. The name is Plex Sans 13/20 500
    `--text`; the line is 12/16 400 `--text-muted`.
  - Hover and the chosen row: `--hairline-strong` border. The filled radio is what says "chosen", so the border is never
    the only signal. Focus: the 2 px gold outline goes round the whole row.
  - The default is always the original Red, also when New game is pressed after a game as Darrow. "Play seed 42 again"
    is the button that keeps who you were.
- **The name.** For the original Red it is as before (optional, "Your name (or leave it to the clan)"). Darrow's name is
  fixed, so the same field turns read-only: the label becomes "Your name", the value "Darrow of Lykos" in `--text`, on
  no fill and with no border, so it reads as a fact rather than a box to fill in. The field keeps its place and height,
  so nothing under the pointer moves when you switch. A name already typed comes back if you switch back.
- **The panel** never grows past the top of the window: its height is capped at what is left above its foot, and it
  scrolls inside. In a window under 980 px tall (820 before the books' box) the foot drops to 16 px from the bottom, so the form gets the height.

### Saves: who you were playing
- The name is already on every row and on Continue ("Winter 738 · Darrow of Lykos · Act I"). An original Red can be
  given any name, "Darrow of Lykos" included, so an original's second line starts with who they are: **"an original Red ·
  saved today 14:02"**. Darrow's rows need nothing more.
- Continue has one line, so it reads "Winter 738 · Doran of Lykos, an original Red · autosaved today 14:31", or
  "Winter 738 · Darrow of Lykos · autosaved today 14:31". It wraps; it is never cut.
- A save from before this choice existed is an original Red's, and reads as one.
- An exported file of Darrow's says so: `red-rising-seed42-darrow-winter738.rrsim.json`. Two games on one seed no longer
  share a file name.

### End screen
Darrow gets the same endings, headings and surfaces. What changes is the subline (the existing style) where the original
Red has none:

| Ending | Heading | Darrow's subline |
|---|---|---|
| quiet, Eo alive | You chose a quiet life. | *With Eo beside you.* |
| quiet, Eo alive, her song stopped | You chose a quiet life. | *With Eo beside you, and no songs.* |
| quiet, Eo dead | You chose a quiet life. | *Without Eo.* |
| dead | You died. | *Eo outlives you.* / *Eo went before you.* |
| broken | You broke. | *Eo is still alive.* / *Eo was already gone.* |
| exposed | You were found out. | *They know you for Darrow of Lykos.* |

Where two are given, the first is for Eo alive. The Strike's and Placement's endings keep their own sublines,
since those already say what happened. The original Red's sublines and run rows are
unchanged. Sublines follow whether Eo is alive
**at the end**, not what happened in Act 1: the world can still take her later.

**Your run** gains up to two rows for Darrow, right after the acts:
- **Eo**: what your choices did (a flag of Act 1's fourth beat), then how it ended:

  | Flag | Eo at the end | The row |
  |---|---|---|
  | none, or `d1.eo_dead` | dead | "hanged, Winter 738", "died, Autumn 737": the word and season come from her death in the chronicle; "dead" if it has none |
  | none (the game ended before the song) | alive | "alive at the end" |
  | `d1.eo_lives` | alive | "escaped the gallows · alive at the end" |
  | `d1.eo_lives` | dead | "escaped the gallows · died, Autumn 741" |
  | `d1.eo_silenced` (wins over `d1.eo_lives`) | alive | "you stopped her song · alive at the end" |
  | `d1.eo_silenced` | dead | "you stopped her song · died, Autumn 741" |

  If the later death is itself a hanging, the first half would contradict it, so "escaped the gallows" becomes "escaped
  the gallows once". Because she has a row of her own, she isn't repeated under **Lost**.
- **Your own hanging**: "the Sons faked it", from `d1.hanged`, which means he was hanged *and* the Sons faked it. The
  player learns that only on waking in the safehouse, so the row is left out when the game ended dead or broken in Act 1:
  it never sits under a death it would contradict.

**This game** says who was played, for both: "Seed 42 · as Darrow of Lykos · 13 choices · Autumn 739". An original Red's
reads "as Doran of Lykos, an original Red".

**Copy replay** now copies the whole terminal line, for either player:
`npm run simulate -- --interactive --darrow --seed 42 --choices 1,2,1` (no `--darrow` for an original Red). Its tooltip
is "The terminal command that replays this game". This replaces the comma list described under End screen above.
The bare list it copied before would have replayed the wrong person. The visible replay stays the list of numbers. The
crash banner's repro names the player the same way. **Play seed 42 again** starts the same person: Darrow, or an original
Red with the same name.

### Accessibility
- Native radios: `Tab` reaches the group once, the arrow keys move and choose, `Enter` starts the game. When the form
  opens, focus goes to the chosen radio, the form's first control (before, it went to the name).
- A screen reader hears "Who are you?, An original Red of Lykos, radio button, checked, 1 of 2", then the line, which is
  the radio's `aria-describedby`; the radio's name is only the bold text.
- The read-only name stays in the tab order and is announced "Your name, read only, Darrow of Lykos". Its focus ring
  is the 2 px gold outline set 4 px off the text, since it has no box. Switching doesn't
  move focus and announces nothing extra: the radio already said who.
- The sublines are part of the end heading, which takes focus, so they are read with it, as now.
- Every row and control is at least 44 px tall, 48 px under 768 px.

### Responsive
- 1440, 1024 and 768: the panel keeps its 460 px width; each line under a choice wraps to two lines.
- 375: full width less 16 px each side; the lines wrap to two or three, and the panel scrolls inside itself if the
  window is short. No horizontal scroll.

### Motion
None added. The switch between the two choices is an instant change, apart from the 150 ms border transition the slots
already have.

## Act 4 on the game screen (ticket A4.5)

**Status**: round 1 of the design gate: NEEDS CHANGES, one blocking item and nine minor, all addressed below. Waiting for
round 2.

Act 4 (`docs/ACT4_STORY.md`) is one war seen from two sides, and the live map decides how it ends. The layout stays.
What the player has to know at any moment is which side they are on, how the war stands, and what their last order did to
it. No new colours; every type size used here is listed under [Token additions](#token-additions-for-approval).
Prototype states: every option that starts with **Act 4** in the picker (33).

**When this applies.** Everything here shows from the morning-after card on, and only if the game has an Act 4.
- **A game finished in an older save** has none of it: the screen is Act 3's, unchanged.
- **A story that ends on the morning-after card** keeps the Act 3 ending: its heading, subline and surface, no war
  section, and no Act 4 rows in Your run. The You panel stays as it was on the card just played: a rising player keeps
  "Red · as everyone knows" and the side line, with no patron and no Exposure meter, so the panel never turns back to
  "born Red, a secret" after the whole planet has heard. Your run leaves out Exposure at the end for the same reason. A
  Gold player's panel had not changed, so nothing differs.

### Which side you are on
One **side line**, the same glyph and the same words in two places:

| Side | Line | Glyph | Card strip |
|---|---|---|---|
| The rising | With the rising | the Sons' torn standard | `--rising-surface`: solid crust bands |
| The Society | With the Society, still hidden | your patron's standard | `--act3-surface`: the columned Gold frieze |

- **In the You panel**, under where you are. Plex Sans 13/18 500, `--text`, the 20 × 22 standard before it.
- **On the card**, in a **war row** between the strip and the eyebrow, on every card, result and loading card of Act 4:
  the side line on the left, "Sons hold 4 of 9 · a truce" on the right, a 1 px `--hairline` under both. The words after
  the dot are the World tab's: **Mars freed**, **a truce** or **the rising crushed**. At least 44 px tall, 48 under
  768 px. When the halves don't fit side by side, the button drops to a second row, left-aligned (Gold side at 375 px,
  and both sides there with "the rising crushed"). The end screen has no war row: its heading says it.
- The words carry the side. The strip's pattern (bands or columns) and the standard's outline (torn or swallowtailed)
  differ in shape too, so nothing depends on red against gold.
- "Still hidden" goes with the badge's "born Red, a secret" above it and the Exposure meter below it.

### You panel

| | The rising | The Society |
|---|---|---|
| Badge | **Red** · as everyone knows; under it, small, a Gold pip and "with a Gold's face" | unchanged: **Gold** · seen by all; "born Red, a secret" |
| Where | at Lykos | at Agea · serving House Augustus |
| Exposure | no meter | unchanged |
| Command | note: "your army: the more of it, the harder the Sons fight" | note: "forces loyal to you: the more, the harder the houses fight" (Command sways every battle of the war; `commandSway` in the engine) |
| The Sons' trust | the same line; at rungs 0 and 1 it adds "Some cells act without you" | unchanged |

- The badge turns over: Act 2 put Gold large and Red small, and the rising side reverses it.
- If the patron's house has fallen, or the patron was the Sons, the Gold side reads "serving the Society", with the
  throne's standard on the side line. "Serving the Sovereign's fleet" stays as it is.
- The status strip's pip follows the badge (Red on the rising side). Its text doesn't change.

### Changing sides (beat 5, once)
- **The choice** carries a line under its label, in the choice-note style below: "You join the rising. This is the only
  time you can change sides." It has no confirm step, because the game goes on either way. It should not be the card's
  first choice, where a stray `1` or a quick press would take it.
- **The result** is already on the new side: the strip, the war row and the You panel have all turned over. The gold
  frieze dissolves into the crust, using the Carving's 1200 ms animation the other way, once per game.
- **Chips**, first in What changed: "You are **with the rising** now", then "Exposure is over: everyone knows". That
  second chip replaces the exposure number, so the meter doesn't vanish without a word. Command and trust follow as usual.

### The war for Mars (World tab)
A section at the top of the World tab, before "you are here", because in this act it decides the ending. The war row's
button opens it, so the count and today's outcome are on screen at every width and the map is one press away.
I chose this over a permanent map strip on the card: the card stays the only big thing on the screen, and at 375 px a
nine-place strip would push the story below the fold.

```
THE WAR FOR MARS ────────────────
The Sons hold 2 of 9. If it ended this season: a truce.

  [S] Lykos · you    [L] Phobos      [L] The Institute
        │                  ┊                │
  [S] Yorkton ─────── [A] Agea ────── [B] Olympia
     fought over       ╱   │          ╱     │
  [T] Elysium        [J] Hellas      [B] Cydonia

Yorkton · House Augustus against the Sons of Ares

At the last battle, Mars is freed if the Sons hold:
▫ Agea                               not held
▫ Phobos                             not held
▪ Any two more                    2 of 2 held
If they hold nothing, the rising is crushed. Anything else is a truce.
```

- **The map** is a 3 × 3 grid. It isn't geography: this order lets all ten lanes between the nine places run straight
  between neighbours, so you can see what can be reached from where. Lanes are 1 px `--text-faint`; the lift from Agea to
  Phobos is dotted. Columns 16 px apart, rows 18 px.
- **A place** is a plate (`#100F0D`, 1 px `--hairline`, 2 px radius) with the holder's standard, its name (Small 12/16
  500), and the holder's short name (12/16 400, `--text-muted`: "Augustus", "Sovereign", "Sons of Ares"). The name
  adds " · you" where you are.
  - **Held by the Sons:** the plate fills with `--crust-3`, the torn standard's own cloth, and its 1 px border turns from
    `--hairline` to `--text-muted`, so the front shows as a line of outlined plates even without the fill. The holder's
    name is what says it.
  - **Fought over:** a dashed 1 px `--war` ring, 2 px outside the plate, and the words "fought over" (12/16 600,
    `--text`). The ring is outside so that the border still says who holds the place.
  - **Changed hands** since the last card: the words "changed hands", until Continue is pressed.
- **The fighting** is a list under the map: "Yorkton · House Augustus against the Sons of Ares" (attacker first), or
  "Hellas · in revolt against House Julii". One line per fight, in the map's order (left to right, top to bottom); two
  fights over one place put the war before the revolt, then go by the attacker's name. With none: "No one is fighting
  over any of them this season."
- **How near the end is** comes twice: the sentence above the map gives today's answer (**Mars freed**, **a truce** or
  **the rising crushed**), and the three rows under it give what is missing, each with a filled or empty square *and* its
  words. "Any two more" never counts past 2 of 2. The wording is the same on both sides: the rule doesn't change with
  who you want to win.
- **When the story is over** the three rows go, and the sentence becomes "It ended with **Mars free**", "It ended in **a
  truce**", "It ended with **the rising crushed**", or, if you were gone before the last field, "It was not over when
  your story ended." A war that ended has no fights: no ring is drawn, and the list says "No one is fighting over any of
  them." A war that was not over keeps its rings and its list.

**Fog of war.** Who holds a place, and that it is being fought over, is news everyone hears: exact, everywhere. How a
place feels stays a rumour word in Elsewhere, and unrest, oppression and garrison stay exact only where you are. The
map therefore never shows how strong a garrison is, or who is winning a battle.

**The rest of the tab** keeps its order: you are here, Where you've been, Elsewhere. Two changes:
- Where you've been drops the standard in Act 4, and its hint becomes "Exact, but only as of when you left. Who holds
  them now is above." Its frozen holder would otherwise contradict the map (Lykos under House Augustus, as of 739).
- On the rising side Elsewhere's hint reads "What reaches the rising: rumour, not numbers."

### How a holder is written
One rule for the map, the notes, the chips and the lists:
- **Full name**, everywhere but on a plate. The leading "The" of "The Sons of Ares", "The Sovereign (House Lune)" and "The
  Rim (House Raa and the Moon Lords)" is a capital only when it starts the line or the note; inside one it is "the". The
  same goes for the Institute. "House" always keeps its capital.
- **hold / holds:** the Sons of Ares *hold*. Every house, the Sovereign and the Rim *holds*.
- **Short name** (`short`), on a plate only: the full name without a leading "The " or "House " and without a closing
  part in brackets. So Augustus, Sovereign, Rim, Sons of Ares. A long one is never shortened further: it wraps between
  words, breaks inside a word only if that word alone is wider than the plate, and the plate grows.
- **Initial:** the first letter of the short name, except the Sovereign, whose standard carries **L**, for House Lune.
  That is a decision, not a tidy-up: S already belongs to the Sons of Ares, and on this map the two stand side by side.
  It applies wherever the game draws the throne's standard (`initialOf` gives S today).

### Cards about a place
- **A card about one place** (the place is cast from the map) has a **place line** under its title: the holder's
  standard, then "**Yorkton** · held by House Augustus · fought over". Plex Sans 13/18, `--text-muted`, the name 500
  `--text`. The last part shows only while it is true. The title and the text name the place themselves.
- **A choice about a place** has a **choice note** under its label: "House Telemanus holds it · by road from Yorkton", or
  "by lift" along the lane between Agea and Phobos.
  - It says **"it"** when the label names the place ("March on Elysium"), and names the place when the label doesn't
    ("Ask for help": "The Rim (House Raa and the Moon Lords) holds the Institute · by road from Olympia").
  - "By road from" names a neighbour held by the side that marches: the Sons on the rising side; on the Gold side your
    patron, else any other holder but the Sons. With several, the first in map order. With none, that part is left out.
  - It is Plex Sans 13/18 upright, `--text-muted`: the disabled reason's size, but brighter and never italic, so it
    can't be mistaken for a lock. A locked choice shows its reason instead.
- Names wrap; none is ever cut.

### Result: places taken and lost
One chip per place of the nine whose holder changed, before the meters, in the existing chip style: "Elysium taken ·
[standard] the Sons of Ares". The standard and the name are the new holder's.

| Who took it | On the rising side | On the Gold side |
|---|---|---|
| The Sons, from anyone | Elysium **taken** · the Sons of Ares | Elysium **lost** · the Sons of Ares |
| Anyone, from the Sons | Yorkton **lost** · House Bellona | Yorkton **taken back** · House Bellona |
| One house from another | Olympia **changed hands** · House Augustus | the same |

- No red or green: the word says which way it went, and in this act a place taken is not always good news.
- The chips cover the whole time since the last card, your order or not. A place that changed and changed back has no
  chip. After the player changes sides, the words are the new side's.
- **Meanwhile** also covers the nine places in Act 4, under "Meanwhile on Mars": places changing hands first, then where
  you are, then the other fighting, still at most 4 lines a season. A season with nothing: "A quiet season on Mars."
- The World tab's dot also lights when any of the nine changes holder or starts or stops being fought over.

### "Let the story end here"
The last choice of the morning-after card. It ends the game, so it must not look like a fourth plan.

- **Set apart:** a rule with "or stop here" in its middle (Small 12/16, `--text-muted`), 12 px above and 8 px below it.
- **Quieter:** no fill (the ghost button), the same border and its own key cap.
- **Says what you get:** the choice note reads "This is an ending: “You rose.”", or "“You kept your power.”" It is the
  exact heading the end screen will show.
- **Asks every time.** Pressing it, by mouse or its number key, opens the menu's inline confirm under it: "End your
  story in Autumn 744? End it here and you won't play the war." with **End it here** and **Play on**. Focus goes to
  **Play on**. `Esc` and Play on close it and return focus to the choice; number keys do nothing while focus is in it.
  Each new press of the choice asks again: Play on is never remembered. Pressing it while the question is open only
  moves focus back to Play on. Taking another choice closes the question and plays that choice. This is the only choice in the
  game that asks: every other ending follows from a story choice, while this one can be pressed by a stray `4` with the
  whole act still ahead. Neither button is gold.
- The replay log records it like any other choice. The confirm is the screen's, not the engine's.
- It leads to today's Act 3 ending, with the You panel as described under When this applies.

### End screen
Read from the run's Act 4 record, before the older endings. "Changed sides" means the player joined the rising at beat 5.

| Side | How it ended | Heading | Subline | Surface |
|---|---|---|---|---|
| Rising | Mars freed | You freed Mars. | *The Sons hold Agea, Phobos and two more.* | `--rising-surface` |
| Rising, changed sides | Mars freed | You helped free Mars. | the same | `--rising-surface` |
| Rising | the truce | You won a border. | *The Sons hold Lykos and Yorkton. The Society keeps the rest.* | `--rising-surface` |
| Rising, changed sides | the truce | You helped win a border. | the same | `--rising-surface` |
| Rising | crushed, you died | You died. | *The rising was crushed.* | Dead's surface |
| Rising | crushed, you lived | You went back underground. | *The rising was crushed, and you lived.* | Crust strip (Act 1's) |
| Gold | Mars freed, you died | You died. | *On the side that lost Mars.* | Dead's surface |
| Gold | Mars freed, you fled | You fled to Luna. | *Mars is free. On Luna you are still a Gold.* | `--act3-surface` |
| Gold | Mars freed, you showed yourself | You took off the mask. | *Mars is free, and it knows you were born Red.* | `--rising-surface` |
| Gold | the truce | You signed the truce. | *For the Society. The Sons keep Lykos and Yorkton.* | `--act3-surface` |
| Gold | crushed | You were on the winning side. | *The Society has won, and the mine you were born in is its own again.* | `--act3-surface` |
| Rising | died in the last battle, Mars freed | You died. | *Mars is free. You did not live to see it.* | Dead's surface |
| Rising | died in the last battle, the truce | You died. | *The Sons keep Lykos and Yorkton. You did not live to see the border.* | Dead's surface |
| Rising | died before the end | You died. | *The rising goes on without you.* If the Sons hold nothing: *The Sons hold nothing.* | Dead's surface |
| Gold | died before the end, or in a last battle that didn't free Mars | You died. | *With a Gold's face on.* | Dead's surface |
| Rising | broken, always before the end | You broke. | as for died before the end | Dead's surface |
| Gold | broken | You broke. | *With a Gold's face on.* | Dead's surface |
| Gold | exposed | You were found out. | *The Society knows you were born Red.* | `--sons` rule |

Why these words hold in every case they cover:
- **Mars freed** counts the others: "and two more" up to "and six more"; with all nine, *The Sons hold all nine places.*
  It never says the Society is gone, because houses can still hold up to five of the nine.
- **The truce**, in all four of its rows, names what the Sons hold: up to three places by name in alphabetical order ("Agea, Lykos and Phobos"),
  otherwise "five of the nine places". It never assumes Lykos, which they may have lost.
- **"You were on the winning side"**, not "You put down the rising": on the Gold side the houses can win while the player
  does the job badly or not at all.
- **"Its own again"**: crushed means the Sons hold nothing, so Lykos is not theirs. Both possible players were born there.
- **"With a Gold's face on"** makes no claim about who knew.
- The rising side can't be exposed: there is nothing left to find out.

**When the meters can end Act 4** (from `src/sim/events/advance.ts` and `effects.ts`):
- **On the reading card, never,** as long as every branch of every choice on it has an `end` effect. `advance` applies the
  choice's effects and, if one of them was `end`, returns at once; health, exposure and morale are checked only after
  that. So the card's own ending wins even with a meter at 0 or exposure at 100. (Effects after an `end` still apply,
  and a second `end` replaces the first, so a branch needs exactly one.)
- **On the last order card (beat 7), yes, if it doesn't chain.** It has no `end`, so health 0 gives dead, morale 0 gives
  broken, and exposure 100 brings the confrontation and then exposed. The map has not been read yet, so these are the
  "before the end" rows, and "The rising goes on without you" or "The Sons hold nothing" is true. If it **chains** to the
  reading card, the meters are not checked between the two, and nothing can end the game there but the reading card.
- So **broken never meets a finished war**, on either side, and needs no subline for one. Dying in a finished war is
  always a `dead` written on the reading card, and has its own row for each of the three outcomes.
- The reading card has to keep its half of this: no branch without an `end`. A content test should check it.

**Darrow** has the same endings. Died before the end and broken on either side add his Eo line after the Act 4 one (*The
rising goes on without you. Eo outlives you.*), and exposed keeps his own (*They know you for Darrow of Lykos.*). The
others don't mention Eo, who has a row in Your run.

**The You panel at the end:** after "You took off the mask" and after being found out in Act 4, the badge is the rising
side's ("Red · as everyone knows"), and the side line, the patron and Command's note are gone, so the panel never says "a
secret" or "serving House Augustus" beside a heading that says otherwise.

**Your run** gains, for a game that played Act 4:

| Row | Where | Value |
|---|---|---|
| Act IV | after Act III | "The war for Mars · 12 seasons" |
| Your side | after The Strike | "the rising" / "the Society" / "the Society, then the rising from Winter 745" |
| The war | next | "Mars freed" / "a truce" / "the rising crushed" / "not over when your story ended" |
| The Sons held | next | "Agea, Lykos, Phobos, Yorkton (4 of 9)" / "all nine" / "nothing" |

**Exposure at the end** shows only for a game that ended on the Gold side with the secret kept or found out; it is left
out on the rising side and after the mask came off. The Strike, Command and The Sons keep their rows and words.

### States

| State | What shows |
|---|---|
| No fighting anywhere | No dashed plates; the list's one line: "No one is fighting over any of them this season." |
| All nine held | Nine crust plates; "The Sons hold 9 of 9. If it ended this season: **Mars freed**." |
| None held | No crust plates; "Sons hold 0 of 9 · the rising crushed" in the war row; "**the rising crushed**". The act goes on until its last beat |
| A long place or house name | Wraps inside its plate; every plate grows to the tallest, so the lanes still meet. On cards, chips and lists it wraps onto new lines |
| Loading | The usual skeleton under the war row, with "Word is on its way from the front…". The side panels show the current state |
| Finished before Act 4 existed | No war row, side line, war section or new rows: Act 3's end screen |
| Stopped at the morning after | Act 3's ending, with no war section or new rows; a rising player's You panel stays the rising side's |

### Accessibility
- **Focus order:** top bar, You, the war row's button, the choices, the tabs. A new card or result still takes focus on
  its title, so the war row is not read out each time; `Shift+Tab` from the title reaches it.
- **The war button** is named "Sons hold 4 of 9 · a truce if it ended this season. Show the war in the World tab", which
  starts with its visible text. It selects the World tab, opening the drawer or sheet where there is one, and moves
  focus to the tab. Every way of closing what it opened returns focus to the button: `Esc`, the close button, Tabs, and
  at 375 px the bottom bar's **Card**. (Card only closes the sheet today, so the build has to add that.) Number keys do
  nothing while it has focus, as on any other control.
- **The map** is a list, "Who holds the nine places", read row by row: "Yorkton, held by the Sons of Ares, fought over".
  The full holder's name is in the accessible name and the tooltip; the short name is what is drawn. Lanes and standards
  are `aria-hidden`: the choice notes say in words what a lane means for you ("by road from Yorkton").
- The squares in the three rows are `aria-hidden`; the words "held" and "not held" are the row.
- **The ending choice** is named "Let the story end here, ends the game", described by its note, with `aria-expanded` and
  `aria-controls` for the confirm. That is a `group` labelled by its visible question, "End your story in Autumn 744?".
  Play on, which gets the focus, is `aria-describedby` the visible sentence after it, "End it here and you won't play the
  war.", so a screen reader hears the question, the button and what ending costs.
- Chips are text in reading order. The side-change chip comes first.
- **Contrast** on the `--crust-3` plate: `--text` 12.7, `--text-muted` 6.3. Against the panel: the held
  plate's `--text-muted` border 7.7, the dashed `--war` ring 6.3. The Sons'
  letter on its cloth is 3.9; it is decoration there, since the plate says "Sons of Ares".
- Every control is at least 44 px tall, 48 px under 768 px.

### Motion

| Element | Animation | Trigger | Duration | Easing |
|---|---|---|---|---|
| Side change | the frieze dissolves into the crust | the result that changes sides | 1200 ms, once per game | ease-in-out |
| A plate that changed hands | fade in | result shown | 400 ms, once | ease-out |

Nothing on the war map pulses. Reduced motion makes both a cut.

### Responsive
- **≥ 1280:** the war section heads the side column, 326 px wide inside; the map and the fighting fit above the fold.
- **1024 and 768:** it is in the drawer, at the same width. The war row on the card is how you see the count.
- **375:** it is in the World sheet, at 343 px. The war row takes one line on the rising side (two with "the
  rising crushed") and two on the Gold side.
- No sideways scroll at any width.

### What the build needs from the selectors
Names and types only. `selectors.ts` decides every fact; the components choose only the words given above.

```ts
type WarSide = 'rising' | 'gold';
type WarOutcome = 'freed' | 'truce' | 'crushed';
type HolderRef = ControllerRef & { short: string };        // "Augustus", "Sovereign", "Sons of Ares"

// PlayerView
side: WarSide | null;                 // null: no Act 4 in this game; kept when it ended at the morning after
secretOut: boolean;                   // the rising side, "took off the mask", or found out in Act 4
servingFallen: boolean;               // Gold side: the patron is gone or was the Sons ("serving the Society")
// exposure is null on the rising side; patron is null there too

// warView(state): WarView | null, null also when the game ended at the morning after (so is RunSummary.act4)
interface WarView {
  phase: 'on' | 'over' | 'stopped';   // over: the last beat read the map; stopped: the game ended before it
  places: { location: NamedRef<LocId>; holder: HolderRef; sons: boolean; fought: boolean; here: boolean }[]; // 9, map order
  held: number;
  fights: { location: NamedRef<LocId>; kind: 'war' | 'revolt'; attacker: NamedRef<FacId>; holder: NamedRef<FacId> }[];
                                      // in map order; [] once phase is 'over', and no place is `fought` then
  agea: boolean;
  phobos: boolean;
  more: number;                       // held places other than Agea and Phobos
  outcome: WarOutcome;                // what the map would give now
}

// PendingView and ChoiceView
place: PlaceNote | null;
endsStory?: boolean;                  // ChoiceView: "Let the story end here"
joinsRising?: boolean;                // ChoiceView: the change of sides
interface PlaceNote {
  location: NamedRef<LocId>;
  holder: HolderRef;
  fought: boolean;
  from: { location: NamedRef<LocId>; lane: 'surface' | 'orbit' } | null;
  named: boolean;                     // the choice's label names the place, so the note says "it"
}

// Change, two more kinds
| { k: 'place'; location: NamedRef<LocId>; to: HolderRef; word: 'taken' | 'lost' | 'taken back' | 'changed hands' }
| { k: 'side'; to: 'rising' }

// RunSummary
act4: {
  side: WarSide;
  changedSides: string | null;        // the season, "Winter 745"
  outcome: WarOutcome | null;         // null: the game ended before the last beat
  fate: 'underground' | 'fled' | 'unmasked' | null; // the living endings that need their own heading
  held: NamedRef<LocId>[];            // by name
} | null;
```

- "Changed hands" on the map comes from the shown result's `place` changes, so `WarView` needs no "before".
- `meanwhile` and `changedTabs` change as described above. `ACT_PLACES` gains `4: 'the war for Mars'`, and the end
  screen's list of Roman numerals gains IV.

### For the content tickets
- Every branch of the reading card needs exactly one `end` (see When the meters can end Act 4).
- The rising side's exposure has to stop counting in the engine, not only on screen: at 100, `advance` would still end the
  game as exposed.
- The three living fates need a flag each (went underground, fled, took off the mask); dying is read from the status.
- "Fled to Luna" should move the player to Luna, or the You panel will say "at Agea".
- End texts must not say the Society has left Mars while houses still hold places on the map.
- If the act number changes only when the player plays on, the morning-after card's top bar says Act III; the design works
  either way, as long as the side and the war are already set on that card.

### Round 1 of the design gate, and what changed

| # | Critic's issue | Change |
|---|---|---|
| 1 | No row for a rising player who dies in the last battle of a truce (blocking) | Row added; when the meters can end the act is worked out from the engine and written down |
| 2 | Stopping at the morning after turned the panel back to "a secret" | The rising side's panel stays |
| 3 | The three rows didn't say when the map is read | "At the last battle, Mars is freed if the Sons hold:" |
| 4 | The war button gave a count without its meaning | It adds today's outcome, and wraps |
| 5 | The subline for a Gold player when the rising is crushed | "The Society has won, and the mine you were born in is its own again." |
| 6 | Rules for holders were left to guess | "How a holder is written", the list's order, the finished war's line |
| 7 | Type sizes weren't listed | Listed in Token additions; the plates' 11/14 became 12/16 |
| 8 | The confirm's name and description | Labelled and described by its visible words; it asks every time |
| 9 | Focus after the sheet closes | `Esc` and Card both return to the war button |
| 10 | The front showed only by fill | A `--text-muted` border on held plates; the fighting ring moved outside |

Decided at the gate: the single confirm, the three rows and "You freed Mars." stay; the Gold side line is "With the
Society, still hidden".

## Follow the books addendum (ticket C.4)

A new game can be made in a world that follows the books (`docs/CANON_MODE.md`). Four places change: the new-game form,
the rows that name a save, the end screen, and the crash repro. No new colours, type styles or components. Nothing
changes on the cards, the result or the side tabs: what the nudges bring is ordinary world news.

### New-game form
In order: Who are you?, the name, the seed, **Follow the books**, Start and Cancel.

- One native checkbox in the menu's `.game-check` row: 20 px box, `accent-color: --accent`, at least 44 px tall, the
  whole row its label, "Follow the books" in Plex Sans 12/16 500 `--text`. **Off** every time the form opens. On the
  title screen the input is 20 × 20 with `min-height: 0` and `margin: 0`; the row is 48 px tall below 768 px, and its
  words stay `--text` (it is not styled as a field label). Focus: the 2 px gold outline goes round the whole row.
- Its help sits under it in the seed help's style, tied by `aria-describedby`, and is always shown, so nothing moves
  when the box is ticked: "Wars and deaths in the world around you are nudged toward the novels. Your choices still
  come first."
- Changing who you are keeps the box as it is. It means the same for both characters.
- `color-scheme: dark`, as on the radios, keeps the empty box from being a white square.

The viewer has a switch for the same thing, because there it acts at once. Here it is one field of a form that acts on
Start, so it is a checkbox.

### Saves
A row's second line, and Continue's one line, name it only when it is on, before when it was saved:
"an original Red · follows the books · saved today 14:02". Continue: "Winter 738 · Darrow of Lykos · follows the books ·
autosaved today 14:31", or at its longest "Winter 738 · Doran of Lykos, an original Red · follows the books · autosaved
today 14:31". It wraps; it is never cut. A save from before this choice is an ordinary game and reads as one.

An exported file says so too: `red-rising-seed42-darrow-books-winter738.rrsim.json` (`-books` after the player, only
when it is on), so the two games a seed can hold never share a name.

### End screen
- "This game" says so after the seed: "Seed 42 · follows the books · as Darrow of Lykos · 44 choices · Spring 741".
- "Play seed 42 again" keeps it, as it keeps who you were. New game opens the form with the box off.
- Copy replay carries it (`--canon`), and "Watch this world go on" opens the same kind of world.
- *The books so far* isn't on the end screen or anywhere in the game: before the end it would tell what is coming, and
  afterwards "Watch this world go on" leads to the viewer, whose Books tab holds the list for the played game.

### Crash repro
It carries `"canon": true` and the `--canon` flag only when the game follows the books, so other repros are unchanged.

### States
| State | What shows |
|---|---|
| Form opened, or opened again | Box empty, help shown |
| Ticked | Box filled gold with its check; nothing else moves |
| Bad seed | The error line stays under the seed help, above the box, which keeps its tick |
| No books in the content (tests only) | No box and no help |

### Accessibility and widths
Tab reaches the box after Random seed and before Start; Space toggles it. It is read as "Follow the books, checkbox, not
checked" with the help as its description. At 375 px the help wraps to two lines. The form is about 90 px taller, so the
short-window rule moves from under 820 px to under 980 px tall (foot 16 px from the bottom, height `100% - 32px`): Start
and Cancel show without scrolling in a 900 px window, with the seed error too. Below about 750 px the panel scrolls. No
motion.

### Review
Round 1 of the design gate asked for three changes, all made above: the short-window rule, the box's size on the title
screen, and the exported file's name.

## A Gold of a small house addendum (ticket G.7, part 1: Act 1)

A new game can be played as a third person: the child of a small, indebted Gold house (`docs/GOLD_STORY.md`; "the heir"
in the code). They were born Gold, so nothing about their face is a secret. What they hide, from their first treason on,
is what they have done. Eight places change: the new-game form, the names on saves, replays and files, the You panel, the
People tab, the World tab, the card's strip, the end screen and a game opened in the viewer. No new colours, type styles
or components. The original Red's and Darrow's screens stay as they are, except that the form has a third row.

**The rule behind all of it:** nothing on this player's screens calls them Red, Carved, a clan member or a miner. What
differs is read from the Color they were born (`trueColor`) and from the treason flag, never from their name.

### New-game form
A third row under "Who are you?", last, in the same style as the other two:

| Choice | Line under it |
|---|---|
| **A Gold of a small house** | A house in debt. Your family pays for what you do. |

- The original Red stays the default every time the form opens.
- **The name** is a box they can fill in, as for the original Red. The label becomes "First name (your house’s is
  added), or blank", and the placeholder is "Portia". Typing "Portia" gives "Portia au Valerii"; blank gives a name the seed
  picks. A name with a space in it is kept as typed. The label carries the whole rule, so there is no extra help line and
  the form keeps its height when you switch: the panel is held at its foot, so a line added here would push the choices
  up from under the pointer.
- Each of the two keeps their own typed name while the form is open, so a "Doran of Lykos" typed for the Red never becomes
  a Gold's, and each comes back when you switch back.
- The title line above the form ("A Red of Lykos, a mine under a green world.") is the game's own tagline, not a
  description of the choice below it, and stays.

### Saves, replays and files
- They can be given any name, so like the original Red they are named by what they are. A save's second line starts "a
  Gold of a small house · saved today 14:02"; Continue reads "Winter 738 · Portia au Valerii, a Gold of a small house ·
  autosaved today 14:31". It wraps; it is never cut.
- "This game" on the end screen: "Seed 42 · as Portia au Valerii, a Gold of a small house · 13 choices · Autumn 739".
- The replay command, and with it the crash repro, has `--heir`. An exported file is
  `red-rising-seed42-heir-winter738.rrsim.json` (`-books` after `-heir`).

### You panel
Under the name, then where they are, as for everyone:

| State | The Color lines | Exposure |
|---|---|---|
| Nothing to hide | Gold pip, "Gold · House Valerii" | Not shown |
| Treason, in any act | The same line, then in the secret style "guilty of treason, a secret" | The meter, with "how close the world is to finding out what you did" |
| Named a traitor, or with the rising | Gold pip, "Gold · a traitor, as everyone knows" | Kept at the end when it is what ended the game, without its note, since there is nothing left to find out; gone once it means nothing |

- "House Valerii" stands where "Clan Omicron" does. It is the family's name, also when the player typed a different one.
  Dead relatives count, so it stays when the family dies; it is left out only in a world with no such relatives (tests).
- The house is not on the Houses tab, on purpose: that tab lists the powers of the Society, and this house holds nothing.
- The secret line has no pip: the Red's small pip shows the Color they were born, and here there is no other Color.
- The meter appears with the first treason, in the result of that very card, whose chip reads "Exposure 0 → 8".
- Three stat tips are worded for the Red's life, so a Gold has other words: "Might: strength and nerve in a fight",
  "Bearing: how you carry yourself; what other Golds judge you by" and "Lore: what you know of history, ledgers and the
  Society". Cunning is the same.

### People tab
- **Family**, in the usual order (the living first, then by name): "your parent", "your younger sibling", "your nurse".
  The original Red's parent still reads "your mother".
- There is no Clan group. A miner met on a card is under **Others**, as "from Omicron" or "a Red of Lykos".
- All relatives dead: the group stays, each name struck through with how and when, as now. No relatives in the world
  (tests only): the group is left out, and "You don't know anyone yet." shows if nobody else is known either.

### World tab and the card's strip
- "Elsewhere" says "What reaches a Gold's ears: rumour, not numbers." from Act 1 on. Home is Agea, which mines nothing,
  so it has no He-3 line; Lykos has one while they are there, since they keep its books.
- The strip in Act 1 is the **Gold frieze** (`--act2-surface`, as in Act 2): it means the court, and they were born to
  it. It never plays the Carving's dissolve, also when a Red's game was open in the same page before. Act 3 and 4 as for
  everyone.
- The first card's skeleton says "The house wakes…", not "The mine wakes…".

### End screen
For the endings Act 1 can have:

| Ending | Heading | Subline | Surface |
|---|---|---|---|
| won, in Act 1 | You left for the Institute. | *With nothing to hide.* / *With a secret nobody has found.* | The Gold frieze |
| dead | You died. | *Your house goes on without you.* / *Your house ends with you.* | Dark |
| broken | You broke. | *Your house goes on without you.* / *Your house was already gone.* | Dark |
| exposed | You were named a traitor. | *Your house falls with you.* / *You were the last of your house.* | `--sons` rule |
| quiet | You chose a quiet life. | none | The Gold frieze |

"Won" chooses by treason; the others by whether a parent or sibling is alive at the end (the nurse is family, but not of
the house). **Your run**, after the acts (Act 1 reads "Agea · 11 seasons", not Lykos):

- **Your family**: "all alive at the end"; else "2 of 3 alive at the end · Wren, your nurse, hanged, Autumn 739", one
  part for each of the dead; else "none alive at the end · …". They aren't repeated under **Lost**.
- **Treason**: "none", "still a secret" or "everyone knows".
- **Exposure at the end** and **Knew your secret** only if there was treason.
- No row speaks of Eo, a hanging of your own, or a clan.

The Act 2–4 endings get their own words with their cards (tickets G.4–G.6). Until then they keep the existing headings,
sublines and surfaces, except the lines that are untrue of a Gold:

| Existing line | For this player |
|---|---|
| You were found out. (any act, any subline) | You were named a traitor., with the sublines above |
| A Red someone may yet name. | Somebody may yet name you. |
| A Red no one will ever know. | Nobody will ever know what you did. / with no treason: You had nothing to hide. |
| With a Gold’s face on. | On the Society’s side. |
| You took off the mask. *Mars is free, and it knows you were born Red.* | You told them what you did. *Mars is free, and it knows whose side you were on.* |
| … and the mine you were born in is its own again. | … and Lykos is its own again. |
| You chose a quiet life. / You went back underground., on the crust strip | The same words, on the Gold frieze |

**After the war (tickets G.4–G.6 are built).** The heading still says how the war ended. The heir's own end is one short
sentence after the subline, so nothing is added to the layout:

| What became of them | The sentence |
|---|---|
| A Gold among the free | You stayed, and carried for your living. |
| The good servant | You still keep the books. |
| Named a traitor | Your own people have not forgiven you. |
| Home to their house | You went home. (Left out on Luna) |
| The last of their name | Your name stops with you. |

So: "You won a border. *The Sons hold Lykos. The Society keeps the rest. Your own people have not forgiven you.*" These replace a
line that would be untrue:

| Existing line | For this player |
|---|---|
| You went back underground. *The rising was crushed, and you lived.* | You slipped away. *The rising was crushed.* and the sentence above, on the Gold frieze |
| You died. *The rising was crushed.* | …*You died among them.* or *You gave yourself up for the others.* |
| You died. *On the Society’s side.*, after reading out the true count at the triumph | You died. *You read them the true count.* |
| You were named a traitor. *Your house falls with you.*, after a confession that spared the house (any act) | You were named a traitor. *You said it was only ever you, and they left your house alone.* |

"You told them what you did." and every death not listed keep their sublines alone.

### In the viewer
A saved game of theirs opens like any other ("Winter 743 · Portia au Valerii · Act I"), and their house is in its people.
"See it without you" goes back to a world without the house.

### States

| State | What shows |
|---|---|
| Form opened, or opened again | The original Red chosen, three rows |
| Long names ("Maximiliana-Theodora au Calpurnii") | They wrap in the You panel, the status strip, the People rows, Continue, the slots and the end screen; never cut, no sideways scroll. A typed name has no length limit and may have no spaces, so each of these breaks anywhere if it must (`overflow-wrap: anywhere`). In the strip only the name wraps (`min-width: 0; white-space: normal`): Health, Morale and the caret stay on one line, and the strip grows past its 44 px. A name that fits looks as it does now |
| Loading, crash, bad seed, full storage | As for the others |

### Accessibility and motion
- The radios are read "A Gold of a small house, radio button, not checked, 3 of 3", then the line. Arrow keys go round
  the three; `Tab` still enters the group once. The new label is the name box's accessible name, so it is read out in
  full.
- "guilty of treason, a secret" and "a traitor, as everyone knows" are plain text in reading order; no meaning rests on a
  colour. The Exposure bar is an image named "Exposure 8 of 100", as before.
- The strip is decoration and hidden from screen readers. Sublines are part of the end heading, which takes focus.
- Rows and controls keep their sizes: at least 44 px, 48 px under 768 px.
- No motion added. Reduced motion changes nothing here, since the strip never dissolves for this player.

### Widths
- **1440 and 1024:** the form is about 75 px taller (the new line fits on one row). The short-window rule therefore moves
  from under 980 px to under 1080 px tall (foot 16 px from the bottom, height `100% - 32px`), so Start and Cancel still
  show without scrolling in a 900 px window, with the seed error too; a browser test checks 900 px and 1080 px. In a
  shorter window the panel scrolls inside itself, and a seed error scrolls it to its foot, so the error, Start and
  Cancel are all in view.
- **375:** the line under the new choice wraps to two lines, the name's label stays on one, and the panel
  scrolls inside itself. The end screen's labels sit above their values, as now, so the family's row has the full width.

### Review
A separate design critic asked for four changes in round 1, all made above: long names in the status strip, the exact
replacement lines for the later endings, a clearer name label, and a miscount. It accepted the design in round 2.
For the endings after the war it asked for three changes: a confession that spares the house is recorded as one, and two
sentences claimed more than their endings do. It accepted them in round 2.

## The years after the war addendum (ticket E.5)

**Status**: accepted by the design critic in round 3.

Act 5 (`docs/EPILOGUE_STORY.md`) is six to eight cards over ten years, with no enemy and no way to lose. The screen has
three jobs: say **how much time has passed**, tell you **the few things that happened to people you know**, and otherwise
**get out of the way**. Most of this addendum takes things off the screen. The layout stays, there are no new colours,
and the only new type style is a use of an existing one (the section title).

**When this applies.** From the first card after the war's last one, until the game ends.
- **The war's own last result** (the ending's text) is still Act 4's: its strip, war row, chips, panels, top bar and World
  tab, unchanged. The engine has already begun Act 5, so the store marks this result (`settlesWar`, like `opensWar`) and
  the screen reads the state as Act 4's until Continue is pressed.
- **One rule for a game that has ended: unless beat 1 was played, it reads as Act IV everywhere:** top bar, saves, panels, end
  screen. So "Let the story end here" on the first card gives exactly the end screen from before the epilogue existed,
  and so does the one page for the dead, except that its text is that page's.
- **The result of a card that ends the years** (stopping at once, the dead's page, the last page) keeps the years' look:
  bar, strip, panels and World tab change only when Continue shows the end screen.
- **Old saves** of finished games have none of it.

### Top bar

| Width | First card | Later |
|---|---|---|
| ≥ 1024 px | WINTER 750 PCE · AFTER THE WAR · LYKOS | WINTER 752 PCE · 2 YEARS AFTER THE WAR · LYKOS |
| 768–1023 px | WINTER 750 PCE · AFTER THE WAR · LYKOS | WINTER 752 PCE · 2 YEARS ON · LYKOS |
| < 768 px | Winter 750 · after the war | Winter 752 · 2 years on |

- It stands where "Act IV" stood. The count is whole years since the peace; one is "1 year after the war" / "1 year on".
- The Roman year stays under it. The bar cross-fades with each new season, as now.
- The live region says "Winter 752, 2 years after the war", at every width.
- The dead have no years to count: their one card says "After the war".
- The place is left out for the dead, and for somebody who went away (beat 1) until a card moves them to a place the map
  has: nobody could say where they are.
- Measured: the long count wraps to two lines beside Tabs and Menu at 768 px, so the short one is used under 1024 px.

### The card
- **No war row, no exposure, no choice notes about places.** The title follows the strip directly.
- **The eyebrow** is "Post bellum · Winter 752" (it was "Fatum"). Decoration, hidden from screen readers.
- **The strip** is the one your ending will have: the risen crust if you freed Mars or won a border, the plain crust in
  hiding, the lintelled frieze if you stayed a Gold, the plain frieze for the heir who slipped away, dark for the dead.
  So the strip never changes between the first card and the end screen.
- **"Let the story end here"** looks and works as on the morning after (rule, ghost button, note, question, focus). Its
  note quotes your own heading: "This is an ending: “You won a border.”" The question: "End your story in Winter 750? End
  it here and you won’t play the years after."
- **Loading:** "The years go by…".

### The result: time passing
The block that is "Meanwhile in Lykos" becomes the time that passes, and its heading says how much:

```
INTEREA
Two years pass.
DEATH        Brigid of Lykos, your mother, died of old age at 71.
BIRTH        Aurelia au Valerii was born to Portia au Valerii of House Julii.
SUCCESSION   Livia au Bellona became head of House Bellona after her father.
LAND         House Augustus seized Hellas from House Julii.
+2 more in the Chronicle
```

- **The heading** is the quiet line between two cards, in the section title's style. It is worded from the seasons that
  really passed: "A season passes."; four are "A year passes."; whole years "Two years pass."; anything else "Three
  seasons pass.". Numbers are words up to ten.
- **The news is chosen**, never the full list of eight seasons. Only these: somebody you know died; a child was born to
  somebody you know; one of the nine places has another holder than before; a house fell; a house has a new head (one
  line per house, its latest). In that order of importance: your family and the people you have met before the rest of
  your clan. (The heir has no clan; their house is their family.)
- **At most five lines**, shown oldest first. The rest is "+N more in the Chronicle", which counts only chosen news and
  opens the Chronicle on All.
- **None:** "No news of anyone you know."
- **No time passed** (a second card in the same season, or the last page): the whole block is left out.
- **Chips** are only what the choice did: health, morale, opinions, memories. Deaths and places are in the news, so
  they get no chip; Command, exposure and trust are over.

### You panel
Leaves out Exposure, Command, the Sons' trust, the side line and "serving …". Health, Morale, the stats and Known to stay.
A secret nobody found is still said ("born Red, a secret"; "guilty of treason, a secret"): it is who you are, not a danger.
The status strip loses Command.
- **Gone away:** "gone where nobody knows you" stands where "at Lykos" did, until a card moves them.
- **On the dead's one card:** the name and Color, "dead since the last battle", What you are and Known to; no meters. The
  strip under 1024 px says the name and "Dead".

### World tab: Mars after the war
The war section's place and its map, with other words:
- Title **Mars after the war**; the sentence "It ended in **a truce**. The Sons hold 4 of 9."
- The map shows who holds the nine places **now**. If any has changed since the guns stopped, a line under the map says
  so: "Changed hands since the peace: Hellas and Olympia."
- Who held each place when the guns stopped is worked out from the chronicle, by taking back every change since. The line
  under the map is in the place line's style (Plex Sans 13/18, `--text-muted`).
- For the dead, and for somebody gone away, no plate says " · you", and the section on their place is headed "Lykos ·
  where you were last".
- The three "what is missing" rows and "No one is fighting…" are gone. If houses do fight over one of the nine, its
  plate keeps the dashed ring and the list names the fight, since the Houses tab says so too.
- Elsewhere's hint reads "What reaches you: rumour, not numbers."

### End screen
- **Heading, subline, strip and the ending's text** are today's. The Sons' places named in them are the ones they held
  when the guns stopped, so ten years of history can't rewrite the heading.
  The ending's text is the one the war's last card gave (`state.ending.text`), and is the same text again.
- **The closing line**, only after the last page was played: under the ending's text, a section title "Ten years later",
  then the last page's own words (the last result's end text) in the story style. As with every ending, the choice's
  result shows only what you chose, and Continue shows the words: here for the last page, and in the text's place for the dead.
- **Your run** gets a second part under a section title, **The years after**:

| Row | Values |
|---|---|
| How long | "ten years" |
| Where you lived | "Lykos · you took a post" / "Lykos · you worked with your hands" / "where nobody knew you", with the place before it only once a card has moved them |
| Who came to the door | "Cassius au Bellona · it is settled" / "Cassius au Bellona · it isn’t over" / "nobody you knew" / "you didn’t open it", when it isn’t over and nobody was named |
| What was built | "a school" / "a wall, with the names on" / "nothing new: the old machinery was kept" / "nothing: it went on bread" |
| Your own people | "you stayed close" / "you lived apart" / "nobody was left" |
| The one who asked | "you told it as it was" / "you told it kindly" / "you said it was somebody else" |

- A row without an answer is left out. Act IV's length stops at the peace.
- Command, Exposure and The Sons "at the end" are left out after the years: they were true ten years before. The Sons
  held stays, as of the peace.

### Saves
"Winter 752 · Doran of Lykos · After the war", in the slots, Continue and the viewer's list, instead of "Act V".
A game that stopped at once, or died, keeps "Act IV" once it is over.

### States

| State | What shows |
|---|---|
| First card | "After the war"; the ending choice set apart |
| Small card in the same season | The beat's result has no time block; the card follows |
| Nothing happened | "No news of anyone you know." |
| Long names | Wrap; never cut |
| Everybody dead | The news has only houses and places |
| Loading, crash | As elsewhere |

### Accessibility
- "Two years pass." is an `h2`, so it is in the heading list and in reading order after what you did. It isn't a live
  region: focus is on the result's heading and the reader comes to it.
- "The years after" is an `h3` inside Your run and labels its own list. "Ten years later" is an `h2`.
- The question's group is labelled and described by its visible words, as on the morning after.
- Targets, focus order and number keys don't change. With no war row, `Shift+Tab` from the title goes to the You panel.

### Motion

| Element | Animation | Trigger | Duration | Easing |
|---|---|---|---|---|
| "Two years pass." | fade in | result shown | 400 ms, once | ease-out |

Nothing waits for it: Continue works at once. Reduced motion shows it at once.

### Responsive
- **1440, 1024:** as above. **768:** the short count. The readout stays on one line at all of them.
- **375:** the short count fits beside Menu on one line. The confirm's two buttons wrap under the question. The years'
  rows put labels above values, as the rest of Your run. No sideways scroll.

### Round 1 of the design gate, and what changed

| # | Critic's issue | Change |
|---|---|---|
| 1 | Two texts, one source; where the dead read theirs | Both sources named; the dead's page text takes the ending text's place on the end screen, as the ticket asks |
| 2 | "Lykos" can be false for someone who went away | No place in the bar, the panel, the map or Your run until a card moves them |
| 3 | The door can have no name | "you didn’t open it" |
| 4 | Stopped at once, or died: the state is already Act 5 | One rule: without beat 1 an ended game reads as Act IV everywhere |
| 5 | The dead page's panels | "dead since the last battle", no meters; the strip says "Dead" |
| 6–11 | Words for time, one line per house, 768 px, styles, holders at the peace, the last result | All written in above |

**Round 2:** NEEDS CHANGES, one blocking item and two minor.

| # | Critic's issue | Change |
|---|---|---|
| 1 | "Lykos" for someone who fled to Luna (blocking) | Already right in the game: those endings of Act 4 move the player to Luna, so every place reads Luna. A test now holds it. Going away from Luna without a card saying where counts as away |
| 2 | The short count at 768 px wasn't built | Measured, and built for every width under 1024 px |
| 3 | The closing result flipped back to Act IV | It keeps the years' look until the end screen |

**Round 3:** ACCEPT, no issues left.
