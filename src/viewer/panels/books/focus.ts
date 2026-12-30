// The way from the list of beats, or the comparison, to the Why panel and back, in windows too small to show both (viewer.md § The books).

export const BOOKS_ID = 'books';
export const COMPARE_ID = 'compare';
export const WHY_TITLE_ID = 'why-title';

/** Back to the event's line in the list, or to the list when it no longer shows it. */
export function backToList(id: string): void {
  const list = document.getElementById(id);
  (list?.querySelector<HTMLElement>('[aria-current]') ?? list)?.focus();
}
