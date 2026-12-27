// The event content schema (ARCHITECTURE.md §8). These types are the schema: content in src/content/events is typed
// with them, so the compiler catches a misspelt field or an unknown kind. Evaluated by conditions.ts and effects.ts.

import type {
  Act,
  Color,
  EndStatus,
  EventId,
  FacId,
  FlagValue,
  LocId,
  MemoryKind,
  NpcId,
  PlayerMeter,
  StatKey,
  WorldEventType,
} from '../types';

export type Op = '<' | '<=' | '>' | '>=' | '==' | '!=';

export type EventKind = 'spine' | 'world' | 'ambient';

export type WorldFact = 'atWar' | 'revoltActive' | 'quotaShortfall' | 'lieRevealed';

/**
 * A faction named by a card (Act 3, ticket 6.1). 'patron' is the house in the flag PATRON_FLAG ('a3.patron'; for the
 * fleet opening, the throne). 'patronEnemy' is the patron's opponent in its oldest war (lowest conflict id), or nobody.
 * An effect or condition whose faction resolves to nobody, or to a fallen faction, does nothing / is false.
 */
export type FacRef = FacId | 'patron' | 'patronEnemy';

export interface TextVariant {
  /** All must hold. Left out: always fits. */
  when?: Condition[];
  text: string;
}

export interface EventDef {
  /** e.g. 'a1.mine.cave_in' */
  id: string;
  act: Act | 'any';
  kind: EventKind;
  /** Fires at most once. */
  unique?: boolean;
  /** Turns before it can fire again. */
  cooldown?: number;
  /** Default EVENT_WEIGHT. */
  weight?: number;
  weightMods?: { when: Condition; mul: number }[];
  /** NPCs bound when the card is drawn. */
  cast?: Record<string, CastRole>;
  /** All must pass. */
  conditions?: Condition[];
  title: string;
  /** "{friend.name} drags you from the rubble…" */
  text: string;
  /**
   * Other wordings of `text`: the same scene, facts and choices. One whose conditions all hold is shown before the rest;
   * otherwise `text` takes turns with the variants that have no conditions. The seed picks among equals (cardText).
   */
  variants?: TextVariant[];
  /** 2..4 */
  choices: ChoiceDef[];
  /**
   * Never drawn as an ordinary card. 'confrontation': shown once, as a forced card, when a scene ends with exposure at
   * CONFRONT_EXPOSURE, instead of ending the game as 'exposed' (src/sim/events/exposure.ts).
   */
  trigger?: 'confrontation';
}

/**
 * Whoever took a faction's seat lately and still holds it. 'house' is any great house but the player's patron (so never
 * the throne or the Sons); 'patron' is the patron's, the throne for the fleet.
 */
export interface NewHead {
  of: FacRef | 'house';
  /**
   * 'inherited': the last head died, and they succeeded or became regent. 'usurped': by winning a dispute against a
   * living head. 'of-age': the heir a regent held it for has grown up and taken it. Default: any way.
   */
  how?: 'inherited' | 'usurped' | 'of-age';
  /** Seasons back to look; default NEW_HEAD_WITHIN. */
  within?: number;
}

/** One side of a seat held for a child. Every role of a card with the same `of` gets the same seat's regent and heir. */
export interface InRegency {
  /** As for NewHead: 'house' is any great house but the player's patron. */
  of: FacRef | 'house';
  as: 'regent' | 'heir';
}

export interface CastRole {
  /** Only this NPC, for a scene that is about one known person. */
  npc?: NpcId;
  color?: Color[];
  /** The NPC must have every one of these tags. */
  tags?: string[];
  /** The NPC must have none of these tags: `notTags: ['housemate']` is someone outside the player's house. */
  notTags?: string[];
  faction?: FacId;
  sameLocationAsPlayer?: boolean;
  /** Inclusive range of opinionOfPlayer. */
  opinion?: [min: number, max: number];
  /** The NPC remembers at least one of these of the player (ticket 7.1). */
  remembers?: MemoryKind[];
  /** The NPC has just become the head of a faction. The card cites the event that seated them as a cause. */
  newHead?: NewHead;
  /** The regent of a faction, or the child they hold it for. The card cites the regency as a cause. */
  regency?: InRegency;
  /** Inclusive range of ages. */
  age?: [min: number, max: number];
  /** If no NPC matches, the event is still eligible and the role stays unbound. */
  optional?: boolean;
}

export interface ChoiceDef {
  label: string;
  /** Shown but disabled if unmet, with a reason. */
  requires?: Condition[];
  effects: Effect[];
  /** Shown after choosing. */
  resultText?: string;
  /** Content tags the lint checks, e.g. 'redInstinct' (the choice must raise exposure). */
  tags?: string[];
}

export type Condition =
  | { k: 'stat'; stat: StatKey; op: Op; v: number }
  | { k: 'player'; field: PlayerMeter; op: Op; v: number }
  /** No op means "is set". */
  | { k: 'flag'; flag: string; op?: Op; v?: FlagValue }
  | { k: 'loc'; loc: LocId | 'here'; field: 'unrest' | 'oppression' | 'garrison'; op: Op; v: number }
  | { k: 'faction'; fac: FacId; field: 'power' | 'wealth' | 'military' | 'alive'; op: Op; v: number | boolean }
  | { k: 'rep'; fac: FacId; op: Op; v: number }
  /** lieRevealed: the Sons have broadcast that the surface is habitable (world.lieRevealed). */
  | { k: 'world'; field: WorldFact; v: boolean }
  | { k: 'turn'; op: Op; v: number }
  /** Seasons since the current act began (turn minus the ACT_STARTED_FLAG the 'setAct' effect sets; Act 1 from 0). */
  | { k: 'actTurn'; op: Op; v: number }
  /** The player is this NPC (Darrow), or null: an original Red. */
  | { k: 'playing'; npc: NpcId | null }
  /**
   * An event of this type is in the chronicle from the last `within` seasons (default HAPPENED_WITHIN, which reaches
   * the world tick that just ran), involving `at` if given. How world-reaction cards respond to the world.
   */
  | { k: 'happened'; type: WorldEventType; at?: LocId | 'here'; within?: number }
  | { k: 'cast'; role: string; field: 'opinion' | 'alive' | 'knowsSecret'; op: Op; v: number | boolean }
  /** The cast NPC remembers at least one of these kinds of the player. False if the role is unbound. */
  | { k: 'remembers'; role: string; kinds: MemoryKind[] }
  /** Whether a faction is fighting any war (not revolts) right now. False if it resolves to nobody. */
  | { k: 'atWar'; fac: FacRef }
  | { k: 'all' | 'any'; of: Condition[] }
  | { k: 'not'; c: Condition };

export type Effect =
  | { k: 'stat'; stat: StatKey; d: number }
  | { k: 'player'; field: PlayerMeter; d: number }
  | { k: 'flag'; flag: string; v: FlagValue }
  /** Adds d to a numeric flag (unset counts as 0), clamped to min..max: a ladder such as Act 3's Sons' trust. */
  | { k: 'bump'; flag: string; d: number; min: number; max: number }
  | { k: 'loc'; loc: LocId | 'here'; field: 'unrest' | 'oppression' | 'resentment'; d: number }
  | { k: 'rep'; fac: FacId; d: number }
  | { k: 'opinion'; role: string; d: number }
  | { k: 'npcTag'; role: string; tag: string }
  /** `cause` finishes the sentence after the NPC's name: 'was crushed in the cave-in' → "Mara was crushed in the cave-in." */
  | { k: 'kill'; role: string; cause: string }
  /**
   * The cast NPC will remember this (ticket 7.1): a Memory of `kind` with this card and season. The same card and kind
   * again replaces the old one; past MEMORY_MAX_PER_NPC the oldest is forgotten. `note` is second person, past tense.
   */
  | { k: 'remember'; role: string; kind: MemoryKind; note: string }
  /** The NPC learns the player's secret. */
  | { k: 'reveal'; role: string }
  | { k: 'move'; to: LocId }
  /** d10 + stat ≥ dc */
  | { k: 'roll'; stat: StatKey; dc: number; pass: Effect[]; fail: Effect[]; passText?: string; failText?: string }
  /** The next card in the same scene. */
  | { k: 'chain'; event: string }
  | { k: 'chronicle'; text: string; scope?: 'world' | 'player' }
  /** Also records the turn the act began in the flag ACT_STARTED_FLAG, for 'actTurn' conditions. */
  | { k: 'setAct'; act: 2 | 3 }
  | { k: 'carve'; presentAs: Color }
  | { k: 'end'; status: EndStatus; text: string }
  /** Act 2 arrival: the player and the living 542nd class go to the Institute; Ares learns the secret (institute.ts). */
  | { k: 'enrol' }
  /** The first trial: sorts the enrolled class into houses, the player into this one ('drawn': the seed's third). */
  | { k: 'sort'; house: 'mars' | 'minerva' | 'drawn' }
  // ---- Act 3: orders that land in the live world (ticket 6.1). Each emits a chronicle event caused by the card. ----
  /** A faction's reserve, power or wealth, clamped to its range. */
  | { k: 'force'; fac: FacRef; field: 'reserve' | 'power' | 'wealth'; d: number }
  /** A place's garrison, clamped at 0. */
  | { k: 'garrison'; loc: LocId | 'here'; d: number }
  /**
   * Start a war: attacker against defender over target. 'contested' is the defender's held place with the lowest
   * garrison (ties by id). Does nothing if either side resolves to nobody or they are already at war with each other.
   */
  | { k: 'war'; op: 'start'; attacker: FacRef; defender: FacRef; target: LocId | 'contested' }
  /** End every war between the two (a truce). Does nothing if there is none. */
  | { k: 'war'; op: 'end'; between: [FacRef, FacRef] };

/** What conditions and effects of one card are evaluated against: the card's bound roles. */
export interface EventContext {
  /** The EventDef id. */
  event: string;
  cast: Readonly<Record<string, NpcId>>;
  /** Chronicle events the card responds to (PendingEvent.causes); every chronicle line its effects write cites them. */
  causes?: readonly EventId[];
}
