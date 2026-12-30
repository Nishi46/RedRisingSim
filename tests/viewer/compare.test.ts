// Two worlds of one seed held against each other (docs/COMPARE_WORLDS.md): what the store works out, and what differs.
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, heir, lykosRed } from '../../src/content';
import { advanceWorld, newGame, type GameState, type Intervention } from '../../src/sim';
import { emit } from '../../src/sim/chronicle';
import { compareWorlds } from '../../src/viewer/selectors';
import { comparisons, createWorldStore, currentState, type Advance } from '../../src/viewer/worldStore';

const quota: Intervention = { kind: 'setQuota', quota: 500 };
const world = (turns: number, canon = false, log: Record<number, Intervention[]> = {}): GameState => {
  let s = newGame({ seed: 7, content: canonContent, canon });
  for (let i = 0; i < turns; i++) s = advanceWorld(s, log[i] ?? []);
  return s;
};
const make = (canon = false, advance?: Advance) =>
  createWorldStore({ content: canonContent, seed: 7, maxSeasons: 60, canon, ...(advance && { advance }) });
const otherState = (store: ReturnType<typeof make>) => {
  const other = store.getState().otherWorld();
  if (!other?.state) throw new Error('no other world');
  return other.state;
};

describe('the other world', () => {
  it('is the same seed with or without the books, on the season on screen', () => {
    for (const canon of [false, true]) {
      const store = make(canon);
      store.getState().scrubTo(9);
      expect(comparisons(store.getState())).toEqual(['books']);
      expect(otherState(store)).toEqual(world(9, !canon));
      store.getState().scrubTo(4);
      expect(otherState(store)).toEqual(world(4, !canon));
      store.getState().newSeed(8);
      expect(otherState(store).seed).toBe(8);
    }
  });

  it('is the same object until something changes, so nothing redraws for it', () => {
    const store = make();
    store.getState().scrubTo(5);
    const first = store.getState().otherWorld();
    store.getState().setTab('ledgers');
    expect(store.getState().otherWorld()).toBe(first);
  });

  it('with interventions, starts from the same world untouched, and keeps them in the comparison with the books', () => {
    const store = make();
    store.getState().scrubTo(6);
    store.getState().addIntervention(2, quota);
    expect(comparisons(store.getState())).toEqual(['untouched', 'books']);
    expect(otherState(store)).toEqual(world(6));
    store.getState().compareWith('books');
    expect(otherState(store)).toEqual(world(6, true, { 2: [quota] }));
    store.getState().removeIntervention(0);
    store.getState().compareWith('untouched'); // no longer there to choose
    expect(otherState(store)).toEqual(world(6, true));
  });

  it('for a played game is the world without its player, or without the hand that came after', () => {
    const seasons = [newGame({ seed: 7, content: canonContent, player: lykosRed })];
    for (let i = 0; i < 3; i++) seasons.push(advanceWorld(seasons[i] as GameState, []));
    const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 60 });
    store.getState().openRun({ slot: null, seasons });
    expect(comparisons(store.getState())).toEqual(['unplayed']);
    expect(otherState(store)).toEqual(world(3));
    store.getState().addIntervention(3, quota);
    store.getState().scrubTo(5);
    store.getState().compareWith('untouched');
    const untouched = advanceWorld(advanceWorld(seasons[3] as GameState, []), []);
    expect(otherState(store)).toEqual(untouched);
  });

  it('says so when it breaks, and is whole again before that season', () => {
    const store = make(false, (s, log) => {
      if (s.canon && s.turn === 3) throw new Error('boom');
      return advanceWorld(s, log);
    });
    store.getState().scrubTo(6);
    expect(store.getState().crash).toBeNull();
    expect(store.getState().otherWorld()).toEqual({ state: null, crash: { turn: 3, message: 'boom' } });
    store.getState().scrubTo(3);
    expect(otherState(store).turn).toBe(3);
  });

  it("keeps the secret of a game that is still going, as the game's own screens do", () => {
    const seasons = [newGame({ seed: 7, content: canonContent, canon: true, player: heir })];
    const step: Advance = (s, log) =>
      produce(advanceWorld(s, log), (d) => {
        if (s.turn === 0) {
          const tags = ['canon', 'canon:carved'];
          emit(d, { type: 'battle', text: 'Darrow is Carved.', refs: ['npc_darrow'], causes: [], tags });
        }
      });
    seasons.push(advanceWorld(seasons[0] as GameState, []));
    const store = createWorldStore({ content: canonContent, seed: 42, maxSeasons: 60, advance: step });
    store.getState().openRun({ slot: null, seasons });
    const told = () => otherState(store).chronicle.some((e) => e.text === 'Darrow is Carved.');
    expect(told()).toBe(false);
    const over = seasons.map((s) => ({ ...s, status: 'dead' as const }));
    store.getState().openRun({ slot: null, seasons: over });
    expect(told()).toBe(true);
  });
});

describe('compareWorlds', () => {
  const base = world(3);
  const change = (s: GameState, then: (d: GameState) => void) => produce(s, then);
  const say = (d: GameState, turn: number, text: string) => {
    const now = d.turn;
    d.turn = turn;
    emit(d, { type: 'battle', text, refs: [], causes: [] });
    d.turn = now;
  };

  it('finds nothing between a world and itself', () => {
    const c = compareWorlds(base, base);
    expect(c).toMatchObject({ parted: null, people: { here: [], there: [], others: 0 } });
    expect([...c.places, ...c.powers].some((r) => r.differs)).toBe(false);
    expect(c.places).toHaveLength(Object.keys(base.world.locations).length);
    expect(c.news).toMatchObject({ here: [], there: [] });
  });

  it('names the first season they part in, and the first event of each side', () => {
    const here = change(base, (d) => {
      say(d, 3, 'The same.');
      say(d, 4, 'Only here.');
      say(d, 5, 'Later.');
      d.turn = 6;
    });
    const there = change(base, (d) => {
      say(d, 3, 'The same.');
      d.turn = 6;
    });
    expect(compareWorlds(here, there).parted).toMatchObject({ turn: 4, here: { text: 'Only here.' }, there: null });
    expect(compareWorlds(there, here).parted).toMatchObject({ turn: 4, here: null, there: { text: 'Only here.' } });
  });

  it('is not fooled by the same news in another order', () => {
    const order = (texts: string[]) =>
      change(base, (d) => {
        for (const t of texts) say(d, 3, t);
        d.turn = 4;
      });
    expect(compareWorlds(order(['One.', 'Two.']), order(['Two.', 'One.'])).parted).toBeNull();
  });

  it('compares who holds each place and who heads each power', () => {
    const there = change(base, (d) => {
      const lykos = d.world.locations.loc_lykos;
      const raa = d.world.factions.fac_rim;
      const augustus = d.world.factions.fac_augustus;
      if (!lykos || !raa || !augustus) throw new Error('no such place or house');
      lykos.controller = 'fac_sons';
      raa.alive = false;
      augustus.leader = 'npc_adrius';
    });
    const c = compareWorlds(base, there);
    expect(c.places.filter((p) => p.differs)).toMatchObject([
      { id: 'loc_lykos', here: 'House Augustus', there: 'The Sons of Ares' },
    ]);
    const powers = c.powers.filter((p) => p.differs);
    expect(powers.map((p) => p.id)).toEqual(['fac_augustus', 'fac_rim']);
    expect(powers[1]?.there).toMatchObject({ head: null });
    expect(powers[0]?.here).toMatchObject({ head: 'Nero au Augustus' });
  });

  it('dates a head from the event that seated them', () => {
    const here = change(base, (d) => {
      const f = d.world.factions.fac_augustus;
      if (!f) throw new Error('no house');
      f.leader = 'npc_adrius';
      emit(d, { type: 'succession', text: 'x', refs: ['fac_augustus', 'npc_adrius'], causes: [] });
    });
    const row = compareWorlds(here, base).powers.find((p) => p.id === 'fac_augustus');
    expect([row?.here.since, row?.there.since]).toEqual([3, null]);
  });

  it('lists the named who live in one world only, counts the rest, and leaves out the player', () => {
    const extra = Object.values(base.npcs).find((n) => n.alive && n.tags.includes('filler'));
    if (!extra) throw new Error('no generated person');
    const there = change(base, (d) => {
      for (const id of ['npc_eo', 'npc_darrow', extra.id] as const) {
        const n = d.npcs[id];
        if (n) n.alive = false;
      }
    });
    const c = compareWorlds(base, there);
    expect(c.people.here.map((n) => n.id)).toEqual(['npc_darrow', 'npc_eo']);
    expect(c.people).toMatchObject({ there: [], others: 1 });
    expect(compareWorlds(there, base).people.there).toHaveLength(2);
    const asDarrow = { ...base, player: { npc: 'npc_darrow' } as unknown as GameState['player'] };
    expect(compareWorlds(asDarrow, there).people.here.map((n) => n.id)).toEqual(['npc_eo']);
  });

  it('knows a child of one world from a child of the other, though both were the first born there', () => {
    const born = (name: string, alive = true) =>
      change(base, (d) => {
        const eo = d.npcs.npc_eo;
        if (eo) d.npcs.npc_born_0001 = { ...eo, id: 'npc_born_0001', name, alive };
      });
    const people = (a: GameState, b: GameState) => compareWorlds(a, b).people;
    expect(people(born('Ila'), born('Ila'))).toEqual({ here: [], there: [], others: 0 });
    expect(people(born('Ila'), born('Ila', false))).toEqual({ here: [], there: [], others: 1 });
    expect(people(born('Ila'), born('Tor'))).toEqual({ here: [], there: [], others: 2 });
    expect(people(born('Ila', false), born('Tor'))).toEqual({ here: [], there: [], others: 1 });
    expect(people(base, born('Tor'))).toEqual({ here: [], there: [], others: 1 });
  });

  it("splits the last season's news into what is only here, only there, and the same", () => {
    const tell = (texts: string[]) =>
      change({ ...base, chronicle: [] }, (d) => {
        for (const t of texts) say(d, 3, t);
        d.turn = 4;
      });
    const { news } = compareWorlds(tell(['Both.', 'Mine.']), tell(['Both.', 'Theirs.']));
    expect(news.here.map((e) => e.text)).toEqual(['Mine.']);
    expect(news.there.map((e) => e.text)).toEqual(['Theirs.']);
    expect(news.same).toBe(1);
  });

  it('reads a real pair', () => {
    const free = currentState(make().getState());
    expect(compareWorlds(free, world(0, true)).parted).toBeNull();
    expect(compareWorlds(world(40), world(40, true)).parted).not.toBeNull();
  });
});
