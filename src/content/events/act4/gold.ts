import type { Verdict } from '../gold';

// Act 4's shared cards for the heir (docs/GOLD_STORY.md, ticket G.2). The war needs little changed: a Gold at the head
// of Reds, or among officers they no longer believe, is most of what these cards are about. Cards not listed are open to
// all; some of them have a variant for a Gold, where only the text needed other words.

export const act4Verdicts: Readonly<Record<string, Verdict>> = {
  'a4.rising.looters': {
    choices: {
      1: {
        result: 'Six Reds are flogged on the word of a Gold. Nobody touches a villa for a month. Nobody sings, either.',
      },
    },
  },
  'a4.rising.feud': {
    choices: {
      1: {
        label: 'Read them your own family’s quota books',
        pass: 'The counts were altered every quarter, all in one hand. You know the hand, and you say whose it is. It takes a while to go round. The first person to swear is from Gamma.',
      },
    },
  },
  'a4.gold.pink_message': {
    text: 'The general has sent you a Pink, as one might send a basket of fruit. She fills your glass, and laughs at something you did not say, and bends to your ear. The Sons would like to hear from you, she says. "Any sort of answer. I have to carry something back." Across the room the general is watching to see whether you like your present.',
    variants: [
      {
        text: 'You had not asked for wine, or for company, but the general has sent both, with his compliments. The Pink sits down on the arm of your chair. For the room she says that you have beautiful hands. For you, without moving her lips much, she says that the Sons have heard you are not like the rest. She is to bring back whatever you give her.',
      },
    ],
    choices: {
      1: { treason: true },
      3: {
        result:
          'He is delighted with you. She does not look back when they take her out. She had been told that you were different.',
      },
    },
  },
  'a4.war.front_held_gold': {
    choices: {
      2: {
        result:
          'You come back thinner, with a cough. Nobody asks a Peerless with mud to the thighs what is in the letters from home.',
      },
      3: { treason: true },
    },
  },
  'a4.war.phobos_dark_gold': {
    choices: {
      2: {
        fail: 'You get as far as the Hunter. The man with the notebook asks where your own staff are standing tonight, and you look round to see, and so does he.',
      },
      3: { treason: true },
    },
  },
  'a4.war.sovereign_rising': {
    choices: {
      3: {
        fail: 'You lose the thread, and in your head you can hear your old tutor sighing. They play it back on Luna, for fun.',
      },
    },
  },
  'a4.war.winter_rising': {
    choices: {
      3: {
        fail: 'You were bred for other things. The axe skids on the frozen bark. They carry you home on top of the wood.',
      },
    },
  },
  'a4.war.remembered_well_gold': {
    choices: {
      1: { treason: true },
      2: {
        fail: 'You throw a chair. In the quiet after it {friend.firstName} thanks you, very softly. The door is not thick.',
      },
    },
  },
  'a4.war.remembered_badly_gold': {
    text: 'There is a letter under your plate. It is from {accuser.name}. What you did to {accuser.firstName} is set down in four lines, and all four are accurate. The fifth says that {accuser.firstName} has been asking what else you have done, and for whom. The sixth asks what you think it would be worth to stop asking.',
  },
};
