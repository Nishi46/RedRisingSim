// NPC memory in the content (ticket 7.2, docs/CONTENT_GUIDE.md "Memory"): the remember effects on the cards of all
// three acts, and the callback cards (each act's memory.ts) that cast someone by what they remember. Static checks on
// both, then a scripted callback per act in a real seeded world, and a determinism check.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import { act1Memory } from '../../src/content/events/act1/memory';
import { act2Memory } from '../../src/content/events/act2/memory';
import { darrowEvents } from '../../src/content/events/darrow';
import { heirEvents } from '../../src/content/events/heir';
import { act3Memory } from '../../src/content/events/act3/memory';
import { PATRON_FLAG, TRUST_FLAG } from '../../src/content/events/act3/spine';
import { advance, buildRegistry, getPending, newGame, startGame } from '../../src/sim';
import type { Condition, Effect, EventDef } from '../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../src/sim/events/effects';
import { drawCard, eligibleCast, pendingFor } from '../../src/sim/events/select';
import type { GameState, MemoryKind, Npc, NpcId } from '../../src/sim/types';

const KINDS: readonly MemoryKind[] = ['saved', 'betrayed', 'spared', 'wronged', 'owed', 'witnessed'];
const callbacks: readonly EventDef[] = [...act1Memory, ...act2Memory, ...act3Memory];
const has = (list: readonly EventDef[], def: EventDef): boolean => list.some((d) => d.id === def.id);
/** A Gold's version of a Red's card: the same effects over again. */
const forGold = (def: EventDef): boolean => (def.conditions ?? []).some((c) => c.k === 'born' && c.color === 'gold');
const registry = buildRegistry(events);

type Remember = Extract<Effect, { k: 'remember' }>;

/** Every remember effect in a list of effects, roll branches included. */
function remembers(effects: readonly Effect[]): Remember[] {
  return effects.flatMap((e) => {
    if (e.k === 'roll') return [...remembers(e.pass), ...remembers(e.fail)];
    return e.k === 'remember' ? [e] : [];
  });
}
const remembersOf = (def: EventDef): Remember[] => def.choices.flatMap((c) => remembers(c.effects));

/** Every memory kind a card reads: its cast filters and its `remembers` conditions, nested ones included. */
function kindsRead(def: EventDef): MemoryKind[] {
  const fromCondition = (c: Condition): MemoryKind[] => {
    if (c.k === 'remembers') return c.kinds;
    if (c.k === 'all' || c.k === 'any') return c.of.flatMap(fromCondition);
    if (c.k === 'not') return fromCondition(c.c);
    return [];
  };
  return [
    ...Object.values(def.cast ?? {}).flatMap((r) => r.remembers ?? []),
    ...(def.conditions ?? []).flatMap(fromCondition),
  ];
}

describe('remember effects on the cards', () => {
  const made = events.flatMap((def) => remembersOf(def).map((r) => ({ def, r })));

  it('are on roles the card casts, with a known kind', () => {
    expect(made.length).toBeGreaterThan(0);
    for (const { def, r } of made) {
      expect(Object.keys(def.cast ?? {}), def.id).toContain(r.role);
      expect(KINDS, def.id).toContain(r.kind);
    }
  });

  it('are weighted to Act 1, about 30 to 45 in Acts 1 to 3 outside the callbacks, Darrow’s, the heir’s and the regents’ cards', () => {
    const story = made.filter(
      ({ def }) =>
        def.act !== 4 &&
        def.act !== 5 &&
        !has(callbacks, def) &&
        !has(darrowEvents, def) &&
        !forGold(def) &&
        !has(heirEvents, def) &&
        !def.id.includes('.regents.'),
    );
    const perAct = (act: number): number => story.filter(({ def }) => def.act === act).length;
    expect(story.length).toBeGreaterThanOrEqual(30);
    expect(story.length).toBeLessThanOrEqual(45);
    expect(perAct(1)).toBeGreaterThan(perAct(2));
    expect(perAct(2)).toBeGreaterThan(0);
    expect(perAct(3)).toBeGreaterThan(0);
  });

  it('have notes with no he or she: a role can be cast to anyone', () => {
    for (const { def, r } of made) expect(r.note, def.id).not.toMatch(/\b(he|she|him|her|his|hers)\b/i);
  });
});

describe('the callback cards', () => {
  it('are 12 to 18 unique ambient cards, 2 to 4 in Act 1 and 4 to 6 in Acts 2 and 3', () => {
    expect(callbacks.length).toBeGreaterThanOrEqual(12);
    expect(callbacks.length).toBeLessThanOrEqual(18);
    expect(act1Memory.length).toBeGreaterThanOrEqual(2);
    expect(act1Memory.length).toBeLessThanOrEqual(4);
    for (const list of [act2Memory, act3Memory]) {
      expect(list.length).toBeGreaterThanOrEqual(4);
      expect(list.length).toBeLessThanOrEqual(6);
    }
    for (const [act, list] of [
      [1, act1Memory],
      [2, act2Memory],
      [3, act3Memory],
    ] as const) {
      for (const def of list) {
        expect(def.id.startsWith(`a${String(act)}.memory.`), def.id).toBe(true);
        expect(def.act).toBe(act);
        expect(def.kind).toBe('ambient');
        expect(def.unique).toBe(true);
        expect(events.map((e) => e.id)).toContain(def.id);
      }
    }
  });

  it('each cast someone by what they remember', () => {
    for (const def of callbacks) expect(kindsRead(def).length, def.id).toBeGreaterThan(0);
  });

  it('only read kinds that some card makes, and Act 1 callbacks only Act 1 memories', () => {
    const madeIn = (acts: readonly unknown[]): Set<MemoryKind> =>
      new Set(events.filter((d) => acts.includes(d.act)).flatMap((d) => remembersOf(d).map((r) => r.kind)));
    const anywhere = madeIn([1, 2, 3, 'any']);
    for (const def of callbacks) for (const kind of kindsRead(def)) expect(anywhere, def.id).toContain(kind);
    const inAct1 = madeIn([1]);
    for (const def of act1Memory) for (const kind of kindsRead(def)) expect(inAct1, def.id).toContain(kind);
  });

  it('can raise or lower exposure in Acts 2 and 3: every card offers a way down', () => {
    const exposureDeltas = (effects: readonly Effect[]): number[] =>
      effects.flatMap((e) => {
        if (e.k === 'roll') return [...exposureDeltas(e.pass), ...exposureDeltas(e.fail)];
        return e.k === 'player' && e.field === 'exposure' ? [e.d] : [];
      });
    for (const def of [...act2Memory, ...act3Memory]) {
      const down = def.choices.some((c) => exposureDeltas(c.effects).some((d) => d < 0));
      expect(down, def.id).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Scripted callbacks in a real seeded world

const fresh = (seed = 42): GameState => newGame({ seed, content: canonContent, player: lykosRed });

const apply = (s: GameState, effects: Effect[], cast: Record<string, NpcId> = {}): GameState =>
  produce(s, (d) => {
    applyEffects(d, effects, { event: 'test.setup', cast }, newResolution());
  });

/** The first living NPC (in id order) that passes `pick`. */
function first(s: GameState, pick: (n: Npc) => boolean): NpcId {
  const n = Object.values(s.npcs)
    .filter((x) => x.alive && pick(x))
    .sort((a, b) => a.id.localeCompare(b.id))[0];
  if (!n) throw new Error('nobody fits');
  return n.id;
}

const callback = (id: string): EventDef => {
  const def = callbacks.find((d) => d.id === id);
  if (!def) throw new Error(`no callback ${id}`);
  return def;
};

/** `id` remembers `kind` of the player, as if a card had made it. */
const remembering = (s: GameState, id: NpcId, kind: MemoryKind): GameState =>
  apply(s, [{ k: 'remember', role: 'who', kind, note: 'you did something they will not forget' }], { who: id });

/** The card the engine would draw now from a pool of just this callback, or null. */
const drawnAlone = (s: GameState, def: EventDef) => drawCard(s, buildRegistry([def]), 1);

/** Resolves `def` now, with its eligible cast, on the choice whose label matches. */
function resolve(s: GameState, def: EventDef, label: RegExp): GameState {
  const cast = eligibleCast(s, def);
  if (cast === null) throw new Error(`${def.id} is not eligible`);
  const i = def.choices.findIndex((c) => label.test(c.label));
  const pending = produce(s, (d) => {
    d.pending = pendingFor(d, def, cast);
  });
  return advance(pending, { choice: i }, registry);
}

const memoriesOf = (s: GameState, id: NpcId) => s.npcs[id]?.memories ?? [];

describe('the player’s own family', () => {
  it('is never cast as a near stranger from Lykos', () => {
    const strangers = {
      'a1.memory.debt_repaid': 'friend',
      'a2.memory.drainage_gang': 'friend',
      'a3.memory.petition': 'petitioner',
      'a3.memory.gallows_face': 'prisoner',
    };
    for (const [id, role] of Object.entries(strangers)) {
      expect(callbacks.find((d) => d.id === id)?.cast?.[role]?.notTags, id).toContain('player-family');
    }
  });
});

describe('Act 1: a clansfolk repays a kindness', () => {
  const s = fresh();
  const here = s.player?.location;
  const groom = first(s, (n) => n.color === 'red' && n.tags.includes('clan') && n.location === here);
  const wedding = events.find((d) => d.id === 'a1.clan.wedding');
  if (!wedding) throw new Error('no wedding card');

  it('nobody remembers anything at the start, so no callback can be drawn', () => {
    for (const def of act1Memory) expect(drawnAlone(s, def), def.id).toBeNull();
  });

  it('helping at the wedding feast makes the groom remember it, and the bread comes back to them', () => {
    // Pin the wedding's groom by making them the only clansfolk nearby who is the one we chose.
    const pinned = produce(s, (d) => {
      for (const n of Object.values(d.npcs)) {
        if (n.id !== groom && n.tags.includes('clan') && n.location === here) n.location = 'loc_yorkton';
      }
    });
    const after = resolve(pinned, wedding, /^Help with the feast/);
    expect(memoriesOf(after, groom).map((m) => [m.kind, m.event])).toEqual([['owed', 'a1.clan.wedding']]);
    const ready = produce(after, (d) => {
      d.pending = null;
    });
    const drawn = drawnAlone(ready, callback('a1.memory.debt_repaid'));
    expect(drawn?.event).toBe('a1.memory.debt_repaid');
    expect(drawn?.cast).toEqual({ friend: groom });
  });

  it('a betrayed Red brings the old account', () => {
    const drawn = drawnAlone(remembering(s, groom, 'betrayed'), callback('a1.memory.old_account'));
    expect(drawn?.cast).toEqual({ wronged: groom });
  });
});

describe('Act 2: Lykos and the class remember', () => {
  const inAct2 = apply(fresh(), [
    { k: 'carve', presentAs: 'gold' },
    { k: 'setAct', act: 2 },
    { k: 'enrol' },
    { k: 'flag', flag: 'a2.beat1', v: true },
  ]);
  const red = first(inAct2, (n) => n.color === 'red' && n.tags.includes('clan'));
  const classmate = first(inAct2, (n) => n.tags.includes('542nd-class'));

  it('waits for the Institute', () => {
    const early = produce(remembering(inAct2, classmate, 'owed'), (d) => {
      Reflect.deleteProperty(d.flags, 'a2.beat1');
    });
    expect(drawnAlone(early, callback('a2.memory.square_debt'))).toBeNull();
  });

  it('a classmate the player stood by covers for them', () => {
    const drawn = drawnAlone(remembering(inAct2, classmate, 'owed'), callback('a2.memory.square_debt'));
    expect(drawn?.cast).toEqual({ ally: classmate });
  });

  it('a Red the player betrayed asks the Sons about them, and can be told the truth', () => {
    const s = remembering(inAct2, red, 'betrayed');
    const def = callback('a2.memory.question_from_lykos');
    expect(drawnAlone(s, def)?.cast).toEqual({ wronged: red });
    const after = resolve(s, def, /truth/);
    expect(after.npcs[red]?.knowsSecret).toBe(true);
    expect(after.npcs[red]?.tags).toContain('a2-keeper');
  });

  it('a Red memory never casts a classmate, nor a classmate memory a Red', () => {
    const s = remembering(inAct2, red, 'owed');
    expect(drawnAlone(s, callback('a2.memory.square_debt'))).toBeNull();
  });
});

describe('Act 3: the past at court and in command', () => {
  const inAct3 = apply(fresh(), [
    { k: 'carve', presentAs: 'gold' },
    { k: 'setAct', act: 3 },
    { k: 'flag', flag: PATRON_FLAG, v: 'fac_augustus' },
    { k: 'flag', flag: TRUST_FLAG, v: 2 },
    { k: 'flag', flag: 'a3.beat1', v: true },
    { k: 'flag', flag: 'a3.beat2', v: true },
    { k: 'move', to: 'loc_agea' },
  ]);
  const gray = first(inAct3, (n) => n.color === 'gray' && n.tags.includes('garrison'));
  const red = first(inAct3, (n) => n.color === 'red' && n.tags.includes('clan'));

  it('a Gray who saw the Red in the player asks for a price', () => {
    const s = remembering(inAct3, gray, 'witnessed');
    const def = callback('a3.memory.gray_remembers');
    expect(drawnAlone(s, def)?.cast).toEqual({ soldier: gray });
    const after = resolve(s, def, /far end of the line/);
    expect(memoriesOf(after, gray).map((m) => m.kind)).toEqual(['witnessed', 'wronged']);
  });

  it('a betrayed Red on the gallows can be pardoned, and then remembers being spared', () => {
    const s = remembering(inAct3, red, 'betrayed');
    const def = callback('a3.memory.gallows_face');
    expect(drawnAlone(s, def)?.cast).toEqual({ prisoner: red });
    const after = resolve(s, def, /^Pardon/);
    expect(after.npcs[red]?.alive).toBe(true);
    expect(memoriesOf(after, red).map((m) => m.kind)).toContain('spared');
    const hanged = resolve(s, def, /gagged/);
    expect(hanged.npcs[red]?.alive).toBe(false);
  });

  it('the debt before the Strike waits for the war', () => {
    const s = remembering(inAct3, gray, 'spared');
    const def = callback('a3.memory.debt_repaid');
    expect(drawnAlone(s, def)).toBeNull();
    const atWar = apply(s, [{ k: 'flag', flag: 'a3.beat4', v: true }]);
    expect(drawnAlone(atWar, def)?.cast).toEqual({ debtor: gray });
  });
});

describe('determinism', () => {
  /** Plays a seed with the first enabled choice, returning the cards shown and every NPC's memories. */
  function playFirst(seed: number): { shown: string[]; memories: Record<string, unknown> } {
    let s = startGame(fresh(seed), registry);
    const shown: string[] = [];
    for (let i = 0; i < 120 && s.status === 'playing'; i++) {
      const view = getPending(s, registry);
      if (!view) break;
      shown.push(view.event);
      s = advance(s, { choice: view.choices.findIndex((c) => c.enabled) }, registry);
    }
    const memories = Object.fromEntries(
      Object.values(s.npcs)
        .filter((n) => (n.memories ?? []).length > 0)
        .map((n) => [n.id, n.memories]),
    );
    return { shown, memories };
  }

  it('the same seed and choices give the same memories and the same callbacks', () => {
    const a = playFirst(7);
    expect(playFirst(7)).toEqual(a);
  }, 20_000);

  it('the same state casts the same person for a callback', () => {
    const s = fresh(3);
    const a = first(s, (n) => n.color === 'red' && n.tags.includes('clan'));
    const b = first(s, (n) => n.color === 'red' && n.tags.includes('clan') && n.id !== a);
    const both = remembering(remembering(s, a, 'owed'), b, 'saved');
    const def = callback('a1.memory.debt_repaid');
    const at = (st: GameState) =>
      produce(st, (d) => {
        const p = d.player;
        const loc = d.npcs[a]?.location;
        if (p && loc) p.location = loc;
        const nb = d.npcs[b];
        if (nb && loc) nb.location = loc;
      });
    expect(drawnAlone(at(both), def)).toEqual(drawnAlone(at(both), def));
    expect([a, b]).toContain(drawnAlone(at(both), def)?.cast.friend);
  });
});
