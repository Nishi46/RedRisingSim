// @vitest-environment jsdom
// The end screen (game.md § End screen): the heading and surface per ending, the end text, your story oldest first,
// this game's seed and replay with Copy, and one row of actions.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EndStatus, RunSummary } from '../../../src/sim';
import { EndScreen, type EndScreenProps } from '../../../src/ui/game/EndScreen';

const setClipboard = (writeText?: (text: string) => Promise<void>) => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: writeText && { writeText } });
};
afterEach(() => {
  cleanup();
  setClipboard();
});

const act1Summary: RunSummary = {
  acts: [{ act: 1, place: 'Lykos', seasons: 9 }],
  house: null,
  placement: null,
  exposure: null,
  keepers: [],
  lost: [],
  patron: null,
  ending: null,
  command: null,
  sonsTrust: null,
  sonsGone: false,
  eo: null,
  hangingFaked: false,
  knifeMissed: false,
  act4: null,
  years: null,
};

const act2Summary = (placement: RunSummary['placement']): RunSummary => ({
  acts: [
    { act: 1, place: 'Lykos', seasons: 12 },
    { act: 2, place: 'the Institute', seasons: 15 },
  ],
  house: 'Mars',
  placement,
  exposure: 64,
  keepers: [
    { npc: { id: 'npc_fitchner', name: 'Fitchner au Barca' }, alive: true, kept: true },
    { npc: { id: 'npc_titus', name: 'Titus' }, alive: true, kept: false },
    { npc: { id: 'npc_cassius', name: 'Cassius au Bellona' }, alive: false, kept: false },
  ],
  lost: [],
  patron: null,
  ending: null,
  command: null,
  sonsTrust: null,
  sonsGone: false,
  eo: null,
  hangingFaked: false,
  knifeMissed: false,
  act4: null,
  years: null,
});

const props = (over: Partial<EndScreenProps> = {}): EndScreenProps => ({
  summary: act1Summary,
  status: 'dead',
  endText: 'The Grays reach you before the knife is through the rope.',
  story: [
    { id: 'we_1', season: 'Autumn 737', text: 'Brigid said yes. The clan danced in the low tunnel.' },
    { id: 'we_2', season: 'Winter 738', text: 'Brigid was hanged at Lykos.' },
  ],
  seed: 42,
  player: { name: 'Doran of Lykos', npc: null },
  canon: false,
  choices: [0, 0, 2],
  season: 'Winter 738',
  viewerHref: '/?seed=42&turn=7',
  onNewGame: vi.fn(),
  onPlayAgain: vi.fn(),
  onTitle: vi.fn(),
  ...over,
});

describe('the end screen', () => {
  it.each<[EndStatus, string, string]>([
    ['dead', 'You died.', 'dark'],
    ['broken', 'You broke.', 'dark'],
    ['exposed', 'You were found out.', 'exposed'],
    ['quiet', 'You chose a quiet life.', 'act1'],
    ['won', 'You made it.', 'act2'],
  ])('%s: its heading takes focus, on its surface', (status, heading, surface) => {
    const { container } = render(<EndScreen {...props({ status })} />);
    const h = screen.getByRole('heading', { level: 1 });
    expect(h.textContent).toBe(heading);
    expect(document.activeElement).toBe(h);
    expect(container.querySelector('.game-surface')?.getAttribute('data-surface')).toBe(surface);
  });

  it('shows the end text and your story oldest first', () => {
    render(<EndScreen {...props()} />);
    expect(screen.getByText(/The Grays reach you/)).toBeTruthy();
    const items = screen.getByRole('list', { name: 'Your story' }).querySelectorAll('li');
    expect([...items].map((li) => li.textContent)).toEqual([
      'Autumn 737Brigid said yes. The clan danced in the low tunnel.',
      'Winter 738Brigid was hanged at Lykos.',
    ]);
  });

  it('this game: the seed line and the 1-based replay; Copy replay copies the terminal command', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    setClipboard(writeText);
    render(<EndScreen {...props()} />);
    expect(screen.getByText('Seed 42 · as Doran of Lykos, an original Red · 3 choices · Winter 738')).toBeTruthy();
    expect(screen.getByText('1 · 1 · 3')).toBeTruthy();
    const copyReplay = screen.getByRole('button', { name: 'Copy replay' });
    expect(copyReplay.getAttribute('title')).toContain('npm run simulate -- --interactive --seed 42 --choices 1,1,3');
    await act(async () => {
      fireEvent.click(copyReplay);
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenLastCalledWith('npm run simulate -- --interactive --seed 42 --choices 1,1,3');
    expect(screen.getByText('Copied.')).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy seed' }));
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenLastCalledWith('42');
  });

  it('offers the text by hand when copying is refused', async () => {
    setClipboard(() => Promise.reject(new Error('no')));
    render(<EndScreen {...props({ choices: [0] })} />);
    expect(screen.getByText('Seed 42 · as Doran of Lykos, an original Red · 1 choice · Winter 738')).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy replay' }));
      await Promise.resolve();
    });
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe(
      'npm run simulate -- --interactive --seed 42 --choices 1',
    );
  });

  it('one row of actions: New game is the only gold button; the viewer link goes to this seed and season', () => {
    const p = props();
    const { container } = render(<EndScreen {...p} />);
    expect(container.querySelectorAll('.btn-primary')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'New game' }));
    expect(p.onNewGame).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'New game' }).className).toContain('btn-primary');
    fireEvent.click(screen.getByRole('button', { name: 'Play seed 42 again' }));
    expect(p.onPlayAgain).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: 'Watch this world go on' }).getAttribute('href')).toBe('/?seed=42&turn=7');
    fireEvent.click(screen.getByRole('button', { name: 'Back to title' }));
    expect(p.onTitle).toHaveBeenCalledOnce();
  });

  it.each<[RunSummary['placement'], string]>([
    [
      { kind: 'house', fac: 'fac_augustus', name: 'House Augustus' },
      'You were placed.Peerless Scarred, with House Augustus.',
    ],
    [{ kind: 'fleet' }, 'You were placed.Peerless Scarred, in the Sovereign’s fleet.'],
    [{ kind: 'sons' }, 'You made it out.The Sons pulled you back from the Institute.'],
  ])('won: the heading names the placement (%o)', (placement, heading) => {
    render(<EndScreen {...props({ status: 'won', summary: act2Summary(placement) })} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(heading);
  });

  it('your run: each act and its seasons, the house, the exposure, and who knew the secret', () => {
    render(<EndScreen {...props({ status: 'exposed', summary: act2Summary(null) })} />);
    const run = screen.getByRole('region', { name: 'Your run' });
    expect(run.textContent).toContain('Lykos');
    expect(run.textContent).toContain('12 seasons');
    expect(run.textContent).toContain('The Institute');
    expect(run.textContent).toContain('15 seasons');
    expect(run.textContent).toContain('House Mars');
    expect(run.textContent).toContain('64 of 100');
    expect(run.textContent).toContain('Fitchner au Barca, kept it');
    expect(run.textContent).toContain('Titus, might talk');
    expect(run.textContent).toContain('Cassius au Bellona, dead');
  });

  it('your run in Act 1: only Lykos, no house, exposure or secret-keepers', () => {
    render(<EndScreen {...props()} />);
    const run = screen.getByRole('region', { name: 'Your run' });
    expect(run.textContent).toContain('9 seasons');
    expect(run.textContent).not.toContain('Institute');
    expect(run.textContent).not.toContain('of 100');
    expect(run.textContent).not.toContain('secret');
  });

  const act3Summary = (over: Partial<RunSummary>): RunSummary => ({
    ...act2Summary({ kind: 'house', fac: 'fac_augustus', name: 'House Augustus' }),
    acts: [
      { act: 1, place: 'Lykos', seasons: 11 },
      { act: 2, place: 'the Institute', seasons: 10 },
      { act: 3, place: 'the Court', seasons: 12 },
    ],
    patron: { kind: 'house', fac: 'fac_augustus', name: 'House Augustus' },
    command: 64,
    sonsTrust: 3,
    ...over,
  });

  it('Act 3 endings: the Rising, kept your power, and died striking (6.5)', () => {
    const { container, rerender } = render(
      <EndScreen {...props({ status: 'won', summary: act3Summary({ ending: 'rising' }) })} />,
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('You rose.');
    expect(container.querySelector('[data-surface]')?.getAttribute('data-surface')).toBe('rising');
    rerender(<EndScreen {...props({ status: 'won', summary: act3Summary({ ending: 'gold' }) })} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('You kept your power.');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('with House Augustus');
    expect(container.querySelector('[data-surface]')?.getAttribute('data-surface')).toBe('act3');
    rerender(<EndScreen {...props({ status: 'dead', summary: act3Summary({ ending: 'fallen' }) })} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('The Strike failed');
  });

  it('the Rising struck alone, with the Sons given up on you, does not say the Sons have their Gold', () => {
    render(<EndScreen {...props({ status: 'won', summary: act3Summary({ ending: 'rising', sonsTrust: 0 }) })} />);
    const h = screen.getByRole('heading', { level: 1 }).textContent;
    expect(h).toContain('You rose.');
    expect(h).toContain('you lit them alone');
    expect(h).not.toContain('the Sons have their Gold');
  });

  it('the Sons knife: its own heading, and the Strike row says you chose not to strike (6.5 review)', () => {
    render(<EndScreen {...props({ status: 'dead', summary: act3Summary({ ending: 'knifed', sonsTrust: 0 }) })} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('The Sons’ knife found you.');
    const run = screen.getByRole('region', { name: 'Your run' });
    expect(run.textContent).toContain('you chose not to strike');
  });

  it('the Rising with the Sons destroyed is struck alone too; the Sons row says they are gone', () => {
    render(<EndScreen {...props({ status: 'won', summary: act3Summary({ ending: 'rising', sonsGone: true }) })} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('you lit them alone');
    expect(screen.getByRole('region', { name: 'Your run' }).textContent).toContain('were gone');
  });

  it('your run in Act 3: Act III, whom you served, the Strike, command and the Sons', () => {
    render(<EndScreen {...props({ status: 'won', summary: act3Summary({ ending: 'rising' }) })} />);
    const run = screen.getByRole('region', { name: 'Your run' });
    expect(run.textContent).toContain('Act III');
    expect(run.textContent).toContain('The Court · 12 seasons');
    expect(run.textContent).toContain('House Augustus');
    expect(run.textContent).toContain('struck, and won');
    expect(run.textContent).toContain('64 of 100');
    expect(run.textContent).toContain('trusted you fully');
  });

  it('kept your power: no one will ever know, unless a keeper might talk or the Sons came with the knife', () => {
    const h = () => screen.getByRole('heading', { level: 1 }).textContent;
    const safe = act3Summary({ ending: 'gold', keepers: [] });
    const { rerender } = render(<EndScreen {...props({ status: 'won', summary: safe })} />);
    expect(h()).toContain('A Red no one will ever know.');
    rerender(<EndScreen {...props({ status: 'won', summary: act3Summary({ ending: 'gold' }) })} />);
    expect(h()).toContain('A Red someone may yet name.');
    rerender(
      <EndScreen
        {...props({
          status: 'won',
          summary: act3Summary({ ending: 'gold', keepers: [], sonsTrust: 0, knifeMissed: true }),
        })}
      />,
    );
    expect(h()).toContain('The Sons have named you traitor.');
  });

  const darrow = { name: 'Darrow of Lykos', npc: 'npc_darrow' } as const;
  const eoAlive = { fate: 'escaped', alive: true, death: null } as const;
  const eoDead = { fate: null, alive: false, death: { how: 'hanged', season: 'Winter 738' } } as const;

  it.each<[EndStatus, RunSummary['eo'], string]>([
    ['quiet', eoAlive, 'You chose a quiet life.With Eo beside you.'],
    ['quiet', { ...eoAlive, fate: 'silenced' }, 'You chose a quiet life.With Eo beside you, and no songs.'],
    ['quiet', eoDead, 'You chose a quiet life.Without Eo.'],
    ['dead', eoAlive, 'You died.Eo outlives you.'],
    ['dead', eoDead, 'You died.Eo went before you.'],
    ['broken', eoAlive, 'You broke.Eo is still alive.'],
    ['broken', eoDead, 'You broke.Eo was already gone.'],
    ['exposed', eoDead, 'You were found out.They know you for Darrow of Lykos.'],
  ])('Darrow, %s (%o): the subline', (status, eo, heading) => {
    render(<EndScreen {...props({ status, player: darrow, summary: { ...act1Summary, eo } })} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(heading);
  });

  it('Darrow’s Strike endings keep their own sublines', () => {
    render(
      <EndScreen
        {...props({ status: 'dead', player: darrow, summary: act3Summary({ ending: 'fallen', eo: eoDead }) })}
      />,
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('You died.The Strike failed.');
  });

  it.each<[RunSummary['eo'], string]>([
    [eoDead, 'Eohanged, Winter 738'],
    [{ ...eoAlive, fate: null }, 'Eoalive at the end'],
    [eoAlive, 'Eoescaped the gallows · alive at the end'],
    [{ ...eoAlive, fate: 'silenced' }, 'Eoyou stopped her song · alive at the end'],
    [
      { fate: 'escaped', alive: false, death: { how: 'died', season: 'Autumn 741' } },
      'Eoescaped the gallows · died, Autumn 741',
    ],
    [
      { fate: 'escaped', alive: false, death: { how: 'hanged', season: 'Autumn 741' } },
      'Eoescaped the gallows once · hanged, Autumn 741',
    ],
    [{ fate: 'silenced', alive: false, death: null }, 'Eoyou stopped her song · dead'],
  ])('your run as Darrow: Eo’s row (%o)', (eo, row) => {
    render(<EndScreen {...props({ player: darrow, summary: { ...act1Summary, eo } })} />);
    expect(screen.getByRole('region', { name: 'Your run' }).textContent).toContain(row);
  });

  it('your run: the faked hanging only when it happened, and no Eo row for an original Red', () => {
    const { rerender } = render(<EndScreen {...props()} />);
    const run = () => screen.getByRole('region', { name: 'Your run' }).textContent;
    expect(run()).not.toContain('Eo');
    expect(run()).not.toContain('hanging');
    rerender(
      <EndScreen {...props({ player: darrow, summary: { ...act1Summary, eo: eoAlive, hangingFaked: true } })} />,
    );
    expect(run()).toContain('Your own hangingthe Sons faked it');
  });

  it('Darrow’s replay names him: the line and the command', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    setClipboard(writeText);
    render(<EndScreen {...props({ player: darrow })} />);
    expect(screen.getByText('Seed 42 · as Darrow of Lykos · 3 choices · Winter 738')).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy replay' }));
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenLastCalledWith('npm run simulate -- --interactive --darrow --seed 42 --choices 1,1,3');
  });
});

describe('a game that followed the books', () => {
  const code = () => document.querySelector<HTMLElement>('code.game-code')?.title;
  it('says so by the seed, and its replay does too', () => {
    render(<EndScreen {...props({ canon: true })} />);
    expect(screen.getByText(/Seed 42/, { selector: '.game-num' }).textContent).toContain(
      'Seed 42 · follows the books · as Doran of Lykos',
    );
    expect(code()).toContain('--interactive --canon --seed 42');
  });
  it('an ordinary game says nothing about them', () => {
    render(<EndScreen {...props()} />);
    expect(screen.queryByText(/follows the books/)).toBeNull();
    expect(code()).not.toContain('--canon');
  });
});
