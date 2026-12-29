// @vitest-environment jsdom
// Playing as a Gold (game.md § A Gold of a small house addendum): the form, the saves, the panels, the strip and the
// end screen, and that none of them calls this player a Red.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent, darrow, heir, lykosRed } from '../../../src/content';
import {
  buildRegistry,
  newGame,
  peopleView,
  playerView,
  runSummary,
  visibleWorld,
  type EndStatus,
  type GameState,
  type PlayerView,
  type RunSummary,
} from '../../../src/sim';
import { createGameStore } from '../../../src/store/gameStore';
import { openRun } from '../../../src/store/run';
import { exportFileName, type SaveStorage } from '../../../src/store/save';
import { crashRepro } from '../../../src/ui/game/CrashBanner';
import { EndScreen } from '../../../src/ui/game/EndScreen';
import { CardSkeleton } from '../../../src/ui/game/EventCard';
import { GameApp } from '../../../src/ui/game/GameApp';
import { GameStoreProvider } from '../../../src/ui/game/GameStoreContext';
import { PlayerPanel } from '../../../src/ui/game/PlayerPanel';
import { slotNote } from '../../../src/ui/game/saveCopy';
import { PeopleTabView } from '../../../src/ui/game/side/PeopleTab';
import { WorldTabView } from '../../../src/ui/game/side/WorldTab';
import { actSurface, resetSurfaceMemory, Surface } from '../../../src/ui/game/Surface';
import { TitleScreen } from '../../../src/ui/game/TitleScreen';
import { playedAs, replayCommand } from '../../../src/ui/game/who';
import { card } from '../../fixtures/events';
import { fakeStore, saved, spyOf } from './fakeStore';

/** Words only a Red's story uses about its player. */
const RED = /\bRed\b|clan|Carv|mine\b|mines\b|’s face/i;

const HEIR = 'npc_heir' as const;
const game = (): GameState => newGame({ seed: 42, content: canonContent, player: heir });
const view = (over: Partial<PlayerView> = {}): PlayerView => ({ ...playerView(game()), ...over });
const text = () => document.body.textContent;

afterEach(() => {
  cleanup();
  resetSurfaceMemory();
});

describe('the new-game form', () => {
  const LABEL = 'First name (your house’s is added), or blank';
  const setup = () => {
    const store = fakeStore({ screen: 'title', game: null });
    render(
      <GameStoreProvider store={store}>
        <TitleScreen startWith="new" />
      </GameStoreProvider>,
    );
    return store;
  };

  it('offers a third choice, last and not chosen, with its line', () => {
    setup();
    const radios = screen.getAllByRole<HTMLInputElement>('radio');
    expect(radios.map((r) => r.checked)).toEqual([true, false, false]);
    const mine = screen.getByRole('radio', { name: 'A Gold of a small house' });
    expect(mine).toBe(radios[2]);
    expect(document.getElementById(mine.getAttribute('aria-describedby') ?? '')?.textContent).toMatch(/family/);
  });

  it('takes a first name, says the house adds its own, and starts the heir with it', () => {
    const store = setup();
    fireEvent.click(screen.getByRole('radio', { name: 'A Gold of a small house' }));
    const name = screen.getByLabelText<HTMLInputElement>(LABEL);
    expect(name.readOnly).toBe(false);
    expect(name.placeholder).not.toMatch(/Lykos/);
    fireEvent.change(name, { target: { value: ' Portia ' } });
    fireEvent.change(screen.getByLabelText('Seed'), { target: { value: '7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(spyOf(store, 'newGame')).toHaveBeenCalledWith({ seed: 7, name: 'Portia', npc: HEIR, canon: false });
  });

  it('keeps a typed name for each of the two', () => {
    setup();
    fireEvent.change(screen.getByLabelText(/^Your name/), { target: { value: 'Orla of Lykos' } });
    fireEvent.click(screen.getByRole('radio', { name: 'A Gold of a small house' }));
    expect(screen.getByLabelText<HTMLInputElement>(LABEL).value).toBe('');
    fireEvent.change(screen.getByLabelText(LABEL), { target: { value: 'Portia' } });
    fireEvent.click(screen.getByRole('radio', { name: 'An original Red of Lykos' }));
    expect(screen.getByLabelText<HTMLInputElement>(/^Your name/).value).toBe('Orla of Lykos');
  });
});

describe('who was played', () => {
  it('is named by what they are, since they can have any name', () => {
    expect(playedAs('Portia au Valerii', HEIR)).toBe('Portia au Valerii, a Gold of a small house');
    const save = saved(1, 'Winter 738', undefined, { name: 'Portia au Valerii', npc: HEIR }).save;
    expect(save && slotNote(1, save)).toMatch(/^a Gold of a small house · saved/);
  });

  it('is in the replay command, the crash repro and the file name', () => {
    expect(replayCommand({ seed: 42, choices: [0, 1], npc: HEIR })).toBe(
      'npm run simulate -- --interactive --heir --seed 42 --choices 1,2',
    );
    expect(crashRepro({ message: 'x', seed: 42, choices: [], npc: HEIR }, null)).toContain('--heir');
    expect(exportFileName({ ...game(), turn: 7 })).toBe('red-rising-seed42-heir-winter738.rrsim.json');
  });
});

describe('You', () => {
  it('nothing to hide: Gold, of their house, with no meter for it', () => {
    render(<PlayerPanel player={view()} changes={[]} />);
    expect(text()).toMatch(/Gold · House \w+/);
    expect(text()).toContain('at Agea');
    expect(screen.queryByRole('img', { name: /Exposure/ })).toBeNull();
    expect(text()).not.toMatch(/secret|seen by all/);
    expect(document.body.innerHTML).not.toMatch(/pass as Gold|tunnels|hard shift/);
    expect(text()).not.toMatch(RED);
  });

  it('after treason: what is hidden, in words, and the meter in Act 1', () => {
    render(<PlayerPanel player={view({ passing: true, exposure: 12 })} changes={[]} />);
    expect(text()).toContain('guilty of treason, a secret');
    expect(text()).toContain('how close the world is to finding out what you did');
    expect(screen.getByRole('img', { name: 'Exposure 12 of 100' })).toBeTruthy();
    expect(text()).toMatch(/House \w+/);
    expect(text()).not.toMatch(/born|seen by all/);
    expect(text()).not.toMatch(RED);
  });

  it('once named: a traitor, as everyone knows', () => {
    render(<PlayerPanel player={view({ secretOut: true, exposure: 100 })} changes={[]} />);
    expect(text()).toContain('Gold · a traitor, as everyone knows');
    expect(text()).not.toContain('finding out');
    expect(text()).not.toMatch(RED);
  });
});

describe('the tabs and the strip', () => {
  it('People: the family, and nothing of a clan', () => {
    const s = game();
    render(<PeopleTabView people={peopleView(s)} clan={playerView(s).affiliation} />);
    for (const role of ['your parent', 'your younger sibling', 'your nurse']) expect(text()).toContain(role);
    expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Family']);
  });

  it('World: Agea, and what reaches a Gold in Act 1; a Red still hears it in the mines', () => {
    const world = visibleWorld(game());
    const { rerender } = render(<WorldTabView world={world} act={1} startYear={737} born="gold" />);
    expect(text()).toContain('Agea · you are here');
    expect(text()).toContain("What reaches a Gold's ears");
    rerender(<WorldTabView world={world} act={1} startYear={737} />);
    expect(text()).toContain('What reaches the mines');
  });

  it('the strip is the Gold frieze from Act 1, and never plays the Carving', () => {
    expect(actSurface(1)).toBe('act1');
    expect(['1', '2', '3'].map((a) => actSurface(Number(a), null, 'gold'))).toEqual(['court', 'court', 'act3']);
    expect(actSurface(4, 'rising', 'gold')).toBe('rising');
    const { container, unmount } = render(<Surface kind="act1" />);
    expect(container.querySelector('[data-surface="act1"]')).toBeTruthy();
    unmount();
    const next = render(<Surface kind="court" />);
    expect(next.container.querySelector('[data-shift]')).toBeNull();
  });

  it('the first skeleton is a house, not a mine', () => {
    render(<CardSkeleton act={1} born="gold" />);
    expect(text()).toContain('The house wakes…');
  });
});

describe('the end screen', () => {
  type Heir = NonNullable<RunSummary['heir']>;
  const base = (): RunSummary => runSummary(game());
  const show = (status: EndStatus, over: Partial<Heir> = {}, rest: Partial<RunSummary> = {}) => {
    const summary = base();
    const mine = summary.heir;
    if (!mine) throw new Error('no heir in the summary');
    return render(
      <EndScreen
        status={status}
        summary={{ ...summary, ...rest, heir: { ...mine, ...over } }}
        endText={null}
        story={[]}
        seed={42}
        player={{ name: 'Portia au Valerii', npc: HEIR }}
        canon={false}
        choices={[0]}
        season="Winter 738"
        viewerHref="/"
        onNewGame={() => undefined}
        onPlayAgain={() => undefined}
        onTitle={() => undefined}
      />,
    );
  };

  it.each<[EndStatus, Partial<Heir>, string, string]>([
    ['won', {}, 'You left for the Institute.With nothing to hide.', 'court'],
    ['won', { treason: 'secret' }, 'You left for the Institute.With a secret nobody has found.', 'court'],
    ['dead', {}, 'You died.Your house goes on without you.', 'dark'],
    ['dead', { houseLives: false }, 'You died.Your house ends with you.', 'dark'],
    ['broken', {}, 'You broke.Your house goes on without you.', 'dark'],
    ['broken', { houseLives: false }, 'You broke.Your house was already gone.', 'dark'],
    ['exposed', { treason: 'known' }, 'You were named a traitor.Your house falls with you.', 'exposed'],
    [
      'exposed',
      { treason: 'known', houseLives: false },
      'You were named a traitor.You were the last of your house.',
      'exposed',
    ],
    ['quiet', {}, 'You chose a quiet life.', 'court'],
  ])('%s %o', (status, over, heading, surface) => {
    const { container } = show(status, over);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(heading);
    expect(container.querySelector('.game-surface')?.getAttribute('data-surface')).toBe(surface);
    expect(text()).not.toMatch(RED);
    expect(text()).not.toContain('Lykos');
  });

  const run = () => screen.getByRole('region', { name: 'Your run' }).textContent;

  it('your run: Agea, the family alive, no treason', () => {
    show('won');
    expect(run()).toContain('Agea · ');
    expect(run()).toContain('Your familyall alive at the end');
    expect(run()).toContain('Treasonnone');
    expect(run()).not.toMatch(/Exposure|Eo\b|hanging|Lost/);
    expect(text()).toContain('as Portia au Valerii, a Gold of a small house');
  });

  it('your run: who was lost, and how', () => {
    const person = (name: string, role: string, alive: boolean) => ({
      npc: { id: 'npc_x' as const, name },
      role,
      alive,
      death: alive ? null : { how: 'hanged', season: 'Autumn 739' },
    });
    const parent = person('Livia au Valerii', 'your parent', true);
    show('won', { treason: 'secret', family: [parent, person('Wren', 'your nurse', false)] });
    expect(run()).toContain('Your family1 of 2 alive at the end · Wren, your nurse, hanged, Autumn 739');
    expect(run()).toContain('Treasonstill a secret');
    cleanup();
    show('exposed', { treason: 'known', family: [{ ...person('Wren', 'your nurse', false), death: null }] });
    expect(run()).toContain('Your familynone alive at the end · Wren, your nurse, dead');
    expect(run()).toContain('Treasoneveryone knows');
    cleanup();
    show('won', { family: [] });
    expect(run()).not.toContain('Your family');
  });

  const read: NonNullable<RunSummary['act4']> = {
    side: 'rising',
    changedSides: null,
    outcome: 'crushed',
    fate: null,
    held: [],
  };
  it.each<[EndStatus, Partial<Heir>, Partial<NonNullable<RunSummary['act4']>>, string]>([
    ['won', { end: 'free' }, { outcome: 'freed' }, 'You stayed, and carried for your living.'],
    ['won', { end: 'servant' }, { outcome: 'freed' }, 'You still keep the books.'],
    ['won', { end: 'traitor' }, { outcome: 'truce' }, 'Your own people have not forgiven you.'],
    ['quiet', { end: 'house' }, { outcome: 'truce' }, 'You went home.'],
    [
      'quiet',
      { end: 'last' },
      { fate: 'underground' },
      'You slipped away.The rising was crushed. Your name stops with you.',
    ],
    ['dead', { end: 'free' }, { fate: null }, 'You died.The rising was crushed. You died among them.'],
    ['dead', { end: 'traitor' }, {}, 'You died.The rising was crushed. You gave yourself up for the others.'],
    ['won', { end: 'servant' }, { side: 'gold' }, 'Lykos is its own again. You still keep the books.'],
    ['dead', { end: 'traitor' }, { side: 'gold' }, 'You died.You read them the true count.'],
    ['dead', { end: 'servant' }, { side: 'gold', outcome: 'freed' }, 'You died.On the side that lost Mars.'],
    ['won', { end: 'last' }, { side: 'gold', outcome: 'freed', fate: 'fled' }, 'a Gold. Your name stops with you.'],
    ['won', { end: 'house' }, { side: 'gold', outcome: 'freed', fate: 'fled' }, 'On Luna you are still a Gold.'],
  ])('after the war: %s %o %o', (status, over, war, words) => {
    show(status, { treason: 'known', ...over }, { act4: { ...read, ...war } });
    const h = screen.getByRole('heading', { level: 1 }).textContent;
    expect(h).toContain(words);
    expect(h).not.toMatch(/underground|\bRed\b|’s face/);
  });

  it('a confession that spared the house doesn’t say that it falls', () => {
    show('exposed', { treason: 'known', spared: true });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'You were named a traitor.You said it was only ever you, and they left your house alone.',
    );
  });

  it('the summary says which end it was, and whether a confession spared the house', () => {
    const at = (flags: GameState['flags'], tags: string[] = []): RunSummary['heir'] => {
      const g = game();
      const line = {
        id: 'we_99999' as const,
        turn: 0,
        type: 'story' as const,
        scope: 'player' as const,
        text: 'x',
        refs: [],
        causes: [],
        deltas: [],
        tags,
      };
      return runSummary({ ...g, flags: { ...g.flags, ...flags }, chronicle: [...g.chronicle, line] }).heir;
    };
    expect(at({})).toMatchObject({ end: null, spared: false });
    expect(at({ 'h4.ending': 'servant' })).toMatchObject({ end: 'servant' });
    expect(at({ 'family.answered': true, 'family.spared': true })).toMatchObject({ spared: true });
    // Nobody was left to send for: that isn't a confession.
    expect(at({ 'family.answered': true })).toMatchObject({ spared: false });
    expect(at({ 'family.answered': true, 'family.spared': true }, ['family:answer'])).toMatchObject({ spared: false });
  });

  it('the later endings that exist already never call them Red', () => {
    const act4: NonNullable<RunSummary['act4']> = {
      side: 'gold',
      changedSides: null,
      outcome: 'crushed',
      fate: null,
      held: [],
    };
    const cases: [EndStatus, Partial<RunSummary>][] = [
      ['won', { ending: 'gold' }],
      ['won', { act4 }],
      ['won', { act4: { ...act4, outcome: 'freed', fate: 'unmasked' } }],
      ['dead', { act4 }],
      ['broken', { act4: { ...act4, outcome: null } }],
      ['exposed', { act4: { ...act4, outcome: null } }],
    ];
    for (const [status, rest] of cases) {
      show(status, { treason: 'secret' }, rest);
      expect(screen.getByRole('heading', { level: 1 }).textContent).not.toMatch(/\bRed\b|mask|’s face|born in/);
      cleanup();
    }
  });
});

describe('a game as the heir, over the real store', () => {
  const events = buildRegistry([
    card('t.home', { title: 'A day at the house' }),
    card('t.treason', {
      kind: 'spine',
      unique: true,
      title: 'A message in a hem',
      choices: [
        {
          label: 'Hide it',
          effects: [
            { k: 'flag', flag: 'treason', v: true },
            { k: 'player', field: 'exposure', d: 8 },
          ],
        },
        { label: 'Burn it', effects: [] },
      ],
    }),
  ]);
  const items = new Map<string, string>();
  const storage: SaveStorage = {
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => void items.set(k, v),
    removeItem: (k) => void items.delete(k),
  };
  const store = () =>
    createGameStore({ content: canonContent, events, player: lykosRed, others: [darrow, heir], storage });

  it('starts with the typed name, shows no Red wording, saves, and opens again in the viewer', () => {
    const s = store();
    s.getState().newGame({ seed: 42, name: 'Portia', npc: HEIR });
    expect(s.getState().crash).toBeNull();
    expect(s.getState().game?.player?.name).toMatch(/^Portia au \w+$/);
    render(<GameApp store={s} />);
    expect(screen.getByRole('complementary', { name: 'You' }).textContent).not.toMatch(RED);
    expect(document.querySelector('.game-surface')?.getAttribute('data-surface')).toBe('court');
    cleanup();

    s.getState().choose(0);
    expect(s.getState().result?.changes).toContainEqual({ k: 'meter', meter: 'exposure', from: 0, to: 8 });
    s.getState().continueOn();
    s.getState().choose(0);
    const file = s.getState().exportSave();
    const opened = openRun(file?.text ?? '', { content: canonContent, events, players: [lykosRed, darrow, heir] });
    expect(opened.ok).toBe(true);
    expect(store().getState().load('auto')).toBe(true);
    // Play again keeps the full name.
    const name = s.getState().game?.player?.name ?? '';
    s.getState().newGame({ seed: 42, name, npc: HEIR });
    expect(s.getState().game?.player?.name).toBe(name);
  });

  it('a blank name is the seed’s', () => {
    const s = store();
    s.getState().newGame({ seed: 42, name: '', npc: HEIR });
    expect(s.getState().game?.player?.name).toBe(game().player?.name);
  });
});
