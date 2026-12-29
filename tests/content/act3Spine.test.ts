// The Act 3 spine (tickets 6.2, 6.3; docs/ACT3_STORY.md): a real seed-42 game played from Lykos through the Institute
// into the Court and on to the Strike, each of the three openings (a house, the fleet, the Sons), every beat's
// fallback when the world has killed the people it names, the Sons' trust ladder, the price, the discovery, the Act 3
// confrontation and every ending of the Strike. The world effects themselves (force, garrison, war) are ticket 6.1's.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { events } from '../../src/content/events';
import { act2Ambient } from '../../src/content/events/act2/ambient';
import {
  act3Spine,
  BEAT_FROM,
  ENDING_FLAG,
  KNIFE_FLAG,
  knifeDc,
  PATRON_FLAG,
  PRICE_OBEYED,
  PRICE_REFUSED,
  STRIKE,
  strikeDc,
  TRUST_FLAG,
  TRUST_MAX,
  TRUST_START,
} from '../../src/content/events/act3/spine';
import { canonContent, lykosRed } from '../../src/content/index';
import {
  advance,
  buildRegistry,
  getPending,
  newGame,
  startGame,
  type FacId,
  type GameState,
  type NpcId,
  type PendingView,
} from '../../src/sim';
import { CONFRONT_EXPOSURE, SIDE_FLAG } from '../../src/sim/constants';
import { seasonsIntoAct } from '../../src/sim/events/conditions';

// Every card, the ambient pools included: the pools' Bearing and Cunning cards are how the player arrives in Act 3 with
// exposure to spare.
const reg = buildRegistry(events);
/** Without Act 2's pool, as the Act 2 spine test plays: the spine's own route. */
const spineReg = buildRegistry(events.filter((e) => !act2Ambient.some((a) => a.id === e.id)));
const MAX_CARDS = 400;

/** The choice script: the first enabled choice whose label matches, in this order; else the first enabled one. */
const SCRIPT: readonly RegExp[] = [
  // Act 1: join the Sons, never risk the gallows.
  /^Stand still/,
  /^Go with them/,
  /^Ask what they need/,
  // Act 2: the careful road.
  /^Tell .* you are ready/,
  /^Run through/,
  /^Kill him cleanly/,
  /^Outthink/,
  /^Back (?!.*rival)/,
  /^Shout for/,
  /^Protect them/,
  /^Stand cold/,
  /^Break in by night/,
  /^Make the sign/,
  /^Bluff/,
  /^Look to the Proctor/,
  /^Accept/,
  /^Take the Sovereign/,
  // Act 3: keep the face on.
  /^Kneel and swear/,
  /^Swear to the Sovereign/,
  /^Take your orders/,
  /^Hold the lifts/,
  /^Forge orders/,
  /^Find out/,
  /^Strike first/,
  /^Lead the assault/,
  /^Forge the insult/,
  /^Drill them/,
  /^Hang the dead/,
  /^Space an empty suit/,
  /^Have the feast moved/,
  /^Lose it in a drawer/,
  /^Let .* vouch/,
  /^Call on/,
  /^Stand on your rank/,
  /^Open the gates/,
  /^Turn your soldiers/,
];

function scripted(view: PendingView): number {
  for (const re of SCRIPT) {
    const i = view.choices.findIndex((c) => c.enabled && re.test(c.label));
    if (i >= 0) return i;
  }
  return view.choices.findIndex((c) => c.enabled);
}

interface Shown {
  event: string;
  act: number;
  intoAct: number;
}

/** Plays until Act 3 is over: the game ends, or the Strike leads on into Act 4. `at` keeps the state at the first card of each Act 3 beat (by its id up to the beat number). */
function playOut(seed: number, registry = reg): { state: GameState; shown: Shown[]; at: Map<string, GameState> } {
  let state = startGame(newGame({ seed, content: canonContent, player: lykosRed }), registry);
  const shown: Shown[] = [];
  const at = new Map<string, GameState>();
  for (let i = 0; i < MAX_CARDS && state.status === 'playing' && state.act < 4; i++) {
    const view = getPending(state, registry);
    if (view === null) throw new Error('no card waiting');
    shown.push({ event: view.event, act: state.act, intoAct: seasonsIntoAct(state) });
    const beat = /^a3\.spine\.0\d/.exec(view.event)?.[0];
    if (beat !== undefined && !at.has(beat)) at.set(beat, state);
    state = advance(state, { choice: scripted(view) }, registry);
  }
  return { state, shown, at };
}

/** Act 3 came to something: an ending, or the war of Act 4. */
const over = (s: GameState): boolean => s.status !== 'playing' || s.act === 4;

const run42 = playOut(42);

function beatState(beat: number): GameState {
  const s = run42.at.get(`a3.spine.0${String(beat)}`);
  if (!s) throw new Error(`the seed 42 run never reached Act 3 beat ${String(beat)}`);
  return s;
}

/** The state just before the beat's card was drawn, changed by `mutate`, with the card drawn now. */
function redrawn(beat: number, mutate: (d: GameState) => void): GameState {
  const before = produce(beatState(beat), (d) => {
    if (d.pending) Reflect.deleteProperty(d.eventHistory, d.pending.event);
    d.pending = null;
    d.seasonCards = 0;
    mutate(d);
  });
  return startGame(before, reg);
}
const redraw = (beat: number, mutate: (d: GameState) => void): string | undefined =>
  redrawn(beat, mutate).pending?.event;

const npcsWith = (d: GameState, ...tags: string[]): NpcId[] =>
  (Object.keys(d.npcs) as NpcId[]).filter((id) => {
    const n = d.npcs[id];
    return n?.alive === true && tags.every((t) => n.tags.includes(t));
  });
const killAll = (d: GameState, ...tags: string[]): void => {
  for (const id of npcsWith(d, ...tags)) {
    const n = d.npcs[id];
    if (n) n.alive = false;
  }
};
const kill = (d: GameState, id: NpcId): void => {
  const n = d.npcs[id];
  if (n) n.alive = false;
};
const placed =
  (v: string) =>
  (d: GameState): void => {
    d.flags['a2.placed'] = v;
  };
const patron =
  (v: string, trust: number = TRUST_START.gold) =>
  (d: GameState): void => {
    d.flags[PATRON_FLAG] = v;
    d.flags[TRUST_FLAG] = trust;
  };
/** The patron, with every war it is fighting ended (the seed 42 history may have it at war by then). */
const atPeace =
  (fac: string) =>
  (d: GameState): void => {
    patron(fac)(d);
    d.world.conflicts = d.world.conflicts.filter((c) => c.attacker !== fac && c.defender !== fac);
  };
/** Takes the first enabled choice whose label matches. */
const choose = (s: GameState, re: RegExp): GameState => {
  const i = getPending(s, reg)?.choices.findIndex((c) => c.enabled && re.test(c.label)) ?? -1;
  expect(i).toBeGreaterThanOrEqual(0);
  return advance(s, { choice: i }, reg);
};

describe('the Act 3 spine, played', () => {
  it('seed 42: a scripted game goes from Lykos through the Institute into Act 3, and through the Strike', () => {
    const { state, shown } = run42;
    const placement = shown.findIndex((s) => s.event.startsWith('a2.spine.07_placement'));
    expect(placement).toBeGreaterThan(0);
    expect(shown[placement + 1]?.act).toBe(3);
    expect(over(state)).toBe(true);
    expect(state.act).toBe(['rising', 'gold'].includes(String(state.flags[ENDING_FLAG])) ? 4 : 3);
    expect(state.lastResult?.event).toMatch(/^a3\.spine\.07_strike/);
    expect(['rising', 'gold', 'fallen', 'knifed']).toContain(state.flags[ENDING_FLAG]);
    expect(state.flags[PATRON_FLAG]).toBeDefined();
  });

  it('fires the seven beats in order, each at or after its season of the act', () => {
    const a3 = run42.shown.filter((s) => /^a3\.spine\.0\d/.test(s.event));
    const order = a3.map((s) => Number(/^a3\.spine\.0(\d)/.exec(s.event)?.[1]));
    expect(order).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const from = [
      BEAT_FROM.oath,
      BEAT_FROM.command,
      BEAT_FROM.court,
      BEAT_FROM.war,
      BEAT_FROM.price,
      BEAT_FROM.discovery,
      BEAT_FROM.strike,
    ];
    a3.forEach((s, i) => {
      expect(s.act).toBe(3);
      expect(s.intoAct).toBeGreaterThanOrEqual(from[i] ?? 0);
    });
  });

  it('starts counting Act 3 at the Placement, and lasts 10 to 14 seasons', () => {
    const last = run42.shown.at(-1);
    expect(last?.event).toMatch(/^a3\.spine\.07_strike/);
    expect(last?.intoAct).toBeGreaterThanOrEqual(10);
    expect(last?.intoAct).toBeLessThanOrEqual(14);
  });

  it.each([1, 2, 3, 7, 11, 42])('seed %i: Act 3 never stalls, and always ends', (seed) => {
    const { state, shown } = seed === 42 ? run42 : playOut(seed);
    expect(over(state)).toBe(true);
    if (state.act >= 3) {
      expect(shown.some((s) => s.event.startsWith('a3.spine.01_oath'))).toBe(true);
      // Act 3 ends only at the Strike, by exposure, or by health or morale. Nobody has won yet.
      expect(state.status).not.toBe('won');
      if (state.act === 4) expect(state.lastResult?.event).toMatch(/^a3\.spine\.07_strike/);
      if (state.lastResult?.event.startsWith('a3.spine.07_strike')) expect(state.flags[ENDING_FLAG]).toBeDefined();
    }
  });

  it('seed 42 on the spine alone: Act 3 begins, and still ends', () => {
    const { state, shown } = playOut(42, spineReg);
    expect(shown.some((s) => s.event.startsWith('a3.spine.01_oath'))).toBe(true);
    expect(over(state)).toBe(true);
  });
});

describe('beat 1: three openings', () => {
  const HOUSES: [FacId, string, string][] = [
    ['fac_augustus', 'a', 'loc_agea'],
    ['fac_bellona', 'b', 'loc_olympia'],
    ['fac_telemanus', 'c', 'loc_agea'],
    ['fac_julii', 'd', 'loc_agea'],
  ];

  it.each(HOUSES)('placed with %s: its head takes the oath, and the house is the patron', (fac, letter, seat) => {
    const key = fac.replace('fac_', '');
    const s = redrawn(1, (d) => {
      placed(fac)(d);
      // Whoever leads the house now, alive (the world may have killed the canon head by this season), and so is every
      // grown Gold of it who could speak for it (the seed 42 history can leave only students and kin standing).
      const leader = d.world.factions[fac]?.leader;
      const n = leader ? d.npcs[leader] : undefined;
      if (n) n.alive = true;
      for (const g of Object.values(d.npcs)) {
        const speaks = !['542nd-class', 'kin', 'born'].some((t) => g.tags.includes(t));
        if (g.faction === fac && g.color === 'gold' && speaks) g.alive = true;
      }
    });
    expect(s.pending?.event).toBe(`a3.spine.01_oath_${letter}1_${key}_lord`);
    const lord = s.pending?.cast.lord;
    expect(lord && s.npcs[lord]?.faction).toBe(fac);
    const after = choose(s, /^Swear, and ask/);
    expect(after.act).toBe(3);
    expect(after.flags[PATRON_FLAG]).toBe(fac);
    expect(after.flags[TRUST_FLAG]).toBe(TRUST_START.gold);
    expect(after.flags['a3.beat1']).toBe(true);
    expect(after.player?.location).toBe(seat);
    expect(lord && after.npcs[lord]?.tags).toContain('a3-patron');
    expect(after.player?.command ?? 0).toBeGreaterThan(0);
  });

  it('placed with Augustus, its grown Golds all dead: a steward takes the oath', () => {
    expect(
      redraw(1, (d) => {
        placed('fac_augustus')(d);
        for (const id of Object.keys(d.npcs) as NpcId[]) {
          if (d.npcs[id]?.faction === 'fac_augustus' && !d.npcs[id].tags.includes('542nd-class')) kill(d, id);
        }
      }),
    ).toBe('a3.spine.01_oath_a2_augustus');
  });

  it('placed with a house that has since fallen: the fleet takes the orphan', () => {
    const s = redrawn(1, (d) => {
      placed('fac_julii')(d);
      const f = d.world.factions.fac_julii;
      if (f) f.alive = false;
    });
    expect(s.pending?.event).toBe('a3.spine.01_oath_z_orphaned');
    expect(choose(s, /^Swear to the Sovereign/).flags[PATRON_FLAG]).toBe('fac_sovereign');
  });

  it('placed in the fleet: a Grimmus officer, else a tired captain; the Sovereign is the patron', () => {
    const s = redrawn(1, placed('fleet'));
    expect(s.pending?.event).toBe('a3.spine.01_oath_e1_fleet_legate');
    const after = choose(s, /^Swear, then go below/);
    expect(after.flags[PATRON_FLAG]).toBe('fac_sovereign');
    expect(after.player?.location).toBe('loc_phobos');
    expect(
      redraw(1, (d) => {
        placed('fleet')(d);
        kill(d, 'npc_magnus');
        kill(d, 'npc_aja');
      }),
    ).toBe('a3.spine.01_oath_e2_fleet');
  });

  it('pulled out by the Sons: Ares, else Dancer, else what is left of the cell; the Sons are the patron', () => {
    const s = redrawn(1, placed('sons'));
    expect(s.pending?.event).toBe('a3.spine.01_oath_f1_sons_ares');
    const after = choose(s, /^Take your orders/);
    expect(after.flags[PATRON_FLAG]).toBe('sons');
    expect(after.flags[TRUST_FLAG]).toBe(TRUST_START.sons);
    expect(after.player?.location).toBe('loc_yorkton');
    expect(choose(s, /^Demand a say/).flags[TRUST_FLAG]).toBe(TRUST_START.gold);
    const noAres = (d: GameState): void => {
      placed('sons')(d);
      killAll(d, 'ares');
    };
    expect(redraw(1, noAres)).toBe('a3.spine.01_oath_f2_sons_dancer');
    expect(
      redraw(1, (d) => {
        noAres(d);
        killAll(d, 'sons-leader');
      }),
    ).toBe('a3.spine.01_oath_f3_sons');
  });

  it('a Red-instinct oath still swears you in, and is written down', () => {
    const s = redrawn(1, placed('fac_bellona'));
    const before = s.player?.exposure ?? 0;
    const after = choose(s, /miners’ oath/);
    expect(after.flags[PATRON_FLAG]).toBe('fac_bellona');
    expect(after.chronicle.some((e) => /swore an oath to House Bellona/.test(e.text))).toBe(true);
    expect(before).toBeLessThan(100);
  });
});

describe('beat 2: first command', () => {
  it('a house or the fleet: the riot, with a Gray sergeant, else alone', () => {
    expect(redraw(2, patron('fac_augustus'))).toBe(`a3.spine.02_command_c_sergeant`);
    expect(
      redraw(2, (d) => {
        patron('fac_sovereign')(d);
        killAll(d, 'garrison');
      }),
    ).toBe(`a3.spine.02_command_z`);
  });

  it('the Sons: the raid, with a cell fighter, else with whoever is left', () => {
    const rung = TRUST_START.sons;
    expect(redraw(2, patron('sons', rung))).toBe(`a3.spine.02_command_a_sons_fighter`);
    expect(
      redraw(2, (d) => {
        patron('sons', rung)(d);
        killAll(d, 'sons-cell');
      }),
    ).toBe(`a3.spine.02_command_b_sons`);
  });

  it('the Sons’ trust is a ladder: an order against the lowColors steps it down, mercy steps it up', () => {
    const s = redrawn(2, patron('fac_augustus', 2));
    expect(choose(s, /^Clear the barricades/).flags[TRUST_FLAG]).toBe(1);
    expect(choose(s, /^Walk in alone/).flags[TRUST_FLAG]).toBe(3);
    expect(choose(s, /^Hold the lifts/).flags[TRUST_FLAG]).toBe(2);
    const bottom = redrawn(2, patron('fac_augustus', 0));
    expect(choose(bottom, /^Clear the barricades/).flags[TRUST_FLAG]).toBe(0);
    const top = redrawn(2, patron('fac_augustus', TRUST_MAX));
    expect(choose(top, /^Walk in alone/).flags[TRUST_FLAG]).toBe(TRUST_MAX);
  });

  it('the sergeant becomes the lieutenant, whatever the order', () => {
    const s = redrawn(2, patron('fac_augustus'));
    const lt = s.pending?.cast.lieutenant;
    expect(lt).toBeDefined();
    expect(lt && choose(s, /^Hold the lifts/).npcs[lt]?.tags).toContain('a3-lieutenant');
  });
});

describe('beat 3: the court', () => {
  it('the Act 2 rival and friend, else the Jackal and Mustang; alone; and an empty feast', () => {
    const tagged = (d: GameState, id: NpcId, t: string): void => {
      killAll(d, t);
      const n = d.npcs[id];
      if (n) {
        n.alive = true;
        n.tags.push(t);
      }
    };
    const both = (d: GameState): void => {
      tagged(d, 'npc_cassius', 'a2-rival');
      tagged(d, 'npc_roque', 'a2-friend');
      tagged(d, 'npc_adrius', 'jackal');
      tagged(d, 'npc_virginia', 'mustang');
    };
    expect(redraw(3, both)).toBe('a3.spine.03_court_a_pair');
    expect(
      redraw(3, (d) => {
        both(d);
        killAll(d, 'a2-friend');
      }),
    ).toBe('a3.spine.03_court_b_pair');
    expect(
      redraw(3, (d) => {
        both(d);
        killAll(d, 'a2-rival');
      }),
    ).toBe('a3.spine.03_court_c_pair');
    const nobody = (d: GameState): void => {
      killAll(d, 'a2-rival');
      killAll(d, 'jackal');
      killAll(d, 'a2-friend');
      killAll(d, 'mustang');
    };
    expect(redraw(3, nobody)).toBe('a3.spine.03_court_z');
    expect(
      redraw(3, (d) => {
        nobody(d);
        tagged(d, 'npc_cassius', 'a2-rival');
      }),
    ).toBe('a3.spine.03_court_e_rival');
    expect(
      redraw(3, (d) => {
        nobody(d);
        tagged(d, 'npc_roque', 'a2-friend');
      }),
    ).toBe('a3.spine.03_court_g_friend');
  });

  it('marks the court rival and friend for the beats to come', () => {
    const s = redrawn(3, (d) => {
      d.flags[TRUST_FLAG] = TRUST_START.gold;
    });
    const { rival, friend } = s.pending?.cast ?? {};
    const after = choose(s, /^Thank the Pink/);
    if (rival) expect(after.npcs[rival]?.tags).toContain('a3-rival');
    if (friend) expect(after.npcs[friend]?.tags).toContain('a3-friend');
    expect(after.player?.exposure).toBeGreaterThan(0);
    expect(after.flags['a3.beat3']).toBe(true);
  });
});

describe('beat 4: a war you are sent to', () => {
  it.each([
    ['fac_augustus', 'augustus'],
    ['fac_bellona', 'bellona'],
    ['fac_telemanus', 'telemanus'],
    ['fac_julii', 'julii'],
    ['fac_sovereign', 'sovereign'],
  ])('a patron at peace (%s) starts a war of its own', (fac, key) => {
    expect(redraw(4, atPeace(fac))).toBe(`a3.spine.04_war_c_start_${key}`);
  });

  it('the Sons set two houses at war; a fallen patron leaves a quiet front', () => {
    expect(redraw(4, patron('sons', 1))).toBe('a3.spine.04_war_a_sons');
    expect(
      redraw(4, (d) => {
        patron('fac_julii')(d);
        const f = d.world.factions.fac_julii;
        if (f) f.alive = false;
      }),
    ).toBe('a3.spine.04_war_z_quiet');
  });

  it('refusing Ares steps the ladder down; a war that burns lowColor mines too', () => {
    const sons = redrawn(4, patron('sons', TRUST_START.sons));
    expect(choose(sons, /^Refuse/).flags[TRUST_FLAG]).toBe(TRUST_START.sons - 1);
    const war = act3Spine.find((e) => e.id === 'a3.spine.04_war_b_at_war');
    const burn = war?.choices.find((c) => /^Burn the enemy’s mines/.test(c.label));
    expect(burn?.effects).toContainEqual({ k: 'bump', flag: TRUST_FLAG, d: -1, min: 0, max: TRUST_MAX });
    const slip = war?.choices.find((c) => /^Let the enemy slip away/.test(c.label));
    expect(slip?.requires).toContainEqual({ k: 'flag', flag: TRUST_FLAG, op: '>=', v: 2 });
  });

  it('beat 4 sets its flag and the act goes on', () => {
    const s = redrawn(4, atPeace('fac_augustus'));
    const after = choose(s, /^Counsel raids/);
    expect(after.flags['a3.beat4']).toBe(true);
    expect(after.status).toBe('playing');
  });
});

/** Every stat at v: 20 passes every roll in the spine, 0 fails every dc above 10. */
const stats =
  (v: number) =>
  (d: GameState): void => {
    if (d.player) d.player.stats = { might: v, cunning: v, bearing: v, lore: v };
  };
const both =
  (...fs: ((d: GameState) => void)[]) =>
  (d: GameState): void => {
    for (const f of fs) f(d);
  };
const lykosOf = (s: GameState) => s.world.locations.loc_lykos;

describe('beat 5: the price', () => {
  it.each([
    ['sons', 'a_sons'],
    ['fac_augustus', 'b_augustus'],
    ['fac_bellona', 'c_bellona'],
    ['fac_telemanus', 'd_telemanus'],
    ['fac_julii', 'e_julii'],
    ['fac_sovereign', 'f_fleet'],
  ])('a patron (%s) asks its own price', (who, id) => {
    expect(redraw(5, patron(who, who === 'sons' ? TRUST_START.sons : TRUST_START.gold))).toBe(
      `a3.spine.05_price_${id}`,
    );
  });

  it('a fallen patron leaves the Board’s quota', () => {
    expect(
      redraw(5, (d) => {
        patron('fac_julii')(d);
        const f = d.world.factions.fac_julii;
        if (f) f.alive = false;
      }),
    ).toBe('a3.spine.05_price_z_board');
  });

  it('obeying a house costs morale and a rung, wins its favour, and moves Lykos', () => {
    // Lykos starts calm, so the order's rise isn't hidden by a history that already pinned it at the cap.
    const s = redrawn(5, (d) => {
      patron('fac_augustus', 2)(d);
      const l = d.world.locations.loc_lykos;
      if (l) l.oppression = 40;
    });
    const after = choose(s, /^Sign the order/);
    expect(after.flags[TRUST_FLAG]).toBe(1);
    expect(after.flags['a3.beat5']).toBe(true);
    expect(after.player?.reputation.fac_augustus).toBe((s.player?.reputation.fac_augustus ?? 0) + PRICE_OBEYED.rep);
    expect(after.player?.morale).toBeLessThan(s.player?.morale ?? 0);
    // The season ticks after the card, so measure against the same season with the order refused.
    const refused = choose(s, /^Refuse/);
    expect(lykosOf(after)?.oppression).toBeGreaterThan(lykosOf(refused)?.oppression ?? 0);
    expect(after.chronicle.some((e) => /hanged in the common at Lykos/.test(e.text))).toBe(true);
  });

  it('refusing a house costs reputation: a little if done well, more if not', () => {
    const repOf = (x: GameState): number => x.player?.reputation.fac_bellona ?? 0;
    const well = redrawn(5, both(patron('fac_bellona'), stats(20)));
    expect(repOf(choose(well, /^Refuse/))).toBe(repOf(well) + PRICE_REFUSED.graceful);
    const badly = redrawn(5, both(patron('fac_bellona'), stats(0)));
    expect(repOf(choose(badly, /^Refuse/))).toBe(repOf(badly) + PRICE_REFUSED.clumsy);
    expect(choose(well, /^Refuse/).flags[TRUST_FLAG]).toBe(TRUST_START.gold + 1);
  });

  it('the fleet’s price, obeyed, hardens the ship; its trick can fail', () => {
    const s = redrawn(5, both(patron('fac_sovereign'), stats(0)));
    expect(choose(s, /^Give the word/).player?.reputation.fac_sovereign).toBe(
      (s.player?.reputation.fac_sovereign ?? 0) + PRICE_OBEYED.rep,
    );
    expect(choose(s, /^Space an empty suit/).player?.exposure).toBeGreaterThan(s.player?.exposure ?? 0);
  });

  it('Ares’s price: refusing it costs the Sons’ trust; letting it happen keeps it and burns the place', () => {
    const s = redrawn(5, patron('sons', 2));
    expect(choose(s, /^Refuse/).flags[TRUST_FLAG]).toBe(1);
    const obeyed = choose(s, /^Let it happen/);
    expect(obeyed.flags[TRUST_FLAG]).toBe(3);
    expect(obeyed.player?.morale).toBeLessThan(s.player?.morale ?? 0);
    const place = s.player?.location;
    expect(place && obeyed.world.locations[place]?.unrest).toBeGreaterThan(
      (place && s.world.locations[place]?.unrest) ?? 0,
    );
  });
});

describe('beat 6: discovery', () => {
  /** Nobody keeps the secret any more, unless `keep` names someone. */
  const keepers =
    (keep: NpcId | null, tagged = 'a2-keeper') =>
    (d: GameState): void => {
      for (const id of Object.keys(d.npcs) as NpcId[]) {
        const n = d.npcs[id];
        if (n) n.knowsSecret = false;
      }
      if (keep === null) return;
      const n = d.npcs[keep];
      if (n) {
        n.alive = true;
        n.knowsSecret = true;
        n.opinionOfPlayer = 80;
        if (!n.tags.includes(tagged)) n.tags.push(tagged);
      }
    };
  const rival = (d: GameState): void => {
    killAll(d, 'a3-rival');
    const n = d.npcs.npc_cassius;
    if (n) {
      n.alive = true;
      n.tags.push('a3-rival');
    }
  };

  it('the court rival with a keeper: four answers, one of them the keeper’s word', () => {
    const s = redrawn(6, both(rival, keepers('npc_roque')));
    expect(s.pending?.event).toBe('a3.spine.06_discovery_a_rival_keeper');
    expect(s.pending?.cast.watcher).toBe('npc_cassius');
    const after = choose(s, /vouch/);
    expect(after.player?.exposure).toBeLessThan(s.player?.exposure ?? 0);
    expect(after.flags['a3.beat6']).toBe(true);
  });

  it('Ares can be the keeper; else the rival alone; else a Gold of the court; else a rumour', () => {
    const ares = (Object.keys(beatState(6).npcs) as NpcId[]).find((id) => beatState(6).npcs[id]?.tags.includes('ares'));
    expect(ares).toBeDefined();
    if (ares) expect(redraw(6, both(rival, keepers(ares, 'ares')))).toBe('a3.spine.06_discovery_b_rival_ares');
    expect(redraw(6, both(rival, keepers(null)))).toBe('a3.spine.06_discovery_d_rival');
    const noRival = (d: GameState): void => {
      killAll(d, 'a3-rival');
    };
    expect(redraw(6, both(noRival, keepers(null)))).toBe('a3.spine.06_discovery_h_gold');
    expect(
      redraw(6, (d) => {
        noRival(d);
        keepers(null)(d);
        killAll(d, 'filler');
      }),
    ).toBe('a3.spine.06_discovery_z_rumour');
  });

  it('a keeper who does not like you enough does not vouch', () => {
    expect(
      redraw(6, (d) => {
        rival(d);
        keepers('npc_roque')(d);
        const n = d.npcs.npc_roque;
        if (n) n.opinionOfPlayer = 10;
      }),
    ).toBe('a3.spine.06_discovery_d_rival');
  });

  it('ending it kills the watcher', () => {
    const s = redrawn(6, both(rival, keepers(null), stats(20)));
    expect(choose(s, /^End it/).npcs.npc_cassius?.alive).toBe(false);
  });
});

describe('the Act 3 confrontation', () => {
  /** Beat 6 with the player one failed bluff from the top, and a keeper (or nobody) who knows. */
  const confronted = (mutate: (d: GameState) => void = () => undefined): GameState => {
    const s = redrawn(6, (d) => {
      for (const id of Object.keys(d.npcs) as NpcId[]) {
        const n = d.npcs[id];
        if (n) n.knowsSecret = false;
      }
      if (d.player) d.player.exposure = 95;
      stats(1)(d);
      mutate(d);
    });
    return choose(s, /^Bluff/);
  };
  const withKeeper = (d: GameState): void => {
    const n = d.npcs.npc_roque;
    if (n) {
      n.alive = true;
      n.knowsSecret = true;
      n.opinionOfPlayer = 90;
      n.tags.push('a2-keeper');
    }
  };

  it('comes at exposure 100 in Act 3 instead of the end', () => {
    const s = confronted();
    expect(s.act).toBe(3);
    expect(s.status).toBe('playing');
    expect(s.player?.exposure).toBe(CONFRONT_EXPOSURE);
    expect(s.pending?.event).toBe('a3.spine.confront_z');
  });

  it('failed, ends the game as exposed', () => {
    const after = choose(confronted(), /^Stand on your rank/);
    expect(after.status).toBe('exposed');
  });

  it('passed, drops exposure below the top and the act goes on', () => {
    const s = confronted();
    const lucky = produce(s, stats(20));
    const after = choose(lucky, /^Name the accuser/);
    expect(after.status).toBe('playing');
    expect(after.player?.exposure).toBeLessThan(CONFRONT_EXPOSURE);
  });

  it('a keeper saves you once; the next time only the rolls are left', () => {
    const s = confronted(withKeeper);
    expect(s.pending?.event).toBe('a3.spine.confront_a_keeper');
    const saved = choose(s, /^Call on/);
    expect(saved.status).toBe('playing');
    expect(saved.flags['a3.keeper_saved']).toBe(true);
    expect(saved.player?.exposure).toBeLessThan(CONFRONT_EXPOSURE);
    const again = confronted((d) => {
      withKeeper(d);
      d.flags['a3.keeper_saved'] = true;
    });
    expect(again.pending?.event).toBe('a3.spine.confront_z');
  });
});

describe('beat 7: the Strike', () => {
  /** The Strike's inputs: command, the Sons' trust rung, and a world that is ripe (Lykos in revolt-level unrest) or quiet. */
  const at =
    (command: number, rung: number, ripe: boolean) =>
    (d: GameState): void => {
      if (d.player) d.player.command = command;
      d.flags[TRUST_FLAG] = rung;
      const sons = d.world.factions.fac_sons;
      if (sons) sons.alive = true;
      d.world.lieRevealed = false;
      d.chronicle = d.chronicle.filter((e) => e.type !== 'revolt');
      const l = d.world.locations.loc_lykos;
      if (l) l.unrest = ripe ? STRIKE.lykosUnrest : 0;
    };
  const dcOf = (s: GameState): number[] => {
    const def = act3Spine.find((e) => e.id === s.pending?.event);
    return (def?.choices ?? []).flatMap((c) => c.effects.flatMap((e) => (e.k === 'roll' ? [e.dc] : [])));
  };

  it.each([
    [60, 3, true, 'high', 'sworn'],
    [30, 1, false, 'mid', 'trusted'],
    [0, 0, true, 'low', 'alone'],
    [10, 2, false, 'low', 'sworn'],
  ] as const)(
    'command %i, trust %i, ripe %s: the %s/%s card, its dc from all three',
    (cmd, rung, ripe, band, trust) => {
      const s = redrawn(7, at(cmd, rung, ripe));
      expect(s.pending?.event).toBe(`a3.spine.07_strike_${band}_${trust}_${ripe ? 'ripe' : 'quiet'}`);
      const strikes = dcOf(s).slice(0, trust === 'alone' ? 2 : 3);
      expect(strikes.every((dc) => dc === strikeDc(band, trust, ripe))).toBe(true);
    },
  );

  it('more command, more trust and a ripe world all make the Strike easier', () => {
    expect(strikeDc('high', 'sworn', true)).toBeLessThan(strikeDc('mid', 'sworn', true));
    expect(strikeDc('mid', 'sworn', false)).toBeLessThan(strikeDc('mid', 'trusted', false));
    expect(strikeDc('mid', 'trusted', true)).toBeLessThan(strikeDc('mid', 'trusted', false));
    expect(strikeDc('low', 'alone', false)).toBeLessThanOrEqual(STRIKE.max);
  });

  it('with the Sons fallen, even their sworn agent strikes alone', () => {
    expect(
      redraw(7, (d) => {
        at(60, 3, false)(d);
        const sons = d.world.factions.fac_sons;
        if (sons) sons.alive = false;
      }),
    ).toBe('a3.spine.07_strike_high_alone_quiet');
  });

  describe.each([/^Turn your soldiers/, /^Open the gates/, /^Broadcast the truth/])('striking: %s', (way) => {
    it('succeeds: the rising begins, the war of Act 4 with it, and the world moves', () => {
      const s = redrawn(7, both(at(0, 1, false), stats(20)));
      const after = choose(s, way);
      expect(after.status).toBe('playing');
      expect(after.act).toBe(4);
      expect(after.flags[SIDE_FLAG]).toBe('rising');
      expect(after.world.rising).toBeDefined();
      expect(after.flags[ENDING_FLAG]).toBe('rising');
      expect(after.flags['a3.beat7']).toBe(true);
      expect(lykosOf(after)?.unrest).toBeGreaterThan(lykosOf(s)?.unrest ?? 0);
      expect(after.world.factions.fac_sons?.reserve).toBeGreaterThan(s.world.factions.fac_sons?.reserve ?? 0);
    });

    it('fails: death, and the reprisal falls on Lykos', () => {
      const s = redrawn(7, both(at(0, 1, false), stats(0)));
      const after = choose(s, way);
      expect(after.status).toBe('dead');
      expect(after.flags[ENDING_FLAG]).toBe('fallen');
      expect(lykosOf(after)?.oppression).toBeGreaterThan(lykosOf(s)?.oppression ?? 0);
    });
  });

  it('keeping your power puts you on the Gold side of the war', () => {
    const after = choose(redrawn(7, at(30, 2, false)), /^Keep the power you built$/);
    expect(after.status).toBe('playing');
    expect(after.act).toBe(4);
    expect(after.flags[ENDING_FLAG]).toBe('gold');
    expect(after.flags[SIDE_FLAG]).toBe('gold');
    expect(after.world.rising).toBeDefined();
    expect(after.lastResult?.texts.join(' ')).toMatch(/Lykos/);
  });

  it('with the Sons’ trust gone, they come for you: no gates, and keeping your power is a roll', () => {
    const s = redrawn(7, at(0, 0, false));
    const labels = getPending(s, reg)?.choices.map((c) => c.label) ?? [];
    expect(labels.some((l) => /^Open the gates/.test(l))).toBe(false);
    expect(dcOf(s).at(-1)).toBe(knifeDc('low'));
    const survived = choose(produce(s, stats(20)), /Sons’ knife/);
    expect(survived.status).toBe('playing');
    expect(survived.act).toBe(4);
    expect(survived.flags[ENDING_FLAG]).toBe('gold');
    expect(survived.flags[KNIFE_FLAG]).toBe(true);
    const killed = choose(produce(s, stats(0)), /Sons’ knife/);
    expect(killed.status).toBe('dead');
    expect(killed.flags[ENDING_FLAG]).toBe('knifed');
  });
});

describe('the cards', () => {
  it('every Act 3 spine card is Act 3; the beats are unique, only the confrontation is triggered', () => {
    expect(act3Spine.every((e) => e.act === 3 && e.kind === 'spine')).toBe(true);
    const triggered = act3Spine.filter((e) => e.trigger !== undefined);
    expect(triggered.map((e) => e.id).every((id) => id.startsWith('a3.spine.confront_'))).toBe(true);
    expect(triggered.every((e) => e.trigger === 'confrontation')).toBe(true);
    expect(act3Spine.filter((e) => e.trigger === undefined).every((e) => e.unique === true)).toBe(true);
    expect(act3Spine.some((e) => e.id === 'a3.spine.continued')).toBe(false);
  });

  it('Act 2’s confrontation is Act 2 only, so it can never come in Act 3', () => {
    expect(events.find((e) => e.id === 'a2.spine.06_confrontation')?.act).toBe(2);
  });

  it('every Red-instinct choice raises exposure', () => {
    const red = act3Spine.flatMap((e) => e.choices.filter((c) => c.tags?.includes('redInstinct')));
    expect(red.length).toBeGreaterThanOrEqual(5);
    for (const c of red) {
      expect(c.effects.some((e) => e.k === 'player' && e.field === 'exposure' && e.d > 0)).toBe(true);
    }
  });
});
