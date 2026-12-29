import { SIDE_FLAG } from '../../../sim/constants';
import type { CastRole, Condition, EventDef } from '../../../sim/events/dsl';

// World reactions (docs/ACT1_STORY.md, "World reactions"): cards that answer what the last world tick did, each gated
// by a `happened` condition so the shown card cites that chronicle event as its cause. They are `act: 'any'`, but every
// one casts a Red of the clans beside the player, so they only come while the player lives among the clans of the mines
// (a Carved player in Act 2 doesn't get them). Every card has at least one choice with no `requires`.

/** A Red of the clans beside the player: the neighbour each card is told through, and its gate to the mines. */
const neighbour: CastRole = { color: ['red'], tags: ['clan'], sameLocationAsPlayer: true };
/** One of the player's own family, if any is still alive beside them. Optional, so never named in text. */
const kin: CastRole = { color: ['red'], tags: ['player-family'], sameLocationAsPlayer: true, optional: true };

/** These cards are told to a hidden Red under Gray guard, so they stop when Act 4's war begins; its own pool has the news. */
const beforeTheWar: Condition = { k: 'not', c: { k: 'flag', flag: SIDE_FLAG } };

// For variants.
const warOn: Condition = { k: 'world', field: 'atWar', v: true };
/** The player once gave someone's name to the Grays: the original Red, or Darrow. */
const informed: Condition = {
  k: 'any',
  of: [
    { k: 'flag', flag: 'a1.informed' },
    { k: 'flag', flag: 'd1.informed' },
  ],
};
const goodTurn: Condition = { k: 'remembers', role: 'neighbour', kinds: ['saved', 'owed', 'spared'] };
const givenUp: Condition = { k: 'remembers', role: 'neighbour', kinds: ['betrayed'] };
/** Nothing between the player and the neighbour, so the wordings about the world don't crowd out the rarer ones. */
const strangers: Condition = { k: 'not', c: { k: 'any', of: [goodTurn, givenUp] } };

const revolt: EventDef = {
  id: 'world.revolt',
  act: 'any',
  kind: 'world',
  cooldown: 4,
  cast: { neighbour, kin },
  conditions: [beforeTheWar, { k: 'happened', type: 'revolt', at: 'here' }],
  title: '{here.name} rises',
  text: 'The clans have risen. Drills are turned on the Gray posts, and the lift is burning. {neighbour.firstName} runs past with a pick and shouts for you to come.',
  variants: [
    {
      text:
        'It starts with a sound you have never heard, all the drills in {here.name} running at once, and none of ' +
        'them at the rock. The Gray posts are going down. There is smoke from the lift. {neighbour.firstName} ' +
        'goes by at a run, with a pick, and turns round to shout: "What are you waiting for?"',
    },
  ],
  choices: [
    {
      label: 'Join the rising',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [
            { k: 'rep', fac: 'fac_sons', d: 10 },
            { k: 'rep', fac: 'fac_augustus', d: -10 },
            { k: 'player', field: 'morale', d: 10 },
            { k: 'loc', loc: 'here', field: 'unrest', d: 5 },
            { k: 'opinion', role: 'neighbour', d: 15 },
          ],
          fail: [
            { k: 'player', field: 'health', d: -12 },
            { k: 'rep', fac: 'fac_sons', d: 5 },
            { k: 'rep', fac: 'fac_augustus', d: -10 },
          ],
          passText:
            'You take a Gray post with {neighbour.firstName} and a dozen others. For one night, the tunnel is yours.',
          failText:
            'A stunner catches you in the first rush. You wake in a side tunnel, someone else’s blood on your hands.',
        },
      ],
    },
    {
      label: 'Hide your family in the old workings',
      effects: [
        { k: 'opinion', role: 'kin', d: 10 },
        { k: 'player', field: 'morale', d: -3 },
        { k: 'opinion', role: 'neighbour', d: -5 },
      ],
      resultText: 'You sit in the dark with the people you love and listen to the fighting through the rock.',
    },
    {
      label: 'Give the Grays the ringleaders’ names',
      effects: [
        { k: 'rep', fac: 'fac_augustus', d: 10 },
        { k: 'rep', fac: 'fac_sons', d: -15 },
        { k: 'player', field: 'morale', d: -10 },
        { k: 'opinion', role: 'neighbour', d: -30 },
        { k: 'loc', loc: 'here', field: 'resentment', d: 3 },
      ],
      resultText: 'The officer writes the names down without looking at you. You feel smaller than you have ever been.',
    },
  ],
};

const crackdown: EventDef = {
  id: 'world.crackdown',
  act: 'any',
  kind: 'world',
  cooldown: 4,
  cast: { neighbour },
  conditions: [beforeTheWar, { k: 'happened', type: 'crackdown', at: 'here' }],
  title: 'Curfew in {here.name}',
  text: 'The Grays have locked the tunnels down. Curfew at the second bell, beatings for anyone caught out. Tonight they are taking people from their bunks, and {neighbour.firstName} is on their list.',
  variants: [
    {
      text:
        'Nobody in {here.name} is allowed out after the second bell. A boy who went for water last night ' +
        'came home with a broken hand. Now the Grays are going from bunk to bunk, taking people away by ' +
        'lamplight. Somebody has seen their list. {neighbour.firstName} is on it.',
    },
    {
      text:
        'The tunnels of {here.name} are locked, and after the second bell the Grays beat anyone they catch ' +
        'out. Tonight they have come for people in their bunks, with a list. {neighbour.firstName} stands in ' +
        'front of you, asking whether you heard any names. You did.',
    },
    {
      when: [informed, strangers],
      text:
        'You gave the Grays a name once. Now they have a whole list. {here.name} is under curfew from the ' +
        'second bell, with a beating for anyone caught out, and tonight people are being pulled from their ' +
        'bunks. {neighbour.firstName} is to be one of them. This time it was not your doing.',
    },
    {
      when: [warOn, strangers],
      text:
        '"We are at war," a sergeant tells the whole of {here.name}, as if the clans had started it. There ' +
        'will be a curfew from the second bell, and a baton for anyone who misses it. Then the Grays unfold ' +
        'a list and begin with the bunks. {neighbour.firstName}’s name is on it.',
    },
    {
      when: [warOn, strangers],
      text:
        'There is a war on, far over your heads, and the Grays of {here.name} have brought some of it down ' +
        'with them. Curfew at the second bell. Anyone late is beaten where they stand. Tonight they are ' +
        'emptying bunks from a list, and {neighbour.firstName} is on it.',
    },
    {
      when: [{ k: 'happened', type: 'npc_death', at: 'here' }, strangers],
      text:
        'There has been a death in {here.name}, and the clans got no evening to sit with it. The Grays have ' +
        'locked the tunnels. They beat whoever is out after the second bell, and tonight they are emptying ' +
        'bunks. {neighbour.firstName} is on their list.',
    },
    {
      when: [goodTurn],
      text:
        '{neighbour.firstName} remembers what you did, and comes to your door first. The tunnels of ' +
        '{here.name} are locked down, with a beating for anyone out after the second bell, and the Grays are ' +
        'taking people from their bunks. "I’m on the list," says {neighbour.firstName}.',
    },
    {
      when: [givenUp],
      text:
        '{neighbour.firstName} is on the Grays’ list tonight. You gave that name up yourself once, and ' +
        'neither of you has forgotten. The tunnels of {here.name} are locked, anyone out after the second ' +
        'bell is beaten, and people are being pulled from their bunks.',
    },
  ],
  choices: [
    {
      label: 'Hide {neighbour.firstName} in your family’s bunk',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [
            { k: 'opinion', role: 'neighbour', d: 25 },
            { k: 'rep', fac: 'fac_sons', d: 3 },
            { k: 'player', field: 'morale', d: 5 },
          ],
          fail: [
            { k: 'player', field: 'health', d: -8 },
            { k: 'rep', fac: 'fac_augustus', d: -5 },
            { k: 'opinion', role: 'neighbour', d: 10 },
          ],
          passText:
            'The Grays search the bunk next door and move on. {neighbour.firstName} does not stop shaking until dawn.',
          failText:
            'They find {neighbour.firstName} under the blankets. You both take a beating; at least they let you live.',
        },
      ],
    },
    {
      label: 'Keep your head down',
      effects: [
        { k: 'player', field: 'morale', d: -8 },
        { k: 'kill', role: 'neighbour', cause: 'was taken in the night by the Grays and not seen again' },
        { k: 'loc', loc: 'here', field: 'resentment', d: 3 },
      ],
      resultText: 'You hear the door, the shouting, then nothing. In the morning the bunk is empty.',
    },
    {
      label: 'Stand in the doorway and speak for them',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [
            { k: 'player', field: 'morale', d: 6 },
            { k: 'opinion', role: 'neighbour', d: 20 },
            { k: 'loc', loc: 'here', field: 'resentment', d: 2 },
          ],
          fail: [
            { k: 'player', field: 'health', d: -8 },
            { k: 'player', field: 'morale', d: -3 },
            { k: 'kill', role: 'neighbour', cause: 'was taken in the night by the Grays and not seen again' },
          ],
          passText: 'Something in how you stand makes the sergeant hesitate. He moves on to the next door.',
          failText: 'A baton across the face ends the argument. They take {neighbour.firstName} anyway.',
        },
      ],
    },
  ],
};

const quotaRaised: EventDef = {
  id: 'world.quota_raised',
  act: 'any',
  kind: 'world',
  cooldown: 4,
  cast: { neighbour },
  conditions: [beforeTheWar, { k: 'happened', type: 'quota_raised' }],
  title: 'The quota goes up',
  text: 'The speakers in {here.name} announce it at shift change: the helium quota is raised. Longer shifts, same rations. {neighbour.firstName} spits on the floor.',
  variants: [
    {
      text:
        'They do it over the speakers, at shift change, when {here.name} is too tired to shout. The helium ' +
        'quota is raised. Longer shifts, and not a word about rations. "Say it again," {neighbour.firstName} ' +
        'tells the speaker. "Slower."',
    },
    {
      text:
        'A clerk paints a new number on the board by the lift while the speakers of {here.name} read it out. ' +
        'The helium quota is up. The shifts will be longer, the rations will not. {neighbour.firstName} ' +
        'watches the paint dry.',
    },
    {
      when: [warOn],
      text:
        'The speakers of {here.name} do not say the word war. They say the helium quota is raised, the ' +
        'shifts will be longer, the rations will stay the same. {neighbour.firstName} says the word for ' +
        'them, and spits.',
    },
    {
      when: [{ k: 'happened', type: 'quota_shortfall', at: 'here', within: 2 }],
      text:
        'It is not long since {here.name} was punished for a missed quota. Now the speakers announce the ' +
        'cure: a bigger quota. Longer shifts, same rations. {neighbour.firstName} starts to laugh, and it ' +
        'takes a while to stop.',
    },
  ],
  choices: [
    {
      label: 'Work the longer shifts',
      effects: [
        { k: 'player', field: 'health', d: -6 },
        { k: 'player', field: 'morale', d: -3 },
        { k: 'rep', fac: 'fac_augustus', d: 3 },
      ],
      resultText: 'You dig until your arms shake. The tally board barely moves.',
    },
    {
      label: 'Slow down with the others, quietly',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [
            { k: 'rep', fac: 'fac_sons', d: 3 },
            { k: 'player', field: 'morale', d: 3 },
            { k: 'loc', loc: 'here', field: 'resentment', d: 2 },
          ],
          fail: [
            { k: 'player', field: 'health', d: -6 },
            { k: 'rep', fac: 'fac_augustus', d: -5 },
          ],
          passText: 'A whole tunnel works at half speed, and no one can say who started it.',
          failText: 'The foreman picks you out as an example. The shock prod leaves a mark.',
        },
      ],
    },
    {
      label: 'Complain to the foreman with {neighbour.firstName}',
      effects: [
        { k: 'player', field: 'morale', d: 2 },
        { k: 'rep', fac: 'fac_augustus', d: -3 },
        { k: 'opinion', role: 'neighbour', d: 10 },
        { k: 'loc', loc: 'here', field: 'unrest', d: 2 },
      ],
      resultText: 'The foreman listens, does nothing, and remembers your faces.',
    },
  ],
};

const warDeclared: EventDef = {
  id: 'world.war_declared',
  act: 'any',
  kind: 'world',
  cooldown: 6,
  cast: { neighbour },
  conditions: [beforeTheWar, { k: 'happened', type: 'war_declared' }],
  title: 'The Grays march out',
  text: 'Word comes down that the great houses are at war. Half the Grays of {here.name} are loaded onto shuttles. The guard posts in the old tunnels stand empty.',
  variants: [
    {
      text:
        'Half the Grays of {here.name} are going up the lift with their packs on. The great houses are at ' +
        'war, somebody says. By the end of the shift the guard posts in the old tunnels are empty, and ' +
        'everyone has noticed.',
    },
    {
      text:
        'The holo shows banners: the great houses are at war. In {here.name} it is quieter than that. Half ' +
        'the Grays are gone in the shuttles, and at the posts in the old tunnels the lamps burn with nobody ' +
        'under them.',
    },
    {
      when: [{ k: 'happened', type: 'crackdown', at: 'here' }],
      text:
        'There are hardly Grays enough left in {here.name} to keep up a crackdown. Half of them went up to ' +
        'the shuttles this morning, because the great houses are at war. The guard posts in the old tunnels ' +
        'stand empty.',
    },
    {
      when: [{ k: 'happened', type: 'crackdown', at: 'here' }],
      text:
        'The Grays of {here.name} had only just locked you in, and now half of them are marching out to the ' +
        'shuttles. The great houses are at war. Nobody has been left at the guard posts in the old tunnels.',
    },
    {
      when: [{ k: 'not', c: { k: 'atWar', fac: 'fac_augustus' } }],
      text:
        'The great houses are at war, but not House Augustus, so it ought to be nothing to {here.name}. Half ' +
        'the Grays are loaded onto shuttles all the same. The guard posts in the old tunnels stand empty.',
    },
  ],
  choices: [
    {
      label: 'Explore the sealed tunnels while no one watches',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [
            { k: 'stat', stat: 'lore', d: 1 },
            { k: 'player', field: 'morale', d: 5 },
          ],
          fail: [{ k: 'player', field: 'health', d: -8 }],
          passText:
            'Behind a rusted door you find old maps of the mine, older than the colony charter. You study them for weeks.',
          failText: 'A floor that looked solid is not. You climb out with a gashed leg and nothing to show for it.',
        },
      ],
    },
    {
      label: 'Pass the word about the empty posts to people who will use it',
      effects: [
        { k: 'rep', fac: 'fac_sons', d: 5 },
        { k: 'rep', fac: 'fac_augustus', d: -3 },
        { k: 'loc', loc: 'here', field: 'unrest', d: 2 },
        { k: 'opinion', role: 'neighbour', d: 5 },
      ],
      resultText: '{neighbour.firstName} listens, nods, and is gone before the end of the shift.',
    },
    {
      label: 'Keep to your shift; wars are for Golds',
      effects: [
        { k: 'player', field: 'morale', d: -2 },
        { k: 'rep', fac: 'fac_augustus', d: 2 },
      ],
      resultText: 'The war is far away. The quota is not.',
    },
  ],
};

const succession: EventDef = {
  id: 'world.succession',
  act: 'any',
  kind: 'world',
  cooldown: 6,
  cast: { neighbour },
  // `happened` can only filter by place, not by house, so this answers a succession in any house; the cited cause says
  // which one.
  conditions: [beforeTheWar, { k: 'happened', type: 'succession' }],
  title: 'A new master',
  text: 'News trickles down from the Grays’ gossip: a great house has a new lord. In {here.name} everyone wonders whether the new one will be harder or softer. {neighbour.firstName} says they are all the same.',
  variants: [
    {
      text:
        'One Gray tells another, and by the end of the shift all of {here.name} has it: a great house has a ' +
        'new lord. People try to work out what it will cost them. {neighbour.firstName} says the soup will ' +
        'taste the same.',
    },
  ],
  choices: [
    {
      label: 'Drink to the old lord’s death with the clan',
      effects: [
        { k: 'player', field: 'morale', d: 5 },
        { k: 'rep', fac: 'fac_augustus', d: -3 },
        { k: 'opinion', role: 'neighbour', d: 5 },
      ],
      resultText: 'The toast is quiet and bitter. It still feels good.',
    },
    {
      label: 'Keep quiet: new masters look for examples',
      effects: [
        { k: 'player', field: 'morale', d: -2 },
        { k: 'rep', fac: 'fac_augustus', d: 2 },
      ],
      resultText: 'You keep your eyes on your work and your opinions to yourself.',
    },
    {
      label: 'Ask {neighbour.firstName} what the whisperers say about it',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 8,
          pass: [
            { k: 'rep', fac: 'fac_sons', d: 4 },
            { k: 'player', field: 'morale', d: 2 },
          ],
          fail: [{ k: 'rep', fac: 'fac_augustus', d: -2 }],
          passText:
            'There are people who watch the Golds as closely as the Golds watch you. They think a change is a crack.',
          failText: 'You ask too loudly. A foreman turns his head.',
        },
      ],
    },
  ],
};

const lieRevealed: EventDef = {
  id: 'world.lie_revealed',
  act: 'any',
  kind: 'world',
  cooldown: 8,
  cast: { neighbour },
  conditions: [beforeTheWar, { k: 'happened', type: 'lie_revealed', at: 'here' }],
  title: 'The broadcast',
  text: 'Every holo in {here.name} shows the same thing: cities under an open sky, green fields, people who were never told about the mines. The surface was ready generations ago. {neighbour.firstName} is weeping.',
  variants: [
    {
      text:
        'The holo in the common shows a city, and you wait for the voice to say that it is Luna. It says that it ' +
        'is Mars. There is grass. There are people out walking in the open air, and their grandparents did the ' +
        'same. All over {here.name} the clans are standing under the screens with their mouths open. ' +
        '{neighbour.firstName} has started to cry.',
    },
  ],
  choices: [
    {
      label: 'Push up the shaft to see the sky for yourself',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 12,
          pass: [
            { k: 'player', field: 'morale', d: 15 },
            { k: 'rep', fac: 'fac_sons', d: 5 },
          ],
          fail: [
            { k: 'player', field: 'health', d: -10 },
            { k: 'player', field: 'morale', d: 5 },
          ],
          passText: 'At the top of the shaft a hatch stands open. The light hurts. You look anyway.',
          failText: 'The Grays hold the upper lift. You are thrown back down, but you saw a sliver of light.',
        },
      ],
    },
    {
      label: 'Spread the word through the clans',
      effects: [
        { k: 'rep', fac: 'fac_sons', d: 8 },
        { k: 'rep', fac: 'fac_augustus', d: -8 },
        { k: 'loc', loc: 'here', field: 'unrest', d: 5 },
        { k: 'player', field: 'morale', d: 6 },
      ],
      resultText: 'By the next bell there is no one in {here.name} who has not heard. The tunnels are loud.',
    },
    {
      label: 'Call it a Gold trick and go back to work',
      effects: [
        { k: 'rep', fac: 'fac_augustus', d: 5 },
        { k: 'player', field: 'morale', d: -10 },
        { k: 'opinion', role: 'neighbour', d: -15 },
      ],
      resultText: 'You say it is a lie to make the Reds do something stupid. You almost believe it.',
    },
  ],
};

export const worldEvents: readonly EventDef[] = [revolt, crackdown, quotaRaised, warDeclared, succession, lieRevealed];
