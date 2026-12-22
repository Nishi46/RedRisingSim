# Act 2: The Institute (story outline, draft for approval)

Status: **draft, decisions made**, for tickets 5.1–5.5. Event ids, flags and numbers are proposals; once written, the cards in `src/content/events/act2/` are the source of truth.

Decisions: the player joins the **542nd class, whose year starts when the player arrives** (1A); the **first trial sorts** the player into a house (2A).

## Premise

The Sons Carved the player into a Gold. Now they must pass as one where it is hardest: the Institute, where the sons and daughters of the great houses are sorted into houses named for the gods and fight a war game for a year under the Proctors on Olympus. Survive it unexposed, win a name, and a great house *places* you: you leave as a Peerless Scarred with a patron, a Red inside the Society. That placement is the MVP ending.

Act 2 follows the seven beats of ARCHITECTURE.md §9: Arrival → First trial → Faction forming → Betrayal → Siege → Unmasking threat → Placement. Act 1 was about losing people; Act 2 is about **lying well**. Its key meter is **exposure** (0–100): how close the Golds are to seeing the Red under the gold.

**Target length:** 8–12 seasons, 15–25 cards (ARCHITECTURE §15, ticket 5.4: "Act 2 averages 15–25 turns"). Together with Act 1 that makes 30–45 minutes.

### Decided: 1. Which class does the player join? (A)

In canon the 542nd class (Cassius, Julian, Sevro, Mustang, the Jackal, Titus, Antonia, Pax, Roque, Tactus) enters in March 738. The player is Carved around season 11–15 (739–740). The world sim doesn't run the Institute: the 542nd simply stay at their family seats.

- **A. The 542nd class enters with the player (my recommendation).** The Institute year starts when the player arrives, whatever the season. The canon heirs who are still alive in this seed are your classmates, along with the twelve generated 542nd-class Golds. This is the payoff a fan wants (Cassius, Sevro and Mustang across the fire), and the sim already treats canon dates as a starting point, not a script. The cost is that the class is a year or two "late" against the books.
- **B. A new 543rd class, generated per seed,** with the canon 542nd as upper-years and Proctors' favourites seen only in cameos. Cleaner timeline, less canon.

### Decided: 2. How is the player's Institute house chosen? (A)

- **A. Sorted by the first trial (my recommendation).** The trial's rolls and choices decide between Mars (canon), Minerva and one other house drawn per seed. Different runs see different classmates.
- **B. Always Mars,** as in canon.
- **C. Drawn by the seed alone.**

## The player's people

Act 2 casts by tag, so each role falls to whoever fits in this seed, and dead NPCs are never cast. Each role has a fallback.

| Role (tag) | Default (canon) | Why they matter |
|---|---|---|
| `handler` | Matteo (Pink) | Taught you manners; his last advice is a card in Arrival |
| `ares` | Fitchner au Barca | Secretly Ares, and Proctor of Mars. **Knows your secret from the start, at opinion 60**, so he never adds exposure unless you cross him. If you're sorted into Mars he is also your house's Proctor |
| `proctor` | Fitchner in Mars; otherwise a generated Proctor of your house | Judges your house; doesn't know your secret |
| `housemate-rival` | Titus in Mars, Antonia elsewhere | The cruel one who wants to rule the house |
| `housemate-friend` | Cassius in Mars, Pax in Minerva | The charming heir who could become a friend or a brother-in-arms |
| `housemate-oddity` | Sevro | Feral, loyal, secretly half-Red; the one who might guess, and keep it |
| `other-house-heir` | Mustang, or the Jackal | The rival house's leader: alliance or war |
| `cohort` (×N) | the twelve generated 542nd-class Golds | Fillers for training, trials and casualties |

**Secrets in play.** Fitchner and Titus are both secretly Sons (WORLD_BIBLE §8). Titus is a Carved Red too, and a brutal one; whether he recognises what you are is a spine branch, not a given.

## Spine (7 beats)

Each beat sets `a2.beatN` and is gated by the one before plus a minimum number of seasons since Arrival, so the world has time to move.

### 1. Arrival (`a2.spine.01_arrival`)
Olympus, the Proctors, the class assembled. The **Passage**: an entrance trial where every student is paired with another and only one walks out.
- *Kill your partner cleanly* (might roll; morale −; the Proctors take notice; a house's reputation +).
- *Make it quick and merciful* (bearing roll; fail → **Red instinct**, exposure +).
- *Refuse until they force it* (cunning roll; pass → the Proctor covers for you; fail → exposure +10).

### 2. First trial and sorting (`a2.spine.02_sorting`)
The Proctors test the class; the trial sorts you into a house (decision 2). Sets the flag `a2.house` and casts your housemates.

### 3. Faction forming (`a2.spine.03_factions`)
The house splits: the rival gathers the strong, the friend gathers the decent. You choose a side or start your own.
- *Back the friend* (friend opinion +, rival opinion −).
- *Back the rival* (safety now, morale −).
- *Lead your own band* (bearing roll; pass → flag `a2.leader`, rival opinion −−).

### 4. Betrayal (`a2.spine.04_betrayal`)
Variants, first eligible wins:
- **The rival tries to kill you** in the night (if their opinion ≤ −20): might roll or a friend saves you.
- **The friend learns something** (if their `knowsSecret`): protect them, silence them, or trust them.
- **Otherwise:** a house leader is murdered, and you're the easy suspect (cunning roll to shift suspicion onto someone else).

### 5. Siege (`a2.spine.05_siege`)
The war game turns real: a siege of another house's castle, led by `other-house-heir`. Choices change the class's balance of power and your reputation with the great houses whose children you spare or break. Casualties among the cohort are real `kill` effects.

### 6. Unmasking threat (`a2.spine.06_unmasking`)
Someone has been watching: the most suspicious NPC, or the rival by default. They have one proof (a mining word, a scar under the Carving, mercy to a servant). Bearing to bluff, Cunning to turn it onto someone else, or Might to end it.
This beat also fires early as the **confrontation** whenever exposure reaches 100 (see below).

### 7. Placement (`a2.spine.07_placement`)
The year ends. Every great house with reputation ≥ 20 offers patronage; your best standing decides who speaks first. Accepting is the MVP ending (`end: won`, "Peerless Scarred, placed with House X"). Refusing them all is allowed: the Sons pull you out (`end: won` with a different text).

## Exposure (ticket 5.1; ARCHITECTURE §9)

- **Red instinct** choices are tagged in the cards (mercy to a lowColor, mining slang, flinching at Gold cruelty) and give `exposure +5..15`.
- Every NPC with `knowsSecret` and an opinion of you below 50 adds **+1 exposure per season**. NPCs above 50 keep your secret.
- At **50+** suspicion cards unlock: a Proctor's question, a servant's stare, a rumour in another house.
- At **100** the confrontation fires as a last chance (beat 6's variant). Passing it drops exposure to 70; failing it is `end: exposed`.
- Bearing rolls are the main defence; Cunning rolls shift suspicion onto someone else (their reputation −, your exposure −).

## Ambient pool (~25, Act 2)

- **Training (6):** a duel lesson, a starvation march, a horse that won't be broken, a night watch, a stolen ration, a winter crossing.
- **Highborn customs (6):** a feast you don't know how to eat at, a toast to the Sovereign, Gold slang you've never heard, a Pink servant who looks too long, a game of chess with a Proctor, a family crest you can't name.
- **Rivals and friends (7):** a challenge, a debt, a secret shared at a fire, a gift with strings, a wound tended, a betrayal rumour, a song you mustn't sing.
- **Sponsors and the world (6):** a house sends gifts to its heir; news of war between your classmates' houses; the Lie broadcast reaches the Institute (if it happens in this seed); a sponsor's test; a Proctor's bribe; a letter from Lykos that must be burned.

## Ways to end Act 2

| End | How |
|---|---|
| **Placed** (`won`) | Beat 7 |
| **Exposed** | Exposure 100 and the confrontation failed |
| **Dead** | Health 0: the Passage, the siege, a duel, a night knife |
| **Broken** | Morale 0 |

## Engine additions for this act

- **5.1, exposure:** knowsSecret drift each season (+1 below opinion 50), the 50+ suspicion gate, and the confrontation at 100 as a forced card before `exposed` (today exposure 100 simply ends the game after the scene). Constants in `constants.ts`.
- **5.2, cohort:** at the start of Act 2, deterministically per seed, the surviving 542nd class (canon and generated) moves to the Institute and is sorted into houses (tags `inst-mars`, `inst-minerva`, …), so cards can cast "a housemate" or "the other house's leader".
- **Content lint:** a `redInstinct` tag on choices, and a check that each one raises exposure.
