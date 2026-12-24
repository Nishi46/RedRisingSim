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
