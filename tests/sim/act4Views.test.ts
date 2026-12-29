// Act 4 in the views (ticket A4.5; game.md § Act 4 on the game screen): the side, the war map and its notes, the places
// that change hands, and the run's summary. The world is the canon one, so the nine places and their lanes are real.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, lykosRed } from '../../src/content';
import { events } from '../../src/content/events';
import {
  buildRegistry,
  cardView,
  changedTabs,
  housesView,
  meanwhile,
  newGame,
  playerView,
  resultChanges,
  runSummary,
  visibleWorld,
  warView,
  type EventDef,
  type FacId,
  type GameState,
  type LocId,
  type WorldEvent,
} from '../../src/sim';
import {
  ACT_STARTED_FLAG,
  actStartedFlag,
  ENDING_FLAG,
  FATE_FLAG,
  MEANWHILE_MAX_LINES,
  PATRON_FLAG,
  RISING_THEATRE,
  SIDE_FLAG,
  TRUST_FLAG,
  TURNED_FLAG,
  UNMASKED_FLAG,
  WAR_ENDING_FLAG,
  type Fate,
} from '../../src/sim/constants';
import { card } from '../fixtures/events';

type Mutate = (d: GameState) => void;
const world0 = newGame({ seed: 42, content: canonContent, player: lykosRed });
const THRONE = 'The Sovereign (House Lune)';

/** As a game saved before Act 4 existed. */
const noSide: Mutate = (d) => {
  d.flags = Object.fromEntries(Object.entries(d.flags).filter(([k]) => k !== SIDE_FLAG));
};
const hold = (d: GameState, loc: LocId, fac: FacId) => {
  const l = d.world.locations[loc];
  if (!l) throw new Error(`no ${loc}`);
  l.controller = fac;
};
const fight = (d: GameState, target: LocId, attacker: FacId, kind: 'war' | 'revolt' = 'war') => {
  d.world.conflicts.push({
    id: `cfl_${target}_${attacker}_${kind}`,
    kind,
    attacker,
    defender: d.world.locations[target]?.controller ?? 'fac_augustus',
    target,
    startedTurn: 50,
    defenderLossStreak: 0,
    origin: 'we_00000',
  });
};

/** Turn 60 of the canon world, Act 4 since turn 50, the Sons holding `sons`; the rest as in canon. */
const war = (side: 'rising' | 'gold', sons: LocId[], mutate?: Mutate): GameState =>
  produce(world0, (d) => {
    d.act = 4;
    d.turn = 60;
    d.world.conflicts = [];
    d.world.rising = { since: 50, origin: 'we_00000' };
    Object.assign(d.flags, {
      [ACT_STARTED_FLAG]: 50,
      [actStartedFlag(2)]: 12,
      [actStartedFlag(3)]: 27,
      [actStartedFlag(4)]: 50,
      [PATRON_FLAG]: 'fac_augustus',
      [TRUST_FLAG]: 2,
      [ENDING_FLAG]: side,
      [SIDE_FLAG]: side,
      'a4.beat1': true,
    });
    if (side === 'rising') d.flags[UNMASKED_FLAG] = true;
    for (const id of RISING_THEATRE) if (d.world.locations[id]?.controller === 'fac_sons') hold(d, id, 'fac_augustus');
    for (const id of sons) hold(d, id, 'fac_sons');
    if (d.player) {
      d.player.presentedColor = 'gold';
      d.player.exposure = side === 'gold' ? 62 : 0;
      d.player.command = 40;
      d.player.location = 'loc_agea';
    }
    mutate?.(d);
  });

let seq = 900000;
const event = (e: Partial<WorldEvent> & Pick<WorldEvent, 'type' | 'refs'>): WorldEvent => ({
  id: `we_${String(seq++)}`,
  turn: 60,
  scope: 'world',
  text: `${e.type} at ${e.refs.join(' ')}`,
  causes: [],
  deltas: [],
  tags: [],
  ...e,
});

describe('playerView in Act 4', () => {
  it('the rising side: the secret is out, with no exposure and no patron, under the Sons’ standard', () => {
    const v = playerView(war('rising', ['loc_lykos']));
    expect(v).toMatchObject({ side: 'rising', secretOut: true, passing: false, exposure: null, patron: null });
    expect(v.standard).toMatchObject({ initial: 'S', kind: 'rebellion' });
    expect(v.servingFallen).toBe(false);
  });

  it('the Gold side: still passing, still exposed to risk, under the patron’s standard', () => {
    const v = playerView(war('gold', ['loc_lykos']));
    expect(v).toMatchObject({ side: 'gold', secretOut: false, passing: true, exposure: 62, servingFallen: false });
    expect(v.patron).toMatchObject({ name: 'House Augustus' });
    expect(v.standard).toMatchObject({ initial: 'A' });
  });

  it('serves the Society once the patron has fallen, or was the Sons, under the throne’s L', () => {
    const fallen = war('gold', [], (d) => {
      if (d.world.factions.fac_augustus) d.world.factions.fac_augustus.alive = false;
    });
    const sons = war('gold', [], (d) => (d.flags[PATRON_FLAG] = 'sons'));
    for (const s of [fallen, sons]) {
      expect(playerView(s).servingFallen).toBe(true);
      expect(playerView(s).standard).toMatchObject({ initial: 'L', kind: 'throne' });
    }
    const fleet = playerView(war('gold', [], (d) => (d.flags[PATRON_FLAG] = 'fac_sovereign')));
    expect(fleet).toMatchObject({ servingFallen: false, patron: { kind: 'fleet' }, standard: { initial: 'L' } });
  });

  it('found out, or with the mask off, the Gold side has no patron, no standard and no secret', () => {
    const found = playerView(
      war('gold', ['loc_lykos'], (d) => {
        d.status = 'exposed';
        if (d.player) d.player.exposure = 100;
      }),
    );
    expect(found).toMatchObject({ side: 'gold', secretOut: true, passing: false, patron: null, standard: null });
    expect(found.exposure).toBe(100);
    const bare = playerView(war('gold', ['loc_lykos'], (d) => (d.flags[UNMASKED_FLAG] = true)));
    expect(bare).toMatchObject({ secretOut: true, passing: false, patron: null, standard: null, exposure: null });
  });

  it('before Act 4 nothing changes: no side, the secret kept, the patron named', () => {
    const v = playerView(
      war('gold', [], (d) => {
        d.act = 3;
        noSide(d);
      }),
    );
    expect(v).toMatchObject({ side: null, secretOut: false, passing: true, exposure: 62, standard: null });
    expect(v.patron).toMatchObject({ name: 'House Augustus' });
  });
});

describe('warView', () => {
  it('is null before Act 4, in an Act 4 save with no side, and in a story stopped on the morning after', () => {
    expect(warView(world0)).toBeNull();
    expect(warView(war('rising', [], noSide))).toBeNull();
    const stopped = war('rising', ['loc_lykos'], (d) => (d.status = 'won'));
    expect(warView(stopped)).toBeNull();
    expect(playerView(stopped)).toMatchObject({ side: 'rising', secretOut: true });
  });

  it('lists the nine in map order, with holder, short name and where you are', () => {
    const v = warView(war('rising', ['loc_lykos', 'loc_yorkton']));
    expect(v?.places.map((p) => p.location.name)).toEqual([
      'Lykos',
      'Phobos',
      'The Institute',
      'Yorkton',
      'Agea',
      'Olympia',
      'Elysium',
      'Hellas',
      'Cydonia',
    ]);
    expect(v?.places[0]).toMatchObject({ sons: true, holder: { short: 'Sons of Ares', mark: { initial: 'S' } } });
    expect(v?.places[1]?.holder).toMatchObject({ name: THRONE, short: 'Sovereign', mark: { initial: 'L' } });
    expect(v?.places[4]).toMatchObject({ here: true, sons: false, holder: { short: 'Augustus' } });
    expect(v).toMatchObject({ held: 2, more: 2, agea: false, phobos: false, outcome: 'truce', phase: 'on' });
  });

  it('gives today’s outcome as the map would', () => {
    const outcome = (...sons: LocId[]) => warView(war('gold', sons))?.outcome;
    expect(outcome()).toBe('crushed');
    expect(outcome('loc_lykos', 'loc_yorkton', 'loc_agea', 'loc_elysium')).toBe('truce');
    expect(outcome('loc_agea', 'loc_phobos', 'loc_lykos')).toBe('truce');
    expect(outcome('loc_agea', 'loc_phobos', 'loc_lykos', 'loc_hellas')).toBe('freed');
  });

  it('lists fights in map order, war before revolt, then by the attacker’s name; other fronts are not its news', () => {
    const v = warView(
      war('gold', ['loc_lykos'], (d) => {
        fight(d, 'loc_hellas', 'fac_sons', 'revolt');
        fight(d, 'loc_hellas', 'fac_telemanus');
        fight(d, 'loc_hellas', 'fac_bellona');
        fight(d, 'loc_yorkton', 'fac_sons');
        fight(d, 'loc_earth', 'fac_rim');
      }),
    );
    expect(v?.fights.map((f) => [f.location.name, f.kind, f.attacker.name, f.holder.name])).toEqual([
      ['Yorkton', 'war', 'The Sons of Ares', 'House Augustus'],
      ['Hellas', 'war', 'House Bellona', 'House Julii'],
      ['Hellas', 'war', 'House Telemanus', 'House Julii'],
      ['Hellas', 'revolt', 'The Sons of Ares', 'House Julii'],
    ]);
    expect(v?.places.filter((p) => p.fought).map((p) => p.location.name)).toEqual(['Yorkton', 'Hellas']);
  });

  it('once the map is read the war is over: its outcome stays and no fight is left; cut short, they stay', () => {
    const read = war('gold', ['loc_lykos'], (d) => {
      fight(d, 'loc_lykos', 'fac_augustus');
      d.status = 'won';
      d.flags[WAR_ENDING_FLAG] = 'truce';
    });
    expect(warView(read)).toMatchObject({ phase: 'over', outcome: 'truce', fights: [] });
    expect(warView(read)?.places.some((p) => p.fought)).toBe(false);
    const dead = war('gold', ['loc_lykos'], (d) => {
      fight(d, 'loc_lykos', 'fac_augustus');
      d.status = 'dead';
    });
    expect(warView(dead)).toMatchObject({ phase: 'stopped' });
    expect(warView(dead)?.fights).toHaveLength(1);
  });

  it('fog of war: garrisons, reserves, unrest and oppression elsewhere change nothing in any Act 4 view', () => {
    const a = war('rising', ['loc_lykos'], (d) => {
      fight(d, 'loc_yorkton', 'fac_sons');
    });
    const b = produce(a, (d) => {
      for (const id of RISING_THEATRE) {
        const l = d.world.locations[id];
        if (!l || id === d.player?.location) continue;
        l.garrison += 7;
        l.oppression = 3;
        l.resentment = 91;
      }
      for (const f of Object.values(d.world.factions)) f.reserve += 11;
    });
    expect(warView(b)).toEqual(warView(a));
    expect(visibleWorld(b)).toEqual(visibleWorld(a));
    expect(JSON.stringify(warView(a))).not.toMatch(/garrison|reserve|unrest|oppression/);
  });
});

describe('cardView: places and last ways out', () => {
  const show = (state: GameState, def: Partial<EventDef>, place?: LocId, more: EventDef[] = []) => {
    const shown = card('a4.test.card', { act: 4, ...def });
    const pending = { event: shown.id, cast: {}, turn: state.turn, causes: [], ...(place ? { place } : {}) };
    return cardView({ ...state, pending }, buildRegistry([shown, ...more]));
  };
  const march = (label: string, on: LocId | 'place'): EventDef['choices'][number] => ({
    label,
    effects: [{ k: 'march', on }],
  });

  it('a card about one place says who holds it and whether it is fought over', () => {
    const s = war('gold', ['loc_lykos'], (d) => {
      fight(d, 'loc_yorkton', 'fac_sons');
    });
    expect(show(s, {}, 'loc_yorkton')?.place).toMatchObject({
      location: { name: 'Yorkton' },
      holder: { name: 'House Augustus' },
      fought: true,
      from: null,
    });
    expect(show(s, {})?.place).toBeNull();
  });

  it('a march names its target’s holder and the first neighbour the Sons hold, by road or by lift', () => {
    const s = war('rising', ['loc_agea', 'loc_yorkton', 'loc_lykos']);
    const v = show(s, { choices: [march('March on {place}', 'place'), march('Go up', 'loc_phobos')] }, 'loc_elysium');
    expect(v?.choices[0]?.place).toMatchObject({
      holder: { name: 'House Telemanus' },
      from: { location: { name: 'Yorkton' }, lane: 'surface' },
      named: true,
    });
    expect(v?.choices[1]?.place).toMatchObject({
      location: { name: 'Phobos' },
      from: { location: { name: 'Agea' }, lane: 'orbit' },
      named: false,
    });
  });

  it('looks into rolls and at the card a choice leads on to, and leaves out what your own side holds', () => {
    const other = card('a4.test.other', { trigger: 'chain', act: 4, place: { pick: 'march', rank: 1 } });
    const keep = card('a4.test.keep', { trigger: 'chain', act: 4, place: { pick: 'held' } });
    const s = war('rising', ['loc_yorkton'], (d) => {
      const g: Record<string, number> = { loc_lykos: 1, loc_elysium: 2, loc_agea: 90 };
      for (const [id, n] of Object.entries(g)) {
        const l = d.world.locations[id as LocId];
        if (l) l.garrison = n;
      }
    });
    const v = show(
      s,
      {
        choices: [
          { label: 'Ask where the other road goes', effects: [{ k: 'chain', event: other.id }] },
          { label: 'Dig in', effects: [{ k: 'chain', event: keep.id }] },
          {
            label: 'By the floor',
            effects: [
              {
                k: 'roll',
                stat: 'might',
                dc: 10,
                pass: [{ k: 'take', loc: 'loc_lykos', by: 'fac_sons' }],
                fail: [],
              },
            ],
          },
          { label: 'Rest', effects: [] },
        ],
      },
      'loc_lykos',
      [other, keep],
    );
    expect(v?.choices.map((c) => c.place?.location.name ?? null)).toEqual(['Elysium', null, 'Lykos', null]);
  });

  it('on the Gold side an attack sets out from the patron’s neighbour, else any other holder but the Sons', () => {
    const attack: EventDef['choices'] = [
      {
        label: 'Go in',
        effects: [{ k: 'war', op: 'start', attacker: 'patron', defender: 'fac_sons', target: 'loc_olympia' }],
      },
    ];
    const from = (s: GameState) => show(s, { choices: attack })?.choices[0]?.place?.from?.location.name;
    const s = war('gold', ['loc_olympia']);
    expect(from(s)).toBe('Agea');
    expect(from(produce(s, (d) => void (d.flags[PATRON_FLAG] = 'fac_bellona')))).toBe('Cydonia');
    expect(from(produce(s, (d) => void (d.flags[PATRON_FLAG] = 'fac_julii')))).toBe('Hellas');
    expect(from(produce(s, (d) => void (d.flags[PATRON_FLAG] = 'fac_telemanus')))).toBe('The Institute');
  });

  it('marks the change of sides and the end of the story in the real cards, and no other choice', () => {
    const reg = buildRegistry(events);
    const real = (s: GameState, event: string) =>
      cardView({ ...s, pending: { event, cast: {}, turn: s.turn, causes: [] } }, reg);
    const offer = real(war('gold', ['loc_lykos']), 'a4.spine.05_offer_gz_note');
    expect(offer?.choices.map((c) => c.joinsRising)).toEqual([false, true, true, false]);
    const morning = real(war('rising', ['loc_lykos']), 'a4.spine.01_morning_z');
    expect(morning?.choices.map((c) => c.endsStory)).toEqual([false, false, true]);
    expect(morning?.choices.some((c) => c.joinsRising)).toBe(false);
  });

  it('before Act 4 a card has no notes, whatever it does', () => {
    const s = war('gold', [], (d) => {
      d.act = 3;
      noSide(d);
    });
    const v = show(s, { act: 3, choices: [{ label: 'Go', effects: [{ k: 'take', loc: 'loc_lykos', by: 'patron' }] }] });
    expect(v?.place).toBeNull();
    expect(v?.choices[0]).toMatchObject({ place: null, endsStory: false, joinsRising: false });
  });
});

describe('results in Act 4', () => {
  it('says which places changed hands, in map order and in your side’s words', () => {
    const words = (side: 'rising' | 'gold') => {
      const before = war(side, ['loc_yorkton']);
      const after = produce(before, (d) => {
        hold(d, 'loc_elysium', 'fac_sons');
        hold(d, 'loc_yorkton', 'fac_bellona');
        hold(d, 'loc_olympia', 'fac_augustus');
      });
      return resultChanges(before, after).flatMap((c) =>
        c.k === 'place' ? [[c.location.name, c.word, c.to.name]] : [],
      );
    };
    expect(words('rising')).toEqual([
      ['Yorkton', 'lost', 'House Bellona'],
      ['Olympia', 'changed hands', 'House Augustus'],
      ['Elysium', 'taken', 'The Sons of Ares'],
    ]);
    expect(words('gold').map((w) => w[1])).toEqual(['taken back', 'changed hands', 'lost']);
  });

  it('changing sides comes first, replaces the exposure number, and uses the new side’s words', () => {
    const before = war('gold', []);
    const after = produce(before, (d) => {
      d.flags[SIDE_FLAG] = 'rising';
      d.flags[TURNED_FLAG] = true;
      d.flags[UNMASKED_FLAG] = true;
      hold(d, 'loc_lykos', 'fac_sons');
      if (d.player) {
        d.player.exposure = 0;
        d.player.command = 24;
      }
    });
    expect(resultChanges(before, after)).toMatchObject([
      { k: 'side', to: 'rising' },
      { k: 'place', word: 'taken' },
      { k: 'meter', meter: 'command', from: 40, to: 24 },
    ]);
  });

  it('the Strike’s own result is still Act 3’s, but for the secret: no places, and the news of where you are', () => {
    const after = war('rising', ['loc_lykos'], (d) => {
      d.chronicle.push(event({ type: 'battle', refs: ['loc_hellas'] }), event({ type: 'riot', refs: ['loc_agea'] }));
    });
    const before = produce(after, (d) => {
      d.act = 3;
      d.chronicle = [];
      d.flags = { [TRUST_FLAG]: 2, [PATRON_FLAG]: 'fac_augustus' };
      hold(d, 'loc_lykos', 'fac_augustus');
      if (d.player) d.player.exposure = 62;
    });
    expect(resultChanges(before, after)).toEqual([{ k: 'side', to: 'rising' }]);
    expect(meanwhile(before, after)).toMatchObject([{ place: 'Agea', entries: [{ tag: 'riot' }] }]);
  });

  it('Meanwhile covers Mars: places changing hands, then where you are, then the other fighting, four lines', () => {
    const before = war('rising', ['loc_lykos'], (d) => (d.chronicle = []));
    const after = produce(before, (d) => {
      d.chronicle.push(
        event({ type: 'battle', refs: ['loc_hellas'] }),
        event({ type: 'crackdown', refs: ['loc_olympia'] }), // not fighting, not here: not heard
        event({ type: 'battle', refs: ['loc_earth'] }), // not Mars
        event({ type: 'riot', refs: ['loc_agea'] }),
        event({ type: 'control_change', refs: ['loc_cydonia'] }),
        event({ type: 'peace', refs: ['loc_cydonia'] }),
        event({ type: 'war_declared', refs: ['loc_yorkton'] }),
      );
    });
    const [g, ...rest] = meanwhile(before, after);
    expect(rest).toEqual([]);
    expect(g?.place).toBe('Mars');
    expect(g?.entries.map((e) => e.text)).toEqual([
      'control_change at loc_cydonia',
      'riot at loc_agea',
      'battle at loc_hellas',
      'peace at loc_cydonia',
    ]);
    expect(g?.entries).toHaveLength(MEANWHILE_MAX_LINES);
    expect(g?.more).toBe(1);
  });

  it('the World dot lights when a place you have left changes hands, or the fighting there starts or stops', () => {
    const before = war('gold', ['loc_lykos'], (d) => {
      const lykos = d.world.locations.loc_lykos;
      if (d.player && lykos) d.player.left = [{ place: { ...lykos }, turn: 40, ledger: { ...d.world.ledger } }];
    });
    expect(changedTabs(before, before)).toEqual([]);
    const taken = produce(before, (d) => {
      hold(d, 'loc_lykos', 'fac_augustus');
    });
    const fought = produce(before, (d) => {
      fight(d, 'loc_lykos', 'fac_augustus');
    });
    expect(changedTabs(before, taken)).toContain('world');
    expect(changedTabs(before, fought)).toContain('world');
  });
});

describe('runSummary of Act 4', () => {
  const ended = (side: 'rising' | 'gold', sons: LocId[], fate?: Fate, mutate?: Mutate) =>
    runSummary(
      war(side, sons, (d) => {
        d.status = 'won';
        d.flags[WAR_ENDING_FLAG] = 'truce';
        if (fate) d.flags[FATE_FLAG] = fate;
        mutate?.(d);
      }),
    );

  it('counts the act, and says the side, the outcome and what the Sons held by name', () => {
    const s = ended('rising', ['loc_yorkton', 'loc_lykos', 'loc_institute']);
    expect(s.acts[2]).toEqual({ act: 3, place: 'the Court', seasons: 23 });
    expect(s.acts[3]).toEqual({ act: 4, place: 'the war for Mars', seasons: 10 });
    expect(s.act4).toMatchObject({ side: 'rising', changedSides: null, outcome: 'truce', fate: null });
    expect(s.act4?.held.map((h) => h.name)).toEqual(['The Institute', 'Lykos', 'Yorkton']);
    expect(s.exposure).toBeNull();
  });

  it('gives the season of the change of sides', () => {
    const s = ended('rising', [], 'won', (d) => {
      d.flags[TURNED_FLAG] = true;
      d.eventHistory['a4.spine.05_offer_gz_note'] = { lastFired: 55, count: 1 };
    });
    expect(s.act4?.changedSides).toBe('Winter 750');
  });

  it('keeps exposure on the Gold side until the mask comes off', () => {
    expect(ended('gold', [], 'signed').exposure).toBe(62);
    const off = ended('gold', [], 'unmasked', (d) => (d.flags[UNMASKED_FLAG] = true));
    expect(off.exposure).toBeNull();
    expect(off.act4?.fate).toBe('unmasked');
  });

  it('a game that ended before the last beat has no outcome', () => {
    const s = runSummary(war('gold', ['loc_lykos'], (d) => (d.status = 'dead')));
    expect(s.act4).toMatchObject({ side: 'gold', outcome: null });
  });

  it('stopped on the morning after: Act 3’s summary, without exposure on the rising side only', () => {
    const stop: Mutate = (d) => {
      d.status = 'won';
      d.turn = 51;
    };
    const rose = runSummary(war('rising', ['loc_lykos'], stop));
    expect(rose.act4).toBeNull();
    expect(rose.acts.map((a) => [a.act, a.seasons])).toEqual([
      [1, 12],
      [2, 15],
      [3, 23],
    ]);
    expect(rose.exposure).toBeNull();
    expect(runSummary(war('gold', ['loc_lykos'], stop)).exposure).toBe(62);
  });

  it('the knife that missed is a fact in new games, and inferred from trust 0 in saves from before Act 4', () => {
    const kept = (mutate: Mutate) =>
      runSummary(
        war('gold', [], (d) => {
          d.status = 'won';
          d.flags[TRUST_FLAG] = 0;
          mutate(d);
        }),
      ).knifeMissed;
    expect(kept(() => undefined)).toBe(false);
    expect(kept((d) => (d.flags['a3.knife_missed'] = true))).toBe(true);
    const old: Mutate = (d) => {
      d.act = 3;
      noSide(d);
    };
    expect(kept(old)).toBe(true);
    expect(
      kept((d) => {
        old(d);
        d.flags[TRUST_FLAG] = 1;
      }),
    ).toBe(false);
  });
});

it('the throne’s standard is L everywhere the game draws it', () => {
  expect(housesView(world0).find((h) => h.kind === 'throne')?.initial).toBe('L');
  const phobos = visibleWorld(world0).rumours.find((r) => r.location.id === 'loc_phobos');
  expect(phobos?.controller.mark.initial).toBe('L');
});
