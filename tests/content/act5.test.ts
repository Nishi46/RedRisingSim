// Act 5 for the original Red and Darrow (ticket E.2, docs/EPILOGUE_STORY.md). A new game is settled by hand into each way
// the war can end, and its years are played to the last page.

import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { canonContent, darrow, lykosRed } from '../../src/content';
import { act5Events } from '../../src/content/events/act5';
import { act5Darrow } from '../../src/content/events/act5/darrow';
import { act5Red } from '../../src/content/events/act5/red';
import {
  BUILT_FLAG,
  beatFlag,
  DOOR_FLAG,
  DOOR_TAG,
  HOME_FLAG,
  KIN_FLAG,
  STORY_ENDS,
  TOLD_FLAG,
} from '../../src/content/events/act5/shared';
import { BLOOD_GRUDGE_TAG } from '../../src/content/events/darrow/tags';
import { advance, buildRegistry, getPending, newGame, startGame } from '../../src/sim';
import {
  EPILOGUE_ACT,
  EPILOGUE_STEP,
  FATE_FLAG,
  SIDE_FLAG,
  UNMASKED_FLAG,
  WAR_ENDING_FLAG,
  type Fate,
} from '../../src/sim/constants';
import type { EventDef } from '../../src/sim/events/dsl';
import { applyEffects, newResolution } from '../../src/sim/events/effects';
import type { GameState, MemoryKind, NpcId, PlayerDef } from '../../src/sim/types';

const reg = buildRegistry(act5Events.filter((d) => d.kind === 'spine'));
type Edit = (d: GameState) => void;
interface Way {
  side: 'rising' | 'gold';
  outcome: 'freed' | 'truce' | 'crushed';
  fate: Fate;
  first: string;
}
const LIVED: Record<string, Way> = {
  'a freed Mars': { side: 'rising', outcome: 'freed', fate: 'won', first: 'a_freed' },
  'a truce': { side: 'rising', outcome: 'truce', fate: 'won', first: 'b_truce' },
  underground: { side: 'rising', outcome: 'crushed', fate: 'underground', first: 'c_underground' },
  'fled to Luna': { side: 'gold', outcome: 'freed', fate: 'fled', first: 'd_luna' },
  'without the face': { side: 'gold', outcome: 'freed', fate: 'unmasked', first: 'e_unmasked' },
  'signed for the Golds': { side: 'gold', outcome: 'truce', fate: 'signed', first: 'f_signed' },
  'a hero': { side: 'gold', outcome: 'crushed', fate: 'won', first: 'g_hero' },
};
const FREED: Way = { side: 'rising', outcome: 'freed', fate: 'won', first: 'a_freed' };
const HIDING: Way = { side: 'rising', outcome: 'crushed', fate: 'underground', first: 'c_underground' };
const HERO: Way = { side: 'gold', outcome: 'crushed', fate: 'won', first: 'g_hero' };
const PLAYERS: Record<string, PlayerDef> = { 'the original Red': lykosRed, Darrow: darrow };
const TITLE = 'The war ended.';
const RED: NpcId = 'npc_faolan';
const GRAY: NpcId = 'npc_dan';
const CASSIUS: NpcId = 'npc_cassius';

const killAll: Edit = (d) => {
  for (const n of Object.values(d.npcs)) n.alive = false;
};
const only =
  (...ids: NpcId[]): Edit =>
  (d) => {
    killAll(d);
    for (const id of ids) {
      const n = d.npcs[id];
      if (n) n.alive = true;
    }
  };
const recalls =
  (id: NpcId, ...kinds: MemoryKind[]): Edit =>
  (d) => {
    const n = d.npcs[id];
    if (n) n.memories = kinds.map((kind, i) => ({ kind, turn: 5 + i, event: `t.${kind}`, note: 'you were there' }));
  };
const all =
  (...edits: Edit[]): Edit =>
  (d) => {
    for (const e of edits) e(d);
  };

/** The war has just ended this way. `beat` above 1: the beats before it are done, and its year has come. */
function after(way: Way, player: PlayerDef = lykosRed, edit?: Edit, beat = 1): GameState {
  const s = produce(newGame({ seed: 42, content: canonContent, player }), (d) => {
    const ctx = { event: 'test.setup', cast: {} };
    applyEffects(
      d,
      [{ k: 'carve', presentAs: 'gold' }, { k: 'setAct', act: 4 }, { k: 'rising' }],
      ctx,
      newResolution(),
    );
    d.turn = 52;
    d.flags[SIDE_FLAG] = way.side;
    d.flags[WAR_ENDING_FLAG] = way.outcome;
    d.flags[FATE_FLAG] = way.fate;
    if (way.side === 'rising' || way.fate === 'unmasked') d.flags[UNMASKED_FLAG] = true;
    applyEffects(d, [{ k: 'settle', status: 'won', text: TITLE }], ctx, newResolution());
    for (let n = 1; n < beat; n++) d.flags[beatFlag(n)] = true;
    d.turn += (beat - 1) * EPILOGUE_STEP;
    edit?.(d);
  });
  return startGame(s, reg);
}
const view = (s: GameState) => {
  const v = getPending(s, reg);
  if (!v) throw new Error('no card');
  return v;
};
const pick = (s: GameState, label: RegExp): GameState => {
  const i = view(s).choices.findIndex((c) => c.enabled && label.test(c.label));
  expect(i, `${view(s).event}: ${String(label)}`).toBeGreaterThanOrEqual(0);
  return advance(s, { choice: i }, reg);
};
/** Plays to the end taking choice `n` of each card, never the one that ends the story; the cards, and the end. */
function play(start: GameState, n: number): { cards: string[]; end: GameState } {
  let s = start;
  const cards: string[] = [];
  while (s.status === 'playing') {
    const v = view(s);
    cards.push(v.event);
    expect(cards.length).toBeLessThanOrEqual(6);
    const open = v.choices.flatMap((c, i) => (c.enabled && c.label !== STORY_ENDS ? [i] : []));
    s = advance(s, { choice: open[n % open.length] ?? 0 }, reg);
  }
  return { cards, end: s };
}

describe('the years always have a card', () => {
  const cases = Object.keys(PLAYERS).flatMap((p) => Object.keys(LIVED).map((w) => [p, w] as const));

  it.each(cases)('%s, %s: six beats to an ending, with everybody alive and everybody dead', (who, how) => {
    const way = LIVED[how] ?? FREED;
    for (const people of [undefined, killAll, all(recalls(RED, 'saved'), recalls(CASSIUS, 'wronged'))]) {
      for (const n of [0, 1, 2, 3]) {
        const { cards, end } = play(after(way, PLAYERS[who], people), n);
        expect(cards.map((c) => /\.0(\d)_/.exec(c)?.[1])).toEqual(['1', '2', '3', '4', '5', '6']);
        expect(cards[0]).toBe(`a5.spine.01_${way.first}`);
        expect(end.lastResult?.endText).toBeTruthy();
        // A fallback is only for a life with nobody left in it.
        if (people !== killAll) expect(cards.filter((c, i) => c.endsWith('_z') && i !== 1)).toEqual([]);
      }
    }
  });

  it.each(cases)('%s, %s: the bridge ends with the war’s own ending, word for word', (who, how) => {
    const s = after(LIVED[how] ?? FREED, PLAYERS[who]);
    const { choices } = view(s);
    expect(choices.at(-1)?.label).toBe(STORY_ENDS);
    const end = advance(s, { choice: choices.length - 1 }, reg);
    expect(end.status).toBe('won');
    expect(end.lastResult?.endText).toBe(TITLE);
  });

  it('only a freed Mars moves anybody, and to Agea', () => {
    for (const way of Object.values(LIVED)) {
      const s = after(way);
      view(s).choices.forEach((_, i) => {
        const next = advance(s, { choice: i }, reg);
        if (next.player?.location !== s.player?.location) {
          expect(way.outcome).toBe('freed');
          expect(next.player?.location).toBe('loc_agea');
        }
      });
    }
  });
});

describe('the page for the dead', () => {
  const dead = (side: 'rising' | 'gold', edit?: Edit) =>
    after({ side, outcome: side === 'rising' ? 'crushed' : 'freed', fate: 'died', first: '' }, lykosRed, edit);
  it('is one card, by side and by who is left', () => {
    expect(view(dead('rising')).event).toBe('a5.spine.00_page_a_kin');
    expect(view(dead('rising', killAll)).event).toBe('a5.spine.00_page_b_name');
    expect(view(dead('gold')).event).toBe('a5.spine.00_page_c_doorway');
    for (const n of [0, 1]) expect(play(dead('gold'), n).cards).toHaveLength(1);
  });
});

describe('beat 2, somebody at the door', () => {
  const door = (way: Way, edit: Edit, player = lykosRed) => after(way, player, edit, 2);

  it.each([
    ['betrayed', 'b_wronged'],
    ['wronged', 'b_wronged'],
    ['saved', 'c_saved'],
    ['spared', 'c_saved'],
    ['owed', 'd_owed'],
    ['witnessed', 'e_witnessed'],
  ] as [MemoryKind, string][])('%s brings %s, who is tagged, and the flag says how it went', (kind, key) => {
    const s = door(FREED, recalls(RED, kind));
    expect(s.pending).toMatchObject({ event: `a5.spine.02_${key}`, cast: { visitor: RED } });
    view(s).choices.forEach((_, i) => {
      const next = advance(s, { choice: i }, reg);
      expect(['settled', 'open']).toContain(next.flags[DOOR_FLAG]);
      expect(next.npcs[RED]?.tags).toContain(DOOR_TAG);
    });
  });

  it('is never your own family, who have a beat of their own', () => {
    const s = door(FREED, all(recalls('npc_sorcha', 'owed', 'saved', 'witnessed'), recalls(RED, 'owed')));
    expect(s.pending?.cast.visitor).toBe(RED);
  });

  it('a Gold’s lowColor caller may not know who you were; one who does, or a Gray, comes as anybody would', () => {
    expect(door(HERO, recalls(RED, 'saved')).pending?.event).toBe('a5.spine.02_a_petition');
    expect(door(HERO, recalls(GRAY, 'saved')).pending?.event).toBe('a5.spine.02_c_saved');
    const told = all(recalls(RED, 'saved'), (d) => {
      const n = d.npcs[RED];
      if (n) n.knowsSecret = true;
    });
    expect(door(HERO, told).pending?.event).toBe('a5.spine.02_c_saved');
    // Dancer had you carved: there is no wondering what he knows.
    expect(door(HERO, recalls('npc_dancer', 'saved')).pending?.event).toBe('a5.spine.02_c_saved');
  });

  it('is told for the life you live: a house with a steward, or a mine', () => {
    expect(view(door(HERO, recalls(GRAY, 'saved'))).text).toContain('Your steward');
    expect(view(door(HIDING, recalls(GRAY, 'saved'))).text).toContain('lamp racks');
  });

  const julian: Edit = (d) => {
    d.flags['d2.julian'] = true;
  };
  const grudge: Edit = (d) => void d.npcs[CASSIUS]?.tags.push(BLOOD_GRUDGE_TAG);
  const lied: Edit = (d) => {
    d.flags['d2.cassius_lied'] = true;
  };
  it('Darrow: Cassius comes for Julian, knowing or not, if he is alive', () => {
    const comes = (...edits: Edit[]) => door(FREED, all(recalls(RED, 'saved'), ...edits), darrow).pending?.event;
    expect(comes(julian, grudge)).toBe('a5.darrow.02_a_cassius');
    expect(comes(julian, lied)).toBe('a5.darrow.02_b_cassius_lie');
    expect(comes(julian, grudge, only(RED))).toBe('a5.spine.02_c_saved');
    expect(comes()).toBe('a5.spine.02_c_saved');
  });
  it('Darrow: telling a Cassius who believed the lie leaves the grudge', () => {
    const s = pick(door(FREED, all(julian, lied), darrow), /^Tell him who$/);
    expect(s.npcs[CASSIUS]?.tags).toContain(BLOOD_GRUDGE_TAG);
  });
});

it.each([
  ['a freed Mars', 'a_free'],
  ['without the face', 'a_free'],
  ['a truce', 'b_border'],
  ['underground', 'c_mine'],
  ['fled to Luna', 'd_luna'],
  ['signed for the Golds', 'e_estate'],
  ['a hero', 'e_estate'],
])('beat 3, %s: four things to spend it on, each with a line in the chronicle', (how, key) => {
  const s = after(LIVED[how] ?? FREED, lykosRed, undefined, 3);
  expect(s.pending?.event).toBe(`a5.spine.03_${key}`);
  const built = view(s).choices.map((_, i) => {
    const next = advance(s, { choice: i }, reg);
    expect(next.chronicle.some((e) => e.tags.includes(`event:a5.spine.03_${key}`))).toBe(true);
    // In hiding, nothing written down may have your name in it.
    if (key === 'c_mine') {
      const mine = next.chronicle.filter((e) => e.tags.includes(`event:a5.spine.03_${key}`));
      expect(mine.some((e) => e.text.includes(s.player?.name ?? '?'))).toBe(false);
    }
    return next.flags[BUILT_FLAG];
  });
  expect(built).toEqual(['school', 'names', 'machine', 'bread']);
});

describe('beat 4, home', () => {
  const at = (edit: Edit, way = FREED, player = lykosRed) => after(way, player, edit, 4).pending?.event;
  const lives =
    (h: string): Edit =>
    (d) => {
      d.flags[HOME_FLAG] = h;
    };

  it('comes from where you live, and from whoever is alive', () => {
    expect(at(lives('post'))).toBe('a5.spine.04_a_beloved');
    expect(at(lives('trade'))).toBe('a5.spine.04_b_mother');
    expect(at(lives('away'))).toBe('a5.spine.04_c_brother');
    expect(at(all(lives('trade'), only('npc_brigid')))).toBe('a5.spine.04_a_beloved');
    expect(at(all(lives('post'), only('npc_sorcha')))).toBe('a5.spine.04_b_mother');
    expect(at(all(lives('away'), only('npc_sorcha')))).toBe('a5.spine.04_b_mother');
    expect(at(all(lives('post'), only('npc_tadhg')))).toBe('a5.spine.04_c_brother');
  });
  it('a Gold’s face can’t go home: a fair, or a notice round a shirt', () => {
    expect(at(lives('post'), HERO)).toBe('a5.spine.04_f_fair');
    expect(at(lives('post'), LIVED['fled to Luna'])).toBe('a5.spine.04_e_letter');
  });
  it('Darrow: Eo if she lives, on either side of the gate; else a brother, or any of them', () => {
    expect(at(lives('trade'), FREED, darrow)).toBe('a5.darrow.04_a_eo');
    expect(at(lives('trade'), HERO, darrow)).toBe('a5.darrow.04_b_buttons');
    expect(at(all(lives('post'), only('npc_kieran')), FREED, darrow)).toBe('a5.spine.04_c_brother');
    expect(at(all(lives('post'), only('npc_narol')), FREED, darrow)).toBe('a5.spine.04_d_kin');
  });
  it('with nobody left, one of the clan brings the old suit', () => {
    const clan: Edit = (d) => {
      for (const n of Object.values(d.npcs)) if (n.tags.includes('player-family')) n.alive = false;
    };
    const s = after(FREED, lykosRed, clan, 4);
    expect(s.pending?.event).toBe('a5.spine.04_g_suit');
    expect(pick(s, /^Mend/).flags[KIN_FLAG]).toBe('none');
  });
});

it('beat 5, Darrow: the song is hers only if she sang it', () => {
  const at = (...flags: string[]) =>
    after(
      FREED,
      darrow,
      (d) => {
        for (const f of flags) d.flags[f] = true;
      },
      5,
    ).pending?.event;
  expect(at('d1.eo_dead')).toBe('a5.darrow.05_a_song');
  expect(at('d1.eo_dead', 'd1.eo_lost')).toBe('a5.spine.05_a_stick');
  expect(at('d1.eo_lives')).toBe('a5.spine.05_a_stick');
});

describe('beat 6, the last page', () => {
  const ANSWERS: [string, string[]][] = [
    [HOME_FLAG, ['post', 'trade', 'away']],
    [DOOR_FLAG, ['settled', 'open', 'nobody']],
    [BUILT_FLAG, ['school', 'names', 'machine', 'bread']],
    [KIN_FLAG, ['kept', 'apart', 'none']],
    [TOLD_FLAG, ['true', 'kind', 'other']],
  ];
  const base = Object.fromEntries(ANSWERS.map(([f, v]) => [f, v[0] ?? '']));
  const text = (way: Way, player: PlayerDef, answers: Record<string, string>, edit?: Edit): string =>
    view(
      after(
        way,
        player,
        all((d) => void Object.assign(d.flags, answers), edit ?? (() => undefined)),
        6,
      ),
    ).text;

  it.each(Object.keys(PLAYERS))('%s: every answer changes the words', (who) => {
    const player = PLAYERS[who] ?? lykosRed;
    for (const way of Object.values(LIVED)) {
      for (const [f, values] of ANSWERS) {
        const seen = values.map((v) => text(way, player, { ...base, [f]: v }, only()));
        expect(new Set(seen).size, `${way.first} ${f}`).toBe(values.length);
      }
    }
  });

  it('Darrow: Eo is there only if she is alive and stayed', () => {
    const at = (kin: string, edit?: Edit) =>
      after(
        FREED,
        darrow,
        all((d) => void Object.assign(d.flags, base, { [KIN_FLAG]: kin }), edit ?? (() => undefined)),
        6,
      ).pending?.event;
    expect(at('kept')).toBe('a5.darrow.06_a_eo');
    expect(at('kept', killAll)).toBe('a5.spine.06_a_open');
    expect(at('apart')).toBe('a5.spine.06_a_open');
  });
});

describe('the words', () => {
  const cards: readonly EventDef[] = [...act5Red, ...act5Darrow];
  const words = (s: string): number => s.split(/\s+/).length;
  const texts = (d: EventDef): string[] => [d.text, ...(d.variants ?? []).map((v) => v.text)];
  const results = (d: EventDef): string[] =>
    d.choices.flatMap((c) => [
      ...(c.resultText === undefined ? [] : [c.resultText]),
      ...c.effects.flatMap((e) => (e.k === 'close' && e.text !== undefined ? [e.text] : [])),
    ]);

  it('are short, and use the typographer’s apostrophe', () => {
    for (const d of cards) {
      expect(d.act).toBe(EPILOGUE_ACT);
      for (const t of texts(d)) expect(words(t), `${d.id}: ${t}`).toBeLessThanOrEqual(95);
      for (const t of results(d)) {
        expect(words(t), `${d.id}: ${t}`).toBeGreaterThanOrEqual(15);
        expect(words(t), `${d.id}: ${t}`).toBeLessThanOrEqual(50);
      }
      for (const t of [...texts(d), ...results(d), ...d.choices.map((c) => c.label)]) expect(t).not.toMatch(/['“”]/);
    }
  });

  it('name no town, since the endings don’t say where you live or who holds it', () => {
    for (const d of cards) {
      for (const t of [...texts(d), ...results(d)]) expect(t, d.id).not.toMatch(/\{here\.|Yorkton|Phobos|Olympia/);
      if (/_(freed|unmasked)$/.test(d.id)) continue;
      expect([...texts(d), ...results(d)].join(' '), d.id).not.toContain('Agea');
    }
  });

  it('never leave a template unfilled', () => {
    for (const way of Object.values(LIVED)) {
      for (const player of [lykosRed, darrow]) {
        let s = after(way, player, recalls(GRAY, 'owed'));
        while (s.status === 'playing') {
          expect(view(s).text).not.toMatch(/[{}]/);
          s = advance(s, { choice: 0 }, reg);
          expect((s.lastResult?.texts ?? []).join(' ')).not.toMatch(/[{}]/);
        }
      }
    }
  });
});
