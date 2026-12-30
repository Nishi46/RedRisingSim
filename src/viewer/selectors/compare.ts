// Two worlds of one seed on the same season, held against each other (viewer.md § Two worlds). `here` is always the world
// on screen, `there` the other one. Events are matched by season and words, because ids drift apart after the first
// difference.

import { sortedIds, type FacId, type GameState, type LocId, type Npc, type NpcId, type WorldEvent } from '../../sim';

export interface PlaceRow {
  id: LocId;
  name: string;
  /** Who holds it in each world. */
  here: string;
  there: string;
  differs: boolean;
}

export interface Head {
  /** Null once the power has fallen. */
  head: string | null;
  /** The season of the event that seated them, or that ended the power; null if it has been so from the start. */
  since: number | null;
}

export interface PowerRow {
  id: FacId;
  name: string;
  here: Head;
  there: Head;
  differs: boolean;
}

export interface Parting {
  turn: number;
  /** The first thing that happened that season in this world only; null when only the other one had something. */
  here: WorldEvent | null;
  there: WorldEvent | null;
}

export interface WorldDifferences {
  parted: Parting | null;
  places: PlaceRow[];
  powers: PowerRow[];
  /** Alive in one world and dead in the other: the named by name; generated people, and children born since, as a number. */
  people: { here: Npc[]; there: Npc[]; others: number };
  /** The season just played out. */
  news: { here: WorldEvent[]; there: WorldEvent[]; same: number };
}

/** What `a` has and `b` lacks, counting repeats. */
function onlyIn(a: readonly WorldEvent[], b: readonly WorldEvent[]): WorldEvent[] {
  const left = new Map<string, number>();
  for (const e of b) left.set(e.text, (left.get(e.text) ?? 0) + 1);
  return a.filter((e) => {
    const n = left.get(e.text) ?? 0;
    if (n > 0) left.set(e.text, n - 1);
    return n === 0;
  });
}

function byTurn(chronicle: readonly WorldEvent[]): Map<number, WorldEvent[]> {
  const out = new Map<number, WorldEvent[]>();
  for (const e of chronicle) {
    const turn = out.get(e.turn);
    if (turn) turn.push(e);
    else out.set(e.turn, [e]);
  }
  return out;
}

const NONE: readonly WorldEvent[] = [];

function partingOf(a: GameState, b: GameState): Parting | null {
  const [mine, theirs] = [byTurn(a.chronicle), byTurn(b.chronicle)];
  for (let turn = 0; turn <= a.turn; turn++) {
    const [x, y] = [mine.get(turn) ?? NONE, theirs.get(turn) ?? NONE];
    const [here, there] = [onlyIn(x, y)[0] ?? null, onlyIn(y, x)[0] ?? null];
    if (here || there) return { turn, here, there };
  }
  return null;
}

const SEATED: ReadonlySet<string> = new Set(['succession', 'regency', 'dispute_ended']);

function headOf(state: GameState, id: FacId): Head {
  const f = state.world.factions[id];
  const last = (match: (e: WorldEvent) => boolean) => state.chronicle.findLast((e) => e.refs.includes(id) && match(e));
  if (!f?.alive) return { head: null, since: last((e) => e.type === 'house_fall')?.turn ?? null };
  const seated = last((e) => SEATED.has(e.type) && e.refs.includes(f.leader));
  return { head: state.npcs[f.leader]?.name ?? 'Nobody', since: seated?.turn ?? null };
}

function holderOf(state: GameState, id: LocId): string {
  const holder = state.world.locations[id]?.controller;
  return (holder && state.world.factions[holder]?.name) ?? 'Nobody';
}

/** Children are numbered as they are born, so after the parting one number can be two different people. */
const bornInPlay = (id: NpcId): boolean => id.startsWith('npc_born_');

function peopleOf(a: GameState, b: GameState): WorldDifferences['people'] {
  const out: WorldDifferences['people'] = { here: [], there: [], others: 0 };
  for (const id of sortedIds({ ...a.npcs, ...b.npcs })) {
    const [x, y] = [a.npcs[id], b.npcs[id]];
    if (bornInPlay(id)) {
      const alive = Number(x?.alive ?? false) + Number(y?.alive ?? false);
      out.others += x?.name === y?.name ? alive % 2 : alive;
      continue;
    }
    // Somebody else who exists in one world only is the player's own household: it says nothing about the other.
    if (!x || !y || x.alive === y.alive || id === a.player?.npc) continue;
    if (x.tags.includes('filler')) out.others++;
    else (x.alive ? out.here : out.there).push(x);
  }
  return out;
}

export function compareWorlds(a: GameState, b: GameState): WorldDifferences {
  const [now, then] = [a, b].map((s) => s.chronicle.filter((e) => e.turn === a.turn - 1)) as [
    WorldEvent[],
    WorldEvent[],
  ];
  const news = { here: onlyIn(now, then), there: onlyIn(then, now) };
  return {
    parted: partingOf(a, b),
    places: sortedIds(a.world.locations).map((id) => {
      const [here, there] = [holderOf(a, id), holderOf(b, id)];
      return { id, name: a.world.locations[id]?.name ?? id, here, there, differs: here !== there };
    }),
    powers: sortedIds(a.world.factions).map((id) => {
      const [here, there] = [headOf(a, id), headOf(b, id)];
      return { id, name: a.world.factions[id]?.name ?? id, here, there, differs: here.head !== there.head };
    }),
    people: peopleOf(a, b),
    news: { ...news, same: now.length - news.here.length },
  };
}
