// Canon mode (docs/CANON_MODE.md, ticket C.1): the pull, the shield and the steer on a small world, then the real beats
// on the canon one. With the switch off the world must not know the books exist.

import { describe, expect, it } from 'vitest';
import { canonContent, darrow, heir, lykosRed } from '../../src/content';
import { advanceWorld, causeTree, newGame, runWorld, seasonLabel, type PlayerDef } from '../../src/sim';
import { actStartedFlag, CANON_LATE, CANON_SHIELD, CANON_STEER, HEIR_NPC } from '../../src/sim/constants';
import type { CanonBeat, CanonBook, GameState, InOneGame, WorldEvent } from '../../src/sim/types';
import { canonProgress, canonShield, canonSteer, windowOf } from '../../src/sim/world/canon';
import { canonTick, seasonChance } from '../../src/sim/world/canonTick';
import { scoreOptions } from '../../src/sim/world/factionAI';
import { npcsTick } from '../../src/sim/world/npcs';
import { warTick } from '../../src/sim/world/war';
import { fixtureState, runSystem } from '../fixtures/world';

const beat = (b: Partial<CanonBeat> = {}): CanonBeat => ({
  id: 'nero',
  title: 'Nero dies',
  from: 4,
  until: 7,
  chance: 1,
  needs: [{ k: 'alive', npc: 'npc_nero' }],
  does: [{ k: 'kill', npc: 'npc_nero', text: 'Nero died.' }],
  alike: [{ type: 'npc_death', refs: ['npc_nero'] }],
  ...b,
});
const book = (...beats: CanonBeat[]): CanonBook => ({ beats, shields: {} });
const at = (turn: number, canon: CanonBook, mutate?: (d: GameState) => void): GameState =>
  fixtureState((d) => {
    d.turn = turn;
    d.canon = canon;
    mutate?.(d);
  });
const status = (s: GameState, b: CanonBook = s.canon ?? book()) => canonProgress(s, b).map((p) => p.status);
const died = (turn: number): WorldEvent => ({
  id: 'we_90000',
  turn,
  type: 'npc_death',
  scope: 'world',
  text: 'Nero fell.',
  refs: ['npc_nero', 'fac_augustus'],
  causes: [],
  deltas: [],
  tags: [],
});

describe('the pull', () => {
  it('spreads a beat evenly over its window and lands it with its chance', () => {
    const b = { from: 4, until: 7, chance: 0.8 };
    let still = 1;
    for (let t = 4; t <= 7; t++) {
      const came = still * seasonChance(b, t);
      expect(came).toBeCloseTo(0.8 / 4);
      still -= came;
    }
    expect(1 - still).toBeCloseTo(0.8);
    expect(seasonChance({ ...b, chance: 1 }, 7)).toBeCloseTo(1);
  });

  it('brings a certain beat by the end of its window, and never outside it', () => {
    const last = runSystem(at(7, book(beat())), canonTick);
    expect(last.npcs.npc_nero?.alive).toBe(false);
    const e = last.chronicle.at(-1);
    expect(e).toMatchObject({ type: 'npc_death', text: 'Nero died.', refs: ['npc_nero', 'fac_augustus'] });
    expect(e?.tags).toEqual(['canon', 'canon:nero']);
    for (const turn of [3, 8]) expect(runSystem(at(turn, book(beat())), canonTick).chronicle).toEqual([]);
  });

  it('comes only if the world allows it, and only once', () => {
    const dead = at(7, book(beat({ alike: [] })), (d) => {
      if (d.npcs.npc_nero) d.npcs.npc_nero.alive = false;
    });
    expect(runSystem(dead, canonTick).chronicle).toEqual([]);
    const peace = at(7, book(beat({ needs: [{ k: 'atWar', a: 'fac_augustus', b: 'fac_bellona' }] })));
    expect(runSystem(peace, canonTick).chronicle).toEqual([]);
    const once = runSystem(at(7, book(beat({ from: 7, needs: [] }))), canonTick);
    expect(runSystem(once, canonTick).chronicle).toHaveLength(1);
  });

  it('waits for the beats before it, and names them as its cause', () => {
    const next = beat({
      id: 'after',
      alike: [],
      after: ['nero'],
      needs: [],
      does: [{ k: 'loc', loc: 'loc_lykos', field: 'resentment', d: 10 }],
      line: { type: 'infiltrate', text: 'Then this.', refs: ['loc_lykos'] },
    });
    const never = book(beat({ chance: 0 }), next);
    expect(runSystem(at(7, never), canonTick).chronicle).toEqual([]);
    const both = runSystem(at(7, book(beat(), next)), canonTick);
    const [first, second] = both.chronicle;
    expect(second?.causes).toEqual([first?.id]);
    const from = fixtureState().world.locations.loc_lykos?.resentment ?? 0;
    expect(second?.deltas).toEqual([{ entity: 'loc_lykos', field: 'resentment', from, to: from + 10 }]);
  });

  it('waits in a game for the player’s class to graduate, if it needs one of them', () => {
    const b = beat({ from: 5, until: 7, inGame: true, afterClass: [2, 3] });
    const game = (turn: number, act3?: number, status: GameState['status'] = 'playing'): GameState =>
      at(turn, { beats: [b], shields: { npc_nero: 7 } }, (d) => {
        d.player = newGame({ seed: 1, content: canonContent, player: lykosRed }).player;
        d.status = status;
        if (act3 !== undefined) d.flags[actStartedFlag(3)] = act3;
      });
    const comes = (s: GameState): boolean => runSystem(s, canonTick).chronicle.length > 0;
    expect([comes(game(7)), comes(game(21, 20)), comes(game(23, 20)), comes(game(24, 20))]).toEqual([
      false,
      false,
      true,
      false,
    ]);
    // It is still to come, and its people are still shielded, however late the class is.
    expect(status(game(20))).toEqual(['waiting']);
    expect(canonShield(game(20), 'npc_nero')).toBe(CANON_SHIELD);
    expect(canonShield(game(24, 20), 'npc_nero')).toBe(1);
    // A story that ends at the Institute gives the books their dates back, and so does a world with no player.
    expect(status(game(30, undefined, 'exposed'))).toEqual(['missed']);
    expect(comes(game(7, undefined, 'exposed'))).toBe(true);
    expect(comes(at(7, book(b)))).toBe(true);
  });

  it('leaves a game’s own beats, and the character being played, alone', () => {
    const playing = (b: CanonBeat, npc?: 'npc_nero'): GameState =>
      at(7, book(b), (d) => {
        const { player } = newGame({ seed: 1, content: canonContent, player: darrow });
        d.player = player && { ...player, npc: npc ?? 'npc_darrow' };
      });
    expect(runSystem(playing(beat()), canonTick).chronicle).toEqual([]);
    expect(status(playing(beat()))).toEqual(['yours']);
    expect(runSystem(playing(beat({ inGame: true })), canonTick).chronicle).toHaveLength(1);
    expect(runSystem(playing(beat({ inGame: true }), 'npc_nero'), canonTick).chronicle).toEqual([]);
  });
});

describe('a beat that runs in the game of one player only', () => {
  const none: CanonBeat['needs'] = [];
  const line = { type: 'infiltrate' as const, text: 'It came.', refs: [] };
  const mine = (b: Partial<CanonBeat>, one: Partial<InOneGame> = {}): CanonBeat =>
    beat({ needs: none, does: [], line, alike: [], ...b, inGame: { playing: HEIR_NPC, ...one } });
  const played = (turn: number, b: CanonBook, def: PlayerDef = heir, edit?: (d: GameState) => void): GameState =>
    at(turn, b, (d) => {
      d.player = newGame({ seed: 1, content: canonContent, player: def }).player;
      edit?.(d);
    });
  const texts = (s: GameState): string[] => runSystem(s, canonTick).chronicle.map((e) => e.text);

  it('is that player’s, and the world’s; everybody else’s story covers it', () => {
    const b = book(mine({}));
    expect(texts(played(7, b))).toEqual(['It came.']);
    expect(texts(at(7, b))).toEqual(['It came.']);
    for (const def of [lykosRed, darrow]) {
      expect(texts(played(7, b, def))).toEqual([]);
      expect(status(played(7, b, def))).toEqual(['yours']);
    }
  });

  it('goes there as it says it does', () => {
    const other = { ...line, text: 'It came another way.' };
    const b = book(mine({ chance: 0 }, { chance: 1, line: other }));
    expect(texts(played(7, b))).toEqual(['It came another way.']);
    expect(texts(at(7, b))).toEqual([]);
    const act: CanonBeat['needs'] = [{ k: 'act', is: 2 }];
    expect(texts(played(7, book(mine({}, { needs: act }))))).toEqual([]);
    expect(texts(played(7, book(mine({}, { needs: act })), heir, (d) => void (d.act = 2)))).toEqual(['It came.']);
    const tagged: CanonBeat['needs'] = [{ k: 'tagged', npc: 'npc_nero', tag: 'x' }];
    expect(texts(played(7, book(mine({}, { needs: tagged }))))).toEqual([]);
    expect(texts(played(7, book(mine({}, { needs: tagged })), heir, (d) => d.npcs.npc_nero?.tags.push('x')))).toEqual([
      'It came.',
    ]);
  });

  it('may wait for a flag, whatever its window', () => {
    const b = book(mine({}, { flag: 'f' }));
    expect(status(played(7, b))).toEqual(['yours']);
    expect(texts(played(7, b))).toEqual([]);
    expect(texts(played(30, b, heir, (d) => void (d.flags.f = true)))).toEqual(['It came.']);
  });

  it('opens late if the beat it trails came late, and stays open as long as ever', () => {
    const lead = beat({ until: 5, inGame: true });
    const b = book(lead, mine({ from: 4, until: 6, after: ['nero'] }, { trails: 'nero' }));
    const windowAt = (diedAt: number): { from: number; until: number } =>
      windowOf(
        played(12, b, heir, (d) => d.chronicle.push(died(diedAt))),
        b.beats[1] ?? lead,
      );
    expect(windowAt(5)).toMatchObject({ from: 4, until: 6 });
    expect(windowAt(9)).toMatchObject({ from: 10, until: 12 });
  });
});

describe('what a beat may need', () => {
  const met = (needs: CanonBeat['needs'], mutate?: (d: GameState) => void): boolean => {
    const does: CanonBeat['does'] = [{ k: 'loc', loc: 'loc_lykos', field: 'unrest', d: 1 }];
    const line = { type: 'infiltrate' as const, text: 'It came.', refs: [] };
    return runSystem(at(7, book(beat({ needs, does, line, alike: [] })), mutate), canonTick).chronicle.some(
      (e) => e.text === 'It came.',
    );
  };
  const killNero = (d: GameState): void => {
    if (d.npcs.npc_nero) d.npcs.npc_nero.alive = false;
  };

  it('somebody dead', () => {
    expect(met([{ k: 'dead', npc: 'npc_nero' }])).toBe(false);
    expect(met([{ k: 'dead', npc: 'npc_nero' }], killNero)).toBe(true);
    expect(met([{ k: 'dead', npc: 'npc_nobody' }])).toBe(false);
  });

  it('a faction with a living head, or this one', () => {
    expect(met([{ k: 'standing', fac: 'fac_augustus' }])).toBe(true);
    expect(met([{ k: 'standing', fac: 'fac_augustus' }], killNero)).toBe(false);
    expect(met([{ k: 'leads', npc: 'npc_nero', fac: 'fac_augustus' }])).toBe(true);
    expect(met([{ k: 'leads', npc: 'npc_adrius', fac: 'fac_augustus' }])).toBe(false);
    expect(met([{ k: 'leads', npc: 'npc_nero', fac: 'fac_augustus' }], killNero)).toBe(false);
  });

  it('land held: this place, or any', () => {
    expect(met([{ k: 'holds', fac: 'fac_augustus', loc: 'loc_lykos' }])).toBe(true);
    expect(met([{ k: 'holds', fac: 'fac_augustus', loc: 'loc_olympia' }])).toBe(false);
    expect(met([{ k: 'holds', fac: 'fac_bellona' }])).toBe(true);
    expect(met([{ k: 'holds', fac: 'fac_sons' }])).toBe(false);
  });
});

describe('what a beat may do', () => {
  const doing = (does: CanonBeat['does'], mutate?: (d: GameState) => void): GameState =>
    runSystem(at(7, book(beat({ needs: [], does, alike: [] })), mutate), canonTick);
  const war: CanonBeat['does'] = [{ k: 'war', a: 'fac_augustus', b: 'fac_bellona' }];
  const lose = (loc: 'loc_olympia' | 'loc_lykos') => (d: GameState) => {
    const l = d.world.locations[loc];
    if (l) l.controller = 'fac_sovereign';
  };

  it('starts a war like any other, or the other way round, and none where one is on', () => {
    const s = doing(war);
    expect(s.world.conflicts).toMatchObject([
      { kind: 'war', attacker: 'fac_augustus', defender: 'fac_bellona', target: 'loc_olympia', startedTurn: 7 },
    ]);
    const [e] = s.chronicle;
    expect(e).toMatchObject({ type: 'war_declared', refs: ['fac_augustus', 'fac_bellona', 'loc_olympia'] });
    expect(e?.id).toBe(s.world.conflicts[0]?.origin);
    expect(e?.tags).toEqual(['canon', 'canon:nero']);
    expect(runSystem(s, warTick).chronicle.at(1)?.causes).toContain(e?.id);
    expect(runSystem({ ...s, chronicle: [] }, canonTick).world.conflicts).toHaveLength(1);
    expect(doing(war, lose('loc_olympia')).world.conflicts).toMatchObject([
      { attacker: 'fac_bellona', target: 'loc_lykos' },
    ]);
    const landless = doing(war, (d) => {
      lose('loc_olympia')(d);
      lose('loc_lykos')(d);
    });
    expect(landless.chronicle).toEqual([]);
  });

  it('strengthens one side, on the record', () => {
    const s = doing([
      { k: 'reserve', fac: 'fac_bellona', d: -1000 },
      { k: 'kill', npc: 'npc_tiberius', text: 'Tiberius died.' },
    ]);
    expect(s.world.factions.fac_bellona?.reserve).toBe(0);
    expect(s.chronicle[0]?.deltas).toContainEqual({ entity: 'fac_bellona', field: 'reserve', from: 45, to: 0 });
  });

  it('a head it kills is followed by the ordinary order of succession', () => {
    const s = runSystem(at(7, book(beat())), (d) => {
      canonTick(d);
      npcsTick(d);
    });
    const [death, next] = s.chronicle;
    expect(s.world.factions.fac_augustus?.leader).toBe('npc_adrius');
    expect(next).toMatchObject({ type: 'succession', causes: [death?.id] });
  });

  it('seats a head from outside, and ends what was open there', () => {
    const take: CanonBeat['does'] = [
      { k: 'seat', npc: 'npc_darrow', fac: 'fac_sons', text: 'Darrow took the helm' },
      { k: 'relation', a: 'fac_sons', b: 'fac_augustus', d: 5 },
    ];
    const s = doing(take, (d) => {
      const sons = d.world.factions.fac_sons;
      if (sons) sons.dispute = { claimant: 'npc_adrius', since: 5, event: 'we_00000' };
    });
    expect(s.world.factions.fac_sons).toMatchObject({ leader: 'npc_darrow' });
    expect(s.world.factions.fac_sons).not.toHaveProperty('dispute');
    expect(s.npcs.npc_darrow?.faction).toBe('fac_sons');
    expect(s.chronicle).toMatchObject([
      { type: 'succession', refs: ['fac_sons', 'npc_fitchner', 'npc_darrow'], causes: ['we_00000'] },
    ]);
    expect(s.chronicle[0]?.text).toMatch(/^Darrow took the helm.*\.$/);
    expect(s.chronicle[0]?.deltas).toContainEqual({
      entity: 'fac_sons',
      field: 'relation:fac_augustus',
      from: -90,
      to: -85,
    });
    // Once is enough, and a seat the player holds is theirs.
    expect(runSystem({ ...s, chronicle: [] }, canonTick).chronicle).toEqual([]);
    const { player } = newGame({ seed: 1, content: canonContent, player: darrow });
    const held = at(7, book(beat({ needs: [], does: take, alike: [], inGame: true })), (d) => {
      d.player = player && { ...player, npc: 'npc_fitchner' };
    });
    expect(runSystem(held, canonTick).chronicle).toEqual([]);
  });

  it('a seat left behind goes to the next in line, or the house falls', () => {
    const up: CanonBeat['does'] = [{ k: 'seat', npc: 'npc_nero', fac: 'fac_sovereign', text: 'Nero took the throne' }];
    const s = doing(up);
    expect(s.world.factions.fac_sovereign?.leader).toBe('npc_nero');
    expect(s.world.factions.fac_augustus?.leader).toBe('npc_adrius');
    expect(s.chronicle[1]).toMatchObject({ type: 'succession', causes: [s.chronicle[0]?.id] });
    const alone = doing(up, (d) => {
      if (d.npcs.npc_adrius) d.npcs.npc_adrius.alive = false;
    });
    expect(alone.world.factions.fac_augustus?.alive).toBe(false);
    expect(alone.chronicle[1]?.text).toBe('With Nero au Augustus gone and no heir of age, House Augustus fell.');
  });

  it('starts the rising with no player, once', () => {
    const s = doing([{ k: 'rising' }]);
    expect(s.world.rising).toEqual({ since: 7, origin: s.chronicle[0]?.id });
    expect(s.world.locations.loc_lykos?.controller).toBe('fac_sons');
    expect(s.chronicle.every((e) => e.tags.includes('canon:nero') && e.tags.includes('rising'))).toBe(true);
    expect(runSystem({ ...s, chronicle: [] }, canonTick).chronicle).toEqual([]);
  });
});

describe('how it went', () => {
  it('tells a push from the world getting there by itself, late or never', () => {
    const b = book(beat());
    expect(status(at(5, b))).toEqual(['waiting']);
    expect(status(runSystem(at(7, b), canonTick))).toEqual(['happened']);
    const alone = (turn: number) => at(40, b, (d) => void d.chronicle.push(died(turn)));
    expect(status(alone(2))).toEqual(['otherwise']);
    expect(status(alone(7 + CANON_LATE))).toEqual(['otherwise']);
    expect(status(alone(8 + CANON_LATE))).toEqual(['missed']);
    expect(status(at(7 + CANON_LATE, b))).toEqual(['waiting']);
    const onlyPushed = beat();
    delete onlyPushed.alike;
    expect(status(at(8, book(onlyPushed)))).toEqual(['missed']);
  });

  it('can ask when it happened, and who did it', () => {
    const like = (a: object) => book(beat({ alike: [{ type: 'npc_death', refs: ['npc_nero'], ...a }] }));
    const read = (a: object) => status(at(40, like(a), (d) => void d.chronicle.push(died(2))));
    expect(read({ since: 2 })).toEqual(['otherwise']);
    expect(read({ since: 3 })).toEqual(['missed']);
    expect(read({ by: 'npc_nero' })).toEqual(['otherwise']);
    expect(read({ by: 'fac_augustus' })).toEqual(['missed']);
  });

  it('reads a free world too', () => {
    const free = fixtureState((d) => {
      d.turn = 40;
      d.chronicle.push(died(2));
    });
    expect(canonProgress(free, book(beat()))).toMatchObject([{ status: 'otherwise', events: ['we_90000'] }]);
  });
});

describe('the shield and the steer', () => {
  it('cuts the chance of dying until the character’s part is over', () => {
    const s = (turn: number) => at(turn, { beats: [], shields: { npc_nero: 10 } });
    expect(canonShield(s(10), 'npc_nero')).toBe(CANON_SHIELD);
    expect(canonShield(s(11), 'npc_nero')).toBe(1);
    expect(canonShield(s(10), 'npc_adrius')).toBe(1);
    expect(canonShield(fixtureState(), 'npc_nero')).toBe(1);
  });

  it('makes a house score what the next beat needs higher, until it comes', () => {
    const lean = beat({ steer: [{ fac: 'fac_augustus', action: 'invest' }], steerFrom: 2 });
    const s = at(3, book(lean));
    expect(canonSteer(s, 'fac_augustus', 'invest', null)).toBe(CANON_STEER);
    expect(canonSteer(s, 'fac_bellona', 'invest', null)).toBe(1);
    expect(canonSteer(at(1, book(lean)), 'fac_augustus', 'invest', null)).toBe(1);
    expect(
      canonSteer(
        at(5, book(lean), (d) => void d.chronicle.push(died(5))),
        'fac_augustus',
        'invest',
        null,
      ),
    ).toBe(1);
    const score = (x: GameState) => scoreOptions(x, 'fac_augustus').find((o) => o.action === 'invest')?.utility ?? 0;
    expect(score(s)).toBeCloseTo(score(at(3, book())) * CANON_STEER);
  });
});

describe('the books’ beats', () => {
  const book737 = canonContent.canon;
  if (!book737) throw new Error('no canon content');
  const world = (seed: number, canon = true): GameState => newGame({ seed, content: canonContent, canon });

  it('name only people, places and factions that exist, in windows and chains that make sense', () => {
    const s = world(1);
    // The heir is in their own game only.
    const real = (id: string): boolean =>
      id === HEIR_NPC || id in s.npcs || id in s.world.factions || id in s.world.locations;
    const seen: string[] = [];
    for (const b of book737.beats) {
      expect(seen, b.id).not.toContain(b.id);
      for (const id of JSON.stringify(b).match(/(npc|fac|loc)_(?!death)[a-z_]+/g) ?? [])
        expect(real(id), `${b.id}: ${id}`).toBe(true);
      for (const a of b.after ?? []) expect(seen, `${b.id} after ${a}`).toContain(a);
      expect(b.until, b.id).toBeGreaterThanOrEqual(b.from);
      expect(b.line !== undefined || b.does.some((d) => ['kill', 'war', 'seat', 'rising'].includes(d.k)), b.id).toBe(
        true,
      );
      for (const d of b.does) if (d.k === 'kill') expect(book737.shields[d.npc], `${b.id}: ${d.npc}`).toBe(b.until);
      seen.push(b.id);
    }
    for (const id of Object.keys(book737.shields)) expect(real(id), id).toBe(true);
  });

  it('are in the state only when asked for', () => {
    const bare = { ...canonContent };
    delete bare.canon;
    expect(world(1, false)).not.toHaveProperty('canon');
    expect(world(1).canon).toEqual(book737);
    expect(() => newGame({ seed: 1, content: bare, canon: true })).toThrow(/canon/);
  });

  it('each come in some worlds and are missed in others', () => {
    const tally: Record<string, Set<string>> = {};
    for (let seed = 1; seed <= 40; seed++)
      for (const p of canonProgress(runWorld(world(seed), 40), book737)) (tally[p.beat.id] ??= new Set()).add(p.status);
    for (const [id, got] of Object.entries(tally)) {
      expect(got.has('happened'), id).toBe(true);
      expect(got.has('missed'), id).toBe(true);
    }
  }, 60_000);

  it('come one after another as the design has them', () => {
    expect(book737.beats.map((b) => b.id)).toEqual(
      'eo carved julian institute lancer summit lorn rain triumph ares rim rising ilium luna mustang'.split(' '),
    );
    expect(book737.beats.filter((b) => b.inGame === true).map((b) => b.id)).toEqual(
      'summit lorn rain triumph ares rim'.split(' '),
    );
  });

  it('push only the great houses’ story in a game, and never the character being played', () => {
    const mine = new Set(book737.beats.filter((b) => b.inGame === true).map((b) => `canon:${b.id}`));
    const seen = new Set<string>();
    for (const player of [darrow, lykosRed])
      for (let seed = 1; seed <= 15; seed++) {
        // As if the class had graduated in the winter of 743.
        const start = newGame({ seed, content: canonContent, canon: true, player });
        const s = runWorld({ ...start, flags: { ...start.flags, [actStartedFlag(3)]: 27 } }, 38);
        const played = s.player?.npc;
        // Darrow is one of the books’ people; the original Red isn't.
        if (played) expect(s.npcs[played]?.alive).toBe(true);
        expect(s.world.rising).toBeUndefined();
        for (const e of s.chronicle.filter((x) => x.tags.includes('canon'))) {
          const tag = e.tags.find((t) => t.startsWith('canon:')) ?? '';
          expect(mine.has(tag), tag).toBe(true);
          if (played) expect(e.refs).not.toContain(played);
          seen.add(tag);
        }
        for (const p of canonProgress(s, book737))
          if (p.beat.inGame !== true) expect(p.status, p.beat.id).toBe('yours');
      }
    expect([...seen].sort()).toEqual([...mine].sort());
  }, 30_000);

  it('replay exactly, and a chained beat traces back to Eo', () => {
    let found = false;
    for (let seed = 1; seed <= 10; seed++) {
      const end = runWorld(world(seed), 16);
      expect(runWorld(world(seed), 16)).toEqual(end);
      const lancer = end.chronicle.find((e) => e.tags.includes('canon:lancer'));
      const eo = end.chronicle.find((e) => e.tags.includes('canon:eo'));
      if (!lancer || !eo) continue;
      found = true;
      expect(JSON.stringify(causeTree(end, lancer.id))).toContain(eo.id);
    }
    expect(found).toBe(true);
  });

  it('seed 42 × 200 seasons tells the same story', async () => {
    let end = world(42);
    for (let i = 0; i < 200; i++) end = advanceWorld(end);
    const lines = end.chronicle.map((e) => `${e.id}  ${seasonLabel(e.turn, end.startYear).padEnd(11)} ${e.text}`);
    await expect(`${lines.join('\n')}\n`).toMatchFileSnapshot('__snapshots__/golden-canon-seed42-200.txt');
  });
});
