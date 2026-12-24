import type { CastRole, ChoiceDef, Condition, Effect, EventDef } from '../../../sim/events/dsl';
import type { FlagValue } from '../../../sim/types';

// The Act 1 spine (docs/ACT1_STORY.md, "Spine (6 beats)"): Quota day → Family → Whispers of the Sons → Tragedy →
// Recruitment → Carving. Each beat sets the next one's flag and waits for a minimum season. The world runs the NPCs
// these cards need and can kill any of them, so every card that names one has a variant for when they're gone:
// - beat 2: a card for each of mother / beloved missing;
// - beat 3, 5, 6: the Sons role falls to any Red of a Sons cell when the canon one (Narol, Dancer) is dead;
// - beat 4: the victim is Brigid if married, otherwise Tadhg; the other one if that one is dead; a clansfolk friend if
//   both are. Never Sorcha. The world picks the setting: a rising, a riot, a missed quota, or else a cave-in.
// Memories (ticket 7.2): a reported contact remembers it ('betrayed'); at the tragedy the family member left standing
// remembers the song or the digging ('witnessed'). The callbacks are in memory.ts of each act.
// Flags: a1.beat1..a1.beat4, a1.knows_laurel, a1.married, a1.knows_song, a1.whispers_ignored, a1.sons_contact,
// a1.informed, a1.cut_down, a1.joined, a1.sons_refused, a1.carving.

// ---------------------------------------------------------------------------------------------------------------
/**
 * The first season each beat can fire. The spine fires each beat as soon as it's open, so these set the act's pace;
 * ambient and world cards fill the seasons between. Act 1 should last 10–15 seasons (docs/ACT1_STORY.md).
 */
export const BEAT_FROM = {
  quotaDay: 0,
  family: 2,
  whispers: 4,
  whispersAgain: 5,
  tragedy: 7,
  recruitment: 9,
  carving: 11,
} as const;

// Small builders

export const flag = (f: string): Condition => ({ k: 'flag', flag: f });
export const notFlag = (f: string): Condition => ({ k: 'not', c: flag(f) });
export const set = (f: string, v: FlagValue = true): Effect => ({ k: 'flag', flag: f, v });
export const fromTurn = (v: number): Condition => ({ k: 'turn', op: '>=', v });
/** The (optional) role is unbound: nobody alive fits it. */
export const gone = (role: string): Condition => ({
  k: 'not',
  c: { k: 'cast', role, field: 'alive', op: '==', v: true },
});
export const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
export const health = (d: number): Effect => ({ k: 'player', field: 'health', d });

const LYKOS_KILLINGS_WITHIN = 2;
const atLykosLately = (type: 'quota_shortfall' | 'riot' | 'revolt'): Condition => ({
  k: 'happened',
  type,
  at: 'here',
  within: LYKOS_KILLINGS_WITHIN,
});

// The player's own people (src/content/npcs.ts). Never the Darrow-family tags 'family' or 'lambda'.
export const MOTHER: CastRole = { color: ['red'], tags: ['parent', 'player-family'] };
export const BELOVED: CastRole = { color: ['red'], tags: ['beloved', 'player-family'] };
export const SIBLING: CastRole = { color: ['red'], tags: ['sibling', 'player-family'] };
const ELDER: CastRole = { color: ['red'], tags: ['elder'] };
export const CLAN_FRIEND: CastRole = { color: ['red'], tags: ['clan'], sameLocationAsPlayer: true };
export const optional = (r: CastRole): CastRole => ({ ...r, optional: true });

// The Sons: the canon role first, any Red of a Sons cell when that one is dead.
export const NAROL: CastRole = { tags: ['sons-contact'] };
export const DANCER: CastRole = { tags: ['sons-leader'] };
const ANY_CELL: CastRole = { color: ['red'], tags: ['sons-cell'] };

/**
 * The card as written (with `role` cast as the canon NPC), plus a '_cell' copy where `role` is any Red of a Sons cell
 * and which only fires when nobody fits the canon role. `cellText` replaces the text in the copy.
 */
export function withCellFallback(def: EventDef, role: string, cellText: string): EventDef[] {
  const canon = def.cast?.[role];
  if (canon === undefined) throw new Error(`${def.id}: no role '${role}' to give a fallback`);
  return [
    def,
    {
      ...def,
      id: `${def.id}_cell`,
      text: cellText,
      cast: { ...def.cast, [role]: ANY_CELL, usual: optional(canon) },
      conditions: [...(def.conditions ?? []), gone('usual')],
    },
  ];
}

// ---------------------------------------------------------------------------------------------------------------
// Beat 1: Quota day

const quotaDay: EventDef = {
  id: 'a1.spine.01_quota_day',
  act: 1,
  kind: 'spine',
  unique: true,
  cast: { brother: SIBLING, elder: ELDER },
  conditions: [notFlag('a1.beat1'), fromTurn(BEAT_FROM.quotaDay)],
  title: 'Laurel day',
  text:
    'The whole of Lykos packs the common hall for the Laurel. The holo crackles, the magistrate reads the tally, ' +
    'and the prize goes to Gamma again: extra food, extra smokes, the best seams. Omicron came close. ' +
    'Omicron always comes close. This quarter your clan eats less. Beside you, {brother.firstName} spits on the floor.',
  choices: [
    {
      label: 'Work the deep seam with {brother.firstName} to close the gap',
      effects: [
        set('a1.beat1'),
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [morale(10), { k: 'opinion', role: 'brother', d: 10 }],
          fail: [health(-15), { k: 'opinion', role: 'brother', d: -5 }],
          passText:
            'Two double shifts in the hot rock. Your hands bleed, but the carts come up full and the clan cheers you.',
          failText:
            'A gas pocket goes off at the face. {brother.firstName} drags you clear with his sleeve on fire. ' +
            'You both live. The carts stay empty.',
        },
      ],
    },
    {
      label: 'Take the cut and keep your head down',
      effects: [set('a1.beat1'), morale(-5)],
      resultText: 'You eat less and say nothing. Most of Lykos does the same. It is how you stay alive down here.',
    },
    {
      label: 'Ask {elder.firstName} why Gamma always wins',
      effects: [
        set('a1.beat1'),
        {
          k: 'roll',
          stat: 'lore',
          dc: 8,
          pass: [set('a1.knows_laurel'), { k: 'opinion', role: 'elder', d: 10 }],
          fail: [{ k: 'opinion', role: 'elder', d: -5 }],
          passText:
            '{elder.firstName} waits until the hall is empty. "Gamma wins because the Golds need a clan that ' +
            'loves them. The tally is written before the first cart moves." He makes you swear to keep it to yourself.',
          failText: '{elder.firstName} looks at you a long while, then tells you to go to bed.',
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Beat 2: Family (a card for each of mother / beloved being gone)

const FAMILY_BASE = {
  act: 1,
  kind: 'spine',
  unique: true,
  title: 'A night at home',
} as const;
const familyGate: Condition[] = [flag('a1.beat1'), notFlag('a1.beat2'), fromTurn(BEAT_FROM.family)];

const marry: ChoiceDef = {
  label: 'Ask {beloved.firstName} to marry you at the next gathering',
  effects: [set('a1.beat2'), set('a1.married'), morale(10), { k: 'opinion', role: 'beloved', d: 15 }],
  resultText:
    '{beloved.firstName} laughs, then says yes before you can take it back. The clan dances in the low tunnel ' +
    'and for one night nobody counts the rations.',
};
const hush: ChoiceDef = {
  label: 'Tell {beloved.firstName} to keep those dreams quiet',
  effects: [set('a1.beat2'), { k: 'opinion', role: 'beloved', d: -15 }],
  resultText:
    '"Dreams get people hanged," you tell {beloved.firstName}. She goes quiet. She does not stop dreaming. ' +
    'She stops telling you.',
};
const learnSong: ChoiceDef = {
  label: 'Ask {mother.firstName} to teach you the song',
  effects: [set('a1.beat2'), set('a1.knows_song'), { k: 'opinion', role: 'mother', d: 10 }],
  resultText:
    '{mother.firstName} makes you shut the door first. Then she teaches it to you line by line, very softly. ' +
    'It is about a valley above the ground. Singing it is a hanging crime.',
};

const family: EventDef[] = [
  {
    ...FAMILY_BASE,
    id: 'a1.spine.02_family',
    cast: { mother: MOTHER, beloved: BELOVED },
    conditions: familyGate,
    text:
      'Dinner is thin soup and good company. {mother.firstName} hums at the stove, a tune the Grays have banned, ' +
      'too low for the walls to hear. {beloved.firstName} sits close and talks about the surface: wind, open ' +
      'sky, a whole planet waiting for people like you. Then she looks at you as if you might answer.',
    choices: [marry, hush, learnSong],
  },
  {
    ...FAMILY_BASE,
    id: 'a1.spine.02_family_no_beloved',
    cast: { mother: MOTHER, beloved: optional(BELOVED) },
    conditions: [...familyGate, gone('beloved')],
    text:
      'Dinner is thin soup, and there is one empty place you try not to look at. {mother.firstName} hums at ' +
      'the stove, a tune the Grays have banned, too low for the walls to hear.',
    choices: [
      learnSong,
      {
        label: 'Ask {mother.firstName} to stop before someone hears',
        effects: [set('a1.beat2'), { k: 'opinion', role: 'mother', d: -5 }],
        resultText: '{mother.firstName} stops. The silence is worse than the song.',
      },
    ],
  },
  {
    ...FAMILY_BASE,
    id: 'a1.spine.02_family_no_mother',
    cast: { mother: optional(MOTHER), beloved: BELOVED },
    conditions: [...familyGate, gone('mother')],
    text:
      'Your mother’s stool sits by the stove where she left it. {beloved.firstName} brings soup over and ' +
      'stays. She talks about the surface: wind, open sky, a whole planet waiting. Then she looks at you as if ' +
      'you might answer.',
    choices: [marry, hush],
  },
  {
    ...FAMILY_BASE,
    id: 'a1.spine.02_family_alone',
    cast: { mother: optional(MOTHER), beloved: optional(BELOVED) },
    conditions: [...familyGate, gone('mother'), gone('beloved')],
    text:
      'The house is too quiet now. You eat alone with the door open so you can hear the neighbours. ' +
      'Somebody down the tunnel is singing something they shouldn’t.',
    choices: [
      {
        label: 'Sit in the doorway and listen',
        effects: [set('a1.beat2'), morale(5)],
        resultText: 'You do not learn the words. You learn that you are not the only one who misses things.',
      },
      {
        label: 'Shut the door',
        effects: [set('a1.beat2'), morale(-5)],
        resultText: 'You sleep. In the morning the shift whistle goes, the same as always.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 3: Whispers of the Sons (looking away lets it come back once)

const answerCode: Effect[] = [
  {
    k: 'roll',
    stat: 'cunning',
    dc: 8,
    pass: [set('a1.sons_contact'), { k: 'rep', fac: 'fac_sons', d: 10 }, { k: 'opinion', role: 'contact', d: 10 }],
    fail: [morale(-5)],
    passText:
      'You give the answer back, careful and casual. {contact.firstName} nods once, as if you had passed back a ' +
      'borrowed tool. Something has started.',
    failText: 'You get the words wrong. {contact.firstName} shrugs and walks off, and you never know what you missed.',
  },
];
const report: ChoiceDef = {
  label: 'Report {contact.firstName} to the Grays',
  effects: [
    set('a1.beat3'),
    set('a1.informed'),
    { k: 'rep', fac: 'fac_augustus', d: 10 },
    { k: 'rep', fac: 'fac_sons', d: -20 },
    { k: 'opinion', role: 'contact', d: -40 },
    morale(-10),
    { k: 'remember', role: 'contact', kind: 'betrayed', note: 'you gave their name to the Grays at the lift' },
  ],
  resultText:
    'The Gray at the lift writes down the name and gives you a ration chit for your trouble. ' +
    'You throw it away. Somebody saw you talking. Somebody always does.',
};

const whispersFirst: EventDef = {
  id: 'a1.spine.03_whispers',
  act: 1,
  kind: 'spine',
  unique: true,
  cast: { contact: NAROL },
  conditions: [flag('a1.beat2'), notFlag('a1.beat3'), notFlag('a1.whispers_ignored'), fromTurn(BEAT_FROM.whispers)],
  title: 'A word in the dark',
  text:
    '{contact.name} from Lambda drops his clawdrill beside you on the lift and leaves it there a moment too long. ' +
    '"Heard Ares broke a chain somewhere," he says, to nobody. It sounds like a joke. It sounds like a question.',
  choices: [
    {
      label: 'Answer the way a friend of Ares would',
      effects: [set('a1.beat3'), ...answerCode],
    },
    {
      label: 'Tell {contact.firstName} what the elder said about the Laurel',
      requires: [flag('a1.knows_laurel')],
      effects: [
        set('a1.beat3'),
        set('a1.sons_contact'),
        { k: 'rep', fac: 'fac_sons', d: 15 },
        { k: 'opinion', role: 'contact', d: 15 },
      ],
      resultText:
        '{contact.firstName} hears you out and stops pretending. "You know how the game is rigged. Good. ' +
        'Keep knowing it." He tells you where to leave a message, if you ever need to.',
    },
    report,
    {
      label: 'Pretend you don’t understand',
      effects: [set('a1.whispers_ignored')],
      resultText: '{contact.firstName} picks up the drill. "Never mind." You suspect there will be a second try.',
    },
  ],
};

const whispersAgain: EventDef = {
  id: 'a1.spine.03_whispers_again',
  act: 1,
  kind: 'spine',
  unique: true,
  cast: { contact: NAROL },
  conditions: [flag('a1.whispers_ignored'), notFlag('a1.beat3'), fromTurn(BEAT_FROM.whispersAgain)],
  title: 'The question again',
  text:
    '{contact.name} finds you at the water line. No jokes this time. "Ares needs people who can keep their mouths ' +
    'shut and their eyes open. I think you’re one. Am I wrong?"',
  choices: [
    { label: 'Say yes', effects: [set('a1.beat3'), ...answerCode] },
    report,
    {
      label: 'Walk away',
      effects: [set('a1.beat3'), morale(-5)],
      resultText: 'You walk away. Nobody follows. Nobody asks a third time.',
    },
  ],
};

const whispers: EventDef[] = [
  ...withCellFallback(
    whispersFirst,
    'contact',
    'A Red you know only by sight, {contact.name}, drops a clawdrill beside you on the lift and leaves it there a ' +
      'moment too long. "Heard Ares broke a chain somewhere," comes the murmur, to nobody. It sounds like a joke. ' +
      'It sounds like a question.',
  ),
  ...withCellFallback(
    whispersAgain,
    'contact',
    '{contact.name} finds you at the water line. No jokes this time. "Ares needs people who can keep their mouths ' +
      'shut and their eyes open. I think you’re one. Am I wrong?"',
  ),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 4: Tragedy. One card per (setting × victim); their conditions exclude each other, and all set a1.beat4.

interface Victim {
  key: string;
  cast: Record<string, CastRole>;
  when: Condition[];
  /** Who they were, in a sentence (no pronouns for the clan friend: any filler can be cast). */
  who: string;
}

const VICTIMS: readonly Victim[] = [
  {
    key: 'beloved',
    cast: { victim: BELOVED, other: optional(SIBLING) },
    when: [{ k: 'any', of: [flag('a1.married'), gone('other')] }],
    who: '{victim.firstName}, who talked about the sky as if she had seen it.',
  },
  {
    key: 'sibling',
    cast: { victim: SIBLING, other: optional(BELOVED) },
    when: [{ k: 'any', of: [notFlag('a1.married'), gone('other')] }],
    who: '{victim.firstName}, your brother, who never once turned down a dare.',
  },
  {
    key: 'clan',
    cast: { victim: CLAN_FRIEND, beloved: optional(BELOVED), sibling: optional(SIBLING) },
    when: [gone('beloved'), gone('sibling')],
    who: '{victim.firstName} of your clan, who shared your shifts and your water.',
  },
];

/**
 * What the family member left standing remembers of the day (ticket 7.2): a 'witnessed' memory on the victim card's
 * 'other' role. The clan victim's card has no one left to remember, so it gets nothing.
 */
type Witness = (note: string) => Effect[];
const witnessedBy =
  (role: string): Witness =>
  (note) => [{ k: 'remember', role, kind: 'witnessed', note }];
const noWitness: Witness = () => [];

interface Setting {
  key: string;
  title: string;
  /** Text before the victim's sentence. */
  text: string;
  conditions: Condition[];
  choices: (witness: Witness) => ChoiceDef[];
}

const tragedyDone = set('a1.beat4');

function gallowsChoices(hangman: string, witness: Witness): ChoiceDef[] {
  const hanged: Effect = { k: 'kill', role: 'victim', cause: `was hanged by ${hangman} in the common hall` };
  return [
    {
      label: 'Sing the forbidden song at the gallows',
      requires: [flag('a1.knows_song')],
      effects: [
        tragedyDone,
        hanged,
        { k: 'loc', loc: 'here', field: 'unrest', d: 8 },
        { k: 'loc', loc: 'here', field: 'resentment', d: 6 },
        morale(-5),
        {
          k: 'chronicle',
          scope: 'world',
          text:
            '{victim.name} was hanged at {here.name}. {player.name} sang the forbidden song under the gallows, ' +
            'and the crowd took it up.',
        },
        ...witness('you sang the forbidden song under the gallows'),
      ],
      resultText:
        'Your voice cracks on the first line. By the third, the hall is singing with you, hundreds of voices ' +
        'the Grays cannot hang all at once. {victim.firstName} dies to a song instead of silence.',
    },
    {
      label: 'Cut the body down',
      effects: [
        tragedyDone,
        hanged,
        {
          k: 'chronicle',
          scope: 'world',
          text: '{victim.name} was hanged at {here.name}, and {player.name} climbed the gallows to cut the body down.',
        },
        {
          k: 'roll',
          stat: 'might',
          dc: 12,
          pass: [set('a1.cut_down'), { k: 'chain', event: 'a1.spine.05_recruitment_gallows' }],
          fail: [
            {
              k: 'end',
              status: 'dead',
              text:
                'The Grays reach you before the knife is through the rope. The last thing you see is the ' +
                'common hall, full of people who will remember.',
            },
          ],
          passText:
            'You get {victim.firstName} down and hold on. The Grays drag you off the body. By nightfall there ' +
            'is a second rope with your name on it.',
        },
      ],
    },
    {
      label: 'Catch the eye of the Sons in the crowd',
      requires: [flag('a1.sons_contact')],
      effects: [
        tragedyDone,
        hanged,
        morale(-10),
        { k: 'rep', fac: 'fac_sons', d: 5 },
        {
          k: 'chronicle',
          scope: 'world',
          text: '{victim.name} was hanged at {here.name}. The Sons of Ares marked who gave the order.',
        },
      ],
      resultText:
        'A hand closes on your arm before you can move. "Not today," someone breathes. "Today they win. ' +
        'Not for long." You watch {victim.firstName} die, and you are taken home before you can join them.',
    },
    {
      label: 'Stand still and watch',
      effects: [
        tragedyDone,
        hanged,
        morale(-25),
        {
          k: 'chronicle',
          scope: 'world',
          text: '{victim.name} was hanged at {here.name} while the clans of Lykos watched in silence.',
        },
      ],
      resultText:
        'You stand still. Everyone stands still. Afterwards you cannot remember how you got home, only that ' +
        'your hands would not stop shaking.',
    },
  ];
}

// Which one the world picks, most violent first. Lykos misses its quota in most seasons of Act 1, and every miss is
// cracked down on, so a plain crackdown can't tell the seasons apart: a riot or a rising can.
const rising = atLykosLately('revolt');
const riot = atLykosLately('riot');
const shortfall = atLykosLately('quota_shortfall');
const not = (c: Condition): Condition => ({ k: 'not', c });

const SETTINGS: readonly Setting[] = [
  {
    key: 'rising',
    title: 'After the rising',
    text:
      'The rising is broken. The Grays go door to door with a list, and the list needs a face. A gallows goes up ' +
      'in the common hall, and they bring a prisoner from Omicron.',
    conditions: [rising],
    choices: (w) => gallowsChoices('the Grays', w),
  },
  {
    key: 'hanging',
    title: 'The example',
    text:
      'After the riot the garrison captain wants the clans to remember who owns them. A gallows goes up in the ' +
      'common hall, and the Grays bring a prisoner from Omicron.',
    conditions: [riot, not(rising)],
    choices: (w) => gallowsChoices('the Grays', w),
  },
  {
    key: 'quota',
    title: 'A saboteur for the quota',
    text:
      'The quota fell short again, and the magistrate needs a culprit before the Golds ask why. The Grays walk ' +
      'the Omicron tunnels at shift change and pick one name. They call it sabotage. Everyone knows it is a lesson.',
    conditions: [shortfall, not(riot), not(rising)],
    choices: (w) => gallowsChoices('the magistrate’s order', w),
  },
  {
    key: 'cave_in',
    title: 'The deep seam',
    text:
      'The alarm comes from the deep seam: a cave-in at the face. The crew was pushed past the safe depth to ' +
      'make the quarter’s numbers. By the time you get there the dust is settling over one of the crew.',
    conditions: [not(shortfall), not(riot), not(rising)],
    choices: (witness) => [
      {
        label: 'Dig with your bare hands',
        effects: [
          tragedyDone,
          {
            k: 'roll',
            stat: 'might',
            dc: 10,
            pass: [morale(-10)],
            fail: [health(-20), morale(-15)],
            passText: 'You reach {victim.firstName} in time to hold a hand that is already going cold.',
            failText: 'The rock keeps coming. They pull you out unconscious, and {victim.firstName} stays under.',
          },
          { k: 'kill', role: 'victim', cause: 'was crushed in a cave-in in the deep seam' },
          { k: 'chronicle', text: '{player.name} dug for {victim.name} in the deep seam at {here.name}.' },
          ...witness('you dug into the fallen seam with your bare hands'),
        ],
      },
      {
        label: 'Carry the news home',
        effects: [
          tragedyDone,
          { k: 'kill', role: 'victim', cause: 'was crushed in a cave-in in the deep seam' },
          morale(-15),
          { k: 'chronicle', text: '{player.name} carried home the news that {victim.name} was dead.' },
        ],
        resultText: 'You walk home slowly, so that for a few more minutes nobody else has to know.',
      },
      {
        label: 'Curse the Golds who set the quota',
        effects: [
          tragedyDone,
          { k: 'kill', role: 'victim', cause: 'was crushed in a cave-in in the deep seam' },
          morale(-10),
          { k: 'loc', loc: 'here', field: 'unrest', d: 3 },
          { k: 'loc', loc: 'here', field: 'resentment', d: 5 },
          { k: 'chronicle', text: '{player.name} cursed the Golds aloud over the grave of {victim.name}.' },
        ],
        resultText:
          'You say it loud, in front of the whole crew: the seam was a grave the day they ordered it dug. ' +
          'Nobody agrees out loud. Nobody reports you either.',
      },
    ],
  },
];

const tragedyGate: Condition[] = [flag('a1.beat3'), notFlag('a1.beat4'), fromTurn(BEAT_FROM.tragedy)];

const tragedy: EventDef[] = SETTINGS.flatMap((s) =>
  VICTIMS.map((v): EventDef => ({
    id: `a1.spine.04_tragedy_${s.key}_${v.key}`,
    act: 1,
    kind: 'spine',
    unique: true,
    cast: v.cast,
    conditions: [...tragedyGate, ...s.conditions, ...v.when],
    title: s.title,
    text: `${s.text} It is ${v.who}`,
    choices: s.choices(v.key === 'clan' ? noWitness : witnessedBy('other')),
  })),
);

// ---------------------------------------------------------------------------------------------------------------
// Beat 5: Recruitment (the Lie revealed changes the scene; a second refusal is a quiet life)

const join = (resultText: string): ChoiceDef => ({
  label: 'Go with them',
  requires: [notFlag('a1.informed')],
  effects: [set('a1.joined'), { k: 'rep', fac: 'fac_sons', d: 15 }, { k: 'move', to: 'loc_yorkton' }],
  resultText,
});
const JOIN_TEXT =
  'You leave Lykos in the back of a supply crawler, under a tarp, with nothing but the clothes you wear. ' +
  'The city of Yorkton is the first sky you have ever stood under.';

const winTrust = (fail: Effect[]): ChoiceDef => ({
  label: 'Swear you were wrong to go to the Grays',
  requires: [flag('a1.informed')],
  effects: [
    {
      k: 'roll',
      stat: 'cunning',
      dc: 10,
      pass: [set('a1.joined'), { k: 'rep', fac: 'fac_sons', d: 15 }, { k: 'move', to: 'loc_yorkton' }],
      fail,
      passText: '{sons.firstName} watches you for a long time. "People change. Prove it." ' + JOIN_TEXT,
      failText: '"Informers don’t change," says {sons.firstName}, and the door closes.',
    },
  ],
});

export const quietLife: Effect = {
  k: 'end',
  status: 'quiet',
  text:
    'You go back down into the dark. You dig your seams and keep your head low and grow old in the tunnels. ' +
    'Nobody will sing about you. You live, and so do the people you keep close.',
};

const refuseFirst: ChoiceDef = {
  label: 'Say no',
  effects: [set('a1.sons_refused'), morale(-5)],
  resultText: '"We’ll ask once more," says {sons.firstName}. "After the next one they hang."',
};

const recruitGate: Condition[] = [
  flag('a1.beat4'),
  notFlag('a1.joined'),
  notFlag('a1.sons_refused'),
  fromTurn(BEAT_FROM.recruitment),
];

const recruitment: EventDef = {
  id: 'a1.spine.05_recruitment',
  act: 1,
  kind: 'spine',
  unique: true,
  cast: { sons: NAROL },
  conditions: [...recruitGate, { k: 'world', field: 'lieRevealed', v: false }],
  title: 'The Sons of Ares',
  text:
    '{sons.name} takes you through a tunnel that is not on any map, up and up, to a window cut in the rock. ' +
    'Outside there are trees. Rivers. Children playing in the open air. "Mars has been green for generations," ' +
    'he says. "They lied to us. Every quota, every Laurel, every hanging, for a lie. Help us end it."',
  choices: [join(JOIN_TEXT), winTrust([set('a1.sons_refused')]), refuseFirst],
};

const recruitmentHolo: EventDef = {
  id: 'a1.spine.05_recruitment_holo',
  act: 1,
  kind: 'spine',
  unique: true,
  cast: { sons: NAROL },
  conditions: [...recruitGate, { k: 'world', field: 'lieRevealed', v: true }],
  title: 'After the broadcast',
  text:
    'Everyone in Lykos has seen the broadcast by now: green fields over their heads, cities in the open air, the ' +
    'lie laid bare. {sons.name} doesn’t need to show you anything. "You know what they did. Knowing is not ' +
    'enough. We need someone who can go where we can’t."',
  choices: [join(JOIN_TEXT), winTrust([set('a1.sons_refused')]), refuseFirst],
};

const recruitmentAgain: EventDef = {
  id: 'a1.spine.05_recruitment_again',
  act: 1,
  kind: 'spine',
  unique: true,
  cast: { sons: NAROL },
  conditions: [
    flag('a1.sons_refused'),
    notFlag('a1.joined'),
    {
      // More of the world's cruelty in the tick that just ran (crackdowns are too common at Lykos to count).
      k: 'any',
      of: [
        { k: 'happened', type: 'riot', at: 'here' },
        { k: 'happened', type: 'revolt', at: 'here' },
        { k: 'happened', type: 'quota_raised' },
        { k: 'happened', type: 'npc_death', at: 'here' },
      ],
    },
  ],
  title: 'Once more',
  text:
    '{sons.name} is waiting outside your door after another bad week in Lykos. "This is the last time I ask. ' +
    'Come and fight, or go back to the drill and never think of us again."',
  choices: [join(JOIN_TEXT), winTrust([quietLife]), { label: 'Go back to the drill', effects: [quietLife] }],
};

const recruitmentGallows: EventDef = {
  id: 'a1.spine.05_recruitment_gallows',
  act: 1,
  kind: 'spine',
  unique: true,
  cast: { rescuer: optional(ANY_CELL) },
  conditions: [flag('a1.cut_down'), notFlag('a1.joined')],
  title: 'The second rope',
  text:
    'They hang you at dawn. The rope bites, the world goes red and then black. You wake on a table in a room ' +
    'that smells of oil, with a raw throat and a stranger’s face over yours. "The Grays saw you swing," says ' +
    'the stranger. "As far as the Society knows, you’re dead. That makes you very useful to the Sons of Ares."',
  choices: [
    {
      label: 'Ask what they need you for',
      effects: [
        set('a1.joined'),
        { k: 'rep', fac: 'fac_sons', d: 20 },
        { k: 'opinion', role: 'rescuer', d: 15 },
        { k: 'move', to: 'loc_yorkton' },
      ],
      resultText: 'They smuggle you out of Lykos in a body bag, which seems fair. Yorkton is the first sky you see.',
    },
    {
      label: 'Ask them to let you go home',
      effects: [set('a1.sons_refused'), morale(-10)],
      resultText:
        'They let you go back down under another name. Nobody looks twice at one more Red in the tunnels. ' +
        '"We’ll ask again," the stranger says.',
    },
  ],
};

const RECRUIT_CELL_TEXT =
  '{sons.name} of the Sons of Ares takes you through a tunnel that is not on any map, up to a window cut in the ' +
  'rock. Outside there are trees. Rivers. Children playing in the open air. "Mars has been green for generations. ' +
  'They lied to us. Every quota, every Laurel, every hanging, for a lie. Help us end it."';

const recruit: EventDef[] = [
  ...withCellFallback(recruitment, 'sons', RECRUIT_CELL_TEXT),
  ...withCellFallback(
    recruitmentHolo,
    'sons',
    'Everyone in Lykos has seen the broadcast: green fields overhead, cities in the open air, the lie laid bare. ' +
      '{sons.name} of the Sons of Ares finds you after shift. "Knowing is not enough. We need someone who can go ' +
      'where we can’t."',
  ),
  ...withCellFallback(
    recruitmentAgain,
    'sons',
    '{sons.name} of the Sons of Ares is waiting outside your door after another bad week in Lykos. "This is the ' +
      'last time we ask. Come and fight, or go back to the drill and never think of us again."',
  ),
  recruitmentGallows,
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6: Carving (the pain → the mirror → the lessons; ends Act 1)

// The mirror and the lessons are only reached by the chain: a1.carving keeps them from being drawn on their own.
const underTheKnife: Effect[] = [
  set('a1.carving'),
  { k: 'chronicle', text: '{player.name} went under the Carver’s knives in Yorkton.' },
  { k: 'chain', event: 'a1.spine.06_carving_mirror' },
];

const carving: EventDef = {
  id: 'a1.spine.06_carving',
  act: 1,
  kind: 'spine',
  unique: true,
  cast: { leader: DANCER, carver: optional({ tags: ['carver'] }) },
  conditions: [flag('a1.joined'), fromTurn(BEAT_FROM.carving)],
  title: 'The Carver’s table',
  text:
    'A workshop under Yorkton, all steel and humming tanks. {leader.name} lays it out plainly: the Golds can’t ' +
    'be beaten from below. So the Sons will put a Red among them. You. The Carver, a Violet with quick hands and a ' +
    'price for everything, is already laying out the knives.',
  choices: [
    {
      label: 'Lie down and bite the strap',
      effects: [health(-10), morale(5), { k: 'opinion', role: 'carver', d: 5 }, ...underTheKnife],
      resultText: 'They make you taller. They break your bones and set them longer. It goes on for weeks.',
    },
    {
      label: 'Ask {leader.firstName} why it has to be you',
      effects: [health(-10), { k: 'opinion', role: 'leader', d: 5 }, ...underTheKnife],
      resultText:
        '"Because you have already lost what they can take," says {leader.firstName}. Then the drugs take ' +
        'you under, and the knives go to work for weeks.',
    },
  ],
};

const carvingMirror: EventDef = {
  id: 'a1.spine.06_carving_mirror',
  act: 1,
  kind: 'spine',
  unique: true,
  conditions: [flag('a1.carving')],
  title: 'The mirror',
  text:
    'When the bandages come off, someone holds up a mirror. A stranger looks back: tall, golden-skinned, with ' +
    'eyes like hot metal. Your hands are smooth. The scars of the mine are gone.',
  choices: [
    {
      label: 'Look for yourself in the gold',
      effects: [{ k: 'carve', presentAs: 'gold' }, morale(-5), { k: 'chain', event: 'a1.spine.06_carving_lessons' }],
      resultText: 'You find it in the end, in the set of the jaw. It is very small.',
    },
    {
      label: 'Smile, and watch the stranger smile back',
      effects: [{ k: 'carve', presentAs: 'gold' }, morale(5), { k: 'chain', event: 'a1.spine.06_carving_lessons' }],
      resultText: 'The smile is a Gold’s smile. Good. You will need it.',
    },
  ],
};

export const carvingLessons: EventDef = {
  id: 'a1.spine.06_carving_lessons',
  act: 1,
  kind: 'spine',
  unique: true,
  cast: { tutor: optional({ tags: ['etiquette-tutor'] }) },
  conditions: [flag('a1.carving')],
  title: 'Lessons',
  text:
    'A patient Pink tutor arrives each morning. A Gold must walk, eat, speak and sneer like one, and you were ' +
    'raised to bow. You learn how to hold a fork, how to stand in a doorway, how to look through a servant as if ' +
    'there were nobody there.',
  choices: [
    {
      label: 'Practise until your jaw aches',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 8,
          pass: [{ k: 'stat', stat: 'bearing', d: 3 }],
          fail: [{ k: 'stat', stat: 'bearing', d: 1 }],
          passText: 'By the end even the tutor forgets, for a moment, what you were.',
          failText: 'You learn the forms. The habit of bowing is harder to kill.',
        },
        { k: 'opinion', role: 'tutor', d: 10 },
        { k: 'setAct', act: 2 },
      ],
    },
    {
      label: 'Learn the manners, keep the anger',
      effects: [{ k: 'stat', stat: 'bearing', d: 1 }, morale(10), { k: 'setAct', act: 2 }],
      resultText:
        'You learn enough to pass. Underneath it you keep the mines, the gallows and the songs. You will need ' +
        'them too.',
    },
  ],
};

const carvingScene: EventDef[] = [
  ...withCellFallback(
    carving,
    'leader',
    'A workshop under Yorkton, all steel and humming tanks. {leader.name} of the Sons lays it out plainly: the ' +
      'Golds can’t be beaten from below. So the Sons will put a Red among them. You. The Carver, a Violet ' +
      'with quick hands and a price for everything, is already laying out the knives.',
  ),
  carvingMirror,
  carvingLessons,
];

export const act1Spine: readonly EventDef[] = [
  quotaDay,
  ...family,
  ...whispers,
  ...tragedy,
  ...recruit,
  ...carvingScene,
];
