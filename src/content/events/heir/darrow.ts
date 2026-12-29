import { DARROW_NPC, DARROW_TOLD_FLAG, FOUND_DARROW } from '../../../sim/constants';
import type { CastRole, Condition, Effect, EventDef } from '../../../sim/events/dsl';
import { flag, health, morale, notFlag, optional, set } from '../act1/spine';
import { BEAT_FROM as ACT2_FROM } from '../act2/spine';
import {
  FOUND_DID_FLAG,
  FOUND_FLAG,
  SONS_FLAG,
  any,
  chain,
  darrowInClass,
  exposure,
  flagIs,
  lykos,
  not,
  opinion,
  remember,
  rep,
  treason,
} from './shared';

// Darrow in the heir's class (docs/GOLD_STORY.md, "Darrow in your class"; ticket G.4). Only in a game that follows the
// books, and only when he was Carved before the class gathered. Until the heir has found him out he is a Gold like the
// others, and these cards say no more than that: what they notice only adds up afterwards. No screen says more either
// (src/sim/events/mask.ts), so a card that tells sets FOUND_FLAG or DARROW_TOLD_FLAG first, and chains to the telling.
//
// - Act 2, before beat 6: five scenes, one of them only for an heir who once had Eo's name on a list.
// - Act 2, beat 6: the page he shouldn't have been able to correct. The heir may choose not to look (FOUND_FLAG 'none').
//   If they look: keep it, use it, or give him up.
// - Acts 3 and 4: what came of that. If they never looked, he offers to tell them himself in Act 4.

const DARROW: CastRole = { npc: DARROW_NPC };
/** He has gone into House Augustus's service, as in the books (the beat `lancer`). */
const LANCER: CastRole = { npc: DARROW_NPC, faction: 'fac_augustus' };

/** Exposure: what each choice adds, or takes away. */
const COST = { kept: 14, used: 8, checked: 8, given: -15, notSeen: -4 } as const;
/** Ahead of the ordinary pool, so most games see two or three of them. */
const DARROW_WEIGHT = 40;
/** The one for whoever had Eo on a list: it shouldn't be left to luck. */
const LIST_WEIGHT = 30_000;
/** Seasons after Julian's death that the class is still talking about it. */
const PASSAGE_TALK = 6;

const bellona = (d: number): Effect => ({ k: 'rep', fac: 'fac_bellona', d });
const did = (what: 'kept' | 'used' | 'given'): Condition => flagIs(FOUND_DID_FLAG, what);
const knowsHim: Condition = any(did('kept'), did('used'));

// ---------------------------------------------------------------------------------------------------------------
// Act 2: a classmate

const year = {
  act: 2,
  kind: 'ambient',
  unique: true,
  weight: DARROW_WEIGHT,
} as const;
/** After the Passage, and before you find anything out. */
const classmate = (...more: Condition[]): Condition[] => [
  darrowInClass,
  flag('a2.beat1'),
  notFlag('a2.beat6'),
  ...more,
];

const cellar: EventDef = {
  ...year,
  id: 'h2.darrow.cellar',
  cast: { darrow: DARROW },
  conditions: classmate(),
  title: 'The fourth step',
  text:
    'Everyone wants the cellar under the old tower, because there is supposed to be wine in it. {darrow.name} is first ' +
    'down the steps, and stops on the fourth. He lets his lamp down on a string instead. A little way below him the flame ' +
    'goes small and blue. "Nobody goes past there," he says. He makes eleven people sit on the grass for two hours, with ' +
    'the door propped open. They do it, too. Then he goes down first.',
  choices: [
    {
      label: 'Ask him how he knew',
      effects: [{ k: 'stat', stat: 'lore', d: 1 }, opinion('darrow', -2)],
      resultText:
        '"Everybody knows that," says {darrow.firstName}. You look round at everybody. One of them is writing it down.',
    },
    {
      label: 'Go down beside him',
      effects: [opinion('darrow', 10), morale(5), health(-3)],
      resultText:
        'He puts a hand flat on the wall every few yards, as one does with a horse. There isn’t any wine. There are forty ' +
        'sacks of beans, and he is a great deal happier about the beans.',
    },
    {
      label: 'Say that you were just about to mention it',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(4), rep('fac_augustus', 3)],
          fail: [morale(-5), opinion('darrow', 3)],
          passText:
            'You say something about vapours. It goes down well. By supper there are two of you who saved eleven people, and ' +
            '{darrow.firstName} doesn’t seem to mind which.',
          failText:
            '"Were you?" says {darrow.firstName}, with real interest. "What colour does it go when it’s the other kind?" You ' +
            'hadn’t known that there was another kind.',
        },
      ],
    },
  ],
};

const rain: EventDef = {
  ...year,
  id: 'h2.darrow.rain',
  cast: { darrow: DARROW },
  conditions: classmate(),
  title: 'Weather',
  text:
    'It comes on to rain, and both sides break off a perfectly good battle to get under the trees. {darrow.name} stays ' +
    'out in it. He has taken off his helmet. He is standing in the middle of the field with his face turned up and his ' +
    'mouth a little open, like a child at a play. "He’ll catch his death," says somebody. He goes on standing there until ' +
    'it stops, and then he looks round, as if to see who did that.',
  choices: [
    {
      label: 'Go and stand in it with him',
      effects: [opinion('darrow', 12), morale(6), health(-4)],
      resultText:
        'It goes down your neck. "Does it do this often?" he says. You say that it depends on the time of year. ' +
        '{darrow.firstName} nods, as though you had told him something in confidence.',
    },
    {
      label: 'Ask him where he grew up',
      effects: [{ k: 'stat', stat: 'cunning', d: 1 }, opinion('darrow', -3)],
      resultText:
        '"In the south," says {darrow.firstName}. "It’s dry there." It’s a good answer. He gives it in the voice you used to ' +
        'keep for your catechism.',
    },
    {
      label: 'Take their standard while they are all watching him',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [rep('fac_augustus', 5), morale(3), opinion('darrow', 2)],
          fail: [health(-10), morale(-2)],
          passText:
            'It is leaning on a tree. {darrow.firstName} isn’t angry when he hears. "I forgot there was a war on," he says, ' +
            'and seems to think that it was worth it.',
          failText: 'One person wasn’t watching him. They have a stick.',
        },
      ],
    },
  ],
};

const bread: EventDef = {
  ...year,
  id: 'h2.darrow.bread',
  cast: { darrow: DARROW },
  conditions: classmate(),
  title: 'Fourteen ounces',
  text:
    'The snow has shut the valley. Three houses have made a truce for as long as the flour lasts, and you are asked to ' +
    'share it out, since you are known to be good at that. You do it by rank. {darrow.name} looks at your paper for some ' +
    'time. "Fourteen ounces," he says. "Below that they stop getting up. It doesn’t matter who their father is." It is ' +
    'fourteen. You have never met anybody else who knew.',
  choices: [
    {
      label: 'Do it his way',
      effects: [opinion('darrow', 12), rep('fac_augustus', -5), morale(6)],
      resultText:
        'Everybody gets fourteen. Two people from very good houses send theirs back as an insult, and by the evening have ' +
        'sent to ask if it’s still there.',
    },
    {
      label: 'Do it by rank, as it has always been done',
      effects: [opinion('darrow', -14), rep('fac_augustus', 6), morale(-8)],
      resultText:
        'On the ninth day one of the slaves doesn’t get up. You look at your paper. Somebody had put a small nine in the ' +
        'margin, in pencil, on the first evening.',
    },
    {
      label: 'Ask him to go over your sums',
      effects: [opinion('darrow', 7), { k: 'stat', stat: 'lore', d: 1 }, morale(-2)],
      resultText:
        'You had forgotten to carry a two. {darrow.firstName} finds it with one finger, moving his lips. "That’s a person," ' +
        'he says, and hands it back.',
    },
  ],
};

const place: EventDef = {
  ...year,
  id: 'h2.darrow.place',
  cast: { darrow: DARROW, cassius: { npc: 'npc_cassius' } },
  conditions: classmate({ k: 'happened', type: 'npc_death', who: 'npc_julian', within: PASSAGE_TALK }),
  title: 'A place at the table',
  text:
    'On truce days {cassius.name} keeps a chair for his brother. Nobody has liked to say anything. This morning he goes ' +
    'round the table with the jam and asks each person, very nicely, whom they were paired with. You give a name. They ' +
    'all turn out to have one ready. "I didn’t catch his," says {darrow.name}. {cassius.firstName} thanks him, and leaves ' +
    'him the jam. {darrow.firstName} hasn’t eaten his bread. You have never known him to leave bread.',
  choices: [
    {
      label: 'Say that you are sorry about Julian',
      effects: [opinion('cassius', 8), bellona(3), morale(-3)],
      resultText:
        '"People are," says {cassius.firstName}. He writes it down. He has a list, with ticks, and he shows you where you ' +
        'are on it.',
    },
    {
      label: 'Reach across, and eat {darrow.firstName}’s bread',
      effects: [opinion('darrow', 8), health(2), morale(-1)],
      resultText:
        'It helps, somehow. People begin to pass things. {darrow.firstName} looks at you as if you had paid a bill for him.',
    },
    {
      label: 'Tell {cassius.firstName} that the pairs are sealed for a reason',
      effects: [opinion('cassius', -10), bellona(-3), morale(-2)],
      resultText:
        '"I know they are," says {cassius.firstName}. "I’m only asking." He moves on to the next chair, and then the next, ' +
        'with the spoon.',
    },
  ],
};

/** For an heir who once had Eo's name on a list. He knows it, and asks one question more than anybody else would. */
const list: EventDef = {
  ...year,
  id: 'h2.darrow.list',
  weight: LIST_WEIGHT,
  cast: { darrow: DARROW },
  conditions: classmate(flagIs('h1.hanged', 'eo')),
  title: 'The worst thing',
  text:
    'It’s late, and the game is to tell the worst thing you have done. Somebody drowned a dog. Somebody cheated a cousin ' +
    'out of a pony. You say that you once put your name to a page at breakfast. "What sort of page?" says {darrow.name}, ' +
    'who hasn’t been playing. "A hanging," you say. "At Lykos. A girl. She’d sung something." Nobody speaks. Then ' +
    'somebody says that it ought to count, and that you’ve won.',
  variants: [
    {
      when: [flagIs('h1.list', 'refused')],
      text:
        'It’s late, and the game is to tell the worst thing you have done. Somebody drowned a dog. You say that you once ' +
        'put down a pen, at breakfast, and it was used all the same, by somebody younger. "What for?" says {darrow.name}, ' +
        'who hasn’t been playing. "A hanging," you say. "At Lykos. A girl. She’d sung something." Nobody speaks. Then ' +
        'somebody says that it hardly counts, if you didn’t sign.',
    },
    {
      when: [any(flagIs('h1.list', 'struck'), flagIs('h1.list', 'bought'))],
      text:
        'It’s late, and the game is to tell the worst thing you have done. Somebody drowned a dog. You say that you once ' +
        'tried to get a name off a page, and in the end it made no difference. "What sort of page?" says {darrow.name}, who ' +
        'hasn’t been playing. "A hanging," you say. "At Lykos. A girl. She’d sung something." Nobody speaks. Then somebody ' +
        'says that it’s supposed to be a thing you did.',
    },
  ],
  choices: [
    {
      label: 'Tell him her name, when he asks for it',
      effects: [
        opinion('darrow', -20),
        morale(-7),
        remember('darrow', 'witnessed', 'you said whose name was on the page'),
      ],
      resultText:
        '"Eo," you say. You find that you do know it. {darrow.firstName} gets up and sees to the fire for some time, though ' +
        'there’s plenty of wood on it. "You’ve burned your hand," somebody tells him. "Yes," he says.',
    },
    {
      label: 'Say that you don’t remember the name',
      effects: [
        opinion('darrow', -45),
        morale(-10),
        remember('darrow', 'wronged', 'you said that you had forgotten the name on the page'),
      ],
      resultText:
        '"No," says {darrow.firstName}. "I expect there are a good many." He is quite polite. He asks how old. You say you ' +
        'didn’t look, and then you hear yourself say sixteen.',
    },
    {
      label: 'Say that it was only a signature',
      effects: [
        opinion('darrow', -35),
        morale(-8),
        remember('darrow', 'wronged', 'you said that it was only a signature'),
      ],
      resultText:
        '"Did it take long?" says {darrow.firstName}. No, you tell him, a moment, it was a very good pen. It is some time ' +
        'before you see that he hadn’t meant the signing.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Act 2, beat 6: you find out what he is

const PAGE = 'h2.spine.06_a_darrow_page';

const drift: EventDef = {
  act: 2,
  kind: 'spine',
  unique: true,
  id: 'h2.spine.06_a_darrow',
  cast: { darrow: DARROW },
  conditions: [
    darrowInClass,
    flag('a2.beat5'),
    notFlag('a2.beat6'),
    { k: 'actTurn', op: '>=', v: ACT2_FROM.unmasking },
  ],
  title: 'The low drift',
  text:
    'You brought an old Lykos book to the Institute, to keep your hand in. {darrow.name} is reading it over your ' +
    'shoulder, with an apple. "That’s wrong," he says. "You’d never get fourteen carts off the low drift. The air sits." ' +
    'Then he stops chewing. It isn’t in the book, about the air. It isn’t in any of the books. You have the page between ' +
    'your finger and thumb. The names are at the back.',
  choices: [
    {
      label: 'Turn to the names',
      effects: [set(FOUND_FLAG, FOUND_DARROW), chain(PAGE)],
      resultText:
        'He could stop you. He is a good deal bigger than you are. He puts the apple down, on the table, with care.',
    },
    {
      label: 'Say that he must have read it somewhere, and shut the book',
      effects: [set('a2.beat6'), set(FOUND_FLAG, 'none'), set('h2.darrow_shut'), opinion('darrow', 12), morale(-6)],
      resultText:
        '"Yes," says {darrow.firstName}. "I must have." He gives you the other half of the apple. You eat it, and talk about ' +
        'horses, and the book lies there between you, shut.',
    },
  ],
};

const page: EventDef = {
  act: 2,
  kind: 'spine',
  unique: true,
  trigger: 'chain',
  id: PAGE,
  cast: { darrow: DARROW, ares: optional({ tags: ['ares'] }) },
  title: 'Ruled off',
  text:
    'Lambda is on the last page but two. Darrow, it says. Helldiver. Hanged, and what was saved on his bread. You ruled ' +
    'that line yourself, and it is very straight. You look at him. It’s a Gold’s face, and they are a Gold’s hands. ' +
    'Somebody must have made them. "You never even changed the name," you say. "I did think of it," says ' +
    '{darrow.firstName}. "There was such a lot to change."',
  variants: [
    {
      when: [flagIs('h1.hanged', 'eo'), any(flagIs('h1.list', 'signed'), flagIs('h1.list', 'refused'))],
      text:
        'Lambda is on the last page but two. There are two lines ruled off together. The first is Eo, and a song, and you ' +
        'know which pen that was. The one under it says Darrow. Helldiver. Hanged, for burying her. You look up. It’s a ' +
        'Gold’s face, and somebody must have made it. {darrow.firstName} has been reading the page upside down. "Yes," he ' +
        'says. "That’s us."',
    },
  ],
  choices: [
    {
      label: 'Keep it: put the page back as it was',
      effects: [
        set('a2.beat6'),
        set(FOUND_DID_FLAG, 'kept'),
        ...treason(COST.kept),
        opinion('darrow', 40),
        morale(5),
        remember('darrow', 'spared', 'you found a name in the book, and shut it again'),
      ],
      resultText:
        'You rub at the line with a bit of bread, until the paper goes thin. "They’ll see that," says {darrow.firstName}. He ' +
        'is right. So you rule it in again, just as it was, and he is still hanged, and you shut the book. He finishes the ' +
        'apple, core and all.',
    },
    {
      label: 'Use it: tell him what it will cost',
      effects: [
        set('a2.beat6'),
        set(FOUND_DID_FLAG, 'used'),
        ...treason(COST.used),
        opinion('darrow', -35),
        rep('fac_augustus', 10),
        morale(-7),
        remember('darrow', 'wronged', 'you put a price on a name'),
      ],
      resultText:
        '{darrow.firstName} hears the terms out. They are quite fair. You’ve drawn up worse, for Lykos. By the end of the ' +
        'week everyone who followed him is following you, and he brings the wood in for your fire himself, and stacks it by ' +
        'size.',
    },
    {
      label: 'Give him up: take the book to the Proctors',
      effects: [
        set('a2.beat6'),
        set(FOUND_DID_FLAG, 'given'),
        set(SONS_FLAG, 'apart'),
        {
          k: 'kill',
          role: 'darrow',
          cause: 'was found out for a Carved Red, and put to death at the Institute in front of the whole class',
        },
        opinion('ares', -80),
        rep('fac_augustus', 20),
        rep('fac_sons', -30),
        exposure(COST.given),
        morale(-20),
      ],
      resultText:
        'It takes them an afternoon. The class is marched up to watch, for its education. He looks along the rows until he ' +
        'comes to you, and then, as if it were good manners, he looks at somebody else. They send the book back with a ' +
        'ribbon in it, to mark the page.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Act 3: a lancer of House Augustus, or a line that won't balance

const court = {
  act: 3,
  kind: 'ambient',
  unique: true,
  weight: DARROW_WEIGHT,
} as const;
const SWORN: Condition = flag('a3.beat1');

const supper: EventDef = {
  ...court,
  id: 'h3.darrow.supper',
  cast: { darrow: LANCER },
  conditions: [darrowInClass, SWORN],
  title: 'The one with the cap',
  text:
    'House Augustus gives a supper, and {darrow.name} is there, in a coat with lions on it. After the fish a Violet does ' +
    'the Reds: the walk, the cough, the cap held in both hands. It’s very well done, and people are wiping their eyes. ' +
    '{darrow.firstName} laughs as well, a little after everybody else, and goes on a little longer. Then he asks the ' +
    'Violet, quite kindly, if they have ever met one.',
  variants: [
    {
      when: [did('kept')],
      text:
        'House Augustus gives a supper, and {darrow.name} is there, in a coat with lions on it. After the fish a Violet ' +
        'does the Reds: the walk, the cough, the cap held in both hands. People are wiping their eyes. {darrow.firstName} ' +
        'laughs in all the right places. He has become very good at it. Nobody but you would notice that he is counting ' +
        'under his breath, to see how long he has to go on.',
    },
    {
      when: [did('used')],
      text:
        'House Augustus gives a supper, and {darrow.name} is there, in a coat with lions on it. After the fish a Violet ' +
        'does the Reds: the walk, the cough, the cap held in both hands. People are wiping their eyes. {darrow.firstName} ' +
        'looks down the whole length of the table until he finds you. He lifts his glass to you, and then he laughs, and ' +
        'he keeps his eyes on you while he does it.',
    },
  ],
  choices: [
    {
      label: 'Laugh with the rest',
      effects: [rep('fac_augustus', 4), opinion('darrow', -6), morale(-6)],
      resultText: 'It’s the cough that does it. There is a column for that cough. You used to rule it yourself.',
    },
    {
      label: 'Ask the Violet to do somebody else',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(5), opinion('darrow', 8)],
          fail: [rep('fac_augustus', -6), morale(-3)],
          passText:
            'You say that you’ve seen it done better. The Violet is so stung that they do your host counting the spoons. ' +
            'After that nobody laughs at all.',
          failText: '"But why?" says your host. They all want to know. You tell them that you have a headache.',
        },
      ],
    },
    {
      label: 'Take {darrow.firstName} out for some air',
      effects: [opinion('darrow', 10), morale(3)],
      resultText:
        'There’s a terrace. He puts both hands on the rail, and looks at the lights for some time. "The cap was good," says ' +
        '{darrow.firstName}. "They’d got the cap just right."',
    },
  ],
};

const sums: EventDef = {
  ...court,
  id: 'h3.darrow.sums',
  cast: { darrow: LANCER },
  conditions: [darrowInClass, SWORN, knowsHim],
  title: 'A small square hand',
  text:
    '{darrow.firstName} has come to see you with the Lykos book under his coat. It isn’t your Lykos book. It’s a copy, in ' +
    'a small square hand, and it goes up to last quarter. "I did the old part while you were asleep," he says. "At the ' +
    'Institute. The rest gets sent to me." You ask what he wants. He wants the additions checked. "There are nine people ' +
    'learning from this," he says. "I won’t have them learn it wrong."',
  variants: [
    {
      when: [did('used')],
      text:
        '{darrow.firstName} has come to see you, and you suppose that it’s about the terms. "No, those have run out," he ' +
        'says. "You’d have to tell them how long you’ve known." He takes a book from under his coat. It is Lykos, copied in ' +
        'a small square hand, up to last quarter. "There are nine people learning from this," he says. "You can add. I’d ' +
        'like it checked." He doesn’t sit down.',
    },
  ],
  choices: [
    {
      label: 'Check the additions',
      effects: [...treason(COST.checked), opinion('darrow', 12), rep('fac_sons', 5), morale(5)],
      resultText:
        'There is one mistake, and it’s yours. He had copied it faithfully. {darrow.firstName} thanks you, licks his pencil, ' +
        'and puts it right in the margin.',
    },
    {
      label: 'Ask him who sends him the rest',
      effects: [opinion('darrow', -10), morale(-3)],
      resultText:
        '"Somebody who can count," says {darrow.firstName}. He looks at you with a certain amount of pity. "Did you think it ' +
        'was only you?"',
    },
    {
      label: 'Say that you would rather not have seen it',
      effects: [exposure(COST.notSeen), opinion('darrow', -5), morale(-7)],
      resultText:
        '"That’s all right," says {darrow.firstName}. "You haven’t." He buttons his coat over it. On the stairs you hear him ' +
        'wish the Brown good night, by name.',
    },
  ],
};

const twice: EventDef = {
  ...court,
  id: 'h3.darrow.twice',
  conditions: [SWORN, did('given')],
  title: 'Out by one',
  text:
    'A clerk at Agea writes to you about a difficulty. A Red called Darrow was hanged at Lykos, and the line has been ' +
    'ruled off. Now there is a second death for the same man, at the Institute, on your information. He can’t have been ' +
    'saved on twice, the clerk explains, and the column is out by one. Which of the two would you like struck? There’s a ' +
    'form. There is a space at the bottom, about as long as your name.',
  choices: [
    {
      label: 'Strike the hanging',
      effects: [rep('fac_augustus', 3), lykos('oppression', 3), morale(-9)],
      resultText:
        'Then he wasn’t hanged, and somebody has to say where he went. They send for the two Grays who were on the gallows ' +
        'that day. The column comes right.',
    },
    {
      label: 'Strike the Institute',
      effects: [rep('fac_augustus', -5), morale(-5)],
      resultText:
        'Then he was never there, and you found nobody. They write back to say how modest you are. The ribbon is still in ' +
        'the book.',
    },
    {
      label: 'Write that he is to be counted twice',
      effects: [rep('fac_augustus', -2), morale(-2)],
      resultText:
        'They regret that there’s no such category. Would you kindly make up the difference yourself? You do. It comes to ' +
        'one winter’s bread.',
    },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// Act 4: the war

const war = {
  act: 4,
  kind: 'ambient',
  unique: true,
  weight: DARROW_WEIGHT,
} as const;
const AT_WAR: Condition = flag('a4.beat1');
const TOLD = 'h4.darrow.told';

const midnight: EventDef = {
  ...war,
  id: 'h4.darrow.midnight',
  cast: { darrow: DARROW },
  conditions: [darrowInClass, AT_WAR, not(flagIs(FOUND_FLAG, FOUND_DARROW))],
  title: 'Not the moment',
  text:
    '{darrow.name} walks in through your pickets at midnight, with his hands open, and sits down on a crate of boots. You ' +
    'haven’t spoken since before the war. He is mud to the thigh. He has brought a bottle, and forgets to offer it to ' +
    'you. "I ought to have said something at the Institute," says {darrow.firstName}. "It never seemed to be the moment." ' +
    'He looks at the tent pole. "It isn’t now, really."',
  variants: [
    {
      when: [flag('h2.darrow_shut')],
      text:
        '{darrow.name} walks in through your pickets at midnight, with his hands open, and sits down on a crate of boots. ' +
        'You haven’t spoken since before the war. He has brought a bottle, and forgets to offer it to you. "You shut that ' +
        'book very quickly," says {darrow.firstName}. "At the Institute. I’ve always wondered if you knew what you were ' +
        'shutting." He looks at the tent pole. "I could tell you," he says.',
    },
  ],
  choices: [
    {
      label: 'Ask him to tell you',
      effects: [set(DARROW_TOLD_FLAG), chain(TOLD)],
      resultText: 'He takes a drink first. It goes on for some time.',
    },
    {
      label: 'Say that it can wait until the morning',
      effects: [morale(-6), opinion('darrow', -4)],
      resultText:
        '"Yes," says {darrow.firstName}, and gets up. "I expect it can." In the morning there’s the crate, and a ring on it, ' +
        'where the bottle was.',
    },
  ],
};

const told: EventDef = {
  ...war,
  id: TOLD,
  trigger: 'chain',
  cast: { darrow: DARROW },
  title: 'About as long as an egg',
  text:
    'He says it to the bottle. Lykos. Clan Lambda. A drill, and a wife, and a rope, and after the rope a Carver. It takes ' +
    'about as long as boiling an egg. "You’ll have had me in a book," says {darrow.firstName}. "I used to watch you at your ' +
    'sums, and think, any minute now." You did have him in a book. You can see the line. It was one of your straight ones.',
  choices: [
    {
      label: 'Say that you ruled him off yourself',
      effects: [opinion('darrow', 5), morale(-4)],
      resultText: '"Was it neat?" says {darrow.firstName}. You say that it was. "Good," he says, and seems to mean it.',
    },
    {
      label: 'Ask why he is telling you now',
      effects: [opinion('darrow', 3), morale(-2)],
      resultText:
        '"I’m going back under my own name tomorrow," says {darrow.firstName}. "I wanted to hear how it sounds, first. You ' +
        'were nearest."',
    },
    {
      label: 'Hold out your hand for the bottle',
      effects: [opinion('darrow', 9), morale(5), health(-3)],
      resultText:
        'It’s terrible stuff. They make it at Lykos, behind the pumps, and think that nobody knows. You have had it down for ' +
        'years, under losses, evaporation.',
    },
  ],
};

const names: EventDef = {
  ...war,
  id: 'h4.darrow.names',
  cast: { darrow: DARROW },
  conditions: [darrowInClass, AT_WAR, knowsHim],
  title: 'Alphabetical',
  text:
    'The rising has drawn up a list of the Golds who are to answer for the mines when it’s over. A copy has reached you, ' +
    'on the backs of ration cards. It is alphabetical. You look for your own house, as one does. Yours is the fourth name ' +
    'down, and it has been ruled off, very straight, and initialled in a small square hand. Nobody else’s on that page has ' +
    'been.',
  variants: [
    {
      when: [did('used')],
      text:
        'The rising has drawn up a list of the Golds who are to answer for the mines when it’s over. A copy has reached ' +
        'you, on the backs of ration cards. It is alphabetical. You look for your own house, as one does. Yours is the ' +
        'fourth name down. Somebody has asked in the margin if there is anything to be said for you, and under that, in a ' +
        'small square hand, it says: terms were fair.',
    },
  ],
  choices: [
    {
      label: 'Write to {darrow.firstName} about the others on the page',
      effects: [opinion('darrow', -6), morale(-5)],
      resultText:
        'You know most of them. You write four sides, and it’s a good letter. The answer comes back on the same paper, to ' +
        'save paper. It says no.',
    },
    {
      label: 'Write that you ought to be on it like anybody else',
      effects: [opinion('darrow', 8), morale(6)],
      resultText:
        '"It wasn’t a present," {darrow.firstName} writes back. "I was going through the sums." But in the next copy you’re ' +
        'there, at the very end, out of order, in pencil.',
    },
    {
      label: 'Burn it',
      effects: [morale(-6)],
      resultText:
        'There’ll be other copies. Somebody will have sat up doing them, with a ruler. You know what it does to the wrist.',
    },
  ],
};

export const heirDarrow: readonly EventDef[] = [
  cellar,
  rain,
  bread,
  place,
  list,
  drift,
  page,
  supper,
  sums,
  twice,
  midnight,
  told,
  names,
];
