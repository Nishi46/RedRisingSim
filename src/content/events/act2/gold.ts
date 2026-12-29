import { TREASON_FLAG } from '../../../sim/constants';
import type { Condition } from '../../../sim/events/dsl';
import type { Verdict } from '../gold';

// Act 2's shared cards for the heir (docs/GOLD_STORY.md, ticket G.2). The Red hides a body; the heir has the blood and
// the manners, and hides what they have done, or what they think. So a wrong fork is nothing here, and a kind word to a
// servant is still a risk. Cards not listed are open to all as they stand.

const guilty: Condition = { k: 'flag', flag: TREASON_FLAG };

export const act2Verdicts: Readonly<Record<string, Verdict>> = {
  // The premise is not having been brought up a Gold.
  'a2.custom.gold_slang': 'red only',
  'a2.custom.family_crest': 'red only',
  // The Carver's work, a song from childhood, a letter from a mother in the mine, being thought dead there.
  'a2.rivals.wound_tended': 'red only',
  'a2.rivals.forbidden_song': 'red only',
  'a2.world.lykos_letter': 'red only',
  'a2.memory.question_from_lykos': 'red only',
  'a2.memory.they_still_talk': 'red only',

  'a2.train.duel_lesson': {
    choices: {
      1: {
        fail: '{opponent.firstName} had the same lessons you had, and listened to them. Your ribs know it.',
      },
      2: {
        fail: 'Your bow is a beat late. You were watching a Brown rake the blood out of the sand, and someone at the edge laughs.',
      },
      3: {
        label: 'Stop when {opponent.firstName} is down, and offer a hand up',
        result:
          'There is no rule against it. There is no word for it either. {opponent.firstName} takes the hand, and looks angrier than if you had used the blade. The arms master watches you a long time.',
      },
    },
  },
  'a2.train.starvation_march': {
    text: 'Three days across the highlands with no rations, to teach the class what hunger is. Your classmates complain by the first noon. You have never missed a meal in your life. You have seen the figures for people who have: your family enters them in a column, once a quarter.',
    variants: [
      {
        text: 'They take the food out of your packs at the gate, and point at the hills. Three days, the Proctors say. By noon you are thinking about bread, and by dark you are thinking about nothing else. In the quota books at home, short rations last a quarter. It takes up one line.',
      },
    ],
    choices: {
      1: {
        result:
          'You finish near the front. On the second night you stopped being hungry, and that frightened you more than the hunger had.',
      },
      2: {
        label: 'Ask the Brown carrying the Proctors’ lunch what can be eaten up here',
        result:
          'She shows you a root, and a kind of beetle. You eat better than anybody. Two classmates saw you thank her, and do not look away for a long time.',
      },
    },
  },
  'a2.train.wild_horse': {
    keep: [2],
    variants: [
      {
        text: 'The herd has been driven down off the hills, and every student draws one and has a week to ride it. You draw a grey with old scars across its chest. Three riders have tried it before you, and it threw them all. The horse you learned on was fourteen years old, and stopped for flowers.',
      },
    ],
    choices: {
      2: {
        label: 'Ride it the way you were taught',
        pass: 'The right voice, the right hand on the neck, as they showed you at home. You ride out with the others.',
        fail: 'You do everything that you were taught. Nobody ever taught it to the grey.',
      },
      3: {
        label: 'Hum to it, the tune your nurse used to hum over the mending',
        result:
          'The grey settles. So do you, for the first time in weeks. A Proctor riding past slows down to listen. It is not a tune that Golds have.',
      },
    },
  },
  'a2.train.stolen_ration': {
    choices: {
      3: {
        label: 'Let it go: you have read what short rations do',
        result:
          '"I know what it does to people," you say, before you can stop yourself. "I have seen the tables." {thief.firstName} looks at you strangely.',
      },
    },
  },
  'a2.custom.feast': {
    text: 'The Proctors feast the class. Seven forks, a bird stuffed inside a bird, wine the colour of old blood. You have sat at tables like this one since you were tall enough to see over them. It is the first time that you have counted the people standing behind the chairs.',
    variants: [
      {
        when: [{ k: 'player', field: 'health', op: '<', v: 45 }],
        text: 'The smell reaches you on the stair, and your knees nearly go. You have not been well, and you have not been fed, and here on Olympus the Proctors have laid out a bird stuffed inside a bird, and wine the colour of old blood. The others sit down as if it were any supper. The Brown who holds your chair is thinner than you are.',
      },
      {
        when: [{ k: 'flag', flag: 'a2.beat5' }],
        text: 'A few weeks ago there were people in this hall who would have fought you for a boiled root. Now the Proctors have them up to Olympus for a feast, a bird stuffed inside a bird, and the siege is something to tell stories about. Everyone has remembered their manners, and so have you. You cannot stop working out how many rations there are on the table.',
      },
    ],
    choices: {
      1: {
        label: 'Be the guest you were brought up to be',
        pass: 'You are charming to both sides of you, and afterwards nobody can remember a thing you said.',
        fail: 'Somebody drinks to the mines, for a joke, and you are slow to lift your glass. A Proctor raises an eyebrow and makes a note.',
      },
      2: {
        label: 'Eat what you need, and slip the rest to the Brown behind your chair',
        result:
          'You eat better than you have in a year. So, for once, does somebody else. The girl across the table stops eating to watch you.',
      },
    },
  },
  'a2.rivals.challenge': {
    choices: {
      3: {
        label: 'Win it, and refuse to finish it',
        result:
          '{rival.firstName} is on the ground, waiting for it. You throw down the blade and go back to your supper. Nobody calls it mercy. They have a worse word, and they use it for a week.',
      },
    },
  },
  'a2.rivals.fireside_secret': {
    choices: {
      1: {
        label: 'Give a true one: what you did, and never told your family',
        requires: [guilty],
        result:
          'You never say the word treason. You say enough. {friend.firstName} is quiet a long time, then puts another log on the fire.',
      },
    },
  },
  'a2.world.house_gifts': {
    text: 'A ship of House Bellona drops crates for {heir.name}: furs, wine, honeyed figs. {heir.firstName} is generous with them, and holds out a box to you. Everyone at the table knows whose oath your family swore, and that it was not to Bellona.',
    variants: [
      {
        text: 'The ship is in Bellona colours, and it does not even land. It leaves crates in the yard for {heir.name}, with furs in them, and wine, and figs in honey. {heir.firstName} opens everything at once and gives it away with both hands. One of the boxes is being held out to you. Your family is sworn to Augustus, who would not care to hear about the figs.',
      },
    ],
    choices: {
      1: {
        fail: 'You thank {heir.firstName} too much, as people do who owe money. Somebody remembers that your family does, and that it also owes an oath.',
      },
      3: {
        label: 'Take the box, and leave it open in the kitchen',
        result:
          'The figs are gone by morning, and the scullions have sticky hands. {heir.firstName} hears where the present went, and frowns, puzzled.',
        effects: [
          { k: 'player', field: 'exposure', d: 5 },
          { k: 'player', field: 'morale', d: 4 },
          { k: 'opinion', role: 'heir', d: -5 },
        ],
      },
    },
  },
  'a2.world.war_news': {
    keep: [1],
    variants: [
      {
        when: [{ k: 'flag', flag: 'a2.beat5' }],
        text: 'After the siege, half the class thinks it knows what the word means. Then a Proctor reads out the dispatches, and it is the real thing: great houses at war, with fleets, and their sons and daughters asleep in the same halls here. By supper they have sorted themselves by family, down both sides of the room. Your family gave its oath before you were born. Everyone is waiting to see if you will go and sit with it.',
      },
    ],
    choices: { 1: { fail: 'You get a famous battle wrong, and your neighbour’s great-uncle died in it.' } },
  },
  'a2.world.lie_broadcast': {
    choices: {
      2: {
        result:
          'Outside, the stars are where they always were. Nobody has lied to you about them. You knew the rest already, and you had not said anything either.',
      },
    },
  },
  'a2.world.sponsor_test': {
    text: 'An envoy of House Augustus comes to watch the class, looking for students worth a patron’s name after the year. Your family is sworn to the house already, and in its debt. Today she is watching you, as one looks over a thing that was left as security.',
    variants: [
      {
        text: 'There is a stranger on the wall this morning, in the colours of House Augustus, with a glass of something hot. She has come to see who in the class might be worth a patron’s name. She greeted you by yours. She knows your family, and to the nearest hundred what it owes. Now she has settled her elbows on the stone, to see what the house has been lending money to.',
      },
    ],
    choices: {
      2: { fail: 'She asks after the quota books. Your answer is quick, and clever, and not what she asked.' },
    },
  },
  'a2.suspicion.proctor_question': {
    text: '{proctor.name} falls into step beside you. "Your people keep the books for Lykos, don’t they? You will have been down there. Did you talk to anybody?" The questions are friendly. The eyes are not.',
    variants: [
      {
        text: 'You had thought you were alone on the wall. "I am trying to picture it," says {proctor.name}, leaning beside you. "A house that counts helium. Who taught you to add? Did they ever let you see the mine?" It is said the way one passes the time. {proctor.firstName} is watching your mouth.',
      },
    ],
    choices: {
      1: {
        label: 'Answer it all, calm and bored',
        pass: '{proctor.firstName} loses interest halfway through the double entries.',
        fail: 'You say that you hardly noticed the Reds. Nobody had asked about the Reds. {proctor.firstName} smiles.',
      },
    },
  },
  'a2.suspicion.other_house_rumour': {
    text: 'A captured scout tells you what they say in the house of {leader.name}: that somebody in yours is soft on Reds, and worse than soft, and writes to people nobody should write to. {leader.firstName} is telling it to anyone who will listen.',
    variants: [
      {
        text: 'The scout you caught is happy to talk, and what he talks about is you. Not by name. {leader.name} has been telling the other house that yours has a traitor in it, of good family, who weeps over miners. {leader.firstName} tells it at supper, he says. It gets a laugh every time.',
      },
    ],
    choices: {
      1: {
        pass: 'You beat {leader.firstName} in front of both houses. Nobody who hits like that is weeping over anyone, they say.',
      },
    },
  },
  'a2.suspicion.feral_guess': {
    conditions: [guilty],
    text: '{oddity.name} drops out of a tree in front of you, the way he does. "When a servant drops a plate, the others look at the plate. You look at the servant." He sniffs. "You’ve done something. It’s all over you."',
  },
  'a2.keeper.price': {
    text: '{keeper.name} knows what you have done, and has not told anyone yet. "Yet" hangs in the air between you. {keeper.firstName} is waiting to see what you will offer.',
    variants: [
      {
        text: 'You have begun to notice how often {keeper.name} is in the room. {keeper.firstName} knows what you did. Nobody else has been told, so far, and it is the "so far" that has come to stand between you. Today {keeper.firstName} shuts the door and waits, like somebody at a market stall.',
      },
    ],
    choices: {
      3: {
        label: 'Win {keeper.firstName} over honestly: tell what you saw at Lykos',
        pass: '{keeper.firstName} listens to all of it, and at the end has nothing clever to say.',
      },
    },
  },

  'a2.memory.drainage_gang': {
    text: 'The spring floods have cracked the aqueduct under your castle, and the Proctors have flown in a gang of Reds to dig it clear. One of them is {friend.name} of Lykos, who last saw you in better boots. You both know it. When a Proctor asks the gang whether any student has been down to talk to them, {friend.firstName} answers before anyone else can: "No, my lord. None of them ever look at us."',
    choices: {
      3: {
        label: 'Find {friend.firstName} after dark, and ask how things are at Lykos',
        treason: true,
        result:
          'You had the figures already. {friend.firstName} gives you the names: who has died, who has married, who went up in the lift and did not come back. Nobody has ever told you the truth about Lykos before. Now one more person knows that you asked.',
      },
    },
  },
  'a2.memory.life_for_a_life': {
    choices: {
      2: {
        result:
          'Within a week a whole house is repeating that you are the dullest sort of loyal, like all your family. {spared.firstName} has a gift for it.',
      },
    },
  },
  'a2.memory.square_debt': {
    choices: {
      3: {
        fail: 'You begin to say what you were doing out there, and stop too late. {ally.firstName} goes quiet, and then says: "So it was that." It is not said unkindly. It is said.',
      },
    },
  },
  'a2.memory.someone_asking': {
    text: '{enemy.name} has not forgotten whose word turned the Proctors against them. Now {enemy.firstName} is asking questions in turn: what your house owes, and to whom; what you did on your visits to Lykos; why you are so civil to the servants. Each question is a little closer to the right one.',
  },
  'a2.heads.new_sovereign': {
    text: 'The bells ring until dark. The old Sovereign is dead on Luna, and {sovereign.name} rules in their place. The Proctors stop the war for an hour and line up every student in the valley, enemies shoulder to shoulder, to swear to the new name. Some of the students beside you are weeping. It has been noticed which ones are not.',
    choices: {
      1: {
        fail: 'You begin a line too early, alone, and have to wait in the quiet for everyone else to reach you. People wonder why you were in such a hurry.',
      },
      3: {
        label: 'Do not weep, and do not pretend to',
        result:
          'You keep thinking that somebody has to pay for the flowers, and which column it will come out of. You keep your head bowed so that nobody can see your face. Somebody wonders why you are hiding it.',
      },
    },
  },
  'a2.heads.classmate_crowned': {
    choices: {
      3: {
        label: 'Tell {lord.firstName} what you have seen a signature do',
        result:
          'It comes out before you can make it polite: the list, the rope that goes with it, how little ink it takes. {lord.firstName}, who will be signing things in the morning, listens to all of it. It is only later that you think about what they heard.',
      },
    },
  },
  'a2.heads.new_lord': {
    choices: {
      2: {
        fail: 'The form you used went out of fashion a century ago, with a house that was wiped out for treason. Somebody looks it up.',
      },
      3: {
        result:
          'One of them has the cough that has its own column in your family’s books. You tell him to put the tray down and sit for a moment. He nearly drops it.',
      },
    },
  },
};
