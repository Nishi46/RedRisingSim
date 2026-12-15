import { describe, expect, it } from 'vitest';
import type { EventId, GameState } from '../../src/sim';
import { causeSummary, eventEntities, eventTypeLabel, filterChronicle, traceCauses } from '../../src/viewer/selectors';
import { canonHistory, chronicleState, ev, lastOf } from './selectors-fixtures';

const ids = (events: readonly { id: string }[]): string[] => events.map((e) => e.id);

describe('filterChronicle', () => {
  const s = chronicleState();

  it('returns everything newest first with no filter', () => {
    expect(ids(filterChronicle(s))).toEqual([
      'we_00007',
      'we_00006',
      'we_00005',
      'we_00004',
      'we_00003',
      'we_00002',
      'we_00001',
    ]);
  });

  it('filters by entity, types, tags, text and turn range', () => {
    expect(ids(filterChronicle(s, { entity: 'fac_bellona' }))).toEqual(['we_00007']);
    expect(ids(filterChronicle(s, { types: ['riot', 'revolt'] }))).toEqual(['we_00006', 'we_00005']);
    expect(ids(filterChronicle(s, { tags: ['economy', 'unrest'] }))).toEqual(['we_00005', 'we_00001']);
    expect(ids(filterChronicle(s, { text: 'CRACKED' }))).toEqual(['we_00002']);
    expect(ids(filterChronicle(s, { fromTurn: 3, toTurn: 4 }))).toEqual(['we_00004', 'we_00003']);
    expect(ids(filterChronicle(s, { entity: 'loc_lykos', types: ['crackdown'], fromTurn: 3 }))).toEqual([
      'we_00004',
      'we_00003',
    ]);
  });

  it('treats empty type/tag lists and blank text as no filter', () => {
    expect(filterChronicle(s, { types: [], tags: [], text: '  ' })).toHaveLength(7);
  });

  it('is empty for an unknown entity', () => {
    expect(filterChronicle(s, { entity: 'npc_nope' })).toEqual([]);
  });
});

describe('traceCauses', () => {
  const s = chronicleState();

  it('flattens the cause tree depth-first, marking events already shown', () => {
    const rows = traceCauses(s, 'we_00006').map((r) => `${String(r.depth)}:${r.event.id}${r.repeated ? '*' : ''}`);
    expect(rows).toEqual([
      '0:we_00006',
      '1:we_00002',
      '2:we_00001',
      '1:we_00003',
      '2:we_00001*',
      '1:we_00004',
      '2:we_00001*',
      '1:we_00001*',
      '1:we_00005',
      '2:we_00002*',
    ]);
  });

  it('never expands a repeated event: nothing sits directly under a repeat', () => {
    const rows = traceCauses(s, 'we_00006');
    rows.forEach((r, i) => {
      const next = rows[i + 1];
      if (r.repeated && next) expect(next.depth).toBeLessThanOrEqual(r.depth);
    });
    expect(rows.filter((r) => !r.repeated).map((r) => r.event.id)).toEqual([...new Set(rows.map((r) => r.event.id))]);
  });

  it('stops expanding at maxDepth', () => {
    expect(traceCauses(s, 'we_00006', 1).map((r) => r.depth)).toEqual([0, 1, 1, 1, 1, 1]);
    expect(traceCauses(s, 'we_00006', 0)).toHaveLength(1);
  });

  it('skips causes missing from the chronicle and is empty for unknown ids', () => {
    const broken: GameState = { ...s, chronicle: [ev(1, 1, 'riot', ['loc_lykos'], [99])] };
    expect(traceCauses(broken, 'we_00001')).toHaveLength(1);
    expect(traceCauses(s, 'we_99999')).toEqual([]);
  });

  it('survives a cycle without looping', () => {
    const cyclic: GameState = { ...s, chronicle: [ev(1, 1, 'riot', [], [2]), ev(2, 1, 'riot', [], [1])] };
    expect(traceCauses(cyclic, 'we_00001').map((r) => r.repeated)).toEqual([false, false, true]);
  });

  it('shows each event of a canon revolt expanded once', () => {
    const end = lastOf(canonHistory());
    const revolt = end.chronicle.find((e) => e.type === 'revolt');
    expect(revolt).toBeDefined();
    const rows = traceCauses(end, revolt?.id as EventId);
    const expanded = rows.filter((r) => !r.repeated).map((r) => r.event.id);
    expect(new Set(expanded).size).toBe(expanded.length);
    expect(rows.length).toBeGreaterThan(5);
  });
});

describe('causeSummary', () => {
  it('groups direct causes and follows the main one', () => {
    expect(causeSummary(chronicleState(), 'we_00006')).toBe('Revolt ← Crackdown ×3 + Shortfall + Riot ← Shortfall');
  });

  it('is just the label for a root event and empty for unknown ids', () => {
    expect(causeSummary(chronicleState(), 'we_00001')).toBe('Shortfall');
    expect(causeSummary(chronicleState(), 'we_99999')).toBe('');
  });

  it('mentions crackdown and shortfall for a real canon revolt', () => {
    const end = lastOf(canonHistory());
    const revolt = end.chronicle.find((e) => e.type === 'revolt');
    const text = causeSummary(end, revolt?.id as EventId);
    expect(text).toMatch(/^Revolt ← /);
    expect(text).toContain('Crackdown ×');
    expect(text).toContain('Shortfall');
    expect(text.length).toBeLessThan(120);
  });
});

describe('eventEntities', () => {
  it("is the event refs plus its direct causes' refs, de-duplicated", () => {
    const s = chronicleState();
    expect(eventEntities(s, 'we_00006')).toEqual(['loc_lykos', 'fac_augustus', 'fac_sons']);
    expect(eventEntities(s, 'we_00007')).toEqual(['fac_bellona']);
    expect(eventEntities(s, 'we_99999')).toEqual([]);
  });
});

describe('eventTypeLabel', () => {
  it('labels every type', () => {
    expect(eventTypeLabel('quota_shortfall')).toBe('Shortfall');
    expect(eventTypeLabel('war_declared')).toBe('War');
  });
});
