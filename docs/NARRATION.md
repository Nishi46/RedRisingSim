# Phase 7: Claude narration (design)

Status: **shelved (27 December 2026). Nothing is built.** It needs a paid Claude API account, so we wrote card variants
instead (CONTENT_GUIDE.md, "Variants"): other wordings, picked by the player's run, with no API. This design is kept in
case that changes.

## What it does

With narration on, Claude rewrites the body text of a card so that it fits your run: who these people are to you, what
they remember, what has just happened in the world. The authored text is always there underneath.

**It never changes the game.** Titles, choices, odds, outcomes and result texts stay authored. The narration is never
written to `GameState`, the chronicle or a save, so seeds, replays, the viewer and every sim test are untouched. It is
off by default, and the game is complete without it.

## How it runs

```
GameScreen ── POST /api/narrate ──▶ Vite's local server (dev and `npm start`) ── SDK ──▶ Claude
           ◀── { text } or an error ──
```

- **No serverless function.** The project is never deployed, so the endpoint is a small Vite plugin
  (`server/narrate.ts`, on both the dev and preview servers). There is no second process to start, and the credentials
  stay in Node, never in the page. It answers only same-origin requests from localhost.
- **Credentials** come from the environment of the process that runs the server: `ant auth login` (or set
  `ANTHROPIC_API_KEY`; [ant CLI](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart)). Never from a
  file in the project.
- **Layering.** `src/sim` gains nothing that does I/O. A pure selector, `narrationDigest(state, registry)`, builds the
  input, and obeys the fog of war: it may use only what the player can see. `src/store/narration.ts` holds the toggle,
  the requests and the cache.

## No waiting, no text changing under your eyes

The engine already knows the next card while you read the last result. So the request goes out **when a result appears**,
and is usually back before you press Continue.

A card picks its text once, when it opens: the narration if it has arrived, else the authored text. It never swaps
while you read. A late answer is kept in the cache for a reload.

## What is sent

| Part | Content |
|---|---|
| System prompt (fixed, about 1,500 tokens, cached) | The voice, the rules below, and three before-and-after examples |
| The card | Title, authored text, and the choice labels as read-only context, so the text still leads to them |
| The cast | Name, Color, role, and in words: how they feel about you, and what they remember of you |
| The moment | Act, season, place, your health and morale in words, and the 3 newest chronicle lines you know of |

**Not sent:** the name you typed for your character (it goes as `{player}` and is filled in locally), the seed, hidden
numbers, or anything about who secretly knows what. A card must not give away a secret the game is keeping from you.

## Rules for the text, checked in code

The reply is plain text. Before it is shown, `checkNarration` requires:

- every person and place the authored text names, and no name that wasn't in the input;
- 0.6 to 1.6 times the authored length, and at most 130 words;
- no he or she for a cast role, no digits, no markdown, and no unfilled `{…}`.

A reply that fails is dropped and the authored text shows. Code can't catch every change of fact, so ticket 7.3 reads
20 narrated cards by hand before the feature counts as done.

## When it fails

Every failure ends in the authored text, never a blocked card.

| Case | What happens |
|---|---|
| Slow (over 20 s), offline, rate limited, server error | Authored text. The menu shows "Narration unavailable" |
| No credentials, or no credit | The same, with the reason. No more requests until you switch it on again |
| Refusal | The API's own fallback model is tried in the same call; if that refuses too, authored text |
| Reply cut off, or fails the checks | Authored text |

No retry loop beyond the SDK's own. A session limit (`NARRATIONS_PER_SESSION`, 100) caps the spend if something loops.

## Model and cost

Mean card text is 48 words (longest 125), and a full game is about 45 cards. These are **estimates**: about 500 fresh
input tokens and 400 output tokens (thinking included) per card at low effort. Ticket 7.1 measures the real numbers.

| Model | Price per million, in / out | A 45-card game, estimated |
|---|---|---|
| **Claude Opus 5.6** (proposed) | $4 / $20 | $0.50 to $0.90 |
| Claude Sonnet 5.6 | $2 / $10 | $0.25 to $0.45 |
| Claude Haiku 5.5 | $0.10 / $0.50 | 1 to 3 cents |

The model is one constant, so ticket 7.3 can compare them on the same 20 cards. Claude Opus 5.6 requires that the API
keeps requests for 30 days; Sonnet 5.6 doesn't. Results are cached in localStorage by a hash of the input, model and
prompt version (newest 200), so a reload or a replay of the same card costs nothing.

## On the screen

- **Menu:** a "Claude narration" switch, off by default, with one line under it: what it does, that it sends card text
  to Anthropic, and that it costs money. Beside it, this session's count and estimated cost.
- **Card:** a small "narrated" mark under a narrated text; pressing it shows the authored text.
- This gets a short addendum in `game.md` and the design-critic review, as every screen has.

## Tickets

- **7.1** The endpoint, the prompt, `narrationDigest` and `checkNarration`, tested with a fake client. Then one real
  card, with its measured cost.
- **7.2** The switch, the early request, the cache, the failure states, and browser tests against a fake endpoint. CI
  never calls the API.
- **7.3** 20 fixture cards across the three acts, on the models worth comparing. Read by hand, prompt tuned.

7.1 and 7.2 can run in parallel once the request and reply shapes are fixed. Real calls cost money, so 7.1's test card
and 7.3's comparison (about 60 calls, roughly $1) each wait for a yes.

## Left out

- **Result texts.** Which one you get is known only after you choose, so narrating them would mean a wait on every card.
- **Choice labels and titles.** They carry the rules of the game.
- **The viewer and the chronicle.** They are the record.
