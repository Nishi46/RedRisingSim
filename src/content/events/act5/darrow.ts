import type { CastRole, Condition, EventDef } from '../../../sim/events/dsl';
import { BLOOD_GRUDGE_TAG } from '../darrow/tags';
import {
  answer,
  close,
  FLED,
  HIDDEN,
  home,
  lastPage,
  MASKED,
  OPEN,
  OPEN_PAGE,
  opinion,
  remember,
  spine,
  told,
} from './red';
import { flag, flagIs, gate, KIN_FLAG, not } from './shared';

// Darrow's own beats (ticket E.2). Ids 'a5.darrow.NN_x' sort before 'a5.spine', so his come first.
// - beat 2: Cassius, if Julian is between them: with the grudge, or still believing the lie at the ford.
// - beat 4 and 6: Eo, if she is alive. She is always cast: d1.eo_lives only says she outlived Act 1.
// - beat 5: her song, if she was hanged for it, has come back with the words wrong. (d1.eo_lost: she never sang it.)

const EO: CastRole = { tags: ['wife'] };
const JULIAN: Condition = flag('d2.julian');
const SHE_SANG: Condition[] = [flag('d1.eo_dead'), not(flag('d1.eo_lost'))];

export const act5Darrow: readonly EventDef[] = [
  {
    ...spine,
    id: 'a5.darrow.02_a_cassius',
    cast: { cassius: { npc: 'npc_cassius', tags: [BLOOD_GRUDGE_TAG] } },
    conditions: [...gate(2), JULIAN],
    title: 'Somebody at the door',
    text:
      'It is a grey coat, and for a second you look for the army behind it. There isn’t one. {cassius.name} has ' +
      'come by himself, with something wrapped in a cloth. He is a little heavier. He still stands in a doorway ' +
      'as if somebody were painting it. "Don’t get up," he says. You weren’t going to. "It is Julian’s birthday," ' +
      'says {cassius.firstName}. "I found that I couldn’t think who else to tell."',
    variants: [
      {
        when: [{ k: 'cast', role: 'cassius', field: 'opinion', op: '<', v: 0 }, not(HIDDEN)],
        text:
          '{cassius.name} unbuckles his blade on your step, and leans it against the wall outside, where you can ' +
          'both see it. Then he comes in. He has something wrapped in a cloth. "I have not forgiven you," he ' +
          'says. "I want that understood." You say that it is. He looks for somewhere to put the thing down. "It ' +
          'is Julian’s birthday," says {cassius.firstName}. "I found that I couldn’t think who else to tell."',
      },
      {
        when: [HIDDEN],
        text:
          'There is a Gold at the pithead, they say, all in grey, who won’t give a reason, and wants a word with ' +
          'somebody off the night shift. Your legs take you up. {cassius.name} has something wrapped in a cloth. ' +
          'He knew you at a hundred yards, by the way you stand. "I haven’t told anyone," he says. "I don’t think ' +
          'I shall. It is Julian’s birthday," says {cassius.firstName}. "I found that I couldn’t think who else ' +
          'to tell."',
      },
    ],
    choices: [
      {
        label: 'Say that you keep that day as well',
        effects: answer(
          'settled',
          'cassius',
          opinion('cassius', 25),
          remember('cassius', 'witnessed', 'you kept Julian’s birthday too, every year'),
          { k: 'chronicle', text: '{cassius.name} and {player.name} kept the birthday of Julian au Bellona together.' },
        ),
        resultText:
          '"I know," he says. "I rather counted on it." He undoes the cloth. It is a cake, and he has plainly ' +
          'made it himself. Neither of you says anything while he cuts it. He cuts it in three.',
      },
      {
        label: 'Ask him what his brother was like',
        effects: answer('settled', 'cassius', opinion('cassius', 20)),
        resultText:
          'He talks for two hours. Julian was late for everything, and cheated at cards, so badly that they used ' +
          'to let him. You had never asked. You had only had the one room, and what happened in it.',
      },
      {
        label: 'Say that you can’t, not today',
        effects: answer('open', 'cassius'),
        resultText:
          'He nods, as if he had walked all this way to see what your answer looked like. He leaves you the ' +
          'cloth. There is a cake in it, and he has plainly made it himself. It is dreadful, and you eat all of ' +
          'it.',
      },
    ],
  },
  {
    ...spine,
    id: 'a5.darrow.02_b_cassius_lie',
    cast: { cassius: { npc: 'npc_cassius', notTags: [BLOOD_GRUDGE_TAG] } },
    conditions: [...gate(2), JULIAN, flag('d2.cassius_lied')],
    title: 'Somebody at the door',
    text:
      '{cassius.name} has found you, which can’t have been easy, and has brought a bottle and two cups. It is his ' +
      'brother’s birthday. "I never did find out who," says {cassius.firstName}. "I used to look at people’s ' +
      'hands." He pours yours first. "Whoever it was must keep a day of his own, I suppose. One that he doesn’t ' +
      'mention." He pushes the cup across to you. "You were good to me about all that. I don’t believe I ever ' +
      'said."',
    choices: [
      {
        label: 'Tell him who',
        effects: answer(
          'settled',
          'cassius',
          { k: 'npcTag', role: 'cassius', tag: BLOOD_GRUDGE_TAG },
          opinion('cassius', -60),
          remember('cassius', 'wronged', 'you killed Julian, and let them thank you for your kindness'),
          { k: 'chronicle', text: '{cassius.name} learned, long after the war, who had killed his brother.' },
        ),
        resultText:
          'He doesn’t spill any. He puts the cork back in the bottle, and gets it crooked, and does it again. ' +
          '"All this time," he says, to the cork. He goes without the cups. You don’t know what that means, and ' +
          'you keep them.',
      },
      {
        label: 'Ask what he would do, if he knew',
        effects: answer('open', 'cassius'),
        resultText:
          'He gives it some thought. "I had it all worked out once," he says. He turns the cup round. "Now I ' +
          'think I should only ask if it was quick." He looks up. You say that you expect it was.',
      },
      {
        label: 'Drink to Julian',
        effects: answer('open', 'cassius', opinion('cassius', 10)),
        resultText:
          'You both say the name. It is very good wine. He falls asleep where he is, with his boots on, as you do ' +
          'at a friend’s, and you sit up, and see to the lamp.',
      },
    ],
  },
  {
    ...spine,
    id: 'a5.darrow.04_a_eo',
    cast: { eo: EO },
    conditions: [...gate(4), not(MASKED)],
    title: 'The face you do',
    text:
      '{eo.name} is standing for the council again. She lost the last time by eleven votes, and knows who they ' +
      'were. She has been up since five with a speech about water, and she reads it to you with her finger on the ' +
      'line. Then she looks over the top of it. "You’re doing the face," says {eo.firstName}. "You did it all ' +
      'through the war. Everybody thought that you were being wise." It is a good speech. It is about twice as ' +
      'long as it should be.',
    variants: [
      {
        when: [{ k: 'remembers', role: 'eo', kinds: ['betrayed', 'wronged'] }, not(HIDDEN)],
        text:
          '{eo.name} came back in the third year, and never said for how long. She has a coat on your nail, and ' +
          'has not forgotten anything. Now she is standing for the council. She has been up since five with a ' +
          'speech about water, and she reads it to you with her finger on the line. "You’re doing the face," says ' +
          '{eo.firstName}. "You did it all through the war. Everybody thought that you were being wise." It is a ' +
          'good speech. It is about twice as long as it should be.',
      },
      {
        when: [HIDDEN],
        text:
          '{eo.name} has got herself taken on at your mine, in the laundry, under somebody’s aunt’s name. In a ' +
          'month she has the laundry asking for soap. Tonight it is a list of what they will do if they don’t get ' +
          'it, and she reads it to you, under the noise of the pumps, with her finger on the line. "You’re doing ' +
          'the face," says {eo.firstName}. "You did it all through the rising. Everybody thought that you were ' +
          'being wise." It is a good list. It is about twice as long as it should be.',
      },
    ],
    choices: [
      {
        label: 'Tell her that it’s too long',
        effects: home('kept', opinion('eo', 5)),
        resultText:
          '"Which part?" she says. You show her. She takes it out, and doesn’t speak to you until supper. At ' +
          'supper she reads you the part that she took out. It was the best part. She waits for you to say so.',
      },
      {
        label: 'Ask if she never wanted something quieter',
        effects: home('kept'),
        resultText:
          '"You did," says {eo.firstName}. "You wanted it for the both of us. I used to lie there and hear you ' +
          'wanting it." She puts her feet in your lap. Then she goes back to the beginning, and reads it louder.',
      },
      {
        label: 'Say that you have had enough of speeches',
        effects: home('apart', opinion('eo', -10)),
        resultText:
          'She isn’t angry. She folds it up, and takes it next door. Through the wall you can hear her begin ' +
          'again, for somebody who laughs in the right places.',
      },
    ],
  },
  {
    ...spine,
    id: 'a5.darrow.04_b_buttons',
    cast: { eo: EO },
    conditions: [...gate(4), MASKED, not(FLED)],
    title: 'Buttons',
    text:
      'There is a woman at your gate with a tray of buttons, and she has sold hardly any, because she keeps ' +
      'telling people what they ought to be paid. It is {eo.name}. You were both sixteen when you were married. ' +
      'There is some grey in her hair, and she has got a voice that carries. You walk all the way down the drive. ' +
      'She looks at the coat first, and then at you. "Buttons," says {eo.firstName}. "Or you can hear the other ' +
      'thing."',
    choices: [
      {
        label: 'Hear the other thing',
        effects: home('kept', opinion('eo', 15)),
        resultText:
          'It takes an hour, and you are wrong on every point, and she has got very good at it. She comes on the ' +
          'first of every month, after that. Your steward tells people that it is a great condescension. He has ' +
          'it the wrong way round.',
      },
      {
        label: 'Buy all of them',
        effects: home('apart'),
        resultText:
          'She counts out your change, down to the smallest coin, into the palm of your glove. "There’s none ' +
          'there that would go with that coat," she says. She has the empty tray under her arm. She doesn’t look ' +
          'back at the bend. You had bet yourself.',
      },
      {
        label: 'Say her name',
        effects: home('apart', opinion('eo', 5)),
        resultText:
          'You say it as you did with the lamp out. She looks down at the tray for a time, and puts two buttons ' +
          'straight. "Oh, I know you’re in there," she says. "I always said so. It’s only that I couldn’t wait ' +
          'about."',
      },
    ],
  },
  {
    ...spine,
    id: 'a5.darrow.05_a_song',
    conditions: [...gate(5), ...SHE_SANG],
    title: 'The one who asks',
    text:
      'There is a girl on the wall outside, about nine, and she is singing. It is Eo’s. It has been to a great ' +
      'many places that she never saw, and come back with a ship in it, and a chorus. Half of the words are ' +
      'wrong. The girl sees you listening. "It’s very old," she tells you. "It’s about a lady who turned into a ' +
      'bird. Did you have it when you were little?"',
    variants: [
      {
        when: [HIDDEN],
        text:
          'The girl who does the lamps is about nine, and she sings to them, under her breath, with one eye on ' +
          'the door. It is Eo’s. It has been to a great many places that she never saw, and come back with a ship ' +
          'in it, and a chorus. Half of the words are wrong. The girl sees you listening. "It’s very old," she ' +
          'whispers. "It’s about a lady who turned into a bird. Did you have it when you were little?"',
      },
      {
        when: [MASKED],
        text:
          'Somebody is singing on your back stairs, where she thinks that nobody goes. She is about nine, and ' +
          'belongs to the cook. It is Eo’s. It has been to a great many places that she never saw, and come back ' +
          'with a ship in it, and a chorus. Half of the words are wrong. The girl sees you, and is too frightened ' +
          'to stop talking. "It’s only old," she says. "It’s about a lady who turned into a bird. Did you have it ' +
          'when you were little?"',
      },
    ],
    choices: [
      told(
        'true',
        'Tell her who sang it first',
        'You tell her. She was small, and she was afraid of moths, and she knew what they would do, and she sang ' +
          'it. The girl thinks for a long time. "I’ll take the bird out, then," she says. After a while you tell ' +
          'her that she can leave the bird.',
      ),
      told(
        'kind',
        'Show her how the tune goes',
        'She has the third line too high. You go through it together until it is right, beating time with one ' +
          'hand. She never asks how you come to know it. "You’re quite good," she says. "You should learn the ' +
          'words."',
      ),
      told(
        'other',
        'Say that it was before your time',
        '"It was before everybody’s," she says, to make you feel better. She sings it again from the start, with ' +
          'the ship and the bird, and you stay for all of it. You had only ever heard it the once, to the end.',
      ),
    ],
  },
  lastPage(
    'a5.darrow.06_a_eo',
    [...OPEN, flagIs(KIN_FLAG, 'kept')],
    {
      ...OPEN_PAGE,
      door: {
        ...OPEN_PAGE.door,
        open: 'All the way back you look out for one person, who might still come.',
        nobody: 'Nobody ever came about it, and you have stopped expecting it.',
      },
      kin: {
        kept: '{eo.firstName} is sitting outside with her shoes off. She has been right about something all day.',
      },
    },
    [
      close(
        'Sit down beside her',
        'She moves up, without looking. You tell her about your day, and she tells you what was wrong with it. It ' +
          'gets dark. After a while she starts to hum something, and stops. "What?" says {eo.firstName}. Nothing, ' +
          'you say. Go on.',
      ),
      close(
        'Ask her to dance',
        '"Here?" says {eo.firstName}. "There’s people." There are, too. By the second turn you are both out of ' +
          'breath. You keep going round in a very small circle. You learned it in a tunnel, and neither of you has ' +
          'ever got used to the room.',
      ),
    ],
    { eo: EO },
  ),
];
