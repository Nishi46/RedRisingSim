// Whether the world on screen follows the books (viewer.md § The books): the switch in the seed control, or plain
// words where there is no switch.

import type { Ref } from 'react';
import { useViewer } from '../StoreContext';
import { followsBooks } from '../worldStore';

export function BooksSwitch({ onFlip, ref }: { onFlip: (on: boolean) => void; ref: Ref<HTMLButtonElement> }) {
  const on = useViewer(followsBooks);
  return (
    <button
      type="button"
      ref={ref}
      role="switch"
      aria-checked={on}
      className="group flex h-6 items-center gap-2 text-xs font-medium whitespace-nowrap text-text-muted hover:text-text aria-checked:text-text max-lg:h-11"
      title="Makes this seed's world again, nudged toward the novels"
      onClick={() => {
        onFlip(!on);
      }}
    >
      <span className="flex h-3.5 w-7 items-center rounded-panel border border-text-muted px-px group-aria-checked:border-accent">
        <span className="size-2.5 rounded-panel bg-text-muted transition-transform duration-150 ease-out group-aria-checked:translate-x-3.5 group-aria-checked:bg-accent" />
      </span>
      Follow the books
    </button>
  );
}

export function BooksNote() {
  const on = useViewer(followsBooks);
  const known = useViewer((s) => s.book !== null);
  if (!known) return null;
  return (
    <span className="text-xs font-medium whitespace-nowrap text-text-muted">
      {on ? 'Following the books' : 'Not following the books'}
    </span>
  );
}
