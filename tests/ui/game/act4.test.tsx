// @vitest-environment jsdom
// Act 4 on the game screen (ticket A4.5; game.md § Act 4 on the game screen): the pieces by hand-built views, then the
// whole screen over the real store, cards and world.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { darrow, canonContent, lykosRed } from '../../../src/content';
import type { CardView, Change, GameState, LocId } from '../../../src/sim';
import { FATE_FLAG } from '../../../src/sim/constants';
import { createGameStore } from '../../../src/store/gameStore';
import { slotKey, type SaveStorage } from '../../../src/store/save';
import { EventCard, type EventCardProps } from '../../../src/ui/game/EventCard';
import { GameScreen } from '../../../src/ui/game/GameScreen';
import { GameStoreProvider } from '../../../src/ui/game/GameStoreContext';
import { PlayerPanel, StatusStrip } from '../../../src/ui/game/PlayerPanel';
import { ResultView } from '../../../src/ui/game/ResultView';
import { SideTabs } from '../../../src/ui/game/side/SideTabs';
import { WarSection } from '../../../src/ui/game/side/WarSection';
import { WarRow, type Front } from '../../../src/ui/game/war';
import { atBeat, morningAfter, registry, saveText, sonsHold, STRIKE, strikeEve } from '../../fixtures/act4';
import { AUGUSTUS, choice, doran, RIM, saboteur, SONS, tragedyResult, warOn } from './views';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const front = (over: Partial<Front> = {}): Front => ({
  side: 'rising',
  standard: SONS.mark,
  war: warOn(),
  onShow: vi.fn(),
  ...over,
});
const text = (el: Element | null | undefined) => el?.textContent.replace(/\s+/g, ' ').trim();

describe('the You panel on each side', () => {
  it('the rising: Red as everyone knows, no meter and no patron, and the army’s note', () => {
    const player = doran({
      act: 4,
      presentedColor: 'gold',
      side: 'rising',
      secretOut: true,
      standard: SONS.mark,
      command: 52,
      sonsTrust: 1,
    });
    const { container } = render(<PlayerPanel player={player} changes={[]} />);
    expect(text(container)).toContain('Red · as everyone knows');
    expect(text(container)).toContain('with a Gold’s face');
    expect(text(container)).toContain('With the rising');
    expect(text(container)).toContain('your army: the more of it, the harder the Sons fight');
    expect(screen.getByText('The Sons doubt you. Some cells act without you')).toBeTruthy();
    expect(screen.queryByRole('img', { name: /Exposure/ })).toBeNull();
    cleanup();
    render(<PlayerPanel player={{ ...player, sonsTrust: 2 }} changes={[]} />);
    expect(screen.getByText('The Sons trust you')).toBeTruthy();
  });

  it('the Society: Gold and still hidden, with the patron, or the Society once the patron has gone', () => {
    const player = doran({
      act: 4,
      presentedColor: 'gold',
      passing: true,
      side: 'gold',
      standard: AUGUSTUS.mark,
      exposure: 62,
      command: 41,
      patron: { kind: 'house', fac: 'fac_augustus', name: 'House Augustus' },
    });
    const { container, rerender } = render(<PlayerPanel player={player} changes={[]} />);
    expect(text(container)).toContain('born Red, a secret');
    expect(text(container)).toContain('at Lykos · serving House Augustus');
    expect(text(container)).toContain('With the Society, still hidden');
    expect(text(container)).toContain('forces loyal to you: the more, the harder the houses fight');
    rerender(<PlayerPanel player={{ ...player, servingFallen: true }} changes={[]} />);
    expect(text(container)).toContain('at Lykos · serving the Society');
  });

  it('found out on the Gold side: the badge turns, and nothing still says it is a secret', () => {
    const player = doran({ act: 4, presentedColor: 'gold', side: 'gold', secretOut: true, exposure: 100, command: 9 });
    const { container } = render(<PlayerPanel player={player} changes={[]} />);
    expect(text(container)).toContain('Red · as everyone knows');
    expect(text(container)).not.toMatch(/secret|still hidden|serving|loyal to you|your army/);
    expect(screen.getByRole('img', { name: 'Exposure 100 of 100' })).toBeTruthy();
  });

  it('the status strip’s pip follows the badge', () => {
    const pip = (secretOut: boolean) => {
      const player = doran({ presentedColor: 'gold', secretOut });
      const { container } = render(<StatusStrip player={player} open={false} onToggle={vi.fn()} />);
      const style = container.querySelector('.game-pip')?.getAttribute('style');
      cleanup();
      return style;
    };
    expect(pip(false)).toContain('gold');
    expect(pip(true)).toContain('red');
  });

  it('a rise in Exposure reads as a loss, and a fall as a gain; other meters the other way round', () => {
    const way = (change: Change, label: string) => {
      render(<PlayerPanel player={doran({ exposure: 50 })} changes={[change]} />);
      const chip = screen.getByLabelText(label).getAttribute('data-way');
      cleanup();
      return chip;
    };
    expect(way({ k: 'meter', meter: 'exposure', from: 45, to: 50 }, 'Exposure up 5')).toBe('worse');
    expect(way({ k: 'meter', meter: 'exposure', from: 55, to: 50 }, 'Exposure down 5')).toBe('better');
    expect(way({ k: 'meter', meter: 'morale', from: 70, to: 78 }, 'Morale up 8')).toBe('better');
    expect(way({ k: 'meter', meter: 'morale', from: 80, to: 78 }, 'Morale down 2')).toBe('worse');
  });
});

describe('the war row', () => {
  it('says the side and the count, and names what its button does, starting with what it shows', () => {
    const f = front();
    render(<WarRow {...f} />);
    expect(screen.getByText('With the rising')).toBeTruthy();
    const button = screen.getByRole('button', {
      name: 'Sons hold 2 of 9 · a truce if it ended this season. Show the war in the World tab',
    });
    expect(button.textContent).toBe('Sons hold 2 of 9 · a truce');
    fireEvent.click(button);
    expect(f.onShow).toHaveBeenCalledOnce();
  });

  it('a war that is over has no "if", and a mask that is off no side line', () => {
    render(<WarRow {...front({ side: 'gold', standard: null, war: warOn({ phase: 'over', outcome: 'freed' }) })} />);
    expect(screen.queryByText(/still hidden/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Sons hold 2 of 9 · Mars freed. Show the war in the World tab' }));
  });
});

describe('The war for Mars (World tab)', () => {
  const none: ReadonlySet<LocId> = new Set();

  it('is a list of nine read row by row, with the full holder, who fights, and what is missing', () => {
    const { container } = render(<WarSection war={warOn()} changed={new Set<LocId>(['loc_yorkton'])} />);
    expect(text(container.querySelector('.game-war-now'))).toBe(
      'The Sons hold 2 of 9. If it ended this season: a truce.',
    );
    const list = screen.getByRole('list', { name: 'Who holds the nine places' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(9);
    expect(text(items[0]?.querySelector('.sr-only'))).toBe('Lykos, held by the Sons of Ares, where you are');
    expect(text(items[3]?.querySelector('.sr-only'))).toBe(
      'Yorkton, held by the Sons of Ares, changed hands, fought over',
    );
    expect(items[1]?.getAttribute('title')).toBe('Phobos, held by the Sovereign (House Lune)');
    expect(text(items[1]?.querySelector('[aria-hidden]'))).toBe('LPhobosSovereign');
    const fights = screen.getByRole('list', { name: 'Where they are fighting' });
    expect(text(fights)).toBe('Yorkton · House Augustus against the Sons of Ares');
    expect(container.textContent).toContain('At the last battle, Mars is freed if the Sons hold:');
    expect(screen.getByText('2 of 2 held')).toBeTruthy();
    expect(screen.getAllByText('not held')).toHaveLength(2);
  });

  it('words a revolt, no fighting, and never counts past two of two', () => {
    const revolt = { location: { id: 'loc_hellas', name: 'Hellas' }, kind: 'revolt', attacker: SONS } as const;
    const { container, rerender } = render(
      <WarSection war={warOn({ more: 7, fights: [{ ...revolt, holder: AUGUSTUS }] })} changed={none} />,
    );
    expect(text(container.querySelector('.game-fights'))).toBe('Hellas · in revolt against House Augustus');
    expect(screen.getByText('2 of 2 held')).toBeTruthy();
    rerender(<WarSection war={warOn({ fights: [] })} changed={none} />);
    expect(screen.getByText('No one is fighting over any of them this season.')).toBeTruthy();
  });

  it('once the story is over the rows go and the sentence says how it ended', () => {
    const now = (over: Parameters<typeof warOn>[0]) => {
      const { container } = render(<WarSection war={warOn({ fights: [], ...over })} changed={none} />);
      expect(screen.queryByText(/At the last battle/)).toBeNull();
      expect(screen.getByText('No one is fighting over any of them.')).toBeTruthy();
      const words = text(container.querySelector('.game-war-now'));
      cleanup();
      return words;
    };
    expect(now({ phase: 'over', outcome: 'freed' })).toBe('The Sons hold 2 of 9. It ended with Mars free.');
    expect(now({ phase: 'over', outcome: 'truce' })).toBe('The Sons hold 2 of 9. It ended in a truce.');
    expect(now({ phase: 'over', outcome: 'crushed' })).toBe('The Sons hold 2 of 9. It ended with the rising crushed.');
    expect(now({ phase: 'stopped' })).toBe('The Sons hold 2 of 9. It was not over when your story ended.');
  });
});

describe('cards in Act 4', () => {
  const place = {
    location: { id: 'loc_institute' as const, name: 'The Institute' },
    holder: RIM,
    fought: false,
    from: { location: { id: 'loc_olympia' as const, name: 'Olympia' }, lane: 'surface' as const },
    named: false,
  };
  const ending = (): CardView => ({
    ...saboteur(),
    choices: [
      choice({ label: 'March', place }),
      choice({ label: 'Take the lift', place: { ...place, named: true, from: { ...place.from, lane: 'orbit' } } }),
      choice({ label: 'Locked', enabled: false, reason: 'Needs more command', place }),
      choice({ label: 'Let the story end here', endsStory: true }),
    ],
  });
  const setup = (over: Partial<EventCardProps> = {}) => {
    const onChoose = vi.fn();
    render(
      <EventCard
        card={ending()}
        season="Autumn 744"
        act={4}
        side="rising"
        front={front()}
        busy={false}
        numberKeys
        pressMs={0}
        onChoose={onChoose}
        {...over}
      />,
    );
    return onChoose;
  };
  const button = (name: RegExp) => screen.getByRole('button', { name });
  const describedBy = (el: Element) =>
    text(document.getElementById(el.getAttribute('aria-describedby') ?? '') ?? undefined);
  const key = (k: string) => fireEvent.keyDown(document.activeElement ?? document.body, { key: k });

  it('a choice’s note says who holds its place and the way there; a locked choice shows its reason instead', () => {
    setup();
    expect(describedBy(button(/^March/))).toBe(
      'The Rim (House Raa and the Moon Lords) holds the Institute · by road from Olympia',
    );
    expect(describedBy(button(/^Take the lift/))).toBe(
      'The Rim (House Raa and the Moon Lords) holds it · by lift from Olympia',
    );
    expect(describedBy(button(/^Locked/))).toBe('Needs more command');
  });

  it('the place line under the title, and the strip of your side', () => {
    const at = { ...place, holder: AUGUSTUS, fought: true, from: null, named: true };
    setup({ card: { ...ending(), place: at }, side: 'gold' });
    const line = document.querySelector('.game-placeline');
    expect(text(line)).toBe('AThe Institute · held by House Augustus · fought over');
    expect(document.querySelector('.game-surface')?.getAttribute('data-surface')).toBe('act3');
    cleanup();
    setup();
    expect(document.querySelector('.game-surface')?.getAttribute('data-surface')).toBe('rising');
  });

  it('the change of sides says it is the only one', () => {
    setup({ card: { ...ending(), choices: [choice({ label: 'Go to them', joinsRising: true })] } });
    expect(describedBy(button(/^Go to them/))).toBe('You join the rising. This is the only time you can change sides.');
  });

  it('"Let the story end here" asks every time, from its number key too, and Play on gives focus back', () => {
    const onChoose = setup();
    const end = button(/^Let the story end here, ends the game$/);
    expect(describedBy(end)).toBe('This is an ending: “You rose.”');
    expect(end.getAttribute('aria-expanded')).toBe('false');
    key('4');
    const group = screen.getByRole('group', { name: 'End your story in Autumn 744?' });
    expect(end.getAttribute('aria-expanded')).toBe('true');
    expect(end.getAttribute('aria-controls')).toBe(group.id);
    const playOn = button(/^Play on$/);
    expect(document.activeElement).toBe(playOn);
    expect(describedBy(playOn)).toBe('End it here and you won’t play the war.');
    key('1');
    key('4');
    expect(onChoose).not.toHaveBeenCalled();
    fireEvent.click(playOn);
    expect(screen.queryByRole('group')).toBeNull();
    expect(document.activeElement).toBe(end);
    fireEvent.click(end);
    end.focus();
    fireEvent.click(end); // pressed while open: only focus moves
    expect(document.activeElement).toBe(button(/^Play on$/));
    fireEvent.click(button(/^End it here$/));
    expect(onChoose).toHaveBeenCalledExactlyOnceWith(3);
  });

  it('Esc closes the question wherever focus is, and another choice closes it and is played', () => {
    const menu = vi.fn();
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !e.defaultPrevented) menu();
    });
    const onChoose = setup();
    fireEvent.click(button(/^Let the story/));
    act(() => {
      (document.activeElement as HTMLElement).blur();
    });
    key('Escape');
    expect(screen.queryByRole('group')).toBeNull();
    expect(menu).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button(/^Let the story/));
    fireEvent.click(button(/^Let the story/));
    fireEvent.click(button(/^March/));
    expect(screen.queryByRole('group')).toBeNull();
    expect(onChoose).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('on the Gold side the ending is the other one', () => {
    setup({ side: 'gold' });
    expect(describedBy(button(/^Let the story/))).toBe('This is an ending: “You kept your power.”');
  });
});

describe('results in Act 4', () => {
  const show = (changes: Change[], over: Partial<Parameters<typeof ResultView>[0]> = {}) =>
    render(
      <ResultView
        result={tragedyResult({ changes, meanwhile: [] })}
        season="Winter 745"
        act={4}
        place="Agea"
        side="rising"
        front={front()}
        numberKeys
        onContinue={vi.fn()}
        onMoreNews={vi.fn()}
        {...over}
      />,
    );
  const chips = () =>
    within(screen.getByRole('list', { name: 'What changed' }))
      .getAllByRole('listitem')
      .map(text);

  it('the change of sides comes first and dissolves the frieze into the crust', () => {
    show([
      { k: 'side', to: 'rising' },
      { k: 'meter', meter: 'command', from: 41, to: 24 },
    ]);
    expect(chips()).toEqual(['You are with the rising now', 'Exposure is over: everyone knows', 'Command 41 → 24']);
    expect(document.querySelector('.game-surface')?.getAttribute('data-shift')).toBe('turning');
    cleanup();
    show([]);
    expect(document.querySelector('.game-surface')?.hasAttribute('data-shift')).toBe(false);
  });

  it('a place that changed hands is one chip with its new holder; a quiet season is Mars’s', () => {
    show([
      { k: 'place', location: { id: 'loc_elysium', name: 'Elysium' }, to: SONS, word: 'taken' },
      { k: 'place', location: { id: 'loc_yorkton', name: 'Yorkton' }, to: AUGUSTUS, word: 'lost' },
    ]);
    expect(chips()).toEqual(['Elysium taken · Sthe Sons of Ares', 'Yorkton lost · AHouse Augustus']);
    expect(screen.getByRole('heading', { name: 'Meanwhile on Mars' })).toBeTruthy();
    expect(screen.getByText('A quiet season on Mars.')).toBeTruthy();
  });
});

// ---- The whole screen, over the real store ----

/** Media queries by width, as game.css and media.ts ask for them. */
function atWidth(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => {
    const from = /min-width: (\d+)rem/.exec(query);
    return {
      matches: query.includes('reduced-motion') || (from !== null && width < Number(from[1]) * 16),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
  });
}

function play(state: GameState, choices: number[] = []) {
  const slots = new Map([[slotKey('auto'), saveText(state, choices)]]);
  const storage: SaveStorage = {
    getItem: (k) => slots.get(k) ?? null,
    setItem: (k, v) => void slots.set(k, v),
    removeItem: (k) => void slots.delete(k),
  };
  const store = createGameStore({
    content: canonContent,
    events: registry,
    player: lykosRed,
    others: [darrow],
    storage,
  });
  expect(store.getState().load('auto')).toBe(true);
  render(
    <GameStoreProvider store={store}>
      <GameScreen side={<SideTabs />} />
    </GameStoreProvider>,
  );
  return store;
}
const take = (label: RegExp) => {
  const found = screen
    .getAllByRole('button', { name: label })
    .find((b) => b.classList.contains('game-choice') && b.getAttribute('aria-disabled') === null);
  if (!found) throw new Error(`no choice ${String(label)}`);
  fireEvent.click(found);
};
const goOn = () => {
  fireEvent.click(screen.getByRole('button', { name: /^Continue/ }));
};
/** Out of the years after the war: at once for the living, after one page for the dead. */
const stopHere = () => {
  if (screen.queryByRole('button', { name: /Let the story end here/ })) {
    take(/Let the story end here/);
    const sure = screen.queryByRole('button', { name: 'End it here' });
    if (sure) fireEvent.click(sure);
  } else take(/./);
  goOn();
};
const heading = () => text(screen.getByRole('heading', { level: 1 }));
const warButton = () => screen.queryByRole('button', { name: /Show the war in the World tab/ });
const you = () => text(document.querySelector('.game-you'));

describe('the whole screen in Act 4', () => {
  it('the Strike’s result is still Act 3’s, and the war shows from the morning after', () => {
    atWidth(1440);
    play(strikeEve());
    expect(warButton()).toBeNull();
    take(STRIKE.rising);
    expect(warButton()).toBeNull();
    expect(document.querySelector('.game-surface')?.getAttribute('data-surface')).toBe('act3');
    expect(screen.getByText('Exposure is over: everyone knows')).toBeTruthy();
    goOn();
    expect(heading()).toBe('The morning after');
    expect(warButton()?.textContent).toMatch(/^Sons hold \d of 9 · /);
    expect(document.querySelector('.game-surface')?.getAttribute('data-surface')).toBe('rising');
    expect(screen.getByRole('heading', { name: 'The war for Mars' })).toBeTruthy();
  });

  it('stopping on the morning after gives Act 3’s ending, with nothing of the war and no secret kept', () => {
    atWidth(1440);
    const store = play(morningAfter('rising'));
    take(/^Let the story end here/);
    fireEvent.click(screen.getByRole('button', { name: 'End it here' }));
    goOn();
    expect(store.getState().game?.status).toBe('won');
    expect(heading()).toContain('You rose.');
    expect(warButton()).toBeNull();
    expect(screen.queryByRole('heading', { name: 'The war for Mars' })).toBeNull();
    expect(screen.queryByText('Act IV')).toBeNull();
    expect(screen.queryByText('Exposure at the end')).toBeNull();
    expect(you()).toContain('Red · as everyone knows');
    expect(you()).toContain('With the rising');
    cleanup();
    play(morningAfter('gold'));
    take(/^Let the story end here/);
    fireEvent.click(screen.getByRole('button', { name: 'End it here' }));
    goOn();
    expect(heading()).toContain('You kept your power.');
    expect(you()).toContain('born Red, a secret');
    expect(screen.getByText('Exposure at the end')).toBeTruthy();
  });

  it.each([375, 1024])('at %i px every way of closing the war gives focus back to its button', (width) => {
    atWidth(width);
    play(morningAfter('rising'));
    const open = () => {
      const b = warButton();
      if (!b) throw new Error('no war button');
      fireEvent.click(b);
      expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'World' }));
    };
    const back = () => {
      expect(document.querySelector('.game-side')?.hasAttribute('data-open')).toBe(false);
      expect(document.activeElement).toBe(warButton());
    };
    open();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    back();
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Close the tabs' }));
    back();
    open();
    if (width === 375) fireEvent.click(screen.getByRole('button', { name: 'Card' }));
    else fireEvent.click(document.getElementById('game-tabs-button') ?? document.body);
    back();
  });

  it('with the tabs always there, the war button selects World and puts focus on it', () => {
    atWidth(1440);
    const store = play(morningAfter('rising'));
    act(() => {
      store.getState().setTab('people');
    });
    fireEvent.click(warButton() ?? document.body);
    expect(store.getState().tab).toBe('world');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'World' }));
  });

  it('changing sides turns the strip, the war row and the panel over in its result', () => {
    atWidth(1440);
    play(atBeat('gold', 5, sonsHold('loc_lykos')));
    expect(you()).toContain('With the Society, still hidden');
    take(/^Go over tonight/);
    expect(document.querySelector('.game-surface')?.getAttribute('data-surface')).toBe('rising');
    expect(document.querySelector('.game-surface')?.getAttribute('data-shift')).toBe('turning');
    expect(text(document.querySelector('.game-warrow'))).toContain('With the rising');
    expect(you()).toContain('Red · as everyone knows');
    const [first, second] = within(screen.getByRole('list', { name: 'What changed' })).getAllByRole('listitem');
    expect(text(first)).toBe('You are with the rising now');
    expect(text(second)).toBe('Exposure is over: everyone knows');
  });

  const FREED = sonsHold('loc_lykos', 'loc_yorkton', 'loc_agea', 'loc_phobos');
  it.each([
    ['rising', FREED, /^Give it to the clans/, 'You freed Mars.The Sons hold Agea, Phobos and two more.', 'rising'],
    [
      'rising',
      sonsHold('loc_lykos'),
      /^Sign it$/,
      'You won a border.The Sons hold Lykos. The Society keeps the rest.',
      'rising',
    ],
    [
      'rising',
      sonsHold(),
      /^Go back underground/,
      'You went back underground.The rising was crushed, and you lived.',
      'act1',
    ],
    ['rising', sonsHold(), /^Stay with the ones/, 'You died.The rising was crushed.', 'dark'],
    ['gold', FREED, /^Make the stand/, 'You died.On the side that lost Mars.', 'dark'],
    [
      'gold',
      FREED,
      /^Take the place on the ship/,
      'You fled to Luna.Mars is free. On Luna you are still a Gold.',
      'act3',
    ],
    [
      'gold',
      FREED,
      /^Take off the coat/,
      'You took off the mask.Mars is free, and it knows you were born Red.',
      'rising',
    ],
    [
      'gold',
      sonsHold('loc_lykos', 'loc_institute'),
      /^Sign where/,
      'You signed the truce.For the Society. The Sons keep the Institute and Lykos.',
      'act3',
    ],
    [
      'gold',
      sonsHold(),
      /^Look straight/,
      'You were on the winning side.The Society has won, and the mine you were born in is its own again.',
      'act3',
    ],
  ] as const)('%s: the last card ends in its own heading (%#)', (side, map, label, words, surface) => {
    atWidth(1440);
    play(atBeat(side, 8, map));
    take(label);
    goOn();
    stopHere();
    expect(heading()).toBe(words);
    expect(document.querySelector('.game-surface')?.getAttribute('data-surface')).toBe(surface);
    expect(screen.getByText('Act IV')).toBeTruthy();
    expect(screen.getByText('Your side')).toBeTruthy();
    expect(screen.queryByText(/At the last battle, Mars is freed/)).toBeNull();
    if (/^Take off/.test(String(label).slice(1))) {
      expect(you()).toContain('as everyone knows');
      expect(screen.queryByText('Exposure at the end')).toBeNull();
    }
  });

  it('dying before the map is read, on either side, and as Darrow', () => {
    atWidth(1440);
    const dead = (state: GameState): GameState => ({ ...state, status: 'dead', pending: null });
    play(dead(atBeat('rising', 6, sonsHold('loc_lykos'))));
    expect(heading()).toBe('You died.The rising goes on without you.');
    expect(screen.getByText('not over when your story ended')).toBeTruthy();
    expect(screen.getByText(/It was not over when your story ended/)).toBeTruthy();
    cleanup();
    play(dead(atBeat('rising', 6, sonsHold())));
    expect(heading()).toBe('You died.The Sons hold nothing.');
    cleanup();
    play(dead(atBeat('gold', 6)));
    expect(heading()).toBe('You died.With a Gold’s face on.');
    cleanup();
    play(dead(atBeat('rising', 6, sonsHold('loc_lykos'), darrow)));
    expect(heading()).toMatch(/^You died\.The rising goes on without you\. Eo (outlives|went before) you\.$/);
    cleanup();
    play({ ...atBeat('gold', 6), status: 'exposed', pending: null });
    expect(heading()).toBe('You were found out.The Society knows you were born Red.');
    cleanup();
    play({ ...atBeat('gold', 6, undefined, darrow), status: 'exposed', pending: null });
    expect(heading()).toBe('You were found out.They know you for Darrow of Lykos.');
  });

  it('a save from before Act 4 shows Act 3’s ending unchanged', () => {
    atWidth(1440);
    const { flags, ...rest } = strikeEve();
    play({
      ...rest,
      pending: null,
      status: 'won',
      flags: { ...flags, 'a3.ending': 'gold', 'a3.sons_trust': 0 },
    });
    expect(heading()).toContain('You kept your power.');
    expect(heading()).toContain('The Sons have named you traitor.');
    expect(warButton()).toBeNull();
    expect(screen.queryByText('Your side')).toBeNull();
    expect(screen.getByText('Exposure at the end')).toBeTruthy();
    expect(you()).not.toContain('With the');
    expect(FATE_FLAG in flags).toBe(false);
  });
});
