// Inspector selectors (ticket 2.4): clicking any node explains what it is, what it is tied to, what happened to it,
// and, for a faction, why it made its last decision. Pure functions over GameState; ids are engine ids (fac_*, loc_*,
// npc_*) or `color_<name>` for a Color.

import {
  COLORS,
  militaryOf,
  pickSuccessor,
  seasonLabel,
  type Color,
  type EntityId,
  type EventId,
  type FacId,
  type Faction,
  type GameState,
  type LocId,
  type Location,
  type Npc,
  type NpcId,
  type ScoredOption,
  type WorldEvent,
} from '../../sim';

// ---- Colors ----

/** The fourteen Colors, highest caste first (WORLD_BIBLE §3): the engine's COLORS, re-exported for the panels. */
export const COLOR_ORDER = COLORS;

export type ColorTier = 'high' | 'mid' | 'low';

/** WORLD_BIBLE §3 tiers: highColors, midColors, lowColors. */
export function colorTier(color: Color): ColorTier {
  const i = COLOR_ORDER.indexOf(color);
  return i < 4 ? 'high' : i < 10 ? 'mid' : 'low';
}

const COLOR_ROLES: Record<Color, string> = {
  gold: 'Rulers and commanders',
  silver: 'Finance, commerce, logistics',
  white: 'Clergy, judges, philosophers',
  copper: 'Bureaucrats and administrators',
  blue: 'Pilots and ship crews',
  yellow: 'Doctors and scientists',
  green: 'Programmers and technicians',
  violet: 'Artists and Carvers',
  orange: 'Mechanics and engineers',
  gray: 'Soldiers and police',
  brown: 'Servants and domestic labour',
  pink: 'Companions',
  obsidian: 'Warrior-slaves',
  red: 'Miners and manual labour',
};

export type ColorId = `color_${Color}`;
/** Anything the viewer can inspect: an engine entity or a Color. */
export type ViewerId = EntityId | ColorId;
export type EntityKind = 'faction' | 'location' | 'npc' | 'color';

export const colorId = (color: Color): ColorId => `color_${color}`;

/** The Color named by a `color_<name>` id, or null. */
export function colorOf(id: string): Color | null {
  if (!id.startsWith('color_')) return null;
  const name = id.slice('color_'.length);
  return COLOR_ORDER.find((c) => c === name) ?? null;
}

export const colorName = (color: Color): string => color.charAt(0).toUpperCase() + color.slice(1);

// ---- Lookups ----

const lookupFaction = (state: GameState, id: string): Faction | undefined =>
  id.startsWith('fac_') ? state.world.factions[id as FacId] : undefined;
const lookupLocation = (state: GameState, id: string): Location | undefined =>
  id.startsWith('loc_') ? state.world.locations[id as LocId] : undefined;
const lookupNpc = (state: GameState, id: string): Npc | undefined =>
  id.startsWith('npc_') ? state.npcs[id as NpcId] : undefined;

/** The kind of an id that exists in this state, or null. */
export function kindOf(state: GameState, id: string): EntityKind | null {
  if (lookupFaction(state, id)) return 'faction';
  if (lookupLocation(state, id)) return 'location';
  if (lookupNpc(state, id)) return 'npc';
  if (colorOf(id)) return 'color';
  return null;
}

/** Display name for any id; falls back to the id itself when it is unknown. */
export function nameOf(state: GameState, id: string): string {
  const color = colorOf(id);
  return (
    lookupFaction(state, id)?.name ??
    lookupLocation(state, id)?.name ??
    lookupNpc(state, id)?.name ??
    (color ? colorName(color) : id)
  );
}

const byId = <T extends { id: string }>(a: T, b: T): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const sortedValues = <T extends { id: string }>(record: Partial<Record<string, T>>): T[] =>
  Object.values(record)
    .filter((v): v is T => v !== undefined)
    .sort(byId);

const populationOf = (l: Location): number => Object.values(l.population).reduce((sum: number, n) => sum + n, 0);

/** Total population of a Color (thousands), per location, largest first. */
function colorHomes(state: GameState, color: Color): { location: Location; population: number }[] {
  return sortedValues(state.world.locations)
    .map((location) => ({ location, population: location.population[color] ?? 0 }))
    .filter((h) => h.population > 0)
    .sort((a, b) => b.population - a.population || byId(a.location, b.location));
}

// ---- Formatting ----

const MINUS = '−';

/** Whole numbers stay whole; others get up to two decimals. Negative numbers use a real minus sign. */
export function formatNumber(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return rounded < 0 ? `${MINUS}${String(-rounded)}` : String(rounded);
}

const whole = (n: number): string => formatNumber(Math.round(n));

/** Population is stored in thousands: 905 → "905k", 1234 → "1.2M". */
export function formatPopulation(thousands: number): string {
  return thousands >= 1000 ? `${(thousands / 1000).toFixed(1)}M` : `${whole(thousands)}k`;
}

const yesNo = (b: boolean): string => (b ? 'yes' : 'no');
const kindLabel: Record<Faction['kind'], string> = { throne: 'Throne', house: 'House', rebellion: 'Rebellion' };

// ---- describeEntity ----

export interface Stat {
  label: string;
  value: string;
}

export interface EntityDescription {
  id: string;
  kind: EntityKind;
  title: string;
  subtitle: string;
  stats: Stat[];
}

const ROUTE_WORDS = { open: 'open', detour: 'the long way', cut: 'cut' } as const;

/** A mine's He-3 road to Phobos (trade routes, ticket 8.2): "via Yorkton, Agea · cut since Spring 741". */
function routeStat(state: GameState, l: Location): Stat[] {
  const r = state.world.routes?.[l.id];
  if (!r) return [];
  const via = r.path.slice(1, -1).map((id) => nameOf(state, id));
  const where = via.length > 0 ? `via ${via.join(', ')}` : 'direct';
  const status =
    r.status === 'open' ? 'open' : `${ROUTE_WORDS[r.status]} since ${seasonLabel(r.since, state.startYear)}`;
  return [{ label: 'Ships', value: `${where} · ${status}` }];
}

/** Who would take the seat if the leader died now. */
const heirName = (state: GameState, faction: FacId): string => pickSuccessor(state, faction)?.name ?? 'none of age';

/** What an entity is, as readable stats. Unknown id → null. */
export function describeEntity(state: GameState, id: string): EntityDescription | null {
  const f = lookupFaction(state, id);
  if (f) {
    const holdings = Object.values(state.world.locations).filter((l) => l.controller === f.id).length;
    return {
      id,
      kind: 'faction',
      title: f.name,
      subtitle: `${kindLabel[f.kind]} · ${f.temperament}${f.alive ? '' : ' · fallen'}`,
      stats: [
        { label: 'Kind', value: kindLabel[f.kind] },
        { label: 'Temperament', value: f.temperament },
        { label: 'Leader', value: nameOf(state, f.leader) },
        ...(f.regency ? [{ label: 'Regent for', value: nameOf(state, f.regency.heir) }] : []),
        ...(f.alive && !f.regency ? [{ label: 'Heir', value: heirName(state, f.id) }] : []),
        ...(f.dispute ? [{ label: 'Disputed by', value: nameOf(state, f.dispute.claimant) }] : []),
        { label: 'Power', value: whole(f.power) },
        { label: 'Wealth', value: whole(f.wealth) },
        { label: 'Military', value: whole(militaryOf(state.world, f.id)) },
        { label: 'Holdings', value: String(holdings) },
        { label: 'Alive', value: yesNo(f.alive) },
      ],
    };
  }
  const l = lookupLocation(state, id);
  if (l) {
    const controller = nameOf(state, l.controller);
    return {
      id,
      kind: 'location',
      title: l.name,
      subtitle: `Held by ${controller}`,
      stats: [
        { label: 'Controller', value: controller },
        { label: 'Unrest', value: whole(l.unrest) },
        { label: 'Oppression', value: whole(l.oppression) },
        { label: 'Resentment', value: whole(l.resentment) },
        { label: 'Garrison', value: whole(l.garrison) },
        { label: 'Population', value: formatPopulation(populationOf(l)) },
        { label: 'Sons cells', value: (state.world.sonsCells[l.id] ?? 0).toFixed(1) },
        { label: 'He-3 output', value: whole(l.he3Output) },
        ...routeStat(state, l),
      ],
    };
  }
  const n = lookupNpc(state, id);
  if (n) {
    const faction = n.faction ? nameOf(state, n.faction) : 'none';
    return {
      id,
      kind: 'npc',
      title: n.name,
      subtitle: `${colorName(n.color)} · ${faction === 'none' ? 'no faction' : faction}${n.alive ? '' : ' · dead'}`,
      stats: [
        { label: 'Color', value: colorName(n.color) },
        { label: 'Age', value: whole(n.age) },
        { label: 'Faction', value: faction },
        { label: 'Location', value: nameOf(state, n.location) },
        { label: 'Traits', value: n.traits.length > 0 ? n.traits.join(', ') : 'none' },
        { label: 'Alive', value: yesNo(n.alive) },
      ],
    };
  }
  const color = colorOf(id);
  if (color) {
    const homes = colorHomes(state, color);
    const total = homes.reduce((sum, h) => sum + h.population, 0);
    return {
      id,
      kind: 'color',
      title: colorName(color),
      subtitle: `${colorTier(color)}Color · ${COLOR_ROLES[color]}`,
      stats: [
        { label: 'Population', value: formatPopulation(total) },
        ...homes.map((h) => ({ label: h.location.name, value: formatPopulation(h.population) })),
      ],
    };
  }
  return null;
}

// ---- sparkline ----

export type FactionField = 'power' | 'wealth' | 'military';
export type LocationField = 'unrest' | 'oppression' | 'resentment' | 'garrison' | 'population' | 'sonsCells';
export type ColorField = 'population';

const FIELDS: Record<EntityKind, readonly string[]> = {
  faction: ['power', 'wealth', 'military'],
  location: ['unrest', 'oppression', 'resentment', 'garrison', 'population', 'sonsCells'],
  color: ['population'],
  npc: [],
};

function fieldValue(state: GameState, id: string, field: string): number {
  const f = lookupFaction(state, id);
  if (f) return field === 'military' ? militaryOf(state.world, f.id) : field === 'wealth' ? f.wealth : f.power;
  const l = lookupLocation(state, id);
  if (l) {
    if (field === 'population') return populationOf(l);
    if (field === 'sonsCells') return state.world.sonsCells[l.id] ?? 0;
    return l[field as 'unrest' | 'oppression' | 'resentment' | 'garrison'];
  }
  const color = colorOf(id);
  if (color) return colorHomes(state, color).reduce((sum, h) => sum + h.population, 0);
  return 0;
}

/**
 * One number per state in `history` for a numeric field. Faction: power | wealth | military; location: unrest |
 * oppression | resentment | garrison | population | sonsCells; Color: population. Unknown id or field → [].
 */
export function sparkline(history: readonly GameState[], id: string, field: string): number[] {
  const last = history[history.length - 1];
  if (!last) return [];
  const kind = kindOf(last, id);
  if (!kind || !FIELDS[kind].includes(field)) return [];
  return history.map((s) => fieldValue(s, id, field));
}

// ---- connections ----

export interface Connection {
  /** Human label, read from the inspected entity: "controls", "at war with", "ally (+72)", "rival (−64)", … */
  relation: string;
  otherId: string;
  otherName: string;
}

/** Relations weaker than this (either way) are not shown as ties. */
export const RELATION_TIE_AT = 25;

// Higher weight = listed first. Relations rank by strength between holdings and members.
const WEIGHT = {
  war: 1000,
  contested: 950,
  leader: 900,
  controller: 900,
  controls: 800,
  relationBase: 100,
  member: 50,
  livesIn: 40,
  resident: 30,
};

interface Weighted extends Connection {
  weight: number;
}

/** What an entity is tied to, most important first. Unknown id → []. */
export function connections(state: GameState, id: string): Connection[] {
  const out: Weighted[] = [];
  const add = (relation: string, otherId: string, weight: number): void => {
    out.push({ relation, otherId, otherName: nameOf(state, otherId), weight });
  };
  const world = state.world;

  const f = lookupFaction(state, id);
  if (f) {
    const atWar = new Set<string>();
    for (const c of world.conflicts) {
      if (c.attacker !== f.id && c.defender !== f.id) continue;
      const other = c.attacker === f.id ? c.defender : c.attacker;
      atWar.add(other);
      const label = c.kind === 'war' ? 'at war with' : c.attacker === f.id ? 'in revolt against' : 'facing revolt by';
      add(label, other, WEIGHT.war);
    }
    if (lookupNpc(state, f.leader)) add('led by', f.leader, WEIGHT.leader);
    for (const l of sortedValues(world.locations)) if (l.controller === f.id) add('controls', l.id, WEIGHT.controls);
    for (const [other, value] of Object.entries(world.relations[f.id] ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))) {
      if (atWar.has(other) || !lookupFaction(state, other) || Math.abs(value) < RELATION_TIE_AT) continue;
      const label = value > 0 ? `ally (+${whole(value)})` : `rival (${whole(value)})`;
      add(label, other, WEIGHT.relationBase + Math.abs(value));
    }
    for (const n of sortedValues(state.npcs)) {
      if (n.alive && n.faction === f.id && n.id !== f.leader) add('member', n.id, WEIGHT.member);
    }
  }

  const l = lookupLocation(state, id);
  if (l) {
    for (const c of world.conflicts) if (c.target === l.id) add('contested by', c.attacker, WEIGHT.contested);
    add('controlled by', l.controller, WEIGHT.controller);
    for (const n of sortedValues(state.npcs)) {
      if (n.alive && n.location === l.id) add('home of', n.id, WEIGHT.resident);
    }
  }

  const n = lookupNpc(state, id);
  if (n) {
    if (n.faction) {
      const leads = lookupFaction(state, n.faction)?.leader === n.id;
      add(leads ? 'leads' : 'member', n.faction, leads ? WEIGHT.leader : WEIGHT.member);
    }
    add('lives in', n.location, WEIGHT.livesIn);
  }

  const color = colorOf(id);
  if (color) for (const h of colorHomes(state, color)) add('lives in', h.location.id, h.population);

  return out
    .sort((a, b) => b.weight - a.weight || (a.otherId < b.otherId ? -1 : a.otherId > b.otherId ? 1 : 0))
    .map(({ relation, otherId, otherName }) => ({ relation, otherId, otherName }));
}

// ---- recentEvents ----

/** The latest chronicle events whose refs include `id`, newest first. */
export function recentEvents(state: GameState, id: string, limit = 10): WorldEvent[] {
  const out: WorldEvent[] = [];
  for (let i = state.chronicle.length - 1; i >= 0 && out.length < limit; i--) {
    const e = state.chronicle[i];
    if (e && (e.refs as string[]).includes(id)) out.push(e);
  }
  return out;
}

// ---- explainDecision ----

export interface DecisionExplanation {
  turn: number;
  seasonLabel: string;
  /** The chosen action as a phrase, e.g. "March on Yorkton (House Bellona)". */
  chosen: string;
  /** Rounded to two decimals. */
  utility: number;
  /** The best rejected options, highest first. */
  alternatives: { text: string; utility: number }[];
  /** The numbers behind the winning utility, e.g. { label: 'Military ratio', value: '1.4' }. */
  inputs: Stat[];
  /** The event the action produced, if any: link it to the chronicle. */
  event: EventId | null;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

const INPUT_LABELS: Record<string, string> = {
  sonsCells: 'Sons cells',
  allyAtWar: 'Ally at war',
  he3: 'He-3',
  he3Output: 'He-3 output',
  repeated: 'Same as last season',
};

/** camelCase input name → "Sentence case" label. */
export function inputLabel(key: string): string {
  const known = INPUT_LABELS[key];
  if (known) return known;
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * A scored option as a short imperative phrase. `event` (the event the option produced) fills in what the decision
 * record leaves out: the location an attack marched on and the second house in an arbitration.
 */
export function describeAction(state: GameState, opt: ScoredOption, event?: WorldEvent): string {
  const target = opt.target ? nameOf(state, opt.target) : '';
  const otherRef = (prefix: string, not: readonly string[]): string | undefined =>
    event?.refs.find((r) => r.startsWith(prefix) && !not.includes(r));
  switch (opt.action) {
    case 'invest':
      return 'Invest in new legions';
    case 'ally':
      return `Seek an alliance with ${target}`;
    case 'scheme':
      return `Scheme against ${target}`;
    case 'attack': {
      const loc = otherRef('loc_', []);
      return loc ? `March on ${nameOf(state, loc)} (${target})` : `Declare war on ${target}`;
    }
    case 'petition':
      return `Petition ${target} for favour`;
    case 'crackdown':
      return `Crack down on ${target}`;
    case 'blockade': {
      const loc = otherRef('loc_', []);
      return loc ? `Close ${nameOf(state, loc)} to ${target}'s He-3` : `Blockade ${target}'s He-3`;
    }
    case 'raiseQuota':
      return 'Raise the He-3 quota';
    case 'arbitrate': {
      // refs are [arbiter, a, b]: the other house is the faction ref that is neither the arbiter nor the target.
      const arbiter = event?.refs[0];
      const other = otherRef('fac_', [arbiter ?? '', opt.target ?? '']);
      return other ? `Arbitrate between ${target} and ${nameOf(state, other)}` : `Arbitrate ${target}'s feud`;
    }
    case 'punishHouse':
      return `Punish ${target}`;
    case 'grantLand': {
      const loc = otherRef('loc_', []);
      return loc ? `Give ${nameOf(state, loc)} to ${target}` : `Give land to ${target}`;
    }
    case 'sendKnights':
      return `Send Olympic Knights into ${target}`;
    case 'recruit':
      return `Recruit Sons of Ares in ${target}`;
    case 'sabotage':
      return `Sabotage the docks at ${target}`;
    case 'riot':
      return `Stir a riot in ${target}`;
    case 'reveal':
      return 'Reveal the Lie of Mars';
    case 'idle':
      return 'Wait and watch';
  }
}

/** Why a faction made its latest decision, in readable form. Unknown faction or no decision yet → null. */
export function explainDecision(state: GameState, factionId: string): DecisionExplanation | null {
  if (!lookupFaction(state, factionId)) return null;
  const d = state.world.decisions[factionId as FacId];
  if (!d) return null;
  const event = d.event ? state.chronicle.find((e) => e.id === d.event) : undefined;
  return {
    turn: d.turn,
    seasonLabel: seasonLabel(d.turn, state.startYear),
    chosen: describeAction(state, d.chosen, event),
    utility: round2(d.chosen.utility),
    alternatives: d.alternatives.map((a) => ({ text: describeAction(state, a), utility: round2(a.utility) })),
    inputs: Object.entries(d.inputs).map(([key, value]) => ({ label: inputLabel(key), value: formatNumber(value) })),
    event: d.event,
  };
}
