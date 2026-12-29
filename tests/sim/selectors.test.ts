import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, heir, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import {
  advance,
  buildRegistry,
  changedTabs,
  chronicleView,
  getPending,
  housesView,
  meanwhile,
  newGame,
  peopleView,
  playerView,
  resultChanges,
  runSummary,
  startGame,
  storySince,
  visibleWorld,
  type FacId,
  type GameState,
  type LocId,
  type Memory,
  type NpcId,
  type WorldEvent,
} from '../../src/sim';
import {
  ACT_STARTED_FLAG,
  actStartedFlag,
  DARROW_NPC,
  ENDING_FLAG,
  EO_DEAD_FLAG,
  EO_LIVES_FLAG,
  EO_NPC,
  EO_SILENCED_FLAG,
  HANGED_FLAG,
  HOUSE_FLAG,
  PATRON_FLAG,
  TREASON_FLAG,
  TRUST_FLAG,
  MEANWHILE_MAX_LINES,
  OPINION_COLD_MAX,
  OPINION_DEVOTED_MIN,
  OPINION_HOSTILE_MAX,
  OPINION_WARM_MIN,
  PLAYER_FAMILY_TAG,
  POWER_WORDS,
  REPUTATION_KNOWN_MIN,
  RIOT_UNREST,
  UNMASKED_FLAG,
  UNREST_QUIET_BELOW,
  UNREST_UNEASY_BELOW,
} from '../../src/sim/constants';
import { opinionWord, powerWord, reputationWord, unrestBand } from '../../src/sim/selectors';
import { gameState } from '../fixtures/game';

/** The fixture game with the family tagged the way content tags the player's family. */
const fixture = (mutate?: (draft: GameState) => void): GameState =>
  gameState((d) => {
    for (const id of ['npc_mara', 'npc_tobin'] as const) d.npcs[id]?.tags.push(PLAYER_FAMILY_TAG);
    mutate?.(d);
  });

const must = <T>(v: T | null | undefined, what: string): T => {
  if (v === null || v === undefined) throw new Error(`fixture has no ${what}`);
  return v;
};
const pl = (s: GameState) => must(s.player, 'player');
const npc = (s: GameState, id: NpcId) => must(s.npcs[id], id);
const loc = (s: GameState, id: LocId) => must(s.world.locations[id], id);
const fac = (s: GameState, id: FacId) => must(s.world.factions[id], id);

let seq = 1000;
const event = (e: Partial<WorldEvent> & Pick<WorldEvent, 'type' | 'text'>): WorldEvent => ({
  id: `we_${String(seq++)}`,
  turn: 0,
  scope: 'world',
  refs: [],
  causes: [],
  deltas: [],
  tags: [],
  ...e,
});

const registry = buildRegistry(events);
const seed42 = (): GameState => startGame(newGame({ seed: 42, content: canonContent, player: lykosRed }), registry);

describe('words', () => {
  it('bands unrest at the cut-offs, with riot from RIOT_UNREST and revolt from an active revolt', () => {
    const s = fixture();
    const at = (unrest: number) => unrestBand(s, { ...loc(s, 'loc_lykos'), unrest });
    expect(at(UNREST_QUIET_BELOW - 1)).toBe('quiet');
    expect(at(UNREST_QUIET_BELOW)).toBe('uneasy');
    expect(at(UNREST_UNEASY_BELOW)).toBe('restless');
    expect(at(RIOT_UNREST - 0.1)).toBe('restless');
    expect(at(RIOT_UNREST)).toBe('rioting');
    const revolt = fixture((d) => {
      d.world.conflicts.push({
        id: 'cfl_1',
        kind: 'revolt',
        attacker: 'fac_sons',
        defender: 'fac_augustus',
        target: 'loc_lykos',
        startedTurn: 0,
        defenderLossStreak: 0,
        origin: 'we_1',
      });
    });
    expect(unrestBand(revolt, { ...loc(revolt, 'loc_lykos'), unrest: 0 })).toBe('in revolt');
  });

  it('words opinions, power and reputation from the constants', () => {
    expect(opinionWord(OPINION_DEVOTED_MIN)).toBe('devoted');
    expect(opinionWord(OPINION_DEVOTED_MIN - 1)).toBe('warm');
    expect(opinionWord(OPINION_WARM_MIN)).toBe('warm');
    expect(opinionWord(OPINION_WARM_MIN - 1)).toBe('neutral');
    expect(opinionWord(OPINION_COLD_MAX + 1)).toBe('neutral');
    expect(opinionWord(OPINION_COLD_MAX)).toBe('cold');
    expect(opinionWord(OPINION_HOSTILE_MAX)).toBe('hostile');
    for (const p of POWER_WORDS) expect(powerWord(p.min)).toBe(p.word);
    expect(powerWord((POWER_WORDS.at(-1)?.min ?? 0) - 1)).toBe('broken');
    expect(reputationWord(1)).toBe('noticed');
    expect(reputationWord(REPUTATION_KNOWN_MIN)).toBe('a name');
    expect(reputationWord(-1)).toBe('watched');
  });
});

describe('playerView', () => {
  it('shows the player, their reputation sorted by size, and no exposure in Act 1', () => {
    const s = fixture((d) => {
      pl(d).reputation = { fac_sons: 10, fac_augustus: -25, fac_bellona: 0 };
    });
    const v = playerView(s);
    expect(v.name).toBe('Ash of Lykos');
    expect(v.location).toEqual({ id: 'loc_lykos', name: 'Lykos' });
    expect(v.passing).toBe(false);
    expect(v.exposure).toBeNull();
    expect(v.reputation.map((r) => [r.faction.id, r.value])).toEqual([
      ['fac_augustus', -25],
      ['fac_sons', 10],
    ]);
  });

  it('shows exposure from Act 2 and passing after the Carving', () => {
    const s = fixture((d) => {
      d.act = 2;
      pl(d).presentedColor = 'gold';
      pl(d).exposure = 12;
    });
    const v = playerView(s);
    expect(v.exposure).toBe(12);
    expect(v.passing).toBe(true);
    expect(v.affiliation).toBeNull();
  });

  it("names the player's clan from their family in the canon world", () => {
    expect(playerView(seed42()).affiliation).toBe('Clan Omicron');
  });
});

describe('visibleWorld', () => {
  it('is exact where the player is and rumour everywhere else, sorted by id', () => {
    const s = fixture();
    const w = visibleWorld(s);
    const lykos = loc(s, 'loc_lykos');
    expect(w.here.location.id).toBe('loc_lykos');
    expect(w.here.unrest).toBe(Math.round(lykos.unrest));
    expect(w.here.garrison).toBe(lykos.garrison);
    expect(w.here.he3).toEqual({ shipped: null, quota: 100, short: false });
    expect(w.been).toEqual([]);
    expect(w.rumours.map((r) => r.location.id)).toEqual(['loc_luna', 'loc_olympia', 'loc_phobos']);
    expect(w.rumours[0]).not.toHaveProperty('unrest');
    expect(w.here.controller).toEqual({
      id: 'fac_augustus',
      name: 'House Augustus',
      mark: { initial: 'A', temperament: 'cunning', kind: 'house' },
    });
    expect(w.rumours[0]?.controller.mark.kind).toBe('throne');
  });

  it('says when the road to Phobos is cut or long, where the player is (trade routes)', () => {
    const cut = fixture((d) => {
      d.world.routes = {
        loc_lykos: {
          path: ['loc_lykos', 'loc_olympia', 'loc_phobos'],
          status: 'cut',
          since: 0,
          blocked: ['loc_olympia'],
        },
      };
    });
    expect(visibleWorld(cut).here.he3).toEqual({ shipped: null, quota: 100, short: false, route: 'cut' });
    const open = fixture((d) => {
      d.world.routes = { loc_lykos: { path: ['loc_lykos', 'loc_phobos'], status: 'open', since: 0, blocked: [] } };
    });
    expect(visibleWorld(open).here.he3).not.toHaveProperty('route');
  });

  it('has nothing shipped before the first season, and the shipment of each season after it', () => {
    expect(visibleWorld(fixture()).here.he3?.shipped).toBeNull();
    const later = fixture((d) => {
      d.turn = 1;
      d.world.ledger.shipped = 0;
    });
    expect(visibleWorld(later).here.he3?.shipped).toBe(0);
  });

  it('has no He-3 line for a place that mines none', () => {
    const s = fixture((d) => {
      pl(d).location = 'loc_olympia';
    });
    expect(visibleWorld(s).here.he3).toBeNull();
  });
});

describe('housesView', () => {
  it('lists the throne, then houses, then a rebellion only once the player has dealings with it', () => {
    const s = fixture((d) => {
      pl(d).reputation = {};
    });
    expect(housesView(s).map((h) => h.faction.id)).toEqual(['fac_sovereign', 'fac_augustus', 'fac_bellona']);
    const met = housesView(fixture());
    expect(met.at(-1)).toMatchObject({
      faction: { id: 'fac_sons' },
      reputation: 10,
      reputationWord: reputationWord(10),
      initial: 'S',
    });
    expect(met.find((h) => h.faction.id === 'fac_sovereign')?.holds).toEqual(['Luna', 'Phobos']);
  });

  it('keeps a fallen house listed, not alive', () => {
    const s = fixture((d) => {
      fac(d, 'fac_bellona').alive = false;
    });
    expect(housesView(s).find((h) => h.faction.id === 'fac_bellona')).toMatchObject({ alive: false });
  });

  it('words power and names wars', () => {
    const s = fixture((d) => {
      d.world.conflicts.push({
        id: 'cfl_1',
        kind: 'war',
        attacker: 'fac_bellona',
        defender: 'fac_augustus',
        target: 'loc_lykos',
        startedTurn: 0,
        defenderLossStreak: 0,
        origin: 'we_1',
      });
    });
    const augustus = housesView(s).find((h) => h.faction.id === 'fac_augustus');
    expect(augustus?.power).toBe(powerWord(fac(s, 'fac_augustus').power));
    expect(augustus?.conflicts).toEqual(['at war with House Bellona over Lykos']);
    expect(augustus?.initial).toBe('A');
  });

  it('names the places a campaign has already taken', () => {
    const s = fixture((d) => {
      d.world.conflicts.push({
        id: 'cfl_1',
        kind: 'war',
        attacker: 'fac_bellona',
        defender: 'fac_augustus',
        target: 'loc_lykos',
        startedTurn: 0,
        defenderLossStreak: 0,
        origin: 'we_1',
        campaign: { taken: ['loc_phobos', 'loc_luna'], since: 0, advance: 'we_2' },
      });
    });
    expect(housesView(s).find((h) => h.faction.id === 'fac_bellona')?.conflicts).toEqual([
      'at war with House Augustus over Lykos, having taken Phobos and Luna',
    ]);
  });
});

describe('peopleView', () => {
  it('puts family first, then clan, then people from the story, living before dead', () => {
    const s = fixture((d) => {
      npc(d, 'npc_mara').alive = false;
      npc(d, 'npc_darrow').tags.push('clan');
      d.chronicle.push(
        event({ type: 'story', scope: 'player', text: 'Tiberius looked at you.', refs: ['npc_tiberius'] }),
        event({
          type: 'npc_death',
          scope: 'player',
          text: 'Mara was hanged in the hall.',
          refs: ['npc_mara'],
          turn: 3,
        }),
        event({ type: 'story', scope: 'player', text: 'Darrow nodded.', refs: ['npc_darrow'] }),
      );
    });
    const rows = peopleView(s);
    expect(rows.map((r) => [r.npc.name, r.group, r.alive])).toEqual([
      ['Tobin', 'family', true],
      ['Mara', 'family', false],
      ['Darrow', 'clan', true],
      ['Tiberius au Bellona', 'others', true],
    ]);
    expect(rows[1]?.death).toBe('hanged · Winter 737');
    expect(rows[0]?.word).toBe(opinionWord(-10));
  });

  it('lists people met only on a card: those cast on played cards, and on the card showing now', () => {
    const s = fixture((d) => {
      pl(d).met = ['npc_tiberius'];
      d.pending = { event: 'a1.test', cast: { rival: 'npc_darrow' }, turn: 0, causes: [] };
    });
    const names = peopleView(s).map((r) => r.npc.name);
    expect(names).toContain('Tiberius au Bellona');
    expect(names).toContain('Darrow');
    expect(peopleView(fixture()).map((r) => r.npc.name)).not.toContain('Darrow');
  });

  it("gives the canon family their roles, and the clan's elder", () => {
    const rows = peopleView(seed42());
    const role = (id: string) => rows.find((r) => r.npc.id === id)?.role;
    expect(role('npc_sorcha')).toBe('your mother');
    expect(role('npc_tadhg')).toBe('your brother');
    expect(role('npc_brigid')).toBe('your beloved');
    expect(role('npc_faolan')).toBe("Clan Omicron's elder");
    expect(rows.find((r) => r.npc.id === 'npc_darrow')).toBeUndefined();
  });
});

describe('chronicleView', () => {
  const s = fixture((d) => {
    d.chronicle.push(
      event({ type: 'riot', text: 'Lykos rioted.', refs: ['loc_lykos'], turn: 0 }),
      event({ type: 'battle', text: 'A battle at Olympia.', refs: ['loc_olympia'], turn: 1 }),
      event({ type: 'story', scope: 'player', text: 'You sang.', refs: ['loc_lykos'], turn: 1 }),
    );
  });

  it('keeps the bookkeeping of a card out of your story, but not out of the chronicle', () => {
    const line = 'Unrest rose at Lykos.';
    const kept = produce(s, (d) => {
      const deltas = [{ entity: 'loc_lykos' as const, field: 'unrest', from: 10, to: 20 }];
      d.chronicle.push(event({ type: 'story', scope: 'player', text: line, refs: ['loc_lykos'], turn: 1, deltas }));
    });
    const texts = (f: 'all' | 'yours') => chronicleView(kept, f).flatMap((g) => g.entries.map((e) => e.text));
    expect(texts('all')).toContain(line);
    expect(texts('yours')).toEqual(['You sang.']);
    expect(storySince(s, kept)).toEqual([]);
  });

  it('groups by season, newest first, with the viewer tags', () => {
    const all = chronicleView(s, 'all');
    expect(all.map((g) => g.season)).toEqual(['Summer 737', 'Spring 737']);
    expect(all[0]?.entries.map((e) => [e.tag, e.tone])).toEqual([
      ['battle', 'war'],
      ['you', 'story'],
    ]);
  });

  it('filters to the player story or their place', () => {
    expect(chronicleView(s, 'yours').flatMap((g) => g.entries.map((e) => e.text))).toEqual(['You sang.']);
    expect(chronicleView(s, 'here').flatMap((g) => g.entries.map((e) => e.text))).toEqual([
      'You sang.',
      'Lykos rioted.',
    ]);
    expect(chronicleView(fixture(), 'all')).toEqual([]);
  });
});

describe('between two states', () => {
  it('storySince takes only the new story lines', () => {
    const before = fixture((d) => {
      d.chronicle.push(event({ type: 'story', scope: 'player', text: 'Old.' }));
    });
    const after = produce(before, (d) => {
      d.chronicle.push(
        event({ type: 'riot', text: 'Riot.', refs: ['loc_lykos'] }),
        event({ type: 'story', scope: 'player', text: 'New.' }),
      );
    });
    expect(storySince(before, after)).toEqual(['New.']);
  });

  it('meanwhile groups news from where the player was or is by season, capped per season', () => {
    const before = fixture();
    const after = produce(before, (d) => {
      pl(d).location = 'loc_olympia';
      const n = MEANWHILE_MAX_LINES + 2;
      for (let i = 0; i < n; i++) d.chronicle.push(event({ type: 'riot', text: `L${String(i)}`, refs: ['loc_lykos'] }));
      d.chronicle.push(
        event({ type: 'battle', text: 'Olympia.', refs: ['loc_olympia'], turn: 1 }),
        event({ type: 'battle', text: 'Luna.', refs: ['loc_luna'], turn: 1 }),
        event({ type: 'story', scope: 'player', text: 'Story.', refs: ['loc_olympia'], turn: 1 }),
      );
    });
    const groups = meanwhile(before, after);
    expect(groups.map((g) => [g.season, g.place, g.entries.length, g.more])).toEqual([
      ['Spring 737', 'Lykos', MEANWHILE_MAX_LINES, 2],
      ['Summer 737', 'Olympia', 1, 0],
    ]);
  });

  it('resultChanges lists meters, deaths and opinions of known people', () => {
    const before = fixture();
    const after = produce(before, (d) => {
      pl(d).health -= 10;
      pl(d).exposure = 30;
      npc(d, 'npc_mara').alive = false;
      npc(d, 'npc_tobin').opinionOfPlayer = 5;
      npc(d, 'npc_nero').opinionOfPlayer = 50;
    });
    expect(resultChanges(before, after)).toEqual([
      { k: 'meter', meter: 'health', from: 80, to: 70 },
      { k: 'death', npc: { id: 'npc_mara', name: 'Mara' } },
      { k: 'opinion', npc: { id: 'npc_tobin', name: 'Tobin' }, from: -10, to: 5, word: opinionWord(5) },
    ]);
  });

  it('resultChanges shows command from Act 3, read as 0 while unset (6.5)', () => {
    const before = fixture((d) => {
      d.act = 3;
    });
    const after = produce(before, (d) => {
      pl(d).command = 12;
    });
    expect(resultChanges(before, after)).toEqual([{ k: 'meter', meter: 'command', from: 0, to: 12 }]);
  });

  it('changedTabs marks only the tabs that changed', () => {
    const before = fixture();
    expect(changedTabs(before, before)).toEqual([]);
    const after = produce(before, (d) => {
      loc(d, 'loc_olympia').unrest = RIOT_UNREST;
      npc(d, 'npc_tobin').opinionOfPlayer = 30;
      d.chronicle.push(event({ type: 'riot', text: 'Riot.' }));
    });
    expect(changedTabs(before, after)).toEqual(['world', 'people', 'chronicle']);
    const rep = produce(before, (d) => {
      pl(d).reputation.fac_augustus = 5;
    });
    expect(changedTabs(before, rep)).toEqual(['houses']);
  });
});

describe('a real game', () => {
  it('derives a result from a seed 42 choice, and the selectors are pure', () => {
    const before = seed42();
    const choice = getPending(before, registry)?.choices.findIndex((c) => c.enabled) ?? 0;
    const after = advance(before, { choice }, registry);
    const frozen = JSON.stringify(after);
    const run = () => ({
      player: playerView(after),
      world: visibleWorld(after),
      houses: housesView(after),
      people: peopleView(after),
      chronicle: (['yours', 'here', 'all'] as const).map((f) => chronicleView(after, f)),
      story: storySince(before, after),
      meanwhile: meanwhile(before, after),
      changes: resultChanges(before, after),
      tabs: changedTabs(before, after),
    });
    const first = run();
    expect(run()).toEqual(first);
    expect(JSON.stringify(after)).toBe(frozen);
    expect(first.tabs).toContain('chronicle');
  });
});

describe('runSummary (the end screen, ticket 5.5)', () => {
  const placed = fixture((d) => {
    d.act = 2;
    d.turn = 27;
    d.status = 'won';
    d.flags[ACT_STARTED_FLAG] = 12;
    d.flags[HOUSE_FLAG] = 'mars';
    d.flags['a2.placed'] = 'fac_augustus';
    pl(d).presentedColor = 'gold';
    pl(d).exposure = 64;
    npc(d, 'npc_mara').knowsSecret = true;
    npc(d, 'npc_tobin').knowsSecret = true;
    npc(d, 'npc_tobin').alive = false;
  });

  it('counts the seasons of each act from the Carving', () => {
    expect(runSummary(placed).acts).toEqual([
      { act: 1, place: 'Lykos', seasons: 12 },
      { act: 2, place: 'the Institute', seasons: 15 },
    ]);
  });

  it('names the Institute house, the placement and the exposure at the end', () => {
    const s = runSummary(placed);
    expect(s.house).toBe('Mars');
    expect(s.placement).toEqual({ kind: 'house', fac: 'fac_augustus', name: 'House Augustus' });
    expect(s.exposure).toBe(64);
  });

  it('lists who knew the secret, living first, with whether they kept it', () => {
    expect(runSummary(placed).keepers).toEqual([
      { npc: { id: 'npc_mara', name: 'Mara' }, alive: true, kept: true },
      { npc: { id: 'npc_tobin', name: 'Tobin' }, alive: false, kept: false },
    ]);
  });

  it('the Sons and the fleet are placements too', () => {
    const with_ = (v: string) =>
      runSummary(
        produce(placed, (d) => {
          d.flags['a2.placed'] = v;
        }),
      ).placement;
    expect(with_('sons')).toEqual({ kind: 'sons' });
    expect(with_('fleet')).toEqual({ kind: 'fleet' });
  });

  it('a game that ended in Act 1 has one act, no house, no placement and no exposure', () => {
    const s = runSummary(
      fixture((d) => {
        d.turn = 9;
        d.status = 'dead';
      }),
    );
    expect(s.acts).toEqual([{ act: 1, place: 'Lykos', seasons: 9 }]);
    expect(s.house).toBeNull();
    expect(s.placement).toBeNull();
    expect(s.exposure).toBeNull();
    expect(s.keepers).toEqual([]);
  });

  it('lists the known people who died, by name', () => {
    expect(runSummary(placed).lost.map((p) => p.npc.name)).toEqual(['Tobin']);
  });
});

describe('runSummary as Darrow (ticket D.4)', () => {
  /** The fixture game played as Darrow, with Mara standing in as Eo's record. */
  const asDarrow = (mutate?: (d: GameState) => void) =>
    fixture((d) => {
      pl(d).npc = DARROW_NPC;
      d.npcs[EO_NPC] = { ...npc(d, 'npc_mara'), id: EO_NPC, name: 'Eo of Lykos', knowsSecret: false };
      d.turn = 9;
      mutate?.(d);
    });
  const kill = (d: GameState, text: string) => {
    npc(d, EO_NPC).alive = false;
    d.chronicle.push({
      id: 'we_eo',
      turn: 7,
      type: 'npc_death',
      scope: 'player',
      text,
      refs: [EO_NPC],
      causes: [],
      deltas: [],
      tags: [],
    } as unknown as WorldEvent);
  };

  it('an original Red has no Eo line and no hanging, whatever the flags', () => {
    const s = runSummary(
      fixture((d) => {
        d.flags[EO_LIVES_FLAG] = true;
        d.flags[HANGED_FLAG] = true;
      }),
    );
    expect(s.eo).toBeNull();
    expect(s.hangingFaked).toBe(false);
  });

  it('Eo before the song: alive, with nothing decided', () => {
    expect(runSummary(asDarrow()).eo).toEqual({ fate: null, alive: true, death: null });
  });

  it('Eo hanged: how and when, and she is not repeated under Lost', () => {
    const s = runSummary(
      asDarrow((d) => {
        d.flags[EO_DEAD_FLAG] = true;
        kill(d, 'Eo of Lykos was hanged at Lykos.');
      }),
    );
    expect(s.eo).toEqual({ fate: null, alive: false, death: { how: 'hanged', season: 'Winter 738' } });
    expect(s.lost.map((r) => r.npc.id)).not.toContain(EO_NPC);
  });

  it('Eo escaped, or was silenced (which wins), and whether she lives comes from her record', () => {
    const lives = asDarrow((d) => {
      d.flags[EO_LIVES_FLAG] = true;
    });
    expect(runSummary(lives).eo).toEqual({ fate: 'escaped', alive: true, death: null });
    const silenced = asDarrow((d) => {
      d.flags[EO_LIVES_FLAG] = true;
      d.flags[EO_SILENCED_FLAG] = true;
      npc(d, EO_NPC).alive = false;
    });
    expect(runSummary(silenced).eo).toEqual({ fate: 'silenced', alive: false, death: null });
  });

  it('the faked hanging shows, but never under a death or a breaking in Act 1', () => {
    const at = (status: GameState['status'], act: GameState['act']) =>
      runSummary(
        asDarrow((d) => {
          d.flags[HANGED_FLAG] = true;
          d.status = status;
          d.act = act;
        }),
      ).hangingFaked;
    expect(at('quiet', 1)).toBe(true);
    expect(at('dead', 1)).toBe(false);
    expect(at('broken', 1)).toBe(false);
    expect(at('dead', 2)).toBe(true);
  });
});

describe('visibleWorld: where you have been (ticket 5.6)', () => {
  it('lists each place left, as it was when the player left, newest first, never the place they are in', () => {
    const s = fixture((d) => {
      const lykos = loc(d, 'loc_lykos');
      const frozen = { ...lykos, unrest: 70, oppression: 12, garrison: 5 };
      pl(d).left = [
        { turn: 3, place: { ...loc(d, 'loc_olympia') }, ledger: d.world.ledger },
        { turn: 7, place: frozen, ledger: { ...d.world.ledger, shipped: 40, quota: 100, shortfall: 60 } },
      ];
      pl(d).location = 'loc_luna';
    });
    const been = visibleWorld(s).been;
    expect(been.map((b) => b.location.id)).toEqual(['loc_lykos', 'loc_olympia']);
    expect(been[0]).toMatchObject({ asOfTurn: 7, unrest: 70, oppression: 12, garrison: 5 });
    expect(been[0]?.he3).toEqual({ shipped: 40, quota: 100, short: true });
    // A place left moves out of the rumours (game.md § World: Lykos moves to Where you've been).
    expect(visibleWorld(s).rumours.map((r) => r.location.id)).not.toContain('loc_lykos');
    expect(visibleWorld(s).rumours.map((r) => r.location.id)).not.toContain('loc_luna');
  });

  it('a game that never left has nowhere it has been', () => {
    expect(visibleWorld(fixture()).been).toEqual([]);
  });
});

describe('Act 3 in the views (ticket 6.5)', () => {
  const court = (mutate?: (d: GameState) => void) =>
    fixture((d) => {
      d.act = 3;
      d.turn = 40;
      d.flags[ACT_STARTED_FLAG] = 27;
      d.flags[actStartedFlag(2)] = 12;
      d.flags[actStartedFlag(3)] = 27;
      d.flags[HOUSE_FLAG] = 'mars';
      d.flags['a2.placed'] = 'fac_augustus';
      d.flags[PATRON_FLAG] = 'fac_augustus';
      d.flags[TRUST_FLAG] = 2;
      pl(d).presentedColor = 'gold';
      pl(d).exposure = 58;
      pl(d).command = 64;
      mutate?.(d);
    });

  it('the You panel gets command, the patron and the Sons trust word in Act 3 only', () => {
    const v = playerView(court());
    expect(v.command).toBe(64);
    expect(v.patron).toEqual({ kind: 'house', fac: 'fac_augustus', name: 'House Augustus' });
    expect(v.sonsTrust).toBe(2);
    const before = playerView(fixture());
    expect([before.command, before.patron, before.sonsTrust]).toEqual([null, null, null]);
  });

  it('names the fleet and the Sons as patrons, and an unset command reads 0', () => {
    expect(playerView(court((d) => (d.flags[PATRON_FLAG] = 'fac_sovereign'))).patron).toEqual({ kind: 'fleet' });
    expect(playerView(court((d) => (d.flags[PATRON_FLAG] = 'sons'))).patron).toEqual({ kind: 'sons' });
    expect(playerView(court((d) => delete pl(d).command)).command).toBe(0);
  });

  it('runSummary counts each act from its own start and adds the Court, the Strike, command and the Sons', () => {
    const s = runSummary(
      court((d) => {
        d.status = 'won';
        d.flags[ENDING_FLAG] = 'rising';
      }),
    );
    expect(s.acts).toEqual([
      { act: 1, place: 'Lykos', seasons: 12 },
      { act: 2, place: 'the Institute', seasons: 15 },
      { act: 3, place: 'the Court', seasons: 13 },
    ]);
    expect(s.patron).toEqual({ kind: 'house', fac: 'fac_augustus', name: 'House Augustus' });
    expect(s.ending).toBe('rising');
    expect(s.command).toBe(64);
    expect(s.sonsTrust).toBe(2);
  });

  it('a game that never reached Act 3 has none of it; an older save without act.started.2 still counts Act 2', () => {
    const old = fixture((d) => {
      d.act = 2;
      d.turn = 27;
      d.flags[ACT_STARTED_FLAG] = 12;
    });
    const s = runSummary(old);
    expect(s.acts.map((a) => a.seasons)).toEqual([12, 15]);
    expect([s.patron, s.ending, s.command, s.sonsTrust]).toEqual([null, null, null, null]);
  });

  it('the knife: an ending of its own (6.5 review)', () => {
    expect(runSummary(court((d) => (d.flags[ENDING_FLAG] = 'knifed'))).ending).toBe('knifed');
  });

  it('the Sons destroyed: sonsGone, in the panel and the summary', () => {
    const gone = court((d) => {
      must(d.world.factions.fac_sons, 'sons').alive = false;
    });
    expect(playerView(gone).sonsGone).toBe(true);
    expect(runSummary(gone).sonsGone).toBe(true);
    expect(playerView(court()).sonsGone).toBe(false);
    expect(playerView(fixture()).sonsGone).toBe(false);
  });

  it('resultChanges reports a move on the Sons trust ladder, not its first setting at the Oath', () => {
    const before = court();
    const after = produce(before, (d) => {
      d.flags[TRUST_FLAG] = 1;
    });
    expect(resultChanges(before, after)).toEqual([{ k: 'trust', from: 2, to: 1 }]);
    const unsworn = court((d) => {
      d.flags = Object.fromEntries(Object.entries(d.flags).filter(([k]) => k !== TRUST_FLAG));
    });
    expect(resultChanges(unsworn, before)).toEqual([]);
  });

  it('no trust chip once the Sons are gone', () => {
    const before = court((d) => {
      must(d.world.factions.fac_sons, 'sons').alive = false;
    });
    const after = produce(before, (d) => {
      d.flags[TRUST_FLAG] = 1;
    });
    expect(resultChanges(before, after)).toEqual([]);
  });
});

describe('NPC memory in the views (ticket 7.3)', () => {
  const mem = (kind: Memory['kind'], turn: number, note: string, ev = 'ev_test'): Memory => ({
    kind,
    turn,
    event: ev,
    note,
  });

  it('peopleView gives each known person their memories, newest first, with the season', () => {
    const s = fixture((d) => {
      npc(d, 'npc_mara').memories = [
        mem('saved', 1, 'you pulled her from the cave-in', 'ev_a'),
        mem('owed', 3, 'you shared your ration with her', 'ev_b'),
      ];
    });
    const rows = peopleView(s);
    expect(rows.find((r) => r.npc.id === 'npc_mara')?.memories).toEqual([
      { kind: 'owed', turn: 3, season: 'Winter 737', note: 'you shared your ration with her' },
      { kind: 'saved', turn: 1, season: 'Summer 737', note: 'you pulled her from the cave-in' },
    ]);
    expect(rows.find((r) => r.npc.id === 'npc_tobin')?.memories).toEqual([]);
  });

  it('the dead keep their memories', () => {
    const s = fixture((d) => {
      npc(d, 'npc_mara').alive = false;
      npc(d, 'npc_mara').memories = [mem('spared', 0, 'you let her go')];
    });
    expect(
      peopleView(s)
        .find((r) => r.npc.id === 'npc_mara')
        ?.memories.map((m) => m.note),
    ).toEqual(['you let her go']);
  });

  it('resultChanges reports a memory made or replaced on a known person, after opinions', () => {
    const before = fixture((d) => {
      npc(d, 'npc_tobin').memories = [mem('wronged', 0, 'you sold his count', 'ev_old')];
    });
    const after = produce(before, (d) => {
      npc(d, 'npc_tobin').opinionOfPlayer = 5;
      npc(d, 'npc_tobin').memories = [mem('wronged', 2, 'you sold his count again', 'ev_old')];
      npc(d, 'npc_mara').memories = [mem('saved', 2, 'you pulled her from the cave-in')];
    });
    expect(resultChanges(before, after)).toEqual([
      { k: 'opinion', npc: { id: 'npc_tobin', name: 'Tobin' }, from: -10, to: 5, word: opinionWord(5) },
      { k: 'memory', npc: { id: 'npc_mara', name: 'Mara' }, kind: 'saved', note: 'you pulled her from the cave-in' },
      { k: 'memory', npc: { id: 'npc_tobin', name: 'Tobin' }, kind: 'wronged', note: 'you sold his count again' },
    ]);
  });

  it('resultChanges shows one chip per person (the newest), none for strangers or for someone who died', () => {
    const before = fixture();
    const after = produce(before, (d) => {
      npc(d, 'npc_mara').memories = [mem('owed', 2, 'first', 'ev_a'), mem('witnessed', 2, 'second', 'ev_b')];
      npc(d, 'npc_tobin').alive = false;
      npc(d, 'npc_tobin').memories = [mem('saved', 2, 'too late')];
      npc(d, 'npc_nero').memories = [mem('wronged', 2, 'a stranger')];
    });
    const memories = resultChanges(before, after).filter((c) => c.k === 'memory');
    expect(memories).toEqual([
      { k: 'memory', npc: { id: 'npc_mara', name: 'Mara' }, kind: 'witnessed', note: 'second' },
    ]);
  });

  it('changedTabs marks People when a known person remembers something new', () => {
    const before = fixture();
    const after = produce(before, (d) => {
      npc(d, 'npc_mara').memories = [mem('saved', 0, 'you pulled her from the cave-in')];
    });
    expect(changedTabs(before, after)).toEqual(['people']);
  });
});

describe('the heir in the views (ticket G.7)', () => {
  const heirGame = (mutate?: (d: GameState) => void, name?: string): GameState =>
    produce(
      newGame({ seed: 42, content: canonContent, player: name === undefined ? heir : { ...heir, name } }),
      (d) => {
        mutate?.(d);
      },
    );
  const treason = (d: GameState): void => {
    d.flags[TREASON_FLAG] = true;
    pl(d).exposure = 12;
  };
  const houseName = (s: GameState): string => npc(s, 'npc_heir_parent').name.split(' au ')[1] ?? '';

  it('before any treason: Gold of their house, with nothing to hide and no exposure', () => {
    const s = heirGame((d) => {
      pl(d).exposure = 5;
    });
    expect(playerView(s)).toMatchObject({
      trueColor: 'gold',
      presentedColor: 'gold',
      passing: false,
      secretOut: false,
      exposure: null,
      affiliation: `House ${houseName(s)}`,
    });
  });

  it('the house is the family’s, whatever full name was typed, and is left out when nobody carries it', () => {
    const s = heirGame(undefined, 'Portia au Nerva');
    expect(playerView(s).affiliation).toBe(`House ${houseName(s)}`);
    const alone = heirGame((d) => {
      for (const n of Object.values(d.npcs)) if (n.id !== 'npc_heir') n.tags = [];
    });
    expect(playerView(alone).affiliation).toBeNull();
  });

  it('after treason: a secret and its exposure, in any act', () => {
    for (const act of [1, 2, 3] as const) {
      const v = playerView(
        heirGame((d) => {
          treason(d);
          d.act = act;
        }),
      );
      expect(v).toMatchObject({ passing: true, secretOut: false, exposure: 12 });
    }
  });

  it('once named, everyone knows, in any act', () => {
    const named = heirGame((d) => {
      treason(d);
      d.status = 'exposed';
    });
    expect(playerView(named)).toMatchObject({ passing: false, secretOut: true, exposure: 12 });
    const unmasked = heirGame((d) => {
      treason(d);
      d.flags[UNMASKED_FLAG] = true;
    });
    expect(playerView(unmasked)).toMatchObject({ passing: false, secretOut: true, exposure: null });
  });

  it('a Red found out in Act 1 to 3 still reads as passing, as before', () => {
    const s = fixture((d) => {
      d.act = 2;
      d.status = 'exposed';
      pl(d).presentedColor = 'gold';
    });
    expect(playerView(s)).toMatchObject({ passing: true, secretOut: false });
  });

  it('the first treason shows its exposure in the result of that card, in Act 1', () => {
    expect(resultChanges(heirGame(), heirGame(treason))).toContainEqual({
      k: 'meter',
      meter: 'exposure',
      from: 0,
      to: 12,
    });
    const innocent = heirGame((d) => {
      pl(d).exposure = 12;
    });
    expect(resultChanges(heirGame(), innocent)).toEqual([]);
  });

  it('the family has neutral roles, and there is no clan group', () => {
    const s = heirGame((d) => {
      const miner = must(
        Object.values(d.npcs).find((n) => n.tags.includes('clan')),
        'clansfolk',
      );
      pl(d).met = [miner.id];
    });
    const rows = peopleView(s);
    expect(
      rows
        .filter((r) => r.group === 'family')
        .map((r) => r.role)
        .sort(),
    ).toEqual(['your nurse', 'your parent', 'your younger sibling']);
    expect(rows.map((r) => r.group)).toEqual(['family', 'family', 'family', 'others']);
    expect(rows[3]?.role).not.toMatch(/clan/i);
  });

  it('runSummary: Agea, the family with how each died, and treason; the family is not repeated under Lost', () => {
    const start = runSummary(heirGame());
    expect(start.acts).toEqual([{ act: 1, place: 'Agea', seasons: 0 }]);
    expect(start).toMatchObject({ eo: null, hangingFaked: false, exposure: null, keepers: [] });
    expect(start.heir).toMatchObject({ treason: 'none', houseLives: true });
    expect(start.heir?.family.map((f) => f.alive)).toEqual([true, true, true]);

    const s = heirGame((d) => {
      treason(d);
      npc(d, 'npc_heir_nurse').knowsSecret = true;
      npc(d, 'npc_heir_parent').alive = false;
      npc(d, 'npc_heir_sibling').alive = false;
      d.chronicle.push(
        event({ type: 'npc_death', text: 'The parent was hanged at Agea.', refs: ['npc_heir_parent'], turn: 7 }),
      );
    });
    const run = runSummary(s);
    expect(run.heir).toMatchObject({ treason: 'secret', houseLives: false });
    expect(run.heir?.family.find((f) => f.role === 'your parent')).toMatchObject({
      alive: false,
      death: { how: 'hanged', season: 'Winter 738' },
    });
    expect(run.lost).toEqual([]);
    expect(run.exposure).toBe(12);
    expect(run.keepers).toHaveLength(1);
    expect(runSummary({ ...s, status: 'exposed' }).heir?.treason).toBe('known');
  });

  it('nobody else has a house in their summary', () => {
    expect(runSummary(fixture())).not.toHaveProperty('heir');
    expect(runSummary(fixture()).acts[0]?.place).toBe('Lykos');
  });
});
