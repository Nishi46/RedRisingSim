// The engine of the years after the war (ticket E.1, docs/EPILOGUE_STORY.md): the war's end is recorded and settled, the
// rising stands down, each card of Act 5 lets EPILOGUE_STEP seasons pass, and nothing there ends the game early.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import {
  ACT_STARTED_FLAG,
  actStartedFlag,
  EPILOGUE_ACT,
  EPILOGUE_STEP,
  RISING_GARRISON,
} from '../../../src/sim/constants';
import { advanceWorld } from '../../../src/sim/advance';
import { advance, startGame } from '../../../src/sim/events/advance';
import { castCandidates } from '../../../src/sim/events/cast';
import type { EventContext, EventDef } from '../../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../../src/sim/events/effects';
import { driftExposure, isPassing } from '../../../src/sim/events/exposure';
import { lintEvents } from '../../../src/sim/events/lint';
import { buildRegistry } from '../../../src/sim/events/registry';
import { eligible } from '../../../src/sim/events/select';
import type { GameState, Memory, NpcId } from '../../../src/sim/types';
import { makePeace, startRising } from '../../../src/sim/world/rising';

import { card } from '../../fixtures/events';
import { gameState } from '../../fixtures/game';

const TEXT = 'They found {player.name} a chair.';
const ctx: EventContext = { event: 't.read', cast: {} };
const warTime = (edit?: (d: GameState) => void): GameState =>
  gameState((d) => {
    d.act = 4;
    startRising(d, []);
    edit?.(d);
  });
const settled = (edit?: (d: GameState) => void): GameState =>
  produce(warTime(edit), (d) => {
    applyEffects(d, [{ k: 'settle', status: 'won', text: TEXT }], ctx, newResolution());
  });

const read = card('t.read', {
  act: 4,
  kind: 'spine',
  unique: true,
  choices: [
    { label: 'Sit', effects: [{ k: 'settle', status: 'won', text: TEXT }], resultText: 'You sit.' },
    { label: 'Stand', effects: [{ k: 'settle', status: 'dead', text: 'You fall.' }] },
  ],
});
const page = (n: number, more: Partial<EventDef> = {}): EventDef =>
  card(`t.years.${String(n)}`, {
    act: 5,
    kind: 'spine',
    unique: true,
    conditions: [{ k: 'actTurn', op: '>=', v: (n - 1) * EPILOGUE_STEP }],
    choices: [
      { label: 'Go on', effects: [{ k: 'player', field: 'morale', d: -100 }] },
      { label: 'Let the story end here', effects: [{ k: 'close' }] },
    ],
    ...more,
  });
const last = page(3, {
  choices: [
    { label: 'Look back', effects: [{ k: 'close', text: 'The lamp is out.' }] },
    { label: 'Look on', effects: [{ k: 'close' }] },
  ],
});
const reg = buildRegistry([read, page(1), page(2), last, card('t.any', { act: 'any', kind: 'world' })]);

describe('settling the war', () => {
  it('keeps the ending, begins Act 5 in the same season, and makes the peace', () => {
    const s = settled();
    expect(s.status).toBe('playing');
    expect(s.ending).toEqual({ status: 'won', text: `They found ${s.player?.name ?? ''} a chair.` });
    expect(s.act).toBe(EPILOGUE_ACT);
    expect(s.flags[ACT_STARTED_FLAG]).toBe(s.turn);
    expect(s.flags[actStartedFlag(EPILOGUE_ACT)]).toBe(s.turn);
    expect(s.world.rising).toBeUndefined();
    expect(s.world.peace).toBe(s.chronicle.at(-1)?.id);
  });

  it('shows the ending as the result, and the next card with no time gone', () => {
    const start = startGame(warTime(), reg);
    expect(start.pending?.event).toBe('t.read');
    const s = advance(start, { choice: 0 }, reg);
    expect(s.lastResult?.texts).toEqual(['You sit.', `They found ${s.player?.name ?? ''} a chair.`]);
    expect(s.lastResult?.endText).toBeNull();
    expect(s.pending?.event).toBe('t.years.1');
    expect(s.turn).toBe(start.turn);
  });
});

describe('the peace', () => {
  it('ends every war on Mars, leaves the map alone, and says so once, with a cause', () => {
    const war = warTime();
    const origin = war.world.rising?.origin ?? 'we_00000';
    const s = produce(war, (d) => {
      for (const target of ['loc_lykos', 'loc_luna'] as const)
        d.world.conflicts.push({
          id: `cfl_${target}`,
          kind: 'war',
          attacker: 'fac_sovereign',
          defender: 'fac_sons',
          target,
          startedTurn: d.turn,
          defenderLossStreak: 0,
          origin,
        });
      makePeace(d, []);
      makePeace(d, []);
    });
    expect(s.world.conflicts.map((c) => c.target)).toEqual(['loc_luna']);
    expect(s.world.locations.loc_lykos).toMatchObject({ controller: 'fac_sons', garrison: RISING_GARRISON });
    const news = s.chronicle.filter((e) => e.type === 'peace' && e.tags.includes('rising'));
    expect(news).toHaveLength(1);
    expect(news[0]?.causes.length).toBeGreaterThan(0);
  });

  it('holds: no house marches on the Sons again, however weak they are', () => {
    const wars = (peace: boolean): number => {
      let s = produce(warTime(), (d) => {
        const lykos = d.world.locations.loc_lykos;
        if (lykos) lykos.garrison = 1;
        for (const f of Object.values(d.world.factions)) if (f.kind !== 'rebellion') f.reserve = 200;
        if (peace) makePeace(d, []);
        else delete d.world.rising;
      });
      const from = s.chronicle.length;
      for (let i = 0; i < 24; i++) s = advanceWorld(s);
      return s.chronicle.slice(from).filter((e) => e.type === 'war_declared' && e.refs.includes('fac_sons')).length;
    };
    expect(wars(false)).toBeGreaterThan(0);
    expect(wars(true)).toBe(0);
  });

  it('the Sons’ army cannot be raised again', () => {
    const s = produce(settled(), (d) => void startRising(d, []));
    expect(s.world.rising).toBeUndefined();
  });
});

describe('the years', () => {
  const first = (): GameState => advance(startGame(warTime(), reg), { choice: 0 }, reg);

  it('each card lets EPILOGUE_STEP seasons pass, all of them real, and no meter ends the game', () => {
    const a = first();
    const seasons: number[] = [];
    const b = advance(a, { choice: 0 }, reg, (s) => seasons.push(s.turn));
    expect(b.player?.morale).toBe(0);
    expect(b.status).toBe('playing');
    expect(b.turn).toBe(a.turn + EPILOGUE_STEP);
    expect(seasons).toEqual(Array.from({ length: EPILOGUE_STEP }, (_, i) => a.turn + i + 1));
    expect(b.pending?.event).toBe('t.years.2');
  });

  it('“Let the story end here” gives the ending word for word', () => {
    const s = advance(first(), { choice: 1 }, reg);
    expect(s.status).toBe('won');
    expect(s.lastResult?.endText).toBe(`They found ${s.player?.name ?? ''} a chair.`);
  });

  it('the last page has words of its own, and the ending’s status', () => {
    let s = advance(startGame(warTime(), reg), { choice: 1 }, reg);
    s = advance(advance(s, { choice: 0 }, reg), { choice: 0 }, reg);
    s = advance(s, { choice: 0 }, reg);
    expect(s.status).toBe('dead');
    expect(s.lastResult?.endText).toBe('The lamp is out.');
  });

  it('a card for any act stays out of it', () => {
    const any = card('t.any', { act: 'any', kind: 'world' });
    expect(eligible(warTime(), any)).toBe(true);
    expect(eligible(settled(), any)).toBe(false);
  });

  it('nobody hunts for a secret any more', () => {
    const s = settled((d) => {
      if (d.player) d.player.presentedColor = 'gold';
    });
    expect(isPassing(s)).toBe(false);
    const p = produce(s, driftExposure);
    expect(p.player?.exposure).toBe(s.player?.exposure);
  });
});

describe('whoever remembers the player most', () => {
  const mem = (kind: Memory['kind'], turn: number): Memory => ({ kind, turn, event: `t.${String(turn)}`, note: 'x' });
  const ids = Object.keys(gameState().npcs).sort().slice(0, 4) as NpcId[];
  const state = (...memories: Memory[][]): GameState =>
    gameState((d) => {
      memories.forEach((m, i) => {
        const npc = d.npcs[ids[i] ?? 'npc_none'];
        if (npc) Object.assign(npc, { alive: true, memories: m });
      });
    });

  it('is the one with the most memories, then the latest, and nobody without any', () => {
    expect(castCandidates(state([mem('saved', 1)], [mem('saved', 1), mem('owed', 2)]), { closest: true })).toEqual([
      ids[1],
    ]);
    expect(castCandidates(state([mem('saved', 1)], [mem('saved', 5)]), { closest: true })).toEqual([ids[1]]);
    expect(castCandidates(state([mem('saved', 1)], [mem('owed', 1)]), { closest: true })).toEqual([ids[0]]);
    expect(castCandidates(state([]), { closest: true })).toEqual([]);
  });

  it('counts only the kinds the role asks for', () => {
    const s = state([mem('saved', 1)], [mem('betrayed', 1), mem('betrayed', 2)]);
    expect(castCandidates(s, { closest: true, remembers: ['saved'] })).toEqual([ids[0]]);
  });
});

it('the lint keeps Act 5’s effects to where they work', () => {
  const problems = (d: EventDef) => lintEvents([d]).errors.filter((p) => /'settle'|'close'/.test(p));
  expect(problems(read)).toEqual([]);
  expect(problems(page(1))).toEqual([]);
  expect(problems({ ...read, act: 5 })).not.toEqual([]);
  expect(problems({ ...page(1), act: 4 })).not.toEqual([]);
});
