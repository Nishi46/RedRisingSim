import type { CastRole, Condition, EventDef } from '../../../sim/events/dsl';
import { flag, health, morale, notFlag, set } from '../act1/spine';
import {
  AGEA_CLERK,
  DIGGER,
  GUILTY,
  NURSE,
  PARENT,
  YOUNGER,
  any,
  debt,
  doubt,
  exposure,
  flagIs,
  lykos,
  lykosHeld,
  lykosUnsafe,
  not,
  nurseAtHome,
  opinion,
  owesAtLeast,
  remember,
  rep,
  reveal,
} from './shared';

// The heir's ambient cards for Act 1 (docs/GOLD_STORY.md): the house and its debts, the children who will be the 542nd
// class, the citadel, a few days down at Lykos, and what it is like to have a secret at home (`h1.secret.*`, which wait
// for the first treason). Several repeat and have a second wording; the rest come once. The arithmetic and the gardens
// need nobody, so one of them is nearly always open.

const card = { act: 1, kind: 'ambient' } as const;
const here = (r: CastRole): CastRole => ({ ...r, sameLocationAsPlayer: true });
/** A generated classmate, not one the books have plans for. */
const CLASSMATE: CastRole = here({ color: ['gold'], tags: ['542nd-class', 'filler'] });
const stat = (name: 'might' | 'cunning' | 'bearing' | 'lore', d: number) => ({ k: 'stat', stat: name, d }) as const;

// ---- The house ----

const hiredSilver: EventDef = {
  ...card,
  id: 'h1.house.hired_silver',
  unique: true,
  cast: { victra: here({ npc: 'npc_victra' }) },
  title: 'Hired silver',
  text:
    'There are guests, so there is silver. It comes in a van at five and goes back at midnight. Victra au Julii turns her ' +
    'fork over, reads the mark on the back, and looks down the table at you. She isn’t unkind about it, which makes it ' +
    'worse. The Julii own the shop.',
  choices: [
    {
      label: 'Ask her what they charge for the spoons',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(8), opinion('victra', 12)],
          fail: [morale(-5), opinion('victra', -3)],
          passText:
            'She laughs so loudly that the whole table looks round. "Too much," she says. "I’ll have a word." The next ' +
            'bill is a little smaller, and has a spoon drawn on it.',
          failText:
            'It comes out much too loud. In the silence somebody else turns their fork over, and then everybody does.',
        },
      ],
    },
    {
      label: 'Say that yours is being cleaned',
      effects: [opinion('victra', -5), morale(-3)],
      resultText: '"Every time," says Victra. "How very clean it must be."',
    },
    {
      label: 'Find her afterwards, and ask for a month’s grace',
      effects: [debt(-1), opinion('victra', 4), morale(-7)],
      resultText:
        'You get it. She doesn’t make you ask twice, either. She only looks at her gloves while you say it, and you see that ' +
        'she has had this conversation before, with people a great deal older than you.',
    },
  ],
};

const creditor: EventDef = {
  ...card,
  id: 'h1.house.creditor',
  cooldown: 6,
  weight: 8,
  weightMods: [{ when: owesAtLeast(2), mul: 2 }],
  // The Board has them, by your doing (h1.secret.talk).
  conditions: [notFlag('h1.silver_gone')],
  title: 'About the loan',
  text:
    'A Silver with a soft leather case has come about the loan. They were shown into the morning room to wait, and by the ' +
    'time you get there they have priced it. They stand up when you come in. They have beautiful manners. "I was hoping," ' +
    'says the Silver, "for a figure."',
  variants: [
    {
      when: [flag('h1.silver_called')],
      text:
        'The Silver about the loan is in the morning room again. This time they haven’t sat down, because the chairs have ' +
        'gone. "I do see," says the Silver, looking at the four dents in the carpet. They open the soft leather case. ' +
        '"Would you say that things were likely to improve?"',
    },
  ],
  choices: [
    {
      label: 'Sell your horse',
      requires: [notFlag('h1.horse_sold')],
      effects: [set('h1.silver_called'), set('h1.horse_sold'), debt(-1), morale(-7)],
      resultText:
        'The Silver is good enough to send someone for it after dark. In the morning you go down with a carrot in your ' +
        'pocket, from habit, and give it to the stable boy, and then remember that you will have to let him go as well.',
    },
    {
      label: 'Ask them to wait until the winter',
      effects: [
        set('h1.silver_called'),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(3)],
          fail: [debt(1), morale(-3)],
          passText:
            'They will wait. They write down that you were charming. You see the word go into the book, with a sum.',
          failText: 'They will wait, with pleasure, and waiting costs what it costs. The new figure has a comma in it.',
        },
      ],
    },
    {
      label: 'Tell them what the next Lykos quota will be',
      effects: [set('h1.silver_called'), debt(-1), rep('fac_augustus', -3), lykos('oppression', 3), morale(-4)],
      resultText:
        'The Silver thanks you, and buys. After that the figure has to come true, or somebody important will be out of ' +
        'pocket, and so at Lykos they add an hour to the shift.',
    },
  ],
};

const razors: EventDef = {
  ...card,
  id: 'h1.house.razors',
  cooldown: 5,
  cast: { sibling: YOUNGER },
  title: 'On the roof',
  text:
    '{sibling.firstName} has you up on the roof at six with the practice blades. There is dew on the tiles. ' +
    '{sibling.firstName} fences the way they do sums, quickly and all in one breath, and doesn’t stop when the point is ' +
    'made. "They don’t stop at the Institute," says {sibling.firstName}. "I asked."',
  variants: [
    {
      text:
        '"Again," says {sibling.firstName}, before you have got your breath. It is hardly light. You can see all of Agea ' +
        'from the roof, and the steam going up off the citadel laundries, and {sibling.firstName}’s practice blade, which ' +
        'has had its tip filed. They think that you haven’t noticed. They have taped their wrist, as the books advise.',
    },
  ],
  choices: [
    {
      label: 'Fight as hard as they do',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 10,
          pass: [morale(4), opinion('sibling', 6), stat('might', 1)],
          fail: [health(-18), opinion('sibling', 5)],
          passText:
            'You put {sibling.firstName} on their back against the chimney. "Good," they say, up at you, bleeding a little ' +
            'from the ear, and delighted. "Now do it to someone you don’t like."',
          failText:
            'It goes in under the arm, not deep. {sibling.firstName} is very sorry, and very white, and wants to know ' +
            'exactly how it felt.',
        },
      ],
    },
    {
      label: 'Teach them how to stop',
      effects: [doubt(1), opinion('sibling', -5), morale(2)],
      resultText:
        'It is harder than the other thing. You do it forty times, blade to the collar, and hold it there. "But then what?" ' +
        'says {sibling.firstName}. "Then they get up." You say yes. "Well, that’s stupid," says {sibling.firstName}.',
    },
    {
      label: 'Let them win, and go in to breakfast',
      effects: [health(-6), opinion('sibling', -3), morale(-2)],
      resultText:
        '{sibling.firstName} knows at once, and hits you once more, quite hard, for that. Nobody at breakfast asks about ' +
        'your lip.',
    },
  ],
};

const catechism: EventDef = {
  ...card,
  id: 'h1.house.catechism',
  unique: true,
  cast: { sibling: YOUNGER },
  title: 'Why does the Red dig?',
  text:
    '{sibling.firstName} has an oral examination tomorrow and wants to be heard. You hold the book. "Why does the Red dig?" ' +
    'you read out. "Because the Red is fitted to," says {sibling.firstName}, to the ceiling. "In what way fitted?" "Strong ' +
    'back, small wants, and doesn’t feel the heat." They look round. "Is that right? The heat? You’ve been."',
  choices: [
    {
      label: 'Say that they feel it the same as you do',
      effects: [doubt(1), rep('fac_augustus', -5), opinion('sibling', -5), morale(2)],
      resultText:
        '{sibling.firstName} says so in the examination, and is marked down, and comes home and doesn’t speak to you. There ' +
        'is a note from the tutor to the house, asking where the child could have heard it.',
    },
    {
      label: 'Tell them to put what’s in the book',
      effects: [opinion('sibling', 6), morale(-4)],
      resultText: 'Full marks. There is a cake.',
    },
    {
      label: 'Light the candle, and both hold a hand over it',
      effects: [health(-7), doubt(1), opinion('sibling', 8)],
      resultText:
        'You get to eight. {sibling.firstName} gets to twelve, and cries, and is furious about it. "So that’s us," says ' +
        '{sibling.firstName}, with their hand in the water jug. "But what about them?" You have to admit that it proves ' +
        'nothing.',
    },
  ],
};

const tune: EventDef = {
  ...card,
  id: 'h1.house.tune',
  unique: true,
  cast: { nurse: NURSE },
  conditions: [nurseAtHome],
  title: 'A tune',
  text:
    'You hum at table. You have been told about it. Tonight there is a captain of the garrison dining, a Gray, asked to ' +
    'make up the numbers, and the captain puts down the soup spoon. "Now where," says the captain, "did you get that?" It ' +
    'is only something {nurse.firstName} sang when you had measles. {nurse.firstName} is standing by the door with the ' +
    'bread.',
  choices: [
    {
      label: 'Say you heard it at Lykos',
      effects: [lykos('oppression', 4), morale(-4), rep('fac_augustus', 2)],
      resultText:
        'The captain asks which gallery. You say you don’t recall, and the captain says never mind, they will ask them all.',
    },
    {
      label: 'Say you made it up',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(5), opinion('nurse', 6)],
          fail: [
            opinion('nurse', -8),
            morale(-5),
            remember('nurse', 'wronged', 'you hummed their song in front of a garrison captain'),
          ],
          passText:
            '"You have a gift," says the captain, after a while. {nurse.firstName} brings round the bread. You are given the ' +
            'end piece, which is the best one.',
          failText:
            'The captain hums the next line of it, looking at {nurse.firstName}. They have a talk, after dinner, in the ' +
            'kitchen, with the door shut. {nurse.firstName} doesn’t sing for the rest of the season.',
        },
      ],
    },
    {
      label: 'Ask the captain how it goes on',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [morale(6)],
          fail: [morale(-4), rep('fac_augustus', -5)],
          passText:
            'The captain opens their mouth, and remembers where they are, and what one gets for singing it. They finish the ' +
            'soup. It is the quietest dinner you have had in months.',
          failText:
            '"It goes on," says the captain, "to a rope." Everyone puts down their spoon. You are sent to bed, at your age.',
        },
      ],
    },
  ],
};

const nursesHands: EventDef = {
  ...card,
  id: 'h1.house.nurses_hands',
  unique: true,
  cast: { nurse: NURSE },
  conditions: [nurseAtHome],
  title: 'The fourth of the month',
  text:
    '{nurse.firstName} has dropped a cup, and then another cup. The hands won’t close. A Brown may be seen at the ward on ' +
    'the fourth of the month, and it is the fifth. A Yellow would come to the house this afternoon, and would send the ' +
    'house a bill. "It’s only the damp," says {nurse.firstName}, picking up china with two fingers.',
  choices: [
    {
      label: 'Send for the Yellow',
      effects: [
        debt(1),
        opinion('nurse', 12),
        morale(3),
        remember('nurse', 'owed', 'you sent for a Yellow about their hands, and the house could not afford it'),
      ],
      resultText:
        'The Yellow is quick, and good, and rather surprised. On the bill, where it says the patient’s name, it says "Brown". ' +
        'That week there is no meat on anybody’s plate, and nobody mentions why.',
    },
    {
      label: 'Do the mending yourself until it passes',
      effects: [opinion('nurse', 6), morale(3), health(-4)],
      resultText:
        'You sit up over the sheets for ten nights. In the mornings somebody has been over your stitches, unpicked them, ' +
        'and done them again. {nurse.firstName} can’t have slept much either.',
    },
    {
      label: 'Tell them the fourth isn’t so long',
      effects: [opinion('nurse', -6), morale(-4)],
      resultText:
        '"No," says {nurse.firstName}. "It isn’t." The cups are locked up after that, and {nurse.firstName} carries things ' +
        'against the chest, with both arms, like someone holding a cat.',
    },
  ],
};

const arithmetic: EventDef = {
  ...card,
  id: 'h1.house.arithmetic',
  cooldown: 5,
  title: 'Out by three',
  text:
    'The book is out by three. It is always out by something. You have the Lykos quarter spread over the schoolroom table, ' +
    'and the carts are right, and the lamps are right, and the bread is right to the loaf. It is the bottom line, the one ' +
    'called ordinary losses. You have nineteen. The mine says twenty-two.',
  variants: [
    {
      text:
        'The mine has sent up a bill for ropes, and it doesn’t agree with the book. You go down both columns with a ruler. ' +
        'Pit props, lamp oil, boots, by the pair. Then boots, by the single boot, two. You go back and look at that line ' +
        'again. You are still looking at it when the lamp needs filling.',
    },
    {
      when: [flagIs('h1.laurel', 'slipped')],
      text:
        'The Laurel figures have come up from Lykos, and somebody has checked them. It isn’t anyone in this house. The ' +
        'corrections are in the margin, very small, in charcoal, and every one of them is right. Lambda, it says at the ' +
        'bottom, and the true count, and then: thank you for the paper. You have the page on the schoolroom table, and an ' +
        'hour before it has to be handed in.',
    },
  ],
  choices: [
    {
      label: 'Go through it until you know why',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 11,
          pass: [stat('lore', 1), morale(-5)],
          fail: [morale(-3), health(-4)],
          passText:
            'You find it at two in the morning. Somebody had entered three people under equipment, written off. It balances ' +
            'then. You put down the pen, and sit on your hands, because they’re cold.',
          failText:
            'You fall asleep on it. In the morning there is a column of figures printed on your cheek, backwards.',
        },
      ],
    },
    {
      label: 'Make it come out',
      effects: [rep('fac_augustus', 3), stat('cunning', 1), morale(-4)],
      resultText: 'It takes one line and a steady hand. It is a beautiful page. You get a silver star for it.',
    },
    {
      label: 'Hand it in as it is, with a question mark',
      effects: [morale(3), rep('fac_augustus', -6)],
      resultText:
        'It comes back the same day. Nobody has answered the question. They have rubbed it out, with bread, and somebody has ' +
        'taken great care not to tear the paper.',
    },
  ],
};

const awake: EventDef = {
  ...card,
  id: 'h1.house.awake',
  cooldown: 5,
  weightMods: [
    { when: flag('h1.list'), mul: 1.5 },
    { when: { k: 'player', field: 'morale', op: '<', v: 35 }, mul: 2 },
  ],
  cast: { parent: PARENT },
  title: 'Three in the morning',
  text:
    'You can’t sleep, so you count, and what you have to count is carts, which doesn’t help. You go down for water. There is ' +
    'a light under the study door. You can hear {parent.firstName}’s pen, and then not, and then it again.',
  variants: [
    {
      text:
        'It is three, and then it is ten past. The house ticks. Somebody else is up: there is a stair that only ' +
        '{parent.firstName} treads on, because everyone else knows about it, and it has just gone. When you come out on the ' +
        'landing {parent.firstName} is sitting halfway down in a dressing gown with the ledger shut on their knees.',
    },
    {
      when: [any(flagIs('h1.list', 'signed'), flagIs('h1.list', 'refused'))],
      text:
        'You had thought it would be the face, but you never saw a face. It is the handwriting. At three you give up and go ' +
        'down for water, and there is a light under the study door. You can hear {parent.firstName} turning pages, much too ' +
        'quickly to be reading them.',
    },
  ],
  choices: [
    {
      label: 'Go and sit with them',
      effects: [opinion('parent', 6), morale(6), health(-3)],
      resultText:
        'Neither of you asks. {parent.firstName} has a pack of cards in the drawer, under the seals. You play until it is ' +
        'light, for matches, and they cheat, and you had forgotten that they did that.',
    },
    {
      label: 'Ask how long they have been sleeping badly',
      effects: [opinion('parent', -4), morale(-4), stat('lore', 1)],
      resultText: '"Since I was your age," says {parent.firstName}. "One gets a great deal done."',
    },
    {
      label: 'Go out, and walk until the bakers open',
      effects: [health(-6), morale(4)],
      resultText:
        'The streets are being washed. The Browns who wash them stop and stand against the wall until you have gone by, so ' +
        'you walk faster, so as to be past them, and by five o’clock you are nearly running.',
    },
  ],
};

// ---- The class ----

const birthday: EventDef = {
  ...card,
  id: 'h1.class.birthday',
  unique: true,
  weight: 18,
  cast: { friend: CLASSMATE },
  title: 'Many happy returns',
  text:
    'It is {friend.name}’s birthday, and there is a party. You have been to every one of them since you were four. There used to ' +
    'be a pony. This year there is a game, and everyone has to play: you say who in the room you would least like to meet at ' +
    'the Institute. People are saying it is only a joke. {friend.firstName} looks round, and says you.',
  choices: [
    {
      label: 'Say {friend.firstName}',
      effects: [
        opinion('friend', 14),
        { k: 'npcTag', role: 'friend', tag: 'h1-friend' },
        remember(
          'friend',
          'witnessed',
          'you said, at a birthday party, that they were the one you would not want to meet',
        ),
        morale(5),
      ],
      resultText:
        'Everybody groans. {friend.firstName} has gone pink. Later, on the stairs, they give you half the sugar horse off ' +
        'the cake, wrapped in a napkin, and say to keep it. Someone by the wall has been listening to all the answers, and ' +
        'has a very good memory.',
    },
    {
      label: 'Say somebody large',
      effects: [opinion('friend', -10), morale(-2), stat('cunning', 1)],
      resultText:
        'It gets a laugh. {friend.firstName} laughs as well. When the cake comes round, the piece you are handed is from ' +
        'the edge.',
    },
    {
      label: 'Say it isn’t much of a game',
      effects: [opinion('friend', 3), rep('fac_augustus', -4), morale(-3)],
      resultText:
        'It goes quiet, and somebody’s aunt says that one can always tell which houses are in difficulties. ' +
        '{friend.firstName} puts the music on, too loud.',
    },
  ],
};

const cassius: EventDef = {
  ...card,
  id: 'h1.class.cassius',
  unique: true,
  cast: { cassius: { npc: 'npc_cassius' } },
  conditions: [not({ k: 'atWar', fac: 'fac_bellona' })],
  title: 'Best of three',
  text:
    'Cassius au Bellona is in Agea for a week with a great many cousins, and has beaten everyone at the fencing hall before ' +
    'lunch. He helps them up afterwards. He is so good-looking that people forget to be annoyed. "You’re the ones with the ' +
    'ledger," he says, when he gets to you, as if it were a kind of dog. "Best of three?"',
  choices: [
    {
      label: 'Fight him',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 11,
          pass: [morale(9), opinion('cassius', 14)],
          fail: [health(-18), opinion('cassius', 8)],
          passText:
            'You take one. Nobody else has. He looks at the place on his sleeve, astonished, and then shouts for his cousins ' +
            'to come and see it.',
          failText:
            'It is over almost at once, and then again. He carries you to the bench himself, talking about your footwork, ' +
            'which he says is not at all bad for somebody who sits down so much.',
        },
      ],
    },
    {
      label: 'Fight him, for the rent',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 12,
          pass: [debt(-1), morale(10), opinion('cassius', 10)],
          fail: [debt(1), health(-18), morale(-3), opinion('cassius', 4)],
          passText:
            'It takes you all three. He pays on the spot, out of a pocket, without counting it. You count it, at home, on the ' +
            'bed. It is more than he said.',
          failText:
            'He wins, and tells you not to be silly about the money. His cousins aren’t so easygoing. They send a bill, with ' +
            'an eagle on it.',
        },
      ],
    },
    {
      label: 'Say that you have sums to do',
      effects: [morale(-4), opinion('cassius', -3)],
      resultText:
        '"Somebody must," says Cassius, and he means it nicely. You do them, and think of four good answers, and the fourth ' +
        'is so good that you say it aloud, to the inkwell.',
    },
  ],
};

const roque: EventDef = {
  ...card,
  id: 'h1.class.roque',
  unique: true,
  cast: { roque: here({ npc: 'npc_roque' }) },
  title: 'Something to read',
  text:
    'Roque au Fabii is reading under the oldest tree in the citadel gardens, and shuts the book on his finger when he sees ' +
    'you have one too. "What’s yours?" he says. Yours is the Lykos loss tables, which you brought out here because it was ' +
    'warm. He holds out his hand for it, smiling. He thinks that it is verse.',
  variants: [
    {
      when: [any(flagIs('h1.hanged', 'eo'), flagIs('h1.hanged', 'told'), flagIs('h1.hanged', 'clan'))],
      text:
        'Roque au Fabii is reading under the oldest tree in the citadel gardens, and moves his coat to make room. "What’s ' +
        'yours?" he says. Yours is the Lykos loss tables. It has got a page newer since you last had it open, with a name on ' +
        'it that you know. He holds out his hand for it, smiling. He thinks that it is verse.',
    },
  ],
  choices: [
    {
      label: 'Let him read it',
      effects: [opinion('roque', 10), morale(-3)],
      resultText:
        'He reads all of it. He is the only person you’ve ever seen do that who wasn’t paid to. "They’re in alphabetical ' +
        'order," says Roque, at last. You say that it’s easier to check. He gives it back to you with both hands.',
    },
    {
      label: 'Say it’s only sums',
      effects: [opinion('roque', -2), morale(-3), stat('cunning', 1)],
      resultText:
        '"Do they scan?" says Roque. You tell him that they balance. He is so pleased with that that he writes it down, and ' +
        'you go home feeling as if you had picked his pocket.',
    },
    {
      label: 'Read him one name out of it',
      effects: [
        opinion('roque', 12),
        morale(-5),
        remember('roque', 'witnessed', 'you read them one name out of the Lykos loss tables'),
      ],
      resultText:
        'It’s a short one. He waits for the rest of the line, and there isn’t any. "What did they do?" he says. You look. It ' +
        'doesn’t say. It has a cart number.',
    },
  ],
};

const antonia: EventDef = {
  ...card,
  id: 'h1.class.antonia',
  unique: true,
  weight: 12,
  cast: { antonia: here({ npc: 'npc_antonia' }) },
  title: 'The lamp',
  text:
    'Antonia au Severus-Julii has a servant holding the lamp for the card table, a Pink, about your age. It is a real lamp, ' +
    'brass, and it is hot. It’s been a quarter of an hour. "It’s a bet," says Antonia. "I say they’ll drop it before the ' +
    'clock strikes. What does your house say?" She sorts her cards. "I hear that you could use the money."',
  choices: [
    {
      label: 'Bet that it drops',
      effects: [debt(-1), opinion('antonia', 8), morale(-9)],
      resultText:
        'You win. It takes another four minutes. Antonia pays up at once, in notes, one by one into your hand, and says that ' +
        'you must come again.',
    },
    {
      label: 'Take the lamp yourself',
      effects: [health(-16), opinion('antonia', -12), morale(5)],
      resultText:
        'It is a good deal hotter than it looked. You hold it until the clock strikes, and nobody plays a card. "Oh, well," ' +
        'says Antonia. "Now nobody’s won." The Pink is sent home without wages. You hear about that part later.',
    },
    {
      label: 'Say that it’s late, and put the light out',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 12,
          pass: [morale(5), opinion('antonia', -5)],
          fail: [morale(-7), opinion('antonia', -5)],
          passText:
            'You lean across and turn down the wick, yawning. In the dark somebody giggles, and chairs scrape, and that’s the ' +
            'end of the party. "How dull you are," Antonia says, close to your ear.',
          failText:
            '"Is it?" says Antonia. She has the clock stopped. "There. Now it isn’t." The Pink looks at you then, and it isn’t ' +
            'gratitude.',
        },
      ],
    },
  ],
};

const virginia: EventDef = {
  ...card,
  id: 'h1.class.virginia',
  unique: true,
  weight: 12,
  cast: { virginia: here({ npc: 'npc_virginia' }) },
  conditions: [lykosHeld],
  title: 'Very steady',
  text:
    'Virginia au Augustus borrowed the old Laurel tables, for an exercise, she said, and she has brought them back herself, ' +
    'with a ribbon in the place. "Gamma are very steady, aren’t they?" she says. "Four years. I’ve never seen anything so ' +
    'steady that wasn’t nailed down." She waits, with her head on one side. Her father owns the mine.',
  choices: [
    {
      label: 'Say that Gamma are hard workers',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [morale(2), rep('fac_augustus', 3)],
          fail: [opinion('virginia', -8), morale(-4)],
          passText: '"I expect that’s it," says Virginia. She leaves you the ribbon.',
          failText:
            'She nods all the way through it. "You do that very well," she says, at the door. "I’d practise the eyes a bit."',
        },
      ],
    },
    {
      label: 'Tell her how it’s done',
      effects: [
        opinion('virginia', 12),
        rep('fac_augustus', -5),
        morale(2),
        remember('virginia', 'witnessed', 'you told them how the Laurel is fixed'),
      ],
      resultText:
        'It takes one minute, and she only asks one question, about the bread. "Thank you," says Virginia. "Nobody would say. ' +
        'I asked my brother, and he laughed." You wonder all evening what she’s going to do about it. So far as you can ever ' +
        'find out, she does nothing.',
    },
    {
      label: 'Ask her which clan she would give it to',
      effects: [opinion('virginia', 6), stat('lore', 1), morale(-3)],
      resultText:
        '"Whoever won," says Virginia, and then she stops. You can see her going through it, clan by clan, all the way down. ' +
        '"Oh," she says. "No. Then they’d have nobody to hate but us."',
    },
  ],
};

const chair: EventDef = {
  ...card,
  id: 'h1.class.chair',
  unique: true,
  weight: 8,
  cast: { pax: here({ npc: 'npc_pax' }), parent: PARENT },
  title: 'A small chair',
  text:
    'Pax au Telemanus has been invited to tea, and is being careful. He has taken his boots off. He holds the cup in two ' +
    'fingers. The chair waits until he leans forward to ask {parent.firstName} about the garden, and then it goes, all four ' +
    'legs at once. He sits on the floor among the bits with the cup still level. The chair was hired.',
  choices: [
    {
      label: 'Laugh',
      effects: [debt(1), opinion('pax', 12), morale(10)],
      resultText:
        'You can’t help it. After a moment there is a noise like a landslide, and that’s Pax. {parent.firstName} says that it ' +
        'was of no consequence, and goes out to be alone with the bill.',
    },
    {
      label: 'Tell him what it cost',
      effects: [debt(-1), opinion('pax', 2), opinion('parent', -10), morale(-3)],
      resultText:
        'He goes red to the ears. The next morning there are twelve new chairs on the step, with the compliments of House ' +
        'Telemanus. {parent.firstName} has them carried in, and doesn’t sit down for a week.',
    },
    {
      label: 'Sit down on the floor too',
      effects: [opinion('pax', 8), opinion('parent', -5), morale(5)],
      resultText:
        'You have tea down there. He tells you, in a whisper that rattles the window, that he breaks one a month at home and ' +
        'they have stopped naming them. {parent.firstName} pours from a great height.',
    },
  ],
};

const insult: EventDef = {
  ...card,
  id: 'h1.class.insult',
  unique: true,
  weight: 14,
  cast: { rival: { ...CLASSMATE, notTags: ['h1-friend'] } },
  title: 'Somebody has to say it',
  text:
    'It is {rival.name} who says it, across the fencing hall, not loudly. The only thing your house has ever cut is the ' +
    'butter ration. There’s a silence while everybody works out whether they heard. The master-at-arms has gone to see ' +
    'about something in the next room. The live blades are on the wall, and nobody has locked the case.',
  choices: [
    {
      label: 'Take down two of them',
      effects: [
        {
          k: 'roll',
          stat: 'might',
          dc: 11,
          pass: [
            morale(8),
            opinion('rival', -15),
            rep('fac_augustus', 4),
            remember('rival', 'wronged', 'you cut them across the hand, in front of the whole fencing hall'),
          ],
          fail: [health(-62), morale(-2), opinion('rival', 4)],
          passText:
            'It is over in the time it takes to say so. {rival.firstName} looks at their hand, which is still there, mostly. ' +
            'People are very polite to you on the way out. You are sick in the lane, behind a cart.',
          failText:
            'You had only ever done it with buttons on. It doesn’t hurt at all until you look. {rival.firstName} is shouting ' +
            'for a Yellow, and sounds about eight years old.',
        },
      ],
    },
    {
      label: 'Ask if {rival.firstName}’s house has paid its dyer yet',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [morale(6), opinion('rival', -10)],
          fail: [morale(-7)],
          passText:
            'It is only a guess, but then everybody owes the dyer. You see it land. By evening three other houses have ' +
            'quietly settled their accounts.',
          failText:
            '"On the nail," says {rival.firstName}. "We don’t hire our shirts." Somebody has to go outside to laugh.',
        },
      ],
    },
    {
      label: 'Put your mask on, and go back to your lesson',
      effects: [morale(-8), opinion('rival', -4)],
      resultText:
        'You do every exercise on the card. The mask is hot, and it’s a good thing to have on. When you come out there’s a pat ' +
        'of butter on the bench, on a saucer, beside your shoes.',
    },
  ],
};

// ---- The citadel ----

const gardens: EventDef = {
  ...card,
  id: 'h1.citadel.gardens',
  cooldown: 5,
  title: 'The citadel gardens',
  text:
    'Every tree in the citadel gardens has a brass plate with the name of the house that gave it. Yours gave a pear, when it ' +
    'had money. A Brown is going round it with a sack, picking up leaves one at a time. They have been made to fall early ' +
    'this year. The ArchGovernor likes the colour.',
  variants: [
    {
      text:
        'The gardens are shut on Fridays for the grass to rest. You know a gap in the hedge. A Brown is there before you, on ' +
        'hands and knees, going over the lawn with scissors, and neither of you is supposed to be here. The Brown looks at ' +
        'your hair, and then at the hedge, and goes on snipping, a little faster.',
    },
  ],
  choices: [
    {
      label: 'Work out what the lawn costs, in carts',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 10,
          pass: [stat('lore', 1), morale(-5)],
          fail: [morale(-3)],
          passText:
            'You do it on the back of your hand. The water, the light, the warm air in winter. It comes to one gallery at ' +
            'Lykos, all of it, going day and night. You check. Then you find that you’ve been standing on the path.',
          failText: 'You lose count somewhere in the roses. It’s a great many carts. It is a very good lawn.',
        },
      ],
    },
    {
      label: 'Lie down on it',
      effects: [health(6), morale(5)],
      resultText:
        'It’s warm right through, as if there were something alive under it. You sleep for an hour. When you get up there is ' +
        'the shape of a person in the grass, and the Brown is waiting to comb it out.',
    },
    {
      label: 'Help the Brown',
      effects: [morale(-4)],
      resultText:
        'You are at it for some time before the overseer sees, and comes at a run. The overseer is appalled, and can’t ' +
        'apologise enough, and the Brown will be spoken to. You try to explain. The more you explain, the more spoken to the Brown is ' +
        'going to be.',
    },
  ],
};

const bow: EventDef = {
  ...card,
  id: 'h1.citadel.bow',
  unique: true,
  cast: { parent: PARENT },
  conditions: [
    { k: 'faction', fac: 'fac_augustus', field: 'alive', op: '==', v: true },
    { k: 'holds', fac: 'fac_augustus', among: ['loc_agea'], op: '>=', v: 1 },
  ],
  title: 'How low',
  text:
    'You have waited four hours in the ArchGovernor’s anteroom with the book on your knees. When the doors open it is only ' +
    'the ArchGovernor going somewhere else, with twenty people walking behind. {parent.firstName} bows. You have seen ' +
    '{parent.firstName} bow before, but you didn’t know that it went down that far. You’re next.',
  choices: [
    {
      label: 'Go lower',
      effects: [rep('fac_augustus', 6), opinion('parent', 6), morale(-5)],
      resultText:
        'You can see your face in the floor. Twenty-one pairs of shoes go by, and one of them slows. "Whose is that?" says a ' +
        'voice. Somebody tells it. In the lift {parent.firstName} tries your name aloud once or twice, pleased, as if it had been in the newspaper.',
    },
    {
      label: 'Bow as low as you mean it',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 12,
          pass: [rep('fac_augustus', 4), morale(6)],
          fail: [rep('fac_augustus', -8), opinion('parent', -8), morale(-3)],
          passText:
            'It’s hardly more than a nod. The shoes stop. You keep your eyes where they are, and count, and at four the shoes ' +
            'go on. {parent.firstName} doesn’t breathe until the doors have shut.',
          failText:
            'The shoes stop. "Is it unwell?" says a voice. {parent.firstName} says that it is, very, and has you out of the ' +
            'building by the arm. The next quarter’s fee for the book is a third smaller.',
        },
      ],
    },
    {
      label: 'Drop the ledger',
      effects: [opinion('parent', -4), morale(3), rep('fac_augustus', -2)],
      resultText:
        'It makes a noise like a shot. By the time you’ve got all the pages together, everyone has gone by, and nobody ever ' +
        'knows how low you would have gone. You don’t either.',
    },
  ],
};

const etiquette: EventDef = {
  ...card,
  id: 'h1.citadel.etiquette',
  unique: true,
  title: 'How to dismiss a servant',
  text:
    'It’s done with two fingers and without looking. Your tutor in deportment has hired a Brown for the hour so that you can ' +
    'practise. The Brown comes in, and you dismiss them, and they go out. The Brown comes in. "The wrist," says the tutor. ' +
    'It’s the fourteenth time. The Brown is about sixty, and has started to limp.',
  choices: [
    {
      label: 'Get it right, so that it’s over',
      effects: [stat('bearing', 1), morale(-5)],
      resultText:
        '"There," says the tutor. "You felt that, didn’t you?" You did. It went right up your arm. You find yourself doing it ' +
        'at supper.',
    },
    {
      label: 'Look at the Brown, and say thank you',
      effects: [morale(-6), rep('fac_augustus', -3)],
      resultText:
        'The tutor’s eyes close. Then it’s done properly, two fingers, and the Brown goes out, and it’s explained to you ' +
        'that they won’t be engaged again, because of what you have taught them to expect.',
    },
    {
      label: 'Send the tutor out instead',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 12,
          pass: [morale(9), stat('bearing', 1), debt(1)],
          fail: [morale(-4), debt(1)],
          passText:
            'Two fingers, and you don’t look. The tutor is out in the passage before either of you knows it. The Brown makes ' +
            'a small noise, and turns it into a cough. A bill comes for the full term.',
          failText: 'You looked. "Oh dear," says the tutor. The bill is for the hour, and for the feelings.',
        },
      ],
    },
  ],
};

// ---- Down at Lykos ----

const canGoDown: Condition = not(lykosUnsafe);

const stuckLift: EventDef = {
  ...card,
  id: 'h1.mine.lift',
  cooldown: 6,
  cast: { digger: DIGGER },
  conditions: [canGoDown],
  title: 'Between levels',
  text:
    'You are on your way down to Lykos to check the scales when the lift stops. There are eight of them in it, coming on shift, ' +
    'and you. After a while the lamp goes. "Forty minutes of air," says one, {digger.firstName}, quite helpfully, in the dark. ' +
    'There is a pause. "Thirty, if you’re going to breathe like that."',
  variants: [
    {
      when: [flag('h1.lift_stuck')],
      text:
        'The Lykos lift stops where it did last time. They all sit down at once, backs to the wall, knees up, so that there’s ' +
        'room for everyone, and you are left standing in the middle in your good coat. The lamp goes. "Sit, or you’ll fall on ' +
        'someone," says {digger.firstName}’s voice. "And breathe through your nose. You’re using all of it."',
    },
  ],
  choices: [
    {
      label: 'Sit down, and breathe the way they do',
      effects: [
        set('h1.lift_stuck'),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(5), opinion('digger', 8)],
          fail: [health(-11), opinion('digger', 3)],
          passText:
            'In for four, out for six. Somebody’s shoulder is against yours. Nobody talks. When the light comes back they all ' +
            'move, a few inches, until there is a ring of clean floor round you again.',
          failText:
            'You do it wrong, and then you do it fast, and then someone has their hand on the back of your neck, pushing your ' +
            'head down between your knees. "There now," says {digger.firstName}. Nobody will tell you afterwards who it was.',
        },
      ],
    },
    {
      label: 'Shout up the shaft',
      effects: [set('h1.lift_stuck'), morale(-4), opinion('digger', -5), lykos('resentment', 2)],
      resultText:
        'They hear that it’s a Gold, and the lift is moving inside two minutes. "Last month it was three hours," ' +
        '{digger.firstName} remarks, to nobody. "We shouted as well."',
    },
    {
      label: 'Climb out by the cable',
      effects: [
        set('h1.lift_stuck'),
        {
          k: 'roll',
          stat: 'might',
          dc: 11,
          pass: [morale(8), opinion('digger', 4)],
          fail: [health(-55), morale(-2)],
          passText:
            'It’s sixty feet, and the grease gets into everything. You wind it up by hand from the top. They come up into the ' +
            'light one at a time and look at your palms. Someone whistles.',
          failText:
            'You get about halfway. The roof of the cage is a long time coming, and then it’s there. You remember being ' +
            'carried by a great many hands.',
        },
      ],
    },
  ],
};

const child: EventDef = {
  ...card,
  id: 'h1.mine.child',
  unique: true,
  weight: 12,
  conditions: [canGoDown],
  title: 'How it comes off',
  text:
    'You are waiting for a signature at Lykos when somebody takes hold of your hand. It’s a child, about five, very dirty, ' +
    'who has found the gold on the back of it and is trying to see how it comes off. It doesn’t. The child licks a thumb, and ' +
    'rubs. The whole tunnel has stopped. There’s a Gray at the end of it, who has just looked round.',
  choices: [
    {
      label: 'Keep still, and let them try',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(8), rep('fac_augustus', -2)],
          fail: [morale(-8), lykos('resentment', 4)],
          passText:
            'You look at the Gray as though it were the Gray who was being odd. The child gives it up in the end. "It’s stuck," ' +
            'the child tells you, very sorry for you, and pats it.',
          failText:
            'You don’t say anything. You think afterwards that if you’d said something. The Gray only hits the child once, ' +
            'and then asks if you’d like to wash.',
        },
      ],
    },
    {
      label: 'Take your hand away',
      effects: [morale(-5)],
      resultText:
        'Nobody is hurt. A woman comes out of the wall, or that’s what it looks like, and takes the child back into it. You ' +
        'get your signature. Your hand smells of lamp oil until the evening.',
    },
    {
      label: 'Give the child your glove',
      effects: [morale(-3), lykos('resentment', 3), lykos('oppression', 2)],
      resultText:
        'It’s kid, with a pearl button. The child runs off with it on. At the end of the week you see in the garrison’s ' +
        'report that a stolen glove was found in a search at Lykos, and that the family has been dealt with.',
    },
  ],
};

const fish: EventDef = {
  ...card,
  id: 'h1.mine.fish',
  unique: true,
  cast: { magistrate: { npc: 'npc_podginus' }, parent: PARENT },
  conditions: [canGoDown],
  title: 'A very good lunch',
  text:
    'Timony cu Podginus, who runs the mine, has given you and {parent.firstName} lunch. There is a whole fish. It has come ' +
    'further than you have. He would like it to be understood that the tally was extremely close this quarter, that the ' +
    'scales are old, and that the fish is extremely fresh. {parent.firstName} is looking at the sauce. The book is under ' +
    'your chair.',
  choices: [
    {
      label: 'Have some fish',
      effects: [debt(-1), opinion('magistrate', 8), lykos('oppression', 3), morale(-4)],
      resultText:
        'It’s delicious. There’s an envelope under your napkin. The quarter goes into the book the way he told it, and at ' +
        'Lykos the bread is cut to match.',
    },
    {
      label: 'Ask to see the scales first',
      effects: [
        {
          k: 'roll',
          stat: 'lore',
          dc: 11,
          pass: [opinion('magistrate', -20), rep('fac_augustus', 6), opinion('parent', 4), morale(5)],
          fail: [opinion('magistrate', -10), morale(-3), health(-3)],
          passText:
            'There’s a lead weight on the pan the size of a thumb, and it’s been painted. Podginus is astonished. He is fined, ' +
            'and takes it out of the clans. {parent.firstName} has it down as a success, and strictly speaking it was one.',
          failText:
            'You can’t find anything the matter with them. Neither can {parent.firstName}. By the time you get back the fish ' +
            'is cold, and you eat it, and you’re ill in the car.',
        },
      ],
    },
    {
      label: 'Send it down to the common hall',
      effects: [opinion('magistrate', -8), opinion('parent', -5), morale(-3)],
      resultText:
        'There are nine hundred people at Lykos, and one fish. The Grays on the door save everyone the trouble of dividing it.',
    },
  ],
};

// ---- With a secret in the house: these wait for the first treason, so exposure can move ----

const doSonsWork: Condition = any(
  flagIs('h1.nurse', 'delivered'),
  flagIs('h1.sons', 'sworn'),
  flagIs('h1.sons', 'helped'),
);

const register: EventDef = {
  ...card,
  id: 'h1.secret.register',
  cooldown: 4,
  weight: 14,
  cast: { clerk: AGEA_CLERK },
  conditions: [GUILTY],
  title: 'The register',
  text:
    '{clerk.name} has come from the records office about the register. Everybody who opens the Lykos book has to sign it. ' +
    'Your name is there four times this quarter, going in, and three times, coming out. "I’m sure it’s nothing," says ' +
    '{clerk.firstName}, uncapping a pen. "It’s just that it’s an odd number."',
  variants: [
    {
      text:
        '{clerk.name} has brought a ruler. The ruler goes down the margin of the Lykos book, and stops. "This page has been ' +
        'cut out and put back," says {clerk.firstName}. "Very nicely." There’s a silence. "I only ask because I should have ' +
        'to say how, on the form."',
    },
  ],
  choices: [
    {
      label: 'Explain, at length, with diagrams',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 12,
          pass: [exposure(-12), morale(2)],
          fail: [exposure(18), morale(-3)],
          passText:
            'You take the clerk through the whole system from the beginning. After forty minutes {clerk.firstName} remembers ' +
            'another appointment. The form is filled in later, from memory, and says "satisfactory".',
          failText:
            '"That’s very clear," says {clerk.firstName}, writing it all down. Twice you see the pen stop, and go back, and ' +
            'put a small tick beside something you said.',
        },
      ],
    },
    {
      label: 'Say that one of the Browns tidies in there',
      effects: [exposure(-14), morale(-8)],
      resultText:
        'The Browns who tidy are asked about it. There were three of them, and now there are two. The new one is very ' +
        'thorough, and doesn’t look up.',
    },
    {
      label: 'Say you don’t know',
      effects: [exposure(10), morale(1)],
      resultText:
        '"No," says {clerk.firstName}. "People don’t, as a rule." It goes down on the form as you said it, with quotation marks.',
    },
  ],
};

const errand: EventDef = {
  ...card,
  id: 'h1.secret.errand',
  cooldown: 3,
  weight: 18,
  conditions: [GUILTY, doSonsWork],
  title: 'In the hem again',
  text:
    'There is something in the hem of your coat again. You didn’t see it put there, and nobody has said a word. You only ' +
    'noticed because it hangs a little straighter on the left. The bell goes at four. It’s twenty past three.',
  variants: [
    {
      text:
        'Your gloves have come back from being cleaned, and one of them won’t go on. There is a roll of cloth in the thumb. ' +
        'There’s a street on it, on the other side of the canal, and a time, which is today. You’re expected at the ' +
        'fencing hall today. You are expected everywhere.',
    },
    {
      when: [flagIs('h1.sons', 'helped')],
      text:
        'You told them it was the last. There is something in the hem of your coat all the same, on the left, where it hangs ' +
        'a little straighter. Perhaps nobody passed it on. Perhaps somebody did. The bell goes at four, and it’s twenty past ' +
        'three.',
    },
  ],
  choices: [
    {
      label: 'Take it where it’s going',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [rep('fac_sons', 8), exposure(10), morale(4)],
          fail: [rep('fac_sons', 4), exposure(25), morale(-3)],
          passText:
            'A window cleaner says it’s a dirty day, and you say that it is. On the way home you can’t remember what your own ' +
            'walk is like, and have to make one up.',
          failText:
            'There is a Gray on the corner, and the same Gray on the next one. You go into a shop and buy a hat. It’s an ' +
            'expensive hat. When you come out the Gray has taken a note of it.',
        },
      ],
    },
    {
      label: 'Read it first',
      effects: [exposure(12), morale(-5), rep('fac_sons', -2), stat('lore', 1)],
      resultText:
        'It’s a list. You know a list when you see one. Eight Grays of the lower garrison, with the hours that each of them ' +
        'goes home, and which ones have children, because then they go home earlier. You sew it up again. You’re late, but you ' +
        'do take it.',
    },
    {
      label: 'Unpick it, and put it in the stove',
      effects: [rep('fac_sons', -8), exposure(-4), morale(-4)],
      resultText:
        'Nobody ever mentions it. For some days you read the death notices in the lower city sheet, both columns, not ' +
        'knowing which side you’re looking for.',
    },
  ],
};

const looseThread: EventDef = {
  ...card,
  id: 'h1.secret.loose_thread',
  unique: true,
  weight: 14,
  cast: { sibling: YOUNGER },
  conditions: [
    GUILTY,
    nurseAtHome,
    any(flagIs('h1.nurse', 'burned'), flagIs('h1.nurse', 'delivered')),
    notFlag('h1.sibling_told'),
  ],
  title: 'A loose thread',
  text:
    '{sibling.firstName} is in your room, sitting on the bed with your school coat across their knees and a length of thread ' +
    'round one finger. "You’ve a hole in your hem," says {sibling.firstName}. "It’s a funny sort of hole. It’s got a hem in ' +
    'it." They aren’t accusing you of anything. They look the way they look at a sum.',
  choices: [
    {
      label: 'Say that you caught it on a door',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-5), morale(-2)],
          fail: [exposure(18), opinion('sibling', -14)],
          passText:
            '"Clumsy," says {sibling.firstName}, and mends it for you. They are much better at it than you are.',
          failText:
            '"Which door?" says {sibling.firstName}. You tell them. They go and look at it. It’s a very smooth door, and ' +
            'they mention this at supper.',
        },
      ],
    },
    {
      label: 'Shut the door, and tell them',
      effects: [
        set('h1.sibling_told'),
        reveal('sibling'),
        opinion('sibling', -8),
        exposure(8),
        doubt(1),
        remember('sibling', 'witnessed', 'you shut the door, and told them about the hem'),
      ],
      resultText:
        '{sibling.firstName} listens to all of it. "But that’s treason," they say. You agree that it is. "No, but it ' +
        'actually is," says {sibling.firstName}. They wind the thread back on to the reel, right to the end. They’ve started ' +
        'to lock their door at night, and you can’t tell which of you it is for.',
    },
    {
      label: 'Ask what they want for it',
      effects: [exposure(5), opinion('sibling', 4), doubt(-1), debt(1), morale(-4)],
      resultText:
        'A real razor, it turns out. They have a picture of it, cut out, all ready. You put it on the account. ' +
        '{sibling.firstName} never asks again about the hem, and it frightens you how quickly they saw that it had a price.',
    },
  ],
};

const post: EventDef = {
  ...card,
  id: 'h1.secret.post',
  unique: true,
  weight: 14,
  conditions: [GUILTY],
  title: 'At the citadel gate',
  text:
    'They are whipping a porter at the citadel gate, for dropping something. The carriages can’t get by, so everybody has ' +
    'stopped, and is watching, as it would be odd not to. You’ve seen this before. You used to eat an apple. Now you find that ' +
    'you’re looking at the paving, and across the road a person with good shoes and a thin file is looking at you.',
  choices: [
    {
      label: 'Look up, and watch it to the end',
      effects: [exposure(-9), morale(-9)],
      resultText:
        'It’s thirty. You keep your face still, and think about the pear tree. The person with the file loses interest at ' +
        'about eighteen. You could draw the porter’s back for anyone who asked, and nobody does.',
    },
    {
      label: 'Walk on, not too fast',
      effects: [exposure(11), morale(-3)],
      resultText:
        'You go through the gap by the wheel. You hear four more of them before the corner, and a pen, though you know that ' +
        'you can’t have heard a pen.',
    },
    {
      label: 'Say that you’re late, and would they mind stopping',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [morale(8), exposure(15)],
          fail: [morale(-4), exposure(25)],
          passText:
            'You use the voice for grocers. The Gray’s arm comes down. The Gray looks at the carriages, and sees your point. They untie ' +
            'the porter to clear the road. The person with the file writes something down, and underlines it.',
          failText:
            '"Of course," says the Gray, and does the last twelve quickly, to oblige you. Everybody has turned to see who it ' +
            'was that couldn’t wait.',
        },
      ],
    },
  ],
};

const talk: EventDef = {
  ...card,
  id: 'h1.secret.talk',
  cooldown: 4,
  weight: 30,
  conditions: [GUILTY, { k: 'player', field: 'exposure', op: '>=', v: 45 }],
  title: 'People are being nice',
  text:
    'People have begun to be nice to you. You’re asked how you are sleeping. A woman you hardly know holds your hand rather ' +
    'too long at the opera, and says that whatever it is, she’s sure you were led into it. There’s a carriage in your street ' +
    'which nobody ever gets out of.',
  variants: [
    {
      text:
        'There were six for dinner, and four have sent notes. It’s the season for colds, evidently. There is a carriage at the end of the street, never the same one twice, and always with the same horse. Tonight you see that somebody has been ' +
        'through the household rubbish, and tied the bag up again much better than it was.',
    },
  ],
  choices: [
    {
      label: 'Go to every party there is until it stops',
      effects: [exposure(-18), health(-11), debt(1), morale(-3)],
      resultText:
        'Ten nights. You laugh at everything. You lose at cards to people who matter. You wear three different coats, all ' +
        'on credit, and hold them open when you sit down so that anyone who likes can see the lining.',
    },
    {
      label: 'Let it be known who your Silver has been lending to',
      requires: [notFlag('h1.silver_gone')],
      effects: [set('h1.silver_gone'), exposure(-22), debt(-2), morale(-10)],
      resultText:
        'It’s all true, or it might be. The Board goes through the soft leather case, and finds what’s always in one. The ' +
        'carriage has gone by Thursday. So has the loan, and the Silver, and the Silver’s two clerks and their families.',
    },
    {
      label: 'Hold your head up, and say nothing at all',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 12,
          pass: [exposure(-8), morale(5)],
          fail: [exposure(15), morale(-3)],
          passText:
            'You go on exactly as before, and ask people how they are sleeping. It makes them think. A few of them stop ' +
            'coming, and one of those, you hear later, had been paid to.',
          failText: 'It is taken for exactly what it is.',
        },
      ],
    },
  ],
};

export const heirAct1Ambient: readonly EventDef[] = [
  hiredSilver,
  creditor,
  razors,
  catechism,
  tune,
  nursesHands,
  arithmetic,
  awake,
  birthday,
  cassius,
  roque,
  antonia,
  virginia,
  chair,
  insult,
  gardens,
  bow,
  etiquette,
  stuckLift,
  child,
  fish,
  register,
  errand,
  looseThread,
  post,
  talk,
];
