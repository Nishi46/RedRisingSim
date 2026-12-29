// Darrow's lines in Act 4 (ticket A4.3): who comes to ask him over, Cassius across the field, Eo on the barricade or in
// the song, Narol and Dancer in the cells, and the shared card taking over from each when its person is gone. States are
// built directly, as in darrowLater.test.ts. The original Red's game must never see any of it.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, darrow, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { BEAT_FROM, SIDE_FLAG, TURNED_FLAG, type Side } from '../../src/content/events/act4/shared';
import { darrowAct4 } from '../../src/content/events/darrow/act4';
import { BLOOD_GRUDGE_TAG } from '../../src/content/events/darrow/tags';
import { advance, buildRegistry, getPending, newGame, startGame } from '../../src/sim';
import { ACT_STARTED_FLAG, PATRON_FLAG, ROLL_DIE_SIDES, TRUST_FLAG, UNMASKED_FLAG } from '../../src/sim/constants';
import { applyEffects, newResolution } from '../../src/sim/events/effects';
import { eligible } from '../../src/sim/events/select';
import type { GameState, MemoryKind, NpcId, PlayerDef, StatKey } from '../../src/sim/types';

const reg = buildRegistry(events);
type Edit = (d: GameState) => void;

function atBeat(beat: 5 | 6, side: Side, edit?: Edit, player: PlayerDef = darrow): GameState {
  return produce(newGame({ seed: 42, content: canonContent, player }), (d) => {
    applyEffects(
      d,
      [{ k: 'carve', presentAs: 'gold' }, { k: 'setAct', act: 4 }, { k: 'rising' }],
      { event: 'test.setup', cast: {} },
      newResolution(),
    );
    d.turn = 40;
    d.flags[ACT_STARTED_FLAG] = d.turn - (beat === 5 ? BEAT_FROM.offer : BEAT_FROM.known);
    d.flags[SIDE_FLAG] = side;
    d.flags[PATRON_FLAG] = 'fac_augustus';
    d.flags[TRUST_FLAG] = 2;
    if (side === 'rising') d.flags[UNMASKED_FLAG] = true;
    for (let i = 1; i < beat; i++) d.flags[`a4.beat${String(i)}`] = true;
    if (d.player) d.player.command = 50;
    edit?.(d);
  });
}

const both =
  (...edits: Edit[]): Edit =>
  (d) => {
    for (const e of edits) e(d);
  };
const kill =
  (...ids: NpcId[]): Edit =>
  (d) => {
    for (const id of ids) {
      const n = d.npcs[id];
      if (n) n.alive = false;
    }
  };
const flags =
  (...names: string[]): Edit =>
  (d) => {
    for (const f of names) d.flags[f] = true;
  };
const recalls =
  (id: NpcId, kind: MemoryKind): Edit =>
  (d) => {
    const n = d.npcs[id];
    if (n) n.memories = [{ kind, turn: 3, event: 'a1.test', note: 'you did something once' }];
  };
const stat =
  (key: StatKey, passes: boolean): Edit =>
  (d) => {
    if (d.player) d.player.stats[key] = passes ? 10 + ROLL_DIE_SIDES * 2 : -ROLL_DIE_SIDES;
  };
const grudge: Edit = (d) => {
  d.npcs.npc_cassius?.tags.push(BLOOD_GRUDGE_TAG);
};

const open = (s: GameState): GameState => startGame(s, reg);
const cardOf = (s: GameState): string | undefined => open(s).pending?.event;
const textOf = (s: GameState): string => getPending(open(s), reg)?.text ?? '';
function choose(s: GameState, label: RegExp): GameState {
  const i = getPending(s, reg)?.choices.findIndex((c) => c.enabled && label.test(c.label)) ?? -1;
  expect(i, String(label)).toBeGreaterThanOrEqual(0);
  return advance(s, { choice: i }, reg);
}
const canCome = (s: GameState, id: string): boolean => {
  const def = reg[id];
  if (!def) throw new Error(`no card ${id}`);
  return eligible(s, def);
};

describe('every Darrow card of Act 4', () => {
  it('is gated to him, and a spine one sorts before the shared spine', () => {
    for (const d of darrowAct4) {
      expect(reg[d.id]?.conditions?.[0]).toEqual({ k: 'playing', npc: 'npc_darrow' });
      if (d.kind === 'spine') expect(d.id < 'a4.spine', d.id).toBe(true);
    }
  });

  it('never comes to an original Red', () => {
    for (const side of ['rising', 'gold'] as const) {
      for (const beat of [5, 6] as const) {
        expect(cardOf(atBeat(beat, side, flags('d1.eo_dead'), lykosRed))).toMatch(/^a4\.spine\./);
      }
    }
  });
});

describe('beat 5: who comes to ask him', () => {
  it('Eo, then Narol, then the shared Dancer, then the note', () => {
    expect(cardOf(atBeat(5, 'gold'))).toBe('a4.darrow.05_offer_a_eo');
    expect(cardOf(atBeat(5, 'gold', kill('npc_eo')))).toBe('a4.darrow.05_offer_b_narol');
    expect(cardOf(atBeat(5, 'gold', kill('npc_eo', 'npc_narol')))).toBe('a4.spine.05_offer_g1_dancer');
    expect(cardOf(atBeat(5, 'gold', kill('npc_eo', 'npc_narol', 'npc_dancer')))).toBe('a4.spine.05_offer_gz_note');
  });

  it('an Eo he left in the cells comes as an errand', () => {
    expect(textOf(atBeat(5, 'gold', recalls('npc_eo', 'betrayed')))).toContain('I didn’t want to come');
  });

  it('going over with her changes sides', () => {
    const s = choose(open(atBeat(5, 'gold')), /^Go over alone/);
    expect(s.flags[SIDE_FLAG]).toBe('rising');
    expect(s.flags[TURNED_FLAG]).toBe(true);
    expect(s.player?.exposure).toBe(0);
  });

  it('a refused Eo goes back, remembers it, and is behind the barricade', () => {
    const refused = choose(open(atBeat(5, 'gold')), /^Tell her you can/);
    expect(refused.npcs.npc_eo?.memories?.map((m) => m.kind)).toContain('wronged');
    const later = atBeat(6, 'gold', recalls('npc_eo', 'wronged'));
    expect(cardOf(later)).toBe('a4.darrow.06_known_g_eo');
    expect(textOf(later)).toContain('every chance she had');
  });
});

describe('beat 6: Cassius', () => {
  it('comes with the grudge, or still believing the lie; any other Cassius is the shared card’s', () => {
    expect(cardOf(atBeat(6, 'rising', grudge))).toBe('a4.darrow.06_known_a_cassius_grudge');
    expect(cardOf(atBeat(6, 'rising', flags('d2.julian', 'd2.cassius_lied')))).toBe(
      'a4.darrow.06_known_b_cassius_friend',
    );
    expect(cardOf(atBeat(6, 'rising'))).toMatch(/^a4\.spine\.06_known/);
    expect(cardOf(atBeat(6, 'rising', both(grudge, kill('npc_cassius'))))).toMatch(/^a4\.spine\.06_known/);
  });

  it('opens by what Act 3 left between them', () => {
    expect(textOf(atBeat(6, 'rising', both(grudge, recalls('npc_cassius', 'spared'))))).toContain('let me live once');
    const peace: Edit = (d) => {
      const n = d.npcs.npc_cassius;
      if (n) {
        n.knowsSecret = true;
        n.opinionOfPlayer = 100;
      }
    };
    expect(textOf(atBeat(6, 'rising', both(grudge, peace)))).toContain('kept my word');
  });

  it('a duel won spares him, and the truth about the ford gives him the grudge', () => {
    const won = choose(open(atBeat(6, 'rising', both(grudge, stat('might', true)))), /^Walk out to his line/);
    expect(won.npcs.npc_cassius?.memories?.map((m) => m.kind)).toContain('spared');
    const told = choose(open(atBeat(6, 'rising', flags('d2.julian', 'd2.cassius_lied'))), /^Tell him it is true/);
    expect(told.npcs.npc_cassius?.tags).toContain(BLOOD_GRUDGE_TAG);
  });
});

describe('beat 6: Eo on the barricade', () => {
  it('takes the shared barricade over while she lives, and the order kills her', () => {
    const s = open(atBeat(6, 'gold'));
    expect(s.pending?.event).toBe('a4.darrow.06_known_g_eo');
    expect(choose(s, /^Give the order/).npcs.npc_eo?.alive).toBe(false);
    expect(cardOf(atBeat(6, 'gold', kill('npc_eo')))).toBe('a4.spine.06_known_g2_brother');
  });
});

describe('between the beats', () => {
  it('Eo is beside him on the rising side, unless he betrayed her', () => {
    expect(canCome(atBeat(5, 'rising'), 'a4.darrow.eo_beside')).toBe(true);
    expect(canCome(atBeat(5, 'gold'), 'a4.darrow.eo_beside')).toBe(false);
    expect(canCome(atBeat(5, 'rising', recalls('npc_eo', 'betrayed')), 'a4.darrow.eo_beside')).toBe(false);
  });

  it.each(['rising', 'gold'] as const)('%s: her song comes only if she hanged for it', (side) => {
    const id = `a4.darrow.song_${side}`;
    const dead = both(kill('npc_eo'), flags('d1.eo_dead'));
    expect(canCome(atBeat(5, side, dead), id)).toBe(true);
    expect(canCome(atBeat(5, side, both(dead, flags('d1.eo_lost'))), id)).toBe(false);
    expect(canCome(atBeat(5, side), id)).toBe(false);
  });

  it('Narol comes with Dancer, or alone', () => {
    const a = 'a4.darrow.cells_a';
    const b = 'a4.darrow.cells_b';
    const together = atBeat(5, 'rising');
    expect([canCome(together, a), canCome(together, b)]).toEqual([true, false]);
    const alone = atBeat(5, 'rising', kill('npc_dancer'));
    expect([canCome(alone, a), canCome(alone, b)]).toEqual([false, true]);
  });
});
