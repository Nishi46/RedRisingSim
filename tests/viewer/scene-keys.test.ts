import { describe, expect, it } from 'vitest';
import { stepIndex, viewKey, type KeyPress } from '../../src/viewer/scene/keys';

const press = (key: string, more: Partial<KeyPress> = {}): KeyPress => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  repeat: false,
  defaultPrevented: false,
  ...more,
});

describe('viewKey', () => {
  it('maps the five keys, capitals included, and nothing else', () => {
    expect(['Escape', 'h', 'H', 'f', 'F', 'ArrowRight', 'ArrowLeft'].map((k) => viewKey(press(k)))).toEqual([
      'up',
      'home',
      'home',
      'cinematic',
      'cinematic',
      'next',
      'previous',
    ]);
    for (const key of ['Backspace', 'Enter', ' ', 'x', 'ArrowUp']) expect(viewKey(press(key)), key).toBeNull();
  });

  it('ignores shortcuts and keys something else already used', () => {
    for (const more of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { defaultPrevented: true }])
      expect(viewKey(press('f', more))).toBeNull();
  });

  it('a held key repeats only for the arrows', () => {
    expect(viewKey(press('ArrowRight', { shiftKey: true }))).toBeNull(); // the timeline's jump
    expect(viewKey(press('H', { shiftKey: true }))).toBe('home');
    expect(viewKey(press('Escape', { repeat: true }))).toBeNull();
    expect(viewKey(press('ArrowRight', { repeat: true }))).toBe('next');
  });
});

describe('stepIndex', () => {
  it('wraps, and enters at the near end when nothing has focus', () => {
    expect(stepIndex(2, 3, 'next')).toBe(0);
    expect(stepIndex(0, 3, 'previous')).toBe(2);
    expect(stepIndex(-1, 3, 'next')).toBe(0);
    expect(stepIndex(-1, 3, 'previous')).toBe(2);
  });
});
