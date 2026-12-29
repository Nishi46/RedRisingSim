// The Institute cohort (ticket 5.2, docs/ACT2_STORY.md): the effects 'enrol' (the 542nd class gathers on Olympus) and
// 'sort' (the first trial places the class in houses). Everything the seed decides here comes from the 'institute'
// stream at turn 0, so a seed sorts its class the same way whatever season the player arrives in.

import { emit } from '../chronicle';
import {
  ARES_HOUSE,
  ARES_STARTING_OPINION,
  ARES_TAG,
  CANON_INSTITUTE_HOUSE,
  CARVED_TAG,
  COHORT_TAG,
  DARROW_CLASS_FLAG,
  DARROW_GOLD_NAME,
  DARROW_HIDDEN_TAGS,
  DARROW_NPC,
  HEIR_NPC,
  HOUSE_FLAG,
  HOUSE_LEADER_TAG,
  HOUSE_PROCTOR_TAG,
  HOUSEMATE_TAG,
  INSTITUTE_HOUSES,
  INSTITUTE_LOCATION,
  INSTITUTE_TAG_PREFIX,
  MIN_HOUSEMATES,
  PROCTOR_AGE,
  PROCTOR_AMBITION,
  PROCTOR_LOYALTY,
  PROCTOR_TAG,
  SORT_FIXED_HOUSES,
  type InstituteHouse,
} from '../constants';
import { drawNewName } from '../names';
import { rngFor, type Rng } from '../rng';
import { TRAITS, type EntityId, type GameState, type Npc, type NpcId, type Player } from '../types';
import { getNpc, sortedIds } from '../world/helpers';
import { requirePlayer } from './conditions';
import type { EventContext } from './dsl';
import { hasSecret } from './exposure';
import { travel } from './travel';

/** The seed's own draws for the Institute, independent of the season they happen in. */
const instituteRng = (state: Pick<GameState, 'seed'>, subkey: string): Rng =>
  rngFor({ seed: state.seed, turn: 0 }, 'institute', subkey);

/** The house an NPC was sorted into ('inst-<house>' tag), or null. */
export function houseOf(npc: Pick<Npc, 'tags'>): InstituteHouse | null {
  for (const tag of npc.tags) {
    if (!tag.startsWith(INSTITUTE_TAG_PREFIX)) continue;
    const house = tag.slice(INSTITUTE_TAG_PREFIX.length);
    if ((INSTITUTE_HOUSES as readonly string[]).includes(house)) return house as InstituteHouse;
  }
  return null;
}

/** The third house the first trial can sort the player into: one other than Mars and Minerva, fixed per seed. */
export function drawnInstituteHouse(state: Pick<GameState, 'seed'>): InstituteHouse {
  const others = INSTITUTE_HOUSES.filter((h) => !SORT_FIXED_HOUSES.includes(h));
  return instituteRng(state, 'drawn-house').pick(others);
}

const houseName = (house: InstituteHouse): string => `House ${house.charAt(0).toUpperCase()}${house.slice(1)}`;

const addTag = (npc: Npc, tag: string): void => {
  if (!npc.tags.includes(tag)) npc.tags.push(tag);
};

const livingCohort = (draft: GameState): Npc[] =>
  sortedIds(draft.npcs)
    .map((id) => getNpc(draft, id))
    .filter((n) => n.alive && n.tags.includes(COHORT_TAG));

const ares = (draft: GameState): Npc | undefined =>
  sortedIds(draft.npcs)
    .map((id) => getNpc(draft, id))
    .find((n) => n.alive && n.tags.includes(ARES_TAG));

/**
 * The player and every living class member go to the Institute; Ares learns the player's secret, if they have one (a
 * loyal Gold has none). Idempotent: Ares's
 * opinion is set only when he first learns it, and nothing is written when nothing moved.
 */
export function enrol(draft: GameState, ctx: EventContext): void {
  const player = requirePlayer(draft, "effect 'enrol'");
  let changed = false;
  if (player.location !== INSTITUTE_LOCATION) {
    travel(draft, player, INSTITUTE_LOCATION);
    changed = true;
  }
  joinClass(draft, player);
  const cohort = livingCohort(draft);
  for (const npc of cohort) {
    if (npc.location === INSTITUTE_LOCATION) continue;
    npc.location = INSTITUTE_LOCATION;
    changed = true;
  }
  const fitchner = ares(draft);
  if (fitchner && !fitchner.knowsSecret && hasSecret(draft)) {
    fitchner.knowsSecret = true;
    fitchner.opinionOfPlayer = ARES_STARTING_OPINION;
    changed = true;
  }
  if (!changed) return;
  const refs: EntityId[] = [INSTITUTE_LOCATION, ...cohort.map((n) => n.id)];
  if (fitchner) refs.push(fitchner.id);
  emit(draft, {
    type: 'story',
    scope: 'world',
    text: `The 542nd class gathers on Olympus, ${String(cohort.length)} heirs of the Gold houses and ${player.name} among them.`,
    refs,
    causes: [...(ctx.causes ?? [])],
    tags: [`event:${ctx.event}`],
  });
}

/**
 * Darrow, if the books have had him Carved by now, is one of the heir's class under his Gold face and name
 * (docs/GOLD_STORY.md, "Darrow in your class"). Nobody is told, the player included: see mask.ts.
 */
function joinClass(draft: GameState, player: Player): void {
  const darrow = draft.npcs[DARROW_NPC];
  if (!draft.canon || player.npc !== HEIR_NPC || !darrow?.alive || !darrow.tags.includes(CARVED_TAG)) return;
  if (draft.flags[DARROW_CLASS_FLAG] !== undefined) return;
  darrow.name = DARROW_GOLD_NAME;
  darrow.mask = { color: 'gold', hiddenTags: [...DARROW_HIDDEN_TAGS], hiddenFaction: 'fac_sons' };
  addTag(darrow, COHORT_TAG);
  draft.flags[DARROW_CLASS_FLAG] = true;
}

/**
 * Sorts the living class into houses: canon students to their canon houses, the generated ones by the seed, the
 * player's house filled first to MIN_HOUSEMATES. Tags houses, housemates, each house's leader and the player's house
 * Proctor (Ares in Mars, else a new Gold). Happens once: a second sort does nothing.
 */
export function sortClass(draft: GameState, choice: 'mars' | 'minerva' | 'drawn', ctx: EventContext): void {
  const player = requirePlayer(draft, "effect 'sort'");
  if (draft.flags[HOUSE_FLAG] !== undefined) return;
  const own: InstituteHouse = choice === 'drawn' ? drawnInstituteHouse(draft) : choice;

  const cohort = livingCohort(draft);
  const houses = new Map<NpcId, InstituteHouse>();
  const free: Npc[] = [];
  for (const npc of cohort) {
    const canon = CANON_INSTITUTE_HOUSE[npc.id];
    if (canon) houses.set(npc.id, canon);
    else free.push(npc);
  }
  // Shuffle the generated students by the seed, fill the player's house, and spread the rest.
  const rng = instituteRng(draft, 'sort');
  for (let i = free.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [free[i], free[j]] = [free[j] as Npc, free[i] as Npc];
  }
  let mates = [...houses.values()].filter((h) => h === own).length;
  for (const npc of free) {
    if (mates < MIN_HOUSEMATES) {
      houses.set(npc.id, own);
      mates += 1;
    } else {
      houses.set(npc.id, rng.pick(INSTITUTE_HOUSES));
    }
  }

  const leaders = new Map<InstituteHouse, Npc>();
  for (const npc of cohort) {
    const house = houses.get(npc.id);
    if (!house) continue;
    addTag(npc, `${INSTITUTE_TAG_PREFIX}${house}`);
    if (house === own) addTag(npc, HOUSEMATE_TAG);
    const best = leaders.get(house);
    if (!best || leadsOver(npc, best)) leaders.set(house, npc);
  }
  for (const npc of leaders.values()) addTag(npc, HOUSE_LEADER_TAG);

  const fitchner = ares(draft);
  if (fitchner) addTag(fitchner, `${INSTITUTE_TAG_PREFIX}${ARES_HOUSE}`);
  const proctor = own === ARES_HOUSE && fitchner ? fitchner : newProctor(draft, own);
  addTag(proctor, HOUSE_PROCTOR_TAG);

  draft.flags[HOUSE_FLAG] = own;
  emit(draft, {
    type: 'story',
    scope: 'player',
    text: `${player.name} was sorted into ${houseName(own)}.`,
    refs: [INSTITUTE_LOCATION, proctor.id, ...cohort.filter((n) => houses.get(n.id) === own).map((n) => n.id)],
    causes: [...(ctx.causes ?? [])],
    tags: [`event:${ctx.event}`, `house:${own}`],
  });
}

/** Canon heirs lead their houses before generated students; then the most ambitious; ties to the lower id. */
function leadsOver(a: Npc, b: Npc): boolean {
  const canonA = a.id in CANON_INSTITUTE_HOUSE;
  const canonB = b.id in CANON_INSTITUTE_HOUSE;
  if (canonA !== canonB) return canonA;
  if (a.ambition !== b.ambition) return a.ambition > b.ambition;
  return a.id < b.id;
}

/** A new Gold Proctor for the house, drawn from the gold names like a birth, fixed per seed and house. */
function newProctor(draft: GameState, house: InstituteHouse): Npc {
  const rng = instituteRng(draft, `proctor:${house}`);
  const table = draft.names.gold;
  if (!table) throw new Error(`effect 'sort': no gold names to make the Proctor of ${houseName(house)} from`);
  const id: NpcId = `npc_proctor_${house}`;
  const name = drawNewName(table, rng, new Set(Object.values(draft.npcs).map((n) => n.name)));
  const npc: Npc = {
    id,
    name,
    color: 'gold',
    age: rng.int(...PROCTOR_AGE),
    alive: true,
    faction: null,
    location: INSTITUTE_LOCATION,
    traits: [rng.pick(TRAITS)],
    loyalty: rng.int(...PROCTOR_LOYALTY),
    ambition: rng.int(...PROCTOR_AMBITION),
    opinionOfPlayer: 0,
    knowsSecret: false,
    tags: [PROCTOR_TAG, `${INSTITUTE_TAG_PREFIX}${house}`],
  };
  draft.npcs[id] = npc;
  return getNpc(draft, id);
}
