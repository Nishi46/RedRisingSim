// Darrow's lines in Acts 2 and 3 (ticket D.3, docs/DARROW_STORY.md): the Passage with Julian, the lean to Mars, Cassius
// learning of it, Eo alive and Eo dead. States are built directly (a new game as Darrow, then flags, act and place), so
// these tests don't depend on his Act 1. The original Red's game must never see any of it.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, darrow, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { BEAT_FROM as ACT2_FROM } from '../../src/content/events/act2/spine';
import { BEAT_FROM as ACT3_FROM } from '../../src/content/events/act3/spine';
import { ABANDON_EXPOSURE, darrowLater, EVE_FROM } from '../../src/content/events/darrow/later';
import { BLOOD_GRUDGE_TAG } from '../../src/content/events/darrow/tags';
import { advance, buildRegistry, getPending, newGame, startGame } from '../../src/sim';
import {
  KEEPER_SAFE_OPINION,
  ACT_STARTED_FLAG,
  PATRON_FLAG,
  ROLL_DIE_SIDES,
  TRUST_FLAG,
} from '../../src/sim/constants';
import type { Effect, EventDef } from '../../src/sim/events/dsl';
import { looseKeepers } from '../../src/sim/events/exposure';
import { applyEffects, newResolution } from '../../src/sim/events/effects';
import { drawCard, eligibleCast } from '../../src/sim/events/select';
import type { GameState, NpcId, PlayerDef, StatKey } from '../../src/sim/types';

const reg = buildRegistry(events);
type Edit = (d: GameState) => void;

/** A game already in this act, `season` seasons in, with these flags set. */
function inAct(act: 2 | 3, season: number, flags: readonly string[], player: PlayerDef = darrow, edit?: Edit) {
  return produce(newGame({ seed: 42, content: canonContent, player }), (d) => {
    const effects: Effect[] = [
      { k: 'carve', presentAs: 'gold' },
      { k: 'setAct', act },
      ...flags.map((f): Effect => ({ k: 'flag', flag: f, v: true })),
    ];
    applyEffects(d, effects, { event: 'test.setup', cast: {} }, newResolution());
    d.flags[ACT_STARTED_FLAG] = d.turn - season;
    if (act === 3) {
      d.flags[PATRON_FLAG] = 'fac_augustus';
      d.flags[TRUST_FLAG] = 1;
      if (d.player) d.player.location = 'loc_agea';
    }
    edit?.(d);
  });
}

/** The class gathered at the Institute, as after the Arrival. */
const enrolled = (season: number, flags: readonly string[], player = darrow, edit?: Edit): GameState =>
  inAct(2, season, flags, player, (d) => {
    applyEffects(d, [{ k: 'enrol' }], { event: 'test.setup', cast: {} }, newResolution());
    edit?.(d);
  });

const kill =
  (...ids: NpcId[]): Edit =>
  (d) => {
    for (const id of ids) {
      const n = d.npcs[id];
      if (n) n.alive = false;
    }
  };
/** A stat that always passes, or never does. */
const stat =
  (key: StatKey, passes: boolean): Edit =>
  (d) => {
    if (d.player) d.player.stats[key] = passes ? 10 + ROLL_DIE_SIDES : -ROLL_DIE_SIDES;
  };
const both =
  (...edits: Edit[]): Edit =>
  (d) => {
    for (const e of edits) e(d);
  };

const card = (id: string): EventDef => {
  const def = reg[id];
  if (!def) throw new Error(`no card ${id}`);
  return def;
};
const drawn = (s: GameState): string | undefined => drawCard(s, reg, 1)?.event;
const castOf = (s: GameState, id: string) => eligibleCast(s, card(id));

/** Plays one card's choice, by its label, without drawing the next season's card. */
function play(s: GameState, id: string, label: RegExp): GameState {
  const def = card(id);
  const cast = castOf(s, id);
  if (!cast) throw new Error(`${id} is not eligible`);
  const choice = def.choices.find((c) => label.test(c.label));
  if (!choice) throw new Error(`${id} has no choice ${String(label)}`);
  return produce(s, (d) => {
    applyEffects(d, choice.effects, { event: id, cast }, newResolution());
  });
}

const memories = (s: GameState, id: NpcId): string[] => (s.npcs[id]?.memories ?? []).map((m) => m.kind);
const trustOf = (s: GameState) => s.flags[TRUST_FLAG];

describe('every Darrow card', () => {
  it('is in the game, and never open to an original Red', () => {
    for (const { id } of darrowLater) expect(card(id).conditions?.[0]).toEqual({ k: 'playing', npc: 'npc_darrow' });
  });

  it('sorts before the shared spine, so his version of a beat comes first', () => {
    for (const d of darrowLater.filter((e) => e.kind === 'spine')) {
      expect(d.id < `a${String(d.act)}.spine`, d.id).toBe(true);
    }
  });
});

describe('the Passage with Julian', () => {
  const landing = (player = darrow, edit?: Edit) => inAct(2, ACT2_FROM.arrival, [], player, edit);
  /** The card after the farewell, played through the engine. */
  const afterFarewell = (s: GameState): GameState => advance(startGame(s, reg), { choice: 0 }, reg);

  it.each([
    ['Matteo alive', undefined],
    [
      'Matteo dead',
      (d: GameState) => {
        for (const n of Object.values(d.npcs)) if (n.tags.includes('etiquette-tutor')) n.alive = false;
      },
    ],
  ] as const)('%s: the farewell leads to Julian', (_, edit) => {
    const s = afterFarewell(landing(darrow, edit));
    expect(s.pending?.event).toBe('a2.darrow.01_passage');
    expect(s.pending?.cast.julian).toBe('npc_julian');
    expect(getPending(s, reg)?.text).toContain('Julian au Bellona');
    expect(s.player?.location).toBe('loc_institute');
  });

  it('is the shared Passage when Julian is dead, and always for an original Red', () => {
    expect(afterFarewell(landing(darrow, kill('npc_julian'))).pending?.event).toBe('a2.spine.01_passage');
    const red = startGame(landing(lykosRed), reg);
    expect(red.pending?.event).toBe('a2.spine.01_arrival_a_handler');
    expect(advance(red, { choice: 0 }, reg).pending?.event).toBe('a2.spine.01_passage');
  });

  it.each([/^End it/, /^Sit with/, /^Refuse/])('%s: Julian dies, and only a flag knows who did it', (label) => {
    const s = play(enrolled(1, ['a2.arrived']), 'a2.darrow.01_passage', label);
    expect(s.npcs.npc_julian?.alive).toBe(false);
    expect(s.chronicle.some((e) => e.type === 'npc_death' && e.refs.includes('npc_julian'))).toBe(true);
    expect(s.flags['d2.julian']).toBe(true);
    expect(s.flags['a2.beat1']).toBe(true);
    expect(memories(s, 'npc_cassius')).toEqual([]);
  });
});

describe('the first trial', () => {
  const trial = (edit?: Edit) => enrolled(ACT2_FROM.sorting, ['a2.arrived', 'a2.beat1'], darrow, edit);
  const house = (label: RegExp, edit?: Edit) => play(trial(edit), 'a2.darrow.02_sorting', label).flags['a2.house'];

  it('is his own card; an original Red gets the shared one', () => {
    expect(drawn(trial())).toBe('a2.darrow.02_sorting');
    expect(drawn(enrolled(ACT2_FROM.sorting, ['a2.arrived', 'a2.beat1'], lykosRed))).toBe('a2.spine.02_sorting');
  });

  it('sorts him into Mars wherever the seed would have drawn a house', () => {
    expect(house(/Mars/, stat('might', true))).toBe('mars');
    expect(house(/Mars/, stat('might', false))).toBe('mars');
    expect(house(/Minerva/, stat('cunning', false))).toBe('mars');
    expect(house(/^Share/)).toBe('mars');
  });

  it('still lets him take Minerva', () => {
    expect(house(/Minerva/, stat('cunning', true))).toBe('minerva');
  });
});

describe('Cassius learns', () => {
  const ID = 'a2.darrow.04_two_names';
  const AFTER = ['a2.beat1', 'a2.beat2', 'a2.beat3'];
  const ford = (edit?: Edit, flags = [...AFTER, 'd2.julian']) =>
    enrolled(ACT2_FROM.betrayal, flags, darrow, both(kill('npc_julian'), edit ?? (() => undefined)));

  it('is beat 4 when Darrow killed Julian and Cassius lives, and the shared beat otherwise', () => {
    expect(drawn(ford())).toBe(ID);
    expect(drawn(ford(undefined, AFTER))).toMatch(/^a2\.spine\.04/);
    expect(drawn(ford(kill('npc_cassius')))).toMatch(/^a2\.spine\.04/);
  });

  it.each([
    [/^Tell him/, undefined],
    [/^Draw/, undefined],
    [/^Swear/, stat('cunning', false)],
  ] as const)('%s: he remembers it', (label, edit) => {
    const s = play(ford(edit), ID, label);
    expect(memories(s, 'npc_cassius')).toEqual(['wronged']);
    expect(s.npcs.npc_cassius?.tags).toContain(BLOOD_GRUDGE_TAG);
    expect(s.npcs.npc_cassius?.opinionOfPlayer).toBeLessThan(0);
    expect(s.flags['a2.beat4']).toBe(true);
  });

  it('a lie that holds leaves him with nothing to remember', () => {
    const s = play(ford(stat('cunning', true)), ID, /^Swear/);
    expect(memories(s, 'npc_cassius')).toEqual([]);
    expect(s.npcs.npc_cassius?.tags).not.toContain(BLOOD_GRUDGE_TAG);
    expect(s.flags['a2.beat4']).toBe(true);
  });

  it('the callbacks about smaller debts leave him alone, and he is no friend at court', () => {
    const s = play(ford(), ID, /^Draw/);
    expect(castOf(s, 'a2.memory.someone_asking')).toBeNull();
    const court = produce(s, (d) => {
      d.act = 3;
      d.flags['a3.beat1'] = true;
      d.flags['a3.beat2'] = true;
      d.npcs.npc_cassius?.tags.push('a2-friend');
    });
    expect(castOf(court, 'a3.memory.old_grudge')).toBeNull();
    expect(Object.values(drawCard(court, reg, 1)?.cast ?? {})).not.toContain('npc_cassius');
  });
});

describe('Eo alive', () => {
  const silenced = ['a2.beat1', 'd1.eo_lives', 'd1.eo_silenced'];

  it('writes in Act 2, in a colder hand if he stopped her song', () => {
    const open = (flags: string[], edit?: Edit) =>
      ['a2.darrow.letter_a_silenced', 'a2.darrow.letter_b'].filter((id) =>
        castOf(enrolled(3, flags, darrow, edit), id),
      );
    expect(open(['a2.beat1', 'd1.eo_lives'])).toEqual(['a2.darrow.letter_b']);
    expect(open(silenced)).toEqual(['a2.darrow.letter_a_silenced']);
    expect(open(['a2.beat1', 'd1.eo_dead'])).toEqual([]);
    expect(open(silenced, kill('npc_eo'))).toEqual([]);
  });

  it('is never the stranger of the shared callbacks', () => {
    const remembered =
      (kind: 'saved' | 'betrayed'): Edit =>
      (d) => {
        const effects: Effect[] = [{ k: 'remember', role: 'eo', kind, note: 'you did something' }];
        applyEffects(d, effects, { event: 'test.setup', cast: { eo: 'npc_eo' } }, newResolution());
      };
    expect(castOf(enrolled(3, ['a2.beat1'], darrow, remembered('saved')), 'a2.memory.drainage_gang')).toBeNull();
    const betrayed = remembered('betrayed');
    expect(castOf(enrolled(3, ['a2.beat1'], darrow, betrayed), 'a2.memory.question_from_lykos')).toBeNull();
    expect(castOf(inAct(3, 2, ['a3.beat1'], darrow, betrayed), 'a3.memory.gallows_face')).toBeNull();
  });

  const court = (edit?: Edit, ...more: string[]) =>
    inAct(3, ACT3_FROM.war, ['a3.beat1', 'a3.beat2', 'a3.beat3', 'd1.eo_lives', ...more], darrow, edit);

  it('carries for the Sons, which raises their trust', () => {
    const s = play(court(), 'a3.darrow.eo_carries', /^Give her/);
    expect(trustOf(s)).toBe(2);
    expect(castOf(court(kill('npc_eo')), 'a3.darrow.eo_carries')).toBeNull();
  });

  it('sent home, she is safe from the Grays and takes no part in the Strike', () => {
    const s = play(court(), 'a3.darrow.eo_carries', /^Beg her/);
    expect(castOf(s, 'a3.darrow.eo_seized')).toBeNull();
    expect(castOf(eve(undefined, 'd1.eo_lives', 'd3.eo_home'), 'a3.darrow.07_eve_a_eo')).toBeNull();
  });

  it.each([
    [/^Go down/, 'might'],
    [/^Sign her/, 'cunning'],
  ] as const)('%s: a rescue saves her or really kills her', (label, key) => {
    const saved = play(court(stat(key, true)), 'a3.darrow.eo_seized', label);
    expect(saved.npcs.npc_eo?.alive).toBe(true);
    expect(memories(saved, 'npc_eo')).toEqual(['saved']);
    const lost = play(court(stat(key, false)), 'a3.darrow.eo_seized', label);
    expect(lost.npcs.npc_eo?.alive).toBe(false);
    expect(lost.chronicle.some((e) => e.type === 'npc_death' && e.refs.includes('npc_eo'))).toBe(true);
  });

  it('left in the cells, she lives and remembers, and exposure climbs', () => {
    const before = court();
    const s = play(before, 'a3.darrow.eo_seized', /^Write: No/);
    expect(s.npcs.npc_eo?.alive).toBe(true);
    expect(memories(s, 'npc_eo')).toEqual(['betrayed']);
    expect((s.player?.exposure ?? 0) - (before.player?.exposure ?? 0)).toBe(ABANDON_EXPOSURE);
    const eveOfIt = produce(s, (d) => {
      d.flags['a3.beat6'] = true;
      d.flags[ACT_STARTED_FLAG] = d.turn - EVE_FROM;
    });
    expect(castOf(eveOfIt, 'a3.darrow.07_eve_a_eo')).toBeNull();
  });
});

/** The season before the Strike. */
function eve(edit: Edit | undefined, ...flags: string[]): GameState {
  const beats = [1, 2, 3, 4, 5, 6].map((n) => `a3.beat${String(n)}`);
  return inAct(3, EVE_FROM, [...beats, ...flags], darrow, edit);
}

describe('the eve of the Strike', () => {
  it('a living Eo raises the Sons’ trust, and the Strike follows with it', () => {
    const s = eve(undefined, 'd1.eo_lives');
    expect(drawn(s)).toBe('a3.darrow.07_eve_a_eo');
    for (const { label } of card('a3.darrow.07_eve_a_eo').choices) {
      expect(trustOf(play(s, 'a3.darrow.07_eve_a_eo', new RegExp(`^${label}$`)))).toBe(2);
    }
    // The next season is the Strike's own: it comes at once, on the higher band of trust.
    const next = advance(startGame(s, reg), { choice: 0 }, reg);
    expect(next.pending?.event).toMatch(/^a3\.spine\.07_strike_\w+_sworn_/);
  });

  it('a dead Eo’s song comes back, with no roll', () => {
    expect(drawn(eve(kill('npc_eo'), 'd1.eo_dead'))).toBe('a3.darrow.07_eve_b_song');
    // She outlived Act 1 and died later.
    // She never sang in public if you stopped her or hanged for her, or if the world killed her first (d1.eo_lost).
    expect(drawn(eve(kill('npc_eo'), 'd1.eo_lives'))).not.toBe('a3.darrow.07_eve_b_song');
    expect(drawn(eve(kill('npc_eo'), 'd1.eo_dead', 'd1.eo_lost'))).not.toBe('a3.darrow.07_eve_b_song');
    expect(castOf(eve(undefined, 'd1.eo_lives'), 'a3.darrow.07_eve_b_song')).toBeNull();
    const effects = card('a3.darrow.07_eve_b_song').choices.flatMap((c) => c.effects);
    expect(effects.some((e) => e.k === 'roll')).toBe(false);
  });

  it('never comes to an original Red', () => {
    const beats = [1, 2, 3, 4, 5, 6].map((n) => `a3.beat${String(n)}`);
    const red = inAct(3, EVE_FROM, [...beats, 'd1.eo_dead'], lykosRed);
    expect(drawn(red) ?? '').not.toContain('darrow');
  });
});

describe('Eo dead', () => {
  it('is a holo in a Gold salon in Act 3, only if she died in Act 1', () => {
    const at = (...flags: string[]) =>
      castOf(inAct(3, 2, ['a3.beat1', ...flags], darrow, kill('npc_eo')), 'a3.darrow.salon');
    expect(at('d1.eo_dead')).toEqual({});
    expect(at('d1.eo_lives')).toBeNull();
    expect(at('d1.eo_dead', 'd1.eo_lost')).toBeNull();
  });
});

describe('Acts 2 and 3 played as Darrow', () => {
  it.each([1, 2, 3, 7, 42])('seed %i: every card has a choice and the game ends', (seed) => {
    for (const fate of ['d1.eo_lives', 'd1.eo_dead']) {
      const start = produce(newGame({ seed, content: canonContent, player: darrow }), (d) => {
        const effects: Effect[] = [
          { k: 'carve', presentAs: 'gold' },
          { k: 'setAct', act: 2 },
          { k: 'flag', flag: fate, v: true },
        ];
        applyEffects(d, effects, { event: 'test.setup', cast: {} }, newResolution());
        if (fate === 'd1.eo_dead') kill('npc_eo')(d);
        else if (d.npcs.npc_eo) d.npcs.npc_eo.knowsSecret = true;
      });
      let s = startGame(start, reg);
      const shown: string[] = [];
      for (let i = 0; i < 300 && s.status === 'playing'; i++) {
        const view = getPending(s, reg);
        if (!view) throw new Error('no card waiting');
        shown.push(view.event);
        const open = view.choices.flatMap((c, j) => (c.enabled ? [j] : []));
        s = advance(s, { choice: open[(i + seed) % open.length] ?? 0 }, reg);
      }
      expect(s.status).not.toBe('playing');
      expect(shown).toContain('a2.darrow.01_passage');
    }
  });
});

describe('a truce with Titus', () => {
  const knows =
    (opinion: number): Edit =>
    (d) => {
      const n = d.npcs.npc_titus;
      if (n) Object.assign(n, { knowsSecret: true, opinionOfPlayer: opinion });
    };
  const ID = 'a2.darrow.titus_truce';
  const at = (edit: Edit): GameState => enrolled(5, ['a2.beat1', 'a2.beat2'], darrow, edit);

  it('is offered only while he knows, and thinks little enough of you to talk', () => {
    expect(castOf(at(knows(-40)), ID)).toEqual({ titus: 'npc_titus' });
    expect(castOf(at(knows(KEEPER_SAFE_OPINION)), ID)).toBeNull();
    expect(
      castOf(
        at(() => undefined),
        ID,
      ),
    ).toBeNull();
    expect(castOf(at(both(knows(-40), kill('npc_titus'))), ID)).toBeNull();
  });

  it('makes him a safe keeper by a won argument or by hearing him out', () => {
    const s = at(both(knows(-30), stat('cunning', true)));
    expect(looseKeepers(s)).toContain('npc_titus');
    expect(looseKeepers(play(s, ID, /cut him open/))).not.toContain('npc_titus');
    expect(looseKeepers(play(s, ID, /across from him/))).not.toContain('npc_titus');
    expect(looseKeepers(play(s, ID, /left that voice/))).toContain('npc_titus');
  });
});

describe('Cassius brings the file', () => {
  const KNOWS = 'a3.darrow.06_file_a_cassius';
  const LIED = 'a3.darrow.06_file_b_cassius';
  const before = ['a3.beat1', 'a3.beat2', 'a3.beat3', 'a3.beat4', 'a3.beat5', 'd2.julian'];
  const grudge: Edit = (d) => {
    const n = d.npcs.npc_cassius;
    if (n) {
      n.tags = [...n.tags, BLOOD_GRUDGE_TAG];
      n.opinionOfPlayer = -45;
    }
  };
  const at = (flags: readonly string[], edit?: Edit): GameState =>
    inAct(3, ACT3_FROM.discovery, [...before, ...flags], darrow, edit);

  it('is the discovery beat if he knows, or if your lie held; otherwise the shared one is', () => {
    expect(drawn(at([], grudge))).toBe(KNOWS);
    expect(drawn(at(['d2.cassius_lied']))).toBe(LIED);
    expect(drawn(at([]))).toMatch(/^a3\.spine\.06_/);
    expect(drawn(at(['d2.cassius_lied'], kill('npc_cassius')))).toMatch(/^a3\.spine\.06_/);
  });

  it('every choice finishes the beat', () => {
    for (const [id, s] of [
      [KNOWS, at([], grudge)],
      [LIED, at(['d2.cassius_lied'])],
    ] as const)
      for (const c of card(id).choices) {
        const label = new RegExp(`^${c.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
        expect(play(s, id, label).flags['a3.beat6'], c.label).toBe(true);
      }
  });

  it('the duel settles it either way', () => {
    const won = play(at([], both(grudge, stat('might', true))), KNOWS, /circle/);
    expect(memories(won, 'npc_cassius')).toContain('spared');
    const lost = play(at([], both(grudge, stat('might', false))), KNOWS, /circle/);
    expect(lost.player?.health).toBeLessThan(won.player?.health ?? 0);
    for (const s of [won, lost]) expect(s.npcs.npc_cassius?.alive).toBe(true);
  });

  it('the truth makes him a keeper, safe only if he can bear it', () => {
    const told = (passes: boolean) => play(at([], both(grudge, stat('bearing', passes))), KNOWS, /open it/);
    expect(told(true).npcs.npc_cassius?.knowsSecret).toBe(true);
    expect(looseKeepers(told(true))).not.toContain('npc_cassius');
    expect(looseKeepers(told(false))).toContain('npc_cassius');
  });

  it('a lie that holds is what brings him as a friend', () => {
    const s = enrolled(
      ACT2_FROM.betrayal,
      ['a2.beat1', 'a2.beat2', 'a2.beat3', 'd2.julian'],
      darrow,
      stat('cunning', true),
    );
    expect(play(s, 'a2.darrow.04_two_names', /forgery/).flags['d2.cassius_lied']).toBe(true);
  });
});
