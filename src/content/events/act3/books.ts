import { PATRON_FLAG } from '../../../sim/constants';
import type { CastRole, Condition, Effect, EventDef } from '../../../sim/events/dsl';
import type { WorldEventType } from '../../../sim/types';
import { beatTag } from '../../canon';
import { COMMAND_GAIN, TRUST_DOWN, TRUST_UP } from './ambient';

// Act 3 in a game that follows the books (docs/CANON_MODE.md): the Triumph, Ares unmasked, and Sevro at the head of the
// Sons, seen from where the player stands. The beats wait until the player's class has left the Institute, so they fall
// in this act. Each card is unique, answers the beat's own event (its 'canon:<id>' tag), and never shows in a free game.
// A dead character can't be cast, so Nero and Fitchner are named outright: only their own deaths draw these cards.

const morale = (d: number): Effect => ({ k: 'player', field: 'morale', d });
const exposure = (d: number): Effect => ({ k: 'player', field: 'exposure', d });
/** Command gains are scaled as in the ambient pool (ticket 6.6). */
const command = (d: number): Effect => ({ k: 'player', field: 'command', d: Math.round(d * COMMAND_GAIN) });
const opinion = (role: string, d: number): Effect => ({ k: 'opinion', role, d });

const SWORN: Condition = { k: 'flag', flag: 'a3.beat1' };
const serves = (v: string): Condition => ({ k: 'flag', flag: PATRON_FLAG, op: '==', v });
const beatWrote = (beat: string, type: WorldEventType, who: `npc_${string}`): Condition => ({
  k: 'happened',
  type,
  who,
  tag: beatTag(beat),
  within: 3,
});
/** Rarer than rare, and stale in a year: ahead of the ordinary pool, and of other news of the same season. */
const NEWS_WEIGHT = 3000;
const base = { act: 3, kind: 'ambient', unique: true, weight: NEWS_WEIGHT } as const;

const ADRIUS: CastRole = { npc: 'npc_adrius' };
const SEVRO: CastRole = { npc: 'npc_sevro' };

const triumph: EventDef = {
  ...base,
  id: 'a3.books.triumph',
  cast: { heir: ADRIUS },
  conditions: [SWORN, beatWrote('triumph', 'npc_death', 'npc_nero')],
  title: 'The Triumph',
  text:
    'Every screen on Mars was showing the Triumph at Agea: the flowers, the white horses, the crowd. Then it was ' +
    'showing something else, and then nothing. By morning the city has the story. Nero au Augustus is dead, and it was ' +
    'his own child who did it. {heir.name} has not troubled to deny it. At supper nobody will say what they think, and ' +
    'they are all watching to see what you do with your face.',
  variants: [
    {
      when: [serves('fac_augustus')],
      text:
        'You were on the steps, in your good coat, with the rest of the household. You saw the flowers and the white ' +
        'horses, and then you saw {heir.name} walk up to Nero au Augustus as a child walks up to a father. It was over ' +
        'before the drums had stopped. Now the doors are locked, and officers are going along the household one by one, ' +
        'asking each of you what you saw.',
    },
  ],
  choices: [
    {
      label: 'Say that great houses have always settled things at home',
      effects: [
        {
          k: 'roll',
          stat: 'bearing',
          dc: 9,
          pass: [exposure(-10), opinion('heir', 10)],
          fail: [exposure(6)],
          passText:
            'It is what a Gold would say, and you say it as if you were bored. Somebody laughs, and breathes out.',
          failText: 'Your voice goes up at the end. It sounds like a question, and nobody there is asking questions.',
        },
      ],
    },
    {
      label: 'Say nothing, and double the guard on your own soldiers',
      effects: [exposure(-4), command(3)],
      resultText: 'Nobody comes for them. But they saw that you thought somebody might, and that you stood there too.',
    },
    {
      label: 'Drink to the flower-sellers who were trampled at the gates',
      tags: ['redInstinct'],
      effects: [exposure(7), morale(10)],
      resultText:
        'There is a pause while they work out whether it is a joke. Forty people died at the gates. You are the only ' +
        'one at the table who had asked.',
    },
  ],
};

const unmasked: EventDef = {
  ...base,
  id: 'a3.books.unmasked',
  conditions: [SWORN, beatWrote('triumph', 'npc_death', 'npc_fitchner')],
  title: 'The Proctor in the wolf pelt',
  text:
    'They have put a name to Ares at last, and it is Fitchner au Barca, who used to chew grass and lose reports. They ' +
    'killed him for it. The pictures are everywhere. He knew what you were from the first day, and he carried it into ' +
    'the ground with him. Now there are people going back through everything he ever signed, and one of the things he ' +
    'signed was your year at the Institute.',
  variants: [
    {
      when: [serves('sons')],
      text:
        'Nobody in the cellar is speaking. Fitchner au Barca was Ares, the screens say, and the screens have pictures. ' +
        'Some of the people in this room took his orders for years and never knew whose they were. You knew. He knew ' +
        'you too, from the first day. Above ground they are going back through everything he ever signed, and one of ' +
        'the things he signed was your year at the Institute.',
    },
    {
      when: [
        { k: 'born', color: 'gold' },
        { k: 'not', c: serves('sons') },
      ],
      text: 'They have put a name to Ares at last, and it is Fitchner au Barca, who used to chew grass and lose reports. They killed him for it. The pictures are everywhere. You sat in his classes. Now there are people going back through everything he ever signed, to see which of his students he was fond of, and one of the things he signed was your year at the Institute.',
    },
    {
      when: [{ k: 'born', color: 'gold' }, serves('sons')],
      text: 'Nobody in the cellar is speaking. Fitchner au Barca was Ares, the screens say, and the screens have pictures. Some of the people in this room took his orders for years and never knew whose they were. A few of them look at you: he was a Gold as well. Above ground they are going back through everything he ever signed, and one of the things he signed was your year at the Institute.',
    },
  ],
  choices: [
    {
      label: 'Get to the Institute’s records before they do',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 10,
          pass: [exposure(-10), morale(3)],
          fail: [exposure(8)],
          passText:
            'Your page is there, in his bad handwriting: "Dull. Eats a lot. No trouble." You leave it exactly where it is.',
          failText: 'The page is gone, and the clerk remembers who came asking for it.',
        },
      ],
    },
    {
      label: 'Be the first to curse his name',
      effects: [exposure(-9), morale(-10), TRUST_DOWN],
      resultText:
        'You do it well. They clap you on the back. He would have said it was the only sensible thing to do, and you ' +
        'would have liked to hear him say it.',
    },
    {
      label: 'Find out where they put him, and go there at night',
      tags: ['redInstinct'],
      effects: [exposure(8), morale(8), TRUST_UP],
      resultText:
        'It is a ditch behind a barracks. Somebody has been there before you, and has left a stalk of grass. You stay ' +
        'as long as you dare.',
    },
  ],
};

const helm: EventDef = {
  ...base,
  id: 'a3.books.helm',
  cast: { ares: SEVRO },
  conditions: [SWORN, beatWrote('ares', 'succession', 'npc_sevro')],
  title: 'The helm',
  text:
    'The note is folded inside your clean shirts, and it smells of wet dog. Fitchner’s child has put on the helm. The ' +
    'Sons answer to {ares.name} now, out of your own year, who bit people. "Heard you got fancy," says the note. "Good. ' +
    'Stay fancy. I need to know who’s guarding the grain barges and I need to know Thursday." There is no name on it. ' +
    'There is a drawing, which leaves no doubt.',
  variants: [
    {
      when: [serves('sons')],
      text:
        'The new Ares comes down the cellar steps backwards, dragging a crate. It is {ares.name}, out of your own year ' +
        'at the Institute, with a father’s helm tied to a belt by a bit of string. "It’s too big," says ' +
        '{ares.firstName}. "Don’t say anything." The old hands look at you, to see how you take it. In the crate are ' +
        'the plans of the grain barges, and somebody has to find out who is guarding them.',
    },
  ],
  choices: [
    {
      label: 'Find out about the barges, and send it by Thursday',
      effects: [
        {
          k: 'roll',
          stat: 'cunning',
          dc: 9,
          pass: [TRUST_UP, opinion('ares', 15), morale(5)],
          fail: [exposure(8), opinion('ares', 5)],
          passText:
            'Two barges go missing on the river. A township eats white bread, and {ares.firstName} sends you a crust.',
          failText: 'You ask one captain too many, and he asks you what a Gold wants with a grain barge.',
        },
      ],
    },
    {
      label: 'Tell {ares.firstName} to keep away from you for a while',
      effects: [exposure(-10), opinion('ares', -10), TRUST_DOWN],
      resultText: 'The answer is one word long, and it is a rude one. After that nobody puts anything in your shirts.',
    },
    {
      label: 'Say you are sorry about Fitchner',
      tags: ['redInstinct'],
      effects: [exposure(5), morale(8), opinion('ares', 20)],
      resultText:
        'Nothing comes back for a week. Then there is a stalk of grass, folded in paper, and nothing written on the paper.',
    },
  ],
};

export const act3Books: readonly EventDef[] = [triumph, unmasked, helm];
