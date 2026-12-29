// NPC memory (ticket 7.1, ARCHITECTURE.md §8): what an NPC remembers the player did. Cards write memories with the
// 'remember' effect and read them with the 'remembers' condition and the cast filter of the same name.

import { MEMORY_MAX_PER_NPC } from '../constants';
import type { MemoryKind, Npc, NpcId } from '../types';

export function remembersAny(npc: Readonly<Npc>, kinds: readonly MemoryKind[]): boolean {
  return (npc.memories ?? []).some((m) => kinds.includes(m.kind));
}

/** Of these NPCs, the one who remembers the player most (CastRole.closest), or null if none does. */
export function closestOf(npcs: readonly Readonly<Npc>[], kinds?: readonly MemoryKind[]): NpcId | null {
  const ranked = npcs
    .map((n) => ({ id: n.id, of: (n.memories ?? []).filter((m) => !kinds || kinds.includes(m.kind)) }))
    .filter((n) => n.of.length > 0)
    .map((n) => ({ id: n.id, count: n.of.length, latest: Math.max(...n.of.map((m) => m.turn)) }))
    .sort((a, b) => b.count - a.count || b.latest - a.latest || (a.id < b.id ? -1 : 1));
  return ranked[0]?.id ?? null;
}

/** Adds a memory (draft NPC): the same card and kind replaces the old one; the oldest goes past the limit. */
export function remember(npc: Npc, kind: MemoryKind, turn: number, event: string, note: string): void {
  const kept = (npc.memories ?? []).filter((m) => !(m.event === event && m.kind === kind));
  kept.push({ kind, turn, event, note });
  npc.memories = kept.slice(-MEMORY_MAX_PER_NPC);
}
