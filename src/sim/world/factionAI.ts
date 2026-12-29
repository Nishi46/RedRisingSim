// Faction AI (ARCHITECTURE.md §7.3, reasoning per §7.6). Each season relations drift toward 0, then every living
// faction with a living leader scores its options and takes the best one:
//   score = utility × TEMPERAMENT_WEIGHTS[temperament][action] × noise[NOISE_MIN, NOISE_MAX)
// Utilities are roughly 0..1 and built from a few named inputs, which are recorded on world.decisions so the viewer
// can say *why* ("Bellona chose attack (0.57) because relation with Augustus is −80 and military ratio is 1.36").

import { emit, findCause, findCauses } from '../chronicle';
import {
  CLAIM_MILITARY_RATIO,
  CLAIM_RELATION_MAX,
  GARRISON_FLOOR,
  GRANT_RELATION_GAIN,
  GRANT_RELATION_MIN,
  ALLY_RELATION_GAIN,
  ALLY_RELATION_MIN,
  ARBITRATE_RELATION_BELOW,
  ARBITRATE_RELATION_GAIN,
  ATTACK_MILITARY_RATIO,
  ATTACK_RELATION_MAX,
  BLOCKADE_RELATION_COST,
  BLOCKADE_RELATION_MAX,
  BLOCKADE_SEASONS,
  BLOCKADE_SOVEREIGN_COST,
  CRACKDOWN_OPPRESSION,
  CRACKDOWN_UNREST,
  CRACKDOWN_UNREST_MIN,
  INVEST_SPEND,
  KNIGHTS_CELL_DAMAGE,
  LIE_RESENTMENT,
  LIE_SONS_POWER,
  MARCH_RESERVE_MIN,
  MILITARY_PER_WEALTH,
  NOISE_MAX,
  NOISE_MIN,
  REPEAT_PENALTY,
  PETITION_POWER_GAIN,
  PETITION_RELATION_GAIN,
  PUNISH_POWER_ABOVE,
  PUNISH_POWER_LOSS,
  PUNISH_RELATION,
  PUNISH_WEALTH_LOSS,
  RAISE_QUOTA_FACTOR,
  RECRUIT_DIVISOR,
  RELATION_DRIFT,
  REVEAL_POWER_MIN,
  RISING_MARCH_ADVANTAGE,
  RISING_MARCH_BASE,
  RISING_MARCH_ODDS,
  SABOTAGE_DISRUPTION,
  SCHEME_BASE_SUCCESS,
  SCHEME_FAIL_RELATION,
  SCHEME_POWER_DAMAGE,
  SHIPPING_HUB,
  SONS_NETWORK_PULL,
  SONS_RIOT_UNREST,
  TEMPERAMENT_WEIGHTS,
  UPKEEP_PER_MILITARY,
  UTILITY,
} from '../constants';
import { rngFor } from '../rng';
import type {
  Delta,
  EntityId,
  EventId,
  FacId,
  Faction,
  FactionAction,
  GameState,
  LocId,
  Location,
  ScoredOption,
  World,
  WorldEventType,
} from '../types';
import { canonSteer } from './canon';
import { openWar } from './declare';
import {
  clamp,
  clampMeter,
  controlledLocations,
  getFaction,
  getLocation,
  isAtWar,
  livingFactions,
  militaryOf,
  relation,
  setRelation,
  sortedIds,
} from './helpers';
import { blockadesOf, cutRoute, passThrough, planRoute } from './routes';
import { isMarchingOn, marchChoice, openMarch } from './rising';
import { supplyLanes } from './supply';

/** One scored option, with everything needed to explain and execute it. */
export interface FactionOption extends ScoredOption {
  /** Utility before temperament and noise. */
  base: number;
  weight: number;
  noise: number;
  /** The numbers behind `base`, recorded as the decision's inputs. */
  inputs: Record<string, number>;
  /** The location the action works on (attack, crackdown, knights, recruit, riot, sabotage). */
  location?: LocId;
  /** A second faction: the other house for arbitrate, the shared enemy for ally, the ally at war for attack. */
  other?: FacId;
}

type Candidate = Omit<FactionOption, 'utility' | 'weight' | 'noise'>;

const r2 = (v: number): number => Math.round(v * 100) / 100;

const leaderAlive = (state: Pick<GameState, 'npcs'>, f: Faction): boolean => state.npcs[f.leader]?.alive === true;

/** Other living factions that play at court (the Sons are never an ally, scheme or war target here). */
const peers = (world: World, f: Faction): Faction[] =>
  livingFactions(world).filter((o) => o.id !== f.id && o.kind !== 'rebellion');

const sovereignOf = (world: World): Faction | undefined => livingFactions(world).find((f) => f.kind === 'throne');

/** The first location with the strictly greatest key (input is sorted, so ties go to the lowest id). */
function maxBy(locs: Location[], key: (l: Location) => number): Location | undefined {
  let best: Location | undefined;
  for (const l of locs) if (!best || key(l) > key(best)) best = l;
  return best;
}

const allLocations = (world: World): Location[] => sortedIds(world.locations).map((id) => getLocation(world, id));

/** Relations drift RELATION_DRIFT toward 0 each season: old grudges and friendships fade unless fed. */
export function driftRelations(world: World): void {
  for (const a of sortedIds(world.relations)) {
    for (const b of sortedIds(world.relations[a] ?? {})) {
      if (b <= a) continue;
      const v = relation(world, a, b);
      setRelation(world, a, b, v > 0 ? Math.max(0, v - RELATION_DRIFT) : Math.min(0, v + RELATION_DRIFT));
    }
  }
}

// ---- Candidates ----

/**
 * Where an attack marches (Phase 6): the place with the fewest lanes of supply line beyond the first (unreachable
 * last), then the weakest garrison, then the lowest id. Within one lane, or with no lanes at all, that is simply the
 * weakest garrison, as before lanes existed.
 */
export function nearestWeakest(world: World, f: FacId, locs: Location[]): Location | undefined {
  let best: Location | undefined;
  let bestExtra = Infinity;
  for (const l of locs) {
    const extra = Math.max(0, supplyLanes(world, f, l.id) - 1);
    if (!best || extra < bestExtra || (extra === bestExtra && l.garrison < best.garrison)) {
      best = l;
      bestExtra = extra;
    }
  }
  return best;
}

/**
 * attack: hostile enough, strong enough, not already at war (both bars are lower for a house's own lost land); pulled in by a strong ally at war with them. The target
 * may be a peer or the Sons of Ares, whose seized land a house or the throne will march to retake: a grudge at court
 * fades, but nobody forgives a rising. While Act 4's rising is on, being marched on by the Sons doesn't stop a house
 * from marching on them. Once the war for Mars is settled the borders stand, and nobody marches on the Sons again.
 */
function attackCandidate(world: World, f: Faction, t: Faction, military: number): Candidate | null {
  if (world.peace && t.kind === 'rebellion') return null;
  const rel = relation(world, f.id, t.id);
  const targetLocs = controlledLocations(world, t.id);
  const ratio = military / Math.max(1, militaryOf(world, t.id));
  const lost = targetLocs.filter((l) => l.homeOf === f.id);
  const claim = lost.length > 0;
  if (
    targetLocs.length === 0 ||
    f.reserve < MARCH_RESERVE_MIN ||
    (t.kind !== 'rebellion' && rel > (claim ? CLAIM_RELATION_MAX : ATTACK_RELATION_MAX)) ||
    ratio < (claim ? CLAIM_MILITARY_RATIO : ATTACK_MILITARY_RATIO) ||
    (world.rising && t.kind === 'rebellion' ? isMarchingOn(world, f.id, t.id) : isAtWar(world, f.id, t.id))
  ) {
    return null;
  }
  const ally = peers(world, f).find(
    (c) => c.id !== t.id && relation(world, f.id, c.id) >= UTILITY.strongAllyRelation && isAtWar(world, c.id, t.id),
  );
  const hostility = clamp((ATTACK_RELATION_MAX - rel) / (100 + ATTACK_RELATION_MAX), 0, 1);
  const advantage = clamp((ratio - ATTACK_MILITARY_RATIO) / ATTACK_MILITARY_RATIO, 0, 1);
  const weakest = nearestWeakest(world, f.id, claim ? lost : targetLocs);
  return {
    action: 'attack',
    target: t.id,
    base:
      UTILITY.attackBase +
      UTILITY.attackHostility * hostility +
      UTILITY.attackAdvantage * advantage +
      (ally ? UTILITY.attackAllyAtWar : 0) +
      (claim && t.kind !== 'rebellion' ? UTILITY.attackClaim : 0),
    inputs: {
      relation: r2(rel),
      militaryRatio: r2(ratio),
      allyAtWar: ally ? 1 : 0,
      ...(claim ? { birthright: 1 } : {}),
    },
    ...(weakest ? { location: weakest.id } : {}),
    ...(ally ? { other: ally.id } : {}),
  };
}

/**
 * blockade (houses only): a place this house holds on a rival house's He-3 route, where closing it would cut the route
 * outright (no way round), against a rival it hates enough. The first such place on the first such mine, by id.
 */
function blockadeCandidate(world: World, f: Faction, t: Faction): Candidate | null {
  const rel = relation(world, f.id, t.id);
  if (f.kind !== 'house' || t.kind !== 'house' || rel > BLOCKADE_RELATION_MAX) return null;
  for (const mine of controlledLocations(world, t.id).filter((l) => l.he3Output > 0)) {
    const plan = planRoute(world, mine.id);
    if (!plan || plan.status === 'cut') continue;
    const choke = passThrough(plan.path).find(
      (p) =>
        getLocation(world, p).controller === f.id &&
        !blockadesOf(world).some((b) => b.by === f.id && b.against === t.id && b.at === p) &&
        planRoute(world, mine.id, p)?.status === 'cut',
    );
    if (!choke) continue;
    const hostility = clamp((BLOCKADE_RELATION_MAX - rel) / (100 + BLOCKADE_RELATION_MAX), 0, 1);
    return {
      action: 'blockade',
      target: t.id,
      location: choke,
      base: UTILITY.blockadeBase + UTILITY.blockadeHostility * hostility,
      inputs: { relation: r2(rel), he3Output: r2(mine.he3Output) },
    };
  }
  return null;
}

function houseCandidates(world: World, f: Faction): Candidate[] {
  const out: Candidate[] = [];
  const military = militaryOf(world, f.id);

  // invest: wealth high relative to military.
  if (f.wealth > 0) {
    const ratio = f.wealth / Math.max(1, military);
    out.push({
      action: 'invest',
      target: null,
      base: ratio / (ratio + UTILITY.investHalfRatio),
      inputs: { wealth: r2(f.wealth), military: r2(military), wealthPerMilitary: r2(ratio) },
    });
  }

  for (const t of peers(world, f)) {
    const rel = relation(world, f.id, t.id);

    // ally: already friendly, more so when both are hostile to the same third faction.
    if (rel > ALLY_RELATION_MIN && rel < 100) {
      const enemy = peers(world, f).find(
        (c) =>
          c.id !== t.id &&
          relation(world, f.id, c.id) <= ATTACK_RELATION_MAX &&
          relation(world, t.id, c.id) <= ATTACK_RELATION_MAX,
      );
      out.push({
        action: 'ally',
        target: t.id,
        base: (UTILITY.allyBase + (enemy ? UTILITY.allySharedEnemy : 0)) * (1 - rel / 100),
        inputs: { relation: r2(rel), sharedEnemy: enemy ? 1 : 0 },
        ...(enemy ? { other: enemy.id } : {}),
      });
    }

    // scheme: a rival with more power, worse when we already dislike them.
    if (t.power > f.power) {
      const gap = t.power - f.power;
      out.push({
        action: 'scheme',
        target: t.id,
        base:
          UTILITY.schemeGap * Math.min(1, gap / UTILITY.schemeGapScale) +
          UTILITY.schemeHostility * Math.max(0, -rel / 100),
        inputs: { powerGap: r2(gap), relation: r2(rel) },
      });
    }

    const attack = attackCandidate(world, f, t, military);
    if (attack) out.push(attack);

    const blockade = blockadeCandidate(world, f, t);
    if (blockade) out.push(blockade);
  }

  // retake: land the Sons of Ares have seized is a target like any rival's.
  for (const rebels of livingFactions(world).filter((o) => o.kind === 'rebellion')) {
    const attack = attackCandidate(world, f, rebels, military);
    if (attack) out.push(attack);
  }

  // petition: weak, and in the Sovereign's favour.
  const sov = sovereignOf(world);
  if (f.kind === 'house' && sov) {
    const rel = relation(world, f.id, sov.id);
    if (rel > UTILITY.petitionRelationMin) {
      out.push({
        action: 'petition',
        target: sov.id,
        base: UTILITY.petitionWeakness * (1 - f.power / 100) + UTILITY.petitionFavour * (rel / 100),
        inputs: { power: r2(f.power), sovereignRelation: r2(rel) },
      });
    }
  }

  // crackdown: the most restless location we hold, once unrest reaches CRACKDOWN_UNREST_MIN.
  const restless = maxBy(
    controlledLocations(world, f.id).filter((l) => l.unrest >= CRACKDOWN_UNREST_MIN),
    (l) => l.unrest,
  );
  if (restless) {
    out.push({
      action: 'crackdown',
      target: restless.id,
      location: restless.id,
      base:
        UTILITY.crackdownBase +
        (UTILITY.crackdownUnrest * (restless.unrest - CRACKDOWN_UNREST_MIN)) / (100 - CRACKDOWN_UNREST_MIN),
      inputs: { unrest: r2(restless.unrest), oppression: r2(restless.oppression) },
    });
  }
  return out;
}

function throneCandidates(world: World, f: Faction): Candidate[] {
  const out: Candidate[] = [];

  // raiseQuota: no shortfall to blame, and the treasury is thin.
  if (world.ledger.shortfall === 0) {
    const banked = militaryOf(world, f.id) * UPKEEP_PER_MILITARY * UTILITY.raiseQuotaSeasons;
    const scarcity = 1 - f.wealth / Math.max(1, banked);
    if (scarcity > 0) {
      out.push({
        action: 'raiseQuota',
        target: null,
        base: UTILITY.raiseQuota * scarcity,
        inputs: { wealth: r2(f.wealth), wealthWanted: r2(banked), shortfall: 0 },
      });
    }
  }

  const houses = livingFactions(world).filter((h) => h.kind === 'house');

  // arbitrate: the worst feud between two houses.
  let feud: { a: Faction; b: Faction; rel: number } | undefined;
  for (const [i, a] of houses.entries()) {
    for (const b of houses.slice(i + 1)) {
      const rel = relation(world, a.id, b.id);
      if (rel < ARBITRATE_RELATION_BELOW && (!feud || rel < feud.rel)) feud = { a, b, rel };
    }
  }
  if (feud) {
    out.push({
      action: 'arbitrate',
      target: feud.a.id,
      other: feud.b.id,
      base:
        UTILITY.arbitrateBase +
        (UTILITY.arbitrateFeud * (ARBITRATE_RELATION_BELOW - feud.rel)) / (100 + ARBITRATE_RELATION_BELOW),
      inputs: { relation: r2(feud.rel) },
    });
  }

  // punishHouse: the mightiest house above PUNISH_POWER_ABOVE.
  let mighty: Faction | undefined;
  for (const h of houses) if (h.power > PUNISH_POWER_ABOVE && (!mighty || h.power > mighty.power)) mighty = h;
  if (mighty) {
    out.push({
      action: 'punishHouse',
      target: mighty.id,
      base:
        UTILITY.punishBase + (UTILITY.punishPower * (mighty.power - PUNISH_POWER_ABOVE)) / (100 - PUNISH_POWER_ABOVE),
      inputs: { power: r2(mighty.power), relation: r2(relation(world, f.id, mighty.id)) },
    });
  }

  // grantLand: to the landless house most in favour, its own birthright if she holds it, never the throne's.
  const spare = controlledLocations(world, f.id).filter(
    (l) => l.homeOf !== f.id && !world.conflicts.some((c) => c.target === l.id),
  );
  let client: Faction | undefined;
  for (const h of houses) {
    const rel = relation(world, f.id, h.id);
    if (rel < GRANT_RELATION_MIN || controlledLocations(world, h.id).length > 0) continue;
    if (!client || rel > relation(world, f.id, client.id)) client = h;
  }
  if (client) {
    const { id } = client;
    const gift = spare.find((l) => l.homeOf === id) ?? spare[0];
    if (gift) {
      const rel = relation(world, f.id, id);
      const birthright = gift.homeOf === id;
      out.push({
        action: 'grantLand',
        target: id,
        location: gift.id,
        base: UTILITY.grantBase + (UTILITY.grantFavour * rel) / 100 + (birthright ? UTILITY.grantBirthright : 0),
        inputs: { relation: r2(rel), ...(birthright ? { birthright: 1 } : {}) },
      });
    }
  }

  // sendKnights: wherever the Sons are strongest.
  const nest = maxBy(
    allLocations(world).filter((l) => (world.sonsCells[l.id] ?? 0) > 0),
    (l) => world.sonsCells[l.id] ?? 0,
  );
  if (nest) {
    const cells = world.sonsCells[nest.id] ?? 0;
    out.push({
      action: 'sendKnights',
      target: nest.id,
      location: nest.id,
      base: UTILITY.knights * Math.min(1, cells / UTILITY.knightsCellScale),
      inputs: { sonsCells: r2(cells) },
    });
  }
  return out;
}

function rebellionCandidates(world: World, f: Faction): Candidate[] {
  const out: Candidate[] = [];
  // While Act 4's rising is on the Sons have an army, and don't stir up the places they hold themselves.
  const locs = allLocations(world).filter((l) => !world.rising || l.controller !== f.id);

  const march = marchChoice(world);
  if (march) {
    const advantage = clamp((march.odds - RISING_MARCH_ODDS) / RISING_MARCH_ODDS, 0, 1);
    out.push({
      action: 'attack',
      target: getLocation(world, march.target).controller,
      location: march.target,
      base: RISING_MARCH_BASE + RISING_MARCH_ADVANTAGE * advantage,
      inputs: {
        odds: r2(march.odds),
        reserve: r2(f.reserve),
        targetGarrison: r2(getLocation(world, march.target).garrison),
      },
    });
  }

  // The Sons build on their network: each cell already in a place counts as SONS_NETWORK_PULL more resentment (or
  // unrest), so a second mine as bitter as Lykos doesn't draw them away from where they are.
  const cells = (l: Location): number => world.sonsCells[l.id] ?? 0;
  const resentful = maxBy(
    locs.filter((l) => l.resentment > 0),
    (l) => l.resentment + SONS_NETWORK_PULL * cells(l),
  );
  if (resentful) {
    out.push({
      action: 'recruit',
      target: resentful.id,
      location: resentful.id,
      base: (UTILITY.recruit * resentful.resentment) / 100,
      inputs: { resentment: r2(resentful.resentment), sonsCells: r2(world.sonsCells[resentful.id] ?? 0) },
    });
  }

  const hubDisruption = world.disruption[SHIPPING_HUB] ?? 0;
  if (world.locations[SHIPPING_HUB] && hubDisruption < 1) {
    out.push({
      action: 'sabotage',
      target: SHIPPING_HUB,
      location: SHIPPING_HUB,
      base: UTILITY.sabotage * (1 - hubDisruption),
      inputs: { disruption: r2(hubDisruption) },
    });
  }

  const angry = maxBy(
    locs.filter((l) => l.unrest > 0),
    (l) => l.unrest + SONS_NETWORK_PULL * cells(l),
  );
  if (angry) {
    out.push({
      action: 'riot',
      target: angry.id,
      location: angry.id,
      base: (UTILITY.riot * angry.unrest) / 100,
      inputs: { unrest: r2(angry.unrest) },
    });
  }

  if (f.power >= REVEAL_POWER_MIN && !world.lieRevealed) {
    out.push({ action: 'reveal', target: null, base: UTILITY.reveal, inputs: { power: r2(f.power) } });
  }
  return out;
}

/**
 * Every option the faction has this season, scored and sorted highest first (stable, so ties keep candidate order).
 * Empty if the faction is dead, its leader is, or a disputed succession holds it. Pure: noise comes from the 'factionAI' stream keyed by faction id.
 */
export function scoreOptions(state: GameState, factionId: FacId): FactionOption[] {
  const world = state.world;
  const f = getFaction(world, factionId);
  if (!f.alive || !leaderAlive(state, f) || f.dispute) return [];
  const candidates: Candidate[] = [
    { action: 'idle', target: null, base: UTILITY.idle, inputs: {} },
    ...(f.kind === 'rebellion' ? rebellionCandidates(world, f) : houseCandidates(world, f)),
    ...(f.kind === 'throne' ? throneCandidates(world, f) : []),
  ];
  const rng = rngFor(state, 'factionAI', factionId);
  const last = world.decisions[factionId];
  const lastAction = last && last.turn === state.turn - 1 ? last.chosen.action : null;
  return candidates
    .map((c): FactionOption => {
      const weight =
        (TEMPERAMENT_WEIGHTS[f.temperament][c.action] ?? 1) * canonSteer(state, factionId, c.action, c.target);
      const noise = rng.range(NOISE_MIN, NOISE_MAX);
      // Fatigue: last season's move loses its shine, so habits break and second choices get their turn.
      if (c.action !== 'idle' && c.action === lastAction) {
        return {
          ...c,
          inputs: { ...c.inputs, repeated: 1 },
          weight,
          noise,
          utility: c.base * weight * noise * (1 - REPEAT_PENALTY),
        };
      }
      return { ...c, weight, noise, utility: c.base * weight * noise };
    })
    .sort((a, b) => b.utility - a.utility);
}

// ---- Execution ----

function findEvent(state: GameState, id: EventId) {
  return state.chronicle.findLast((e) => e.id === id);
}

/** The latest events of these types that involve both a and b (via either side's cause index). */
function pairCauses(state: GameState, a: FacId, b: FacId, types: WorldEventType[]): EventId[] {
  const out: EventId[] = [];
  for (const type of types) {
    for (const id of [findCause(state, a, type), findCause(state, b, type)]) {
      if (!id || out.includes(id)) continue;
      const refs = findEvent(state, id)?.refs ?? [];
      if (refs.includes(a) && refs.includes(b)) out.push(id);
    }
  }
  return out;
}

/** The faction's recent succession, if the new leader changed its temperament: the new lord's war is theirs. */
function temperamentShift(state: GameState, factionId: FacId): EventId | null {
  const id = findCause(state, factionId, 'succession');
  if (!id) return null;
  return findEvent(state, id)?.tags.some((t) => t.startsWith('temperament:')) ? id : null;
}

const QUARREL: WorldEventType[] = ['scheme', 'scheme_exposed', 'battle', 'war_declared'];

function relationDelta(world: World, a: FacId, b: FacId, change: number): Delta {
  const from = relation(world, a, b);
  setRelation(world, a, b, from + change);
  return { entity: a, field: `relation:${b}`, from, to: relation(world, a, b) };
}

function meterDelta<T extends { id: EntityId }>(
  obj: T,
  field: keyof T & string,
  to: number,
  set: (v: number) => void,
  from: number,
): Delta {
  set(to);
  return { entity: obj.id, field, from, to };
}

/** Applies an option chosen by `factionId` to the draft and returns the event it produced (null for idle). */
export function executeOption(draft: GameState, factionId: FacId, opt: FactionOption): EventId | null {
  const world = draft.world;
  const f = getFaction(world, factionId);
  const targetFaction = (): Faction => getFaction(world, opt.target as FacId);
  const loc = (): Location => getLocation(world, opt.location ?? (opt.target as LocId));

  switch (opt.action) {
    case 'idle':
      return null;

    case 'invest': {
      const spent = f.wealth * INVEST_SPEND;
      const deltas = [
        meterDelta(f, 'wealth', f.wealth - spent, (v) => (f.wealth = v), f.wealth),
        meterDelta(f, 'reserve', f.reserve + spent * MILITARY_PER_WEALTH, (v) => (f.reserve = v), f.reserve),
      ];
      return emit(draft, {
        type: 'invest',
        text: `${f.name} poured ${String(Math.round(spent))} wealth into new legions.`,
        refs: [f.id],
        causes: findCauses(draft, f.id, ['war_declared', 'battle']),
        deltas,
      });
    }

    case 'ally': {
      const t = targetFaction();
      const delta = relationDelta(world, f.id, t.id, ALLY_RELATION_GAIN);
      const enemy = opt.other;
      return emit(draft, {
        type: 'alliance',
        text: enemy
          ? `${f.name} and ${t.name} sealed a pact against ${getFaction(world, enemy).name}.`
          : `${f.name} and ${t.name} sealed a pact.`,
        refs: [f.id, t.id],
        causes: enemy ? [...pairCauses(draft, f.id, enemy, QUARREL), ...pairCauses(draft, t.id, enemy, QUARREL)] : [],
        deltas: [delta],
      });
    }

    case 'scheme': {
      const t = targetFaction();
      const causes = pairCauses(draft, f.id, t.id, QUARREL);
      if (rngFor(draft, 'factionAI', `${f.id}:scheme`).chance(SCHEME_BASE_SUCCESS)) {
        const delta = meterDelta(t, 'power', clampMeter(t.power - SCHEME_POWER_DAMAGE), (v) => (t.power = v), t.power);
        return emit(draft, {
          type: 'scheme',
          text: `${f.name}'s agents undermined ${t.name}.`,
          refs: [f.id, t.id],
          causes,
          deltas: [delta],
        });
      }
      return emit(draft, {
        type: 'scheme_exposed',
        text: `${f.name}'s plot against ${t.name} was exposed.`,
        refs: [f.id, t.id],
        causes,
        deltas: [relationDelta(world, f.id, t.id, SCHEME_FAIL_RELATION)],
        tags: ['scandal'],
      });
    }

    case 'attack': {
      const t = targetFaction();
      const target = loc();
      if (f.kind === 'rebellion') return openMarch(draft, target.id, []);
      const allyWar = opt.other
        ? world.conflicts.find(
            (c) =>
              c.kind === 'war' &&
              ((c.attacker === opt.other && c.defender === t.id) || (c.attacker === t.id && c.defender === opt.other)),
          )
        : undefined;
      return openWar(draft, {
        id: `cfl_${String(draft.turn)}_${f.id}`,
        attacker: f.id,
        defender: t.id,
        target: target.id,
        text: `${f.name} declared war on ${t.name} and marched on ${target.name}.`,
        others: opt.other ? [opt.other] : [],
        causes: [
          ...pairCauses(draft, f.id, t.id, ['scheme', 'scheme_exposed', 'battle']),
          allyWar?.origin,
          temperamentShift(draft, f.id),
          ...(world.rising && t.kind === 'rebellion'
            ? [findCause(draft, target.id, 'control_change') ?? world.rising.origin]
            : []),
        ],
      });
    }

    case 'blockade': {
      const t = targetFaction();
      const at = loc();
      const sov = sovereignOf(world);
      const deltas = [
        relationDelta(world, f.id, t.id, BLOCKADE_RELATION_COST),
        ...(sov ? [relationDelta(world, f.id, sov.id, BLOCKADE_SOVEREIGN_COST)] : []),
      ];
      const quarrel = pairCauses(draft, f.id, t.id, QUARREL);
      let first: EventId | null = null;
      for (const mine of controlledLocations(world, t.id).filter((l) => l.he3Output > 0)) {
        const now = planRoute(world, mine.id);
        const plan = planRoute(world, mine.id, at.id);
        if (!now || now.status === 'cut' || plan?.status !== 'cut') continue;
        const id = cutRoute(draft, mine.id, plan, {
          text: `${f.name} closed ${at.name} to ${t.name}'s He-3: the road from ${mine.name} is cut.`,
          refs: [f.id, t.id, at.id],
          causes: quarrel,
          tags: ['blockade'],
          ...(first ? {} : { deltas }),
        });
        first ??= id;
      }
      if (!first) return null;
      (world.blockades ??= []).push({
        by: f.id,
        against: t.id,
        at: at.id,
        until: draft.turn + 1 + BLOCKADE_SEASONS,
        event: first,
      });
      return first;
    }

    case 'petition': {
      const sov = targetFaction();
      const deltas = [
        meterDelta(f, 'power', clampMeter(f.power + PETITION_POWER_GAIN), (v) => (f.power = v), f.power),
        relationDelta(world, f.id, sov.id, PETITION_RELATION_GAIN),
      ];
      return emit(draft, {
        type: 'petition',
        text: `${f.name} petitioned ${sov.name} and won favour.`,
        refs: [f.id, sov.id],
        causes: findCauses(draft, f.id, ['house_punished']),
        deltas,
      });
    }

    case 'crackdown': {
      const l = loc();
      const deltas = [
        meterDelta(
          l,
          'oppression',
          clampMeter(l.oppression + CRACKDOWN_OPPRESSION),
          (v) => (l.oppression = v),
          l.oppression,
        ),
        meterDelta(l, 'unrest', clampMeter(l.unrest + CRACKDOWN_UNREST), (v) => (l.unrest = v), l.unrest),
      ];
      // This season's trigger if there is one; otherwise the riot or revolt that kept unrest high.
      const now = findCauses(draft, l.id, ['quota_shortfall', 'riot', 'revolt'], 0);
      return emit(draft, {
        type: 'crackdown',
        text: `${f.name} cracked down on ${l.name}.`,
        refs: [f.id, l.id],
        causes: now.length > 0 ? now : findCauses(draft, l.id, ['riot', 'revolt', 'quota_shortfall']),
        deltas,
      });
    }

    case 'raiseQuota': {
      const from = world.quota;
      world.quota = from * (1 + RAISE_QUOTA_FACTOR);
      return emit(draft, {
        type: 'quota_raised',
        text: `${f.name} raised the He-3 quota to ${String(Math.round(world.quota))}.`,
        refs: [
          f.id,
          ...allLocations(world)
            .filter((l) => l.he3Output > 0)
            .map((l) => l.id),
        ],
        deltas: [{ entity: f.id, field: 'quota', from, to: world.quota }],
      });
    }

    case 'arbitrate': {
      const a = targetFaction();
      const b = getFaction(world, opt.other as FacId);
      return emit(draft, {
        type: 'arbitration',
        text: `${f.name} summoned ${a.name} and ${b.name} to court and forced a truce of words.`,
        refs: [f.id, a.id, b.id],
        causes: pairCauses(draft, a.id, b.id, QUARREL),
        deltas: [relationDelta(world, a.id, b.id, ARBITRATE_RELATION_GAIN)],
      });
    }

    case 'punishHouse': {
      const h = targetFaction();
      const deltas = [
        meterDelta(h, 'power', clampMeter(h.power - PUNISH_POWER_LOSS), (v) => (h.power = v), h.power),
        meterDelta(h, 'wealth', h.wealth * (1 - PUNISH_WEALTH_LOSS), (v) => (h.wealth = v), h.wealth),
        relationDelta(world, f.id, h.id, PUNISH_RELATION),
      ];
      return emit(draft, {
        type: 'house_punished',
        text: `${f.name} humbled ${h.name}, stripping it of lands and coin.`,
        refs: [f.id, h.id],
        causes: findCauses(draft, h.id, ['war_declared', 'scheme']),
        deltas,
      });
    }

    case 'grantLand': {
      const h = targetFaction();
      const l = loc();
      const garrison = Math.min(GARRISON_FLOOR, h.reserve);
      const deltas = [
        meterDelta(f, 'reserve', f.reserve + l.garrison, (v) => (f.reserve = v), f.reserve),
        meterDelta(h, 'reserve', h.reserve - garrison, (v) => (h.reserve = v), h.reserve),
        meterDelta(l, 'garrison', garrison, (v) => (l.garrison = v), l.garrison),
        relationDelta(world, f.id, h.id, GRANT_RELATION_GAIN),
      ];
      l.controller = h.id;
      return emit(draft, {
        type: 'control_change',
        text: `${f.name} ${l.homeOf === h.id ? 'restored' : 'granted'} ${l.name} to ${h.name}.`,
        refs: [h.id, f.id, l.id],
        causes: [findCause(draft, l.id, 'control_change'), findCause(draft, h.id, 'petition')],
        deltas,
        tags: ['grant'],
      });
    }

    case 'sendKnights': {
      const l = loc();
      const from = world.sonsCells[l.id] ?? 0;
      const to = from * (1 - KNIGHTS_CELL_DAMAGE);
      world.sonsCells[l.id] = to;
      const rebels = livingFactions(world)
        .filter((r) => r.kind === 'rebellion')
        .map((r) => r.id);
      return emit(draft, {
        type: 'knights_sent',
        text: `${f.name} sent Olympic Knights into ${l.name}; Sons of Ares cells were broken.`,
        refs: [f.id, l.id, ...rebels],
        causes: findCauses(draft, l.id, ['recruit', 'riot', 'revolt', 'sabotage']),
        deltas: [{ entity: l.id, field: 'sonsCells', from, to }],
      });
    }

    case 'recruit': {
      const l = loc();
      const from = world.sonsCells[l.id] ?? 0;
      const to = from + l.resentment / RECRUIT_DIVISOR;
      world.sonsCells[l.id] = to;
      return emit(draft, {
        type: 'recruit',
        text: `${f.name} recruited among the bitter of ${l.name}.`,
        refs: [f.id, l.id],
        causes: findCauses(draft, l.id, ['crackdown', 'revolt', 'lie_revealed']),
        deltas: [{ entity: l.id, field: 'sonsCells', from, to }],
      });
    }

    case 'sabotage': {
      const l = loc();
      const from = world.disruption[l.id] ?? 0;
      const to = Math.min(1, from + SABOTAGE_DISRUPTION);
      world.disruption[l.id] = to;
      return emit(draft, {
        type: 'sabotage',
        text: `${f.name} sabotaged the docks at ${l.name}.`,
        refs: [f.id, l.id],
        causes: findCauses(draft, f.id, ['knights_sent', 'recruit']),
        deltas: [{ entity: l.id, field: 'disruption', from, to }],
      });
    }

    case 'riot': {
      const l = loc();
      const delta = meterDelta(l, 'unrest', clampMeter(l.unrest + SONS_RIOT_UNREST), (v) => (l.unrest = v), l.unrest);
      return emit(draft, {
        type: 'riot',
        text: `${f.name} stirred a riot in ${l.name}.`,
        refs: [f.id, l.id],
        causes: findCauses(draft, l.id, ['crackdown', 'quota_shortfall', 'recruit']),
        deltas: [delta],
      });
    }

    case 'reveal': {
      world.lieRevealed = true;
      const mines = allLocations(world).filter((l) => l.he3Output > 0);
      const deltas = mines.map((l) =>
        meterDelta(l, 'resentment', clampMeter(l.resentment + LIE_RESENTMENT), (v) => (l.resentment = v), l.resentment),
      );
      deltas.push(meterDelta(f, 'power', clampMeter(f.power + LIE_SONS_POWER), (v) => (f.power = v), f.power));
      return emit(draft, {
        type: 'lie_revealed',
        text: `${f.name} broadcast proof that Mars has long been habitable. The Lie is laid bare.`,
        refs: [f.id, ...livingFactions(world).map((o) => o.id), ...allLocations(world).map((l) => l.id)],
        causes: findCauses(draft, f.id, ['recruit', 'sabotage', 'riot']),
        deltas,
      });
    }
  }
  return null;
}

/** The plain decision record: no execution details in saved state. */
const plain = (o: FactionOption): ScoredOption => ({ action: o.action, target: o.target, utility: o.utility });

/** Faction AI tick: drift relations, then each living faction with a living leader (sorted by id) acts once. */
export function factionAITick(draft: GameState): void {
  const world = draft.world;
  driftRelations(world);
  for (const { id } of livingFactions(world)) {
    const [chosen, ...rest] = scoreOptions(draft, id);
    if (!chosen) continue;
    const event = executeOption(draft, id, chosen);
    world.decisions[id] = {
      turn: draft.turn,
      chosen: plain(chosen),
      alternatives: rest.slice(0, 3).map(plain),
      inputs: { ...chosen.inputs },
      event,
    };
  }
}

export type { FactionAction };
