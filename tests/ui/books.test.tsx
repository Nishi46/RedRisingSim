// @vitest-environment jsdom
// The switch and the list of beats (viewer.md § The books). Worlds are built by hand, never a pinned season.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { produce } from 'immer';
import { afterEach, describe, expect, it } from 'vitest';
import { canonContent, darrow } from '../../src/content';
import { newGame, type CanonBeat, type GameState } from '../../src/sim';
import { emit } from '../../src/sim/chronicle';
import { ViewerApp } from '../../src/viewer/ViewerApp';
import { createWorldStore, followsBooks } from '../../src/viewer/worldStore';

const beat = (id: string, title: string, until: number, alike?: CanonBeat['alike']): CanonBeat => ({
  id,
  title,
  from: 0,
  until,
  chance: 0.8,
  needs: [],
  does: [],
  ...(alike && { alike }),
});
const book = {
  beats: [
    beat('one', 'The first thing', 3),
    beat('two', 'The second thing', 3, [{ type: 'npc_death', refs: ['npc_eo'] }]),
    beat('three', 'The third thing', 3),
    beat('four', 'The fourth thing', 30),
  ],
  shields: {},
};
const content = { ...canonContent, canon: book };

/** Hand-made seasons 0 to `last`; `then` writes what happens in each. */
const seasons = (last: number, then: (d: GameState, turn: number) => void, input: object = {}): GameState[] => {
  const out = [newGame({ seed: 7, content, canon: true, ...input })];
  for (let turn = 1; turn <= last; turn++) {
    out.push(
      produce(out[turn - 1] as GameState, (d) => {
        then(d, turn - 1);
        d.turn = turn;
      }),
    );
  }
  return out;
};
const story = (d: GameState, turn: number) => {
  if (turn === 1) emit(d, { type: 'battle', text: 'It began.', refs: [], causes: [], tags: ['canon', 'canon:one'] });
  if (turn === 2) emit(d, { type: 'npc_death', text: 'Eo died of a fever.', refs: ['npc_eo'], causes: [] });
};

const setup = ({ canon = false, history }: { canon?: boolean; history?: GameState[] } = {}) => {
  const store = createWorldStore({ content, seed: 7, maxSeasons: 40, canon });
  if (history) store.setState({ history, cursor: history.length - 1 });
  store.getState().setTab('books');
  render(<ViewerApp store={store} playback={false} />);
  return store;
};
const books = () => screen.getByRole('region', { name: 'The books so far' });
const rows = () => within(within(books()).getByRole('list')).getAllByRole('listitem');
const toggle = () => screen.queryByRole('switch', { name: 'Follow the books' });
const flip = () => {
  const el = toggle();
  if (!el) throw new Error('no switch');
  fireEvent.click(el);
  return el;
};

afterEach(cleanup);

describe('the Follow the books switch', () => {
  it('is off by default, and flips the world while keeping the seed, the season and the focus', () => {
    const store = setup();
    act(() => {
      store.getState().scrubTo(3);
    });
    expect(toggle()?.getAttribute('aria-checked')).toBe('false');
    toggle()?.focus();
    flip();
    expect(toggle()?.getAttribute('aria-checked')).toBe('true');
    expect(followsBooks(store.getState())).toBe(true);
    expect(store.getState()).toMatchObject({ seed: 7, cursor: 3 });
    expect(document.activeElement).toBe(toggle());
  });

  it('Space on it does not play the timeline', () => {
    const store = setup();
    toggle()?.focus();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: ' ' });
    expect(store.getState().playing).toBe(false);
  });

  it('asks before discarding interventions, and shows the world on screen until then', () => {
    const store = setup();
    act(() => {
      store.getState().addIntervention(0, { kind: 'setQuota', quota: 50 });
    });
    flip();
    expect(screen.getByRole('alertdialog', { name: 'Discard 1 intervention?' })).toBeTruthy();
    expect(toggle()?.getAttribute('aria-checked')).toBe('false');
    expect(document.activeElement?.textContent).toBe('Keep');
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(document.activeElement).toBe(toggle());
    expect(store.getState().interventions).toHaveLength(1);

    flip();
    fireEvent.click(screen.getByRole('button', { name: 'Discard, follow the books' }));
    expect(followsBooks(store.getState())).toBe(true);
    expect(store.getState().interventions).toEqual([]);
    expect(document.activeElement).toBe(toggle());
  });

  it('cinematic mode still says so', () => {
    const store = setup({ canon: true });
    act(() => {
      store.getState().toggleCinematic();
    });
    expect(screen.getByText('Following the books')).toBeTruthy();
    act(() => {
      store.getState().toggleCinematic();
      store.getState().setFollowBooks(false);
      store.getState().toggleCinematic();
    });
    expect(screen.getByText('Not following the books')).toBeTruthy();
  });
});

describe('the books so far', () => {
  it('says each status in words, with the event and its season for what came', () => {
    setup({ history: seasons(6, story) });
    expect(books().textContent).toContain('This world follows the books.');
    const text = rows().map((r) => r.textContent);
    expect(text[0]).toMatch(/^Happened(?! another).*The first thing.*Summer 737.*It began\./);
    expect(text[1]).toMatch(/^Happened another way.*The second thing.*Autumn 737.*Eo died of a fever\./);
    expect(text[2]).toMatch(/^Missed.*The third thing$/);
    expect(text[3]).toMatch(/^Still to come.*The fourth thing$/);
    expect(within(books()).getByRole('status').textContent).toBe('2 of 4 came · 1 missed · 1 still to come');
  });

  it('follows the season on the timeline, and says nothing of what is computed but later', () => {
    const store = setup({ history: seasons(6, story) });
    act(() => {
      store.getState().scrubTo(1);
    });
    expect(rows().every((r) => r.textContent.startsWith('Still to come'))).toBe(true);
    expect(within(books()).queryByText(/It began/)).toBeNull();
    expect(within(books()).getByRole('status').textContent).toBe('Nothing from the books yet.');
    act(() => {
      store.getState().scrubTo(0);
    });
    expect(within(books()).getByRole('status').textContent).toBe('Nothing from the books yet. Press Play.');
  });

  it('says when the books are over', () => {
    setup({ history: seasons(31, story) });
    expect(within(books()).getByRole('status').textContent).toBe(
      '2 of 4 came · 2 missed. That is the whole list; the world goes on.',
    );
  });

  it('a free world has the same list and says it is not following them', () => {
    setup({
      history: seasons(
        6,
        (d, turn) => {
          if (turn === 2) story(d, turn);
        },
        { canon: false },
      ),
    });
    expect(books().textContent).toContain("This world isn't following the books.");
    expect(rows().map((r) => r.dataset['status'])).toEqual(['missed', 'otherwise', 'missed', 'waiting']);
  });

  it('an event opens as a chronicle row does, and says which is open', () => {
    const store = setup({ history: seasons(6, story) });
    const link = within(books()).getByRole('button', { name: /It began/ });
    fireEvent.click(link);
    const id = store.getState().event;
    expect(store.getState().history[6]?.chronicle.find((e) => e.id === id)?.text).toBe('It began.');
    expect(store.getState().view.tab).toBe('books');
    expect(link.getAttribute('aria-current')).toBe('true');
    expect(screen.getByRole('list', { name: 'Cause tree' }).textContent).toContain('It began.');
  });

  it('a played game has no switch, and leaves the player their story', () => {
    const store = setup();
    act(() => {
      store
        .getState()
        .openRun({ slot: 'auto', seasons: seasons(4, () => undefined, { player: darrow, canon: false }) });
      store.getState().setTab('books');
    });
    expect(toggle()).toBeNull();
    expect(screen.getByText('Not following the books')).toBeTruthy();
    expect(books().textContent).toContain("Your game isn't following the books.");
    expect(rows().every((r) => r.textContent.startsWith('Your story covers it'))).toBe(true);
    expect(within(books()).getByRole('status').textContent).toBe('4 in your story');
  });

  it('in a small window an event takes the focus to Why, with a way back', () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }),
    });
    try {
      setup({ history: seasons(6, story) });
      expect(screen.queryByRole('button', { name: 'Back to the books' })).toBeNull();
      fireEvent.click(within(books()).getByRole('button', { name: /It began/ }));
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Why did this happen?' }));
      fireEvent.click(screen.getByRole('button', { name: 'Back to the books' }));
      expect(document.activeElement).toBe(within(books()).getByRole('button', { name: /It began/ }));
    } finally {
      Reflect.deleteProperty(window, 'matchMedia');
    }
  });

  it('can be scrolled from the keyboard before any beat has an event', () => {
    setup();
    expect(books().tabIndex).toBe(0);
  });

  it('a played game in canon mode says that instead', () => {
    const store = setup();
    act(() => {
      store.getState().openRun({ slot: 'auto', seasons: seasons(4, () => undefined, { player: darrow }) });
      store.getState().setTab('books');
    });
    expect(toggle()).toBeNull();
    expect(screen.getByText('Following the books')).toBeTruthy();
    expect(books().textContent).toContain('Your game follows the books.');
  });
});

describe('Why did this happen?', () => {
  it('says when the books had a hand in an event, and only then', () => {
    const store = setup({ history: seasons(4, story) });
    const why = () => screen.getByRole('region', { name: 'Why did this happen?' }).textContent;
    const id = (text: string) =>
      store
        .getState()
        .history.at(-1)
        ?.chronicle.find((e) => e.text === text)?.id ?? 'none';
    act(() => {
      store.getState().select({ kind: 'event', id: id('It began.') });
    });
    expect(why()).toContain('The books had a hand in this: The first thing.');
    expect(why()).not.toContain('A root event');
    act(() => {
      store.getState().select({ kind: 'event', id: id('Eo died of a fever.') });
    });
    expect(why()).not.toContain('The books had a hand');
    expect(why()).toContain('A root event');
  });
});
