// What the game screen shows of the years after the war (ticket E.5; game.md § The years after the war addendum).
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import {
  actShown,
  asWarsEnd,
  behindResult,
  cardView,
  endWords,
  meanwhile,
  playerView,
  resultChanges,
  runSummary,
  warView,
  yearsAfter,
  type GameState,
  type NpcId,
} from '../../src/sim';
import {
  beatFlag,
  DOOR_FLAG,
  EPILOGUE_STEP,
  HOME_FLAG,
  PLAYER_FAMILY_TAG,
  YEARS_NEWS_MAX_LINES,
} from '../../src/sim/constants';
import { pick, registry, type Mutate } from '../fixtures/act4';
import { CLOSING, firstYear, happened, kill, lastBattle, lastPage, seized, WARS } from '../fixtures/years';

const later = (from: GameState, edit: Mutate): GameState =>
  produce(from, (d) => {
    d.turn += EPILOGUE_STEP;
    d.flags[beatFlag(1)] = true;
    edit(d);
  });
const family = (s: GameState): NpcId[] =>
  Object.values(s.npcs).flatMap((n) => (n.alive && n.tags.includes(PLAYER_FAMILY_TAG) ? [n.id] : []));
/** Somebody alive the player has never met. */
const stranger = (s: GameState): NpcId => {
  const n = Object.values(s.npcs).find(
    (x) =>
      x.alive &&
      x.faction !== null &&
      !s.player?.met?.includes(x.id) &&
      !x.tags.includes('clan') &&
      !s.chronicle.some((e) => e.refs.includes(x.id) && (e.type === 'story' || e.scope === 'player')) &&
      !Object.values(s.pending?.cast ?? {}).includes(x.id),
  );
  if (!n) throw new Error('everyone is known');
  return n.id;
};

describe('while the years are played', () => {
  const s = firstYear('signed');

  it('the war’s meters, side and patron are gone; the secret stays a secret', () => {
    expect(playerView(lastBattle('signed'))).toMatchObject({ side: 'gold', exposure: 2, passing: true });
    expect(playerView(s)).toMatchObject({
      act: 5,
      side: null,
      exposure: null,
      command: null,
      sonsTrust: null,
      sonsGone: false,
      patron: null,
      servingFallen: false,
      standard: null,
      passing: true,
      secretOut: false,
    });
    expect(playerView(firstYear('border'))).toMatchObject({ exposure: null, passing: false, secretOut: true });
  });

  it('counts whole years from the peace', () => {
    expect(yearsAfter(s)).toBe(0);
    expect(yearsAfter({ ...s, turn: s.turn + 7 })).toBe(1);
    expect(yearsAfter({ ...s, turn: s.turn + 40 })).toBe(10);
    expect(yearsAfter(lastBattle('signed'))).toBeNull();
  });

  it('“Let the story end here” is marked on the first card only, and never for the dead', () => {
    const ends = (x: GameState) =>
      cardView(x, registry)
        ?.choices.filter((c) => c.endsStory)
        .map((c) => c.label);
    expect(ends(s)).toEqual(['Let the story end here']);
    expect(ends(produce(s, (d) => void (d.flags[beatFlag(1)] = true)))).toEqual([]);
    expect(ends(firstYear('died'))).toEqual([]);
  });

  it('the map is the peace’s, and says what changed since', () => {
    expect(warView(s)).toMatchObject({ phase: 'peace', outcome: 'truce', held: 2, fights: [], sincePeace: [] });
    const now = later(s, (d) => {
      seized(d, 'fac_bellona', 'loc_agea', d.turn - 3);
      seized(d, 'fac_julii', 'loc_hellas', d.turn - 3);
      const was = s.world.locations.loc_hellas?.controller;
      if (was) seized(d, was, 'loc_hellas');
    });
    expect(warView(now)?.sincePeace.map((p) => p.name)).toEqual(['Agea']);
  });

  it('somebody who went away is nowhere on the map until a card moves them', () => {
    const gone = produce(s, (d) => void (d.flags[HOME_FLAG] = 'away'));
    expect(playerView(gone).away).toBe(true);
    expect(warView(gone)?.places.some((p) => p.here)).toBe(false);
    const place = s.world.locations.loc_hellas;
    if (!place || !gone.player) throw new Error('no Hellas');
    const found = {
      ...gone,
      player: { ...gone.player, left: [{ turn: gone.turn, place, ledger: gone.world.ledger }] },
    };
    expect(playerView(found).away).toBe(false);
    // Whoever fled to Luna is there, until they leave it too.
    const fled = firstYear('fled');
    expect(playerView(fled)).toMatchObject({ away: false, location: { id: 'loc_luna' } });
    expect(playerView(produce(fled, (d) => void (d.flags[HOME_FLAG] = 'away'))).away).toBe(true);
  });

  it('the dead have a page with nothing to measure', () => {
    expect(playerView(firstYear('died'))).toMatchObject({ dead: true, exposure: null, command: null });
  });
});

describe('the result of the war’s last card', () => {
  it('is Act 4’s: its places and meters still count', () => {
    const before = lastBattle('signed');
    const after = pick(before, WARS.signed[2]);
    expect(after.act).toBe(5);
    expect(warView(asWarsEnd(after))?.phase).toBe('over');
    const moved = produce(after, (d) => {
      if (d.player) d.player.exposure = 55;
    });
    expect(resultChanges(before, moved)).toContainEqual({
      k: 'meter',
      meter: 'exposure',
      from: before.player?.exposure,
      to: 55,
    });
  });
});

it('the result of a card that ends the years keeps their look until the end screen', () => {
  for (const [war, label] of [
    ['signed', /^Let the story end here$/],
    ['died', /./],
  ] as const) {
    const shown = behindResult(pick(firstYear(war), label), false);
    expect(playerView(shown)).toMatchObject({ act: 5, exposure: null, command: null, dead: war === 'died' });
    expect(warView(shown)?.phase).toBe('peace');
  }
});

describe('news of the years', () => {
  const s = firstYear('border');
  const news = (edit: Mutate) => meanwhile(s, later(s, edit));
  const texts = (edit: Mutate) => news(edit)[0]?.entries.map((e) => e.text);

  it('tells of people you know, not of strangers', () => {
    const [kin] = family(s);
    if (!kin) throw new Error('no family');
    const other = stranger(s);
    expect(
      texts((d) => {
        kill(d, other);
        kill(d, kin);
        happened(d, { type: 'birth', text: 'A child was born.', refs: ['npc_new', kin, 'fac_julii'] });
        happened(d, { type: 'birth', text: 'Nobody’s child was born.', refs: ['npc_new2', other, 'fac_julii'] });
        happened(d, { type: 'invest', text: 'Money was spent.', refs: ['loc_lykos'] });
      }),
    ).toEqual([`${s.npcs[kin]?.name ?? ''} died of old age.`, 'A child was born.']);
  });

  it('gives a place and a house one line each, the last, and nothing for a place that came back', () => {
    const holder = s.world.locations.loc_hellas?.controller;
    if (!holder) throw new Error('no Hellas');
    expect(
      texts((d) => {
        seized(d, 'fac_julii', 'loc_agea');
        seized(d, 'fac_bellona', 'loc_agea');
        seized(d, 'fac_bellona', 'loc_hellas');
        seized(d, holder, 'loc_hellas');
        happened(d, { type: 'succession', text: 'First.', refs: ['fac_julii'] });
        happened(d, { type: 'succession', text: 'Second.', refs: ['fac_julii'] });
      }),
    ).toEqual(['fac_bellona seized loc_agea.', 'Second.']);
  });

  it('keeps to its lines, people first, oldest first, and counts the rest', () => {
    const [kin] = family(s);
    if (!kin) throw new Error('no family');
    const [group] = news((d) => {
      for (let i = 0; i < 7; i++)
        happened(d, { type: 'succession', text: `Head ${String(i)}.`, refs: [`fac_${String(i)}`] });
      kill(d, kin);
    });
    expect(group?.entries).toHaveLength(YEARS_NEWS_MAX_LINES);
    expect(group?.entries.at(-1)?.tag).toBe('death');
    expect(group?.more).toBe(8 - YEARS_NEWS_MAX_LINES);
  });

  it('is an empty group when nothing reached you, and none when no time passed', () => {
    expect(news(() => undefined)).toMatchObject([{ entries: [], more: 0 }]);
    expect(
      meanwhile(
        s,
        produce(s, (d) => {
          kill(d, stranger(s));
        }),
      ),
    ).toEqual([]);
  });

  it('a death or a place is in the news, not a chip; health still is one', () => {
    const [kin] = family(s);
    const after = later(s, (d) => {
      if (kin) kill(d, kin);
      seized(d, 'fac_bellona', 'loc_agea');
      if (d.player) Object.assign(d.player, { morale: 71, command: 1, exposure: 2 });
    });
    expect(resultChanges(s, after)).toEqual([{ k: 'meter', meter: 'morale', from: s.player?.morale, to: 71 }]);
  });
});

describe('the end', () => {
  it('stopped at once, or dead: everything reads as Act 4’s', () => {
    for (const [war, label] of [
      ['signed', /^Let the story end here$/],
      ['died', /./],
    ] as const) {
      const end = pick(firstYear(war), label);
      const old = asWarsEnd(end);
      expect(actShown(end)).toBe(4);
      expect(yearsAfter(end)).toBeNull();
      expect(runSummary(end)).toEqual(runSummary(old));
      expect(runSummary(end).years).toBeNull();
      expect(playerView(end)).toEqual(playerView(old));
      expect(playerView(end).command).not.toBeNull();
      expect(warView(end)).toEqual(warView(old));
      expect(warView(end)?.phase).toBe('over');
      expect(endWords(end)).toEqual({ text: end.lastResult?.endText, closing: null });
    }
    const kept = pick(firstYear('signed'), /^Let the story end here$/);
    expect(endWords(kept).text).toBe(kept.ending?.text);
  });

  it('played to the last page: the ending’s text, the closing words, and what came of the years', () => {
    const end = lastPage('border');
    expect(endWords(end)).toEqual({ text: end.ending?.text, closing: CLOSING });
    const run = runSummary(end);
    expect(run.years).toMatchObject({
      count: 10,
      home: { how: 'post' },
      door: { how: 'settled' },
      built: 'school',
      kin: 'kept',
      told: 'true',
    });
    expect(run.years?.door?.who?.name).toMatch(/^Cassius/);
    expect(run.acts.map((a) => a.act)).toEqual([1, 2, 3, 4]);
    expect(run.acts[3]?.seasons).toBe(runSummary(asWarsEnd(firstYear('border'))).acts[3]?.seasons);
    expect(run).toMatchObject({ exposure: null, command: null, sonsTrust: null, sonsGone: false });
  });

  it('ten years of history don’t change what the Sons held, only the map', () => {
    const end = lastPage('border', (d) => {
      seized(d, 'fac_augustus', 'loc_lykos', d.turn - 9);
      seized(d, 'fac_sons', 'loc_hellas');
    });
    expect(runSummary(end).act4?.held.map((h) => h.name)).toEqual(['Lykos']);
    expect(
      warView(end)
        ?.places.filter((p) => p.sons)
        .map((p) => p.location.name),
    ).toEqual(['Hellas']);
  });

  it('closing words that only repeat the ending are not said twice; an unknown answer has no row', () => {
    const end = lastPage('border', (d) => {
      if (d.lastResult) d.lastResult.endText = d.ending?.text ?? null;
      d.flags[DOOR_FLAG] = 'x';
    });
    expect(endWords(end).closing).toBeNull();
    expect(runSummary(end).years?.door).toBeNull();
    expect(runSummary(lastPage('border', (d) => void (d.flags[HOME_FLAG] = 'away'))).years?.home?.place).toBeNull();
  });
});
