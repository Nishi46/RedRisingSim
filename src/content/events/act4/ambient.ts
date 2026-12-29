import { SEASON_NAMES, SEASONS_PER_YEAR, SUSPICION_EXPOSURE } from '../../../sim/constants';
import type { CastRole, Condition, Effect, EventDef } from '../../../sim/events/dsl';
import type { LocId, MemoryKind } from '../../../sim/types';
import { command, exposure, force, health, morale, onSide, opinion, optional, trust, type Side } from './shared';

// Act 4, the ambient pool (ticket A4.4; docs/ACT4_STORY.md, "Ambient pool"): the seasons of the war between the
// spine's beats. Three groups: a4.rising.* (only on the rising side), a4.gold.* (only on the Gold side), and a4.war.*,
// the same subject seen from either side, one card per side (_rising / _gold), since the choices and prices differ.
//
// Prices. On the rising side command, the army, comes back through bread, pay, pardons and discipline, each paid for
// in morale, in the Sons' trust (winning coldly) or in people; the kind choices mostly spend it. Nothing there touches
// exposure. On the Gold side the cold choices bring exposure down and cost morale, trust or somebody's safety, the
// decent ones raise it (tagged 'redInstinct' when it is the Red showing), and rolls offer a clever way between.
//
// Never dry. Seven or eight cards a side need no place, no battle and no memory and can come back; COOLDOWN shuts at
// most six of them at a time, and the scenes that can only happen once (pool vs once) add to them, so at least two are
// open for fourteen seasons whatever the map does (tests/content/act4Ambient.test.ts). With two wordings each and a
// cooldown of 7, no card can come back word for word within 14 seasons.
//
// Text has to be true on any map: a card says who holds a place only when its `place` pick guarantees it, and one that
// speaks of streets or bread keeps the Institute out (NOT_INSTITUTE). The Gold side may have no patron (a player who
// served the Sons and kept their power), so no card there names a house you serve.

const COOLDOWN = 7;
/** A memory come due: once in a game, and likely when somebody remembers. */
const CALLBACK_WEIGHT = 20;

const pool = (side: Side, ...more: Condition[]) => ({
  act: 4 as const,
  kind: 'ambient' as const,
  cooldown: COOLDOWN,
  conditions: [onSide(side), ...more],
});
/** A card for one scene that can only happen once. */
const once = (side: Side, ...more: Condition[]) => ({
  act: 4 as const,
  kind: 'ambient' as const,
  unique: true,
  conditions: [onSide(side), ...more],
});

const at = (field: 'unrest' | 'oppression' | 'resentment', d: number, loc: 'place' | 'here' = 'place'): Effect => ({
  k: 'loc',
  loc,
  field,
  d,
});
const garrison = (d: number): Effect => ({ k: 'garrison', loc: 'place', d });
const sonsReserve = (d: number): Effect => force('fac_sons', 'reserve', d);
const remember = (role: string, kind: MemoryKind, note: string): Effect => ({ k: 'remember', role, kind, note });

const meterBelow = (field: 'morale' | 'command', v: number): Condition => ({ k: 'player', field, op: '<', v });
/** Cards that can lift a tired player, or a thin army, come more often when they are needed. */
const whenLow = (field: 'morale' | 'command') => [{ when: meterBelow(field, 30), mul: 2 }];
/** On the Gold side, the cards about being looked at come more often the more there is to see. */
const HIGH_EXPOSURE = 75;
const whenWatched = [
  { when: { k: 'player', field: 'exposure', op: '>=', v: SUSPICION_EXPOSURE } as Condition, mul: 1.5 },
  { when: { k: 'player', field: 'exposure', op: '>=', v: HIGH_EXPOSURE } as Condition, mul: 2 },
];

/** The Sons don't hold the Institute, so a 'held' place is somewhere people live. */
const NOT_INSTITUTE: Condition = {
  k: 'holds',
  fac: 'fac_sons',
  among: ['loc_institute'] satisfies LocId[],
  op: '==',
  v: 0,
};
const THRONE_STANDS: Condition = { k: 'faction', fac: 'fac_sovereign', field: 'alive', op: '==', v: true };
const foughtOver: Condition = { k: 'happened', type: 'battle', at: 'place', within: 2 };
/** It was held all through the fighting, not lost or won back in it. */
const sameHands: Condition = { k: 'not', c: { k: 'happened', type: 'control_change', at: 'place', within: 2 } };

/** Years a winter card can come in: far more than a game lasts. */
const WINTERS = 60;
/** It is winter on the calendar the player sees. The DSL can't ask for a season, so every winter's turn is listed. */
const IS_WINTER: Condition = {
  k: 'any',
  of: Array.from({ length: WINTERS }, (_, year) => ({
    k: 'turn',
    op: '==',
    v: year * SEASONS_PER_YEAR + SEASON_NAMES.indexOf('Winter'),
  })),
};

/** The player's own people in this war: they have their scenes in the spine, not here. */
const CLOSE = ['player-family', 'a3-lieutenant', 'a4-second', 'a4-rival'];
/** Whoever has had their scene here: the same person never plays it twice, or turns up later as a stranger. */
const JOINED = 'a4-joined';
const REFUSED = 'a4-refused';
const HERO = 'a4-hero';
const PLAYED = [JOINED, REFUSED, HERO];
const npcTag = (role: string, tag: string): Effect => ({ k: 'npcTag', role, tag });

/** A Gray of the ranks, but not Lykos's own captain. */
const grayBut = (...tags: string[]): CastRole => ({
  color: ['gray'],
  notTags: ['garrison-captain', ...CLOSE, ...tags],
  age: [18, 60],
});
/** A Red the bible has nothing to say about: none of the families, nor a cell of the Sons. */
const PLAIN_RED: CastRole = {
  color: ['red'],
  notTags: ['family', 'eo-family', 'omicron', 'sons-cell', 'sons-leader', 'carved', HERO, ...CLOSE],
  age: [16, 60],
};
/** Somebody with a reason to remember the player, who isn't a Gold (they are beat 6's) or the player's own family. */
const whoRemembers = (...remembers: MemoryKind[]): CastRole => ({
  color: ['red', 'gray', 'brown', 'pink'],
  notTags: ['sons-leader', ...CLOSE, ...PLAYED],
  age: [16, 80],
  remembers,
});
const SECOND: CastRole = { tags: ['a4-second'] };

// ---------------------------------------------------------------------------------------------------------------
// The rising side

const bread: EventDef = {
  ...pool('rising', NOT_INSTITUTE),
  id: 'a4.rising.bread',
  weight: 12,
  weightMods: whenLow('command'),
  place: { pick: 'held' },
  title: 'Bread for {place}',
  text:
    '{place} is yours, and it is hungry. Whatever used to feed it came from people who no longer send anything. ' +
    'Your quartermaster has chalked two columns on a door: what the army has, and what the people here need. ' +
    'There is a queue outside already. It is very quiet for its size.',
  variants: [
    {
      text:
        'The ovens of {place} went cold this morning, because there is nothing to put in them. A woman in the ' +
        'queue asks you, quite politely, who it was they should have thanked for the bread before. The army has ' +
        'flour. It has about enough flour for the army. Everyone in the queue seems to know how much.',
    },
  ],
  choices: [
    {
      label: 'Open the army’s stores',
      effects: [command(-6), morale(5), at('unrest', -8), trust(1)],
      resultText:
        'They eat. Your fighters tighten their belts and say that it is in a good cause. By the third night they ' +
        'have stopped saying it.',
    },
    {
      label: 'Bread for anyone who will carry a rifle',
      effects: [command(8), sonsReserve(3), at('unrest', 6), morale(-6)],
      resultText:
        'The line for the rifles is longer than the line for the bread was. Some of them can hardly lift one. They ' +
        'sign, and look past the pen at the loaves.',
    },
    {
      label: 'Search the cellars of those who always ate well',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [command(5), at('unrest', -4), morale(2)],
          fail: [command(-3), at('unrest', 4)],
          passText:
            'Behind a false wall there are sacks to the ceiling, and a ham. Somebody’s steward was expecting a long ' +
            'war. He was right, too.',
          failText: 'Three days of broken doors, and what you find is wine.',
        },
      ],
    },
  ],
};

const grayJoins: EventDef = {
  ...pool('rising'),
  id: 'a4.rising.gray_joins',
  weight: 9,
  weightMods: whenLow('command'),
  cast: { prisoner: grayBut(JOINED) },
  title: 'A prisoner with a request',
  text:
    '{prisoner.name}, a Gray, has been your prisoner for nine days and has mended two rifles, a stove and a guard’s ' +
    'boot. Now {prisoner.firstName} wants to join. "I’ve carried a gun for them since I was big enough to lift one. ' +
    'I know how they’ll come for you." Your Reds are listening at the door. One of them had a brother.',
  variants: [
    {
      text:
        'The guards have started saving their broken things for {prisoner.name}. It isn’t right, one of them tells ' +
        'you, a Gray being that handy. Now the prisoner has asked to see you, and stands to attention to do it. ' +
        '"You drill them wrong," says {prisoner.firstName}. "I could show them. I’d sooner be on this side." Someone ' +
        'outside the door spits.',
    },
    {
      when: [{ k: 'remembers', role: 'prisoner', kinds: ['saved', 'spared', 'owed'] }],
      text:
        'You know the face before the guard reads the name. {prisoner.name} served near you when you were passing ' +
        'for one of them, and has not forgotten a good turn. "I wondered about you," says {prisoner.firstName}. "A ' +
        'Gold who’d do that." The Gray wants a rifle, and to be on your side of it. Your Reds are listening at the ' +
        'door. One of them had a brother.',
    },
    {
      when: [
        { k: 'born', color: 'gold' },
        { k: 'remembers', role: 'prisoner', kinds: ['saved', 'spared', 'owed'] },
      ],
      text: 'You know the face before the guard reads the name. {prisoner.name} served near you when you were still on the other side, and has not forgotten a good turn. "I wondered about you," says {prisoner.firstName}. "A Gold who’d do that." The Gray wants a rifle, and to be on your side of it. Your Reds are listening at the door. One of them had a brother.',
    },
  ],
  choices: [
    {
      label: 'Give {prisoner.firstName} a company to train',
      effects: [
        npcTag('prisoner', JOINED),
        opinion('prisoner', 20),
        remember('prisoner', 'spared', 'you gave them a company when they were your prisoner'),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [command(9)],
          fail: [command(-5), trust(-1)],
          passText:
            'For a week nobody will eat beside {prisoner.firstName}. By the third week your Reds take cover without ' +
            'being told, and somebody has moved up on the bench.',
          failText:
            'Somebody breaks {prisoner.firstName}’s nose in the wash house, and nobody saw who. Most of the company ' +
            'you meant to have trained goes home.',
        },
      ],
    },
    {
      label: 'Take what {prisoner.firstName} knows, and lock the door again',
      effects: [npcTag('prisoner', JOINED), command(5), opinion('prisoner', -15), morale(-4)],
      resultText:
        'Two days of questions, and a map. {prisoner.firstName} draws it carefully. Then the key turns, the stove ' +
        'goes out, and nobody else knows how to mend it.',
    },
    {
      label: 'Let the ones who lost brothers decide',
      effects: [
        { k: 'kill', role: 'prisoner', cause: 'was judged by a company of Reds and shot behind the stores' },
        command(7),
        morale(-9),
        trust(-1),
      ],
      resultText:
        'It takes them less time than supper. They come back easier with you than they have been for weeks. The boot ' +
        'the Gray mended is still on the guard’s foot.',
    },
  ],
};

const looters: EventDef = {
  ...pool('rising'),
  id: 'a4.rising.looters',
  weight: 10,
  title: 'Silver spoons',
  text:
    'Six of your fighters are standing by a cart. On it are a clock, a box of spoons, bed linen and a child’s ' +
    'rocking horse. It all came out of a villa on the road, and the family is still in the villa, with a table ' +
    'against the door. "They’ve had it a hundred years," says the oldest of the six. "We’ve had it an hour."',
  variants: [
    {
      text:
        'It was the clock that gave them away. Your sentries stopped a cart in the dark, and something under the ' +
        'blankets struck eleven. Six of your own were pulling it. There is silver, and linen, and a rocking horse, ' +
        'all from one villa. "They owe us more than a clock," says the oldest. The sentries are looking at you, ' +
        'except for the ones who are looking at the silver.',
    },
  ],
  choices: [
    {
      label: 'Have the six flogged, in front of everyone',
      effects: [command(7), morale(-7), trust(-1)],
      resultText:
        'Six Reds are flogged on the word of somebody with a Gold’s face. Nobody touches a villa for a month. Nobody ' +
        'sings, either.',
    },
    {
      label: 'Share it out among the companies',
      effects: [command(6), force('fac_sons', 'power', -3), morale(-3)],
      resultText:
        'By evening every company has a spoon. By the end of the week every villa on that road has armed its stewards.',
    },
    {
      label: 'Take it back yourself, with the six of them pulling',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [command(4), morale(6)],
          fail: [health(-8), command(-4)],
          passText:
            'The family takes in its clock and cannot find anything to say. One of the six stops to set it to the ' +
            'right time.',
          failText:
            'A steward fires from an upstairs window before you have opened your mouth. You come back with your arm ' +
            'in a pillowcase. It is very good linen.',
        },
      ],
    },
  ],
};

const feud: EventDef = {
  ...pool('rising'),
  id: 'a4.rising.feud',
  weight: 9,
  title: 'Gamma and the Laurel',
  text:
    'Two companies have stopped speaking. One is nearly all Gamma, who won the Laurel every quarter that anyone can ' +
    'remember. The other is nearly all Mu, who lived on short rations while they did. This morning it was a word ' +
    'over a ration tin. By noon there was a knife in it. Mu want Gamma gone. Gamma want to know what they ever did.',
  variants: [
    {
      text:
        'Someone has painted a laurel wreath on a tent, and under it, neatly, the word FED. The tent belongs to a ' +
        'company of Gamma. The paint belongs to Mu, who can tell you to the ounce what Gamma ate each quarter and ' +
        'what they did not. There has been one stabbing, in the arm. Both sides are waiting for you to say whose ' +
        'fault it is.',
    },
  ],
  choices: [
    {
      label: 'Read them the magistrate’s own tally books',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 10,
          pass: [command(6), morale(4)],
          fail: [command(-5), morale(-2)],
          passText:
            'The counts were altered every quarter, all in one hand. It takes a while to go round. The first person ' +
            'to swear is from Gamma.',
          failText:
            'You lose your place in the columns, and then the whole thread. Gamma hear a trick, and Mu hear an excuse.',
        },
      ],
    },
    {
      label: 'Break up both companies and mix them',
      effects: [command(-5), morale(4), trust(1)],
      resultText:
        'For a fortnight nobody knows who stands on their left. Then a girl from Mu hits somebody for calling her ' +
        'sergeant a Laurel-licker. The sergeant is from Gamma.',
    },
    {
      label: 'Send Gamma home, and keep Mu',
      effects: [command(6), sonsReserve(-3), morale(-6), trust(-1)],
      resultText:
        'Mu cheer as they go. The other clans count the empty tents, and then they count themselves, to see which of ' +
        'them is next.',
    },
  ],
};

const school: EventDef = {
  ...once('rising'),
  id: 'a4.rising.school',
  weight: 10,
  weightMods: whenLow('morale'),
  title: 'The first school',
  text:
    'Someone has hung a slate on a nail, and eleven children are sitting in front of it. Their teacher is a Copper ' +
    'who used to keep the punishment ledger, and is the only person here who can spell. She wants a room with a ' +
    'stove. There is one room with a stove, and you keep the maps in it. The children have turned round to look at ' +
    'you.',
  choices: [
    {
      label: 'Give them the map room',
      effects: [command(-5), morale(8), trust(1)],
      resultText:
        'You plan the war in a corridor now, with your gloves on. Through the wall eleven voices are saying the ' +
        'letters, not quite together.',
    },
    {
      label: 'Take the first lesson yourself',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 10,
          pass: [morale(7), command(2)],
          fail: [morale(-3)],
          passText: 'You draw them a river. Most of them have never seen one, and they want to know who it belongs to.',
          failText: 'They stare at your eyes for an hour. At the end a small one asks if Golds blink.',
        },
      ],
    },
    {
      label: 'Send the Copper away: that hand wrote up the floggings',
      effects: [command(5), morale(-5)],
      resultText:
        'Several parents come to thank you. The slate stays on its nail until somebody takes it to mend a roof.',
    },
    {
      label: 'After the war. The fuel is for the army',
      effects: [command(4), morale(-4)],
      resultText: 'She says she understands. She used to write that in the ledger, she tells you, when they did not.',
    },
  ],
};

const goldChild: EventDef = {
  ...once('rising'),
  id: 'a4.rising.gold_child',
  weight: 10,
  title: 'Behind the wine racks',
  text:
    'Your people have found a Gold child in a cellar, about six years old, in a nightshirt, holding a silver knife ' +
    'the right way round. The family left in a hurry. The child will not give a name, or put down the knife, or cry. ' +
    'The four grown fighters who made the discovery are standing well back, looking as if they were the ones who ' +
    'had been caught.',
  choices: [
    {
      label: 'Send the child home under a white flag',
      effects: [morale(8), command(-5)],
      resultText:
        'The man who walked the child across comes back two days later with the flag folded under his arm. They gave ' +
        'him a glass of water, he says. He seems unable to get over it.',
    },
    {
      label: 'Write to the family that you have a guest',
      effects: [command(9), morale(-9), trust(-1)],
      resultText:
        'The child is warm and fed and has been given a wooden horse. You write the letter yourself. There turns out ' +
        'to be no gentle way to put it.',
    },
    {
      label: 'Give the child to a Red family, and say nothing',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [morale(6), command(1)],
          fail: [command(-5), morale(2)],
          passText:
            'A widow with four of her own says that she can count to five. It is given out that this one is a cousin. ' +
            'Within the week the cousin is swearing like a driller.',
          failText:
            'There is no hiding eyes like those. The camp knows by morning, and you have to put a guard on a ' +
            'widow’s door. Your own people ask whom it is guarding against.',
        },
      ],
    },
  ],
};

const heroLiar: EventDef = {
  ...once('rising'),
  id: 'a4.rising.hero_liar',
  weight: 8,
  cast: { hero: PLAIN_RED },
  title: 'The hero of the gate',
  text:
    'Everybody knows what {hero.name} did: held a gate alone for an hour, with a dead man’s rifle. Boys have joined ' +
    'up because of it. This morning a quiet woman from the same crew asks to see you. {hero.firstName} was under a ' +
    'cart the whole time, she says. It was her brother who held the gate. She thought somebody ought to know.',
  variants: [
    {
      text:
        '{hero.name} tells it well by now, with the salt cellar for the gate. An hour, alone, with a borrowed rifle. ' +
        'You have seen people walk ten miles to hear it, and sign up after. Tonight a woman waits until the tent is ' +
        'empty. "My brother held that gate," she says. "{hero.firstName} was under the cart. I don’t want anything. ' +
        'He just had a name, that’s all."',
    },
  ],
  choices: [
    {
      label: 'Ask her to let the story stand',
      effects: [npcTag('hero', HERO), command(7), morale(-6), opinion('hero', 5)],
      resultText:
        'She says that she can see how it is useful. She tells you her brother’s name again on the way out, in case ' +
        'you had not been listening.',
    },
    {
      label: 'Have {hero.firstName} tell the truth, in front of the companies',
      effects: [
        npcTag('hero', HERO),
        command(-5),
        morale(5),
        opinion('hero', -25),
        trust(1),
        remember('hero', 'wronged', 'you made them tell the whole army they had hidden'),
      ],
      resultText:
        'It takes {hero.firstName} three tries to start. Nobody shouts. That night the woman is asked to tell the ' +
        'story, and she tells it badly, and they listen to all of it.',
    },
    {
      label: 'Put {hero.firstName} at the front of the next attack, to earn it',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [
            command(6),
            npcTag('hero', HERO),
            opinion('hero', 15),
            remember('hero', 'owed', 'you gave them the chance to earn their story'),
          ],
          fail: [
            { k: 'kill', role: 'hero', cause: 'was killed at the head of an attack, living up to a story' },
            command(3),
            morale(-8),
          ],
          passText:
            '{hero.firstName} comes back grey in the face, with other people’s mud all over, and never tells the ' +
            'story of the gate again.',
          failText:
            '{hero.firstName} went first, and did not get far. There are two people in that story now, and both of ' +
            'them are dead.',
        },
      ],
    },
  ],
};

const funeral: EventDef = {
  ...pool('rising'),
  id: 'a4.rising.funeral',
  weight: 9,
  title: 'Eleven to bury',
  text:
    'You have eleven to bury, and no two families agree on how. The miners want theirs taken down into the rock. The ' +
    'others want them left up here, where there is weather. In the end somebody digs one long trench, because it is ' +
    'getting dark. Then they all stand round it. It comes to you slowly that they are waiting for you to begin.',
  variants: [
    {
      text:
        'The ground is hard, and it has taken all day to dig for eleven. They have been laid out in the order they ' +
        'were found, so a Brown cook is lying next to a driller she never met. The families have settled that much ' +
        'between them. What they have not settled is who speaks. You came to stand at the back. The people in front ' +
        'of you are moving aside.',
    },
  ],
  choices: [
    {
      label: 'Say their names, and nothing else',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 10,
          pass: [morale(6), command(4)],
          fail: [morale(-5), command(-2)],
          passText: 'You learned them on the walk over. It takes less than a minute. Nobody moves for much longer.',
          failText: 'You get the ninth one wrong. A mother corrects you, very gently, and you say it again.',
        },
      ],
    },
    {
      label: 'Promise them that it will be paid for',
      effects: [command(7), morale(-5)],
      resultText:
        'They cheer. You did not know that people could cheer at a graveside. Thirty of them ask for the next attack.',
    },
    {
      label: 'Take a shovel, and let someone else find the words',
      effects: [health(-5), morale(6)],
      resultText:
        'You fill in the trench with the rest of them until your hands open. An old man says something short. You are ' +
        'too far down the line to hear it.',
    },
  ],
};

const song: EventDef = {
  ...pool('rising'),
  id: 'a4.rising.song',
  weight: 9,
  weightMods: whenLow('morale'),
  title: 'The new words',
  text:
    'It is an old digging song, about a man who went back for his lamp. You have known it all your life. Tonight ' +
    'they are singing it two fires away, and it is about you. Gold in the face and Red in the bone, it goes, which ' +
    'is not bad. In the third verse you cannot be killed.',
  variants: [
    {
      text:
        'A boy is whistling as he cleans his rifle, and your mouth has the next line ready before you hear that he ' +
        'has a different one. There used to be a lamp in it, and a man who went back. Now there is somebody with a ' +
        'Gold’s face, whom no bullet can find. He sees who is listening, and stops, and goes as red as his hands.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'It is an old digging song, about a man who went back for his lamp. Somebody had to tell you that. Tonight they are singing it two fires away with new words, and it is about you. Gold in the face and Gold in the bone, it goes, and here all the same, which is not bad. In the third verse you cannot be killed.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'A boy is whistling as he cleans his rifle, and one of your Reds is humming under it, a different line. There used to be a lamp in the song, and a man who went back. Now there is a Gold in it, whom no bullet can find. The boy sees who is listening, and stops, and goes as red as his hands.',
    },
  ],
  choices: [
    {
      label: 'Let them sing it',
      effects: [command(7), morale(-4)],
      resultText:
        'It is all over the army in a week. On the next patrol two brothers walk down the middle of a road, humming. ' +
        'One of them had believed the third verse.',
    },
    {
      label: 'Sit down, and ask for the old words',
      effects: [morale(7), command(-3)],
      resultText:
        'They are shy of you at first. Then somebody’s grandmother takes the low part, and the man goes back for his ' +
        'lamp, as he always did.',
    },
    {
      label: 'Give them a verse with the names of the dead in it',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 11,
          pass: [command(5), morale(4), trust(1)],
          fail: [command(-3), morale(-2)],
          passText: 'They have to add a verse the week after, and then another. Nobody proposes to leave one out.',
          failText: 'It does not scan. They sing it once, out of kindness, and go back to the one where you live.',
        },
      ],
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// The Gold side

const hangingList: EventDef = {
  ...pool('gold'),
  id: 'a4.gold.hanging_list',
  weight: 11,
  place: { pick: 'threatened' },
  title: 'Twenty-six names',
  text:
    'The list for {place} has twenty-six names on it, and a space at the bottom for yours. There is a column for the ' +
    'grounds. Tools. Talk. Talk. Brother of above. It is the usual thing, says the officer who brought it, and wants ' +
    'only a signature. He has a second copy with him, in case you should spoil the first.',
  variants: [
    {
      text:
        'It comes between a bill for boots and a request for leave. Twenty-six people at {place} are to be hanged, ' +
        'if you would sign where the clerk has made his small cross. You look for what they did. Most of them talked. ' +
        'One of them is down as the brother of the name before. The officer is looking at his watch.',
    },
  ],
  choices: [
    {
      label: 'Sign it',
      effects: [exposure(-11), morale(-10), at('unrest', -5), at('resentment', 6), trust(-1)],
      resultText:
        'He blots your name for you. You had always supposed that it would feel like something, and it feels like ' +
        'signing for boots.',
    },
    {
      label: 'Strike out the talkers: rope costs money',
      effects: [
        at('resentment', 2),
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [morale(-3), command(2)],
          fail: [exposure(4), morale(-6)],
          passText:
            'He laughs, and says that you should have been a Copper. Nineteen names have lines through them. You ' +
            'remember the other seven.',
          failText:
            'He says that there is plenty of rope. The second copy goes up to someone else, with a note about you ' +
            'pinned to it.',
        },
      ],
    },
    {
      label: 'Lose it, and then lose the second copy',
      tags: ['redInstinct', 'treason'],
      effects: [exposure(7), morale(7), at('unrest', 3), trust(1)],
      resultText:
        'Both of them go into the stove. It will be weeks before anyone draws up another. The officer has been asking ' +
        'your clerk how a thing like that gets lost twice.',
    },
  ],
};

const grayWontFire: EventDef = {
  ...pool('gold'),
  id: 'a4.gold.gray_wont_fire',
  weight: 10,
  cast: { soldier: grayBut(REFUSED) },
  place: { pick: 'threatened' },
  title: 'A rifle on the ground',
  text:
    'The crowd at {place} has walked right up to your line with its hands open. The order to fire has been given, ' +
    'and given again. {soldier.name} has laid a rifle on the ground, neatly, with the bolt open, and is standing to ' +
    'attention next to it. The rest of the Grays are waiting to see what that costs.',
  variants: [
    {
      text:
        'You arrive at {place} in the middle of a silence. There is a crowd, with nothing in its hands, and a line ' +
        'of Grays facing it, and one gap in the line. {soldier.name} is in the gap, eyes front, with the rifle lying ' +
        'at those polished boots. "I heard the order," {soldier.firstName} tells you. "I heard it both times."',
    },
  ],
  choices: [
    {
      label: 'Have {soldier.firstName} shot',
      effects: [
        { k: 'kill', role: 'soldier', cause: 'was shot for refusing an order' },
        exposure(-10),
        command(4),
        morale(-10),
      ],
      resultText:
        'The line obeys that order. It turns out that most of them had only been waiting to be told which way to ' +
        'point. The crowd goes home.',
    },
    {
      label: 'Say that a crowd like this is not worth the powder',
      effects: [
        npcTag('soldier', REFUSED),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [
            exposure(-8),
            command(2),
            opinion('soldier', 15),
            remember('soldier', 'spared', 'you laughed off the order they would not obey'),
          ],
          fail: [exposure(4), command(-5)],
          passText:
            'You say it through a yawn. The officers smile. The line shoulders arms, and {soldier.firstName} picks up ' +
            'the rifle with hands that have only now begun to shake.',
          failText:
            'It comes out too fast. An officer writes something down, and in the line they have started looking at ' +
            'one another.',
        },
      ],
    },
    {
      label: 'Pick up the rifle, hand it back, and send the line to its supper',
      tags: ['redInstinct'],
      effects: [
        exposure(7),
        command(-3),
        morale(8),
        at('unrest', -5),
        npcTag('soldier', REFUSED),
        opinion('soldier', 25),
        remember('soldier', 'spared', 'you picked up their rifle and sent the line home'),
      ],
      resultText:
        'Peerless do not bend down to pick things up. A hundred people saw one do it, and by morning they have told ' +
        'the rest.',
    },
  ],
};

const officersEnjoying: EventDef = {
  ...pool('gold'),
  id: 'a4.gold.officers',
  weight: 9,
  title: 'The score',
  text:
    'Supper is loud tonight. Your officers have been keeping order in the low quarter, and two of the lieutenants ' +
    'are keeping score on the tablecloth, in gravy. They are both about twenty. They have saved you a chair. "You ' +
    'never tell us yours," says one of them, and holds out the spoon.',
  variants: [
    {
      text:
        'There is a new game in the mess. You put a coin in the bowl when you come off duty in the low quarter, and ' +
        'say a number, and whoever says the highest number takes the bowl. Nobody has explained to you what the ' +
        'numbers are. A lieutenant with very good teeth pushes the bowl along the table until it stops at your plate.',
    },
  ],
  choices: [
    {
      label: 'Make up a number',
      effects: [exposure(-10), morale(-8)],
      resultText: 'You pick a high one. They bang on the table. You find that you have eaten everything on your plate.',
    },
    {
      label: 'Ask them for the names, since they are so good at counting',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 12,
          pass: [command(4), morale(4), at('resentment', -3, 'here')],
          fail: [exposure(5), command(-3)],
          passText:
            'You ask for them by breakfast, spelled correctly, as if it were a matter of paper. They are up all night ' +
            'going from door to door. In the morning neither of them wants the bowl.',
          failText: 'Somebody giggles. "Names?" says the lieutenant. "They have names?" He is still looking at you.',
        },
      ],
    },
    {
      label: 'Put both lieutenants on a charge',
      tags: ['redInstinct'],
      effects: [exposure(6), command(-4), morale(7), at('oppression', -4, 'here')],
      resultText:
        'The table goes quiet, and stays quiet for days. One of them has an uncle. He would like to know what a few ' +
        'Reds are to you.',
    },
  ],
};

const servantVanishes: EventDef = {
  ...pool('gold'),
  id: 'a4.gold.servant',
  weight: 9,
  weightMods: whenWatched,
  title: 'The bath has not been run',
  text:
    'The Red who runs your bath is gone. The bed is made and the towels are folded. It is happening all over, says ' +
    'the steward; they hear that the mines are up, and one morning they are not there. He has the form for the ' +
    'Grays ready, with the time left blank. On your desk somebody has turned your cup upside down, the way they do ' +
    'in the mines for a person who is late home.',
  variants: [
    {
      text:
        'Your boots are where you left them, and still dirty, so you know before the steward tells you. The Red who ' +
        'cleaned them has walked out in the night. The rule is to tell the Grays within the hour. It has been nearly ' +
        'that. The steward coughs. Inside the left boot, when you pull it on, is a small heel of bread, wrapped in a ' +
        'clean rag: what you give someone who has a long shift ahead.',
    },
  ],
  choices: [
    {
      label: 'Fill in the time, and sign the form',
      effects: [exposure(-9), morale(-7), trust(-1)],
      resultText: 'They have the dogs out by nine. The captain sends a note to thank you for being so prompt.',
    },
    {
      label: 'Say that you had the thief thrown out yourself',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [exposure(-7), morale(2)],
          fail: [exposure(5)],
          passText:
            'You even invent the spoon. The steward tears up the form, a little disappointed. Nobody hunts a servant ' +
            'who has only been dismissed.',
          failText: 'The steward counts the silver, being thorough. It is all there. He tells you so.',
        },
      ],
    },
    {
      label: 'Say it was an errand, and that it may take some time',
      tags: ['redInstinct', 'treason'],
      effects: [exposure(6), morale(6), trust(1)],
      resultText:
        'The steward asks what sort of errand. You run your own bath for a fortnight, and he hears you do it.',
    },
  ],
};

const medal: EventDef = {
  ...pool('gold'),
  id: 'a4.gold.medal',
  weight: 9,
  weightMods: whenWatched,
  title: 'For the restoration of order',
  text:
    'They are giving you a medal. The citation says that order was restored, and gives the number of dead as though ' +
    'it were a temperature. You mostly remember standing in a road. There is to be a dinner, and you will be ' +
    'expected to say a few words. Your sergeant, who did the work, is on duty at the door.',
  variants: [
    {
      text:
        'The box is lined with velvet, and there is a second, smaller box inside it for the ribbon. "For steadiness ' +
        'among the lowColors," somebody reads out. Everyone claps. What you did was to stand in a road and be ' +
        'obeyed, by a sergeant who is now holding your coat. A colonel calls for a speech.',
    },
  ],
  choices: [
    {
      label: 'Say the few words',
      effects: [exposure(-10), morale(-7), command(3)],
      resultText:
        'You thank your officers, the Society and the weather. It gets a laugh. The thing is heavier than it looks, ' +
        'and pulls your collar to one side.',
    },
    {
      label: 'Pin it on the sergeant',
      effects: [command(7), exposure(4), morale(2)],
      resultText:
        'The sergeant goes scarlet. The barracks drink your health until three. At the top table they have decided to ' +
        'call it eccentric, for the moment.',
    },
    {
      label: 'Sell it, and send the money to that road',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [morale(6)],
          fail: [morale(3), exposure(6)],
          passText:
            'It goes through two pawnbrokers and a priest. When someone asks where your medal is, you say that you ' +
            'have so many. They like that.',
          failText:
            'The pawnbroker knows what it is, and whose. He sends it back to you with his compliments, by way of the ' +
            'colonel.',
        },
      ],
    },
  ],
};

const lettersHome: EventDef = {
  ...pool('gold'),
  id: 'a4.gold.letters',
  weight: 9,
  title: 'Letters home',
  text:
    'You owe nineteen letters, to the families of Grays who will not be coming back. There is a printed form. You ' +
    'write in the name, and cross out either "bravely" or "at once". The clerk says that most officers do the whole ' +
    'stack over a drink. One of the nineteen was seventeen, and his mother has written first, to ask why he has not.',
  variants: [
    {
      text:
        'The clerk has sharpened a pen for you and left a stack of nineteen forms. They all begin, It is with pride. ' +
        'At the bottom there is a letter that came the other way, from a mother who has heard nothing for a month. ' +
        'He was seventeen, and he was always good about writing. She wonders if there is something wrong with the ' +
        'post.',
    },
  ],
  choices: [
    {
      label: 'Sign the forms',
      effects: [exposure(-8), morale(-5), command(-2)],
      resultText: 'It takes eleven minutes. You cross out "at once" in all of them, to be fair.',
    },
    {
      label: 'Write all nineteen by hand',
      effects: [command(7), health(-4), exposure(4)],
      resultText:
        'It takes three nights. The Grays hear of it, because Grays hear everything. So do your fellow officers, who ' +
        'ask whether you have run out of forms.',
    },
    {
      label: 'Write only to the mother, and tell her how it was',
      effects: [morale(6), exposure(3), command(-3)],
      resultText:
        'You tell her that he was frightened, and that somebody was holding his hand. You do not tell her whose hand ' +
        'it was. The censor reads it twice before he lets it go.',
    },
  ],
};

/** The man with the files comes once, whichever of the two cards brings him. */
const FILES_FLAG = 'a4.files';
const NO_FILES_YET: Condition = { k: 'not', c: { k: 'flag', flag: FILES_FLAG } };
const filesShown: Effect = { k: 'flag', flag: FILES_FLAG, v: true };

const SPY_TEXT =
  'Somebody on your staff is talking to the Sons. Two convoys have been met on the road by people who knew the hour. ' +
  'So a polite man has come to see you, with three files under his arm.';

const giveCook: EventDef['choices'][number] = {
  label: 'Give him the cook',
  effects: [filesShown, exposure(-9), morale(-8), trust(-1)],
  resultText:
    'They take the cook out through the kitchen, with flour still on both arms. The convoys go on being met. The ' +
    'polite man does not come back, though. He had only wanted a name.',
};
const ownFile: EventDef['choices'][number] = {
  label: 'Open your own file, and read it to him aloud',
  effects: [
    filesShown,
    {
      k: 'roll',
      stat: 'bearing',
      dc: 12,
      pass: [exposure(-10), morale(3)],
      fail: [exposure(7)],
      passText:
        'You do the voices. By the second page he is laughing, and by the fourth he has apologised for having one at ' +
        'all.',
      failText:
        'You stop at a date you had not expected to see. It is only for a moment. He says that you read very well.',
    },
  ],
};
const deadClerk: EventDef['choices'][number] = {
  label: 'Remember a clerk who asked about convoys, and who is dead',
  effects: [
    filesShown,
    {
      k: 'roll',
      stat: 'cunning',
      dc: 11,
      pass: [exposure(-8)],
      fail: [exposure(5), command(-3)],
      passText:
        'The dead make excellent spies. He closes three files and opens a fourth, and thanks you for your memory.',
      failText: 'He wonders how a dead clerk met the second convoy. He asks it kindly, and moves in down the corridor.',
    },
  ],
};

const spyHuntSecond: EventDef = {
  ...once('gold', NO_FILES_YET),
  id: 'a4.gold.spy_hunt_a',
  weight: 10,
  weightMods: whenWatched,
  cast: { second: SECOND },
  title: 'Three files',
  text:
    `${SPY_TEXT} One is the cook’s. One is {second.name}’s, and it is thick. The third is yours, but that is only a ` +
    'formality, he says, and laughs. He would like to leave with a name.',
  variants: [
    {
      text:
        'The man from the inquiry admires your curtains before he sits down. Two convoys have been lost, and only ' +
        'your staff knew the hour. He puts three files on the desk and squares the edges. There is the cook. There ' +
        'is {second.name}. "And one for you, forgive me, everybody has one." He is in no hurry. He only needs to ' +
        'write down somebody.',
    },
  ],
  choices: [
    giveCook,
    {
      label: 'Give him {second.firstName}',
      effects: [
        filesShown,
        exposure(-12),
        command(-8),
        morale(-6),
        opinion('second', -60),
        remember('second', 'betrayed', 'you gave their file to the spy hunters'),
      ],
      resultText:
        'They question {second.firstName} for nine days and find nothing, because there is nothing to find. You get ' +
        'your second back. You do not get back whoever it was that used to laugh at your jokes.',
    },
    ownFile,
    deadClerk,
  ],
};

const spyHunt: EventDef = {
  ...once('gold', NO_FILES_YET, { k: 'not', c: { k: 'cast', role: 'second', field: 'alive', op: '==', v: true } }),
  id: 'a4.gold.spy_hunt_b',
  weight: 10,
  weightMods: whenWatched,
  cast: { second: optional(SECOND) },
  title: 'Three files',
  text:
    `${SPY_TEXT} One is the cook’s. One belongs to a clerk who has been dead for a month. The third is yours, ` +
    'but that is only a formality, he says, and laughs. He would like to leave with a name.',
  variants: [
    {
      text:
        'The man from the inquiry admires your curtains before he sits down. Two convoys have been lost, and only ' +
        'your staff knew the hour. He puts three files on the desk and squares the edges. There is the cook. There ' +
        'is a clerk who died, and whom nobody told him about. "And one for you, forgive me, everybody has one." He ' +
        'only needs to write down somebody.',
    },
  ],
  choices: [giveCook, ownFile, deadClerk],
};

const truceWounded: EventDef = {
  ...pool('gold', { k: 'atWar', fac: 'fac_sons' }),
  id: 'a4.gold.truce_wounded',
  weight: 10,
  title: 'A white shirt on a pick handle',
  text:
    'At noon the guns stop, on nobody’s order. There are wounded lying between the lines, yours and theirs. A man ' +
    'has walked out from the other side with a white shirt tied to a pick handle. He wants an hour. He shouts it in ' +
    'an accent that you spent a year losing. Your gunners would like to know if you have noticed how plainly they ' +
    'can see him.',
  variants: [
    {
      text:
        'You can hear them calling, out in the middle, and at this distance you cannot tell which side they belong ' +
        'to. Someone over there has put a white shirt on a pick and is standing up beside it. One hour, he shouts, ' +
        'and no tricks, and then a word that nobody near you understands. It means before the lamp goes out. Your ' +
        'gunners are looking along their sights, and then at you.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'At noon the guns stop, on nobody’s order. There are wounded lying between the lines, yours and theirs. A man has walked out from the other side with a white shirt tied to a pick handle. He wants an hour. He says please, and then he says my lord. Your gunners would like to know if you have noticed how plainly they can see him.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'You can hear them calling, out in the middle, and at this distance you cannot tell which side they belong to. Someone over there has put a white shirt on a pick and is standing up beside it. One hour, he shouts, and no tricks. He is about as old as you are. Your gunners are looking along their sights, and then at you.',
    },
  ],
  choices: [
    {
      label: 'Give the hour, and carry a stretcher yourself',
      tags: ['redInstinct'],
      effects: [exposure(7), morale(9), health(-3), trust(1)],
      resultText:
        'You take the front and he takes the back, and neither of you says anything. At the end he looks at your ' +
        'hands on the poles, and then up at your eyes, and he frowns.',
    },
    {
      label: 'Give the hour, and use it to count their guns',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [exposure(-7), command(5), morale(-4)],
          fail: [exposure(2), command(-2), morale(-4)],
          passText:
            'Two of your bearers are gunners, with red crosses on their sleeves. By evening you have all of it on a ' +
            'map. It is a very good map.',
          failText:
            'They see what your bearers are looking at. The shirt comes down with half the hour left, and half the ' +
            'wounded.',
        },
      ],
    },
    {
      label: 'Refuse, and start the guns again',
      effects: [exposure(-10), command(2), morale(-10), sonsReserve(-4), trust(-1)],
      resultText: 'He gets back behind the wall. He leaves the shirt. You can see it out there for days.',
    },
  ],
};

const pinkMessage: EventDef = {
  ...once('gold'),
  id: 'a4.gold.pink_message',
  weight: 9,
  weightMods: whenWatched,
  title: 'A present from the general',
  text:
    'The general has sent you a Pink, as one might send a basket of fruit. She fills your glass, and laughs at ' +
    'something you did not say, and bends to your ear. She tells you the name of a tunnel in Lykos. "They want an ' +
    'answer," she says. "Any sort. I have to carry something back." Across the room the general is watching to see ' +
    'whether you like your present.',
  variants: [
    {
      text:
        'You had not asked for wine, or for company, but the general has sent both, with his compliments. The Pink ' +
        'sits down on the arm of your chair. For the room she says that you have beautiful hands. For you, without ' +
        'moving her lips much, she says that they know who had them before. The Sons would like to hear from you. She ' +
        'is to bring back whatever you give her.',
    },
  ],
  choices: [
    {
      label: 'Give her the date of the next movement',
      effects: [trust(1), exposure(6), morale(6), force('patron', 'reserve', -3)],
      resultText:
        'You say it into her hair, and the general raises his glass to you. On the day, the column finds a bridge ' +
        'down, and someone wants to know who was told.',
    },
    {
      label: 'Laugh, and send her back to the general',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [exposure(-9), morale(-4)],
          fail: [exposure(4), morale(-3)],
          passText:
            'You say that you prefer the wine. The room roars. She curtsies, with nothing to carry back, and goes to ' +
            'tell them so.',
          failText: 'It is a good laugh, but it is late. The general had been counting how long she whispered.',
        },
      ],
    },
    {
      label: 'Tell the general what she said',
      effects: [exposure(-10), morale(-11), trust(-1)],
      resultText:
        'He is delighted with you. She does not look back when they take her out. She had been told that you were one ' +
        'of their own.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// The war, from either side: news from the front

const frontHeldRising: EventDef = {
  ...pool('rising', foughtOver),
  id: 'a4.war.front_held_rising',
  weight: 14,
  place: { pick: 'held', away: true },
  title: 'News from {place}',
  text:
    'The runner from {place} has not slept, and tells it in the wrong order. There has been fighting. It is over, or ' +
    'it has stopped. {place} is yours tonight. You ask how many are left to hold it, and the runner starts to count, ' +
    'using names, and has to begin again.',
  variants: [
    {
      text:
        'There has been fighting at {place}. Your flag is over it this evening, what is left of the flag. They have ' +
        'sent you a list of what they need, and it is written on the back of a list of what they needed last week. ' +
        'Nothing has been crossed off. The runner who brought it asks if he can sit down.',
    },
  ],
  choices: [
    {
      label: 'Send them the reserve',
      effects: [garrison(6), sonsReserve(-6), command(-4), morale(3)],
      resultText:
        'They set out in the dark, singing, until somebody points out that it is a war. Now there is nobody behind you.',
    },
    {
      label: 'Go there yourself, and be seen',
      effects: [health(-9), command(8), at('unrest', -4)],
      resultText:
        'You walk the whole line, slowly, with your head up. It does them good. It does you a splinter the length of ' +
        'a finger.',
    },
    {
      label: 'Tell them to hold with what they have',
      effects: [command(4), morale(-6)],
      resultText: 'The answer is one word long, and quite respectful.',
    },
  ],
};

const frontAttackRising: EventDef = {
  ...pool('rising', foughtOver, sameHands),
  id: 'a4.war.front_attack_rising',
  weight: 12,
  place: { pick: 'threatened' },
  title: 'News from {place}',
  // The houses fight over these towns too, so it never says who attacked.
  text:
    'There has been fighting over {place}, and at the end of it {place} is still theirs. Your scouts have brought back ' +
    'everybody they could find who was breathing, and did not stop to ask whose they were. The barn is full. A ' +
    'company commander gives you the count in a low voice. There are more of them out there, she says. You can hear ' +
    'them when the wind drops.',
  variants: [
    {
      text:
        'You smell it before you see it, hot oil and iodine: the wounded from {place}. There has been fighting there, ' +
        'and the Golds still have it. Somebody has kept the count in chalk on a door, and somebody else has leaned on ' +
        'it. "About sixty," says the orderly, and looks at his sleeve. "That’s the ones we could get to."',
    },
  ],
  choices: [
    {
      label: 'Call for volunteers',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [command(5), sonsReserve(5), morale(-2)],
          fail: [command(-4), morale(-4)],
          passText: 'They step forward before you have finished asking. You had a better ending prepared, too.',
          failText:
            'They look at the stretchers, and then at their boots. In the end nine come forward, and you know them all.',
        },
      ],
    },
    {
      label: 'Stop everything until the wounded are in',
      effects: [command(-5), morale(6), trust(1)],
      resultText:
        'It takes two days, and everything with wheels. The other side uses the two days as well. You can hear them ' +
        'hammering.',
    },
    {
      label: 'Cut the power to {place}',
      effects: [garrison(-4), at('unrest', 7), command(5), morale(-6), trust(-1)],
      resultText:
        'All the lamps go out at once, in the barracks and the clinic and the kitchens. From here it looks peaceful.',
    },
  ],
};

const frontHeldGold: EventDef = {
  ...pool('gold', foughtOver, sameHands),
  id: 'a4.war.front_held_gold',
  weight: 12,
  place: { pick: 'threatened', away: true },
  title: 'News from {place}',
  text:
    'There has been fighting at {place}, and it is still in Gold hands. The dispatch says so twice. It also asks for ' +
    'bandages, in three different places, as though whoever wrote it kept forgetting that they had. Your staff are ' +
    'pleased. Someone has opened a bottle over the map.',
  variants: [
    {
      text:
        'The dispatch from {place} has a boot print on it. There was fighting, and the Golds have kept the place. The ' +
        'garrison requests guns, men and bandages, and it is the bandages that are underlined. An aide reads it out ' +
        'loud in a fine clear voice, and your officers thump the table at the right moments.',
    },
  ],
  choices: [
    {
      label: 'Send them men',
      effects: [garrison(5), force('patron', 'reserve', -5), command(3), morale(-4)],
      resultText:
        'You sign for two companies. The form asks what they are to defend, and you leave that line until last.',
    },
    {
      label: 'Go up to the line for a month',
      effects: [health(-10), command(6), exposure(-8)],
      resultText:
        'You come back thinner, with a cough. Nobody asks a Peerless with mud to the thighs about their grandfather.',
    },
    {
      label: 'Send the bandages, and mislay the request for guns',
      tags: ['redInstinct'],
      effects: [exposure(6), garrison(-3), morale(6), trust(1)],
      resultText:
        'The bandages go up that night, twice as many as they asked for. The guns are on a siding somewhere. A ' +
        'quartermaster is walking up and down it with a list.',
    },
  ],
};

const frontLostGold: EventDef = {
  ...pool('gold', { k: 'happened', type: 'control_change', at: 'place', within: 2 }),
  id: 'a4.war.front_lost_gold',
  weight: 14,
  place: { pick: 'held' },
  title: 'The pin',
  text:
    '{place} is in the hands of the Sons. There is a pin on the map table that says otherwise, and nobody wants to be ' +
    'the one to move it. An old general remarks that Reds could never have managed it by themselves. Somebody must ' +
    'have helped them. He goes round the faces, one after another, to see who agrees.',
  variants: [
    {
      text:
        'Nobody has said it aloud yet. The pin at {place} is gold, and it ought to be red, and nine officers are ' +
        'studying other parts of Mars. "They were miners," says the old general at last. "A month ago they were ' +
        'miners. Who has been teaching them?" It is quite a good question. He puts it to the room, and the room has ' +
        'you in it.',
    },
  ],
  choices: [
    {
      label: 'Blame the officer who held it',
      effects: [exposure(-10), morale(-5), command(-2)],
      resultText:
        'It is a relief to everyone. The officer is not there to answer, and will not be. The table begins to ' +
        'remember that they never liked him.',
    },
    {
      label: 'Move the pin yourself, and say nothing',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 10,
          pass: [morale(5)],
          fail: [exposure(5)],
          passText: 'It goes in with a small click. You are the only person in the room who knows that you enjoyed it.',
          failText: 'The pin rolls under the table. When you come up with it you are smiling, and you do not know why.',
        },
      ],
    },
    {
      label: 'Say that they seem to have managed it very well',
      tags: ['redInstinct'],
      effects: [exposure(8), morale(8)],
      resultText:
        'In the silence you can hear the lamps. Then the general laughs, and the others do. He has stopped looking ' +
        'round the table, though. He has found somewhere to look.',
    },
    {
      label: 'Ask for the men to take it back',
      effects: [command(8), morale(-8), trust(-1)],
      resultText: 'You get them. You also get a drink, a hand on the shoulder, and a night in which you do not sleep.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// The war, from either side: the rest

const houseFallsRising: EventDef = {
  ...pool('rising', { k: 'happened', type: 'house_fall', within: 3 }),
  id: 'a4.war.house_falls_rising',
  weight: 14,
  title: 'A house falls',
  text:
    'A great house has fallen. You hear it from the cook, who had it from a carter, who is wearing one of its ' +
    'buttons. Its soldiers are out on the roads with their badges cut off. Some of them have stopped at your ' +
    'pickets, and have laid their rifles down in a row. It is an extremely straight row.',
  variants: [
    {
      text:
        'Yesterday there was one more great house than there is today. It means very little here, except that a ' +
        'company of its Grays has walked in under a pillowcase and is sitting in your yard. They have not been paid, ' +
        'or fed, or told what to do. Your people have come to look at them. It is the last of the three that seems ' +
        'to be troubling them most.',
    },
  ],
  choices: [
    {
      label: 'Hire them, at the pay they are used to',
      effects: [command(9), sonsReserve(4), morale(-4), trust(-1)],
      resultText:
        'They are worth every coin. Your own fighters, who are paid in soup, stand and watch them drill, and work it ' +
        'out.',
    },
    {
      label: 'Keep the rifles, feed them once, and send them on',
      effects: [command(3), morale(2)],
      resultText:
        'They thank you for the soup, and line up to do it. Down the road you see them slow, and stop, and wait for ' +
        'someone to say left or right.',
    },
    {
      label: 'Take the ones who will swear to the clans, face to face',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 12,
          pass: [command(7), sonsReserve(2), trust(1)],
          fail: [command(-4), morale(-2)],
          passText:
            'You have them do it one at a time, to an old driller on a stool. It takes all night. Some of them ask her ' +
            'to say it again, so as to get it right.',
          failText:
            'The first one gets as far as her name, and laughs. It is only nerves. By the time that has been ' +
            'explained there are teeth on the ground.',
        },
      ],
    },
  ],
};

const houseFallsGold: EventDef = {
  ...pool('gold', { k: 'happened', type: 'house_fall', within: 3 }),
  id: 'a4.war.house_falls_gold',
  weight: 14,
  title: 'A house falls',
  text:
    'A great house has fallen. At the officers’ club they have turned its portrait to the wall, and somebody has ' +
    'already measured the space. Two of its captains are at your door with their swords wrapped in a blanket. They ' +
    'would take any post at all. "You will understand," says one of them. "They say that you have no people either."',
  variants: [
    {
      text:
        'The news is that a great house is finished, and the talk is about who gets the horses. Nobody at the club ' +
        'will sit with its two captains. So they come and sit with you. They are very correct. They want work, and ' +
        'they heard that you came from nowhere, and got on. "How is it done?" says the younger one. He really would ' +
        'like to know.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'A great house has fallen. At the officers’ club they have turned its portrait to the wall, and somebody has already measured the space. Two of its captains are at your door with their swords wrapped in a blanket. They would take any post at all. "You will understand," says one of them. "Your family has known hard times as well."',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'The news is that a great house is finished, and the talk is about who gets the horses. Nobody at the club will sit with its two captains. So they come and sit with you. They are very correct. They want work, and they heard that your people have lived on credit for years. "How is it done?" says the younger one. He really would like to know.',
    },
  ],
  choices: [
    {
      label: 'Give them both a post',
      effects: [command(7), exposure(4)],
      resultText:
        'They are good officers. They are also grateful, and have nothing left to think about but you. You notice ' +
        'them noticing things.',
    },
    {
      label: 'Say loudly that you do not hire beggars',
      effects: [exposure(-9), morale(-6)],
      resultText: 'The club approves. The younger one bows to you. He has had to learn it recently, and overdoes it.',
    },
    {
      label: 'Give them money, and tell them to get off Mars',
      effects: [command(-5), morale(5), exposure(1)],
      resultText:
        'The older one counts it, sees how much it is, and looks at you hard. Then he takes his friend by the elbow ' +
        'and goes, while there are still ships.',
    },
  ],
};

const phobosRising: EventDef = {
  ...pool('rising'),
  id: 'a4.war.phobos_dark_rising',
  weight: 8,
  weightMods: whenLow('morale'),
  title: 'Phobos goes dark',
  text:
    'Phobos is always lit. The docks never close, and you can read by it, if the print is large. Tonight it comes up ' +
    'black. People leave their tents and stand in the road to watch a hole go by among the stars. "Was that us?" ' +
    'somebody asks. They have all turned round to look at you.',
  variants: [
    {
      text:
        'The sentry wakes you to say that the moon is missing. It is there, once you know where to look. But every ' +
        'lamp on Phobos is out, the docks and the towers and the long bright line of the lift. Half the camp is up. ' +
        'The older ones have taken their hats off. They would like you to tell them if it is good news.',
    },
  ],
  choices: [
    {
      label: 'Say that it was',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [command(7), morale(2)],
          fail: [command(-4), morale(-4)],
          passText: 'The cheer goes down the whole valley. You will have to find out, in the morning, what you did.',
          failText:
            'An Orange who used to work up there laughs out loud. They put the lamps out when they are afraid of being ' +
            'shot at, she says. By anybody.',
        },
      ],
    },
    {
      label: 'March now, while nobody up there can see',
      effects: [command(6), health(-6), morale(-2)],
      resultText:
        'You make eleven miles before the light, and two of them are in the right direction. Still, it is where nobody ' +
        'expects you.',
    },
    {
      label: 'Let them look at the stars',
      effects: [morale(8), command(-3)],
      resultText:
        'Most of these people grew up under a ceiling. With the moon out of the way there are far more stars than ' +
        'usual. Nobody is fit for anything the next day.',
    },
  ],
};

const phobosGold: EventDef = {
  ...pool('gold'),
  id: 'a4.war.phobos_dark_gold',
  weight: 8,
  weightMods: whenWatched,
  title: 'Phobos goes dark',
  text:
    'Between the fish and the meat, Phobos goes out. Every lamp on it is dark, and the ladies take their glasses to ' +
    'the window. A fleet officer says that it will be sabotage, it always is. He would like a list from each of you, ' +
    'by morning, of any lowColors on your staff who have family up there. You can think of four.',
  variants: [
    {
      text:
        'The lights of Phobos have gone out, all at once, and the party has moved to the terrace to enjoy it. There ' +
        'is a bet on the reason. The man from the fleet is not betting. He is going from group to group with a small ' +
        'notebook, asking who employs people from the docks. You do. One of them is standing behind you with a tray.',
    },
  ],
  choices: [
    {
      label: 'Give him the four names',
      effects: [exposure(-9), morale(-8), trust(-1)],
      resultText:
        'In the morning you have four fewer servants. Phobos lights up again on the third night, and nobody ever says ' +
        'why it stopped.',
    },
    {
      label: 'Offer to show the ladies the constellations instead',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 11,
          pass: [exposure(-8), morale(4)],
          fail: [exposure(4)],
          passText:
            'You know the Gold names for them, and the stories. You keep it up for an hour. The man with the notebook ' +
            'gives up and gets himself a drink.',
          failText:
            'You point to three stars and call them the Drill. There is a pause. Nobody here has ever heard them ' +
            'called that.',
        },
      ],
    },
    {
      label: 'Say you have none, and get the four away tonight',
      tags: ['redInstinct'],
      effects: [exposure(7), morale(7), trust(1)],
      resultText:
        'They go out with the laundry. In the morning the officer counts your staff, and then counts the beds.',
    },
  ],
};

const refugeesRising: EventDef = {
  ...pool('rising'),
  id: 'a4.war.refugees_rising',
  weight: 10,
  title: 'Four hundred on the road',
  text:
    'There are about four hundred people on the road, and they have stopped because you are standing in it. They are ' +
    'Browns, mostly, with a few old Coppers and a goat. They are not running from the Golds. They are running from ' +
    'the war, and as far as they can see you are it. They would like to know which way is safe.',
  variants: [
    {
      text:
        'They come round the bend all together, four hundred of them, pushing what they own. When they see your flag ' +
        'they do not cheer. They pull the children in and move over to the side, to let you go by. "Which way are you ' +
        'fighting?" an old Brown asks you. He is carrying a door. "We’ll go the other."',
    },
  ],
  choices: [
    {
      label: 'Take them all in',
      effects: [command(-6), morale(7), trust(1)],
      resultText:
        'Four hundred more for soup, and they are frightened of you for a week. Then someone mends the cook’s stove, and ' +
        'someone else begins complaining about the salt.',
    },
    {
      label: 'Keep the ones who can march, and send on the rest',
      effects: [command(8), sonsReserve(4), morale(-8), trust(-1)],
      resultText:
        'It is quickly done. You had not thought about how it would sound. The goat stays, too, though nobody ordered ' +
        'that.',
    },
    {
      label: 'Find them somewhere to stop',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [morale(6), command(2)],
          fail: [health(-5), morale(-4)],
          passText:
            'There is an empty Gold summer house a day away, with forty beds and a lake. They stand on the lawn for some ' +
            'time before anyone will step on the carpet.',
          failText:
            'You lead them two days across country to a village that is not there any more. You give up your coat on the ' +
            'way back.',
        },
      ],
    },
  ],
};

const refugeesGold: EventDef = {
  ...pool('gold'),
  id: 'a4.war.refugees_gold',
  weight: 10,
  title: 'The road is full',
  text:
    'The road is full of people walking. There are handcarts, and grandmothers, and two men carrying a third on a ' +
    'door. Your column has guns to deliver and the right of way. The lead driver leans out of his cab and asks if he ' +
    'should go through them. He is not being cruel. He wants to know what gear to be in.',
  variants: [
    {
      text:
        'Your column has been standing still for ten minutes, which it is not used to. Up ahead the road is all ' +
        'people, going the other way, at the speed of the oldest. They look at the ground as they pass your car, all ' +
        'except one girl, who looks at you. "We’re late, dominus," says the driver. His foot is on the pedal, and he ' +
        'is waiting.',
    },
  ],
  choices: [
    {
      label: 'Tell him to use the horn, and keep moving',
      effects: [exposure(-9), morale(-8), command(3)],
      resultText:
        'They get out of the way. They are quick about it; they have had practice. In the mirror you can see people ' +
        'climbing down into the ditch for what they dropped.',
    },
    {
      label: 'Take the guns round by the fields, and call it a drill',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [morale(4), command(2)],
          fail: [command(-6), exposure(2)],
          passText:
            'It goes into the log as an exercise in broken ground. You are commended for it. The road stays full until ' +
            'evening.',
          failText:
            'Two of the carriers go into a bog up to their lamps. It takes a day to get them out, and you have to ' +
            'explain the bog.',
        },
      ],
    },
    {
      label: 'Halt the column until they have all gone by',
      tags: ['redInstinct'],
      effects: [exposure(6), morale(7), command(-3)],
      resultText:
        'It takes two hours. You get down and stand at the side of the road, for no reason that you could give your ' +
        'officers. They ask for one.',
    },
  ],
};

const sovereignRising: EventDef = {
  ...pool('rising', THRONE_STANDS),
  id: 'a4.war.sovereign_rising',
  weight: 9,
  title: 'The Sovereign speaks',
  text:
    'It comes from Luna, in the Sovereign’s name, on every wavelength there is, yours included. It regrets the loss ' +
    'of life. Any Red who is back at work in thirty days will have a pardon and full rations. At the end there is a ' +
    'picture of you, looking very Gold, and a sum of money. "Is that a lot?" asks a boy beside the set. It is.',
  variants: [
    {
      text:
        'They have put it out three times today, in the Sovereign’s name, with music. There is a pardon in it for ' +
        'everybody who goes home. There are full rations, for ever, and somebody in the crowd round the set says the ' +
        'word over again, quietly: full. There is nothing in it for you except a price. Nobody quite looks at you ' +
        'while it is being read out.',
    },
  ],
  choices: [
    {
      label: 'Tell them that anyone who wants the pardon can go',
      effects: [command(-7), morale(5), trust(1)],
      resultText:
        'A good many do, before it is light, so as not to be seen. Some of them have left you their boots. The ones ' +
        'who are still here in the morning are here on purpose.',
    },
    {
      label: 'Break the set, and forbid the rest',
      effects: [command(6), morale(-7), trust(-1)],
      resultText:
        'You put your boot through it. It is what the magistrate would have done, and he would have used the same ' +
        'words.',
    },
    {
      label: 'Answer it, on the same wavelength',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 12,
          pass: [command(9), morale(4), force('fac_sons', 'power', 2)],
          fail: [command(-4), morale(-4)],
          passText:
            'You read out what a full ration is, by weight, and what a helium quota is, by weight. You leave them to ' +
            'subtract. They are playing it back in the tunnels within a day.',
          failText:
            'You lose the thread, and in your head you can hear a Gold tutor correcting your vowels. They play it back ' +
            'on Luna, for fun.',
        },
      ],
    },
  ],
};

const sovereignGold: EventDef = {
  ...pool('gold', THRONE_STANDS),
  id: 'a4.war.sovereign_gold',
  weight: 9,
  title: 'The Sovereign speaks',
  text:
    'You all stand up for it, with your glasses filled. The speech is from Luna, in the Sovereign’s name, and it says ' +
    'that Mars will be quiet by the end of the year. Then it thanks the loyal officers of Mars. It thanks them in ' +
    'alphabetical order, and there you are, between two people who have ancestors.',
  variants: [
    {
      text:
        'It is on in the mess, in the hall and in the baths, in the Sovereign’s name. The rebels will be offered a ' +
        'pardon. The next sentence explains to officers, in a lower tone, what the pardon will be worth. Everyone ' +
        'nods. They are filling the glasses for the toast, and somebody has put one in your hand.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'You all stand up for it, with your glasses filled. The speech is from Luna, in the Sovereign’s name, and it says that Mars will be quiet by the end of the year. Then it thanks the loyal officers of Mars. It thanks them in alphabetical order, and there you are, with your family’s name said correctly for once.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'It is on in the mess, in the hall and in the baths, in the Sovereign’s name. The rebels will be offered a pardon. The next sentence explains to officers, in a lower tone, what the pardon will be worth. Everyone nods. They are filling the glasses. You have drunk this toast since you were given water to do it with, and somebody has put one in your hand.',
    },
  ],
  choices: [
    {
      label: 'Drink the toast',
      effects: [exposure(-9), morale(-6)],
      resultText:
        'You drink it standing very straight. Your neighbour says that you had tears in your eyes. He is moved.',
    },
    {
      label: 'Write to Luna that full bellies would end it sooner',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 12,
          pass: [morale(6), { k: 'loc', loc: 'loc_lykos', field: 'resentment', d: -4 }],
          fail: [exposure(6), morale(-2)],
          passText:
            'You do it entirely in tons and percentages. Someone on Luna underlines a figure, and a ship is loaded. ' +
            'Nobody will ever know that it was a kindness.',
          failText:
            'The reply thanks you for your interest in what Reds eat. Copies have gone to everyone you would rather ' +
            'they had not.',
        },
      ],
    },
    {
      label: 'Put the glass down, and go out for some air',
      tags: ['redInstinct'],
      effects: [exposure(6), morale(6)],
      resultText:
        'There is a Brown on the back step, having a smoke. He starts to get up. You shake your head, and the two of ' +
        'you listen to the cheering through the wall.',
    },
  ],
};

const winterRising: EventDef = {
  // The first winter of the war only: 'None of them has ever had one.'
  ...once('rising', IS_WINTER, { k: 'actTurn', op: '<', v: SEASONS_PER_YEAR }),
  id: 'a4.war.winter_rising',
  weight: 16,
  title: 'The first cold',
  text:
    'It snowed in the night. The companies from the mines have never been cold before; whatever else it was down ' +
    'there, it was warm. They are standing about in curtains and carpets with their hands under their arms. The ' +
    'doctor, who is really a horse doctor, wants fuel for the ward. Your drivers want the same fuel for the engines.',
  variants: [
    {
      text:
        'A girl of twenty, who has drilled gas pockets by hand, comes to report that there is something wrong with ' +
        'the air. It is only winter. None of them has ever had one. By noon the ward is full of feet. There is enough ' +
        'fuel to keep the stoves lit or to keep the engines from freezing, and the doctor and the drivers have both ' +
        'come to tell you which.',
    },
  ],
  choices: [
    {
      label: 'The stoves',
      effects: [command(-6), health(4), morale(5)],
      resultText:
        'The engines crack in the night, one after another, like somebody walking on plates. In the ward they are ' +
        'taking off their gloves.',
    },
    {
      label: 'The engines',
      effects: [command(7), morale(-7), health(-3)],
      resultText:
        'The guns move, and the other side, which had not expected them to, moves back. The doctor sends you a number ' +
        'every morning. It is always just the number.',
    },
    {
      label: 'Take an axe to the nearest Gold park, and lead the way',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 12,
          pass: [command(5), morale(5), health(-2)],
          fail: [health(-10), command(1)],
          passText:
            'The trees have brass labels, with the names of the people who planted them. They burn for three weeks.',
          failText:
            'You were bred, and then rebuilt, for other things. The axe skids on the frozen bark. They carry you home ' +
            'on top of the wood.',
        },
      ],
    },
  ],
};

const winterGold: EventDef = {
  ...pool('gold', IS_WINTER),
  id: 'a4.war.winter_gold',
  weight: 16,
  title: 'White fur',
  text:
    'There is ice on the inside of the windows. The Grays at the outposts are still in their autumn coats, and the ' +
    'patrols say that the Reds over the way are wearing curtains. This morning a wagon of furs arrived, for officers. ' +
    'Yours is white, and fits perfectly. You were nearly grown before you found out that air could be cold.',
  variants: [
    {
      text:
        'The wagon that got through the snow turns out to be full of fur coats. There is one for every officer, with ' +
        'the name sewn in. The Gray who carries yours up the stairs has rags round his hands. He holds it open for ' +
        'you, and waits. It weighs about as much as a child. It is the warmest thing you have ever touched.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'There is ice on the inside of the windows. The Grays at the outposts are still in their autumn coats, and the patrols say that the Reds over the way are wearing curtains. This morning a wagon of furs arrived, for officers. Yours is white, and fits perfectly. When you were small you had one just like it, and lost it, and nobody minded.',
    },
    {
      when: [{ k: 'born', color: 'gold' }],
      text: 'The wagon that got through the snow turns out to be full of fur coats. There is one for every officer, with the name sewn in. The Gray who carries yours up the stairs has rags round his hands. He holds it open for you, and waits. It weighs about as much as a child, and he has carried nine of them up before yours.',
    },
  ],
  choices: [
    {
      label: 'Put it on',
      effects: [exposure(-9), morale(-5), health(3)],
      resultText:
        'You look magnificent. Everyone says so. You keep it on indoors, too, because you cannot stop being cold.',
    },
    {
      label: 'Send the whole wagon to the outposts',
      effects: [command(8), exposure(4), health(-4)],
      resultText:
        'There are sentries on the northern line dressed like archdukes. They would follow you anywhere. Your brother ' +
        'officers, in their autumn coats, would like a word.',
    },
    {
      label: 'Leave a sledge of blankets where the other side will find it',
      tags: ['redInstinct', 'treason'],
      effects: [exposure(7), morale(8), trust(1)],
      resultText:
        'In the morning the sledge has gone. In the snow where it stood is a tin cup, turned the right way up. A ' +
        'patrol has seen that as well.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// The war, from either side: somebody who remembers you

const rememberedWellRising: EventDef = {
  ...once('rising'),
  id: 'a4.war.remembered_well_rising',
  weight: CALLBACK_WEIGHT,
  cast: { friend: whoRemembers('saved', 'spared', 'owed') },
  title: 'Thirty people and a rifle',
  text:
    '{friend.name} has been standing in the queue to see you since before it was light. "You won’t remember me." You ' +
    'do. You did {friend.firstName} a good turn once, when it would have been easier not to. Out on the road there are ' +
    'thirty people with picks, and one good rifle. "I’ve told them about it that often," says {friend.firstName}. "They ' +
    'wanted to see if it was true."',
  choices: [
    {
      label: 'Take the thirty, and put them where they are needed',
      effects: [command(9), morale(-6), opinion('friend', 5)],
      resultText:
        'The place that needs thirty people is the place where the last thirty were. {friend.firstName} thanks you for ' +
        'it.',
    },
    {
      label: 'Ask {friend.firstName} to stay, and keep them out of the line',
      effects: [
        morale(8),
        command(-2),
        opinion('friend', 10),
        remember('friend', 'saved', 'you kept them out of the line when they asked to fight'),
      ],
      resultText:
        'They dig the wells and run the kitchen. {friend.firstName} has found out how you like your tea, and tells you ' +
        'when you are wrong.',
    },
    {
      label: 'Send them home with a second rifle',
      effects: [morale(4), command(-3), trust(1)],
      resultText:
        'They are disappointed, and then they are not. {friend.firstName} looks back from the bend in the road. ' +
        'Somebody there will be telling the story again.',
    },
  ],
};

const rememberedBadlyRising: EventDef = {
  ...once('rising'),
  id: 'a4.war.remembered_badly_rising',
  weight: CALLBACK_WEIGHT,
  cast: { accuser: whoRemembers('betrayed', 'wronged') },
  title: 'A voice from the back',
  text:
    'The meeting is going well until {accuser.name} stands up at the back. {accuser.firstName} does not shout. ' +
    '{accuser.firstName} tells the room what you did, once: only the facts, in order, and what came of ' +
    'it. "I’m not saying don’t follow," says {accuser.firstName}. "I’m saying who it is." Three hundred people turn ' +
    'round to look at you.',
  choices: [
    {
      label: 'Say that it is true',
      effects: [
        opinion('accuser', 15),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [command(6), morale(4), trust(1)],
          fail: [command(-7), morale(-3)],
          passText:
            'You say it in as few words as {accuser.firstName} did. It is a long time before anybody speaks, and then it ' +
            'is about the ammunition.',
          failText: 'You say that it is true, and then you begin to explain. You can hear yourself doing it.',
        },
      ],
    },
    {
      label: 'Call it a Gold lie, and have {accuser.firstName} put out',
      effects: [
        command(4),
        morale(-9),
        trust(-1),
        opinion('accuser', -30),
        remember('accuser', 'betrayed', 'you called them a liar in front of three hundred people'),
      ],
      resultText:
        'They believe you. It is much easier than you expected. {accuser.firstName} goes quietly, and looks sorry for ' +
        'them.',
    },
    {
      label: 'Offer {accuser.firstName} a seat at your table, to keep an eye on you',
      effects: [
        command(-4),
        morale(3),
        opinion('accuser', 20),
        trust(1),
        remember('accuser', 'owed', 'you gave them a seat at your table after they accused you'),
      ],
      resultText:
        '{accuser.firstName} takes it. There are no more easy meetings. Twice that month, you do not do something that ' +
        'you were going to do.',
    },
  ],
};

const rememberedWellGold: EventDef = {
  ...once('gold'),
  id: 'a4.war.remembered_well_gold',
  weight: CALLBACK_WEIGHT,
  // A Red, who knew you before the Carver did: a Gray or a Pink would have nothing to hide by looking away.
  cast: { friend: { ...whoRemembers('saved', 'spared', 'owed'), color: ['red'] } },
  title: 'Eyes on the ground',
  text:
    'Among the prisoners brought in at dusk is {friend.name}. {friend.firstName} looks at you once, and knows you, and ' +
    'then looks at the ground, so hard that the sergeant notices. It is meant as a kindness. You did {friend.firstName} ' +
    'a good turn once, and this is it coming back: {friend.firstName} is not going to know you.',
  choices: [
    {
      label: 'Sign {friend.firstName} out for a work gang that does not exist',
      tags: ['redInstinct'],
      effects: [
        exposure(7),
        morale(8),
        opinion('friend', 25),
        trust(1),
        remember('friend', 'saved', 'you signed them out of the prisoners’ pen'),
      ],
      resultText:
        'The gate is open for as long as it takes to read a signature. {friend.firstName} walks through it without ' +
        'turning round. The sergeant keeps the paper.',
    },
    {
      label: 'Take the questioning yourself, and make it loud',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [exposure(-5), morale(3), opinion('friend', 10)],
          fail: [exposure(6), morale(-3)],
          passText:
            'You throw a chair, and {friend.firstName} cries out at the right moments, with real talent. Afterwards it ' +
            'goes down in the book: knows nothing, unfit, send home.',
          failText:
            'You throw a chair. In the quiet after it {friend.firstName} says your name, the old one, very softly. The ' +
            'door is not thick.',
        },
      ],
    },
    {
      label: 'Let the sergeant take them all',
      effects: [
        exposure(-7),
        morale(-11),
        opinion('friend', -40),
        remember('friend', 'betrayed', 'you watched the sergeant march them away'),
      ],
      resultText:
        '{friend.firstName} looks up once, at the gate, to see if there is anything in your face. You have had a great ' +
        'deal of practice, and there is nothing.',
    },
  ],
};

const rememberedBadlyGold: EventDef = {
  ...once('gold'),
  id: 'a4.war.remembered_badly_gold',
  weight: CALLBACK_WEIGHT,
  cast: { accuser: whoRemembers('betrayed', 'wronged') },
  title: 'Under your plate',
  text:
    'There is a letter under your plate. It is from {accuser.name}. What you did to {accuser.firstName} is set down in ' +
    'four lines, and all four are accurate. The fifth says that no true Gold would have needed to do it, and ' +
    'that {accuser.firstName} has been wondering what you are. The sixth asks what you think it would be worth to stop ' +
    'wondering.',
  choices: [
    {
      label: 'Pay',
      effects: [command(-6), exposure(-6), opinion('accuser', 5)],
      resultText:
        'You send twice the sum. What comes back is a receipt, properly made out, with a line added at the bottom: it ' +
        'was never about the money.',
    },
    {
      label: 'Write back, and say that you are sorry',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(6), exposure(-5), opinion('accuser', 30)],
          fail: [morale(2), exposure(7), { k: 'reveal', role: 'accuser' }],
          passText:
            'There is no answer. After a month you understand that this is the answer, and that it is a generous one.',
          failText:
            'It is the wrong thing to have put in writing. Now {accuser.firstName} is sure, and has it in your own hand.',
        },
      ],
    },
    {
      label: 'Have the writer found',
      effects: [
        { k: 'kill', role: 'accuser', cause: 'was taken from bed by the Grays and not seen again' },
        exposure(-10),
        morale(-11),
        trust(-1),
      ],
      resultText:
        'It is done by the next evening. The letter is brought back to you as well, in an envelope. Nobody has read it, ' +
        'they say. You read it again.',
    },
  ],
};

export const act4Ambient: readonly EventDef[] = [
  bread,
  grayJoins,
  looters,
  feud,
  school,
  goldChild,
  heroLiar,
  funeral,
  song,
  hangingList,
  grayWontFire,
  officersEnjoying,
  servantVanishes,
  medal,
  lettersHome,
  spyHuntSecond,
  spyHunt,
  truceWounded,
  pinkMessage,
  frontHeldRising,
  frontAttackRising,
  frontHeldGold,
  frontLostGold,
  houseFallsRising,
  houseFallsGold,
  phobosRising,
  phobosGold,
  refugeesRising,
  refugeesGold,
  sovereignRising,
  sovereignGold,
  winterRising,
  winterGold,
  rememberedWellRising,
  rememberedBadlyRising,
  rememberedWellGold,
  rememberedBadlyGold,
];
