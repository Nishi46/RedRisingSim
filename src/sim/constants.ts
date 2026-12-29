// Every tunable in one place (ARCHITECTURE.md §7), so balancing is a one-file job. Starting values; tune them in the
// balance pass. Rates are per season unless noted. Meters (unrest, oppression, resentment, power) run 0..100.

import type { Color, FactionAction, LocId, Temperament, Trait } from './types';

export const SAVE_VERSION = 5;
export const SEASONS_PER_YEAR = 4;
export const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;

// ---- Causality (§7.6) ----
/** How many seasons back an event can still be named as a cause. */
export const CAUSE_WINDOW = 8;

// ---- Economy (§7.1) ----
/**
 * produced = he3Output × (1 − unrest / UNREST_OUTPUT_DIVISOR). Lykos (120) meets the 100 quota up to unrest ~45, so it
 * starts with a little room that unrest, sabotage at Phobos or a raised quota soon eats.
 */
export const UNREST_OUTPUT_DIVISOR = 200;
/** Wealth earned per unit of He-3 shipped. */
export const WEALTH_PER_HE3 = 1;
/** Share of all shipped He-3 value that goes to the Sovereign; the rest goes to the producing location's controller. */
export const SOVEREIGN_TITHE = 0.3;
/** Flat income for every living throne/house: power × this, standing in for trade, estates and patronage. */
export const BASE_INCOME_PER_POWER = 0.5;
/** Multiplier on base income for mercantile houses. */
export const MERCANTILE_INCOME_MULT = 1.5;
/** Wealth paid per point of military (reserve + garrisons) per season. */
export const UPKEEP_PER_MILITARY = 0.4;
/** When upkeep can't be paid, this fraction of the reserve deserts. */
export const DESERTION_RATE = 0.1;
/** Oppression added at each mining location the shortfall falls on, per unit of shortfall. */
export const K_CRACKDOWN = 0.4;
/** Quota grows by this fraction every SEASONS_PER_YEAR turns. */
export const QUOTA_GROWTH = 0.02;
/** A shortfall up to this fraction of the quota is let pass: no reprisal, and no raise either. */
export const QUOTA_TOLERANCE = 0.05;
/** The Sovereign gives way only after this many yearly reckonings in a row fall short, and then cuts the quota by this fraction. */
export const QUOTA_PATIENCE = 4;
export const QUOTA_RELIEF = 0.25;
/** Disruption multiplies by this each season (0.5 = halves). */
export const DISRUPTION_DECAY = 0.5;
/** The location He-3 ships through; its disruption cuts all shipments. */
export const SHIPPING_HUB = 'loc_phobos' as const;

/** Disruption below this is dropped after decay. */
export const DISRUPTION_MIN = 0.01;
// Trade routes (Phase 6, ticket 8.2): each mine ships along the lanes to SHIPPING_HUB.
/** Share of a mine's He-3 lost when its usual way is blocked and it ships the long way round. */
export const ROUTE_DETOUR_LOSS = 0.2;
/** Share of a mine's He-3 that still gets through when its route is cut: smuggled out on Red backs and Gray bribes. */
export const ROUTE_SMUGGLE_SHARE = 0.4;
/** Each place a shipment passes through (not the mine, not the hub) pays its holder this share of the He-3 value, out of the mine holder's part. */
export const ROUTE_TOLL_SHARE = 0.05;
/** A blockade closes the place for this many seasons of shipping. */
export const BLOCKADE_SEASONS = 4;
/** blockade is considered against a house only at or below this relation. */
export const BLOCKADE_RELATION_MAX = -30;
/** Relation lost with the house blockaded, and with the Sovereign, whose He-3 it is in the end. */
export const BLOCKADE_RELATION_COST = -10;
export const BLOCKADE_SOVEREIGN_COST = -8;

// ---- Society (§7.2) ----
/**
 * Unrest added at mining locations per season at a 100% shortfall (scaled by shortfall / quota). Kept below what the
 * crackdown it triggers suppresses (K_SUPPRESS × K_CRACKDOWN / OPPRESSION_DRIFT per unit), so a shortfall alone can't
 * spiral: oppression wins the season, and the cost comes later through resentment.
 */
export const K_QUOTA = 25;
/** Unrest added per atrocity (crackdown, hanging) at a location this season. */
export const K_ATROCITY = 5;
/** Unrest removed per season per point of oppression. */
export const K_SUPPRESS = 0.07;
/**
 * Each season resentment moves this fraction of the way toward the oppression people live under: harsh rule breeds it,
 * mild rule lets it fade, and either way it takes a generation.
 */
export const K_RESENT = 0.03;
/** Resentment removed per concession. No concessions exist yet; kept for the formula. */
export const K_HEAL = 5;
/** Unrest can't fall below resentment × this: the regime can win every season and still lose the decade. */
export const RESENT_FLOOR_RATIO = 0.5;
/** Oppression moves this fraction of the way toward the controller's policy target each season. */
export const OPPRESSION_DRIFT = 0.2;
export const OPPRESSION_POLICY: Record<Temperament, number> = {
  martial: 55,
  pious: 55,
  cunning: 45,
  mercantile: 35,
};
/** Above this unrest a location riots (unrest event, no conflict). */
export const RIOT_UNREST = 65;
/** Revolt when unrest > REVOLT_UNREST and Sons cells there > garrison × REVOLT_SONS_RATIO. */
export const REVOLT_UNREST = 75;
export const REVOLT_SONS_RATIO = 0.8;

/** Fraction of the way Sons power moves toward its target each season. */
export const SONS_POWER_DRIFT = 0.1;
/** Colors whose resentment feeds the Sons of Ares. */
export const LOW_COLORS: readonly Color[] = ['red', 'pink', 'brown', 'obsidian'];

// ---- Faction AI (§7.3) ----
/** Each option's utility is multiplied by a noise factor in [NOISE_MIN, NOISE_MAX). */
export const NOISE_MIN = 0.85;
export const NOISE_MAX = 1.15;
/** An action chosen last season scores this much lower this season, so a faction doesn't repeat one move forever. */
export const REPEAT_PENALTY = 0.4;
/** How strongly each temperament favours each action (1 = neutral). Unlisted actions default to 1. */
export const TEMPERAMENT_WEIGHTS: Record<Temperament, Partial<Record<FactionAction, number>>> = {
  martial: { attack: 1.4, invest: 1.2, crackdown: 1.2, scheme: 0.7, petition: 0.8 },
  mercantile: { invest: 1.3, ally: 1.3, petition: 1.2, attack: 0.6, scheme: 0.9 },
  pious: { petition: 1.3, invest: 1.1, crackdown: 1.1, scheme: 0.6, attack: 0.8 },
  cunning: { scheme: 1.4, ally: 1.2, invest: 1.0, attack: 0.9, blockade: 1.3 },
};
/** attack is only considered below this relation and above this military ratio (own ÷ target's). */
export const ATTACK_RELATION_MAX = -50;
export const ATTACK_MILITARY_RATIO = 1.2;
/** A faction starts a war only with at least this much in reserve: garrisons count as strength, but only the reserve marches. */
export const MARCH_RESERVE_MIN = 10;
/**
 * For its birthright (land it held when the story began) a house goes to war at worse odds and over lesser grudges, so
 * losing its seat is not the end of it.
 */
export const CLAIM_RELATION_MAX = -10;
export const CLAIM_MILITARY_RATIO = 0.6;
/** Fraction of wealth spent by invest, and military bought per unit of wealth. */
export const INVEST_SPEND = 0.25;
export const MILITARY_PER_WEALTH = 0.2;
export const ALLY_RELATION_GAIN = 15;
/** ally needs a relation above this. */
export const ALLY_RELATION_MIN = 0;
export const SCHEME_BASE_SUCCESS = 0.5;
export const SCHEME_POWER_DAMAGE = 6;
export const SCHEME_FAIL_RELATION = -20;
export const PETITION_POWER_GAIN = 3;
export const PETITION_RELATION_GAIN = 5;
/** crackdown is considered at controlled locations above this unrest. */
export const CRACKDOWN_UNREST_MIN = 60;
export const CRACKDOWN_OPPRESSION = 6;
export const CRACKDOWN_UNREST = -10;
/** Relations drift this many points toward 0 per season. */
export const RELATION_DRIFT = 1;
// The Sovereign
export const RAISE_QUOTA_FACTOR = 0.03;
/** The Sovereign arbitrates between two houses whose relation is below this. */
export const ARBITRATE_RELATION_BELOW = -60;
export const ARBITRATE_RELATION_GAIN = 15;
/** The Sovereign punishes a house whose power exceeds this. */
export const PUNISH_POWER_ABOVE = 60;
export const PUNISH_POWER_LOSS = 10;
export const PUNISH_WEALTH_LOSS = 0.2;
export const PUNISH_RELATION = -15;
/** Knights destroy this fraction of the Sons' cells at a location. */
export const KNIGHTS_CELL_DAMAGE = 0.5;
/** The Sovereign gives land only to a landless house she likes at least this much, and never her own birthright. */
export const GRANT_RELATION_MIN = 0;
export const GRANT_RELATION_GAIN = 15;
// The Sons of Ares
/** Sons cells gained by recruiting = resentment at the location ÷ this. */
export const RECRUIT_DIVISOR = 25;
/** The Sons recruit and riot where their network is: each cell in a place counts as this much more resentment or unrest. */
export const SONS_NETWORK_PULL = 3;
export const SABOTAGE_DISRUPTION = 0.3;
export const SONS_RIOT_UNREST = 15;
/** Sons power drifts toward (total lowColor-weighted resentment ÷ this), capped at 100. */
export const SONS_POWER_DIVISOR = 4.75;
/** The Sons can broadcast the Lie once their power reaches this. It sits near the top of their usual range, so it takes a bitter age. */
export const REVEAL_POWER_MIN = 59;
/** Resentment added at every mining location when the Lie is revealed. */
export const LIE_RESENTMENT = 40;
export const LIE_SONS_POWER = 20;

/** The weights inside each faction-AI utility formula (§7.3), all on a 0..1 scale. */
export const UTILITY = {
  /** idle is always available at this utility, so no action is forced. */
  idle: 0.1,
  /** invest = r / (r + investHalfRatio), r = wealth ÷ military: 0.5 when wealth is this many times military. */
  investHalfRatio: 4,
  /** ally = (allyBase + allySharedEnemy if both are hostile to a third faction) × (1 − relation/100). */
  allyBase: 0.3,
  allySharedEnemy: 0.4,
  /** scheme = schemeGap × min(1, powerGap / schemeGapScale) + schemeHostility × max(0, −relation/100). */
  schemeGap: 0.4,
  schemeGapScale: 30,
  schemeHostility: 0.3,
  /** attack = attackBase + attackHostility × hostility + attackAdvantage × advantage + attackAllyAtWar. */
  attackBase: 0.2,
  attackHostility: 0.3,
  attackAdvantage: 0.3,
  attackAllyAtWar: 0.3,
  /** Added when the target holds the faction's birthright. */
  attackClaim: 0.4,
  /** An ally this friendly (relation ≥) who is at war with the target pulls the faction in. */
  strongAllyRelation: 60,
  /** petition = petitionWeakness × (1 − power/100) + petitionFavour × relation/100; needs relation > petitionRelationMin. */
  petitionWeakness: 0.3,
  petitionFavour: 0.2,
  petitionRelationMin: 0,
  /** crackdown = crackdownBase + crackdownUnrest × (unrest − CRACKDOWN_UNREST_MIN) / (100 − CRACKDOWN_UNREST_MIN). */
  crackdownBase: 0.2,
  crackdownUnrest: 0.6,
  /** raiseQuota = raiseQuota × (1 − wealth / (upkeep × raiseQuotaSeasons)): the throne wants that many seasons banked. */
  raiseQuota: 0.8,
  raiseQuotaSeasons: 8,
  /** arbitrate = arbitrateBase + arbitrateFeud × how far below ARBITRATE_RELATION_BELOW the feud is. */
  arbitrateBase: 0.2,
  arbitrateFeud: 0.5,
  /** punishHouse = punishBase + punishPower × how far above PUNISH_POWER_ABOVE the house is. */
  punishBase: 0.2,
  punishPower: 0.6,
  /** grantLand = grantBase + grantFavour × relation/100 + grantBirthright when the place was once theirs. */
  grantBase: 0.3,
  grantFavour: 0.3,
  grantBirthright: 0.2,
  /** blockade = blockadeBase + blockadeHostility × how far below BLOCKADE_RELATION_MAX the relation is. */
  blockadeBase: 0.2,
  blockadeHostility: 0.4,
  /** sendKnights = knights × min(1, cells / knightsCellScale). */
  knights: 0.7,
  knightsCellScale: 20,
  /** Sons: recruit = recruit × resentment/100; sabotage = sabotage × (1 − disruption); riot = riot × unrest/100. */
  recruit: 0.6,
  sabotage: 0.18,
  riot: 0.3,
  /** Telling the Lie is the Sons' great move: taken almost as soon as it is possible. */
  reveal: 0.9,
} as const;

// ---- War (§7.4) ----
/** Fraction of a side's military committed to each battle. */
export const COMMIT_FRACTION = 0.5;
export const BATTLE_ROLL_MIN = 0.8;
export const BATTLE_ROLL_MAX = 1.2;
export const TEMPERAMENT_BATTLE_BONUS: Record<Temperament, number> = {
  martial: 0.2,
  pious: 0.1,
  cunning: 0,
  mercantile: -0.1,
};
/** Losses as a fraction of the committed force. */
export const LOSER_LOSS_RATE = 0.15;
export const WINNER_LOSS_RATE = 0.05;
/** Consecutive defender losses that hand the target to the attacker. */
export const CAPTURE_STREAK = 3;
/** A faction with no locations and military below this falls. */
export const FALL_MILITARY = 10;
export const BATTLE_UNREST = 10;
/** Fraction of each Color's population lost at the target per battle. */
export const BATTLE_POPULATION_LOSS = 0.01;
/** Chance per battle that each named adult at the target dies. A war can be eight battles, so this adds up. */
export const BATTLE_NPC_DEATH = 0.035;
/** Peace is made after this many seasons of war with no capture. */
export const WAR_WEARINESS = 8;
/** Shipping disruption added at the target per battle there. */
export const BATTLE_DISRUPTION = 0.2;

// ---- Campaigns and supply (§7.4, Phase 6, ticket 8.1) ----
/** After taking its target, a war marches on only if the attacker still has this much in reserve (what marches)... */
export const CAMPAIGN_RESERVE_MIN = 20;
/** ...and its military is at least this many times the defender's (the same bar as declaring a war). */
export const CAMPAIGN_MILITARY_RATIO = 1.2;
/** A campaign marches on at most this many times, so one war takes at most CAMPAIGN_MAX_STEPS + 1 places. */
export const CAMPAIGN_MAX_STEPS = 2;
/**
 * An attacker fighting more than one lane from its nearest held place loses this fraction of its battle strength per
 * extra lane (Lykos from Olympia, three lanes: −20%), down to SUPPLY_FLOOR; an unreachable target fights at the floor.
 */
export const SUPPLY_PENALTY_PER_LANE = 0.1;
export const SUPPLY_FLOOR = 0.6;

// ---- Canon mode (docs/CANON_MODE.md; src/sim/world/canon.ts). Read only when state.canon is set. ----
/** What is left of a shielded character's chance of dying in a battle or of age. */
export const CANON_SHIELD = 0.1;
/** How much higher a house scores a choice that leads to the next beat. */
export const CANON_STEER = 1.5;
/** Seasons after its window in which a beat the world reached by itself still counts as that beat. */
export const CANON_LATE = 8;

// ---- Act 4: the rising (§7.4, ticket A4.1; src/sim/world/rising.ts). All of it applies only while world.rising is set. ----
/** Mars and its moon: the only places the Sons' army marches on, and the ones that decide how the rising ends. */
export const RISING_THEATRE: readonly LocId[] = [
  'loc_lykos',
  'loc_yorkton',
  'loc_agea',
  'loc_olympia',
  'loc_cydonia',
  'loc_elysium',
  'loc_hellas',
  'loc_institute',
  'loc_phobos',
];
/** Where the rising begins. */
export const RISING_HOME: LocId = 'loc_lykos';
/** The garrison of Lykos when the rising begins, and of a place a card hands over without saying how many. */
export const RISING_GARRISON = 15;
/** Added to the Sons' reserve when the rising begins: the first army. */
export const RISING_RESERVE = 55;
/**
 * Fighters each held place sends per season: RISING_LEVY_BASE + RISING_LEVY_PER_THOUSAND per thousand lowColors, at
 * most RISING_LEVY_MAX, and never more than the thousands of lowColors who live there (the Institute has almost none).
 */
export const RISING_LEVY_BASE = 13;
export const RISING_LEVY_PER_THOUSAND = 0.01;
export const RISING_LEVY_MAX = 20;
/** The Sons top a held place's garrison up to this from their reserve, by at most RISING_REINFORCE_PER_SEASON. */
export const RISING_GARRISON_FLOOR = 15;
export const RISING_REINFORCE_PER_SEASON = 5;
/**
 * A war of the rising never wearies. It ends when the place falls, or when its attacker loses a battle to which it
 * brought less than this share of what the defender did: the attack is hopeless, and is broken off.
 */
export const RISING_BREAK_OFF_ODDS = 0.5;
/** Left to themselves, the Sons open a march only with fewer wars than this under way... */
export const RISING_MARCHES_MAX = 2;
/** ...and only where what they would commit is at least this many times what would meet it. */
export const RISING_MARCH_ODDS = 0.7;
/** The Sons' march option = RISING_MARCH_BASE + RISING_MARCH_ADVANTAGE × how far the odds are above RISING_MARCH_ODDS. */
export const RISING_MARCH_BASE = 0.5;
export const RISING_MARCH_ADVANTAGE = 0.3;
/**
 * The player's command decides how well their side fights the war of the rising: its strength in every battle is
 * × (1 + COMMAND_SWAY × (command - COMMAND_PIVOT) / 100), so 0.5 with no command and 1.75 with all of it.
 */
export const COMMAND_SWAY = 1.25;
export const COMMAND_PIVOT = 40;
/** Oppression in a place the Sons hold drifts toward this: they are not masters, but it is still a war. */
export const RISING_OPPRESSION = 15;
/** Unrest a place loses each season under the Sons, down to the floor its resentment sets. */
export const RISING_CALM = 8;
/** 'freed' needs these places and at least RISING_FREED_OTHERS more of the theatre. */
export const RISING_FREED_KEYS: readonly LocId[] = ['loc_agea', 'loc_phobos'];
export const RISING_FREED_OTHERS = 2;

/** Unrest lost when a rising burns itself out: the town is spent, though its resentment remains. */
export const REVOLT_EXHAUSTION = 40;
/** The militia a town raises when it throws off its masters, on top of the cells that took it. */
export const REVOLT_MILITIA = 80;
/** A house tops its garrisons back up to this from its reserve, when the location is not under attack. */
export const GARRISON_FLOOR = 10;
/** The most a house sends into one garrison per season. */
export const REINFORCE_PER_SEASON = 5;
/** Relation gained by both sides when a war ends in exhaustion. */
export const PEACE_RELATION_GAIN = 10;

// ---- NPCs (§7.5) ----
/** Annual death chance = max(0, age − DEATH_AGE_START) × DEATH_CHANCE_PER_YEAR. */
export const DEATH_AGE_START = 65;
export const DEATH_CHANCE_PER_YEAR = 0.005;
/**
 * A line is a faction's people of one Color, or a town's lowColors. While it has fewer people under ELDER_AGE than it
 * started with, the chance per year that a child is born to it is this × how many it is short.
 */
export const BIRTH_CHANCE_PER_MISSING = 0.25;
/** Elders don't count towards a line's size, so heirs are born before the old generation is gone. */
export const ELDER_AGE = 60;
/** The ages at which someone can have a child. Golds are rejuvenated and have heirs late. */
export const PARENT_AGE_MIN = 20;
export const PARENT_AGE_MAX = 70;
/** Chance a child takes after the parent: one of the parent's traits instead of any trait. */
export const INHERIT_TRAIT_CHANCE = 0.5;
/** A newborn's loyalty and ambition are drawn from these. */
export const NEWBORN_LOYALTY = [30, 80] as const;
export const NEWBORN_AMBITION = [20, 95] as const;
/** Successors must be at least this old. */
export const SUCCESSION_MIN_AGE = 16;

// Disputed successions (Phase 6). A house or throne goes first to the dead head's blood (eldest adult of the family
// name), then to its most ambitious member. A member more ambitious than the heir, with ambition at least
// DISPUTE_MIN_AMBITION, disputes the seat with chance DISPUTE_BASE_CHANCE + (claimant - heir ambition) / 100, at most
// DISPUTE_MAX_CHANCE. The feud costs the house DISPUTE_POWER_LOSS power and DISPUTE_RESERVE_LOSS of its reserve at
// once, and it takes no action for DISPUTE_SEASONS; then the claimant wins with chance
// claimant / (claimant + heir ambition + DISPUTE_HEIR_EDGE), and the loser is driven out of the house.
export const DISPUTE_MIN_AMBITION = 80;
export const DISPUTE_BASE_CHANCE = 0.1;
export const DISPUTE_MAX_CHANCE = 0.8;
export const DISPUTE_POWER_LOSS = 5;
export const DISPUTE_RESERVE_LOSS = 0.1;
export const DISPUTE_SEASONS = 3;
/** Added to the heir's ambition in the final roll: the seat is theirs by right. */
export const DISPUTE_HEIR_EDGE = 30;
// Regencies (Phase 6). When the dead head's blood is only children, or a house's only Golds are, an adult holds the
// seat until the eldest comes of age: the house's most ambitious, or a guardian from the throne or a friendly house.
/** Power a house or throne loses when a child is left its heir. */
export const REGENCY_POWER_LOSS = 5;
/** A regent refuses to yield with chance REGENT_REFUSE_BASE + (ambition - loyalty) / 100, from 0 to REGENT_REFUSE_MAX. */
export const REGENT_REFUSE_BASE = 0.2;
export const REGENT_REFUSE_MAX = 0.8;
/** Chance a new leader shifts the faction's temperament toward their traits. */
export const TEMPERAMENT_SHIFT_CHANCE = 0.3;
/** Traits that pull a faction toward a temperament when their bearer takes power. The first matching trait wins. */
export const TRAIT_TEMPERAMENT: Partial<Record<Trait, Temperament>> = {
  cruel: 'martial',
  brutal: 'martial',
  fierce: 'martial',
  reckless: 'martial',
  vengeful: 'martial',
  ruthless: 'martial',
  greedy: 'mercantile',
  pragmatic: 'mercantile',
  mercenary: 'mercantile',
  devout: 'pious',
  honorable: 'pious',
  stoic: 'pious',
  zealous: 'pious',
  cunning: 'cunning',
  clever: 'cunning',
  sociopathic: 'cunning',
  brilliant: 'cunning',
};

// ---- Events: conditions and effects (§8) ----
/** Player stats (might, cunning, bearing, lore) stay in this range. */
export const STAT_MIN = 1;
export const STAT_MAX = 10;
/** Player meters (health, morale, exposure) stay in this range. */
export const PLAYER_METER_MIN = 0;
export const PLAYER_METER_MAX = 100;
/** The player's reputation with a faction stays in this range. */
export const REPUTATION_MIN = -100;
export const REPUTATION_MAX = 100;
/** An NPC's opinion of the player stays in this range. */
export const OPINION_MIN = -100;
export const OPINION_MAX = 100;
/** A location's unrest, oppression and resentment, when an event changes them. */
export const LOC_METER_MIN = 0;
export const LOC_METER_MAX = 100;
/** A roll passes when 1dROLL_DIE_SIDES + stat ≥ dc. */
export const ROLL_DIE_SIDES = 10;
/** The odds word the UI shows before a roll: 'likely' at this chance of passing or better, ... */
export const ODDS_LIKELY_MIN = 0.7;
/** ... 'risky' at this or better, 'desperate' below it. */
export const ODDS_RISKY_MIN = 0.4;
/**
 * The flag the 'setAct' effect sets to the turn the new act began; the 'actTurn' condition counts seasons from it. A
 * flag rather than a GameState field, so saves keep their shape. Missing (Act 1, which starts at turn 0) counts as 0.
 */
export const ACT_STARTED_FLAG = 'act.started';
/** Each act's own start, so a later act doesn't overwrite an earlier one's (ticket 6.5): 'act.started.2'. */
export const actStartedFlag = (act: number): string => `${ACT_STARTED_FLAG}.${String(act)}`;
/** The years after the war (docs/EPILOGUE_STORY.md): no meter ends the game there, and only its own cards come. */
export const EPILOGUE_ACT = 5;
/** Seasons that pass after each of its cards: two years. */
export const EPILOGUE_STEP = 8;
// What its cards record, which later cards and the end screen read (src/content/events/act5/shared.ts re-exports these).
/** Each beat, as it is played. */
export const beatFlag = (n: number): string => `a5.beat${String(n)}`;
/** Beat 1, where you live: 'post' (you took a post), 'trade' (you work with your hands), 'away' (you left). */
export const HOME_FLAG = 'a5.home';
/** Beat 2, whoever came to the door: 'settled', 'open' (it isn't over) or 'nobody'. They get the tag DOOR_TAG. */
export const DOOR_FLAG = 'a5.door';
export const DOOR_TAG = 'a5-door';
/** Beat 3, the one thing there was enough for: 'school', 'names', 'machine' or 'bread'. */
export const BUILT_FLAG = 'a5.built';
/** Beat 4, your own people: 'kept', 'apart' or 'none' (nobody was left). */
export const KIN_FLAG = 'a5.kin';
/** Beat 5, what you told the one who asked: 'true', 'kind' or 'other' (you said it was somebody else). */
export const TOLD_FLAG = 'a5.told';
/** How many seasons back a `happened` condition looks by default: 1 reaches the world tick that just ran. */
export const HAPPENED_WITHIN = 1;
/** How many seasons a head of a house counts as new, for a card's `newHead` cast filter. */
export const NEW_HEAD_WITHIN = 4;

// ---- Events: content lint (§8, scripts/lint-content.ts) ----
/** An event id is dot-separated lowercase segments (letters, digits, _), at least two: 'a1.mine.cave_in', 'world.revolt'. */
export const EVENT_ID_PATTERN = /^[a-z0-9_]+(\.[a-z0-9_]+)+$/;
/** A card offers this many choices, inclusive. */
export const EVENT_CHOICES_MIN = 2;
export const EVENT_CHOICES_MAX = 4;
/** A roll's dc must be a whole number in this range; with stats 1..10 and a d10, beyond it a roll is a foregone result. */
export const LINT_DC_MIN = 2;
export const LINT_DC_MAX = 20;

// ---- Events: selection and the game turn (§6, §8) ----
/** An event card's weight when its def gives none. */
export const EVENT_WEIGHT = 10;
/** The chance that the first card of a season is an eligible world reaction rather than an ambient card. */
export const WORLD_EVENT_CHANCE = 0.6;
/** The most cards a season shows: the first, then a world reaction if one is eligible. */
export const CARDS_PER_SEASON_MAX = 2;
/** Seasons the world may run with no eligible card before that is reported as a content bug. */
export const MAX_IDLE_SEASONS = 40;

// ---- Game UI selectors (src/sim/selectors.ts, ARCHITECTURE.md §10b) ----
// The words the player sees about the world instead of numbers. Fog of war: only the player's own place is exact.
/** A place's unrest band: below this 'quiet', then below UNREST_UNEASY_BELOW 'uneasy', then below RIOT_UNREST 'restless'. */
export const UNREST_QUIET_BELOW = 25;
export const UNREST_UNEASY_BELOW = 50;
/** A house's power (0..100) as a rumour word: at or above each cut-off, highest first; below the last, 'broken'. */
export const POWER_WORDS = [
  { min: 80, word: 'mighty' },
  { min: 60, word: 'strong' },
  { min: 40, word: 'middling' },
  { min: 20, word: 'weak' },
] as const;
/** An NPC's opinion of the player as a word: ≥ devoted, ≥ warm, > cold max (neutral), > hostile max (cold), else hostile. */
export const OPINION_DEVOTED_MIN = 60;
export const OPINION_WARM_MIN = 20;
export const OPINION_COLD_MAX = -20;
export const OPINION_HOSTILE_MAX = -60;
/** The player's reputation with a faction as a word. Positive: ≥ trusted, ≥ known, else noticed. Negative: ≤ hunted, ≤ distrusted, else watched. */
export const REPUTATION_TRUSTED_MIN = 60;
export const REPUTATION_KNOWN_MIN = 30;
export const REPUTATION_HUNTED_MAX = -60;
export const REPUTATION_DISTRUSTED_MAX = -30;
/** Lines per season in the result's Meanwhile block; the rest are counted as "+N more". */
export const MEANWHILE_MAX_LINES = 4;
/** Lines of news for all the seasons an Act 5 card lets pass. */
export const YEARS_NEWS_MAX_LINES = 5;
/** The NPC tag that marks the player's own family (PlayerDef.kin); 'family' is Darrow's, whoever is playing. */
export const PLAYER_FAMILY_TAG = 'player-family';
/** The tag of generated clansfolk at the player's mine. */
export const CLAN_TAG = 'clan';
/** Named clans by NPC tag: the player's clan is the one their family belongs to. */
export const CLANS: Readonly<Record<string, { name: string; place: string }>> = {
  omicron: { name: 'Clan Omicron', place: 'Omicron' },
  lambda: { name: 'Clan Lambda', place: 'Lambda' },
};
/** On someone of the player's household the Board of Quality Control has taken, until they are sent somewhere. */
export const HELD_TAG = 'held-by-the-board';
/** A person's role in the People tab, from the first of their tags found here, in this order. {clan} is the player's clan. */
export const ROLE_BY_TAG: readonly (readonly [tag: string, role: string])[] = [
  ['parent', 'your mother'],
  ['wife', 'your wife'],
  ['sister', 'your sister'],
  ['uncle', 'your uncle'],
  ['cousin', 'your cousin'],
  ['younger-sibling', 'your younger sibling'],
  [HELD_TAG, 'your nurse, held by the Board'],
  ['nurse', 'your nurse'],
  ['sibling', 'your brother'],
  ['beloved', 'your beloved'],
  ['elder', "{clan}'s elder"],
  ['mine-magistrate', "the mine's magistrate"],
  ['garrison-captain', 'captain of the garrison'],
  ['administrator', 'a clerk of the mine'],
  ['garrison', 'of the garrison'],
  ['sons-leader', 'leads the Sons of Ares'],
  ['sons-cell', 'of the Sons of Ares'],
  ['carver', 'a Carver'],
];
/** How someone died, for the People tab, from words in their death's chronicle line; the first match wins. */
export const DEATH_WORDS: readonly (readonly [match: string, word: string])[] = [
  ['hanged', 'hanged'],
  ['crushed', 'crushed'],
  ['fell in the fighting', 'fell in battle'],
  ['old age', 'old age'],
];

// ---- Playing as Darrow (ticket D.4, docs/DARROW_STORY.md): what the run summary reads. His Act 1 cards set the flags. ----
export const DARROW_NPC = 'npc_darrow' as const;
/** The Gold the player can be (docs/GOLD_STORY.md): a record that exists only in that player's game. */
export const HEIR_NPC = 'npc_heir' as const;
/** The heir has done something the Society would call treason, so from now on there is a secret to keep. */
export const TREASON_FLAG = 'treason';
/** Darrow, Carved, is one of the heir's own class (a game that follows the books): set when the class gathers. */
export const DARROW_CLASS_FLAG = 'h.darrow_in_class';
/** Who the heir found out in their class; FOUND_DARROW when it was him. Until then no screen says what he is (events/mask.ts). */
export const HEIR_FOUND_FLAG = 'h2.found';
export const FOUND_DARROW = 'darrow';
/** He told the heir himself, long after: it lifts the mask for the player just the same. */
export const DARROW_TOLD_FLAG = 'h4.darrow_told';
/** On whoever the Carver has made into a Gold. */
export const CARVED_TAG = 'carved';
/** The name he goes by among Golds. */
export const DARROW_GOLD_NAME = 'Darrow au Andromedus';
/** On him once Julian has died in the Passage. */
export const PASSAGE_KILLER_TAG = 'julians-killer';
/** What in his record would give him away. */
export const DARROW_HIDDEN_TAGS: readonly string[] = [
  'family',
  'lambda',
  'helldiver',
  CARVED_TAG,
  'secret-member',
  PASSAGE_KILLER_TAG,
];
export const EO_NPC = 'npc_eo' as const;
/** Eo was hanged, or was dead before the song. */
export const EO_DEAD_FLAG = 'd1.eo_dead';
/** Eo was alive after Act 1's fourth beat. */
export const EO_LIVES_FLAG = 'd1.eo_lives';
/** She lives because the player stopped her song. */
export const EO_SILENCED_FLAG = 'd1.eo_silenced';
/** Darrow was hanged and the Sons faked it. */
export const HANGED_FLAG = 'd1.hanged';

// ---- Act 2: the Institute cohort (ticket 5.2, docs/ACT2_STORY.md, effects 'enrol' and 'sort') ----
/** Where the 542nd class spends its Institute year. */
export const INSTITUTE_LOCATION = 'loc_institute' as const;
/** The NPC tag of the player's class, canon heirs and generated Golds alike (content/npcs.ts, content/names.ts). */
export const COHORT_TAG = '542nd-class';
/** The NPC tag of Ares (Fitchner): he knows the player's secret from the day the class gathers. */
export const ARES_TAG = 'ares';
/** Ares's opinion of the player at enrolment: above the exposure drift's threshold, so he keeps the secret. */
export const ARES_STARTING_OPINION = 60;
/**
 * The Institute's twelve houses. WORLD_BIBLE names thirteen; Bacchus is left out: Mars, Minerva and Pluto are canon
 * houses of the 542nd, and of the rest Bacchus is the only one outside Rome's twelve Dii Consentes.
 */
export const INSTITUTE_HOUSES = [
  'apollo',
  'ceres',
  'diana',
  'juno',
  'jupiter',
  'mars',
  'mercury',
  'minerva',
  'neptune',
  'pluto',
  'venus',
  'vulcan',
] as const;
export type InstituteHouse = (typeof INSTITUTE_HOUSES)[number];
/** The two houses the first trial always offers; the third is drawn per seed from the others. */
export const SORT_FIXED_HOUSES: readonly InstituteHouse[] = ['mars', 'minerva'];
/** The house Ares is Proctor of (WORLD_BIBLE: Fitchner is Proctor of Mars). */
export const ARES_HOUSE: InstituteHouse = 'mars';
/** Canon students' houses (WORLD_BIBLE §7); every other class member is sorted by the seed. */
export const CANON_INSTITUTE_HOUSE: Readonly<Record<string, InstituteHouse>> = {
  npc_cassius: 'mars',
  npc_julian: 'mars',
  npc_sevro: 'mars',
  npc_titus: 'mars',
  npc_antonia: 'mars',
  npc_roque: 'mars',
  npc_tactus: 'mars',
  npc_virginia: 'minerva',
  npc_pax: 'minerva',
  npc_adrius: 'pluto',
  npc_darrow: 'mars',
};
/** Sorting fills the player's house with generated students until it has at least this many living housemates. */
export const MIN_HOUSEMATES = 4;
/** Every sorted student and Proctor gets INSTITUTE_TAG_PREFIX + house, e.g. 'inst-mars'. */
export const INSTITUTE_TAG_PREFIX = 'inst-';
/** The player's housemates. */
export const HOUSEMATE_TAG = 'housemate';
/** Each house's leader: its most ambitious student (ties to the lowest id). */
export const HOUSE_LEADER_TAG = 'house-leader';
/** A Proctor of the Institute, and the Proctor of the player's house. */
export const PROCTOR_TAG = 'proctor';
export const HOUSE_PROCTOR_TAG = 'house-proctor';
/** A generated Proctor's age, loyalty and ambition ranges, inclusive. */
export const PROCTOR_AGE = [40, 60] as const;
export const PROCTOR_LOYALTY = [40, 80] as const;
export const PROCTOR_AMBITION = [30, 70] as const;
/** The flag 'sort' sets to the player's house name. */
export const HOUSE_FLAG = 'a2.house';
/** Where each act is played, for the end screen's run summary. */
export const ACT_PLACES = { 1: 'Lykos', 2: 'the Institute', 3: 'the Court', 4: 'the war for Mars' } as const;

// ---- Exposure (ticket 5.1, ARCHITECTURE.md §9; src/sim/events/exposure.ts) ----
/** An NPC who knows the player's secret keeps it at this opinion of the player or above; below it they talk. */
export const KEEPER_SAFE_OPINION = 50;
/** Exposure each loose keeper adds every season the world ticks while the player is passing (Act 2+). */
export const EXPOSURE_PER_LOOSE_KEEPER = 3;
/** The same in Act 3: most who knew at the Institute are far from court, and their word against a Peerless weighs less. */
export const EXPOSURE_PER_LOOSE_KEEPER_ACT3 = 1;
/** Exposure crossing this upward writes a 'suspicion' event, which suspicion cards answer (`happened: suspicion`). */
export const SUSPICION_EXPOSURE = 50;
/** Exposure the whispers add by themselves each season the player is at or above SUSPICION_EXPOSURE. */
export const WHISPERS_PER_SEASON = 3;
/** Exposure every season of passing as a Gold costs by itself (Act 2+), whoever knows. */
export const PASSING_STRAIN_PER_SEASON = 3;
/** Act 3's passing strain: a Gold of rank is questioned less, so each season costs less than at the Institute. */
export const PASSING_STRAIN_ACT3 = 2;
/** Health Gold medicine gives back each season from Act 2 on (Act 1's mines have none); rank keeps it in Act 3. */
export const INSTITUTE_HEAL_PER_SEASON = 2;
/** Exposure at which the scene's end brings the confrontation card, or ends the game as 'exposed' if there is none. */
export const CONFRONT_EXPOSURE = 100;
/** Where a passed confrontation leaves exposure: content sets it with a `player exposure` effect. */
export const CONFRONT_RESET = 70;

// ---- Act 3: the court and command (ticket 6.1; src/sim/events/command.ts) ----
/**
 * The flag holding the player's patron in Act 3: a faction id ('fac_sovereign' for the fleet opening), or 'sons' when
 * Ares took the player back. A card's FacRef 'patron' reads it; 'sons', unset or an unknown id resolve to nobody.
 */
export const PATRON_FLAG = 'a3.patron';
/** How many memories of the player one NPC keeps; past this the oldest is forgotten (ticket 7.1). */
export const MEMORY_MAX_PER_NPC = 6;
/** Act 3's Sons' trust ladder, a rung 0..TRUST_MAX (ticket 6.2). */
export const TRUST_FLAG = 'a3.sons_trust';
export const TRUST_MAX = 3;
/** How Act 3 ended at the Strike: 'rising', 'gold', 'fallen' (the Strike failed) or 'knifed' (the Sons' knife). */
export const ENDING_FLAG = 'a3.ending';

// ---- Act 4: cards (ticket A4.1; src/sim/events) ----
/**
 * Set by the 'unmask' effect: everyone knows the player was born Red. From then on they aren't passing, and exposure
 * stays at 0 and brings nothing (events/exposure.ts).
 */
export const UNMASKED_FLAG = 'exposure.unmasked';
/** Exposure each loose keeper adds a season in Act 4, as at court: the cards of the war add the rest. */
export const EXPOSURE_PER_LOOSE_KEEPER_ACT4 = 1;
/** Act 4's passing strain, as at court: the cards of the war add the rest. */
export const PASSING_STRAIN_ACT4 = 2;
/** Which side of the war the player is on in Act 4: 'rising' or 'gold'. Changed at most once, at beat 5. */
export const SIDE_FLAG = 'a4.side';
/** Set when the player changed sides at beat 5. */
export const TURNED_FLAG = 'a4.turned';
/** How Act 4 ended on the map: 'freed', 'truce' or 'crushed' (RisingOutcome). Unset when the story ended before it. */
export const WAR_ENDING_FLAG = 'a4.ending';
/**
 * What became of the player once the map was read: 'won', 'died', 'underground' (back in hiding), 'fled' (to Luna),
 * 'unmasked' (took off the Gold's face) or 'signed' (the truce, for the Society). Unset by a death before the reading.
 */
export const FATE_FLAG = 'a4.fate';
export type Fate = 'won' | 'died' | 'underground' | 'fled' | 'unmasked' | 'signed';

// ---- What a traitor's family pays (ticket G.1, docs/GOLD_STORY.md; src/sim/events/family.ts) ----
/** The choice tag of an act of treason: a Gold who takes it has a secret from then on (TREASON_FLAG). */
export const TREASON_TAG = 'treason';
/** Set once the player's house has answered for their treason, so that it never answers twice. */
export const FAMILY_ANSWERED_FLAG = 'family.answered';
/** Set by a card with the flag above when the player owned up, and the house was let be for it. */
export const FAMILY_SPARED_FLAG = 'family.spared';
/** What became of the heir after the war, set with the reading of the map (docs/GOLD_STORY.md, Act 4). */
export const HEIR_ENDING_FLAG = 'h4.ending';
export const HEIR_ENDINGS = ['last', 'free', 'servant', 'traitor', 'house'] as const;
export type HeirEnding = (typeof HEIR_ENDINGS)[number];
/** On the chronicle events of the answer: 'family:answer' for the summons, 'family:<fate>' for each person. */
export const FAMILY_TAG_PREFIX = 'family:';
/** The NPC tag of a relative who lived, and paid for the player. */
export const FAMILY_PAID_TAG = 'family-paid';
/** The NPC tag of a relative who swore they were no kin of the player's, and so paid nothing. */
export const FAMILY_RENOUNCED_TAG = 'family-renounced';
/** 'killed'; 'sent' away, a hostage or to the mines; 'stripped' of what they had; or 'renounced' the player. */
export type FamilyFate = 'killed' | 'sent' | 'stripped' | 'renounced';
/**
 * How likely each fate is, by who they are to the player: the parent, any other Gold of the blood, or a servant of the
 * house. Weights: a fate that can't happen now is left out and the rest share its chance.
 */
export const FAMILY_FATES: Readonly<Record<'parent' | 'kin' | 'servant', Partial<Record<FamilyFate, number>>>> = {
  parent: { killed: 30, stripped: 45, renounced: 25 },
  kin: { killed: 10, sent: 50, stripped: 10, renounced: 30 },
  servant: { killed: 60, sent: 30, stripped: 10 },
};
/** Someone who thinks at least this well of the player never renounces them. */
export const FAMILY_STANDS_BY_OPINION = 50;
/** What paying does to a living relative's opinion of the player. */
export const FAMILY_BLAME = 30;
/** Where a servant is sent; a hostage of the blood goes to the fleet at SHIPPING_HUB. */
export const LYKOS = 'loc_lykos' as const;
