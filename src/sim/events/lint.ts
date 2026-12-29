// The content linter (ARCHITECTURE.md §8): static checks on every EventDef, run by `npm run lint:content` and by
// tests/content/events.test.ts. Pure: it takes the events and, optionally, the ids and NPC tags of the world they will
// run in, and returns messages that each start with the event id and say where in the event the problem is.
// Errors are content that is broken or can never work; warnings are content that is probably a mistake.

import {
  DARROW_CLASS_FLAG,
  DARROW_TOLD_FLAG,
  EPILOGUE_ACT,
  EVENT_CHOICES_MAX,
  EVENT_CHOICES_MIN,
  EVENT_ID_PATTERN,
  FAMILY_ANSWERED_FLAG,
  FAMILY_SPARED_FLAG,
  FAMILY_PAID_TAG,
  FAMILY_RENOUNCED_TAG,
  HEIR_FOUND_FLAG,
  HOUSE_FLAG,
  HOUSE_LEADER_TAG,
  HOUSE_PROCTOR_TAG,
  HOUSEMATE_TAG,
  INSTITUTE_HOUSES,
  INSTITUTE_TAG_PREFIX,
  LINT_DC_MAX,
  LINT_DC_MIN,
  PATRON_FLAG,
  TREASON_FLAG,
  TREASON_TAG,
  UNMASKED_FLAG,
} from '../constants';
import type { FlagValue, GameState } from '../types';
import { BORN_TAG } from '../world/npcs';
import type { Condition, Effect, EventDef, FacRef, LocRef } from './dsl';
import { NO_PLACE, templateProblems } from './template';

/** What the events will run against. Without `npcTags`, cast tags aren't checked. */
export interface LintWorld {
  locations: readonly string[];
  factions: readonly string[];
  npcTags?: readonly string[];
  /** Without these, a role's `npc` isn't checked. */
  npcs?: readonly string[];
}

export interface LintResult {
  errors: string[];
  warnings: string[];
}

/**
 * The location and faction ids and NPC tags of a world, sorted, for lintEvents. Includes the tag a birth gives. Give it
 * one state per playable character: each marks their own family with tags. In canon mode, also the tags its beats give.
 */
export function lintWorldOf(state: GameState, ...others: GameState[]): Required<LintWorld> {
  const tags = new Set([state, ...others].flatMap((s) => Object.values(s.npcs)).flatMap((n) => n.tags));
  tags.add(BORN_TAG);
  for (const beat of [state, ...others].flatMap((s) => s.canon?.beats ?? []))
    for (const d of [...beat.does, ...(typeof beat.inGame === 'object' ? (beat.inGame.does ?? []) : [])])
      if (d.k === 'npc') d.tags?.forEach((t) => tags.add(t));
  return {
    locations: Object.keys(state.world.locations).sort(),
    factions: Object.keys(state.world.factions).sort(),
    npcTags: [...tags].sort(),
    npcs: Object.keys(state.npcs).sort(),
  };
}

interface At<T> {
  where: string;
  node: T;
  /** A condition that must hold for the event to fire: reached from `conditions` only through `all`. */
  required: boolean;
}

const ACTS: readonly unknown[] = [1, 2, 3, 4, EPILOGUE_ACT, 'any'];

/** Every condition of the event, nested ones included, with where it is. */
function conditionsOf(def: EventDef): At<Condition>[] {
  const out: At<Condition>[] = [];
  const walk = (c: Condition, where: string, required: boolean): void => {
    const at = `${where} (${c.k})`;
    out.push({ where: at, node: c, required });
    if (c.k === 'all' || c.k === 'any') {
      c.of.forEach((sub, i) => {
        walk(sub, `${at} of ${String(i + 1)}`, required && c.k === 'all');
      });
    } else if (c.k === 'not') {
      walk(c.c, `${at} c`, false);
    }
  };
  (def.conditions ?? []).forEach((c, i) => {
    walk(c, `condition ${String(i + 1)}`, true);
  });
  (def.weightMods ?? []).forEach((m, i) => {
    walk(m.when, `weightMod ${String(i + 1)} when`, false);
  });
  (def.variants ?? []).forEach((v, i) => {
    (v.when ?? []).forEach((c, j) => {
      walk(c, `variant ${String(i + 1)} when ${String(j + 1)}`, false);
    });
  });
  def.choices.forEach((ch, i) => {
    (ch.requires ?? []).forEach((c, j) => {
      walk(c, `choice ${String(i + 1)} requires ${String(j + 1)}`, false);
    });
  });
  return out;
}

/** Every effect of every choice, roll branches included, with where it is. */
function effectsOf(def: EventDef): At<Effect>[] {
  const out: At<Effect>[] = [];
  const walk = (effects: readonly Effect[], prefix: string): void => {
    effects.forEach((e, i) => {
      const at = `${prefix} effect ${String(i + 1)} (${e.k})`;
      out.push({ where: at, node: e, required: false });
      if (e.k === 'roll') {
        walk(e.pass, `${at} pass`);
        walk(e.fail, `${at} fail`);
      }
    });
  };
  def.choices.forEach((ch, i) => {
    walk(ch.effects, `choice ${String(i + 1)}`);
  });
  return out;
}

/**
 * The ids of the cards that always have a place when shown: they pick one, or only a chain shows them (trigger 'chain')
 * and every card that chains to them has one.
 */
function cardsWithPlace(defs: readonly EventDef[], chainers: ReadonlyMap<string, readonly string[]>): Set<string> {
  const out = new Set(
    defs.filter((d) => d.place !== undefined || (d.trigger === 'chain' && chainers.has(d.id))).map((d) => d.id),
  );
  // Drop those that some card without a place chains to, until none is left.
  let before: number;
  do {
    before = out.size;
    for (const d of defs) {
      if (d.place === undefined && chainers.get(d.id)?.some((from) => !out.has(from))) out.delete(d.id);
    }
  } while (out.size < before);
  return out;
}

const show = (v: FlagValue): string => JSON.stringify(v);

/** The choice tag of a Red-instinct choice (ARCHITECTURE.md §9): mercy to a lowColor, mining slang. It must raise exposure. */
export const RED_INSTINCT_TAG = 'redInstinct';

/** Some effect in the list, roll branches included, matches. */
function anyEffect(effects: readonly Effect[], match: (e: Effect) => boolean): boolean {
  return effects.some((e) => match(e) || (e.k === 'roll' && (anyEffect(e.pass, match) || anyEffect(e.fail, match))));
}

const raisesExposure = (e: Effect): boolean => e.k === 'player' && e.field === 'exposure' && e.d > 0;
const lowersExposureOrEnds = (e: Effect): boolean =>
  (e.k === 'player' && e.field === 'exposure' && e.d < 0) || e.k === 'end' || e.k === 'settle';

/** Static checks on a set of events. Pass `world` to also check location, faction and tag names. */
/** A memory note: second person, lowercase, plain text, no closing full stop ("you pulled her from the cave-in"). */
const MEMORY_NOTE = /^you [^{}]*[^.{}\s]$/;

export function lintEvents(defs: readonly EventDef[], world?: LintWorld): LintResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const ids = new Set(defs.map((d) => d.id));
  const locations = world ? new Set(world.locations) : null;
  const factions = world ? new Set(world.factions) : null;

  // Flags across all content: who sets which values, who reads them.
  const flagValues = new Map<string, FlagValue[]>();
  // The engine reads the patron flag itself, for the FacRef 'patron' (command.ts), and the unmasked and treason flags
  // (exposure.ts). It sets and reads the one that says the player's family has answered for them, and tags the family
  // (family.ts); a card sets it to spare them.
  const flagsRead = new Set<string>([
    PATRON_FLAG,
    UNMASKED_FLAG,
    TREASON_FLAG,
    FAMILY_ANSWERED_FLAG,
    FAMILY_SPARED_FLAG,
  ]);
  flagValues.set(FAMILY_ANSWERED_FLAG, [true]);
  // 'enrol' sets this one, and mask.ts reads what the heir knows of him.
  flagValues.set(DARROW_CLASS_FLAG, [true]);
  for (const flag of [HEIR_FOUND_FLAG, DARROW_TOLD_FLAG]) flagsRead.add(flag);
  const addedTags = new Set<string>([FAMILY_PAID_TAG, FAMILY_RENOUNCED_TAG]);
  // Memory kinds some event makes an NPC remember (ticket 7.1).
  const remembered = new Set<string>();
  // Acts with an 'enrol' effect somewhere: a 'sort' needs the class enrolled first.
  const enrolActs = new Set<unknown>();
  // Which events chain to each event, and whether any starts Act 4's rising.
  const chainers = new Map<string, string[]>();
  let startsRising = false;
  for (const def of defs) {
    for (const { node } of effectsOf(def)) {
      if (node.k === 'flag') flagValues.set(node.flag, [...(flagValues.get(node.flag) ?? []), node.v]);
      if (node.k === 'bump') {
        // Every whole number a bump can reach (as written: min..max).
        const reach = Array.from({ length: Math.max(0, node.max - node.min + 1) }, (_, i) => node.min + i);
        flagValues.set(node.flag, [...(flagValues.get(node.flag) ?? []), ...reach]);
      }
      if (node.k === 'npcTag') addedTags.add(node.tag);
      if (node.k === 'remember') remembered.add(node.kind);
      if (node.k === 'enrol') enrolActs.add(def.act);
      if (node.k === 'chain') chainers.set(node.event, [...(chainers.get(node.event) ?? []), def.id]);
      if (node.k === 'rising') startsRising = true;
      if (node.k === 'unmask') flagValues.set(UNMASKED_FLAG, [...(flagValues.get(UNMASKED_FLAG) ?? []), true]);
      if (node.k === 'sort') {
        // The flag and tags sorting gives (institute.ts): any house, since 'drawn' is decided by the seed.
        flagValues.set(HOUSE_FLAG, [...(flagValues.get(HOUSE_FLAG) ?? []), ...INSTITUTE_HOUSES]);
        for (const tag of [HOUSEMATE_TAG, HOUSE_LEADER_TAG, HOUSE_PROCTOR_TAG]) addedTags.add(tag);
        for (const house of INSTITUTE_HOUSES) addedTags.add(`${INSTITUTE_TAG_PREFIX}${house}`);
      }
    }
    for (const { node } of conditionsOf(def)) if (node.k === 'flag') flagsRead.add(node.flag);
    // A choice tagged as treason sets the flag for a Gold (advance.ts).
    if (def.choices.some((c) => c.tags?.includes(TREASON_TAG))) flagValues.set(TREASON_FLAG, [true]);
  }
  const npcTags = world?.npcTags ? new Set([...world.npcTags, ...addedTags]) : null;

  const withPlace = cardsWithPlace(defs, chainers);

  const firstIndex = new Map<string, number>();
  defs.forEach((def, index) => {
    const err = (where: string, msg: string): void => {
      errors.push(`${def.id}: ${where}: ${msg}`);
    };
    const warn = (where: string, msg: string): void => {
      warnings.push(`${def.id}: ${where}: ${msg}`);
    };

    const first = firstIndex.get(def.id);
    if (first === undefined) firstIndex.set(def.id, index);
    else err('id', `duplicate id (events ${String(first + 1)} and ${String(index + 1)} in the list)`);
    if (!EVENT_ID_PATTERN.test(def.id)) {
      err('id', "must be dot-separated lowercase segments of a-z, 0-9 and _, like 'a1.mine.cave_in'");
    }

    if (!ACTS.includes(def.act)) warn('act', `${String(def.act)} is not 1 to 5 or 'any', so it can never fire`);
    if (def.weight !== undefined && !(def.weight > 0)) err('weight', `${String(def.weight)} must be above 0`);
    (def.weightMods ?? []).forEach((m, i) => {
      if (!(m.mul >= 0)) err(`weightMod ${String(i + 1)}`, `mul ${String(m.mul)} must be 0 or more`);
    });
    if (def.cooldown !== undefined && !(def.cooldown >= 0)) {
      err('cooldown', `${String(def.cooldown)} must be 0 or more`);
    }
    const n = def.choices.length;
    if (n < EVENT_CHOICES_MIN || n > EVENT_CHOICES_MAX) {
      err('choices', `has ${String(n)}; a card needs ${String(EVENT_CHOICES_MIN)}..${String(EVENT_CHOICES_MAX)}`);
    }

    const wordings = new Set([def.text]);
    (def.variants ?? []).forEach((v, i) => {
      const at = `variant ${String(i + 1)}`;
      if (v.when?.length === 0) err(at, "has no conditions in 'when'; leave 'when' out");
      if (wordings.has(v.text)) err(at, 'has the same text as the card or an earlier variant');
      wordings.add(v.text);
    });

    const roles = def.cast ?? {};
    for (const name of Object.keys(roles).sort()) {
      const role = roles[name] ?? {};
      const at = `cast role '${name}'`;
      if (factions && role.faction !== undefined && !factions.has(role.faction)) {
        err(at, `unknown faction '${role.faction}'`);
      }
      if (world?.npcs && role.npc !== undefined && !world.npcs.includes(role.npc)) {
        err(at, `unknown NPC '${role.npc}'`);
      }
      for (const kind of role.remembers ?? []) {
        if (!remembered.has(kind)) warn(at, `remembers '${kind}', but no event makes anyone remember that`);
      }
      if (npcTags) {
        for (const tag of [...(role.tags ?? []), ...(role.notTags ?? [])]) {
          if (!npcTags.has(tag)) warn(at, `no NPC has the tag '${tag}', and no event adds it`);
        }
      }
    }
    const checkRole = (where: string, role: string): void => {
      if (!Object.hasOwn(roles, role)) err(where, `role '${role}' is not declared in cast`);
    };
    const checkLoc = (where: string, loc: LocRef | undefined): void => {
      if (loc === 'place') {
        if (!withPlace.has(def.id)) err(where, `uses 'place', but ${NO_PLACE}`);
        return;
      }
      if (locations && loc !== undefined && loc !== 'here' && !locations.has(loc)) {
        err(where, `unknown location '${loc}'`);
      }
    };
    const checkFac = (where: string, fac: string): void => {
      if (factions && !factions.has(fac)) err(where, `unknown faction '${fac}'`);
    };
    // 'patron' and 'patronEnemy' resolve against the patron flag, which Act 3 sets and the later acts keep.
    const checkFacRef = (where: string, ref: FacRef): void => {
      if (ref === 'patron' || ref === 'patronEnemy') {
        if (def.act !== 3 && def.act !== 4 && def.act !== EPILOGUE_ACT)
          warn(where, `'${ref}' is an Act 3 faction, but this event is act ${String(def.act)}`);
        return;
      }
      checkFac(where, ref);
    };

    for (const name of Object.keys(roles).sort()) {
      for (const of of [roles[name]?.newHead?.of, roles[name]?.regency?.of]) {
        if (of !== undefined && of !== 'house') checkFacRef(`cast role '${name}'`, of);
      }
    }
    for (const { where, node: c, required } of conditionsOf(def)) {
      switch (c.k) {
        case 'cast':
          checkRole(where, c.role);
          break;
        case 'loc':
          checkLoc(where, c.loc);
          break;
        case 'happened':
          checkLoc(where, c.at);
          break;
        case 'faction':
        case 'rep':
          checkFac(where, c.fac);
          break;
        case 'atWar':
          checkFacRef(where, c.fac);
          break;
        case 'holds':
          checkFacRef(where, c.fac);
          for (const loc of c.among ?? []) checkLoc(where, loc);
          break;
        case 'outcome':
          if (!startsRising) warn(where, "reads the rising's outcome, but no event starts the rising");
          break;
        case 'remembers':
          checkRole(where, c.role);
          for (const kind of c.kinds) {
            if (!remembered.has(kind)) warn(where, `remembers '${kind}', but no event makes anyone remember that`);
          }
          break;
        case 'flag': {
          const set = flagValues.get(c.flag);
          const needed = c.op === undefined || c.op === '==';
          if (def.kind === 'spine' && required && needed) {
            if (set === undefined) {
              err(where, `needs flag '${c.flag}', which no event ever sets, so the spine can't go on`);
              break;
            }
            if (c.op === '==' && c.v !== undefined && !set.includes(c.v)) {
              const value = c.v;
              err(
                where,
                `needs flag '${c.flag}' == ${show(value)}, but no event sets it to that, so the spine can't go on`,
              );
              break;
            }
          }
          if (set === undefined) warn(where, `reads flag '${c.flag}', which no event ever sets`);
          break;
        }
        default:
          break;
      }
    }

    for (const { where, node: e } of effectsOf(def)) {
      switch (e.k) {
        case 'opinion':
        case 'npcTag':
        case 'kill':
        case 'reveal':
          checkRole(where, e.role);
          break;
        case 'remember':
          checkRole(where, e.role);
          if (!MEMORY_NOTE.test(e.note)) {
            err(where, `note ${show(e.note)} must start 'you ', in lowercase, with no {template} and no full stop`);
          }
          break;
        case 'loc':
          checkLoc(where, e.loc);
          break;
        case 'move':
          checkLoc(where, e.to);
          break;
        case 'rep':
          checkFac(where, e.fac);
          break;
        case 'chain':
          if (!ids.has(e.event)) err(where, `chains to unknown event '${e.event}'`);
          break;
        case 'sort':
          if (!enrolActs.has(def.act) && !enrolActs.has('any')) {
            err(where, `sorts the class, but no event of act ${String(def.act)} enrols it ({ k: 'enrol' })`);
          }
          break;
        case 'roll':
          if (e.pass.length === 0 && e.fail.length === 0) err(where, 'has no pass and no fail effects');
          if (!Number.isInteger(e.dc) || e.dc < LINT_DC_MIN || e.dc > LINT_DC_MAX) {
            err(where, `dc ${String(e.dc)} must be a whole number in ${String(LINT_DC_MIN)}..${String(LINT_DC_MAX)}`);
          }
          break;
        case 'bump':
          if (!flagsRead.has(e.flag)) warn(where, `bumps flag '${e.flag}', which no event ever reads`);
          if (e.min > e.max) err(where, `bumps flag '${e.flag}' with min ${String(e.min)} above max ${String(e.max)}`);
          break;
        case 'flag':
          if (!flagsRead.has(e.flag)) warn(where, `sets flag '${e.flag}', which no event ever reads`);
          if (factions && e.flag === PATRON_FLAG && e.v !== 'sons' && !factions.has(String(e.v))) {
            warn(where, `sets '${PATRON_FLAG}' to ${show(e.v)}, which is not a known faction or 'sons'`);
          }
          break;
        case 'force':
          checkFacRef(where, e.fac);
          break;
        case 'garrison':
          checkLoc(where, e.loc);
          break;
        case 'war':
          if (e.op === 'start') {
            if (e.attacker === e.defender) err(where, `starts a war of '${e.attacker}' against itself`);
            checkFacRef(where, e.attacker);
            checkFacRef(where, e.defender);
            if (e.target !== 'contested') checkLoc(where, e.target);
          } else {
            checkFacRef(where, e.between[0]);
            checkFacRef(where, e.between[1]);
          }
          break;
        case 'take':
          checkLoc(where, e.loc);
          checkFacRef(where, e.by);
          if (e.garrison !== undefined && !(e.garrison >= 0)) {
            err(where, `garrison ${String(e.garrison)} must be 0 or more`);
          }
          break;
        case 'march':
          checkLoc(where, e.on);
          break;
        case 'settle':
          if (def.act !== 4) err(where, `'settle' ends Act 4's war, but this event is act ${String(def.act)}`);
          break;
        case 'close':
          if (def.act !== EPILOGUE_ACT) err(where, `'close' ends Act 5, but this event is act ${String(def.act)}`);
          break;
        default:
          break;
      }
    }

    def.choices.forEach((ch, i) => {
      if (ch.tags?.includes(RED_INSTINCT_TAG) === true && !anyEffect(ch.effects, raisesExposure)) {
        err(
          `choice ${String(i + 1)}`,
          `is tagged '${RED_INSTINCT_TAG}' but never raises exposure (needs a player exposure effect with d > 0)`,
        );
      }
    });
    if (def.trigger === 'confrontation' && !def.choices.some((ch) => anyEffect(ch.effects, lowersExposureOrEnds))) {
      err('trigger', 'a confrontation card needs a choice that can lower exposure or end the game');
    }

    if (def.trigger === 'chain' && !chainers.has(def.id)) {
      err('trigger', "only a chain shows a 'chain' card, but no event chains to it");
    }
    const rank = def.place?.rank;
    if (rank !== undefined && !(Number.isInteger(rank) && rank >= 0)) {
      err('place', `rank ${String(rank)} must be a whole number, 0 or more`);
    }

    errors.push(...templateProblems(def, withPlace.has(def.id)));
  });

  return { errors, warnings };
}
