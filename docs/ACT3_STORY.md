# Act 3: The Court (story outline, draft for approval)

Status: **built**. Act 4 (`docs/ACT4_STORY.md`) goes on from the Strike.

Decisions: **one spine with three openings** (1A); Act 3 ends on **the Strike, a choice** (2A); orders go **into the live sim** (3A). Event ids, flags and numbers are proposals; once written, the cards in `src/content/events/act3/` are the source of truth.

## Premise

Act 2 ended with the player placed: a Peerless Scarred in a great house's service, a seat in the Sovereign's fleet, or pulled back by the Sons. Act 3 is what a Red does with a Gold's power once they have it. ARCHITECTURE §15 names it **court politics plus command**: you serve a patron at court, you're given men and ships, and every order you give lands in the living world.

Act 1 was about losing people; Act 2 about lying well. Act 3 is about **using power without becoming it**. The Sons want you to tear the Society down from inside; your patron wants a weapon; the people under your command want to live. At the end you choose what all of it was for.

**Target length:** 10–14 seasons, 15–25 cards, the same as Act 2. Acts 1–3 together: about 50–65 minutes.

**Timeline:** roughly 741–744 PCE, the years of *Golden Son* in canon, but the world is whatever this seed made of it: the houses at war, the fallen, the Sovereign's standing and Lykos's unrest are all live state.

## Decisions

### Decided (A): 1. Act 2 ends three ways. How does Act 3 handle them?

- **A. One spine, three openings (my recommendation).** Beat 1 has three versions: a house's court (your patron's seat), the Sovereign's fleet (a ship under a Grimmus legate) or the Sons' hideouts (you go back in as a Gold, with Ares's orders). From beat 2 on, the beats are shared, with lines that change by where you were placed. About 1.3× the writing of one spine.
- **B. Only a house placement continues.** The fleet and the Sons both hand you to a house in a bridging card. Least writing, but two Act 2 endings become a detour.
- **C. Three separate spines.** The richest, and about 3× the writing.

### Decided (A): 2. What does Act 3 end on?

- **A. A choice at the top (my recommendation).** You rise to a command, and the last beat is **the Strike**: turn what you command against the Society, setting off a rising in the world (Lykos and the mines revolt, your house's fleet breaks), or keep the power you built and stay a Gold. Both are wins with their own endings; the Strike can also fail. This is the payoff the whole game has been building to.
- **B. Personal power only.** Act 3 ends when you hold a command; the Sons are a pressure, not a choice.

### Decided (A): 3. How much do your orders move the world?

- **A. Into the live sim (my recommendation).** Command cards get effects that change the world: a house's reserve and power, starting or ending a war, a place's garrison and unrest. Each one emits a chronicle event with causes, so the viewer can trace a war back to *your* order. This needs a few new effects (below) and changes the world from Act 3 on.
- **B. Flags only.** Your orders change flags and reputation; the world sim runs as if you weren't there. No engine work, but "command" is mostly flavour.

## The player's people

Cast by tag, as in Act 2; every role has a fallback for when its canon holder is dead.

| Role (tag) | Default (canon) | Why they matter |
|---|---|---|
| `patron` | The head of the house that placed you (Nero au Augustus for Augustus) | Gives you rank and orders; his trust is your reputation with the house |
| `ares` | Fitchner, if alive; else Dancer's cell | The Sons' voice: wants the Strike |
| `court-friend` | Your Act 2 friend (`a2-friend`), else Cassius or Mustang | An ally at court who doesn't know what you are |
| `court-rival` | Your Act 2 rival (`a2-rival`), else the Jackal | Wants your place and is watching |
| `keeper` | Anyone who knows your secret and kept it (`a2-keeper`) | Can protect you, or be used against you |
| `lieutenant` | A generated Gray or Obsidian under your command | The people your orders cost; may follow you into the Strike |
| `legate` | A generated Grimmus officer (fleet opening) | Your commander if the Sovereign took you |

## Spine (7 beats, proposed)

Each beat sets `a3.beatN`, gated by the one before plus a minimum number of seasons since the act began (`actTurn`), as in Act 2.

1. **Oath** (`a3.spine.01_oath`). You swear to your patron (or the fleet, or Ares). Three openings by `a2.placed`. Sets `a3.patron`.
2. **First command** (`a3.spine.02_command`). You're given men: a lancer squad, a ship, a garrison. A small operation with a real world effect (put down a riot, hold a place, raid a rival's holding). Your choice here is the first entry in your record.
3. **The court** (`a3.spine.03_court`). A feast at your patron's seat, or on Luna: alliances, a marriage offer, the rival's move. Bearing and Cunning, not Might.
4. **A war you're sent to** (`a3.spine.04_war`). The world's own war if your house is in one in this seed; otherwise your patron starts one, and you can push it, sabotage it or end it. **Your orders change the war in the sim** (decision 3A).
5. **The price** (`a3.spine.05_price`). The Society asks for something a Red can't give: hang dissenters at Lykos, raze a mine, execute a lowColor. Refusing costs reputation; obeying costs morale and the Sons' trust.
6. **Discovery** (`a3.spine.06_discovery`). Your rival or a Proctor's file closes in. The confrontation from Act 2 returns in a court form; a keeper can save you once.
7. **The Strike** (`a3.spine.07_strike`). Decision 2A: strike for the Sons, or keep your power. Striking rolls on your command, your lieutenants' loyalty and the world (Lykos's unrest, the Sons' strength); it can succeed or fail.

## Meters

- **Exposure** carries over from Act 2. Passing strain stays, but higher rank makes you harder to question: the per-season cost drops (proposed: 3 → 2).
- **Command** (new, 0–100): how many and how loyal the forces that follow you personally. Earned in beats 2 and 4 and in ambient cards; spent in the Strike. Stored on the player like exposure.
- **Sons' trust** is a flag ladder, not a meter: each order that serves the Society against lowColors moves it down.

## Ambient pool (~25, proposed)

- **Command (7):** a deserter, a mutiny brewing, a lieutenant's family, a supply shortage, an Obsidian's oath, a ship's captain who drinks, a press-gang.
- **Court (7):** a duel of honour, a Pink's gossip, a senator's bribe, a gift from the Sovereign, a marriage alliance, a Silver's loan, a Board of Quality Control inspection.
- **The world (6):** news of your house's wars, the Rim's envoys, a revolt somewhere you've been, the Lie broadcast, a famine in the mines, a fallen house's heirs.
- **The secret (5):** a Red servant who knows the old songs, a scar that aches, a Sons' message, a keeper's request, a Carver's debt.

## Ways to end Act 3

| End | How |
|---|---|
| **The Rising** (`won`) | The Strike succeeds |
| **A Gold's power** (`won`, or `quiet`) | You choose not to strike and keep your rank |
| **Exposed** | Exposure 100 and the confrontation failed |
| **Dead** | Health 0, or the Strike fails |
| **Broken** | Morale 0 |

## Engine additions (if decision 3A)

- **New effects:** `faction` (reserve, power, wealth, with a clamp), `war` (start or end a conflict between two houses over a place), `garrison` (a place's garrison), each emitting a chronicle event with the card's event as a cause.
- **`command` meter** on the player, with a `player` condition and effect like the others; save-compatible (optional field, as `left`).
- **Act 3 constants** in `constants.ts`: Act 3's passing strain, command bounds.
- **The golden snapshot is unchanged** (it's the world-only run); game soaks get an Act 3 section.
- **Viewer:** the player's world changes already show as events; a "your order" tag on them is a small follow-up.

## Tickets (proposed)

- **6.1** Engine: the command meter and the world effects (with tests). Parallel with 6.2.
- **6.2** Content: beats 1–4 (with the three openings).
- **6.3** Content: beats 5–7, the Strike and its endings.
- **6.4** Content: the ~25 ambient cards.
- **6.5** Game UI: the command meter in the You panel, Act 3's card strip and the end screen's Act 3 lines (needs a short design addendum to `game.md`).
- **6.6** Soak and balance: Act 3 15–25 cards; the Strike's success rate; exposure endings 10–30%.
