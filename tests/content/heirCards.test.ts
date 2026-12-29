// The shared cards of Acts 2-4 as a Gold sees them (docs/GOLD_STORY.md, ticket G.2): no card a Gold can draw says
// anything that is only true of a Red. Every wording, choice, result and chronicle line is rendered and read against a
// list of telltale phrases, and then the engine deals the cards itself, for as long as it takes to have seen many.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, heir } from '../../src/content';
import { events } from '../../src/content/events';
import { act2Verdicts } from '../../src/content/events/act2/gold';
import { act3Verdicts } from '../../src/content/events/act3/gold';
import { act4Verdicts } from '../../src/content/events/act4/gold';
import { CONSCIENCE_TAG, goldId, sortForBorn } from '../../src/content/events/gold';
import { advance, buildRegistry, getPending, newGame, startGame } from '../../src/sim';
import {
  ACT_STARTED_FLAG,
  PATRON_FLAG,
  PLAYER_FAMILY_TAG,
  SIDE_FLAG,
  TREASON_FLAG,
  TRUST_FLAG,
} from '../../src/sim/constants';
import { evaluateAll } from '../../src/sim/events/conditions';
import type { Condition, Effect, EventDef } from '../../src/sim/events/dsl';
import { cardText, nextWording, render } from '../../src/sim/events/template';
import type { GameState, NpcId } from '../../src/sim/types';
import { card } from '../fixtures/events';

/** What only a Red of the mines, or a body the Carver made, could be told. */
const TELLTALES: readonly RegExp[] = [
  /\bCarv(er|ed|ing)\b/i,
  /\baccent\b|\bvowels?\b|mine(-| )tongue|mining slang|slang of the mines/i,
  /scar under your hair|seams?\b|pigment|your (new|real|old|own first) (face|hands|eyes|name|bones?|body)/i,
  /stolen (face|name|life)|borrowed (face|name)|wear(ing)? (a|the) Gold(’s face)?\b|Gold’s face/i,
  /\byou (were|are|’re) (a |born a |born )?(Helldiver|Red|digger|lowColor)\b|\bHelldiver\b|\bthe Drill\b/i,
  /your (old )?(clan|tunnel|township|drill|clawDrill|shift)\b/i,
  /you (were|had been) born (in|under|down)|where you were born|when you were (a boy|a girl) in the mines?/i,
  /cover story|\bmongrel\b|(real|true|proper|born) Gold\b|remade|rebuilt|pass(ing)? (for|as) (a|one)\b/i,
  /what you (are|were)[.,;]|the old one,|your old one\b|one of their own\b|people at home/i,
  /no people\b|came? from nowhere|unknown family|have ancestors|your tutor in (etiquette|manners)/i,
  /never (been taught|learned) (which|what) (fork|a fork)|wrong fork|taught this from the cradle/i,
  /in the mines?,? (you|we) |we (used to|did) .* in the mines|like the mines|(known|sung) (it )?all your life/i,
];

const born = (def: EventDef, color: 'red' | 'gold'): boolean =>
  (def.conditions ?? []).some((c) => c.k === 'born' && c.color === color);
const laterActs = events.filter((d) => d.act !== 1);
/** The cards a Gold could draw: not a Red's, and not one NPC's own. */
const open = laterActs.filter((d) => !born(d, 'red') && !(d.conditions ?? []).some((c) => c.k === 'playing'));

const isBorn = (c: Condition): boolean => c.k === 'born' && c.color === 'gold';
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * The wordings a Gold can be shown (nextWording). Words with a top-level `born` condition replace every other that could
 * be shown at the same time: all of them if they have no other condition, or if two of them need opposite things.
 */
function wordings(def: EventDef): string[] {
  const all = [{ text: def.text }, ...(def.variants ?? [])].map((v) => ({ when: [] as Condition[], ...v }));
  const own = all.filter((v) => v.when.some(isBorn)).map((v) => v.when.filter((c) => !isBorn(c)));
  const opposite = own.some((a) => own.some((b) => a.length === 1 && same([{ k: 'not', c: a[0] }], b)));
  const replaced = (when: Condition[]): boolean =>
    opposite || own.some((rest) => rest.every((c) => when.some((w) => same(w, c))));
  return all.filter((v) => v.when.some(isBorn) || !replaced(v.when)).map((v) => v.text);
}

/** Every string an effect can put on the screen or in the chronicle, both ways a roll can go. */
function effectTexts(effects: readonly Effect[]): string[] {
  return effects.flatMap((e) => [
    ...('text' in e && typeof e.text === 'string' ? [e.text] : []),
    ...(e.k === 'remember' ? [e.note] : []),
    ...(e.k === 'kill' ? [e.cause] : []),
    ...(e.k === 'roll' ? [e.passText ?? '', e.failText ?? '', ...effectTexts(e.pass), ...effectTexts(e.fail)] : []),
  ]);
}

const state = newGame({ seed: 42, content: canonContent, player: heir });
const golds = Object.values(state.npcs)
  .filter((n) => n.color === 'gold' && !n.tags.includes(PLAYER_FAMILY_TAG))
  .map((n) => n.id);
/** Somebody for every role, so that the names and pronouns in the text are filled in as the game would. */
const castOf = (def: EventDef): Record<string, NpcId> =>
  Object.fromEntries(Object.keys(def.cast ?? {}).map((role, i) => [role, golds[i] as NpcId]));

function shownBy(def: EventDef): string[] {
  const texts = [
    def.title,
    ...wordings(def),
    ...def.choices.flatMap((c) => [c.label, c.resultText ?? '', ...effectTexts(c.effects)]),
  ];
  return texts.map((t) => render(t, state, castOf(def), 'loc_agea'));
}
const giveaways = (text: string): string[] =>
  TELLTALES.flatMap((re) => {
    const found = re.exec(text)?.[0];
    return found === undefined ? [] : [`"${found}" in: ${text}`];
  });

describe('the cards a Gold can draw in Acts 2 to 4', () => {
  it('are most of the shared pool, and none of a Red’s spine', () => {
    expect(open.length).toBeGreaterThan(100);
    expect(open.filter((d) => /\.spine\.|^world\./.test(d.id)).map((d) => d.id)).toEqual([]);
  });

  it('say nothing that is only true of a Red', () => {
    expect(open.flatMap((d) => shownBy(d).flatMap((t) => giveaways(t).map((g) => `${d.id}: ${g}`)))).toEqual([]);
  });

  it('are read against phrases that do find the Red’s cards', () => {
    const reds = laterActs.filter((d) => born(d, 'red'));
    for (const re of TELLTALES)
      expect(
        [...reds, ...open].some((d) =>
          [
            d.text,
            ...(d.variants ?? []).map((v) => v.text),
            ...d.choices.flatMap((c) => [c.label, c.resultText ?? '', ...effectTexts(c.effects)]),
          ].some((t) => re.test(t)),
        ),
        String(re),
      ).toBe(true);
  });

  it('cost a kindness the same exposure as they cost a Red', () => {
    const raises = (effects: readonly Effect[]): boolean =>
      effects.some(
        (e) =>
          (e.k === 'player' && e.field === 'exposure' && e.d > 0) ||
          (e.k === 'roll' && (raises(e.pass) || raises(e.fail))),
      );
    const kind = open.flatMap((d) => d.choices.filter((c) => c.tags?.includes(CONSCIENCE_TAG)));
    expect(kind.length).toBeGreaterThan(10);
    for (const c of kind) expect(raises(c.effects), c.label).toBe(true);
    for (const d of open.filter((o) => born(o, 'gold')))
      expect(
        d.choices.some((c) => c.tags?.includes('redInstinct')),
        d.id,
      ).toBe(false);
  });

  it('come in pairs where they are split: the same choices, and nobody can draw both', () => {
    const verdicts = Object.entries({ ...act2Verdicts, ...act3Verdicts, ...act4Verdicts });
    for (const [id, verdict] of verdicts) {
      const red = events.find((d) => d.id === id);
      const gold = events.find((d) => d.id === goldId(id));
      expect(red && born(red, 'red'), id).toBe(true);
      if (verdict === 'red only') expect(gold, id).toBeUndefined();
      else {
        expect(gold && born(gold, 'gold'), id).toBe(true);
        expect(gold?.choices.length, id).toBe(red?.choices.length);
      }
    }
  });

  it('show a Gold the words written for one, and a Red the others', () => {
    const own = open.filter((d) => d.variants?.some((v) => v.when?.length === 1 && v.when.some(isBorn)));
    expect(own.length).toBeGreaterThan(5);
    for (const d of own) {
      const ctx = { event: d.id, cast: castOf(d) };
      const forGold = (d.variants ?? [])
        .filter((v) => v.when?.some(isBorn))
        .map((v) => render(v.text, state, ctx.cast));
      for (let seed = 1; seed <= 5; seed++) {
        const s = produce(state, (x) => void (x.seed = seed));
        const shown = (as: GameState): string =>
          cardText(
            d,
            produce(
              as,
              (x) => void (x.eventHistory[d.id] = { lastFired: 0, count: 1, words: [nextWording(d, as, ctx)] }),
            ),
            ctx,
          );
        expect(forGold, d.id).toContain(shown(s));
        const red = produce(s, (x) => {
          if (x.player) x.player.trueColor = 'red';
        });
        expect(forGold, d.id).not.toContain(shown(red));
      }
    }
  });
});

/** An heir dropped into the middle of an act, with every beat behind them, so the whole pool of it can come. */
function midAct(act: 2 | 3 | 4, seed: number, guilty: boolean): GameState {
  const beats = Array.from({ length: 7 }, (_, i) => i + 1);
  return produce(newGame({ seed, content: canonContent, player: heir }), (d) => {
    d.act = act;
    d.flags[ACT_STARTED_FLAG] = 0;
    for (const a of [2, 3]) if (a <= act) for (const b of beats) d.flags[`a${String(a)}.beat${String(b)}`] = true;
    if (act > 2) d.flags[PATRON_FLAG] = 'fac_augustus';
    // Placement is behind them, or it would end Act 2 a few cards in.
    d.flags['a2.placed'] = 'fac_augustus';
    if (act > 2 && guilty) d.flags[TRUST_FLAG] = 2;
    if (act === 4) d.flags[SIDE_FLAG] = seed % 2 ? 'gold' : 'rising';
    if (guilty) d.flags[TREASON_FLAG] = true;
    if (d.player) d.player.location = act === 2 ? 'loc_institute' : 'loc_agea';
  });
}

describe('a Gold dealt the cards by the engine', () => {
  const registry = buildRegistry(events);
  it.each([2, 3, 4] as const)(
    'is never told in Act %i that they are a Red',
    (act) => {
      const seen = new Set<string>();
      const said: string[] = [];
      for (let seed = 1; seed <= 8; seed++) {
        let s = startGame(midAct(act, seed, seed % 4 < 2), registry);
        for (let n = 0; n < 30 && s.status === 'playing' && s.pending; n++) {
          const view = getPending(s, registry);
          if (!view) break;
          seen.add(view.event);
          const can = view.choices.flatMap((c, i) => (c.enabled ? [i] : []));
          s = advance(s, { choice: can[(seed * 7 + n * 3) % can.length] ?? 0 }, registry);
          const texts = [view.title, view.text, ...view.choices.map((c) => c.label), ...(s.lastResult?.texts ?? [])];
          said.push(...texts.flatMap((t) => giveaways(t).map((g) => `${view.event}: ${g}`)));
          // Exposure would end most of these runs early, and that isn't what they are about.
          s = produce(s, (d) => {
            if (d.player) Object.assign(d.player, { exposure: 40, health: 80 });
          });
        }
      }
      expect(said).toEqual([]);
      expect(
        [...seen].filter((id) => {
          const d = registry[id];
          return d !== undefined && born(d, 'red');
        }),
      ).toEqual([]);
      expect(seen.size).toBeGreaterThan(15);
    },
    60_000,
  );
});

describe('sorting cards for the heir', () => {
  const def = card('t.one');
  it('refuses a verdict on a card or a choice that isn’t there', () => {
    expect(() => sortForBorn([def], { 't.two': 'red only' })).toThrow(/t\.two/);
    expect(() => sortForBorn([def], { 't.one': { choices: { 4: { label: 'No' } } } })).toThrow(/choice 4/);
    expect(() => sortForBorn([def], { 't.one': { choices: { 1: { fail: 'No' } } } })).toThrow(/roll/);
  });
  it('leaves an unlisted card the same object', () => {
    expect(sortForBorn([def], {})[0]).toBe(def);
    const [red, gold] = sortForBorn([def], { 't.one': { title: 'Another' } });
    const asHeir = { event: 't', cast: {} };
    expect(evaluateAll(state, red?.conditions, asHeir)).toBe(false);
    expect(evaluateAll(state, gold?.conditions, asHeir)).toBe(true);
    expect([gold?.id, gold?.title]).toEqual([goldId('t.one'), 'Another']);
  });
});
