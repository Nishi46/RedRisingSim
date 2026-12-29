# Content guide: writing events

This guide is for whoever writes event cards. An event is a typed object, an `EventDef`. The types in
`src/sim/events/dsl.ts` are the schema, so the compiler catches a misspelt field or an unknown kind. When this guide and
the code disagree, the code wins: fix the guide.

Events live in `src/content/events/`: Act 1 cards in `act1/`, Act 2 in `act2/`, Act 3 in `act3/` (each with a
`memory.ts` of callback cards), world reactions in `world/` (ARCHITECTURE.md §3). Each
folder exports a list, and `src/content/events/index.ts` joins them into `events`. Run `npm run lint:content` after
every change.

## The player

The player is an original young Red of Lykos (`src/content/player.ts`), or Darrow, or the **heir**: a Gold of a small,
indebted house at Agea that keeps the quota books for Lykos (`docs/GOLD_STORY.md`). See *Cards for a Gold* below before
writing a card that all three can draw. What follows is about the original Red. Unless he is the player, Darrow is an NPC the
world runs, like everyone else.

The player's own people are original NPCs of Clan Omicron at Lykos (`src/content/npcs.ts`): Sorcha (mother, tag
`parent`), Tadhg (older brother, `sibling`), Brigid (sweetheart, `beloved`), all tagged `player-family` and `omicron`, and
the clan elder Faolan (`omicron`, `elder`). They start fond of the player (`lykosRed.opinions`). The world runs them like
everyone else, so any of them may already be dead when a card wants them: cast them with an `optional` role, or give
the card a variant for when they're gone.

So never cast the player's own family with Darrow's family tags. `tags: ['family']` or `['lambda']` finds Darrow, Eo,
Kieran, Narol and the rest of *his* family. Use them only when the card is about Darrow's family as other people.

## The fields of an EventDef

| Field | What it is |
|---|---|
| `id` | Unique. Dot-separated lowercase segments of `a-z`, `0-9`, `_`, at least two: `a1.mine.cave_in`, `a1.spine.03_tragedy`, `world.revolt`. Start with the act (`a1`, `a2`) or `world`. |
| `act` | `1`, `2`, `3`, `4` or `'any'`. The card is only drawn in that act. World reactions are usually `'any'`. |
| `kind` | `'spine'`, `'world'` or `'ambient'`. See *How a card is picked*. |
| `unique` | `true`: fires at most once per game. Use it for every spine beat. |
| `cooldown` | Seasons before the card can fire again. 0 or more. |
| `weight` | How likely an ambient card is, against the others that are eligible. Above 0. The default is `EVENT_WEIGHT` (10). |
| `weightMods` | `[{ when: Condition, mul: number }]`. Each one whose `when` holds multiplies the weight. `mul` is 0 or more; 0 switches the card off while `when` holds. |
| `cast` | The NPCs the card needs, by role name. See *Casting*. |
| `conditions` | All must hold for the card to be eligible. |
| `title` | The card's heading. May use template variables. |
| `text` | The card's body. May use template variables. |
| `choices` | 2 to 4 options. Each is `{ label, requires?, effects, resultText?, tags? }`. |
| `trigger` | `'confrontation'`: never drawn as an ordinary card; shown once, forced, when exposure reaches 100. See *Exposure*. `'chain'`: never drawn as an ordinary card; shown only when another card chains to it. |
| `place` | Picks a place from the live map when the card is drawn. See *Act 4: the rising*. |

A choice:

- `label`: the button text.
- `requires`: conditions. If one fails, the choice is shown but disabled, with the reason.
- `effects`: what happens, applied in order.
- `resultText`: shown after the player picks it.
- `tags`: content tags the linter checks. `'redInstinct'` marks a choice where the Red shows through (mercy to a
  lowColor, mining slang, flinching at Gold cruelty); it must raise exposure. `'conscience'` is the same choice on a
  card for a Gold. `'treason'` marks an act against the Society: a Gold who takes it has a secret from then on (it sets
  the flag `treason`, before the choice's effects). It does nothing for a Red.

## How a card is picked

Each season shows 1 or 2 cards. Then the world ticks. A second card appears only for a world reaction. For each card the
engine takes the first of these that has something (ARCHITECTURE.md §6, §8):

1. A `chain` from the previous choice: the next card of the same scene.
2. A **spine** card whose conditions all hold. Spine cards are the act's backbone, gated by turn and flags.
3. A **world** card, if one is eligible, at a 60% chance. World cards react to what the last world tick did (a revolt,
   a war, a crackdown, a missed quota), usually with a `happened` condition.
4. A weighted random **ambient** card, among those whose conditions hold. `weight` × each matching `weightMods.mul`.

A card is never eligible if its act doesn't match, if it is `unique` and has fired, if it is in its cooldown, if a
condition fails, or if a required role can't be cast.

How the season plays out (`src/sim/events/advance.ts`):

- After the season's first card, a **second card** comes only if a world card is eligible that hasn't been shown this
  season (no 60% roll for it). Otherwise the world ticks and the next season starts.
- A **chained** card doesn't use up one of the season's two cards. It is checked only against its own conditions and
  cast (act, `unique` and cooldown don't apply), and it is a content error if those fail.
- An `end` effect ends the game at once. Health or morale at 0, or exposure at 100, ends it **after the scene's last
  card**, so a chain can give a last chance before the end.
- If no card at all is eligible, the world keeps ticking until one is (up to 40 seasons, then it's reported as a content
  bug). Every act needs ambient cards that can almost always fire.
- What the player reads after choosing (`resultText`, roll texts, the end text) is in `state.lastResult`.

### Exposure (Act 2+, `src/sim/events/exposure.ts`)

While the player passes (Act 2 or later, Carved), each season every living NPC who `knowsSecret` and has an opinion
of the player below 50 adds `EXPOSURE_PER_LOOSE_KEEPER` (3; 1 in Act 3, 2 in Act 4) exposure, and at 50 or above, at the Institute
(Act 2 only), the whispers add `WHISPERS_PER_SEASON` (3) more on their own. Every season of passing also costs `PASSING_STRAIN_PER_SEASON` (3;
`PASSING_STRAIN_ACT3`, 2, in Act 3, where rank makes the player harder to question; `PASSING_STRAIN_ACT4`, 2, in Act 4), whoever knows, so cards that lower exposure (Bearing rolls, Cunning blame) are the player's way back down. When exposure crosses 50 upward, from that drift or from a card, the chronicle
gets a **`suspicion`** event ("Whispers follow … through the Institute."), so suspicion cards can use
`{ k: 'happened', type: 'suspicion' }`. When a scene ends with exposure at 100, the first eligible card with
`trigger: 'confrontation'` is shown instead of the ending; its choices decide (drop exposure to `CONFRONT_RESET`, 70,
or `end: exposed`). It comes once per time exposure reaches 100; if there is none, or it has already come and exposure
is still 100, the game ends as `exposed`. Health 0 still ends the game as `dead` first.

The `unmask` effect ends all of this for the rest of the game; see *Act 4: the rising*.

**A Gold's exposure** is suspicion of what they have done, in any act, and it drifts only once the flag `treason` is set. Until
then they have no secret: `reveal` tells nobody anything, and `enrol` leaves Ares knowing nothing. Cards still move it.

## Template variables

`title`, `text`, choice `label` and `resultText`, roll `passText` and `failText`, and the `text` of `chronicle` and
`end` effects may use variables in braces:

| Variable | Gives |
|---|---|
| `{player.name}` | The player's name. |
| `{player.clan}` | The player's clan, "Omicron" or "Lambda" ("the clan" if their family has none). |
| `{here.name}` | The name of the player's location. |
| `{place}` | The name of the place the card picked (see *Act 4: the rising*). A leading "The" is lowered inside a sentence: "the road to the Institute", but "The Institute fell." It has no fields: `{place.name}` is an error. |
| `{role.name}` | The full name of the NPC cast in `role`: `{friend.name}` → "Kieran". |
| `{role.firstName}` | The first word of that name: "Timony cu Podginus" → "Timony". The whole name if someone else on the card shares it. |

Nothing else works. A role must be declared in `cast`. An **optional role can't be used in text**: it may be unbound
when the text is shown. A brace that isn't part of a variable is an error. Don't name a role `player`, `here` or `place`.

## Cards for a Gold

A card with no `born` or `playing` condition can be drawn by the heir as well, who isn't Carved, has no scar, accent or
stolen face, has a family at Agea (tags `parent`, `younger-sibling`, `nurse`), and may never have done anything against
the Society. So a shared card must be true for them. Each shared card of Acts 2 to 4 has one of these verdicts:

- **Open to all**, as it stands. Say nothing about it anywhere.
- **Only the text is wrong**, and the card already has `variants`: add one or two at the **end** of the list, with
  `when: [{ k: 'born', color: 'gold' }]`. A Gold is then shown those and no others. (Add them at the end, because the
  history records wordings by number. On a card with no variants, split it instead: a first variant changes a Red's saved history.)
- **Choices, results or title are wrong**: split it. In the act's `gold.ts`, give the card's id a `GoldVersion` with only what
  changes. The Red's card is gated, and a second card with the id `<id>_heir` is made for the Gold
  (`src/content/events/gold.ts`). `redInstinct` becomes `conscience`, and the numbers stay the same.
- **Red only**: give its id `'red only'` there, or wrap a whole list in `forBorn('red', …)`, as the spines and the world
  reactions are.

A choice that helps the Sons, or hides somebody from the Society, gets `treason: true` in a `GoldVersion`, or the tag
`'treason'` on an open card. A choice that only makes sense for someone with a secret `requires` the flag `treason`.
`tests/content/heirCards.test.ts` renders everything a Gold can be shown and fails on a list of telltale phrases; when you
find a new one, add it there.

### What a traitor's family pays (`src/sim/events/family.ts`)

When a Gold's treason comes out (the game ends as `exposed`, or the `unmask` effect), whoever holds the town their family
lives in makes them answer for it: one summons in the chronicle, then one fate for each living relative, by a roll of the seed. It
happens once a game, and never to a Red's family. After an `unmask` the game goes on, so a card can read it:

```ts
{ k: 'flag', flag: 'family.answered' }                                     // it has happened
// A choice that owns up, and so spares them, sets 'family.answered' and 'family.spared' before it unmasks or ends.
{ k: 'happened', type: 'npc_death', tag: 'family:killed', within: 4 }      // somebody died of it lately
cast: { kin: { tags: ['family-paid'] } }                                   // a relative who lived, and paid
cast: { kin: { tags: ['family-renounced'] } }                              // one who swore they were no kin
```

The tags of the living ones' events are `family:sent`, `family:stripped` and `family:renounced` (type `story`).

## Variants: other wordings of a card

`variants` gives a card's `text` other wordings, so that the cards everyone meets don't read the same in every game:

```ts
variants: [
  { text: 'The lift is late again…' },
  { when: [{ k: 'remembers', role: 'friend', kinds: ['saved'] }], text: '{friend.firstName} still owes you a life…' },
],
```

If any variant with a `when` has all its conditions met, one of those is shown. Otherwise `text` takes turns with the
variants that have no `when`. When a card comes back in a later season it moves on to words it hasn't shown, the plain ones
included, so `text` must stay true even while a variant's conditions hold. A card that a chain brings back in the same
season keeps to the variants that fit. The seed picks among equals and the draw records the choice
(`eventHistory[id].words`), so a reload or a replay shows the same words. A variant with a top-level `born` condition is
stricter: once one holds, that player sees only such variants, in later seasons too (*Cards for a Gold*).

- **Same scene, same facts.** Every wording must lead to the same choices and results: who is there, what they want,
  what is at stake. Read each choice and result against it. A variant can't add a promise the card doesn't keep.
- **`when` must be earned.** The text has to use what the condition says (a memory, a fallen house, unrest at `here`).
  Don't claim more than the condition proves: `remembers: ['saved']` doesn't say how, or when.
- About the same length as `text`, in the same voice, and with no detail that would be false in some games.
- A variant never uses an optional role, and titles, labels and results have no variants.

## Casting

`cast` maps role names to filters. When the card is drawn, each role gets one living NPC that matches every filter:

| Filter | The NPC must |
|---|---|
| `npc: 'npc_julian'` | be this one NPC. Only for a scene about one known person; otherwise cast by tag. |
| `color: ['red', 'pink']` | be one of these Colors. |
| `tags: ['sons-cell']` | have every one of these tags. |
| `notTags: ['housemate']` | have none of these tags. |
| `faction: 'fac_augustus'` | belong to this faction. |
| `sameLocationAsPlayer: true` | be where the player is. |
| `opinion: [20, 100]` | have an opinion of the player in this range, inclusive. |
| `closest: true` | of everyone the role allows, the one person with the most memories of the player (of the kinds in `remembers`, if given), then the latest. |
| `remembers: ['saved', 'owed']` | remember at least one of these kinds of thing the player did (see *Memory*). |
| `newHead: { of: 'house' }` | have just become the head of a faction, and still be it (see below). |
| `regency: { of: 'fac_sovereign', as: 'heir' }` | be the regent, or the child heir, of a seat held in regency (see below). |
| `age: [14, 15]` | be this old, inclusive. |
| `optional: true` | (not a filter) If nobody matches, the card is still eligible and the role stays unbound. |

Each NPC plays at most one role on a card. Casting is seeded, so the same state always gives the same cast. If a required
role can't be filled, the card isn't eligible.

`newHead` casts whoever took a seat lately. `of` is `'patron'` (Act 3), a faction id (`'fac_sovereign'`), or `'house'`:
any great house but the player's patron, never the throne or the Sons. A regent counts too. `how` narrows it: `'inherited'` (the last
head died), `'usurped'`, or `'of-age'` (the heir a regent held the seat for has grown up and taken it). And
`within` is how many seasons it stays news (default `NEW_HEAD_WITHIN`, 4). The card cites the event that seated them as
its cause. The cards that use it are in `act2/heads.ts` and `act3/heads.ts`.

`regency` casts one side of a seat that a regent holds for a child: `as: 'regent'` or `as: 'heir'`, with `of` as for
`newHead`. Two roles with the same `of` are always the regent and heir of the same seat, for as long as the regency
lasts, and the card cites the event that began it. In play it is nearly always the throne, so write for
`'fac_sovereign'`. An heir can be a baby: add an `age` if the child speaks. The cards are in `act2/regents.ts` and
`act3/regents.ts`.

Effects on an unbound optional role do nothing, and a `cast` condition on it is false. Tags come from
`src/content/npcs.ts`, from the filler groups in `src/content/names.ts` (`'clan'`, `'garrison'`, …, and `'filler'`),
`'born'` for NPCs born in play, and any tag an `npcTag` effect adds.

## Conditions

Every condition kind, with an example:

| Kind | Example | Holds when |
|---|---|---|
| `stat` | `{ k: 'stat', stat: 'cunning', op: '>=', v: 5 }` | a player stat (`might`, `cunning`, `bearing`, `lore`; 1..10) compares true. |
| `player` | `{ k: 'player', field: 'morale', op: '<', v: 30 }` | a player meter (`health`, `morale`, `exposure`, `command`; 0..100) compares true. `command` is Act 3's and reads as 0 until a card sets it. |
| `flag` | `{ k: 'flag', flag: 'a1.beat2' }` | the flag is set. With `op` and `v`, it compares: `{ k: 'flag', flag: 'a1.path', op: '==', v: 'sons' }`. An unset flag only passes `!=`. |
| `loc` | `{ k: 'loc', loc: 'here', field: 'unrest', op: '>=', v: 60 }` | a location's `unrest`, `oppression` or `garrison` compares true. `'here'` is the player's location, `'place'` the one the card picked. |
| `faction` | `{ k: 'faction', fac: 'fac_augustus', field: 'alive', op: '==', v: true }` | a faction's `power`, `wealth`, `military` or `alive` compares true. |
| `rep` | `{ k: 'rep', fac: 'fac_sons', op: '>', v: 20 }` | the player's reputation with the faction (-100..100) compares true. |
| `world` | `{ k: 'world', field: 'atWar', v: true }` | `atWar` (any war), `revoltActive` (a revolt at the player's location), `quotaShortfall` (the last quota was missed) or `lieRevealed` (the Sons have broadcast that the surface is habitable) equals `v`. |
| `turn` | `{ k: 'turn', op: '>=', v: 6 }` | the season number compares true. |
| `playing` | `{ k: 'playing', npc: 'npc_darrow' }` | the player is this NPC; `npc: null` is an original Red. Don't write it by hand on a whole list: `forPlayer` (`src/content/events/playing.ts`) adds it, as it does for everything in `src/content/events/darrow/`. A card without it is for every player, so it must cast family by role tag and say `{player.clan}`, never name them. |
| `born` | `{ k: 'born', color: 'gold' }` | the player was born this Color, whatever face they wear: `'red'` is the original Red and Darrow, `'gold'` the heir. For a whole list use `forBorn`, and for a shared card see *Cards for a Gold*. |
| `actTurn` | `{ k: 'actTurn', op: '>=', v: 4 }` | the seasons since the current act began compare true (`setAct` records the turn in the flag `act.started`; Act 1 counts from 0). Act 2's spine gates its beats with it, since Act 2 starts at a different season in every run. |
| `happened` | `{ k: 'happened', type: 'crackdown', at: 'here' }` | an event of that type is in the chronicle from the last `within` seasons (default 1: the world tick that just ran), involving `at` (a place id, `'here'` or `'place'`), involving `who` (an NPC id, dead or alive) and carrying `tag` (such as `canon:triumph`, a beat of the books) if given. The card cites that event as its cause. |
| `cast` | `{ k: 'cast', role: 'friend', field: 'opinion', op: '>=', v: 50 }` | the NPC in the role has this `opinion` of the player, is `alive`, or `knowsSecret`. |
| `remembers` | `{ k: 'remembers', role: 'friend', kinds: ['betrayed'] }` | the NPC in the role remembers at least one of these kinds (see *Memory*). False if the role is unbound. |
| `atWar` | `{ k: 'atWar', fac: 'patron' }` | the faction is attacker or defender in any war (not a revolt). `fac` is a faction id, `'patron'` or `'patronEnemy'` (see *Act 3: orders*). False for nobody. |
| `holds` | `{ k: 'holds', fac: 'fac_sons', op: '>=', v: 3 }` | the number of places the faction holds compares true, counting only those in `among: ['loc_agea', 'loc_phobos']` if given. It is 0 for nobody. |
| `outcome` | `{ k: 'outcome', is: 'freed' }` | the rising is on, and the map reads this way now: `'freed'`, `'truce'` or `'crushed'` (see *Act 4: the rising*). |
| `all` / `any` | `{ k: 'any', of: [c1, c2] }` | all / at least one of `of` hold. |
| `not` | `{ k: 'not', c: { k: 'flag', flag: 'a1.sons_refused' } }` | `c` doesn't hold. |

`op` is one of `<`, `<=`, `>`, `>=`, `==`, `!=`. An unknown faction or location makes a condition false, but the
linter reports it as an error.

`happened` is how world reactions respond to the world. Its `type` is any chronicle event type in
`WorldEventType` (`src/sim/types.ts`): `revolt`, `riot`, `crackdown`, `quota_shortfall`, `war_declared`, `battle`,
`house_fall`, `npc_death` and the rest.

## Effects

Every effect kind, with an example:

| Kind | Example | Does |
|---|---|---|
| `stat` | `{ k: 'stat', stat: 'might', d: 1 }` | changes a player stat, kept in 1..10. |
| `player` | `{ k: 'player', field: 'health', d: -15 }` | changes a player meter, kept in 0..100. Health or morale at 0, or exposure at 100, ends the game once the scene is over. |
| `flag` | `{ k: 'flag', flag: 'a1.beat2', v: true }` | sets a story flag to a boolean, number or string. |
| `bump` | `{ k: 'bump', flag: 'a3.sons_trust', d: 1, min: 0, max: 3 }` | adds `d` to a numeric flag (unset counts as 0), kept in `min..max`. The lint counts every value from `min` to `max` as set. |
| `loc` | `{ k: 'loc', loc: 'here', field: 'unrest', d: 5 }` | changes a location's `unrest`, `oppression` or `resentment`, kept in 0..100, and writes it to the chronicle. |
| `rep` | `{ k: 'rep', fac: 'fac_sons', d: 10 }` | changes the player's reputation with a faction, kept in -100..100. |
| `opinion` | `{ k: 'opinion', role: 'friend', d: -20 }` | changes the role's opinion of the player, kept in -100..100. |
| `npcTag` | `{ k: 'npcTag', role: 'friend', tag: 'owes-player' }` | gives the role's NPC a tag. |
| `kill` | `{ k: 'kill', role: 'friend', cause: 'was crushed in the cave-in' }` | the NPC dies, and the chronicle says so. |
| `remember` | `{ k: 'remember', role: 'friend', kind: 'saved', note: 'you dug out the collapsed seam for them' }` | the NPC will remember this; see *Memory*. |
| `reveal` | `{ k: 'reveal', role: 'rival' }` | the NPC learns the player's secret (`knowsSecret`). |
| `move` | `{ k: 'move', to: 'loc_yorkton' }` | moves the player. `'place'` works too. |
| `roll` | see *Rolls* | a dice roll with pass and fail effects. |
| `chain` | `{ k: 'chain', event: 'a1.mine.cave_in_2' }` | the next card of the same scene comes straight after. |
| `chronicle` | `{ k: 'chronicle', text: '{friend.name} sang at the gallows.', scope: 'world' }` | writes a line to the chronicle. `scope` is `'player'` (default) or `'world'`. |
| `setAct` | `{ k: 'setAct', act: 2 }` | moves the game to Act 2, 3 or 4. |
| `carve` | `{ k: 'carve', presentAs: 'gold' }` | the Carving: the player now presents as this Color. |
| `enrol` | `{ k: 'enrol' }` | Act 2 arrival; see *The Institute*. |
| `sort` | `{ k: 'sort', house: 'drawn' }` | the first trial sorts the class; see *The Institute*. |
| `force` | `{ k: 'force', fac: 'patron', field: 'reserve', d: 10 }` | changes a faction's `reserve` or `wealth` (kept at 0 or more) or `power` (0..100), and writes it to the chronicle. See *Act 3: orders*. |
| `garrison` | `{ k: 'garrison', loc: 'here', d: -5 }` | changes a place's garrison (kept at 0 or more), and writes it to the chronicle. |
| `war` | `{ k: 'war', op: 'start', attacker: 'patron', defender: 'patronEnemy', target: 'contested' }` | starts a war the world then fights; `{ k: 'war', op: 'end', between: ['patron', 'fac_bellona'] }` makes peace. See *Act 3: orders*. |
| `rising` | `{ k: 'rising' }` | starts the rising, with Lykos in the Sons' hands. Nothing if it is already on. See *Act 4: the rising*. |
| `take` | `{ k: 'take', loc: 'place', by: 'fac_sons', garrison: 20 }` | the place changes hands at once, with that garrison (`RISING_GARRISON` if left out). |
| `march` | `{ k: 'march', on: 'place' }` | the Sons march on the place: an ordinary war. Nothing if they can't reach it. |
| `unmask` | `{ k: 'unmask' }` | everyone learns the player was born Red, or what a Gold has done: exposure goes to 0 and stops mattering, and a Gold's family answers for it. |
| `end` | `{ k: 'end', status: 'dead', text: 'The mine takes you.' }` | ends the game: `won`, `dead`, `exposed`, `broken` or `quiet` (the player turns away from the fight and lives out their life: an ending, not a defeat). |
| `settle` | `{ k: 'settle', status: 'won', text: '…' }` | Act 4's last card only: keeps the ending, makes the peace and begins Act 5. See *Act 5: the years after*. |
| `close` | `{ k: 'close', text: '…' }` | Act 5 only: ends the game with the kept ending's status, and with this text. Without a text, the kept ending word for word. |

`kill.cause` is the rest of the sentence after the NPC's name, with no name and no capital: `'was crushed in the
cave-in'` gives "Kieran was crushed in the cave-in." A final full stop is added if missing.

## Memory (`src/sim/events/memory.ts`, tickets 7.1–7.2)

An NPC can remember what the player did to them, so a choice in Act 1 can come back in Acts 2 and 3. A memory is a
kind and a note, written by the `remember` effect on a cast role. Each NPC keeps the last 6 (`MEMORY_MAX_PER_NPC`); the
same card and kind again replaces the old one. Memories only change which cards can be drawn; the world never reads
them.

| Kind | When the player… | Example note |
|---|---|---|
| `saved` | pulled them out of danger: a cave-in, a pitviper, a Gray's attention | `you got them home from the still before a Gray heard` |
| `betrayed` | gave them up: to the Grays, a Proctor, a clerk | `you gave their name to the Grays at the lift` |
| `spared` | had power over them and let them go: a thief, a deserter, a beaten enemy | `you took their castle by night without a death` |
| `wronged` | hurt them without quite betraying them: blame, a beating, abandonment | `you turned a Proctor’s questions onto them` |
| `owed` | did them a kindness they owe you for | `you carried the soup pot at their wedding feast` |
| `witnessed` | did something they saw, which says who you really are | `you sang the forbidden song under the gallows` |

**The note** is the end of the sentence "{Name} remembers …", which the People tab shows: second person, past tense,
starting `you `, lowercase, plain text (no `{template}`), no closing full stop. The content lint enforces the form.
Since a role can be cast to anyone, never use *he*, *she*, *him* or *her* in a note unless the role can only be one
known NPC; write *them*, or word around it.

**Where to put one:** on the choice (or the roll branch) where it happens, on a role the card already casts. A failed
rescue isn't `saved`; a choice that only costs the player isn't `owed` unless the NPC gains.

**A callback card** pays a memory off. Put it in the act's `memory.ts` (`a2.memory.*`), cast its person with
`remembers` (with `color` or `tags` if the scene needs a Red, a Gray or a classmate), and make it `unique`. Then:

- Respect where people are. A Red of Lykos can't walk into the Institute or the court: they reach the player through a
  work gang, a Sons cipher, a letter, a petition, a prisoner on the gallows. Classmates and Grays of the command can come
  in person.
- Give the choices weight: opinion, exposure, health, command, the Sons' trust, `reveal` (a betrayed person who learns
  the secret and still hates you is a loose keeper, who costs exposure every season), a death, or a new `remember`,
  so the story keeps a thread.
- In Act 2 and 3 follow the act's rules: wait for `a2.beat1` / `a3.beat1`, tag the Red showing through `redInstinct`,
  tag anyone who learns the secret `a2-keeper`, and offer a choice that lowers exposure.
- Text refers to the person as `{role.name}` / `{role.firstName}` or neutrally, never by a guessed pronoun.

The lint warns when a card's `remembers` asks for a kind that no card ever makes. `tests/content/memory.test.ts` checks
that every kind a callback reads is made somewhere, and plays a callback per act.

## Act 3: orders (`src/sim/events/command.ts`)

In Act 3 the player's orders land in the living world. The effects `force`, `garrison` and `war` and the condition
`atWar` name a faction as a **FacRef**: a faction id, or

- `'patron'`: the faction in the flag `a3.patron` (`PATRON_FLAG`). The oath card sets it: a house's id, `'fac_sovereign'`
  for the fleet opening, or `'sons'` when Ares took the player back (which resolves to nobody);
- `'patronEnemy'`: the patron's opponent in its oldest war (lowest conflict id), or nobody if it is at peace.

A FacRef that resolves to nobody, or to a fallen faction, makes the effect do nothing and the condition false, so a
card can always be written against the patron whatever the seed did.

Each effect writes a line to the chronicle caused by the card ("House Augustus's reserve grew by your order."), so the
viewer can trace what the world does next back to the player's order. `war` start opens an ordinary conflict
(`war_declared`): the world tick fights it, and ends it, like any other. Its `target` is a place id the defender holds,
or `'contested'`: the defender's place with the lowest garrison (ties by id). It does nothing if the defender holds no
such place, or the two are the same or already at war. `war` end makes peace in every war between the two (a `peace`
event each, and their relation warms by `PEACE_RELATION_GAIN`).

```ts
{
  label: 'Send the lancers against them',
  requires: [{ k: 'atWar', fac: 'patron' }],
  effects: [
    { k: 'force', fac: 'patronEnemy', field: 'reserve', d: -10 },
    { k: 'player', field: 'command', d: 5 },
  ],
},
{
  label: 'Carry the truce yourself',
  effects: [{ k: 'war', op: 'end', between: ['patron', 'patronEnemy'] }],
},
```

## Act 4: the rising

Act 4 is a war on the live map, over the nine places of Mars and Phobos. The `rising` effect starts it; until then no
place can be marched on, and `outcome` is false.

**A card about a place.** `place` picks one from the map when the card is drawn, so one card works for any target:

| `pick` | The place |
|---|---|
| `'march'` | one the Sons don't hold, one lane from one they do, weakest garrison first |
| `'threatened'` | one a house or the throne holds that the Sons are attacking, else the next in line for it |
| `'held'` | one the Sons hold, the one most in danger first |

`rank` goes down that list: `{ pick: 'march', rank: 1 }` is the second choice of target. `away: true` passes over the
place the player is in, for news from somewhere else. With no such place the card isn't
eligible. Then `{place}` names it in the card's texts, and `'place'` stands for it wherever a condition or effect names a
location (`loc`, `happened.at`, `garrison`, `move`, `take`, `march`, a `war`'s `target`). `kill.cause` and `remember`
notes take no variables, `{place}` included.

The place is fixed when the card is drawn, whatever the map does before the player chooses. A **chained** card without
its own `place` keeps the place of the card before it; give it `trigger: 'chain'`, so that it can never be drawn alone
with no place to name. One with its own `place` picks again, from the map as the last choice left it. If there is then
no such place it is a content error, so only do that when there must be one.

**Reading the war.** `outcome` is `'freed'` (the Sons hold Agea, Phobos and at least two more), `'crushed'` (they hold
nothing) or `'truce'` (anything between). `holds` counts places for a finer cut.

**Orders.** `rising`, `take` and `march` write to the chronicle with the card's causes, like Act 3's orders. `march`
does nothing if the place is out of reach, or the Sons are already fighting its holder. `'patron'` still works in Act 4.

**The secret.** `unmask` is for the side where the player's people learn what the Carver made. It sets exposure to 0 and
the flag `exposure.unmasked`. After it there is no drift, suspicion or confrontation, and `player exposure` effects do
nothing, so a card for both sides can keep them. A player who hasn't been unmasked still passes, a little harder than in
Act 3. `unmask` writes no chronicle line and changes nobody's `knowsSecret`; add a `chronicle` effect if it should be told.

```ts
{
  id: 'a4.war.next_march',
  act: 4,
  kind: 'ambient',
  cooldown: 3,
  place: { pick: 'march' },
  conditions: [{ k: 'loc', loc: 'place', field: 'garrison', op: '<', v: 40 }],
  title: 'The road to {place}',
  text: 'The scouts are back. {place} is thinly held, and it will not stay that way.',
  choices: [
    {
      label: 'March on {place}',
      effects: [{ k: 'march', on: 'place' }, { k: 'player', field: 'command', d: -10 }],
      resultText: 'By dark the column is on the road to {place}.',
    },
    { label: 'Hold what you have', effects: [{ k: 'garrison', loc: 'loc_lykos', d: 5 }] },
  ],
}
```


## Act 5: the years after

Act 5 is a short epilogue (`docs/EPILOGUE_STORY.md`). The war's reading ends in `settle`, not `end`: its text is shown as the
card's result, the wars on Mars stop where they stand, and the first card of Act 5 comes in the same season.

- **Time.** Every card lets `EPILOGUE_STEP` (8) seasons pass, and the world really runs through them. Don't say how long ago
  the last card was; say how long it is since the war only on the last page.
- **Nothing ends it early.** Health, morale and exposure can't end the game, nobody hunts for a secret, and cards with
  `act: 'any'` stay out. Only `close` ends it.
- **Beats** use `gate(n)` and the answer flags from `act5/shared.ts` (home, door, built, kin, told). Each beat has a plain
  fallback that sorts last (`_z`), so a card of yours can be as specific as it likes.
- **Beat 1** ends with `STORY_ENDS` and a `close` with no text: today's ending, for anybody who wants to stop. No other choice
  on that card may be a `close` with no text.
- **Whoever comes to the door** gets `DOOR_TAG`, or the end screen can't name them.
- **Small cards** (`act5/small.ts`) use `smallGate`, and `tookSmall` on every choice. They come in the same season as beats 2
  and 4, and must be true for a Red, for Darrow and for the heir unless they say who they are for.
- **The dead** (`DIED`) see one page, whose choices are all `close` with a text.

## Rolls

```ts
{
  k: 'roll', stat: 'might', dc: 10,
  pass: [{ k: 'player', field: 'morale', d: 5 }],
  fail: [{ k: 'player', field: 'health', d: -20 }],
  passText: 'You hold the beam until they pull you clear.',
  failText: 'The beam slips. Something in your shoulder gives.',
}
```

A roll passes when d10 + the stat ≥ `dc`. The player never sees the number. Before choosing, the UI shows a word:

| dc − stat | Chance | Word |
|---|---|---|
| 1 or less | 100% | likely |
| 2 to 4 | 90% to 70% | likely |
| 5 to 7 | 60% to 40% | risky |
| 8 or more | 30% or less | desperate |

DC guidance: stats run 1 to 10, and the Act 1 player starts at might 5, cunning 4, bearing 2, lore 3. Use 8 for a fair
test, 10 to 12 for a hard one, 14 to 16 for a long shot. The linter allows whole numbers from 2 to 20. A roll needs at
least one pass or fail effect. Rolls may nest.

## Flags

Flags are the story's memory. Name them with the act and what they record, in the same dot style as ids:

- `a1.beat2`: the spine has reached beat 2. Each spine beat sets the next beat's flag.
- `a1.sons_refused`, `a1.path`: a choice the player made. A string flag can hold which way they went (`'sons'`).

Every flag that is set should be read somewhere, and every flag read should be set somewhere.

## The Institute (Act 2)

Two effects set up the player's class (`src/sim/events/institute.ts`, numbers in `constants.ts`):

- `{ k: 'enrol' }` moves the player and every living NPC tagged `'542nd-class'` (the canon heirs and the twelve
  generated Golds) to `loc_institute`, and tells Ares (tag `'ares'`, Fitchner) the player's secret at opinion 60. It
  writes one world line to the chronicle. Applied again it changes nothing (Ares's opinion is set only the first time).
- `{ k: 'sort', house: 'mars' | 'minerva' | 'drawn' }` sorts the whole living class into the twelve houses and the player
  into `house`. `'drawn'` is the seed's third house, never Mars or Minerva. Canon students go to their canon houses
  (Cassius, Julian, Sevro, Titus, Antonia, Roque, Tactus to Mars; Mustang and Pax to Minerva; the Jackal to Pluto);
  generated ones fill the player's house to at least 4 living housemates and spread over the rest by the seed, the same
  way whatever season it happens. It sorts once: a second `sort` does nothing. It needs an `enrol` earlier in the act,
  which the linter checks.

What `sort` leaves behind, for casting and conditions:

| Tag or flag | On |
|---|---|
| `inst-mars`, `inst-pluto`, … | every sorted student, and Fitchner (`inst-mars`, always) |
| `housemate` | the player's living housemates |
| `house-leader` | each house's leader: a canon heir if it has one, then the most ambitious |
| `house-proctor` | the Proctor of the player's house: Fitchner in Mars, otherwise a new Gold Proctor (tags `proctor`, `inst-<house>`) |
| flag `a2.house` | the player's house: `'mars'`, `'minerva'`, … |

In Darrow's game two more tags matter to shared cards: `wife` (Eo, from `darrow.kin`) and `blood-grudge` (Cassius, once
he learns who killed Julian). Their scenes are in `darrow/later.ts`, so the callback cards leave them out with `notTags`.

So "a housemate" is `{ tags: ['housemate'] }` and "the leader of another house" is
`{ tags: ['house-leader'], notTags: ['housemate'] }`. To name a house in text, branch on the `a2.house` flag.

## The Court (Act 3)

Act 2's Placement sets `a2.placed` (a great house's FacId, `'fleet'` or `'sons'`) and runs `setAct 3`. The Act 3 spine
(`src/content/events/act3/spine.ts`) leaves behind, for later cards:

| Tag or flag | What it is |
|---|---|
| flag `a3.patron` | Who the player serves: the house's FacId, `'fac_sovereign'` for the fleet (or a house that fell before the oath), `'sons'` for the Sons. The FacRef `'patron'` reads it; `'sons'` is no faction, so Sons cards name their factions outright. |
| flag `a3.sons_trust` | The Sons' trust, a ladder of rungs 0..3 set at the oath (2 serving a Gold, 3 serving Ares). |
| flags `a3.beat1`..`a3.beat7` | The spine's progress, as in Acts 1 and 2: oath, first command, court, war, the price, discovery, the Strike. |
| flag `a3.keeper_saved` | Set when a keeper (an `a2-keeper`, Ares or the Act 2 friend who knows the secret and likes you) has saved you at the Act 3 confrontation; they can do it once. |
| flag `a3.ending` | How Act 3 ended, set by the Strike: `'rising'` (the Strike worked) or `'gold'` (you kept your power, or survived the Sons' knife, which also sets `a3.knife_missed`), both of which lead into Act 4, where the first card's choice tagged `endsStory` ends the game as `won`, `'fallen'` (the Strike or the knife failed, `dead`). An `exposed` end leaves it unset. |
| choice tag `endsStory` | On Act 4's first cards: this choice ends the game as `won` with Act 3's ending, so nobody has to play the war. |
| flag `a4.side` | `'rising'` or `'gold'`, the side in Act 4's war. Set by the Strike; beat 5 can change it once (`a4.turned`). The world reaction cards of the mines stop once it is set. |
| flags `a4.beat1`..`a4.beat7`, `a4.read` | Act 4's progress: morning, march, mask, cost, offer, the one you knew, the last field, and the map read. |
| flags `a4.ending`, `a4.fate` | How the war ended on the map (`'freed'`, `'truce'`, `'crushed'`) and what became of the player (`Fate` in `constants.ts`). Unset if the story ended first. |
| `a4-second`, `a4-rival` | Who marched beside you at beat 2, and the officer who doubts you at beat 3. |
| `a3-patron`, `a3-lieutenant`, `a3-rival`, `a3-friend` | Who swore you in, your first lieutenant, and your rival and friend at court. |

The Act 3 confrontation (`a3.spine.confront_*`, `trigger: 'confrontation'`) works like Act 2's: exposure 100 brings it
once instead of the end; passing leaves exposure at `CONFRONT_RESET`. Act 2's confrontation is `act: 2`, so it is
never eligible in Act 3. The Strike (`a3.spine.07_strike_*`) is one card per command band × trust band × world, each
with its own dc (`STRIKE` and `strikeDc` in spine.ts), because the DSL has no arithmetic.

Choices move the ladder with `bump`: `RUNG.down` (orders that hurt the lowColors, or betray Ares) and `RUNG.up` in
spine.ts are `{ k: 'bump', flag: 'a3.sons_trust', d: -1 / 1, min: 0, max: 3 }`. A choice that needs the Sons' trust reads the rung: `{ k: 'flag', flag:
'a3.sons_trust', op: '>=', v: 2 }`.

Act 3's ambient pool (`src/content/events/act3/ambient.ts`) exports the same two rungs as `TRUST_DOWN` / `TRUST_UP`. Its
cards wait for `a3.beat1` (command cards also for `a3.beat2`), keep using Act 2's keeper tag `a2-keeper` for anyone who
learns the secret, and offer a way to lower exposure on every card. A card that needs a person and should still come
when that person is dead has a fallback version, lettered `_a` / `_b`: the `_b` card casts the `_a` role as `optional`
and adds `{ k: 'not', c: { k: 'cast', role, field: 'alive', op: '==', v: true } }`, which holds only when nobody fills
it.

## unique, cooldown, weight, weightMods

- Spine beats: `unique: true`. Gate them with `turn` and the previous beat's flag.
- Ambient cards: leave `unique` off and give a `cooldown` (4 to 8 seasons), so the same card doesn't come back at once.
- `weight` sets how common an ambient card is: 5 is rare, 10 is normal, 20 is common.
- `weightMods` make a card likelier, or switch it off, in some states:
  `{ when: { k: 'loc', loc: 'here', field: 'unrest', op: '>=', v: 60 }, mul: 3 }`.

## The linter

```
npm run lint:content
```

It checks every event in `src/content/events` against the canon world's locations, factions and NPC tags. It prints
warnings and errors, each starting with the event id and where in the event the problem is, and exits 1 on any error.
CI runs it, and `npm test` runs the same check (`tests/content/events.test.ts`).

Errors:

- a duplicate id, or an id not in the dot style;
- fewer than 2 or more than 4 choices; a `weight` of 0 or less; a `weightMods.mul` below 0; a `cooldown` below 0;
- a `chain` to an id no event has;
- every template mistake (unknown variable or field, a role not in `cast`, an optional role in text, a lone brace);
- a role used in an `opinion`, `npcTag`, `kill`, `remember` or `reveal` effect or a `cast` or `remembers` condition
  that isn't in `cast`;
- a `remember` note that doesn't start `you ` in lowercase, has a `{template}`, or ends in a full stop;
- a roll with no pass and no fail effects, or a `dc` that isn't a whole number from 2 to 20;
- a location or faction id the world doesn't have (`loc`, `move`, `rep`, `faction`, `happened.at`, a role's `faction`,
  `atWar`, `force`, `garrison`, `war`, `newHead.of`, `holds`, `take`, `march`);
- `'place'` or `{place}` on a card with no `place`, unless it has `trigger: 'chain'` and every card that chains to it has
  a place;
- a `trigger: 'chain'` card that nothing chains to; a `place.rank` that isn't a whole number from 0; a `take` garrison
  below 0;
- a `war` start whose attacker and defender are written the same (`'patron'` against `'patron'` included);
- a `sort` with no `enrol` in an event of the same act (or `'any'`);
- a choice tagged `'redInstinct'` with no `player exposure` effect with `d` above 0 (roll branches count);
- a `trigger: 'confrontation'` card with no choice that can lower exposure or `end` the game;
- a spine card that needs a flag (`flag` with no op, or `==` a value) that no event ever sets (to that value), so the
  spine can't go on. Only conditions that must hold count: top-level ones and those inside `all`.

Warnings:

- a flag set but never read, or read but never set;
- a cast tag that no NPC has and no `npcTag` effect adds;
- a `remembers` (cast filter or condition) asking for a memory kind no event makes anyone remember;
- an `act` that isn't 1, 2, 3, 4 or `'any'`;
- `'patron'` or `'patronEnemy'` in an event whose act isn't 3 or 4;
- an `outcome` condition when no event has a `rising` effect;
- a `flag` effect that sets `a3.patron` to something other than a known faction id or `'sons'`.

The engine reads `a3.patron` itself, so setting it never warns as "never read".

The checks are `lintEvents` in `src/sim/events/lint.ts`.

## A worked example

An ambient Act 1 card. A friend from the player's clan is trapped by a cave-in. The player can dig, or run for the Gray
guards.

```ts
import type { EventDef } from '../../../sim/events/dsl';

export const caveIn: EventDef = {
  id: 'a1.mine.cave_in',
  act: 1,
  kind: 'ambient',
  cooldown: 6,
  weight: 10,
  weightMods: [{ when: { k: 'loc', loc: 'here', field: 'oppression', op: '>=', v: 60 }, mul: 2 }],
  cast: {
    friend: { color: ['red'], tags: ['clan'], sameLocationAsPlayer: true },
    guard: { color: ['gray'], sameLocationAsPlayer: true, optional: true },
  },
  conditions: [{ k: 'player', field: 'health', op: '>', v: 20 }],
  title: 'Cave-in',
  text: 'The tunnel roof gives way. Through the dust you hear {friend.firstName} calling your name.',
  choices: [
    {
      label: 'Dig for {friend.firstName}',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [
            { k: 'opinion', role: 'friend', d: 25 },
            { k: 'flag', flag: 'a1.saved_friend', v: true },
          ],
          fail: [
            { k: 'player', field: 'health', d: -20 },
            { k: 'kill', role: 'friend', cause: 'was crushed in a cave-in' },
          ],
          passText: 'You drag {friend.name} out by the wrists.',
          failText: 'The second fall comes before you reach {friend.firstName}.',
        },
      ],
    },
    {
      label: 'Run for the guards',
      effects: [
        { k: 'opinion', role: 'guard', d: 5 },
        { k: 'opinion', role: 'friend', d: -10 },
        { k: 'loc', loc: 'here', field: 'resentment', d: 3 },
      ],
      resultText: 'The Grays come late, and slowly. {friend.firstName} lives, and does not forget who stopped digging.',
    },
  ],
};
```

Notes on it:

- `guard` is optional, so the card still comes up when no Gray is nearby. It is never named in text; its effect simply
  does nothing when it is unbound.
- `friend` uses the filler tag `'clan'`, not `'family'`, so it never casts Darrow's family as the player's own.
- The flag `a1.saved_friend` must be read by some other card, or the linter warns.
- Might 5 against dc 10 is 60%: "risky".
