// NPC memory (ticket 7.1, ARCHITECTURE.md §8): what an NPC remembers the player did. Cards write memories with the
// 'remember' effect and read them with the 'remembers' condition and the cast filter of the same name.

import { MEMORY_MAX_PER_NPC } from '../constants';
import type { MemoryKind, Npc } from '../types';

export function remembersAny(npc: Readonly<Npc>, kinds: readonly MemoryKind[]): boolean {
  return (npc.memories ?? []).some((m) => kinds.includes(m.kind));
}

/** Adds a memory (draft NPC): the same card and kind replaces the old one; the oldest goes past the limit. */
export function remember(npc: Npc, kind: MemoryKind, turn: number, event: string, note: string): void {
  const kept = (npc.memories ?? []).filter((m) => !(m.event === event && m.kind === kind));
  kept.push({ kind, turn, event, note });
  npc.memories = kept.slice(-MEMORY_MAX_PER_NPC);
}
