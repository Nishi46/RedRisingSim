import { describe, expect, it } from 'vitest';
import { canonContent } from '../../src/content';
import type { WorldEvent, WorldEventType } from '../../src/sim';
import {
  MARK_LABEL_LINES,
  notableEvents,
  timelineMarks,
  visibleFrom,
  type TimelineMarksInput,
} from '../../src/viewer/selectors';
import { createWorldStore } from '../../src/viewer/worldStore';
import { fixtureState } from '../fixtures/world';

let seq = 0;
const ev = (type: WorldEventType, turn: number, text = `${type} at ${String(turn)}`): WorldEvent => ({
  id: `we_${String(++seq).padStart(5, '0')}`,
  turn,
  type,
  scope: 'world',
  text,
  refs: [],
  causes: [],
  deltas: [],
  tags: [],
});
const marks = (input: Partial<TimelineMarksInput>) =>
  timelineMarks({ events: [], interventions: [], startYear: 737, maxSeasons: 400, bucket: 1, ...input });

describe('notableEvents', () => {
  it('keeps revolts, house falls and war declarations, in chronicle order', () => {
    const chronicle = [ev('riot', 1), ev('war_declared', 2), ev('battle', 3), ev('revolt', 3), ev('house_fall', 9)];
    const state = fixtureState((d) => {
      d.chronicle = chronicle;
    });
    expect(notableEvents(state).map((e) => e.type)).toEqual(['war_declared', 'revolt', 'house_fall']);
  });
});

describe('where a mark sits and lands', () => {
  it('an event of turn t is first visible at cursor t + 1, for every event the engine emits', () => {
    const { getState } = createWorldStore({ content: canonContent, seed: 3, maxSeasons: 40 });
    getState().addIntervention(4, { kind: 'setQuota', quota: 50 });
    getState().scrubTo(40);
    const { history, interventions, maxSeasons } = getState();
    const all = history[40]?.chronicle ?? [];
    expect(all.length).toBeGreaterThan(0);
    for (const e of all) {
      const at = visibleFrom(e.turn, maxSeasons);
      expect(history[at]?.chronicle.some((x) => x.id === e.id)).toBe(true);
      expect(history[at - 1]?.chronicle.some((x) => x.id === e.id)).toBe(false);
    }
    const [mark] = marks({ interventions: interventions.map((i) => ({ turn: i.turn, text: 'x' })), maxSeasons });
    const applied = all.find((e) => e.type === 'intervention');
    expect(applied).toBeDefined();
    expect(history[mark?.land ?? -1]?.chronicle.some((e) => e.id === applied?.id)).toBe(true);
    expect(history[(mark?.land ?? 0) - 1]?.chronicle.some((e) => e.id === applied?.id)).toBe(false);
  });

  it('puts a lone event where its click lands, and names the season it happened in', () => {
    expect(marks({ events: [ev('revolt', 5, 'Lykos rose.')] })).toEqual([
      { id: 'revolt:6', kind: 'revolt', at: 6, land: 6, label: 'Revolt, Summer 738: Lykos rose.' },
    ]);
  });

  it('never goes past the last season', () => {
    expect(marks({ interventions: [{ turn: 400, text: 'x' }] })[0]).toMatchObject({ at: 400, land: 400 });
  });
});

describe('merging', () => {
  it('merges same-kind marks closer than the bucket; the click lands where all of them are visible', () => {
    const out = marks({
      events: [ev('war_declared', 10, 'A.'), ev('war_declared', 13, 'B.'), ev('war_declared', 18, 'C.')],
      bucket: 8,
    });
    expect(out).toEqual([
      {
        id: 'war_declared:11',
        kind: 'war_declared',
        at: 11,
        land: 14,
        label: '2 wars, Autumn 739 to Summer 740:\nAutumn 739: A.\nSummer 740: B.',
      },
      { id: 'war_declared:19', kind: 'war_declared', at: 19, land: 19, label: 'War, Autumn 741: C.' },
    ]);
  });

  it('keeps marks of one kind at least a bucket apart, and loses no event', () => {
    const events = Array.from({ length: 120 }, (_, i) => ev('war_declared', i * 3));
    const out = marks({ events, bucket: 10 });
    out.slice(1).forEach((m, i) => {
      expect(m.at - (out[i]?.at ?? 0)).toBeGreaterThanOrEqual(10);
    });
    const counted = out.reduce((n, m) => n + Number(/^(\d+) wars/.exec(m.label)?.[1] ?? 1), 0);
    expect(counted).toBe(120);
  });

  it('never merges different kinds', () => {
    const events = [ev('war_declared', 5), ev('revolt', 5), ev('house_fall', 5)];
    const out = marks({ events, interventions: [{ turn: 5, text: 'x' }], bucket: 50 });
    expect(out.map((m) => m.kind)).toEqual(['house_fall', 'revolt', 'war_declared', 'intervention']);
  });

  it('one season reads as one season, and a long list is cut short', () => {
    const n = MARK_LABEL_LINES + 2;
    const events = Array.from({ length: n }, (_, i) => ev('house_fall', 4, `House ${String(i)} fell.`));
    const lines = marks({ events })[0]?.label.split('\n') ?? [];
    expect(lines[0]).toBe(`${String(n)} house falls, Spring 738:`);
    expect(lines).toHaveLength(MARK_LABEL_LINES + 2);
    expect(lines.at(-1)).toBe('and 2 more');
  });

  it('a later event never moves or renames an earlier mark', () => {
    const events = [2, 4, 9, 15, 16, 30].map((t) => ev('revolt', t));
    const before = marks({ events: events.slice(0, 4), bucket: 6 }).map((m) => m.id);
    expect(
      marks({ events, bucket: 6 })
        .map((m) => m.id)
        .slice(0, before.length),
    ).toEqual(before);
  });
});

it('orders marks by season whatever order the interventions were added in', () => {
  const out = marks({
    events: [ev('revolt', 20)],
    interventions: [
      { turn: 30, text: 'late' },
      { turn: 10, text: 'early' },
    ],
  });
  expect(out.map((m) => m.at)).toEqual([11, 21, 31]);
  expect(out[0]?.label).toBe('Intervention, Autumn 739: early');
});
