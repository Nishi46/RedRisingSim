// NPCs (ARCHITECTURE.md §7.5): aging, natural death, births, and succession. Runs last in the tick, so it also replaces
// leaders killed earlier this season by war or revolt.

import { findCause, emit } from '../chronicle';
import {
  BIRTH_CHANCE_PER_MISSING,
  DISPUTE_BASE_CHANCE,
  DISPUTE_HEIR_EDGE,
  DISPUTE_MAX_CHANCE,
  DISPUTE_MIN_AMBITION,
  DISPUTE_POWER_LOSS,
  DISPUTE_RESERVE_LOSS,
  DISPUTE_SEASONS,
  DEATH_AGE_START,
  DEATH_CHANCE_PER_YEAR,
  ELDER_AGE,
  INHERIT_TRAIT_CHANCE,
  INSTITUTE_LOCATION,
  LOW_COLORS,
  NEWBORN_AMBITION,
  NEWBORN_LOYALTY,
  PARENT_AGE_MAX,
  PARENT_AGE_MIN,
  REGENCY_POWER_LOSS,
  REGENT_REFUSE_BASE,
  REGENT_REFUSE_MAX,
  SEASONS_PER_YEAR,
  SUCCESSION_MIN_AGE,
  TEMPERAMENT_SHIFT_CHANCE,
  TRAIT_TEMPERAMENT,
} from '../constants';
import { drawNewName, familyOf } from '../names';
import { rngFor } from '../rng';
import {
  TRAITS,
  type EventId,
  type FacId,
  type Faction,
  type GameState,
  type Npc,
  type NpcId,
  type Temperament,
  type Trait,
} from '../types';
import { canonShield } from './canon';
import { fallHouse } from './fall';
import { getNpc, isPlayed, livingFactions, relation, sortedIds } from './helpers';

export function annualDeathChance(age: number): number {
  return Math.max(0, age - DEATH_AGE_START) * DEATH_CHANCE_PER_YEAR;
}

export function temperamentFromTraits(traits: readonly Trait[]): Temperament | null {
  for (const t of traits) {
    const temperament = TRAIT_TEMPERAMENT[t];
    if (temperament) return temperament;
  }
  return null;
}

/** Living adult members who could take the seat: Gold only for a house or the throne (their Gray soldiers and Copper
 * clerks serve them, they don't inherit them); anyone for the rebellion. The sitting leader is never their own heir. */
function eligible(state: Pick<GameState, 'npcs' | 'world'>, faction: FacId): Npc[] {
  return members(state, faction).filter((n) => n.age >= SUCCESSION_MIN_AGE);
}

/** The same at any age: children can inherit, but only through a regent. */
function members(state: Pick<GameState, 'npcs' | 'world'>, faction: FacId): Npc[] {
  const f = state.world.factions[faction];
  const goldOnly = f?.kind !== 'rebellion';
  return (
    sortedIds(state.npcs)
      .map((id) => getNpc(state, id))
      // Whoever passes for somebody else (npc.mask) can't take a seat the whole world looks at.
      .filter(
        (n) => n.alive && n.faction === faction && n.id !== f?.leader && !n.mask && (!goldOnly || n.color === 'gold'),
      )
  );
}

/** The most ambitious of `people`, ties to the lowest id (they come sorted by id). */
const mostAmbitious = (people: readonly Npc[]): Npc | null =>
  people.reduce<Npc | null>((best, n) => (!best || n.ambition > best.ambition ? n : best), null);

function familyName(state: Pick<GameState, 'names'>, npc: Npc): string | undefined {
  const table = state.names[npc.color];
  return table ? familyOf(npc.name, table) : undefined;
}

/**
 * The heir and whether they are of the head's blood. A house or the throne goes first to the head's family name:
 * their children's generation, eldest first, then siblings and cousins, eldest first (ties to ambition, then id). With none of the blood, or for the rebellion, the most
 * ambitious eligible member takes the seat.
 */
function successorOf(
  state: Pick<GameState, 'npcs' | 'world' | 'names'>,
  faction: FacId,
): { heir: Npc; kin: boolean } | null {
  const people = eligible(state, faction);
  const f = state.world.factions[faction];
  const head = f ? state.npcs[f.leader] : undefined;
  const family = head && f?.kind !== 'rebellion' ? familyName(state, head) : undefined;
  if (family) {
    // Children's generation first (at least PARENT_AGE_MIN younger than the head), then siblings and cousins.
    const younger = (n: Npc): number => (head && head.age - n.age >= PARENT_AGE_MIN ? 0 : 1);
    const kin = people
      .filter((n) => n.color === head?.color && familyName(state, n) === family)
      .sort((a, b) => younger(a) - younger(b) || b.age - a.age || b.ambition - a.ambition || (a.id < b.id ? -1 : 1));
    if (kin[0]) return { heir: kin[0], kin: true };
  }
  const heir = mostAmbitious(people);
  return heir ? { heir, kin: false } : null;
}

/** Who inherits the faction's seat when its leader dies; null if no one can. */
export function pickSuccessor(state: Pick<GameState, 'npcs' | 'world' | 'names'>, faction: FacId): Npc | null {
  return successorOf(state, faction)?.heir ?? null;
}

/** The rival who could dispute `heir`'s seat: the most ambitious other eligible member, if ambitious enough. The
 * rebellion's seat is never disputed. */
export function claimantFor(state: Pick<GameState, 'npcs' | 'world'>, faction: FacId, heir: Npc): Npc | null {
  if (state.world.factions[faction]?.kind === 'rebellion') return null;
  const rival = mostAmbitious(eligible(state, faction).filter((n) => n.id !== heir.id));
  return rival && rival.ambition >= DISPUTE_MIN_AMBITION ? rival : null;
}

/** The chance a claimant disputes the heir: none unless they out-reach the heir, more the further they do. */
export function disputeChance(heir: Pick<Npc, 'ambition'>, claimant: Pick<Npc, 'ambition'>): number {
  if (claimant.ambition <= heir.ambition) return 0;
  return Math.min(DISPUTE_MAX_CHANCE, DISPUTE_BASE_CHANCE + (claimant.ambition - heir.ambition) / 100);
}

/** The chance a regent won't yield to an heir who has come of age. */
export function regentRefuseChance(regent: Pick<Npc, 'ambition' | 'loyalty'>): number {
  const chance = REGENT_REFUSE_BASE + (regent.ambition - regent.loyalty) / 100;
  return Math.min(REGENT_REFUSE_MAX, Math.max(0, chance));
}

/** The eldest child who could be the seat's heir: of `blood` if given, else any Gold child. Never for the rebellion. */
function childHeir(state: Pick<GameState, 'npcs' | 'world' | 'names'>, faction: Faction, blood?: string): Npc | null {
  if (faction.kind === 'rebellion') return null;
  return members(state, faction.id)
    .filter((n) => n.age < SUCCESSION_MIN_AGE && (blood === undefined || familyName(state, n) === blood))
    .reduce<Npc | null>((eldest, n) => (!eldest || n.age > eldest.age ? n : eldest), null);
}

/** Thrones and rebellions endure without an heir; only houses fall for want of one. */
const canFall = (f: Faction): boolean => f.kind === 'house';

function ageAndDie(draft: GameState): void {
  if (draft.turn <= 0 || draft.turn % SEASONS_PER_YEAR !== 0) return;
  for (const id of sortedIds(draft.npcs)) {
    const npc = getNpc(draft, id);
    if (!npc.alive) continue;
    npc.age += 1;
    if (isPlayed(draft, id)) continue;
    if (!rngFor(draft, 'npcs', id).chance(annualDeathChance(npc.age) * canonShield(draft, id))) continue;
    npc.alive = false;
    const faction = npc.faction ? draft.world.factions[npc.faction] : undefined;
    const role = faction?.alive && faction.leader === id ? `, head of ${faction.name},` : '';
    emit(draft, {
      type: 'npc_death',
      text: `${npc.name}${role} died of old age at ${String(npc.age)}.`,
      refs: npc.faction ? [id, npc.faction] : [id],
      deltas: [{ entity: id, field: 'alive', from: 1, to: 0 }],
      tags: ['natural'],
    });
  }
}

/** Marks people born during the run, as against those the world started with. */
export const BORN_TAG = 'born';

/**
 * The line a person belongs to, or null if none is kept up: a fallen faction's people, and the unaffiliated Golds,
 * who are the Institute's students and don't settle there.
 */
function lineOf(draft: GameState, npc: Npc): string | null {
  if (npc.faction) return draft.world.factions[npc.faction]?.alive ? `${npc.faction}:${npc.color}` : null;
  return LOW_COLORS.includes(npc.color) ? `${npc.location}:${npc.color}` : null;
}

/** Once a year, lines short of young people may have a child, if someone is left to be its parent. */
function births(draft: GameState): void {
  if (draft.turn <= 0 || draft.turn % SEASONS_PER_YEAR !== 0) return;
  const lines = new Map<string, { founders: number; /** Under ELDER_AGE. */ living: number; parents: Npc[] }>();
  let born = 0;
  for (const id of sortedIds(draft.npcs)) {
    const npc = getNpc(draft, id);
    const founder = !npc.tags.includes(BORN_TAG);
    if (!founder) born += 1;
    const key = lineOf(draft, npc);
    if (!key) continue;
    const line = lines.get(key) ?? { founders: 0, living: 0, parents: [] };
    lines.set(key, line);
    if (founder) line.founders += 1;
    if (!npc.alive) continue;
    if (npc.age < ELDER_AGE) line.living += 1;
    if (npc.age >= PARENT_AGE_MIN && npc.age <= PARENT_AGE_MAX && !isPlayed(draft, id)) line.parents.push(npc);
  }

  const names = new Set(Object.values(draft.npcs).map((n) => n.name));
  for (const [key, { founders, living, parents }] of lines) {
    const rng = rngFor(draft, 'npcs', `birth:${key}`);
    if (parents.length === 0 || !rng.chance((founders - living) * BIRTH_CHANCE_PER_MISSING)) continue;
    const parent = rng.pick(parents);
    const table = draft.names[parent.color];
    if (!table) continue; // no names for this Color: the content doesn't follow its families
    born += 1;
    const id: NpcId = `npc_born_${String(born).padStart(4, '0')}`;
    const name = drawNewName(table, rng, names, familyOf(parent.name, table));
    names.add(name);
    const trait =
      parent.traits.length > 0 && rng.chance(INHERIT_TRAIT_CHANCE) ? rng.pick(parent.traits) : rng.pick(TRAITS);
    draft.npcs[id] = {
      id,
      name,
      color: parent.color,
      age: 0,
      alive: true,
      faction: parent.faction,
      location: parent.location,
      traits: [trait],
      loyalty: rng.int(...NEWBORN_LOYALTY),
      ambition: rng.int(...NEWBORN_AMBITION),
      opinionOfPlayer: 0,
      knowsSecret: false,
      tags: [BORN_TAG],
    };
    // Only a possible heir is news.
    const faction = parent.faction ? draft.world.factions[parent.faction] : undefined;
    if (!faction || faction.kind === 'rebellion' || parent.color !== 'gold') continue;
    emit(draft, {
      type: 'birth',
      text: `${name} was born to ${parent.name} of ${faction.name}.`,
      refs: [id, parent.id, faction.id],
    });
  }
}

const kinWord = (faction: Faction): string =>
  faction.kind === 'house' ? 'the house' : faction.kind === 'throne' ? 'the throne' : 'the rebellion';

/** The head before: for the text and refs of what follows. `gone` if they left the seat rather than died in it. */
interface Prior {
  name: string;
  refs: NpcId[];
  gone?: true;
}

const without = (old: Prior): string => `With ${old.name} ${old.gone ? 'gone' : 'dead'}`;

/** Seats `heir` and writes the succession; the new head's traits may turn the faction's temperament. */
function install(
  draft: GameState,
  faction: Faction,
  heir: Npc,
  old: Prior,
  causes: (EventId | null)[],
  tags: string[],
  how = `${heir.name} succeeded ${old.name} at the head of ${faction.name}`,
): EventId {
  faction.leader = heir.id;
  const suggested = temperamentFromTraits(heir.traits);
  const shift =
    suggested !== null &&
    suggested !== faction.temperament &&
    rngFor(draft, 'npcs', `${heir.id}:temperament`).chance(TEMPERAMENT_SHIFT_CHANCE);
  if (shift) faction.temperament = suggested;
  return emit(draft, {
    type: 'succession',
    text: `${how}${shift ? `, and ${kinWord(faction)} turns ${suggested}` : ''}.`,
    refs: [faction.id, ...old.refs, heir.id],
    causes,
    tags: [...tags, ...(shift ? [`temperament:${suggested}`] : [])],
  });
}

/** A rival may dispute a new head: the feud costs power and reserve now and holds the house still while it lasts. */
function maybeDispute(draft: GameState, faction: Faction, heir: Npc, succession: EventId): void {
  const claimant = claimantFor(draft, faction.id, heir);
  if (!claimant) return;
  if (!rngFor(draft, 'npcs', `dispute:${faction.id}`).chance(disputeChance(heir, claimant))) return;
  openDispute(draft, faction, heir, claimant, succession);
}

function openDispute(
  draft: GameState,
  faction: Faction,
  head: Npc,
  claimant: Npc,
  cause: EventId,
  rightful = false,
): void {
  const power = faction.power;
  const reserve = faction.reserve;
  faction.power = Math.max(0, power - DISPUTE_POWER_LOSS);
  faction.reserve = reserve * (1 - DISPUTE_RESERVE_LOSS);
  const event = emit(draft, {
    type: 'succession_disputed',
    text: rightful
      ? `${claimant.name} came of age, but ${head.name} would not give up the head of ${faction.name}.`
      : `${claimant.name} disputed ${head.name}'s claim to the head of ${faction.name}.`,
    refs: [faction.id, head.id, claimant.id],
    causes: [cause],
    deltas: [
      { entity: faction.id, field: 'power', from: power, to: faction.power },
      { entity: faction.id, field: 'reserve', from: reserve, to: faction.reserve },
    ],
  });
  faction.dispute = { claimant: claimant.id, since: draft.turn, event, ...(rightful ? { rightful } : {}) };
}

/** A dispute under a living head ends when the claimant is gone, or after DISPUTE_SEASONS by a roll. */
function settleDispute(draft: GameState, faction: Faction): void {
  const dispute = faction.dispute;
  const head = draft.npcs[faction.leader];
  if (!dispute || !head) return;
  const claimant = draft.npcs[dispute.claimant];
  const end = (text: string, tag: string, refs: NpcId[], causes: (EventId | null)[]): EventId => {
    delete faction.dispute;
    return emit(draft, {
      type: 'dispute_ended',
      text,
      refs: [faction.id, ...refs],
      causes: [dispute.event, ...causes],
      tags: [tag],
    });
  };
  if (!claimant?.alive || claimant.faction !== faction.id) {
    const death = claimant && !claimant.alive ? findCause(draft, claimant.id, 'npc_death') : null;
    const why = claimant && !claimant.alive ? `With ${claimant.name} dead, ` : '';
    end(
      `${why}${head.name} holds the head of ${faction.name} unchallenged.`,
      'held',
      [head.id, dispute.claimant],
      [death],
    );
    return;
  }
  if (draft.turn - dispute.since < DISPUTE_SEASONS) return;
  const won = rngFor(draft, 'npcs', `dispute:${faction.id}`).chance(
    (claimant.ambition + (dispute.rightful ? DISPUTE_HEIR_EDGE : 0)) /
      Math.max(1, claimant.ambition + head.ambition + DISPUTE_HEIR_EDGE),
  );
  if (dispute.rightful) {
    // The heir against their own regent: the right is the claimant's.
    if (won) {
      head.faction = null;
      const ended = end(
        `${claimant.name} took back the head of ${faction.name}, and ${head.name} was driven out.`,
        'reclaimed',
        [claimant.id, head.id],
        [],
      );
      install(draft, faction, claimant, { name: head.name, refs: [head.id] }, [ended], ['of-age']);
    } else {
      claimant.faction = null;
      end(
        `${head.name} kept the head of ${faction.name}, and ${claimant.name}, its heir, was driven out.`,
        'kept',
        [head.id, claimant.id],
        [],
      );
    }
  } else if (won) {
    faction.leader = claimant.id;
    head.faction = null;
    end(
      `${claimant.name} seized the head of ${faction.name}, and ${head.name} was driven out.`,
      'usurped',
      [claimant.id, head.id],
      [],
    );
  } else {
    claimant.faction = null;
    end(
      `${head.name} held the head of ${faction.name}, and ${claimant.name} was driven out.`,
      'held',
      [head.id, claimant.id],
      [],
    );
  }
}

/** Who can hold the seat for a child: the house's most ambitious adult Gold, else a guardian sent by the throne, or by
 * the house on the best terms with it. A sender gives up its most loyal, never a student at the Institute, and keeps at least one heir of its own. */
function regentFor(draft: GameState, faction: Faction): { regent: Npc; sender: Faction | null } | null {
  const own = mostAmbitious(eligible(draft, faction.id));
  if (own) return { regent: own, sender: null };
  const terms = (f: Faction): number => (f.kind === 'throne' ? Infinity : relation(draft.world, f.id, faction.id));
  const senders = livingFactions(draft.world)
    .filter((f) => f.id !== faction.id && f.kind !== 'rebellion')
    .sort((a, b) => (terms(a) === terms(b) ? 0 : terms(b) - terms(a))); // livingFactions sorts by id, for ties
  for (const sender of senders) {
    const heirs = eligible(draft, sender.id);
    if (heirs.length < 2) continue;
    const free = heirs.filter((n) => n.location !== INSTITUTE_LOCATION);
    const regent = free.reduce<Npc | null>((best, n) => (!best || n.loyalty > best.loyalty ? n : best), null);
    if (regent) return { regent, sender };
  }
  return null;
}

/** Seats a regent for `heir`; false if no one can hold the seat. */
function beginRegency(draft: GameState, faction: Faction, heir: Npc, old: Prior, causes: (EventId | null)[]): boolean {
  const found = regentFor(draft, faction);
  if (!found) return false;
  const { regent, sender } = found;
  if (sender) {
    regent.faction = faction.id;
    regent.location = heir.location;
  }
  faction.leader = regent.id;
  const power = faction.power;
  faction.power = Math.max(0, power - REGENCY_POWER_LOSS);
  const event = emit(draft, {
    type: 'regency',
    text: `${without(old)} and ${heir.name} only ${String(heir.age)}, ${
      sender ? `${sender.name} sent ${regent.name} to rule` : `${regent.name} took charge of`
    } ${faction.name} as regent.`,
    refs: [faction.id, ...old.refs, regent.id, heir.id, ...(sender ? [sender.id] : [])],
    causes,
    deltas: [{ entity: faction.id, field: 'power', from: power, to: faction.power }],
    tags: sender ? ['guardian'] : [],
  });
  faction.regency = { heir: heir.id, since: draft.turn, event };
  return true;
}

/** Under a living regent: the heir comes of age and takes the seat, or is refused it; a lost heir is replaced. */
function tendRegency(draft: GameState, faction: Faction, regent: Npc): void {
  const regency = faction.regency;
  if (!regency) return;
  const heir = draft.npcs[regency.heir];
  if (!heir?.alive || heir.faction !== faction.id) {
    const next = childHeir(draft, faction, heir && familyName(draft, heir));
    if (next) {
      regency.heir = next.id;
      return;
    }
    delete faction.regency;
    emit(draft, {
      type: 'regency_ended',
      text: `With no child left to hold it for, ${regent.name} kept the head of ${faction.name}.`,
      refs: [faction.id, regent.id, regency.heir],
      causes: [regency.event, heir && !heir.alive ? findCause(draft, heir.id, 'npc_death') : null],
    });
    return;
  }
  if (heir.age < SUCCESSION_MIN_AGE) return;
  delete faction.regency;
  if (rngFor(draft, 'npcs', `regent:${faction.id}`).chance(regentRefuseChance(regent))) {
    openDispute(draft, faction, regent, heir, regency.event, true);
    return;
  }
  install(
    draft,
    faction,
    heir,
    { name: regent.name, refs: [regent.id] },
    [regency.event],
    ['of-age'],
    `${heir.name} came of age, and ${regent.name} gave up the head of ${faction.name} to its heir`,
  );
}

function succeed(draft: GameState, faction: Faction): void {
  const oldId = faction.leader;
  const old = draft.npcs[oldId];
  if (old?.alive) {
    tendRegency(draft, faction, old);
    settleDispute(draft, faction);
    return;
  }
  const cause: EventId | null = old ? findCause(draft, oldId, 'npc_death') : null;
  passOn(draft, faction, old, { name: old?.name ?? 'its lord', refs: old ? [oldId] : [] }, cause);
}

/** Finds the empty seat its next holder: a claimant, the heir, a regent for a child, or nobody, and the house falls. */
function passOn(draft: GameState, faction: Faction, old: Npc | undefined, prior: Prior, cause: EventId | null): void {
  // A head who dies mid-dispute leaves the seat to the claimant.
  const dispute = faction.dispute;
  delete faction.dispute;
  const claimant = dispute ? draft.npcs[dispute.claimant] : undefined;
  if (dispute && claimant?.alive && claimant.faction === faction.id) {
    install(draft, faction, claimant, prior, [cause, dispute.event], ['claimant']);
    return;
  }

  // A regent who dies leaves the seat to the heir if they are of age, else to another regent.
  const regency = faction.regency;
  delete faction.regency;
  const ward = regency ? draft.npcs[regency.heir] : undefined;
  const heirless = !ward?.alive || ward.faction !== faction.id;
  if (regency && !heirless && ward.age >= SUCCESSION_MIN_AGE) {
    install(draft, faction, ward, prior, [cause, regency.event], ['of-age']);
    return;
  }

  const next = successorOf(draft, faction.id);
  // Children wait for adults of the blood, but not for outsiders; with no Gold of age, any Gold child will do.
  const line = old ? familyName(draft, old) : undefined;
  const child =
    regency && !heirless
      ? ward
      : next?.kin
        ? null
        : ((line === undefined ? null : childHeir(draft, faction, line)) ?? (next ? null : childHeir(draft, faction)));
  if (child && beginRegency(draft, faction, child, prior, [cause, regency?.event ?? null])) return;
  if (!next) {
    if (!canFall(faction)) return; // the throne and the Sons hold on leaderless; a later ticket can raise a new leader
    fallHouse(draft, faction.id, {
      text: `${without(prior)} and no heir of age, ${faction.name} fell.`,
      causes: [cause],
      refs: prior.refs,
      tags: ['no-heir'],
    });
    return;
  }
  const outsider =
    !next.kin && faction.kind !== 'rebellion' && old !== undefined && familyName(draft, old) !== undefined;
  const succession = install(draft, faction, next.heir, prior, [cause], outsider ? ['outsider'] : []);
  maybeDispute(draft, faction, next.heir, succession);
}

/**
 * Puts somebody at the head of a faction outside the order of succession (canon mode). A regency or a dispute there
 * ends with it, and a seat they held elsewhere passes on as if they had died. Null if they can't take it.
 */
export function seat(
  draft: GameState,
  fac: FacId,
  id: NpcId,
  causes: readonly EventId[],
  tags: string[],
  how: string,
): EventId | null {
  const faction = draft.world.factions[fac];
  const npc = draft.npcs[id];
  if (!faction?.alive || !npc?.alive || faction.leader === id) return null;
  const left = livingFactions(draft.world).find((f) => f.id !== fac && f.leader === id);
  const old = draft.npcs[faction.leader];
  const open = [faction.dispute?.event ?? null, faction.regency?.event ?? null];
  delete faction.dispute;
  delete faction.regency;
  npc.faction = fac;
  const prior = { name: old?.name ?? 'its lord', refs: old ? [old.id] : [] };
  const event = install(draft, faction, npc, prior, [...causes, ...open], tags, how);
  if (left) passOn(draft, left, npc, { name: npc.name, refs: [id], gone: true }, event);
  return event;
}

export function npcsTick(draft: GameState): void {
  ageAndDie(draft);
  births(draft);
  for (const faction of livingFactions(draft.world)) succeed(draft, faction);
}
