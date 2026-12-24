// Exposure (ticket 5.1, ARCHITECTURE.md §9): loose secret-keepers drift exposure up each season while the player
// passes, crossing SUSPICION_EXPOSURE writes a 'suspicion' event, and at CONFRONT_EXPOSURE the confrontation card comes
// once before the game ends as 'exposed'. Plus the content lint rules for Red-instinct choices and confrontation cards.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import {
  INSTITUTE_HEAL_PER_SEASON,
  CONFRONT_EXPOSURE,
  CONFRONT_RESET,
  EXPOSURE_PER_LOOSE_KEEPER,
  EXPOSURE_PER_LOOSE_KEEPER_ACT3,
  KEEPER_SAFE_OPINION,
  PLAYER_METER_MAX,
  SUSPICION_EXPOSURE,
  PASSING_STRAIN_ACT3,
  PASSING_STRAIN_PER_SEASON,
  WHISPERS_PER_SEASON,
} from '../../../src/sim/constants';
import { advance } from '../../../src/sim/events/advance';
import type { Effect, EventDef } from '../../../src/sim/events/dsl';
import {
  CONFRONTED_FLAG,
  driftExposure,
  gameTick,
  healAtInstitute,
  looseKeepers,
} from '../../../src/sim/events/exposure';
import { lintEvents, RED_INSTINCT_TAG } from '../../../src/sim/events/lint';
import { buildRegistry } from '../../../src/sim/events/registry';
import type { GameState, NpcId } from '../../../src/sim/types';
import { worldTick } from '../../../src/sim/world/tick';
import { card } from '../../fixtures/events';
import { gameState } from '../../fixtures/game';

const reg = (...defs: EventDef[]) => buildRegistry(defs);

/** Act 2, the player Carved and passing as a Gold, with exposure at `exposure`. */
function passing(exposure = 0, mutate?: (d: GameState) => void): GameState {
  return gameState((d) => {
    d.act = 2;
    const p = d.player;
    if (!p) throw new Error('fixture has no player');
    p.presentedColor = 'gold';
    p.exposure = exposure;
    mutate?.(d);
  });
}

/** Mara (opinion 60) and Tobin (opinion -10) both know the secret; only Tobin is loose. */
const bothKnow = (d: GameState): void => {
  for (const id of ['npc_mara', 'npc_tobin'] as NpcId[]) {
    const npc = d.npcs[id];
    if (npc) npc.knowsSecret = true;
  }
};

const drift = (s: GameState): GameState => produce(s, driftExposure);
const exposureOf = (s: GameState): number => s.player?.exposure ?? NaN;

/** The state with `def` as the season's first card. */
function showing(state: GameState, def: EventDef, cast: Record<string, NpcId> = {}): GameState {
  return {
    ...state,
    pending: { event: def.id, cast, turn: state.turn, causes: [] },
    seasonCards: 1,
    eventHistory: { ...state.eventHistory, [def.id]: { lastFired: state.turn, count: 1 } },
  };
}

const act2 = (id: string, over: Partial<EventDef> = {}): EventDef => card(id, { act: 2, ...over });
const bump = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
/** An Act 2 card whose first choice changes exposure by `d`. */
const exposing = (d: number): EventDef =>
  act2('t.amb.exposing', {
    choices: [
      { label: 'Flinch', effects: [bump(d)] },
      { label: 'Hold', effects: [] },
    ],
  });
const filler = act2('t.amb.filler');
const confrontation = act2('t.spine.confront', {
  kind: 'spine',
  trigger: 'confrontation',
  choices: [
    { label: 'Bluff', effects: [bump(CONFRONT_RESET - CONFRONT_EXPOSURE)] },
    { label: 'Give up', effects: [{ k: 'end', status: 'exposed', text: 'They take you.' }] },
    { label: 'Stare', effects: [] },
  ],
});

describe('looseKeepers and driftExposure', () => {
  it('only living keepers below KEEPER_SAFE_OPINION are loose, in id order', () => {
    const s = passing(0, (d) => {
      bothKnow(d);
      const mara = d.npcs.npc_mara;
      if (mara) mara.opinionOfPlayer = KEEPER_SAFE_OPINION - 1;
    });
    expect(looseKeepers(s)).toEqual(['npc_mara', 'npc_tobin']);
    const safe = produce(s, (d) => {
      const mara = d.npcs.npc_mara;
      if (mara) mara.opinionOfPlayer = KEEPER_SAFE_OPINION;
      const tobin = d.npcs.npc_tobin;
      if (tobin) tobin.alive = false;
    });
    expect(looseKeepers(safe)).toEqual([]);
  });

  it('adds EXPOSURE_PER_LOOSE_KEEPER per loose keeper, not for keepers who like the player or know nothing', () => {
    expect(exposureOf(drift(passing(10, bothKnow)))).toBe(10 + EXPOSURE_PER_LOOSE_KEEPER + PASSING_STRAIN_PER_SEASON);
    expect(exposureOf(drift(passing(10)))).toBe(10 + PASSING_STRAIN_PER_SEASON);
  });

  it('once suspicion has started, the whispers spread: WHISPERS_PER_SEASON more each season at or above the line', () => {
    expect(exposureOf(drift(passing(SUSPICION_EXPOSURE)))).toBe(
      SUSPICION_EXPOSURE + WHISPERS_PER_SEASON + PASSING_STRAIN_PER_SEASON,
    );
    expect(exposureOf(drift(passing(SUSPICION_EXPOSURE, bothKnow)))).toBe(
      SUSPICION_EXPOSURE + EXPOSURE_PER_LOOSE_KEEPER + WHISPERS_PER_SEASON + PASSING_STRAIN_PER_SEASON,
    );
  });

  it('the whispers belong to the Institute: in Act 3, above the line, only the strain and loose keepers count (6.6)', () => {
    const court = passing(SUSPICION_EXPOSURE, (d) => {
      d.act = 3;
    });
    expect(exposureOf(drift(court))).toBe(SUSPICION_EXPOSURE + PASSING_STRAIN_ACT3);
  });

  it('below the suspicion line there are no whispers to spread, only the strain of passing', () => {
    expect(exposureOf(drift(passing(SUSPICION_EXPOSURE - 1)))).toBe(SUSPICION_EXPOSURE - 1 + PASSING_STRAIN_PER_SEASON);
  });

  it('every season passing as a Gold costs PASSING_STRAIN_PER_SEASON, with nobody talking', () => {
    expect(exposureOf(drift(passing(10)))).toBe(10 + PASSING_STRAIN_PER_SEASON);
  });

  it('in Act 3 the strain drops to PASSING_STRAIN_ACT3: a Gold of rank is questioned less (ticket 6.1)', () => {
    const act3 = (mutate?: (d: GameState) => void) =>
      passing(10, (d) => {
        d.act = 3;
        mutate?.(d);
      });
    expect(exposureOf(drift(act3()))).toBe(10 + PASSING_STRAIN_ACT3);
    expect(exposureOf(drift(act3(bothKnow)))).toBe(10 + EXPOSURE_PER_LOOSE_KEEPER_ACT3 + PASSING_STRAIN_ACT3);
    expect(EXPOSURE_PER_LOOSE_KEEPER_ACT3).toBeLessThan(EXPOSURE_PER_LOOSE_KEEPER);
  });

  it('is capped at PLAYER_METER_MAX', () => {
    expect(exposureOf(drift(passing(PLAYER_METER_MAX, bothKnow)))).toBe(PLAYER_METER_MAX);
  });

  it('does nothing in Act 1, before the Carving, or with no player', () => {
    const act1 = passing(10, (d) => {
      bothKnow(d);
      d.act = 1;
    });
    expect(drift(act1)).toBe(act1);
    const unCarved = passing(10, (d) => {
      bothKnow(d);
      const p = d.player;
      if (p) p.presentedColor = 'red';
    });
    expect(drift(unCarved)).toBe(unCarved);
    const worldOnly = passing(10, (d) => {
      bothKnow(d);
      d.player = null;
    });
    expect(drift(worldOnly)).toBe(worldOnly);
  });

  it('gameTick is the world tick plus the drift; the world-only tick never drifts', () => {
    const s = passing(10, bothKnow);
    const ticked = gameTick(s);
    expect(ticked.turn).toBe(s.turn + 1);
    expect(exposureOf(ticked)).toBe(10 + EXPOSURE_PER_LOOSE_KEEPER + PASSING_STRAIN_PER_SEASON);
    expect(exposureOf(worldTick(s))).toBe(10);
  });

  it('a season ticked by advance drifts exposure', () => {
    const s = showing(passing(10, bothKnow), filler);
    const next = advance(s, { choice: 0 }, reg(filler));
    expect(next.turn).toBe(s.turn + 1);
    expect(exposureOf(next)).toBe(10 + EXPOSURE_PER_LOOSE_KEEPER + PASSING_STRAIN_PER_SEASON);
  });
});

describe('suspicion events', () => {
  const suspicions = (s: GameState) => s.chronicle.filter((e) => e.type === 'suspicion');

  it('drift crossing SUSPICION_EXPOSURE writes one suspicion event naming the place and the loose keepers', () => {
    const s = drift(passing(SUSPICION_EXPOSURE - 1, bothKnow));
    const found = suspicions(s);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({
      scope: 'player',
      text: 'Whispers follow Ash of Lykos through Lykos.',
      turn: s.turn,
    });
    expect(found[0]?.refs).toEqual(['loc_lykos', 'npc_tobin']);
  });

  it('cites the latest story event of a loose keeper as its cause', () => {
    const s = passing(SUSPICION_EXPOSURE - 1, (d) => {
      bothKnow(d);
      d.chronicle.push({
        id: 'we_00007',
        turn: d.turn,
        type: 'story',
        scope: 'player',
        text: 'Tobin saw you flinch.',
        refs: ['npc_tobin'],
        causes: [],
        deltas: [],
        tags: [],
      });
      d.causeIndex.npc_tobin = { story: { id: 'we_00007', turn: d.turn } };
    });
    expect(suspicions(drift(s))[0]?.causes).toEqual(['we_00007']);
  });

  it('fires only on the crossing, not while exposure stays above', () => {
    expect(suspicions(drift(passing(SUSPICION_EXPOSURE, bothKnow)))).toHaveLength(0);
    expect(suspicions(drift(passing(SUSPICION_EXPOSURE - PASSING_STRAIN_PER_SEASON - 1)))).toHaveLength(0);
    const twice = drift(drift(passing(SUSPICION_EXPOSURE - 1, bothKnow)));
    expect(suspicions(twice)).toHaveLength(1);
  });

  it('a card choice crossing it writes one, citing the card', () => {
    const def = exposing(5);
    const s = advance(showing(passing(SUSPICION_EXPOSURE - 2), def), { choice: 0 }, reg(def, filler));
    const found = suspicions(s);
    expect(found).toHaveLength(1);
    expect(found[0]?.tags).toEqual([`event:${def.id}`]);
    expect(found[0]?.refs).toContain('loc_lykos');
  });

  it('is not written in Act 1', () => {
    const def = card('t.amb.act1exposing', {
      choices: [
        { label: 'Flinch', effects: [bump(60)] },
        { label: 'No', effects: [] },
      ],
    });
    const s = advance(showing(gameState(), def), { choice: 0 }, reg(def));
    expect(suspicions(s)).toHaveLength(0);
  });
});

describe('the confrontation at CONFRONT_EXPOSURE', () => {
  const nearlyExposed = showing(passing(CONFRONT_EXPOSURE - 5), exposing(5));

  it('shows the confrontation card instead of ending the game', () => {
    const s = advance(nearlyExposed, { choice: 0 }, reg(exposing(5), confrontation, filler));
    expect(s.status).toBe('playing');
    expect(s.pending?.event).toBe(confrontation.id);
    expect(s.flags[CONFRONTED_FLAG]).toBe(true);
    expect(s.turn).toBe(nearlyExposed.turn);
  });

  it('passing it lets the game go on, and a later 100 brings it again', () => {
    const r = reg(exposing(5), confrontation, filler);
    const shown = advance(nearlyExposed, { choice: 0 }, r);
    const passed = advance(shown, { choice: 0 }, r);
    expect(passed.status).toBe('playing');
    // Back down to CONFRONT_RESET, then the season turned: that is still above the suspicion line, so the whispers spread.
    expect(passed.turn).toBe(shown.turn + 1);
    expect(exposureOf(passed)).toBe(CONFRONT_RESET + WHISPERS_PER_SEASON + PASSING_STRAIN_PER_SEASON);
    expect(passed.flags[CONFRONTED_FLAG]).toBeUndefined();
    const again = advance(
      showing(
        produce(passed, (d) => {
          const p = d.player;
          if (p) p.exposure = CONFRONT_EXPOSURE - 5;
        }),
        exposing(5),
      ),
      { choice: 0 },
      r,
    );
    expect(again.pending?.event).toBe(confrontation.id);
  });

  it('fires once: still at 100 after it, the game ends as exposed', () => {
    const r = reg(exposing(5), confrontation, filler);
    const shown = advance(nearlyExposed, { choice: 0 }, r);
    expect(advance(shown, { choice: 2 }, r).status).toBe('exposed');
  });

  it('its own end effect ends the game', () => {
    const r = reg(exposing(5), confrontation, filler);
    const shown = advance(nearlyExposed, { choice: 0 }, r);
    expect(advance(shown, { choice: 1 }, r).status).toBe('exposed');
  });

  it('with no confrontation card, or none eligible, 100 ends the game as exposed', () => {
    expect(advance(nearlyExposed, { choice: 0 }, reg(exposing(5), filler)).status).toBe('exposed');
    const closed = { ...confrontation, conditions: [{ k: 'turn' as const, op: '>=' as const, v: 99 }] };
    expect(advance(nearlyExposed, { choice: 0 }, reg(exposing(5), closed, filler)).status).toBe('exposed');
  });

  it('dead beats exposed', () => {
    const s = produce(nearlyExposed, (d) => {
      const p = d.player;
      if (p) p.health = 0;
    });
    expect(advance(s, { choice: 0 }, reg(exposing(5), confrontation, filler)).status).toBe('dead');
  });

  it('a confrontation card is never drawn as an ordinary card', () => {
    const s = showing(passing(10), filler);
    const next = advance(s, { choice: 0 }, reg(filler, confrontation));
    expect(next.pending?.event).toBe(filler.id);
  });
});

describe('content lint: Red instinct and confrontation cards', () => {
  const tagged = (effects: Effect[]): EventDef =>
    act2('a2.test.instinct', {
      choices: [
        { label: 'Help the servant', tags: [RED_INSTINCT_TAG], effects },
        { label: 'Walk on', effects: [] },
      ],
    });
  const errorsOf = (def: EventDef) => lintEvents([def]).errors;

  it('a redInstinct choice must raise exposure, directly or in a roll branch', () => {
    expect(errorsOf(tagged([bump(10)]))).toEqual([]);
    const inRoll: Effect = { k: 'roll', stat: 'bearing', dc: 8, pass: [], fail: [bump(5)] };
    expect(errorsOf(tagged([inRoll]))).toEqual([]);
    expect(errorsOf(tagged([]))).toEqual([
      expect.stringMatching(/a2\.test\.instinct: choice 1: .*redInstinct.*exposure/),
    ]);
    expect(errorsOf(tagged([bump(-5)]))).toHaveLength(1);
  });

  it('a confrontation card needs a choice that can lower exposure or end the game', () => {
    const lowering = { ...confrontation, id: 'a2.test.confront' };
    expect(errorsOf(lowering)).toEqual([]);
    const ending = {
      ...lowering,
      choices: [
        { label: 'Run', effects: [{ k: 'end' as const, status: 'dead' as const, text: 'You run.' }] },
        { label: 'Stare', effects: [] },
      ],
    };
    expect(errorsOf(ending)).toEqual([]);
    const toothless = {
      ...lowering,
      choices: [
        { label: 'Stare', effects: [] },
        { label: 'Wait', effects: [bump(5)] },
      ],
    };
    expect(errorsOf(toothless)).toEqual([
      expect.stringMatching(/a2\.test\.confront: trigger: .*lower exposure or end/),
    ]);
  });
});

describe('healing at the Institute (ticket 5.6)', () => {
  const hurt = (health: number, act: 1 | 2 | 3 = 2) =>
    produce(passing(0), (d) => {
      d.act = act;
      if (d.player) d.player.health = health;
    });
  const heal = (s: GameState) => produce(s, healAtInstitute);

  it('Gold medicine gives back INSTITUTE_HEAL_PER_SEASON health each season in Act 2', () => {
    expect(heal(hurt(40)).player?.health).toBe(40 + INSTITUTE_HEAL_PER_SEASON);
  });

  it('never above PLAYER_METER_MAX', () => {
    expect(heal(hurt(PLAYER_METER_MAX - 1)).player?.health).toBe(PLAYER_METER_MAX);
  });

  it('in Act 3 too: rank brings its own doctors', () => {
    expect(heal(hurt(40, 3)).player?.health).toBe(40 + INSTITUTE_HEAL_PER_SEASON);
  });

  it('nothing in Act 1: the mines have no Gold medicine', () => {
    expect(heal(hurt(40, 1)).player?.health).toBe(40);
  });

  it('gameTick heals as well as drifting', () => {
    expect(gameTick(hurt(40)).player?.health).toBe(40 + INSTITUTE_HEAL_PER_SEASON);
  });
});
