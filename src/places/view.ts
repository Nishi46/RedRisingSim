// What a place may show of the world, read from one season's state (docs/PLACES.md). Plain data, no three.js: the scenes
// draw this and nothing else, so a scene never shows something the simulation didn't do.

import { seasonLabel, type EventId, type FacId, type GameState, type LocId, type Temperament } from '../sim';

export interface PlaceHolder {
  id: FacId;
  name: string;
  /** What its banner carries. */
  letter: string;
  /** Null for the Sons, whose banner is torn and red. */
  temperament: Temperament | null;
}

export interface PlaceView {
  id: LocId;
  name: string;
  holder: PlaceHolder;
  /** Its people are in open revolt. */
  revolt: boolean;
  /** A war is being fought over it. */
  battle: boolean;
  /** Soldiers in the streets: a crackdown, or Knights sent, in the season just played. */
  crackdown: boolean;
  /** 0..100. */
  unrest: number;
  garrison: number;
  /** It has a mine, and whether that mine's He-3 is getting out. Null where there is no mine. */
  mine: { shipping: boolean } | null;
  /** Its people are still told the surface is poison. */
  lie: boolean;
  /** 0 spring … 3 winter: the light. */
  season: number;
  when: string;
  /** The latest thing that happened here, for the Why panel. */
  news: { id: EventId; text: string } | null;
}

const SEASONS = 4;
/** Letters come from the house's own name, not from "House" or "The". */
const letterOf = (name: string): string =>
  name
    .replace(/\(.*\)/, '')
    .replace(/^(House|The) /, '')
    .trim()
    .charAt(0);

/** Null for a place this world doesn't have. */
export function placeView(state: GameState, id: LocId): PlaceView | null {
  const at = state.world.locations[id];
  if (!at) return null;
  const holder = state.world.factions[at.controller];
  const fought = (kind: 'war' | 'revolt') => state.world.conflicts.some((c) => c.kind === kind && c.target === id);
  const here = state.chronicle.filter((e) => e.refs.includes(id));
  const latest = here.at(-1);
  return {
    id,
    name: at.name,
    holder: {
      id: at.controller,
      name: holder?.name ?? 'Nobody',
      letter: letterOf(holder?.name ?? ''),
      temperament: holder && holder.kind !== 'rebellion' ? holder.temperament : null,
    },
    revolt: fought('revolt'),
    battle: fought('war'),
    crackdown: here.some((e) => e.turn === state.turn - 1 && (e.type === 'crackdown' || e.type === 'knights_sent')),
    unrest: Math.round(at.unrest),
    garrison: Math.round(at.garrison),
    mine:
      at.he3Output > 0
        ? {
            shipping:
              state.turn === 0 || (state.world.ledger.shipped > 0 && state.world.routes?.[id]?.status !== 'cut'),
          }
        : null,
    lie: !state.world.lieRevealed && holder?.kind !== 'rebellion',
    season: state.turn % SEASONS,
    when: seasonLabel(state.turn, state.startYear),
    news: latest ? { id: latest.id, text: latest.text } : null,
  };
}

/** The place in words, for a screen reader and as its caption. */
export function describePlace(v: PlaceView): string {
  const mood = v.revolt
    ? 'in open revolt'
    : v.battle
      ? 'under attack'
      : v.crackdown
        ? 'soldiers in the streets'
        : v.unrest >= 50
          ? 'uneasy'
          : 'quiet';
  const mine = v.mine ? (v.mine.shipping ? '; the drill is turning' : '; the drill stands still') : '';
  return `Held by ${v.holder.name}, ${mood}, garrison ${String(v.garrison)}${mine}.`;
}
