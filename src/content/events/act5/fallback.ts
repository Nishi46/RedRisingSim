import type { EventDef } from '../../../sim/events/dsl';
import { BUILT_FLAG, beatFlag, DIED, DOOR_FLAG, gate, HOME_FLAG, KIN_FLAG, set, STORY_ENDS, TOLD_FLAG } from './shared';

// The last version of every beat, and of the page for the dead: they need nobody, no place and no particular ending, so
// the years after the war always have a card, whoever is left. 'a5' is a Red's, 'h5' the heir's.

const spine = { act: 5, kind: 'spine', unique: true } as const;

export const fallback = (p: 'a5' | 'h5'): EventDef[] => [
  {
    ...spine,
    id: `${p}.spine.00_page_z`,
    conditions: [DIED],
    title: 'Some years on',
    text:
      'It has been some years. There is a room where people drink something hot after work, and now and then somebody ' +
      'in it mentions you. They mostly agree about how you died. It is the rest of it that they can’t agree on.',
    choices: [
      {
        label: 'Listen to the ones who liked you',
        effects: [
          {
            k: 'close',
            text:
              'They have made you taller. You were never cold, and always knew what to do, and you said something, near ' +
              'the end, that nobody heard you say. An old woman by the stove listens to all of it. "They had a cough," ' +
              'she says. "All that winter. Does nobody remember the cough?"',
          },
        ],
      },
      {
        label: 'Listen to the ones who didn’t',
        effects: [
          {
            k: 'close',
            text:
              'They have a list, and it is quite accurate. Nobody interrupts. When it is finished somebody asks what they ' +
              'would have done, and there is a silence, and in the silence somebody gets up and sees to the stove.',
          },
        ],
      },
    ],
  },
  {
    ...spine,
    id: `${p}.spine.01_z`,
    conditions: gate(1),
    title: 'The next morning',
    text:
      'So that was that, and then there is a morning, and nobody has sent for you. You are awake before it is light, ' +
      'because you always are. You have got one boot on before you think to ask what for. Outside somebody is sweeping. ' +
      'It goes on for some time. You had forgotten that it is a thing people do.',
    choices: [
      {
        label: 'Find out who needs something done, and do it',
        effects: [set(beatFlag(1)), set(HOME_FLAG, 'post')],
        resultText: 'There is a room, and a desk, and a queue. You say "next", and it is a goat.',
      },
      {
        label: 'Learn to do something with your hands',
        effects: [set(beatFlag(1)), set(HOME_FLAG, 'trade')],
        resultText: 'You are bad at it for a year. Then you are less bad, and somebody pays you in eggs.',
      },
      {
        label: 'Go where nobody knows you',
        effects: [set(beatFlag(1)), set(HOME_FLAG, 'away')],
        resultText: 'It takes three weeks to get there. They ask what you did before. You say that you walked.',
      },
      { label: STORY_ENDS, effects: [{ k: 'close' }] },
    ],
  },
  {
    ...spine,
    id: `${p}.spine.02_z`,
    conditions: gate(2),
    title: 'Somebody at the door',
    text:
      'There is a knock, quite late. You have been expecting it for two years, and have thought of what to say. You stand ' +
      'behind the door for a moment with your hand flat on the wood. There were so many people it could be.',
    choices: [
      {
        label: 'Open it',
        effects: [set(beatFlag(2)), set(DOOR_FLAG, 'nobody')],
        resultText:
          'It is a boy, who has got the wrong house. You give him something to eat, and he is rather puzzled.',
      },
      {
        label: 'Wait until they have gone',
        effects: [set(beatFlag(2)), set(DOOR_FLAG, 'open')],
        resultText: 'They knock again, not very hard. Then there are steps. In the morning you look for a note.',
      },
    ],
  },
  {
    ...spine,
    id: `${p}.spine.03_z`,
    conditions: gate(3),
    title: 'Enough for one',
    text:
      'There is a meeting, because there is some money. It isn’t much. Everybody has come, and has brought something to ' +
      'sit on. There is enough of it for one thing, and there are two that people want, and they have been shouting about ' +
      'them for an hour. Then somebody says, "What do you think?" and it is you they are looking at.',
    choices: [
      {
        label: 'A school',
        effects: [set(beatFlag(3)), set(BUILT_FLAG, 'school')],
        resultText: 'It has one window, and it leaks. In the first week somebody learns to write a rude word on it.',
      },
      {
        label: 'A wall, with the names on',
        effects: [set(beatFlag(3)), set(BUILT_FLAG, 'names')],
        resultText: 'They spell one of them wrong, and it is too late to change. People touch that one the most.',
      },
      {
        label: 'Bread, until there is no more money',
        effects: [set(beatFlag(3)), set(BUILT_FLAG, 'bread')],
        resultText: 'It lasts until the thaw. There is nothing to show for it afterwards but the people.',
      },
    ],
  },
  {
    ...spine,
    id: `${p}.spine.04_z`,
    conditions: gate(4),
    title: 'Home',
    text:
      'You go back to where your people were. It takes a day to find the door. Somebody else lives behind it now, and they ' +
      'are cooking. They are very nice about it. They would like to know if there is anything of yours that you wanted.',
    choices: [
      {
        label: 'Ask to stand in the kitchen for a minute',
        effects: [set(beatFlag(4)), set(KIN_FLAG, 'none')],
        resultText: 'They go on cooking round you. It is a different smell. The light comes in at the same place.',
      },
      {
        label: 'Say that you had the wrong house',
        effects: [set(beatFlag(4)), set(KIN_FLAG, 'none')],
        resultText: '"It’s easily done," they say. You are half way down the hill before you remember how to walk.',
      },
    ],
  },
  {
    ...spine,
    id: `${p}.spine.05_z`,
    conditions: gate(5),
    title: 'The one who asks',
    text:
      'A child has been sent to you with a slate. It is for a lesson. They are to find somebody old and ask what they did ' +
      'in the war. "Are you old?" says the child. You say that you must be. The child licks the chalk, and waits.',
    choices: [
      {
        label: 'Tell it as it was',
        effects: [set(beatFlag(5)), set(TOLD_FLAG, 'true')],
        resultText: 'It doesn’t go on the slate. The child stops writing quite early, and only listens.',
      },
      {
        label: 'Tell the part with the soup in it',
        effects: [set(beatFlag(5)), set(TOLD_FLAG, 'kind')],
        resultText:
          'It is a true story, and it is about soup. The child laughs in the right place. So, nearly, do you.',
      },
      {
        label: 'Say that it was somebody else who did all that',
        effects: [set(beatFlag(5)), set(TOLD_FLAG, 'other')],
        resultText: '"Who?" says the child. You say that they went away. The child writes it down: went away.',
      },
    ],
  },
  {
    ...spine,
    id: `${p}.spine.06_z`,
    conditions: gate(6),
    title: 'The last page',
    text:
      'It has been ten years. Nobody has marked it, and you only notice because of the date on a sack of flour. It is ' +
      'evening. There is a chair, and it is outside, and you are in it. Somebody down the road is calling somebody else ' +
      'in to eat.',
    choices: [
      {
        label: 'Sit a little longer',
        effects: [
          {
            k: 'close',
            text: 'The light goes off the wall a brick at a time. You had meant to count them. You don’t.',
          },
        ],
      },
      {
        label: 'Go in',
        effects: [
          {
            k: 'close',
            text: 'You have to move the chair, because it looks like rain. It is your chair. You bring it in.',
          },
        ],
      },
    ],
  },
];
