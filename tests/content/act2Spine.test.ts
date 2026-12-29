// The Act 2 spine (ticket 5.3, docs/ACT2_STORY.md): a real seed-42 game played from Lykos through the Carving and the
// Institute to Placement (ARCHITECTURE §15: "a scripted test reaches placement"), which begins Act 3, the confrontation
// at exposure 100, and every beat's fallback when the world has killed the people it names. Act 3 is
// tests/content/act3Spine.test.ts.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { events } from '../../src/content/events';
import { act2Ambient } from '../../src/content/events/act2/ambient';
import { act2Spine, BEAT_FROM, PLACEMENT_REP } from '../../src/content/events/act2/spine';
import { canonContent, lykosRed } from '../../src/content/index';
import {
  advance,
  buildRegistry,
  getPending,
  newGame,
  startGame,
  type GameState,
  type NpcId,
  type PendingView,
} from '../../src/sim';
import {
  ACT_STARTED_FLAG,
  CONFRONT_EXPOSURE,
  CONFRONT_RESET,
  EXPOSURE_PER_LOOSE_KEEPER,
} from '../../src/sim/constants';
import { looseKeepers } from '../../src/sim/events/exposure';
import { seasonsIntoAct } from '../../src/sim/events/conditions';

// The beats are tested on every card but Act 2's ambient pool, so the scripted path through the Institute is the
// spine's alone; the pool's own effects (reputation, exposure) would reroute it. The full game is played below.
const reg = buildRegistry(events.filter((e) => !act2Ambient.some((a) => a.id === e.id)));
const fullReg = buildRegistry(events);
const MAX_CARDS = 300;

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
  turn: number;
  intoAct: number;
}

/**
 * Plays until the game ends or Act 3 begins (the Placement); `at` keeps the state at the first card of each Act 2 beat
 * (by its id up to the beat number).
 */
function playOut(seed: number, registry = reg): { state: GameState; shown: Shown[]; at: Map<string, GameState> } {
  let state = startGame(newGame({ seed, content: canonContent, player: lykosRed }), registry);
  const shown: Shown[] = [];
  const at = new Map<string, GameState>();
  for (let i = 0; i < MAX_CARDS && state.status === 'playing' && state.act < 3; i++) {
    const view = getPending(state, registry);
    if (view === null) throw new Error('no card waiting');
    shown.push({ event: view.event, turn: state.turn, intoAct: seasonsIntoAct(state) });
    const beat = /^a2\.spine\.0\d/.exec(view.event)?.[0];
    if (beat !== undefined && !at.has(beat)) at.set(beat, state);
    state = advance(state, { choice: scripted(view) }, registry);
  }
  return { state, shown, at };
}

const run42 = playOut(42);

function beatState(beat: number): GameState {
  const s = run42.at.get(`a2.spine.0${String(beat)}`);
  if (!s) throw new Error(`the seed 42 run never reached beat ${String(beat)}`);
  return s;
}

/** The state just before the beat's card was drawn, changed by `mutate`, and the card drawn now. */
function redraw(beat: number, mutate: (d: GameState) => void): string | undefined {
  const s = beatState(beat);
  const before = produce(s, (d) => {
    if (d.pending) Reflect.deleteProperty(d.eventHistory, d.pending.event);
    d.pending = null;
    d.seasonCards = 0;
    mutate(d);
  });
  return startGame(before, reg).pending?.event;
}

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

describe('the Act 2 spine, played', () => {
  it('seed 42: a scripted game goes from Lykos through the Carving and the Institute to Placement, and Act 3', () => {
    const { state, shown } = run42;
    expect(shown.some((s) => s.event === 'a1.spine.06_carving_lessons')).toBe(true);
    expect(state.status).toBe('playing');
    expect(state.act).toBe(3);
    expect(state.flags['a2.placed']).toBeDefined();
    expect(state.lastResult?.event).toMatch(/^a2\.spine\.07_placement/);
    expect(state.lastResult?.endText).toBeNull();
    expect(state.lastResult?.texts.join(' ')).toMatch(/Peerless Scarred/);
  });

  it('fires the seven beats in order, each at or after its season of the act', () => {
    const beats = run42.shown.filter((s) => s.event.startsWith('a2.spine.'));
    const order = beats.map((s) => Number(/^a2\.spine\.0(\d)/.exec(s.event)?.[1]));
    expect([...new Set(order)]).toEqual([1, 2, 3, 4, 5, 6, 7]);
    order.forEach((b, i) => {
      expect(b).toBeGreaterThanOrEqual(order[i - 1] ?? 1);
    });
    const from = [
      BEAT_FROM.arrival,
      BEAT_FROM.sorting,
      BEAT_FROM.factions,
      BEAT_FROM.betrayal,
      BEAT_FROM.siege,
      BEAT_FROM.unmasking,
      BEAT_FROM.placement,
    ];
    beats.forEach((s, i) => {
      expect(s.intoAct).toBeGreaterThanOrEqual(from[(order[i] ?? 1) - 1] ?? 0);
    });
  });

  it('starts counting the act at the Carving, and lasts from the Placement season to four past it', () => {
    const { state, shown } = run42;
    const carved = shown.find((s) => s.event === 'a1.spine.06_carving_lessons');
    const placement = shown.find((s) => s.event.startsWith('a2.spine.07_placement'));
    expect((placement?.turn ?? 0) - (placement?.intoAct ?? 0)).toBe(carved?.turn);
    expect(placement?.intoAct).toBeGreaterThanOrEqual(BEAT_FROM.placement);
    expect(placement?.intoAct).toBeLessThanOrEqual(BEAT_FROM.placement + 4);
    // The Placement begins Act 3, which counts its own seasons from there.
    expect(state.flags[ACT_STARTED_FLAG]).toBe(placement?.turn);
  });

  it('enrols and sorts: the player is at the Institute in a house, with a rival and a friend', () => {
    const { state } = run42;
    expect(state.player?.location).toBe('loc_institute');
    expect(typeof state.flags['a2.house']).toBe('string');
    for (const tag of ['a2-rival', 'a2-friend']) {
      expect(Object.values(state.npcs).filter((n) => n.tags.includes(tag))).toHaveLength(1);
    }
  });

  it.each([1, 2, 3, 7, 11])('seed %i: the act always ends, placed into Act 3 or the game over', (seed) => {
    const { state } = playOut(seed);
    expect(state.status !== 'playing' || state.act === 3).toBe(true);
    if (state.act === 3) expect(state.flags['a2.placed']).toBeDefined();
  });

  it.each([1, 2, 3, 7, 11, 42])('seed %i, with the ambient pool too: the act still always ends', (seed) => {
    const { state, shown } = playOut(seed, fullReg);
    expect(state.status !== 'playing' || state.act === 3).toBe(true);
    if (state.act === 3) expect(state.flags['a2.placed']).toBeDefined();
    if (state.act === 2)
      expect(shown.some((s) => s.event.startsWith('a2.') && !s.event.startsWith('a2.spine'))).toBe(true);
  });
});

describe('the confrontation', () => {
  /** The unmasking beat with a hopeless fighter who has nearly been found out. */
  const cornered = (d: GameState): void => {
    if (!d.player) return;
    d.player.exposure = 90;
    d.player.health = 100;
    d.player.stats = { might: 1, cunning: 1, bearing: 1, lore: 1 };
  };
  const confronted = (mutate: (d: GameState) => void = () => undefined): GameState => {
    const s = produce(beatState(6), (d) => {
      cornered(d);
      mutate(d);
    });
    const view = getPending(s, reg);
    const endIt = view?.choices.findIndex((c) => /^End it/.test(c.label)) ?? -1;
    expect(endIt).toBeGreaterThanOrEqual(0);
    return advance(s, { choice: endIt }, reg);
  };

  it('comes at exposure 100 instead of the end', () => {
    const s = confronted();
    expect(s.status).toBe('playing');
    expect(s.pending?.event).toBe('a2.spine.06_confrontation');
  });

  it('failed, ends the game as exposed', () => {
    const s = confronted();
    const view = getPending(s, reg);
    const heir = view?.choices.findIndex((c) => /^Play the offended heir/.test(c.label)) ?? -1;
    const after = advance(s, { choice: heir }, reg);
    expect(after.status).toBe('exposed');
    expect(after.lastResult?.endText).toMatch(/Red/);
  });

  it('passed, drops exposure to CONFRONT_RESET with a story line, and the act goes on', () => {
    const s = confronted();
    const view = getPending(s, reg);
    const ares = view?.choices.findIndex((c) => /^Look to the Proctor/.test(c.label)) ?? -1;
    expect(view?.choices[ares]?.enabled).toBe(true);
    const after = advance(s, { choice: ares }, reg);
    expect(after.status).toBe('playing');
    // Then the season ends, and everyone who knows and doesn't like the player talks a little (exposure.ts).
    // Then the season ends: loose keepers talk, and above the suspicion line the whispers spread (exposure.ts).
    expect(after.player?.exposure).toBeGreaterThanOrEqual(
      CONFRONT_RESET + looseKeepers(after).length * EXPOSURE_PER_LOOSE_KEEPER,
    );
    expect(after.player?.exposure).toBeLessThan(CONFRONT_EXPOSURE);
    expect(after.chronicle.some((e) => /accused on Olympus/.test(e.text))).toBe(true);
  });

  it('without Ares, only the rolls are left', () => {
    const s = confronted((d) => {
      killAll(d, 'ares');
    });
    const view = getPending(s, reg);
    expect(view?.event).toBe('a2.spine.06_confrontation');
    expect(view?.choices.find((c) => /^Look to the Proctor/.test(c.label))?.enabled).toBe(false);
  });

  it('Ares saves you once: at the next confrontation only the rolls are left', () => {
    const s = confronted();
    const ares = getPending(s, reg)?.choices.findIndex((c) => /^Look to the Proctor/.test(c.label)) ?? -1;
    const saved = advance(s, { choice: ares }, reg);
    expect(saved.flags['a2.ares_saved']).toBe(true);
    const again = confronted((d) => {
      d.flags['a2.ares_saved'] = true;
    });
    const view = getPending(again, reg);
    expect(view?.event).toBe('a2.spine.06_confrontation');
    expect(view?.choices.find((c) => /^Look to the Proctor/.test(c.label))?.enabled).toBe(false);
  });
});

describe('fallbacks when the people a beat names are dead', () => {
  it('beat 1: with Matteo dead, the shuttle ride is alone', () => {
    expect(redraw(1, () => undefined)).toBe('a2.spine.01_arrival_a_handler');
    expect(
      redraw(1, (d) => {
        killAll(d, 'etiquette-tutor');
      }),
    ).toBe('a2.spine.01_arrival_b_alone');
  });

  it('beat 3: the rival is Titus, else the house leader, else any housemate; with nobody, the empty hall', () => {
    expect(
      redraw(3, (d) => {
        d.npcs.npc_titus?.tags.push('housemate');
      }),
    ).toBe('a2.spine.03_factions_a_titus');
    expect(redraw(3, () => undefined)).toBe('a2.spine.03_factions_b_leader');
    expect(
      redraw(3, (d) => {
        killAll(d, 'housemate', 'house-leader');
      }),
    ).toBe('a2.spine.03_factions_c_any');
    expect(
      redraw(3, (d) => {
        killAll(d, 'housemate');
      }),
    ).toBe('a2.spine.03_factions_z_alone');
  });

  it('beat 3: Titus, a Carved Red himself, knows his own kind whichever fire you sit at', () => {
    const titusMate = (d: GameState): void => {
      d.npcs.npc_titus?.tags.push('housemate');
    };
    const s = startGame(
      produce(beatState(3), (d) => {
        if (d.pending) Reflect.deleteProperty(d.eventHistory, d.pending.event);
        d.pending = null;
        d.seasonCards = 0;
        titusMate(d);
      }),
      reg,
    );
    expect(s.pending?.event).toBe('a2.spine.03_factions_a_titus');
    const view = getPending(s, reg);
    for (const [i, c] of (view?.choices ?? []).entries()) {
      if (!c.enabled) continue;
      expect(advance(s, { choice: i }, reg).npcs.npc_titus?.knowsSecret).toBe(true);
    }
  });

  it('beat 4: losing the knife fight in the dark gives you away to the rival', () => {
    const knife = act2Spine.find((e) => e.id === 'a2.spine.04_betrayal_b_knife');
    const fight = knife?.choices.find((c) => /^Fight in the dark/.test(c.label));
    const roll = fight?.effects.find((e) => e.k === 'roll');
    expect(roll?.k === 'roll' && roll.fail.some((e) => e.k === 'reveal' && e.role === 'rival')).toBe(true);
    expect(roll?.k === 'roll' && roll.pass.some((e) => e.k === 'reveal')).toBe(false);
  });

  it('beat 4: the knife, the friend who knows, the murder; and a murder with nobody to name', () => {
    expect(redraw(4, () => undefined)).toBe('a2.spine.04_betrayal_a_knife_saved');
    expect(
      redraw(4, (d) => {
        killAll(d, 'a2-friend');
      }),
    ).toBe('a2.spine.04_betrayal_b_knife');
    const friendKnows = (d: GameState): void => {
      killAll(d, 'a2-rival');
      for (const id of npcsWith(d, 'a2-friend')) {
        const n = d.npcs[id];
        if (n) n.knowsSecret = true;
      }
    };
    expect(redraw(4, friendKnows)).toBe('a2.spine.04_betrayal_c_friend_knows');
    const rivalForgives = (d: GameState): void => {
      for (const id of npcsWith(d, 'a2-rival')) {
        const n = d.npcs[id];
        if (n) n.opinionOfPlayer = 0;
      }
    };
    expect(redraw(4, rivalForgives)).toBe('a2.spine.04_betrayal_d_murder');
    expect(
      redraw(4, (d) => {
        killAll(d, 'a2-rival');
      }),
    ).toBe('a2.spine.04_betrayal_e_murder_no_rival');
    expect(
      redraw(4, (d) => {
        killAll(d, 'a2-rival');
        killAll(d, '542nd-class');
      }),
    ).toBe('a2.spine.04_betrayal_z_murder');
  });

  it('beat 5: with no other house led, the siege is of a leaderless house', () => {
    expect(redraw(5, () => undefined)).toBe('a2.spine.05_siege_a_leader');
    expect(
      redraw(5, (d) => {
        killAll(d, 'house-leader');
      }),
    ).toBe('a2.spine.05_siege_z_leaderless');
  });

  it('beat 6: Titus as rival, the rival, the Proctor, a housemate, then only rumour', () => {
    expect(
      redraw(6, (d) => {
        killAll(d, 'a2-rival');
        d.npcs.npc_titus?.tags.push('a2-rival');
      }),
    ).toBe('a2.spine.06_unmasking_a_titus');
    expect(redraw(6, () => undefined)).toBe('a2.spine.06_unmasking_b_rival');
    expect(
      redraw(6, (d) => {
        killAll(d, 'a2-rival');
      }),
    ).toBe('a2.spine.06_unmasking_c_proctor');
    const noProctor = (d: GameState): void => {
      killAll(d, 'a2-rival');
      killAll(d, 'house-proctor');
    };
    expect(redraw(6, noProctor)).toBe('a2.spine.06_unmasking_d_housemate');
    expect(
      redraw(6, (d) => {
        noProctor(d);
        killAll(d, 'housemate');
      }),
    ).toBe('a2.spine.06_unmasking_z_rumour');
  });

  it('beat 7: with no house at the bar, a lesser offer; refusing all, the Sons pull you out; each begins Act 3', () => {
    const shunned = (d: GameState): void => {
      if (d.player) d.player.reputation = {};
    };
    expect(redraw(7, shunned)).toBe('a2.spine.07_placement_z_unsought');
    const offered = startGame(
      produce(beatState(7), (d) => {
        if (d.pending) Reflect.deleteProperty(d.eventHistory, d.pending.event);
        d.pending = null;
        d.seasonCards = 0;
        if (d.player) d.player.reputation = { fac_telemanus: PLACEMENT_REP };
      }),
      reg,
    );
    const view = getPending(offered, reg);
    expect(view?.event).toBe('a2.spine.07_placement_a_offers');
    expect(view?.choices.filter((c) => /^Accept/.test(c.label)).every((c) => !c.enabled)).toBe(true);
    const more = advance(offered, { choice: view?.choices.findIndex((c) => /^Hear/.test(c.label)) ?? -1 }, reg);
    const moreView = getPending(more, reg);
    expect(moreView?.event).toBe('a2.spine.07_placement_b_more');
    const telemanus = moreView?.choices.findIndex((c) => c.enabled && /Telemanus/.test(c.label)) ?? -1;
    const accepted = advance(more, { choice: telemanus }, reg);
    expect(accepted.status).toBe('playing');
    expect(accepted.act).toBe(3);
    expect(accepted.flags['a2.placed']).toBe('fac_telemanus');
    expect(accepted.lastResult?.texts.join(' ')).toMatch(/placed with House Telemanus/);
    const refused = advance(more, { choice: moreView?.choices.findIndex((c) => /^Refuse/.test(c.label)) ?? -1 }, reg);
    expect(refused.status).toBe('playing');
    expect(refused.act).toBe(3);
    expect(refused.flags['a2.placed']).toBe('sons');
    expect(refused.lastResult?.texts.join(' ')).toMatch(/Sons pull you out/);
    const unsought = startGame(
      produce(beatState(7), (d) => {
        if (d.pending) Reflect.deleteProperty(d.eventHistory, d.pending.event);
        d.pending = null;
        d.seasonCards = 0;
        shunned(d);
      }),
      reg,
    );
    const fleet = advance(
      unsought,
      { choice: getPending(unsought, reg)?.choices.findIndex((c) => /^Take the Sovereign/.test(c.label)) ?? -1 },
      reg,
    );
    expect(fleet.act).toBe(3);
    expect(fleet.flags['a2.placed']).toBe('fleet');
  });

  it('every spine card is Act 2 and only the confrontation is triggered', () => {
    expect(act2Spine.every((e) => e.act === 2 && e.kind === 'spine')).toBe(true);
    expect(act2Spine.filter((e) => e.trigger !== undefined).map((e) => e.id)).toEqual(['a2.spine.06_confrontation']);
  });
});
