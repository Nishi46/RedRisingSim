// The way from the list of beats to the Why panel and back, in windows too small to show both (viewer.md § The books).

export const BOOKS_ID = 'books';
export const WHY_TITLE_ID = 'why-title';

/** Back to the event's line in the list, or to the list when it no longer shows it. */
export function backToBooks(): void {
  const list = document.getElementById(BOOKS_ID);
  (list?.querySelector<HTMLElement>('[aria-current]') ?? list)?.focus();
}
