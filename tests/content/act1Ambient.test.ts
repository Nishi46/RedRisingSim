// The Act 1 ambient pool (ticket 3.6, docs/ACT1_STORY.md): it reacts to the world through weightMods, it never lets
// Act 1 stall, it never leaves the player with no choice, it keeps the player's own family safe from its kills, and it
// plays out deterministically. Real games on the canon world, with only these cards and the world reactions (no spine).

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content';
import { act1Ambient } from '../../src/content/events/act1/ambient';
import { worldEvents } from '../../src/content/events/world';
import { advance, buildRegistry, getPending, newGame, startGame } from '../../src/sim';
import type { EventDef } from '../../src/sim/events/dsl';
import { eligibleOfKind, pickWeighted, weightOf } from '../../src/sim/events/select';
import type { GameState, Location } from '../../src/sim/types';

const reg = buildRegistry([...act1Ambient, ...worldEvents]);
const SEEDS = [1, 2, 3, 7, 42];
const byId = (id: string): EventDef => {
  const def = act1Ambient.find((d) => d.id === id);
  if (!def) throw new Error(`no card ${id}`);
  return def;
};

const fresh = (seed = 42): GameState => newGame({ seed, content: canonContent, player: lykosRed });
const atLykos = (s: GameState, f: (l: Location) => void): GameState =>
  produce(s, (d) => {
    const l = d.world.locations.loc_lykos;
    if (!l) throw new Error('no Lykos');
    f(l);
  });

/** A pick among enabled choices: the first, or one chosen by a seeded counter. Every season, a card shows. */
type Policy = (enabled: number[], k: number) => number;
const firstEnabled: Policy = (en) => en[0] ?? -1;
const seededPick =
  (seed: number): Policy =>
  (en, k) =>
    en[(seed * 31 + k * 17) % en.length] ?? -1;

interface Run {
  state: GameState;
  cards: number;
  /** The longest run of seasons in which the world ticked with no card shown. */
  longestIdle: number;
  choices: number[];
}

/** Plays until the turn limit or an ending. `pin` tops the meters up after each card, to test the content alone. */
function play(seed: number, policy: Policy, turns: number, pin = false): Run {
  let s = startGame(fresh(seed), reg);
  let cards = 1;
  let longestIdle = 0;
  let prevTurn = s.turn;
  const choices: number[] = [];
  for (let k = 0; s.status === 'playing' && s.turn < turns; k++) {
    const view = getPending(s, reg);
    if (!view) throw new Error('a playing game with no card');
    const enabled = view.choices.flatMap((c, i) => (c.enabled ? [i] : []));
    expect(enabled.length, `${view.event} has no enabled choice`).toBeGreaterThan(0);
    const choice = policy(enabled, k);
    choices.push(choice);
    s = advance(s, { choice }, reg);
    if (pin && s.player) s = produce(s, (d) => void Object.assign(d.player ?? {}, { health: 80, morale: 60 }));
    if (s.status !== 'playing') break;
    cards++;
    longestIdle = Math.max(longestIdle, s.turn - prevTurn - 1);
    prevTurn = s.turn;
  }
  return { state: s, cards, longestIdle, choices };
}

describe('the Act 1 ambient pool', () => {
  it('has about twenty cards in the four themes, all Act 1 ambient with a 4–8 season cooldown', () => {
    expect(act1Ambient.length).toBeGreaterThanOrEqual(20);
    const theme = (p: string) => act1Ambient.filter((d) => d.id.startsWith(p)).length;
    expect(theme('a1.mine.')).toBe(6);
    expect(theme('a1.clan.')).toBe(7);
    expect(theme('a1.gray.')).toBe(4);
    expect(theme('a1.sons.')).toBe(4);
    for (const d of act1Ambient) {
      expect(d.kind, d.id).toBe('ambient');
      expect(d.act, d.id).toBe(1);
      expect(d.cooldown ?? 0, d.id).toBeGreaterThanOrEqual(4);
      expect(d.cooldown ?? 0, d.id).toBeLessThanOrEqual(8);
    }
  });

  it('has at least six cards that need nobody and nothing, so one is always open', () => {
    const always = act1Ambient.filter((d) => !d.cast && (d.conditions ?? []).length === 0);
    expect(always.length).toBeGreaterThanOrEqual(6);
    // Each fires at most once a season, so with every cooldown shorter than their count one is always off cooldown.
    for (const d of always) expect(d.cooldown ?? 0, d.id).toBeLessThan(always.length);
  });

  it('gives every card, ambient and world, a choice with no requirement, so no card can freeze the game', () => {
    for (const d of [...act1Ambient, ...worldEvents]) {
      expect(
        d.choices.some((c) => (c.requires ?? []).length === 0),
        d.id,
      ).toBe(true);
    }
  });

  it("never casts the player's family by Darrow's family tags, and never kills the player's family", () => {
    for (const d of [...act1Ambient, ...worldEvents]) {
      for (const [role, filter] of Object.entries(d.cast ?? {})) {
        const tags = filter.tags ?? [];
        expect(tags.includes('family'), `${d.id} ${role}`).toBe(false);
        if (tags.includes('lambda')) expect(d.id).toBe('a1.mine.helldiver_race');
      }
      const kills = d.choices.flatMap((c) =>
        c.effects.flatMap((e) => (e.k === 'roll' ? [...e.pass, ...e.fail] : [e])).filter((e) => e.k === 'kill'),
      );
      for (const k of kills) {
        expect(d.cast?.[k.role]?.tags ?? [], `${d.id} kills ${k.role}`).not.toContain('player-family');
        expect(d.cast?.[k.role]?.tags ?? [], `${d.id} kills ${k.role}`).toContain('clan');
      }
    }
  });
});

describe('weightMods react to the world', () => {
  const grays = act1Ambient.filter((d) => d.id.startsWith('a1.gray.'));
  const sons = act1Ambient.filter((d) => d.id.startsWith('a1.sons.'));

  it('make the Grays and Coppers heavier when Lykos is oppressed', () => {
    const calm = atLykos(fresh(), (l) => (l.oppression = 40));
    const harsh = atLykos(fresh(), (l) => (l.oppression = 80));
    for (const d of grays) expect(weightOf(harsh, d, {}), d.id).toBeGreaterThanOrEqual(2 * weightOf(calm, d, {}));
  });

  it("make the Sons' shadow heavier with unrest at Lykos or the Sons' trust", () => {
    const calm = atLykos(fresh(), (l) => (l.unrest = 20));
    const restless = atLykos(fresh(), (l) => (l.unrest = 75));
    const trusted = produce(calm, (d) => {
      if (d.player) d.player.reputation.fac_sons = 30;
    });
    for (const d of sons) {
      expect(weightOf(restless, d, {}), d.id).toBeGreaterThanOrEqual(2 * weightOf(calm, d, {}));
      expect(weightOf(trusted, d, {}), d.id).toBeGreaterThanOrEqual(3 * weightOf(calm, d, {}));
    }
  });

  it('draw the Grays cards far more often under high oppression', () => {
    const share = (oppression: number): number => {
      let hits = 0;
      const draws = 400;
      for (let t = 0; t < draws; t++) {
        const s = atLykos({ ...fresh(), turn: t }, (l) => (l.oppression = oppression));
        const pick = pickWeighted(s, eligibleOfKind(s, reg, 'ambient'), 'ambient:1');
        if (pick?.def.id.startsWith('a1.gray.')) hits++;
      }
      return hits / draws;
    };
    const low = share(40);
    const high = share(85);
    expect(high).toBeGreaterThan(1.8 * low);
  });

  it('make the rest day likelier when the player is hurt', () => {
    const rest = byId('a1.clan.rest_day');
    const hurt = produce(fresh(), (d) => {
      if (d.player) d.player.health = 25;
    });
    expect(weightOf(hurt, rest, {})).toBe(2 * weightOf(fresh(), rest, {}));
  });
});

describe('Act 1 never stalls on the ambient pool alone', () => {
  it.each(SEEDS)('seed %i: 60 seasons, a card every season, never an idle season', (seed) => {
    const run = play(seed, seededPick(seed), 60, true);
    expect(run.state.status).toBe('playing');
    expect(run.state.turn).toBe(60);
    expect(run.longestIdle).toBe(0);
    // One card a season, and a second when the world gives a reaction.
    const perSeason = run.cards / (run.state.turn + 1);
    expect(perSeason).toBeGreaterThanOrEqual(1);
    expect(perSeason).toBeLessThanOrEqual(2);
  });

  it.each(SEEDS)('seed %i: the player survives the 15 seasons of Act 1 on ambient and world cards alone', (seed) => {
    const run = play(seed, firstEnabled, 15);
    expect(run.state.status).toBe('playing');
    expect(run.state.player?.health ?? 0).toBeGreaterThan(0);
    expect(run.state.player?.morale ?? 0).toBeGreaterThan(0);
  });
});

describe('determinism', () => {
  it('the same seed and the same choices give the same state', () => {
    const a = play(42, seededPick(42), 25);
    const b = play(42, seededPick(42), 25);
    expect(b.choices).toEqual(a.choices);
    expect(b.state).toEqual(a.state);
  });
});
