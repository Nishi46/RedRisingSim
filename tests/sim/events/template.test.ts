import { describe, expect, it } from 'vitest';
import type { EventDef } from '../../../src/sim/events/dsl';
import { render, templateProblems, templateVars } from '../../../src/sim/events/template';
import { gameState } from '../../fixtures/game';

const event = (over: Partial<EventDef> = {}): EventDef => ({
  id: 'a1.test.card',
  act: 1,
  kind: 'ambient',
  cast: { friend: { tags: ['family'] }, lord: { faction: 'fac_augustus' } },
  title: 'A test',
  text: '{friend.name} looks at you.',
  choices: [
    { label: 'Nod to {friend.firstName}', effects: [], resultText: 'You nod.' },
    { label: 'Walk away', effects: [] },
  ],
  ...over,
});

describe('templateVars', () => {
  it('lists every variable in order', () => {
    expect(templateVars('{friend.name} and {player.name} at {here.name}; {friend.name}')).toEqual([
      { root: 'friend', field: 'name', raw: '{friend.name}' },
      { root: 'player', field: 'name', raw: '{player.name}' },
      { root: 'here', field: 'name', raw: '{here.name}' },
      { root: 'friend', field: 'name', raw: '{friend.name}' },
    ]);
  });

  it('finds nothing in plain text', () => {
    expect(templateVars('The mine is quiet.')).toEqual([]);
  });
});

describe('render', () => {
  const s = gameState();
  const cast = { friend: 'npc_mara', lord: 'npc_nero' } as const;

  it('fills player, here and role variables', () => {
    expect(render('{player.name} meets {friend.name} at {here.name}.', s, cast)).toBe(
      'Ash of Lykos meets Mara at Lykos.',
    );
  });

  it('gives a role’s first name', () => {
    expect(render('{lord.firstName} ({lord.name})', s, cast)).toBe('Nero (Nero au Augustus)');
    expect(render('{friend.firstName}', s, cast)).toBe('Mara');
  });

  it('gives the whole name when someone else on the card has the same first name', () => {
    const twins = gameState((d) => {
      const lord = d.npcs[cast.lord];
      const friend = d.npcs[cast.friend];
      if (!lord || !friend) throw new Error('no cast');
      lord.name = 'Quintus au Junii';
      friend.name = 'Quintus au Caecilii';
    });
    expect(render('Back {lord.firstName}', twins, cast)).toBe('Back Quintus au Junii');
    expect(render('Back {friend.firstName}', twins, cast)).toBe('Back Quintus au Caecilii');
    expect(render('Back {lord.firstName}', twins, { lord: cast.lord })).toBe('Back Quintus');
    expect(render('Back {lord.firstName}', twins, { lord: cast.lord, same: cast.lord })).toBe('Back Quintus');
  });

  it('leaves text with no variables, and lone braces, as is', () => {
    expect(render('Dig { deeper }.', s, cast)).toBe('Dig { deeper }.');
  });

  it('throws on an unknown field, naming the variable', () => {
    expect(() => render('{friend.age}', s, cast)).toThrow(/\{friend\.age\}/);
    expect(() => render('{player.health}', s, cast)).toThrow(/\{player\.health\}/);
    expect(() => render('{here.unrest}', s, cast)).toThrow(/\{here\.unrest\}/);
  });

  it('throws on an unbound role, naming the variable', () => {
    expect(() => render('{rival.name}', s, cast)).toThrow(/\{rival\.name\}/);
  });

  it('throws when the cast names an NPC that does not exist', () => {
    expect(() => render('{friend.name}', s, { friend: 'npc_nobody' })).toThrow(/npc_nobody/);
  });

  it('throws on player or here when there is no player', () => {
    const noPlayer = gameState((d) => {
      d.player = null;
    });
    expect(() => render('{player.name}', noPlayer, cast)).toThrow(/\{player\.name\}/);
    expect(() => render('{here.name}', noPlayer, cast)).toThrow(/\{here\.name\}/);
  });
});

describe('templateProblems', () => {
  it('is empty for a clean event', () => {
    expect(templateProblems(event())).toEqual([]);
  });

  it('reports a role not declared in cast, with the event id, place and variable', () => {
    const problems = templateProblems(event({ text: '{rival.name} sneers.' }));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('a1.test.card');
    expect(problems[0]).toContain('text');
    expect(problems[0]).toContain('{rival.name}');
  });

  it('reports an unknown field and an unknown built-in field', () => {
    const problems = templateProblems(event({ title: '{friend.age}', text: '{player.health} at {here.unrest}' }));
    expect(problems).toHaveLength(3);
    expect(problems.join('\n')).toMatch(/title.*\{friend\.age\}/);
    expect(problems.join('\n')).toContain('{player.health}');
    expect(problems.join('\n')).toContain('{here.unrest}');
  });

  it('reports a variable on an optional role, which may be unbound', () => {
    const problems = templateProblems(
      event({ cast: { friend: { tags: ['family'] }, ghost: { optional: true } }, text: '{ghost.name} whispers.' }),
    );
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/optional/);
    expect(problems[0]).toContain('{ghost.name}');
  });

  it('checks choice labels and result texts', () => {
    const problems = templateProblems(
      event({
        choices: [
          { label: 'Ask {foe.name}', effects: [] },
          { label: 'Leave', effects: [], resultText: '{foe.firstName} watches you go.' },
        ],
      }),
    );
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/choice 1 label/);
    expect(problems[1]).toMatch(/choice 2 resultText/);
  });

  it('checks chronicle, roll pass/fail and end texts inside effects, recursively', () => {
    const problems = templateProblems(
      event({
        choices: [
          {
            label: 'Fight',
            effects: [
              { k: 'chronicle', text: '{a.name} fell.' },
              {
                k: 'roll',
                stat: 'might',
                dc: 10,
                passText: '{b.name}',
                failText: '{c.name}',
                pass: [{ k: 'chronicle', text: '{d.name}' }],
                fail: [{ k: 'end', status: 'dead', text: '{e.name}' }],
              },
            ],
          },
          { label: 'Flee', effects: [] },
        ],
      }),
    );
    const all = problems.join('\n');
    for (const v of ['{a.name}', '{b.name}', '{c.name}', '{d.name}', '{e.name}']) expect(all).toContain(v);
    expect(problems).toHaveLength(5);
    expect(all).toMatch(/choice 1 effect 2 \(roll\) pass effect 1 \(chronicle\) text.*\{d\.name\}/);
  });

  it('reports a lone brace as a likely typo', () => {
    const problems = templateProblems(event({ text: '{friend.name looks at you.' }));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/brace/);
    expect(templateProblems(event({ text: 'Done }' }))).toHaveLength(1);
  });

  it('reports a role named after a built-in root', () => {
    const problems = templateProblems(event({ cast: { friend: {}, player: {} } }));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/player/);
  });
});
