import type { EventDef } from '../../../sim/events/dsl';

// A stand-in for Act 2 until it is written: right after the Carving it closes the game as won, so play ends cleanly
// instead of the engine finding no Act 2 card. Replace this file's list with the real Act 2 cards.
const toBeContinued: EventDef = {
  id: 'a2.placeholder.to_be_continued',
  act: 2,
  kind: 'spine',
  unique: true,
  title: 'To be continued',
  text: 'Every eye that looks at {player.name} now sees a Gold. The Sons have a long road planned from {here.name}, and it starts soon. Act 2 of this story is not written yet.',
  choices: [
    {
      label: 'Look ahead',
      effects: [
        {
          k: 'end',
          status: 'won',
          text: 'You left the mines alive and remade. What comes next is to be continued.',
        },
      ],
    },
    {
      label: 'Look back at the mines',
      effects: [
        {
          k: 'end',
          status: 'won',
          text: 'You think of the dark, and of the people still in it. The rest of the story is to be continued.',
        },
      ],
    },
  ],
};

export const act2Events: readonly EventDef[] = [toBeContinued];
