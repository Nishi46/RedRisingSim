// @vitest-environment jsdom
// The four side tabs as views (ticket 4.4; game.md § Side tabs), with the prototype's seed 42 values.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChronFilter } from '../../../../src/sim';
import { ChronicleTabView, EMPTY_COPY, FILTERED_EMPTY_COPY } from '../../../../src/ui/game/side/ChronicleTab';
import { HousesTabView } from '../../../../src/ui/game/side/HousesTab';
import { PeopleTabView } from '../../../../src/ui/game/side/PeopleTab';
import { WorldTabView } from '../../../../src/ui/game/side/WorldTab';
import { chronicle, houses, lykosWorld, people, rememberingPeople, yorktonWorld } from './fixtures';

afterEach(cleanup);

const START_YEAR = 737;

describe('World (Orbis)', () => {
  const renderLykos = () => render(<WorldTabView world={lykosWorld} act={1} startYear={START_YEAR} />);

  it('shows where you are in exact numbers', () => {
    renderLykos();
    const here = screen.getByRole('region', { name: 'Lykos, where you are' });
    expect(within(here).getByRole('heading', { name: 'Lykos · you are here' })).toBeTruthy();
    expect(here.textContent).toContain('held by');
    expect(here.textContent).toContain('House Augustus');
    expect(here.textContent).toMatch(/Unrest\s*56/);
    expect(here.textContent).toMatch(/Oppression\s*66/);
    expect(here.textContent).toMatch(/Garrison\s*15/);
    expect(here.textContent).toMatch(/He-3 this season\s*86\.5 \/ 100\s*short/);
    expect(here.textContent).not.toContain('road cut');
  });

  it('tags the He-3 line when the road to Phobos is cut', () => {
    const he3 = { shipped: 34, quota: 100, short: true, route: 'cut' as const };
    render(
      <WorldTabView world={{ ...lykosWorld, here: { ...lykosWorld.here, he3 } }} act={1} startYear={START_YEAR} />,
    );
    const here = screen.getByRole('region', { name: 'Lykos, where you are' });
    expect(here.textContent).toMatch(/He-3 this season\s*34 \/ 100\s*short\s*road cut/);
  });

  it('says nothing has shipped yet before the first season', () => {
    const he3 = { shipped: null, quota: 100, short: false };
    render(
      <WorldTabView world={{ ...lykosWorld, here: { ...lykosWorld.here, he3 } }} act={1} startYear={START_YEAR} />,
    );
    const here = screen.getByRole('region', { name: 'Lykos, where you are' });
    expect(here.textContent).toMatch(/He-3 this season\s*none yet \/ 100/);
    expect(here.textContent).not.toMatch(/\b0 \/ 100/);
  });

  it('draws unrest on the heat bar with the riot and revolt ticks', () => {
    renderLykos();
    const bar = screen.getByRole('img', { name: /^Unrest 56: restless\./ });
    expect(bar.getAttribute('aria-label')).toBe('Unrest 56: restless. Riots start above 65, revolt above 75.');
    expect(bar.textContent).toContain('riot');
    expect(bar.textContent).toContain('revolt');
  });

  it('shows elsewhere as rumour words, never numbers or bars (fog of war)', () => {
    renderLykos();
    const elsewhere = screen.getByRole('region', { name: 'Elsewhere' });
    expect(elsewhere.textContent).toContain('What reaches the mines: rumour, not numbers.');
    const rows = within(elsewhere).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    const olympia = rows[0];
    if (!olympia) throw new Error('no rows');
    expect(olympia.textContent).toContain('Olympia');
    expect(olympia.textContent).toContain('restless');
    expect(olympia.textContent).toContain('rumour');
    // The controller's standard: Bellona's initial, bordered as martial.
    expect(olympia.querySelector('[data-temperament="martial"]')?.textContent).toBe('B');
    for (const row of rows) expect(row.textContent).not.toMatch(/\d/);
    expect(within(elsewhere).queryByRole('img')).toBeNull();
  });

  it('has no "Where you\'ve been" while you have been nowhere else', () => {
    renderLykos();
    expect(screen.queryByRole('region', { name: "Where you've been" })).toBeNull();
  });

  it("follows you in Act 2: Yorkton is here, Lykos frozen as of when you left, a Gold's hint line", () => {
    render(<WorldTabView world={yorktonWorld} act={2} startYear={START_YEAR} />);
    expect(screen.getByRole('heading', { name: 'Yorkton · you are here' })).toBeTruthy();
    expect(screen.queryByText('He-3 this season')).toBeNull();
    const been = screen.getByRole('region', { name: "Where you've been" });
    expect(been.textContent).toContain('Lykos');
    expect(been.textContent).toContain('unrest 61');
    expect(been.textContent).toContain('as of Summer 739');
    expect(screen.getByRole('region', { name: 'Elsewhere' }).textContent).toContain(
      "What reaches a Gold's ears: rumour, not numbers.",
    );
  });
});

describe('Houses (Domus)', () => {
  it('lists each house with its standard, temperament, power as rumour, and wars', () => {
    render(<HousesTabView houses={houses} />);
    const rows = within(screen.getByRole('list', { name: 'Houses' })).getAllByRole('listitem');
    expect(rows).toHaveLength(4);
    const augustus = rows[1];
    if (!augustus) throw new Error('no Augustus');
    expect(augustus.textContent).toContain('House Augustus');
    expect(augustus.textContent).toContain('cunning');
    expect(augustus.textContent).toContain('strong');
    expect(augustus.textContent).toContain('rumour');
    expect(augustus.textContent).toContain('at war with House Bellona over Olympia');
    expect(augustus.textContent).toContain('your standing +2');
  });

  it('shows the Sons as a rising with your standing', () => {
    render(<HousesTabView houses={houses} />);
    const sons = screen.getByText('The Sons of Ares').closest('li');
    expect(sons?.textContent).toContain('a rising, not a house');
    expect(sons?.textContent).toContain('your standing +16');
    expect(sons?.querySelector('[data-temperament="rebellion"]')).toBeTruthy();
  });

  it('writes no standing for a house that has never heard of you', () => {
    render(<HousesTabView houses={houses} />);
    expect(screen.getByText('House Bellona').closest('li')?.textContent).not.toContain('your standing');
  });
});

describe('People (Gens)', () => {
  it('groups family, clan and others, with the clan named', () => {
    render(<PeopleTabView people={people} clan="Clan Omicron" />);
    const headings = screen.getAllByRole('heading').map((h) => h.textContent);
    expect(headings).toEqual(['Family', 'Clan Omicron', 'Others']);
    const family = screen.getByRole('region', { name: 'Family' });
    expect(within(family).getAllByRole('listitem')).toHaveLength(3);
  });

  it('shows an opinion as word, number and a diverging bar', () => {
    render(<PeopleTabView people={people} clan="Clan Omicron" />);
    const sorcha = screen.getByText('Sorcha').closest('li');
    expect(sorcha?.textContent).toContain('your mother');
    expect(sorcha?.textContent).toContain('+70 devoted');
    expect(within(sorcha as HTMLElement).getByRole('img', { name: 'devoted' })).toBeTruthy();
    const narol = screen.getByText('Narol').closest('li');
    expect(narol?.textContent).toContain('−25 cold');
  });

  it('keeps the dead on the list, struck through, with how and when', () => {
    render(<PeopleTabView people={people} clan="Clan Omicron" />);
    const name = screen.getByText('Brigid');
    expect(name.tagName).toBe('S');
    const row = name.closest('li');
    expect(row?.textContent).toContain('dead · hanged · Winter 738');
    expect(row?.className).toContain('text-text-faint');
    expect(within(row as HTMLElement).queryByRole('img')).toBeNull();
  });

  it('shows nothing about memory for someone who remembers nothing (7.3)', () => {
    render(<PeopleTabView people={rememberingPeople} clan="Clan Omicron" />);
    const faolan = screen.getByText('Faolan').closest('li');
    expect(faolan?.textContent).not.toMatch(/Remember/);
  });

  it('shows the newest memory under the person as a sentence, with its season (7.3)', () => {
    render(<PeopleTabView people={rememberingPeople} clan="Clan Omicron" />);
    const sorcha = screen.getByText('Sorcha').closest('li') as HTMLElement;
    expect(sorcha.textContent).toContain(
      'Remembers you took the morning shift so she could see Brigid buried · Winter 738',
    );
    expect(within(sorcha).queryByRole('button')).toBeNull();
    const narol = screen.getByText('Narol').closest('li');
    expect(narol?.textContent).toContain('never asked what he had done · Winter 738');
  });

  it('counts the older memories behind a disclosure button (7.3)', () => {
    render(<PeopleTabView people={rememberingPeople} clan="Clan Omicron" />);
    const tadhg = screen.getByText('Tadhg').closest('li') as HTMLElement;
    expect(tadhg.textContent).toContain('Remembers you took the blame for his short count · Autumn 738');
    const more = within(tadhg).getByRole('button', { name: 'and 2 more memories of Tadhg' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(tadhg.textContent).not.toContain('cave-in');
    fireEvent.click(more);
    expect(more.getAttribute('aria-expanded')).toBe('true');
    const older = within(tadhg).getByRole('list', { name: 'Older memories of Tadhg' });
    expect(more.getAttribute('aria-controls')).toBe(older.id);
    expect(
      within(older)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      'you pulled him from the cave-in at the low tunnel · Spring 738',
      'you lied to the Grays about where he was on Laurel day · Spring 737',
    ]);
    fireEvent.click(more);
    expect(within(tadhg).queryByRole('list')).toBeNull();
  });

  it('the dead keep their memory in the past tense, not struck through (7.3)', () => {
    render(<PeopleTabView people={rememberingPeople} clan="Clan Omicron" />);
    const brigid = screen.getByText('Brigid').closest('li') as HTMLElement;
    const line = within(brigid).getByText(/^Remembered you married her/);
    expect(line.closest('s')).toBeNull();
    expect(brigid.textContent).toContain('dead · hanged · Winter 738');
  });

  it('has an empty state', () => {
    render(<PeopleTabView people={[]} clan={null} />);
    expect(screen.getByText("You don't know anyone yet.")).toBeTruthy();
  });
});

describe('Chronicle (Chronica)', () => {
  const renderChron = (props: Partial<Parameters<typeof ChronicleTabView>[0]> = {}) => {
    const onFilter = vi.fn<(f: ChronFilter) => void>();
    render(
      <ChronicleTabView
        seasons={chronicle}
        filter="all"
        onFilter={onFilter}
        hereName="Lykos"
        nothingYet={false}
        {...props}
      />,
    );
    return onFilter;
  };

  it('has a segmented filter: Your story · <here> · Everywhere', () => {
    const onFilter = renderChron({ filter: 'yours' });
    const group = screen.getByRole('group', { name: 'Show' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Your story', 'Lykos', 'Everywhere']);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false']);
    fireEvent.click(within(group).getByRole('button', { name: 'Lykos' }));
    expect(onFilter).toHaveBeenCalledWith('here');
    fireEvent.click(within(group).getByRole('button', { name: 'Everywhere' }));
    expect(onFilter).toHaveBeenLastCalledWith('all');
  });

  it('lists seasons in the order given (newest first) with tags', () => {
    renderChron();
    const headings = screen.getAllByRole('heading').map((h) => h.textContent);
    expect(headings).toEqual(['Winter 738', 'Autumn 738']);
    const winter = screen.getByRole('region', { name: 'Winter 738' });
    const tag = within(winter).getByText('shortfall');
    expect(tag.getAttribute('data-tone')).toBe('he3');
    expect(tag.className).toContain('text-he3');
    expect(winter.textContent).toContain('86.5 shipped of 100 demanded');
  });

  it('says nothing is written yet on the first card', () => {
    renderChron({ seasons: [], nothingYet: true, filter: 'yours' });
    expect(screen.getByText(EMPTY_COPY).textContent).toBe('Nothing is written yet. Your story starts on Laurel day.');
  });

  it('suggests Everywhere when a filter has no entries', () => {
    renderChron({ seasons: [], filter: 'here' });
    expect(screen.getByText(FILTERED_EMPTY_COPY).textContent).toBe('Nothing here yet. Try Everywhere.');
  });
});
