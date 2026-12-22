// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EventCard, type EventCardProps } from '../../../src/ui/game/EventCard';
import { saboteur } from './views';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const setup = (over: Partial<EventCardProps> = {}) => {
  const onChoose = vi.fn();
  render(
    <>
      <button type="button">Menu</button>
      <EventCard
        card={saboteur()}
        season="Winter 738"
        act={1}
        busy={false}
        numberKeys
        pressMs={0}
        onChoose={onChoose}
        {...over}
      />
    </>,
  );
  return onChoose;
};
const choice = (name: RegExp) => screen.getByRole('button', { name });
const key = (k: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key: k, ...init });

describe('the card', () => {
  it('is an article labelled by its title, with the text in paragraphs and the choices as a list', () => {
    setup();
    const card = screen.getByRole('article', { name: 'A saboteur for the quota' });
    expect(within(card).getAllByText(/Brigid|quota fell short/)).toHaveLength(2);
    const list = screen.getByRole('list', { name: 'Your choices' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByText('Fatum · Winter 738')).toBeTruthy();
    expect(screen.getByText('Press 1–4 to choose')).toBeTruthy();
  });

  it('moves focus to the title when it appears', () => {
    setup();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'A saboteur for the quota' }));
  });

  it('names the odds in the button, and gives a disabled choice its reason as its description', () => {
    setup();
    expect(choice(/^Cut the body down, risky$/)).toBeTruthy();
    const locked = choice(/^Sing the forbidden song/);
    expect(locked.getAttribute('aria-disabled')).toBe('true');
    const why = document.getElementById(locked.getAttribute('aria-describedby') ?? '');
    expect(why?.textContent).toBe('needs something from earlier in your story');
  });

  it('a disabled choice is not chosen, by click or by key', () => {
    const onChoose = setup();
    fireEvent.click(choice(/^Sing the forbidden song/));
    key('1');
    expect(onChoose).not.toHaveBeenCalled();
  });

  it('3 chooses the third choice while the card has focus', () => {
    const onChoose = setup();
    key('3');
    expect(onChoose).toHaveBeenCalledExactlyOnceWith(2);
  });

  it('number keys work while a choice has focus, too', () => {
    const onChoose = setup();
    choice(/^Stand still/).focus();
    key('2');
    expect(onChoose).toHaveBeenCalledExactlyOnceWith(1);
  });

  it('3 does nothing while focus is on another control (the Menu button)', () => {
    const onChoose = setup();
    screen.getByRole('button', { name: 'Menu' }).focus();
    key('3');
    expect(onChoose).not.toHaveBeenCalled();
  });

  it('ignores key repeats, and keys in a text field', () => {
    const onChoose = setup();
    key('3', { repeat: true });
    expect(onChoose).not.toHaveBeenCalled();
    const field = document.createElement('input');
    document.body.append(field);
    fireEvent.keyDown(field, { key: '3' });
    field.remove();
    expect(onChoose).not.toHaveBeenCalled();
  });

  it('does nothing with the setting off, while busy, or while the keyboard is held elsewhere', () => {
    for (const over of [{ numberKeys: false }, { busy: true }, { keysBlocked: true }]) {
      const onChoose = setup(over);
      key('3');
      expect(onChoose).not.toHaveBeenCalled();
      cleanup();
    }
  });

  it('shows the press for 150 ms, then chooses once; later presses are ignored', () => {
    vi.useFakeTimers();
    const onChoose = setup({ pressMs: 150 });
    fireEvent.click(choice(/^Stand still/));
    key('2');
    fireEvent.click(choice(/^Cut the body/));
    expect(choice(/^Stand still/).dataset.look).toBe('chosen');
    expect(choice(/^Cut the body/).dataset.look).toBe('faded');
    expect(onChoose).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(onChoose).toHaveBeenCalledExactlyOnceWith(3);
  });

  it('locks every choice after a crash', () => {
    const onChoose = setup({ locked: true });
    for (const b of within(screen.getByRole('list', { name: 'Your choices' })).getAllByRole('button')) {
      expect(b.getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(b);
    }
    key('3');
    expect(onChoose).not.toHaveBeenCalled();
  });
});
