import type { EventDef } from '../../../sim/events/dsl';
import { flag, health, morale, notFlag, set } from '../act1/spine';
import { GUILTY, YOUNGER, debt, doubt, exposure, flagIs, lykos, opinion, remember, rep } from './shared';

// The heir's callbacks to Act 1, at the Institute: the clerk with the altered list, the order you signed, the pen your
// sibling took up when you put it down, and the miner you told about the rain. Each needs what it remembers, and comes
// once. The shared pool has more of them (act2/memory.ts), and the friend from the party is in the white room.

const CALLBACK_WEIGHT = 60;
const card = { act: 2, kind: 'ambient', unique: true, weight: CALLBACK_WEIGHT } as const;
const AT_INSTITUTE = flag('a2.beat1');

/** You struck out a name, badly. */
const registrar: EventDef = {
  ...card,
  id: 'h2.memory.registrar',
  cast: { clerk: { color: ['copper'], tags: ['h1-clerk'] } },
  conditions: [AT_INSTITUTE, GUILTY],
  title: 'Kept flat',
  text:
    '{clerk.name} has gone up in the world, and been sent to keep the register at the Institute. You are both delighted. "I ' +
    'still have that list of yours," says {clerk.firstName}, ruling a line. "The one where the name was changed. I keep it flat, ' +
    'in a book. Paper’s so easily damaged." They rule another. "I’ve a cousin with a child who writes a lovely hand," says ' +
    '{clerk.firstName}. "It’s so hard to get a start."',
  choices: [
    {
      label: 'Find the child a place in your parent’s office',
      effects: [opinion('clerk', 75), exposure(-14), debt(1), morale(-3)],
      resultText:
        'It’s a good child, and does write a lovely hand. It starts on the hanging lists, as they’re the shortest. {clerk.firstName} ' +
        'stops you on the stairs, to tell you how happy it is.',
    },
    {
      label: 'Set fire to the registry',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 11,
          pass: [exposure(-20), morale(5), opinion('clerk', -20)],
          fail: [exposure(14), health(-12), opinion('clerk', -20)],
          passText:
            'It’s an old building, and very dry. {clerk.firstName} stands in the yard in a blanket, watching thirty years of double ' +
            'entry go up, and says that at least nobody was hurt, and looks at you, and doesn’t say anything else.',
          failText:
            'They get it out in time. {clerk.firstName} had carried one book down with them, under an arm. They show you that it isn’t ' +
            'even singed. Your eyebrows are.',
        },
      ],
    },
    {
      label: 'Ask to see it',
      effects: [exposure(6), morale(2), { k: 'stat', stat: 'cunning', d: 1 }],
      resultText:
        '{clerk.firstName} turns it round for you. It’s good work. It was only the date: you had put somebody down as hanged on a ' +
        'Sunday. "Nobody hangs on a Sunday," says {clerk.firstName}. "I thought, there’s somebody who never had to go."',
    },
  ],
};

/** You signed. Somebody has got hold of it, as a good example. */
const specimen: EventDef = {
  ...card,
  id: 'h2.memory.specimen',
  conditions: [AT_INSTITUTE, flagIs('h1.list', 'signed')],
  title: 'A specimen',
  text:
    'Today it’s how to draw up an execution. The Proctor has got hold of a real one, to pass round, and it comes along the bench ' +
    'to you in its turn. It’s from Lykos. There’s your parent’s hand, and under it there’s another, rather young. You can see ' +
    'where somebody took trouble over the capital. "Notice the spacing," says the Proctor. "Notice that there’s no blot. One ' +
    'would hardly know that it was a first attempt."',
  choices: [
    {
      label: 'Say that it’s yours',
      effects: [rep('fac_augustus', 6), exposure(-8), morale(-7), { k: 'stat', stat: 'bearing', d: 1 }],
      resultText:
        'There’s some applause. You are asked to come out and do another on the board. The Proctor wants a name, for practice, and ' +
        'you can only think of one.',
    },
    {
      label: 'Pass it on',
      effects: [morale(-6)],
      resultText:
        'It goes all the way along, and comes back with a ring on it from somebody’s cup. You see the Proctor try to get that off ' +
        'with a thumb.',
    },
    {
      label: 'Ask what the offence was',
      effects: [morale(3), rep('fac_augustus', -5), { k: 'rep', fac: 'fac_telemanus', d: 6 }],
      resultText:
        'The Proctor has to look. Nobody had read that part. It’s read out, and there’s a pause, and somebody large at the back says, ' +
        '"Is that all?" The class is moved on to seals.',
    },
  ],
};

/** You put the pen down, and your sibling picked it up. */
const spoiled: EventDef = {
  ...card,
  id: 'h2.memory.spoiled_copy',
  cast: { sibling: YOUNGER },
  conditions: [AT_INSTITUTE, flag('h1.sibling_signed'), notFlag('h1.sibling_stopped')],
  title: 'A spoiled copy',
  text:
    '{sibling.firstName} has sent you a present. It’s an order from Lykos, a spoiled one, which the clerk let them keep. They ' +
    'had put the date where the name goes. "I did eleven that day," they write. "I’ve stopped having to look down. You do it from ' +
    'the shoulder." It’s been folded into a dart, for a joke, and they’ve drawn windows on it. "Don’t you think it’s good? It ' +
    'really flies."',
  choices: [
    {
      label: 'Unfold it, and send it back with the eleven names filled in',
      effects: [set('h1.sibling_stopped'), doubt(2), opinion('sibling', -12), morale(-3)],
      resultText:
        'You get them out of the gazette. It isn’t secret, only small. There’s no letter for a month. Then there is one, about ' +
        'fencing, and in the last line they say that the clerk is having to do the orders without them. You read that line until it ' +
        'comes off on your thumb.',
    },
    {
      label: 'Fly it',
      effects: [opinion('sibling', 7), doubt(-1), exposure(-6), morale(-6)],
      resultText:
        'It does. It goes the length of the hall, and out over the wall, and you watch it for a long way. You write and tell them ' +
        'how far.',
    },
    {
      label: 'Write to the office, and ask to be sent the lists here',
      effects: [
        set('h1.sibling_stopped'),
        opinion('sibling', -6),
        doubt(1),
        rep('fac_augustus', 5),
        lykos('resentment', 3),
        exposure(-8),
        morale(-10),
      ],
      resultText:
        'They think it shows great keenness. They come up on Mondays, with the laundry. You read every name twice, and sign, and send ' +
        'them down again, and {sibling.firstName} writes to say that they’re bored.',
    },
  ],
};

/** The miner who heard about the rain, and lived. */
const snow: EventDef = {
  ...card,
  id: 'h2.memory.snow',
  cast: { miner: { color: ['red'], tags: ['h1-told'] } },
  conditions: [AT_INSTITUTE, GUILTY],
  title: 'They never said about this',
  text:
    'The pass is blocked, and the Proctors have flown in a gang from Lykos to dig it out. They’ve been told that they’re in a very ' +
    'big cave. One of them is {miner.name}, who has stopped, and put back their head. "That’s the one who told me it rained," says ' +
    '{miner.firstName}, to whoever’s next, not troubling to be quiet. They both look at you, and then at the snow. It’s coming ' +
    'down quite hard. "They never said about this," says {miner.firstName}.',
  choices: [
    {
      label: 'Stop, and tell them what it is',
      effects: [
        exposure(12),
        opinion('miner', 45),
        morale(9),
        lykos('resentment', 3),
        remember('miner', 'witnessed', 'you stood in a road and explained snow to them'),
      ],
      resultText:
        'It’s only rain, you say, with its coat on. The whole gang has stopped to hear. {miner.firstName} catches some, and looks, ' +
        'and shows it to the next one, and by then it’s water. "No," says {miner.firstName}. "It was just there." You’re an hour late ' +
        'for drill, and somebody asks where you were.',
    },
    {
      label: 'Walk by, as if it had been somebody else',
      effects: [exposure(-6), opinion('miner', -15), morale(-8)],
      resultText:
        '"No," you hear {miner.firstName} say behind you, after a bit. "It wasn’t that one. That one had a nice face."',
    },
    {
      label: 'Drop your gloves, and don’t go back for them',
      effects: [opinion('miner', 25), health(-6), morale(2), exposure(4)],
      resultText:
        'One pair, among fourteen. When you come by in the evening they’ve worked out a turn for it, by the count, ten minutes each ' +
        'hand. It’s fairer than anything in the handbook.',
    },
  ],
};

export const heirAct2Memory: readonly EventDef[] = [registrar, specimen, spoiled, snow];
