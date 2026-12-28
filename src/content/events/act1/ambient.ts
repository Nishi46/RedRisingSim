import type { Condition, EventDef } from '../../../sim/events/dsl';

// Act 1 ambient cards (docs/ACT1_STORY.md, "Ambient pool"): the everyday life of Clan Omicron in the mines of Lykos,
// drawn when no spine beat or world reaction comes first. Four themes: the mines, family and clan, the Grays and
// Coppers, and the Sons' shadow. The seven cards that cast nobody (gas pocket, drill jam, double shift, rest day, funeral dance,
// slogan, coded song) have no conditions, so some card is always eligible and Act 1 never stalls. Every card has at least
// one choice with no `requires`, so it can always be answered.

// Lykos starts at oppression 60 (src/content/locations.ts), so the Grays cards grow likelier only once a crackdown pushes it higher.
const highOppression: Condition = { k: 'loc', loc: 'here', field: 'oppression', op: '>=', v: 70 };
const highUnrest: Condition = { k: 'loc', loc: 'here', field: 'unrest', op: '>=', v: 60 };
const sonsTrust: Condition = { k: 'rep', fac: 'fac_sons', op: '>=', v: 20 };

/**
 * Only the original Red's: a brother full of dares, a sweetheart's flower, a contact from another clan. Darrow has his
 * own versions, for his own people (darrow/act1Ambient.ts).
 */
const ORIGINAL_ONLY: Condition = { k: 'playing', npc: null };

// For variants. `a1.*` flags are the original Red's unless Darrow's cards set them too (a1.sons_contact, a1.knows_song);
// where he has his own, both are asked.
const flag = (f: string): Condition => ({ k: 'flag', flag: f });
const either = (...of: Condition[]): Condition => ({ k: 'any', of });
const not = (c: Condition): Condition => ({ k: 'not', c });
const warOn: Condition = { k: 'world', field: 'atWar', v: true };
const crackdownLately: Condition = { k: 'happened', type: 'crackdown', at: 'here', within: 2 };
const knowsLaurel = either(flag('a1.knows_laurel'), flag('d1.knows_laurel'));
const informed = either(flag('a1.informed'), flag('d1.informed'));
/** The tragedy has happened, and the original Red is still in Lykos (joining the Sons moves them to Yorkton). */
const bereavedInLykos: Condition[] = [flag('a1.beat4'), not(flag('a1.joined'))];
/** Hurt enough that a shift is hard and a day in bed is a gift. */
const hurt: Condition = { k: 'player', field: 'health', op: '<', v: 60 };

/** A Red of the clans who works beside the player. Twenty of them at the start, so this role almost always casts. */
const clansfolk = { color: ['red' as const], tags: ['clan'], sameLocationAsPlayer: true };

// ---- The mines ----

const gasPocket: EventDef = {
  id: 'a1.mine.gas_pocket',
  act: 1,
  kind: 'ambient',
  cooldown: 4,
  weight: 10,
  title: 'Gas in the seam',
  text: 'Your drill bites into soft rock and a thin hiss starts. The air tastes of rotten eggs. The rest of the crew is two bends back.',
  variants: [
    {
      text:
        'Rotten eggs, faint, and then not faint. Something is hissing out of the soft rock under your drill. ' +
        'You look round for the crew. They are two bends back.',
    },
    {
      text:
        'The drill goes in too easily. You have time to think that, and then the rock starts to hiss. The ' +
        'stink of rotten eggs comes a breath later. The crew is two bends back.',
    },
    {
      when: [warOn],
      text:
        'The foreman wants the carts faster, because of the war. So you are drilling fast when the bit hits ' +
        'soft rock and a thin hiss starts. Rotten eggs. The crew is two bends back.',
    },
  ],
  choices: [
    {
      label: 'Seal the crack and warn the crew',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 8,
          pass: [{ k: 'player', field: 'morale', d: 4 }],
          fail: [{ k: 'player', field: 'health', d: -5 }],
          passText: 'You pack the crack with clay and shout the warning. Nobody coughs blood tonight.',
          failText: 'The clay slips. You breathe in more than you meant to, and your head pounds for days.',
        },
      ],
    },
    {
      label: 'Drill on through: the quota will not wait',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [
            { k: 'player', field: 'morale', d: 5 },
            { k: 'rep', fac: 'fac_augustus', d: 2 },
          ],
          fail: [{ k: 'player', field: 'health', d: -8 }],
          passText: 'You punch through before the pocket fills the tunnel. The cart rolls out heavy.',
          failText: 'The gas hits you like a fist. The crew drags you out by the ankles.',
        },
      ],
    },
    {
      label: 'Back out and lose the shift',
      effects: [{ k: 'player', field: 'morale', d: -4 }],
      resultText: 'You live. The tally board marks your crew short again.',
    },
  ],
};

const drillJam: EventDef = {
  id: 'a1.mine.drill_jam',
  act: 1,
  kind: 'ambient',
  cooldown: 5,
  weight: 10,
  title: 'The drill jams',
  text: 'Halfway down the shaft the drill grinds, shudders and stops. Smoke curls from the housing.',
  variants: [
    {
      text:
        'The drill has coughed since the start of the shift. Halfway down the shaft it screams once and ' +
        'locks solid, smoking.',
    },
    {
      text:
        'The drill stops dead halfway down the shaft. Smoke curls from the housing. The crew looks at it, ' +
        'and then at you.',
    },
    {
      when: [crackdownLately],
      text:
        'With the crackdown on, it is a bad time to stand idle. Halfway down the shaft the drill grinds, ' +
        'smokes and stops anyway.',
    },
  ],
  choices: [
    {
      label: 'Open the housing and fix it yourself',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 9,
          pass: [{ k: 'player', field: 'morale', d: 6 }],
          fail: [{ k: 'player', field: 'health', d: -4 }],
          passText: 'A bent tooth, a cracked seal. You fix both with wire and spit. The old hands nod at you.',
          failText: 'Something hot spits out of the housing and burns your hand.',
        },
      ],
    },
    {
      label: 'Kick it until it starts',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 8,
          pass: [{ k: 'player', field: 'morale', d: 3 }],
          fail: [{ k: 'player', field: 'health', d: -4 }],
          passText: 'Three kicks and it roars back. Not the right way, but it works.',
          failText: 'It starts all at once and jerks you into the wall.',
        },
      ],
    },
    {
      label: 'Send for the Copper technicians',
      effects: [
        { k: 'rep', fac: 'fac_augustus', d: 2 },
        { k: 'player', field: 'morale', d: -3 },
      ],
      resultText: 'They come after half a shift, fine the crew for the delay, and leave.',
    },
  ],
};

const pitviper: EventDef = {
  id: 'a1.mine.pitviper',
  act: 1,
  kind: 'ambient',
  cooldown: 6,
  weight: 8,
  cast: { mate: clansfolk },
  title: 'Pitviper',
  text: 'A pitviper uncoils from a crack beside {mate.firstName}, who has frozen with one hand on the cart.',
  variants: [
    {
      text:
        '"Don’t," you say, and {mate.firstName} doesn’t. One hand on the cart, not breathing. A pitviper is ' +
        'coming out of the crack beside that hand.',
    },
    {
      text:
        'It looks like a loose cable until it lifts its head. {mate.firstName} has seen the pitviper too, ' +
        'and stands frozen, one hand on the cart.',
    },
  ],
  choices: [
    {
      label: 'Cut it in half with the drill',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 9,
          pass: [
            { k: 'player', field: 'morale', d: 6 },
            { k: 'opinion', role: 'mate', d: 15 },
            { k: 'remember', role: 'mate', kind: 'saved', note: 'you cut a pitviper in half before it could strike' },
          ],
          fail: [
            { k: 'player', field: 'health', d: -8 },
            { k: 'opinion', role: 'mate', d: 10 },
          ],
          passText: 'The snake comes apart in two pieces. {mate.firstName} laughs too loud and slaps your back.',
          failText: 'You kill it, but not before it bites your calf. The leg swells for a week.',
        },
      ],
    },
    {
      label: 'Tell {mate.firstName} to back away slowly',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 8,
          pass: [{ k: 'opinion', role: 'mate', d: 5 }],
          fail: [
            { k: 'player', field: 'morale', d: -5 },
            { k: 'opinion', role: 'mate', d: -10 },
          ],
          passText: 'Step by step, {mate.firstName} gets clear. The snake loses interest.',
          failText: 'The snake strikes. {mate.firstName} lives, but swears you froze.',
        },
      ],
    },
    {
      label: 'Run for help',
      effects: [
        { k: 'player', field: 'morale', d: -4 },
        { k: 'opinion', role: 'mate', d: -5 },
        { k: 'remember', role: 'mate', kind: 'wronged', note: 'you ran and left them alone with a pitviper' },
      ],
      resultText:
        'By the time you come back with a lamp and two diggers, the snake is gone. So is your nerve, a little.',
    },
  ],
};

const stolenCart: EventDef = {
  id: 'a1.mine.stolen_cart',
  act: 1,
  kind: 'ambient',
  cooldown: 6,
  weight: 8,
  weightMods: [{ when: { k: 'world', field: 'quotaShortfall', v: true }, mul: 2 }],
  cast: { thief: clansfolk },
  title: 'A full cart goes missing',
  text: "Your crew's full cart is gone from the lift. You catch {thief.firstName} of another clan pushing it toward their own tally.",
  variants: [
    {
      text:
        'It took your crew most of a shift to fill that cart. Now {thief.firstName} of another clan is ' +
        'leaning into it, halfway down the tunnel from the lift, headed for their own tally.',
    },
    {
      text:
        'You find your crew’s cart by the squeal of its bad wheel. It is still full. {thief.firstName}, from ' +
        'another clan, is pushing it toward their own tally.',
    },
    {
      when: [{ k: 'happened', type: 'quota_raised', within: 4 }],
      text:
        'Since the quota went up, nobody leaves a full cart alone. Your crew did. You catch ' +
        '{thief.firstName} of another clan pushing it away from the lift, toward their own tally.',
    },
  ],
  choices: [
    {
      label: 'Take it back by force',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [
            { k: 'player', field: 'morale', d: 6 },
            { k: 'opinion', role: 'thief', d: -15 },
          ],
          fail: [
            { k: 'player', field: 'health', d: -7 },
            { k: 'opinion', role: 'thief', d: -10 },
          ],
          passText: 'A short, ugly fight. The cart comes back with you.',
          failText: '{thief.firstName} has friends nearby. You limp home with no cart.',
        },
      ],
    },
    {
      label: 'Let it go: they are as hungry as you',
      effects: [
        { k: 'player', field: 'morale', d: -5 },
        { k: 'opinion', role: 'thief', d: 15 },
        { k: 'remember', role: 'thief', kind: 'spared', note: 'you let them keep the cart they stole from your crew' },
      ],
      resultText: '{thief.firstName} meets your eye and nods. Your crew eats thin this week.',
    },
    {
      label: 'Report it to the Copper clerk',
      effects: [
        { k: 'rep', fac: 'fac_augustus', d: 3 },
        { k: 'rep', fac: 'fac_sons', d: -2 },
        { k: 'opinion', role: 'thief', d: -25 },
        { k: 'loc', loc: 'here', field: 'resentment', d: 1 },
        { k: 'remember', role: 'thief', kind: 'betrayed', note: 'you reported their stolen cart to the Copper clerk' },
      ],
      resultText: 'The clerk docks the other clan. Nobody in the tunnels thanks you for bringing a Copper into it.',
    },
  ],
};

const helldiverRace: EventDef = {
  id: 'a1.mine.helldiver_race',
  act: 1,
  kind: 'ambient',
  cooldown: 8,
  weight: 6,
  // Darrow, of Lambda: the world may have killed him already, and then this card simply never comes.
  cast: { racer: { color: ['red'], tags: ['lambda', 'helldiver'], sameLocationAsPlayer: true } },
  title: 'A race in the deep seam',
  text: 'The young Helldivers race to the bottom of a new shaft. {racer.firstName} of Lambda leads, fast and reckless.',
  variants: [
    {
      text:
        'They have opened a new shaft, and nobody has told the young Helldivers to stay out of it, so by the end ' +
        'of the shift they are lined up along the lip. The bottom is a long way down. {racer.firstName} of Lambda' +
        ' goes first, and does not look before jumping.',
    },
  ],
  choices: [
    {
      label: 'Race them',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 11,
          pass: [
            { k: 'player', field: 'morale', d: 8 },
            { k: 'opinion', role: 'racer', d: 10 },
          ],
          fail: [{ k: 'player', field: 'health', d: -6 }],
          passText: 'You touch the bottom a breath behind {racer.firstName}. The whole tunnel hears about it.',
          failText: 'You take a turn too fast and scrape half the skin off your arm.',
        },
      ],
    },
    {
      label: 'Cheer from the ledge',
      effects: [{ k: 'player', field: 'morale', d: 3 }],
      resultText: '{racer.firstName} wins, of course. For one hour, nobody talks about the quota.',
    },
    {
      label: 'Bet your ration on the race',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [{ k: 'player', field: 'morale', d: 6 }],
          fail: [
            { k: 'player', field: 'morale', d: -4 },
            { k: 'player', field: 'health', d: -3 },
          ],
          passText: 'You bet on {racer.firstName}. You eat well tonight.',
          failText: 'You bet against {racer.firstName}. You go to bed hungry.',
        },
      ],
    },
  ],
};

const doubleShift: EventDef = {
  id: 'a1.mine.double_shift',
  act: 1,
  kind: 'ambient',
  cooldown: 5,
  weight: 10,
  weightMods: [
    { when: { k: 'world', field: 'quotaShortfall', v: true }, mul: 2 },
    { when: highOppression, mul: 2 },
  ],
  title: 'Double shift',
  text: 'The foreman posts it at the lift: {player.clan} works a double shift. The extra yield goes on Gamma tally, not yours.',
  variants: [
    {
      text:
        '"All of you," says the foreman, before anyone asks which crew. {player.clan} works a double shift. ' +
        'The notice at the lift says where the extra yield goes: on Gamma’s tally.',
    },
    {
      text:
        'Someone has chalked a 2 beside {player.clan} on the board at the lift: a double shift, the extra to ' +
        'count for Gamma. A boy rubs it out. The foreman chalks it in again, larger.',
    },
    {
      when: [knowsLaurel],
      text:
        '{player.clan} works a double shift, the extra yield to Gamma’s tally. At the lift people curse ' +
        'Gamma. You know why Gamma is let win. The curses are part of it.',
    },
    {
      when: [hurt],
      text:
        'You read the notice at the lift twice. {player.clan}, double shift, the extra yield to Gamma’s ' +
        'tally. You still hurt from the shifts you have already done.',
    },
  ],
  choices: [
    {
      label: 'Work it and keep your head down',
      effects: [
        { k: 'player', field: 'health', d: -5 },
        { k: 'rep', fac: 'fac_augustus', d: 2 },
      ],
      resultText: 'Sixteen hours. You fall asleep before you finish your soup.',
    },
    {
      label: 'Lead the crew in a work song',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 8,
          pass: [
            { k: 'player', field: 'morale', d: 6 },
            { k: 'player', field: 'health', d: -3 },
          ],
          fail: [
            { k: 'player', field: 'morale', d: -3 },
            { k: 'player', field: 'health', d: -5 },
          ],
          passText: 'The crew picks up the beat. The hours go faster when you sing.',
          failText: 'You forget the second verse. The silence after is worse.',
        },
      ],
    },
    {
      label: 'Slip off early through the old vents',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [{ k: 'player', field: 'morale', d: 4 }],
          fail: [
            { k: 'player', field: 'morale', d: -6 },
            { k: 'rep', fac: 'fac_augustus', d: -3 },
          ],
          passText: 'Nobody counts heads in the dark. You sleep a whole night.',
          failText: 'A Gray counts heads. Your name goes on a list.',
        },
      ],
    },
  ],
};

// ---- Family and clan ----

const sorchaCough: EventDef = {
  id: 'a1.clan.sorcha_cough',
  act: 1,
  kind: 'ambient',
  cooldown: 7,
  weight: 8,
  cast: { mother: { color: ['red'], tags: ['player-family', 'parent'], sameLocationAsPlayer: true } },
  title: "{mother.firstName}'s cough",
  text: '{mother.firstName} coughs through the night again, the deep wet cough of the gear rooms. In the morning she says it is nothing.',
  variants: [
    {
      text:
        'You wake because the coughing has stopped. {mother.firstName} is sitting on the edge of the bunk with a ' +
        'rag held to her mouth, waiting for the next one. It is the gear rooms that do it. She sees you looking. ' +
        '"Dust," she says. "Go back to sleep."',
    },
  ],
  choices: [
    {
      label: 'Trade your ration for medicine',
      effects: [
        { k: 'player', field: 'health', d: -3 },
        { k: 'player', field: 'morale', d: 4 },
        { k: 'opinion', role: 'mother', d: 10 },
        { k: 'remember', role: 'mother', kind: 'owed', note: 'you went hungry to buy medicine for that wet cough' },
      ],
      resultText: 'The medicine is bitter and weak, but she sleeps. You go hungry and do not mind.',
    },
    {
      label: 'Ask the Yellow at the clinic to see her',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [
            { k: 'player', field: 'morale', d: 6 },
            { k: 'opinion', role: 'mother', d: 10 },
          ],
          fail: [{ k: 'player', field: 'morale', d: -5 }],
          passText: 'You talk the right way, and the doctor listens. He gives her a real cure.',
          failText: 'The doctor does not look up. Reds wait their turn, he says. The turn never comes.',
        },
      ],
    },
    {
      label: 'Believe her when she says it is nothing',
      effects: [{ k: 'player', field: 'morale', d: -3 }],
      resultText: 'You want to believe her. Some nights you even do.',
    },
  ],
};

const tadhgDare: EventDef = {
  id: 'a1.clan.tadhg_dare',
  act: 1,
  kind: 'ambient',
  cooldown: 6,
  weight: 9,
  cast: { brother: { color: ['red'], tags: ['player-family', 'sibling'], sameLocationAsPlayer: true } },
  conditions: [ORIGINAL_ONLY],
  title: "{brother.firstName}'s dare",
  text: '{brother.firstName} grins and points up the dry shaft. Climb it to the vent grate and touch the cold air, he says. He did it at your age.',
  variants: [
    {
      text:
        '{brother.firstName} has been smiling at you all through supper, and that is never good. It is the dry ' +
        'shaft again. There is a grate at the top where the air comes in cold. "I touched it when I was your ' +
        'age," says {brother.firstName}. "I only cried the once."',
    },
  ],
  choices: [
    {
      label: 'Take the dare',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 9,
          pass: [
            { k: 'player', field: 'morale', d: 8 },
            { k: 'opinion', role: 'brother', d: 10 },
          ],
          fail: [
            { k: 'player', field: 'health', d: -7 },
            { k: 'opinion', role: 'brother', d: 5 },
          ],
          passText: 'The air at the grate is cold and smells of nothing at all. {brother.firstName} whoops below you.',
          failText:
            'Your foot slips at the top. {brother.firstName} breaks your fall and swears he will never dare you again.',
        },
      ],
    },
    {
      label: 'Laugh and refuse',
      effects: [
        { k: 'player', field: 'morale', d: 2 },
        { k: 'opinion', role: 'brother', d: -5 },
      ],
      resultText: '{brother.firstName} calls you a coward, then shares his water with you anyway.',
    },
    {
      label: 'Talk him out of his next, worse idea',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [
            { k: 'player', field: 'morale', d: 4 },
            { k: 'opinion', role: 'brother', d: 5 },
          ],
          fail: [{ k: 'opinion', role: 'brother', d: -8 }],
          passText: 'For once, he listens. He even looks a little ashamed.',
          failText: 'He hears only that you think he is a fool.',
        },
      ],
    },
  ],
};

const clanWedding: EventDef = {
  id: 'a1.clan.wedding',
  act: 1,
  kind: 'ambient',
  cooldown: 8,
  weight: 7,
  cast: { groom: clansfolk },
  title: 'A wedding in the common',
  text: '{groom.firstName} is getting married. There is fermented mushroom drink, a fiddle with three strings, and the whole tunnel is invited.',
  variants: [
    {
      text:
        'Somebody has hung lamps all down the tunnel, so it must be a wedding. It is {groom.firstName}’s. The ' +
        'fiddle is short of a string and nobody can hear it anyway. They have been brewing the mushroom drink for' +
        ' a month, and it has begun to eat the barrel.',
    },
  ],
  choices: [
    {
      label: 'Dance until your legs give out',
      effects: [
        { k: 'player', field: 'morale', d: 8 },
        { k: 'player', field: 'health', d: 3 },
      ],
      resultText: 'You dance every song. For one night the mine is far away.',
    },
    {
      label: 'Help with the feast',
      effects: [
        { k: 'player', field: 'morale', d: 4 },
        { k: 'player', field: 'health', d: 4 },
        { k: 'opinion', role: 'groom', d: 10 },
        { k: 'remember', role: 'groom', kind: 'owed', note: 'you carried the soup pot at their wedding feast' },
      ],
      resultText:
        '{groom.firstName} tells everyone who carried the soup pot, and the cook makes sure you eat your fill.',
    },
    {
      label: 'Drink too much of the mushroom stuff',
      effects: [
        { k: 'player', field: 'morale', d: 6 },
        { k: 'player', field: 'health', d: -3 },
      ],
      resultText: 'A fine night. A terrible morning.',
    },
  ],
};

const clanBirth: EventDef = {
  id: 'a1.clan.birth',
  act: 1,
  kind: 'ambient',
  cooldown: 7,
  weight: 7,
  weightMods: [{ when: { k: 'happened', type: 'birth', at: 'here', within: 2 }, mul: 3 }],
  cast: { mother: clansfolk },
  title: 'A new child',
  text: '{mother.firstName} has given birth in the night. The baby is small and loud. Half the tunnel comes to look.',
  variants: [
    {
      text:
        'There is a queue at {mother.firstName}’s door, and for once it isn’t for rations. The baby came in the ' +
        'night, very small and very angry. The old women are already arguing over whose nose it has.',
    },
  ],
  choices: [
    {
      label: 'Bring part of your ration as a gift',
      effects: [
        { k: 'player', field: 'health', d: -3 },
        { k: 'player', field: 'morale', d: 6 },
        { k: 'opinion', role: 'mother', d: 15 },
        { k: 'remember', role: 'mother', kind: 'owed', note: 'you gave part of your ration for their newborn' },
      ],
      resultText: '{mother.firstName} cries a little and lets you hold the child.',
    },
    {
      label: 'Help the midwife',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 8,
          pass: [
            { k: 'player', field: 'morale', d: 6 },
            { k: 'opinion', role: 'mother', d: 10 },
          ],
          fail: [{ k: 'player', field: 'morale', d: -3 }],
          passText: 'You know the old herbs. The fever does not come.',
          failText: 'You get in the way. The midwife sends you out.',
        },
      ],
    },
    {
      label: 'Stay out of the crowd',
      effects: [{ k: 'player', field: 'morale', d: 2 }],
      resultText: 'You hear the baby through the rock wall all night. It is a good sound.',
    },
  ],
};

const restDay: EventDef = {
  id: 'a1.clan.rest_day',
  act: 1,
  kind: 'ambient',
  cooldown: 4,
  weight: 8,
  // Likelier when the player is hurt: the clan looks after its own.
  weightMods: [{ when: { k: 'player', field: 'health', op: '<', v: 40 }, mul: 2 }],
  title: 'A rest day',
  text: 'The lifts are down for repair, and for once the whole clan has a day with no shift. The common smells of boiled roots.',
  variants: [
    {
      text:
        'Something in the lift house has burned through, so there is no shift for anyone in the clan. People ' +
        'stand about the common with bowls of boiled roots, not sure what to do.',
    },
    {
      when: [hurt],
      text:
        'You hear it lying down: the lifts are broken, and the whole clan has a day with no shift. ' +
        'Everything that hurts can go on hurting in bed. The common smells of boiled roots.',
    },
    {
      when: [...bereavedInLykos],
      text:
        'The lifts are down, and the whole clan has a day to notice who is not here. Roots are boiling in ' +
        'the common. People sit closer together on the benches than they used to.',
    },
  ],
  choices: [
    {
      label: 'Sleep the whole day',
      effects: [{ k: 'player', field: 'health', d: 10 }],
      resultText: 'You sleep like a stone and wake up stiff and almost whole.',
    },
    {
      label: 'Mend your gear and your boots',
      effects: [
        { k: 'player', field: 'health', d: 5 },
        { k: 'player', field: 'morale', d: 2 },
      ],
      resultText: 'New straps, a patched sole. Small things that keep a digger alive.',
    },
    {
      label: 'Spend it in the common with the clan',
      effects: [
        { k: 'player', field: 'morale', d: 6 },
        { k: 'player', field: 'health', d: 2 },
      ],
      resultText: 'Old jokes, hot soup, someone playing a reed pipe badly. It is enough.',
    },
  ],
};

const funeralDance: EventDef = {
  id: 'a1.clan.funeral_dance',
  act: 1,
  kind: 'ambient',
  cooldown: 6,
  weight: 8,
  weightMods: [{ when: { k: 'happened', type: 'npc_death', at: 'here', within: 2 }, mul: 3 }],
  title: 'The funeral dance',
  text: 'An old digger of the clan is gone. The clans gather in the common to dance for the dead, the way they always have.',
  variants: [
    {
      text:
        'An old digger of the clan has died, and only of age, which is rare enough to repeat. The clans make ' +
        'their long lines in the common. Nobody has to call the steps.',
    },
    {
      when: [...bereavedInLykos],
      text:
        'The clans have come to the common to dance for an old digger. You have a death of your own to dance ' +
        'for. The line opens, and there is a space in it your size.',
    },
    {
      when: [{ k: 'happened', type: 'npc_death', at: 'here', within: 2 }],
      text:
        'The deaths are coming close together in {here.name}. This dance is for an old digger. The clans ' +
        'find their places quickly, like people who have had practice.',
    },
  ],
  choices: [
    {
      label: 'Join the dance',
      effects: [{ k: 'player', field: 'morale', d: 6 }],
      resultText: 'Feet on stone, hands on shoulders. Grief is easier to carry in a line of people.',
    },
    {
      label: 'Dance the forbidden steps the elders taught you',
      effects: [
        { k: 'player', field: 'morale', d: 8 },
        { k: 'rep', fac: 'fac_sons', d: 2 },
        { k: 'rep', fac: 'fac_augustus', d: -3 },
        { k: 'loc', loc: 'here', field: 'resentment', d: 2 },
      ],
      resultText: 'The Grays at the door stiffen. Nobody stops dancing.',
    },
    {
      label: 'Keep watch at the door for Grays',
      effects: [
        { k: 'player', field: 'morale', d: 2 },
        { k: 'rep', fac: 'fac_sons', d: 1 },
      ],
      resultText: 'You stand in the dark and listen to the feet. Someone has to.',
    },
  ],
};

const redFlower: EventDef = {
  id: 'a1.clan.red_flower',
  act: 1,
  kind: 'ambient',
  cooldown: 8,
  weight: 7,
  cast: { beloved: { color: ['red'], tags: ['player-family', 'beloved'], sameLocationAsPlayer: true } },
  conditions: [ORIGINAL_ONLY],
  title: 'A red flower',
  text: 'A red flower grows in the vent gardens, the colour of a fresh cut. {beloved.firstName} once said it was the only beautiful thing down here.',
  variants: [
    {
      text:
        'You take the long way home, through the vent gardens, and there among the grey beds is one red flower. ' +
        '{beloved.firstName} stopped here once, on a bad day, and said there was nothing else down here worth ' +
        'looking at.',
    },
  ],
  choices: [
    {
      label: 'Pick one for {beloved.firstName}',
      effects: [
        { k: 'player', field: 'morale', d: 6 },
        { k: 'opinion', role: 'beloved', d: 12 },
      ],
      resultText: '{beloved.firstName} wears it in her hair and tells you not to look so pleased with yourself.',
    },
    {
      label: 'Climb to the high bed, where the best ones grow',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [
            { k: 'player', field: 'morale', d: 8 },
            { k: 'opinion', role: 'beloved', d: 20 },
          ],
          fail: [
            { k: 'player', field: 'health', d: -6 },
            { k: 'opinion', role: 'beloved', d: 8 },
          ],
          passText: 'The flower is perfect. {beloved.firstName} is quiet for a long time, then kisses you.',
          failText: 'You fall the last few metres. {beloved.firstName} laughs and cries and binds your ankle.',
        },
      ],
    },
    {
      label: 'Leave the flowers where they grow',
      effects: [{ k: 'player', field: 'morale', d: 1 }],
      resultText: 'The Grays fine anyone who picks them anyway.',
    },
  ],
};

// ---- The Grays and Coppers ----

const rationAudit: EventDef = {
  id: 'a1.gray.ration_audit',
  act: 1,
  kind: 'ambient',
  cooldown: 6,
  weight: 7,
  weightMods: [{ when: highOppression, mul: 3 }],
  cast: { clerk: { color: ['copper'], tags: ['administrator'], sameLocationAsPlayer: true } },
  title: 'Ration audit',
  text: '{clerk.firstName}, a Copper clerk with a data pad, goes door to door counting what each family has left.',
  variants: [
    {
      text:
        'You can hear the clerk coming, door by door: a knock, a silence, the click of a stylus. ' +
        '{clerk.firstName} is counting what each family has left to eat. It is not so that anyone can be given ' +
        'more.',
    },
  ],
  choices: [
    {
      label: 'Show everything and hope',
      effects: [
        { k: 'player', field: 'morale', d: -5 },
        { k: 'player', field: 'health', d: -2 },
      ],
      resultText: 'The clerk finds a surplus of two days and takes it back.',
    },
    {
      label: 'Hide a sack under the floor stone',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [
            { k: 'player', field: 'health', d: 6 },
            { k: 'player', field: 'morale', d: 3 },
          ],
          fail: [
            { k: 'player', field: 'health', d: -5 },
            { k: 'rep', fac: 'fac_augustus', d: -5 },
          ],
          passText: '{clerk.firstName} steps right over it. Your family eats.',
          failText: 'The stone rocks under the clerk. The Grays take the sack and your next week of rations.',
        },
      ],
    },
    {
      label: 'Slip the clerk something from the black market',
      effects: [
        { k: 'player', field: 'morale', d: -2 },
        { k: 'rep', fac: 'fac_augustus', d: 2 },
        { k: 'opinion', role: 'clerk', d: 10 },
        {
          k: 'remember',
          role: 'clerk',
          kind: 'witnessed',
          note: 'you slipped them black-market goods at the ration audit',
        },
      ],
      resultText: '{clerk.firstName} pockets it and miscounts on purpose. You hate how easy it was.',
    },
  ],
};

const almostKind: EventDef = {
  id: 'a1.gray.almost_kind',
  act: 1,
  kind: 'ambient',
  cooldown: 8,
  weight: 6,
  weightMods: [{ when: highOppression, mul: 2 }],
  cast: { guard: { color: ['gray'], tags: ['garrison'], sameLocationAsPlayer: true } },
  title: 'A Gray with a canteen',
  text: 'After a long shift a Gray named {guard.firstName} holds out a canteen of clean water. Nobody is watching.',
  variants: [
    {
      text:
        'You are so dry after the shift that you take it for a joke: a Gray named {guard.firstName}, alone ' +
        'in the tunnel, holding out a canteen of clean water.',
    },
    {
      when: [crackdownLately],
      text:
        'Since the crackdown people notice who talks to Grays. But the tunnel is empty, and a Gray named ' +
        '{guard.firstName} is holding out a canteen of clean water.',
    },
  ],
  choices: [
    {
      label: 'Drink, and thank {guard.firstName} by name',
      effects: [
        { k: 'player', field: 'health', d: 6 },
        { k: 'rep', fac: 'fac_augustus', d: 2 },
        { k: 'opinion', role: 'guard', d: 15 },
        { k: 'flag', flag: 'a1.amb.gray_friend', v: true },
        {
          k: 'remember',
          role: 'guard',
          kind: 'witnessed',
          note: 'you thanked them by name for a canteen of water in the mines',
        },
      ],
      resultText: '{guard.firstName} shrugs and says to remember who was decent. You will.',
    },
    {
      label: 'Drink without a word',
      effects: [{ k: 'player', field: 'health', d: 6 }],
      resultText: 'The water is cold. The Gray walks on.',
    },
    {
      label: 'Refuse it',
      effects: [
        { k: 'player', field: 'morale', d: 3 },
        { k: 'rep', fac: 'fac_sons', d: 1 },
        { k: 'opinion', role: 'guard', d: -10 },
      ],
      resultText: 'You will not drink from their hand. Your throat burns all the way home.',
    },
  ],
};

const podginusTax: EventDef = {
  id: 'a1.gray.podginus_tax',
  act: 1,
  kind: 'ambient',
  cooldown: 7,
  weight: 6,
  weightMods: [{ when: highOppression, mul: 3 }],
  cast: { magistrate: { color: ['copper'], tags: ['mine-magistrate'], sameLocationAsPlayer: true } },
  title: "The magistrate's levy",
  text: '{magistrate.name} announces a new levy over the speakers: a fee on lamp oil, for the upkeep of the lamps.',
  variants: [
    {
      text:
        'The speakers cough, and it is {magistrate.name}, who has been thinking about the lamps. Lamps wear out. ' +
        'Somebody must pay for that. From today there is a fee on the oil, and the clans who sit in the dark may ' +
        'pay it too.',
    },
  ],
  choices: [
    {
      label: 'Pay it',
      effects: [{ k: 'player', field: 'morale', d: -5 }],
      resultText: 'Your family sits in the dark an hour earlier each night.',
    },
    {
      label: 'Plead with his clerk for {player.clan}',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [{ k: 'player', field: 'morale', d: 5 }],
          fail: [
            { k: 'player', field: 'morale', d: -7 },
            { k: 'opinion', role: 'magistrate', d: -10 },
          ],
          passText: 'The clerk is in a good mood. {player.clan} pays half.',
          failText: 'The clerk passes your name to the magistrate as a troublemaker.',
        },
      ],
    },
    {
      label: 'Pay, and curse him with the others at the lift',
      effects: [
        { k: 'player', field: 'morale', d: -2 },
        { k: 'loc', loc: 'here', field: 'resentment', d: 2 },
      ],
      resultText: 'The curses are old and inventive. It helps a little.',
    },
  ],
};

const randomSearch: EventDef = {
  id: 'a1.gray.random_search',
  act: 1,
  kind: 'ambient',
  cooldown: 6,
  weight: 7,
  weightMods: [
    { when: highOppression, mul: 3 },
    { when: highUnrest, mul: 2 },
  ],
  cast: { guard: { color: ['gray'], tags: ['garrison'], sameLocationAsPlayer: true } },
  title: 'Search at the lift',
  text: 'Grays stop everyone at the lift and turn out pockets. {guard.firstName} waves you to the wall.',
  variants: [
    {
      text:
        'The line at the lift has stopped. Grays are turning out pockets. {guard.firstName} looks along the ' +
        'faces and points you to the wall.',
    },
    {
      when: [crackdownLately],
      text:
        'The crackdown has reached the lift. Every pocket gets turned out. {guard.firstName} is too bored to ' +
        'speak, and jerks a thumb at the wall.',
    },
    {
      when: [flag('a1.sons_contact')],
      text:
        'The Grays at the lift want to see your pockets. What you would hate them to find is in your head. ' +
        '{guard.firstName} waves you to the wall.',
    },
  ],
  choices: [
    {
      label: 'Stand still and take it',
      effects: [{ k: 'player', field: 'morale', d: -5 }],
      resultText: 'They take your knife and your dignity, and let you go.',
    },
    {
      label: 'Talk your way through',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [{ k: 'player', field: 'morale', d: 3 }],
          fail: [{ k: 'player', field: 'health', d: -6 }],
          passText: 'You make {guard.firstName} laugh. They wave you on.',
          failText: 'The joke lands wrong. The baton does not.',
        },
      ],
    },
    {
      label: 'Catch the eye of the Gray who gave you water',
      requires: [{ k: 'flag', flag: 'a1.amb.gray_friend' }],
      effects: [{ k: 'player', field: 'morale', d: 3 }],
      resultText: 'A nod passes between the Grays. You are through the line before anyone asks your name.',
    },
    {
      label: 'Mouth off',
      effects: [
        { k: 'player', field: 'morale', d: 4 },
        { k: 'player', field: 'health', d: -8 },
        { k: 'rep', fac: 'fac_sons', d: 2 },
        { k: 'rep', fac: 'fac_augustus', d: -4 },
      ],
      resultText: 'You say what everyone thinks. Your ribs pay for it, and the tunnel hears about it.',
    },
  ],
};

// ---- The Sons' shadow ----

const sonsWeights = [
  { when: highUnrest, mul: 2 },
  { when: sonsTrust, mul: 3 },
];

const slogan: EventDef = {
  id: 'a1.sons.slogan',
  act: 1,
  kind: 'ambient',
  cooldown: 5,
  weight: 7,
  weightMods: sonsWeights,
  title: 'Words on the wall',
  text: 'Someone has scratched words into the tunnel wall by the lift, deep enough to last: BREAK THE CHAINS. A broken chain is drawn beside it.',
  variants: [
    {
      text:
        'People are walking past the wall by the lift very carefully, without looking at it. So you look. ' +
        'BREAK THE CHAINS, cut deep into the rock, and beside it a chain with one link snapped.',
    },
    {
      text:
        'It was not there when you went down. BREAK THE CHAINS, gouged deep into the tunnel wall by the ' +
        'lift. Whoever did it stayed long enough to draw a broken chain beside the words.',
    },
    {
      when: [informed],
      text:
        'There are words cut into the wall by the lift, and for a moment you are sure they are about you and ' +
        'the Grays. They are not. BREAK THE CHAINS, they say, and beside them is a broken chain.',
    },
    {
      when: [flag('a1.sons_contact')],
      text:
        'You can think of one person who might have done this, so you keep your face still. BREAK THE ' +
        'CHAINS, says the tunnel wall by the lift, cut deep enough to last, with a broken chain beside it.',
    },
  ],
  choices: [
    {
      label: 'Scrape it off before the Grays see',
      effects: [
        { k: 'player', field: 'morale', d: -2 },
        { k: 'rep', fac: 'fac_augustus', d: 2 },
        { k: 'rep', fac: 'fac_sons', d: -2 },
      ],
      resultText: 'It takes an hour. Your crew watches you do it and says nothing.',
    },
    {
      label: 'Leave it and walk on',
      effects: [{ k: 'rep', fac: 'fac_sons', d: 1 }],
      resultText: 'By the next shift, half the tunnel has read it.',
    },
    {
      label: 'Scratch a line of your own beneath it',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 8,
          pass: [
            { k: 'player', field: 'morale', d: 5 },
            { k: 'rep', fac: 'fac_sons', d: 4 },
            { k: 'loc', loc: 'here', field: 'unrest', d: 2 },
          ],
          fail: [
            { k: 'player', field: 'health', d: -5 },
            { k: 'rep', fac: 'fac_augustus', d: -4 },
          ],
          passText: 'You are gone before the patrol turns the corner. Your words stay.',
          failText: 'A patrol catches you with chalk on your hands. You are beaten, but they never prove it.',
        },
      ],
    },
  ],
};

const missingMiner: EventDef = {
  id: 'a1.sons.missing_miner',
  act: 1,
  kind: 'ambient',
  cooldown: 7,
  weight: 6,
  weightMods: sonsWeights,
  cast: { friend: clansfolk },
  title: 'An empty bunk',
  text: "{friend.firstName}'s cousin did not come up from the deep shift. No body, no cave-in. Just gone. {friend.firstName} is asking everyone.",
  variants: [
    {
      text:
        'There is a bunk in the next row with the blanket still folded. It belongs to {friend.firstName}’s ' +
        'cousin, who went down with the deep shift and did not come up with it. No rockfall, no gas, no body. ' +
        '{friend.firstName} has asked everyone twice and has started again at the beginning.',
    },
  ],
  choices: [
    {
      label: 'Search the old tunnels with {friend.firstName}',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [
            { k: 'rep', fac: 'fac_sons', d: 3 },
            { k: 'opinion', role: 'friend', d: 15 },
            { k: 'player', field: 'morale', d: 3 },
            {
              k: 'remember',
              role: 'friend',
              kind: 'owed',
              note: 'you searched the dead shafts for their missing cousin',
            },
          ],
          fail: [
            { k: 'player', field: 'health', d: -6 },
            { k: 'opinion', role: 'friend', d: 10 },
          ],
          passText:
            'Deep in a dead shaft you find a fresh chalk mark: a broken chain. {friend.firstName} goes very quiet, then smiles.',
          failText: 'A rotten ladder breaks under you. You find nothing but a long climb back.',
        },
      ],
    },
    {
      label: 'Tell {friend.firstName} to ask the Grays',
      effects: [
        { k: 'rep', fac: 'fac_augustus', d: 2 },
        { k: 'player', field: 'morale', d: -3 },
        { k: 'opinion', role: 'friend', d: -5 },
      ],
      resultText: 'The Grays write down the name. Nothing else happens.',
    },
    {
      label: 'Keep out of it',
      effects: [{ k: 'player', field: 'morale', d: -2 }],
      resultText: 'People go missing. You learned that young.',
    },
  ],
};

const codedSong: EventDef = {
  id: 'a1.sons.coded_song',
  act: 1,
  kind: 'ambient',
  cooldown: 6,
  weight: 7,
  weightMods: sonsWeights,
  title: 'A song with a wrong verse',
  text: 'An old digger hums a work song you know, but the third verse is new. The words fall on odd beats, as if they mean something else.',
  variants: [
    {
      text:
        'You have known this song since you could walk, and so has the old digger humming it. Two verses go ' +
        'where they always go. The third is new, and its words come down in the wrong places.',
    },
    {
      when: [flag('a1.knows_song')],
      text:
        'You know one song already that could hang you, and it has taught you to listen. The old digger is ' +
        'only humming a work song. But the third verse is new, and its words fall on odd beats.',
    },
  ],
  choices: [
    {
      label: 'Learn the new verse',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 9,
          pass: [
            { k: 'rep', fac: 'fac_sons', d: 3 },
            { k: 'flag', flag: 'a1.amb.knows_code', v: true },
          ],
          fail: [{ k: 'player', field: 'morale', d: -2 }],
          passText: 'You count the beats. The odd words make a phrase: a question, and its answer.',
          failText: 'You lose the thread. The old digger will not sing it twice.',
        },
      ],
    },
    {
      label: 'Hum along and think nothing of it',
      effects: [{ k: 'player', field: 'morale', d: 3 }],
      resultText: 'It is a good tune, whatever it means.',
    },
    {
      label: 'Warn the old digger that the Grays have ears',
      effects: [
        { k: 'rep', fac: 'fac_sons', d: 1 },
        { k: 'player', field: 'morale', d: 1 },
      ],
      resultText: 'He looks at you a long while, then goes back to the old words.',
    },
  ],
};

const narolDrunk: EventDef = {
  id: 'a1.sons.narol_drunk',
  act: 1,
  kind: 'ambient',
  cooldown: 8,
  weight: 6,
  weightMods: sonsWeights,
  cast: { talker: { color: ['red'], tags: ['sons-contact'], sameLocationAsPlayer: true } },
  conditions: [ORIGINAL_ONLY],
  title: 'Loose talk at the still',
  text: '{talker.firstName} of Lambda is drunk at the mushroom still and talking too loud about Ares, and about what is above the dirt.',
  variants: [
    {
      text:
        'Somebody is drunk at the mushroom still and telling the whole room about Ares, and about what is ' +
        'really up there above the dirt. It is {talker.firstName} of Lambda.',
    },
    {
      when: [{ k: 'remembers', role: 'talker', kinds: ['betrayed'] }],
      text:
        '{talker.firstName} of Lambda is drunk at the mushroom still, talking too loud about Ares and what ' +
        'is above the dirt. You gave him up to the Grays once. You could do it again.',
    },
  ],
  choices: [
    {
      label: 'Get {talker.firstName} home before a Gray hears',
      effects: [
        { k: 'rep', fac: 'fac_sons', d: 3 },
        { k: 'opinion', role: 'talker', d: 10 },
        { k: 'remember', role: 'talker', kind: 'saved', note: 'you got them home from the still before a Gray heard' },
      ],
      resultText:
        '{talker.firstName} leans on you the whole way, mumbling. At the door he is suddenly sober for a breath.',
    },
    {
      label: 'Listen closely',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [
            { k: 'rep', fac: 'fac_sons', d: 2 },
            { k: 'player', field: 'morale', d: 4 },
          ],
          fail: [{ k: 'player', field: 'morale', d: -3 }],
          passText: 'Between the nonsense are names and places. You keep them.',
          failText: 'It is only nonsense. Or he is better at this than he looks.',
        },
      ],
    },
    {
      label: 'Answer his half-said line with the verse from the song',
      requires: [{ k: 'flag', flag: 'a1.amb.knows_code' }],
      effects: [
        { k: 'rep', fac: 'fac_sons', d: 6 },
        { k: 'opinion', role: 'talker', d: 15 },
      ],
      resultText: '{talker.firstName} stops swaying. He looks at you as if for the first time.',
    },
    {
      label: 'Tell the Grays what he said',
      effects: [
        { k: 'rep', fac: 'fac_augustus', d: 5 },
        { k: 'rep', fac: 'fac_sons', d: -10 },
        { k: 'opinion', role: 'talker', d: -30 },
        { k: 'player', field: 'morale', d: -6 },
        { k: 'remember', role: 'talker', kind: 'betrayed', note: 'you told the Grays what they said in drink' },
      ],
      resultText: 'They pull him in for a night and let him go bloody. He does not look at you again.',
    },
  ],
};

export const act1Ambient: readonly EventDef[] = [
  gasPocket,
  drillJam,
  pitviper,
  stolenCart,
  helldiverRace,
  doubleShift,
  sorchaCough,
  tadhgDare,
  clanWedding,
  clanBirth,
  restDay,
  funeralDance,
  redFlower,
  rationAudit,
  almostKind,
  podginusTax,
  randomSearch,
  slogan,
  missingMiner,
  codedSong,
  narolDrunk,
];
