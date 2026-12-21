// The text of a game played in the terminal (ticket 3.7, `npm run simulate -- --interactive`): the card as lines, the
// typed answer read as a choice, and what happened after it.

import { describe, expect, it } from 'vitest';
import { advance, getPending, startGame } from '../../../src/sim/events/advance';
import type { EventDef } from '../../../src/sim/events/dsl';
import { buildRegistry } from '../../../src/sim/events/registry';
import { cardLines, parseChoice, statusLine, turnLines } from '../../../src/sim/events/transcript';
import { card, commonDay } from '../../fixtures/events';
import { gameState } from '../../fixtures/game';

const choiceCard: EventDef = card('t.cli.choices', {
  kind: 'spine',
  unique: true,
  cast: { friend: { tags: ['family'], opinion: [50, 100] } },
  title: 'A hard shift',
  text: '{friend.name} waves you over.',
  choices: [
    {
      label: 'Lift the beam',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [{ k: 'player', field: 'morale', d: 5 }],
          fail: [{ k: 'player', field: 'health', d: -10 }],
          passText: 'It lifts.',
          failText: 'It slips.',
        },
      ],
    },
    { label: 'Walk away', effects: [{ k: 'chronicle', text: '{player.name} walked away from {friend.name}.' }] },
    {
      label: 'Quote the elders',
      requires: [{ k: 'stat', stat: 'lore', op: '>=', v: 9 }],
      effects: [],
    },
  ],
});

const deathCard: EventDef = card('t.cli.death', {
  kind: 'spine',
  unique: true,
  choices: [
    { label: 'Go down', effects: [{ k: 'end', status: 'dead', text: 'The dark takes you.' }] },
    { label: 'Stay', effects: [] },
  ],
});

const reg = buildRegistry([choiceCard, commonDay]);
const started = startGame(gameState(), reg);
const view = getPending(started, reg);
if (!view) throw new Error('fixture: no card');

describe('statusLine', () => {
  it('gives the season, the player, where they are and their meters', () => {
    expect(statusLine(started)).toBe('Spring 737 · Act 1 · Ash of Lykos at Lykos · health 80 · morale 60');
  });
});

describe('cardLines', () => {
  it('shows the title, the text with names filled in, and numbered choices with their odds', () => {
    const lines = cardLines(view);
    expect(lines[0]).toBe('A hard shift');
    expect(lines).toContain('Mara waves you over.');
    expect(lines).toContain('  1. Lift the beam (risky)');
    expect(lines).toContain('  2. Walk away');
  });

  it('marks a disabled choice and says why', () => {
    expect(cardLines(view)).toContain('  3. Quote the elders [needs lore at least 9]');
  });

  it("never shows a story flag's name: a choice shut by the story says so in the story's terms", () => {
    const secret = card('t.cli.secret', {
      kind: 'spine',
      unique: true,
      choices: [
        { label: 'Sing the old song', requires: [{ k: 'flag', flag: 't.knows_song' }], effects: [] },
        { label: 'Hum', requires: [{ k: 'flag', flag: 't.path', op: '==', v: 'sons' }], effects: [] },
        { label: 'Stay quiet', effects: [] },
      ],
    });
    const r = buildRegistry([secret]);
    const v = getPending(startGame(gameState(), r), r);
    const lines = v ? cardLines(v) : [];
    expect(lines).toContain('  1. Sing the old song [needs something from earlier in your story]');
    expect(lines).toContain('  2. Hum [needs something from earlier in your story]');
    expect(lines.join('\n')).not.toMatch(/t\.knows_song|t\.path|flag/);
  });
});

describe('parseChoice', () => {
  it('reads a 1-based number as the choice index', () => {
    expect(parseChoice('2', view)).toEqual({ choice: 1 });
    expect(parseChoice(' 1 ', view)).toEqual({ choice: 0 });
  });

  it('refuses a disabled choice with its reason', () => {
    expect(parseChoice('3', view)).toEqual({ error: 'Choice 3 needs lore at least 9.' });
  });

  it('refuses anything else, saying what to type', () => {
    for (const bad of ['', '0', '4', 'two', '1.5', '-1']) {
      expect(parseChoice(bad, view)).toEqual({ error: 'Type a number from 1 to 3, or q to quit.' });
    }
  });
});

describe('turnLines', () => {
  it("gives the choice's result, the story lines it wrote, and the new season", () => {
    const after = advance(started, { choice: 1 }, reg);
    const lines = turnLines(started, after);
    expect(lines).toContain('Ash of Lykos walked away from Mara.');
    expect(lines.at(-1)).toBe(statusLine(after));
  });

  it('gives a roll its pass or fail text', () => {
    const after = advance(started, { choice: 0 }, reg);
    expect(turnLines(started, after).some((l) => l === 'It lifts.' || l === 'It slips.')).toBe(true);
  });

  it('includes world news from where the player is, and leaves out the rest of the world', () => {
    const after = advance(started, { choice: 1 }, reg);
    const here = after.chronicle.filter((e) => e.scope === 'world' && e.refs.includes('loc_lykos'));
    const away = after.chronicle.filter((e) => e.scope === 'world' && !e.refs.includes('loc_lykos'));
    const lines = turnLines(started, after);
    for (const e of here) expect(lines).toContain(`  ${e.text}`);
    for (const e of away) expect(lines).not.toContain(`  ${e.text}`);
  });

  it('ends with the ending and its text when the game is over', () => {
    const r = buildRegistry([deathCard, commonDay]);
    const s = startGame(gameState(), r);
    const over = advance(s, { choice: 0 }, r);
    expect(turnLines(s, over).slice(-2)).toEqual(['The dark takes you.', '== You died. ==']);
  });
});
