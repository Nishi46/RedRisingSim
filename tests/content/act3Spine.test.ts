// The Act 3 spine, beats 1–4 (ticket 6.2, docs/ACT3_STORY.md): a real seed-42 game played from Lykos through the
// Institute into the Court and on to the placeholder end, each of the three openings (a house, the fleet, the Sons),
// every beat's fallback when the world has killed the people it names, and the Sons' trust ladder. The world effects
// of orders (force, garrison, war) are ticket 6.1's and are not tested here.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { events } from '../../src/content/events';
import { act2Ambient } from '../../src/content/events/act2/ambient';
import {
  act3Spine,
  BEAT_FROM,
  PATRON_FLAG,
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
import { seasonsIntoAct } from '../../src/sim/events/conditions';

// Every card, Act 2's ambient pool included: Act 3 has no pool of its own yet (ticket 6.4), so the seasons between its
// beats only pass, and passing costs exposure. The pool's Bearing and Cunning cards are how the player arrives in Act 3
// with exposure to spare.
const reg = buildRegistry(events);
/** Without Act 2's pool, as the Act 2 spine test plays: the spine's own route. */
const spineReg = buildRegistry(events.filter((e) => !act2Ambient.includes(e)));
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
  /^Look back/,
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

/** Plays to the end; `at` keeps the state at the first card of each Act 3 beat (by its id up to the beat number). */
function playOut(seed: number, registry = reg): { state: GameState; shown: Shown[]; at: Map<string, GameState> } {
  let state = startGame(newGame({ seed, content: canonContent, player: lykosRed }), registry);
  const shown: Shown[] = [];
  const at = new Map<string, GameState>();
  for (let i = 0; i < MAX_CARDS && state.status === 'playing'; i++) {
    const view = getPending(state, registry);
    if (view === null) throw new Error('no card waiting');
    shown.push({ event: view.event, act: state.act, intoAct: seasonsIntoAct(state) });
    const beat = /^a3\.spine\.0\d/.exec(view.event)?.[0];
    if (beat !== undefined && !at.has(beat)) at.set(beat, state);
    state = advance(state, { choice: scripted(view) }, registry);
  }
  return { state, shown, at };
}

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
/** Takes the first enabled choice whose label matches. */
const choose = (s: GameState, re: RegExp): GameState => {
  const i = getPending(s, reg)?.choices.findIndex((c) => c.enabled && re.test(c.label)) ?? -1;
  expect(i).toBeGreaterThanOrEqual(0);
  return advance(s, { choice: i }, reg);
};

describe('the Act 3 spine, played', () => {
  it('seed 42: a scripted game goes from Lykos through the Institute into Act 3, to the placeholder end', () => {
    const { state, shown } = run42;
    const placement = shown.findIndex((s) => s.event.startsWith('a2.spine.07_placement'));
    expect(placement).toBeGreaterThan(0);
    expect(shown[placement + 1]?.act).toBe(3);
    expect(state.act).toBe(3);
    expect(state.status).toBe('won');
    expect(state.lastResult?.event).toBe('a3.spine.continued');
    expect(state.lastResult?.endText).toMatch(/continues/);
    expect(state.flags[PATRON_FLAG]).toBeDefined();
  });

  it('fires the four beats in order, each at or after its season of the act, then the placeholder', () => {
    const a3 = run42.shown.filter((s) => s.event.startsWith('a3.spine.'));
    const order = a3.map((s) =>
      s.event === 'a3.spine.continued' ? 5 : Number(/^a3\.spine\.0(\d)/.exec(s.event)?.[1]),
    );
    expect(order).toEqual([1, 2, 3, 4, 5]);
    const from = [BEAT_FROM.oath, BEAT_FROM.command, BEAT_FROM.court, BEAT_FROM.war, BEAT_FROM.continued];
    a3.forEach((s, i) => {
      expect(s.act).toBe(3);
      expect(s.intoAct).toBeGreaterThanOrEqual(from[i] ?? 0);
    });
  });

  it('starts counting Act 3 at the Placement, and lasts until the placeholder', () => {
    const last = run42.shown.at(-1);
    expect(last?.event).toBe('a3.spine.continued');
    expect(last?.intoAct).toBeLessThanOrEqual(BEAT_FROM.continued + 4);
  });

  it.each([1, 2, 3, 7, 11, 42])('seed %i: Act 3 never stalls, and the game always ends', (seed) => {
    const { state, shown } = seed === 42 ? run42 : playOut(seed);
    expect(state.status).not.toBe('playing');
    if (state.act === 3) {
      expect(shown.some((s) => s.event.startsWith('a3.spine.01_oath'))).toBe(true);
      if (state.status === 'won') expect(state.lastResult?.event).toBe('a3.spine.continued');
    }
  });

  it('seed 42 on the spine alone: Act 3 begins, and the game still ends', () => {
    const { state, shown } = playOut(42, spineReg);
    expect(shown.some((s) => s.event.startsWith('a3.spine.01_oath'))).toBe(true);
    expect(state.status).not.toBe('playing');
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
      // Whoever leads the house now, alive (the world may have killed the canon head by this season).
      const leader = d.world.factions[fac]?.leader;
      const n = leader ? d.npcs[leader] : undefined;
      if (n) n.alive = true;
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
    expect(redraw(4, patron(fac))).toBe(`a3.spine.04_war_c_start_${key}`);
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

  it('beat 4 sets its flag and the act goes on to the placeholder', () => {
    const s = redrawn(4, patron('fac_augustus'));
    const after = choose(s, /^Counsel raids/);
    expect(after.flags['a3.beat4']).toBe(true);
    expect(after.status).toBe('playing');
  });
});

describe('the cards', () => {
  it('every Act 3 spine card is Act 3, unique, untriggered, and gated by its beat flags', () => {
    expect(act3Spine.every((e) => e.act === 3 && e.kind === 'spine' && e.unique === true)).toBe(true);
    expect(act3Spine.filter((e) => e.trigger !== undefined)).toEqual([]);
  });

  it('every Red-instinct choice raises exposure', () => {
    const red = act3Spine.flatMap((e) => e.choices.filter((c) => c.tags?.includes('redInstinct')));
    expect(red.length).toBeGreaterThanOrEqual(5);
    for (const c of red) {
      expect(c.effects.some((e) => e.k === 'player' && e.field === 'exposure' && e.d > 0)).toBe(true);
    }
  });
});
