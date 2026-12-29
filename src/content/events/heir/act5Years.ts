import type { CastRole, ChoiceDef, Condition, Effect, EventDef, TextVariant } from '../../../sim/events/dsl';
import { flag, onSide, tag } from '../act4/shared';
import { BUILT_FLAG, DOOR_FLAG, DOOR_TAG, gate, HOME_FLAG, KIN_FLAG, set, TOLD_FLAG } from '../act5/shared';
import { CROSSED_TAG, HEIR_SIBLING_FLAG } from './act4Shared';
import {
  AMONG_REDS,
  answer,
  endIs,
  ending,
  GOLD,
  GUARDED,
  HIDDEN,
  MATCHED,
  ON_LUNA,
  SOCIETY,
  SPINE5,
  TALLY,
} from './act5Where';
import { MATCH_FLAG, NURSE, PARENT, YOUNGER, any, flagIs, not, nurseAtHome, opinion } from './shared';

// The heir's years after the war, second part (ticket E.3): somebody at the door, the quota book, your own people, and
// the child who asks. The versions of a beat are lettered in the order they are tried.
//
// The recurring things are kept to one card each, so that a game sees each of them once: the sevens on the page for the
// dead, the pencil with your parent, and the ordinary losses with the child.

const RISING = onSide('rising');
/** The match has moved in, more or less, since beat 2. */
const MATCH_STAYS = 'h5.match_stays';

interface Beat {
  when?: Condition[];
  cast?: Record<string, CastRole>;
  title: string;
  text: string;
  variants?: TextVariant[];
  choices: ChoiceDef[];
}
const beat = (n: number, key: string, b: Beat): EventDef => ({
  ...SPINE5,
  id: `h5.spine.0${String(n)}_${key}`,
  ...(b.cast ? { cast: b.cast } : {}),
  conditions: [...gate(n), ...(b.when ?? [])],
  title: b.title,
  text: b.text,
  ...(b.variants ? { variants: b.variants } : {}),
  choices: b.choices,
});

// ---------------------------------------------------------------------------------------------------------------
// Beat 2: somebody at the door

const met =
  (v: 'settled' | 'open', d: number) =>
  (role: string, label: string, text: string, more: Effect[] = []): ChoiceDef =>
    answer(2, DOOR_FLAG, v, label, text, [tag(role, DOOR_TAG), opinion(role, d), ...more]);
const settled = met('settled', 15);
const open = met('open', -5);

const CROSSED: CastRole = { ...YOUNGER, tags: [...(YOUNGER.tags ?? []), CROSSED_TAG] };
const ACROSS: CastRole = { ...YOUNGER, notTags: [CROSSED_TAG] };
/** One of the generated people, whom the books have no plans for, and none of your own. */
const caller = (...remembers: NonNullable<CastRole['remembers']>): CastRole => ({
  closest: true,
  remembers,
  tags: ['filler'],
  notTags: ['filler:rim-kin', 'heir-house', 'carved', 'held-by-the-board'],
  age: [16, 90],
});
const HAD_ARMIES = any(...['stayed', 'spared', 'talked'].map((v) => flagIs(HEIR_SIBLING_FLAG, v)));
const ONLY_THINGS =
  '"It’s only your things," says {sibling.firstName}. "From the nursery. I’ve had them with me for the whole of the war. I ' +
  'don’t know why. I can’t go on having them." It’s raining on the box.';
const TAUGHT = '"You used to tell me how things were done," says {sibling.firstName}. ';

const doors: EventDef[] = [
  beat(2, 'a_crossed', {
    when: [RISING, not(ending('house'))],
    cast: { sibling: CROSSED },
    title: 'Whose turn it was to write',
    text:
      '{sibling.name} is on the step, with a loaf. It’s two years since you saw each other. Nobody decided on it. You had both ' +
      'thought that the other one would write. {sibling.firstName} came over a field to you once, leading a horse, with two ' +
      'armies looking on. They come in, and look at your room, and sit down on the edge of a chair. "I only wanted to ask," ' +
      'says {sibling.firstName}. "Was I right to? Only I gave up rather a lot for it, and you’ve never said."',
    choices: [
      settled(
        'sibling',
        'Say that they were right',
        '"Oh, good," says {sibling.firstName}, and cuts the loaf. It’s two in the morning before either of you looks at the ' +
          'clock. They go to sleep in the chair. They still do it with their fists shut.',
      ),
      settled(
        'sibling',
        'Say that you’ve wondered, too',
        '"Have you?" says {sibling.firstName}, and looks better than they have since they came in. You sit and wonder about it ' +
          'together. It’s quite companionable. It turns out that they baked the loaf themselves, and you both eat it anyhow.',
      ),
      open(
        'sibling',
        'Ask how they’ve been',
        '{sibling.firstName} tells you how they’ve been. It takes about four minutes, and then they put their gloves on. They ' +
          'leave you the loaf. It’s a big one, and by Friday you’ve had to throw out half.',
      ),
    ],
  }),
  beat(2, 'b_across', {
    when: [RISING, not(ending('house'))],
    cast: { sibling: ACROSS },
    title: 'Your things',
    text:
      'It’s {sibling.name}. They’ve knocked, and gone back and stood in the road, where anybody can see them, as one does with ' +
      `the other side. They have a box under one arm, tied up with a bandage. They look at your boots. ${ONLY_THINGS}`,
    variants: [
      {
        when: [HIDDEN],
        text:
          'You’re supposed to be dead, or as good as. It’s {sibling.name}, at the back, after dark, in somebody else’s hat, with a ' +
          'box. "I was going by," says {sibling.firstName}, "and I heard you. You were telling somebody off about a bucket. You ' +
          `do it just as you did at home." They don’t come any nearer. ${ONLY_THINGS}`,
      },
      {
        when: [not(HIDDEN), HAD_ARMIES],
        text:
          'There was a day when you each had an army to stand in front of. This is only a road. {sibling.name} has knocked, and ' +
          'then gone back and stood in the middle of it, where anybody can see them, with a box under one arm. ' +
          ONLY_THINGS,
      },
    ],
    choices: [
      settled(
        'sibling',
        'Take the box, and ask them in',
        'There’s a top, and some lead soldiers, and a tooth. You’re on the floor with it until late. "That’s mine," says ' +
          '{sibling.firstName}, about the tooth. You hold it up to the lamp. It is.',
      ),
      settled(
        'sibling',
        'Remark on the rain',
        '{sibling.firstName} says that it’s good for the beans. You do an hour of it, with the door open. In the spring they come ' +
          'again, to talk about the drought. They’ve still got the box. Neither of you brings it up.',
      ),
      open(
        'sibling',
        'Say that you don’t want them',
        '"No," says {sibling.firstName}. They put the box down, quite gently, and go. It’s there all night. In the morning ' +
          'somebody has taken it in, and there’s a child up the road with a top.',
      ),
    ],
  }),
  beat(2, 'c_beside', {
    when: [GOLD, any(ending('servant'), ending('traitor'), ending('free'))],
    cast: { sibling: YOUNGER },
    title: 'If you were sure',
    text:
      `{sibling.name} came to dinner, and has stayed on after the others have got their coats. They’ve done well. There’s a good ` +
      `deal of ribbon. They have been moving the salt about. ${TAUGHT}"I’ve gone on doing them. I do them just as you said. ` +
      'People tell me how like you I am." They put the salt back where it was, and turn it, so that the spoon is the right way ' +
      'round. "I’d like to know if you were sure," says {sibling.firstName}.',
    variants: [
      {
        when: [TALLY],
        text:
          'The next in the queue is {sibling.name}. They’ve come a long way for it, and have been waiting since seven, and have a ' +
          `number, like everybody else. They sit down across from you, and look at the shelves. ${TAUGHT}"I’ve gone on doing ` +
          'them. I did them just as you said. I’d like to know if you were sure." There are nine Reds on the bench behind them. ' +
          'They have all stopped talking, so as not to miss it.',
      },
      {
        when: [ending('traitor')],
        text:
          'Nobody has come up your path in a year. {sibling.name} does it at noon, in full view, with their ribbons on. They look ' +
          `you in the face, and that’s how you find out what it has been like. ${TAUGHT}"I’ve gone on doing them. And then you ` +
          'went and moved a line." They haven’t sat down. "I’d like to know when it was that you were sure," says ' +
          '{sibling.firstName}. "Was it before? Or only then?"',
      },
    ],
    choices: [
      settled(
        'sibling',
        'Say that you never were',
        '{sibling.firstName} nods for some time. "I did wonder," they say. "You used to blot." Then they ask if there’s anything ' +
          'to eat. It’s the first thing they’ve asked you for since they were about fifteen.',
      ),
      settled(
        'sibling',
        'Ask them what it is that they’ve done',
        'They tell you. They’ve got it in order. It takes a long time, and neither of you says anything of any use. At the end ' +
          '{sibling.firstName} takes off one of the ribbons, and looks for somewhere to put it.',
      ),
      open(
        'sibling',
        'Say that somebody had to be',
        '"Yes," says {sibling.firstName}. "That’s just how you used to say it." They thank you. They always had nice manners. ' +
          'They’re half way down the path when they turn round, and you stand up. It’s only that they’ve left a glove.',
      ),
    ],
  }),
  beat(2, 'd_match', {
    when: [not(flagIs(MATCH_FLAG, 'refused'))],
    cast: { match: MATCHED },
    title: 'Eleven spoons',
    text:
      '{match.name} has come to see you, in a hat, with a flat box. You were promised to each other, before the war and some way ' +
      'into it, and nobody has ever written to say that you aren’t. "They’re spoons," says {match.firstName}. "They came from ' +
      'your side. I’ve counted them every new year. I thought that either I ought to bring them back, or." ' +
      '{match.firstName} opens the box, so as to be looking at something. There are eleven. "I know," says {match.firstName}.',
    variants: [
      {
        when: [flagIs(MATCH_FLAG, 'married'), RISING],
        text:
          'You’re married to {match.name}. It hadn’t come up. "A widow’s name can be cleared," says {match.firstName}, in a hat, ' +
          'with a flat box, "so I’ve been yours for two years. It’s very restful. One is sent such a lot of ham." They have ' +
          'spoons in the box, from the wedding. There are eleven. "Only then I met somebody who had seen you," says ' +
          '{match.firstName}, "and they said that you looked tired."',
      },
      {
        when: [flagIs(MATCH_FLAG, 'married'), GOLD],
        text:
          'You’re married to {match.name}. It hadn’t come up. {match.firstName} has two trunks with them, and a hat on, and a flat ' +
          'box of spoons from the wedding. "I went to my cousin’s, for the war," says {match.firstName}. "And then I was there ' +
          'for the end of it. And on Tuesday I was having an egg, and it struck me that nobody had ever told me to stay." They ' +
          'count the spoons, so as to be looking at something. There are eleven.',
      },
    ],
    choices: [
      settled(
        'match',
        'Put the kettle on',
        '{match.firstName} has views on your kettle. The hat comes off at about nine. Nobody has arranged any of it this time, and ' +
          'neither of you knows how one goes on, and you both keep getting up to fetch the same cup.',
        [set(MATCH_STAYS)],
      ),
      settled(
        'match',
        'Say goodbye to them properly',
        'It takes an hour. Nobody had ever said it to either of you in words. You shake hands, and then that seems silly. You get ' +
          'a card every new year, with a great deal in it about the garden.',
      ),
      open(
        'match',
        'Say that you thought they would be better off',
        '"Yes," says {match.firstName}. "Everybody thought that." They’re quite nice about it. They ask you the way back, and you ' +
          'tell them, and an hour later you see that you’ve said left for right.',
      ),
    ],
  }),
  beat(2, 'e_owed', {
    when: [not(GUARDED)],
    cast: { caller: caller('saved', 'spared', 'owed') },
    title: 'A goose',
    text:
      'You don’t know {caller.name} at first. "You don’t remember it, do you?" says {caller.firstName}, delighted. "I’ve told it ' +
      'so often that I thought you’d be bound to." And they tell you, there on the step, with both hands. You do remember. It ' +
      'was you. But you’re a good deal braver in it, and it isn’t raining, and at the end you say something. "So I’ve brought ' +
      'you this," says {caller.firstName}. It’s a goose. It is alive, and doesn’t think much of you.',
    choices: [
      settled(
        'caller',
        'Take the goose',
        'It bites you, and then it lives with you. {caller.firstName} stays to supper, and tells it again, and this time you throw ' +
          'somebody through a window. You ask if that could be left in.',
      ),
      settled(
        'caller',
        'Say how it really went',
        '"No," says {caller.firstName}, kindly. "You’ll have forgotten." They pat your arm. You have the goose for years. It ' +
          'follows you about, and people who’ve heard the story stop, and nod to it.',
      ),
      open(
        'caller',
        'Say that they must want somebody else',
        '{caller.firstName} looks at you for a bit. "I must do," they say. "Mine would have been pleased." They take the goose ' +
          'away under one arm. You can hear it complaining about you as far as the corner.',
      ),
    ],
  }),
  beat(2, 'f_wronged', {
    when: [not(GUARDED)],
    cast: { caller: caller('betrayed', 'wronged') },
    title: 'In a minute',
    text:
      '{caller.name} has been sitting on your step since before it was light. It isn’t a visit, they say. They’ve thought for ' +
      'years about what they would do when they found you, and they had it all quite clear. Only they’ve come a long way, and ' +
      'it’s the first time they have sat down. "I’m going to get up in a minute," says {caller.firstName}. "And then I’ll do ' +
      'it." You know who they are, and what you did. You’ve never had to look that one up.',
    choices: [
      settled(
        'caller',
        'Sit down next to them',
        'You’re there for most of the day. At some point you say it, and {caller.firstName} says, "Yes, you did," as if you had ' +
          'found something you’d both been looking for. They’re stiff when they get up. You give them an arm.',
      ),
      open(
        'caller',
        'Bring them something hot',
        'They drink it, and are furious. "Now I’ll have to come again," says {caller.firstName}, and gives you the cup. You’ve left ' +
          'a lamp on the step most nights since. It uses a good deal of oil.',
      ),
      open(
        'caller',
        'Shut the door',
        'You stand behind it. After a time you hear them get up. Nothing is broken. In the morning there’s one place on the step ' +
          'where the frost hasn’t taken, and another, close up against the door.',
      ),
    ],
  }),
  beat(2, 'g_saw', {
    when: [not(GUARDED)],
    cast: { caller: caller('witnessed') },
    title: 'The right size',
    text:
      '{caller.name} saw you do something once. They tell you that on the step, before they tell you what they’re called. "I’ve ' +
      'never said a word to anybody," says {caller.firstName}. "Then I had a birthday, and I thought, well, what if I don’t? ' +
      'Then nobody will have seen it." They’ve brought paper. They’d like to know if you want it written down, and which way, ' +
      'and whether you’d mind if they came in, as it’s their knees.',
    choices: [
      settled(
        'caller',
        'Ask what it was that they saw',
        'They tell you. It’s quite small. You’d hardly have known that it was you, but for the shoes. {caller.firstName} looks at ' +
          'the paper. "I’d got it rather bigger," they say. "I think I’ll do it that size."',
      ),
      settled(
        'caller',
        'Say that they can tell it when you’re dead',
        '"When will that be?" says {caller.firstName}. You say that you’ll let them know, and they write that down as well. They ' +
          'come every year after that, with a cake, to see how you’re getting on.',
      ),
      open(
        'caller',
        'Ask them not to',
        '"Oh," says {caller.firstName}. "I thought that you’d be pleased." They put away the paper. They will tell somebody on the ' +
          'way home, you can see that, and will get one thing in it wrong.',
      ),
    ],
  }),
  beat(2, 'h_stairs', {
    when: [GUARDED],
    title: 'The other side of the chair',
    text:
      'There’s a knock on your door, which is odd, as it locks from their side. It’s the Gray who does the mornings. It’s their ' +
      'last one. They’ve been two years on your stairs, and are going home to grow beans, and they’ve got as far as this and ' +
      'don’t know what comes next. "I’m not to shake your hand," says the Gray. "It’s in the orders." The chair’s standing on ' +
      'the landing behind them, with nobody in it.',
    choices: [
      answer(
        2,
        DOOR_FLAG,
        'nobody',
        'Ask what sort of beans',
        'Runners. You have the whole of it, with the sticks. It’s an hour, and you’ve both forgotten to sit down. In August a sack ' +
          'comes up the stairs. It has been searched, and somebody has taken out the best ones.',
      ),
      answer(
        2,
        DOOR_FLAG,
        'nobody',
        'Shut the door, so that they needn’t',
        'They stand there. Then you hear them move the chair, a foot or so, to where one gets the sun. The new one never finds out ' +
          'who put it there, and moves it back.',
      ),
    ],
  }),
  beat(2, 'i_refused', {
    when: [not(GUARDED)],
    cast: { match: MATCHED },
    title: 'Quite right',
    text:
      'You once told {match.name} no, when it had all been arranged. They’ve come to tell you that you were quite right. "I’ve ' +
      'thought about it a good deal," says {match.firstName}, "and I wanted to say so, and then I can stop." They’ve taken one ' +
      'glove off, to say it. They look about them, at how you live. "Though I’d have had that gutter seen to," says ' +
      '{match.firstName}.',
    choices: [
      settled(
        'match',
        'Ask them to stay to tea',
        'There isn’t a cake. By the second cup you’re both laughing so much, over the sugar tongs, that somebody next door knocks ' +
          'on the wall. It’s rather a pity, really, and neither of you says so.',
      ),
      open(
        'match',
        'Thank them for coming',
        '"Not at all," says {match.firstName}, and does up the glove. You watch them down the road. You have the gutter seen to ' +
          'that same week. They don’t come by again, and it’s a very good gutter.',
      ),
    ],
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 3: the quota book, and enough for one thing

const built = (v: 'school' | 'names' | 'machine' | 'bread', label: string, text: string): ChoiceDef =>
  answer(3, BUILT_FLAG, v, label, text);

const places: EventDef[] = [
  beat(3, 'a_meeting', {
    when: [any(AMONG_REDS, TALLY)],
    title: 'Whose is it?',
    text:
      'There’s a town meeting, and the quota book is on the table. It came with the last load from the old office: Lykos, forty ' +
      'years, and nearly all of it in your family’s hand. A dealer on Luna will give a winter’s flour for it, as a curiosity. ' +
      'The teacher wants it, since it’s the only book that they’ve got. An old Red wants the names out of it. They’ve been ' +
      'shouting since six. Then somebody says, "Whose is it, properly?" and they all turn round.',
    variants: [
      {
        when: [flagIs(HOME_FLAG, 'away')],
        text:
          'There’s a meeting, and there’s a quota book on the table. It came up the coast in a load of old paper, and it’s Lykos, ' +
          'forty years of it. A dealer on Luna will give a winter’s flour for it, as a curiosity. The teacher wants it, since it’s ' +
          'the only book that they’ve got. An old Red wants the names out of it. They have been shouting since six. "Can anybody ' +
          'so much as read it?" says somebody. It’s some time before you see that you’ve put your hand up.',
      },
      {
        when: [TALLY],
        text:
          'There’s a meeting at the tally office, and they’ve had to send out for chairs. It’s about the book. A dealer on Luna will ' +
          'give a winter’s flour for it, as a curiosity. The teacher wants it for the school, since there isn’t another. An old ' +
          'Red wants the names out of it, and up on a wall. They’ve been shouting since six. Then somebody says, "Ask the one who ' +
          'reads it," and they all turn round.',
      },
    ],
    choices: [
      built(
        'school',
        'Give it to the teacher',
        'The children learn their letters off it. They do the capitals first. For a whole year there are people of seven going ' +
          'about who can’t spell "cat", and can spell "arrears".',
      ),
      built(
        'names',
        'Let them have the names',
        'It takes all winter to read them out, and a wall to put them on. People come along it with one hand out, feeling for ' +
          'somebody. A small girl finds her own name there, and has to be told that it’s another one.',
      ),
      built(
        'bread',
        'Sell it, and get the flour in',
        'The dealer wraps it in tissue. It’s on a stand in somebody’s hall, open at a page that they thought was pretty. By March ' +
          'there are fourteen people in your road who wouldn’t have been.',
      ),
      built(
        'machine',
        'Say that the old scales still work, and so does the book',
        'They get the weighing machine going, and you show them the columns. It’s perfectly fair. By spring nobody’s loaf is out by ' +
          'a crumb, and people have stopped talking in the queue.',
      ),
    ],
  }),
  beat(3, 'b_pulp', {
    when: [SOCIETY],
    title: 'By the hundredweight',
    text:
      'It’s all to be done on cards, from now on. The old quota books are to go for pulp, at so much the hundredweight. Your ' +
      'family’s have been put out ready in the hall, with string round: Lykos, forty years. The carter has come for them, and ' +
      'is having a cup of tea, and says that there’s no hurry. With what they’ll fetch, and what you’ve put by, there’d be ' +
      'enough to do one thing. You hadn’t known that you were going to do a thing.',
    choices: [
      built(
        'school',
        'Keep one back, and start a school for the lowColors’ children',
        'One has to call it something else on the form. It’s down as a wash house. Twenty-two of them come, and are taught to read, ' +
          'by an old Brown, out of the only book there is. They do also wash.',
      ),
      built(
        'names',
        'Cut the string, and copy out the names first',
        'It comes to nine notebooks. You couldn’t say what they’re for. They go on the shelf where the big ones were, and take up ' +
          'hardly any room. Some evenings you get one down, and read a page of it aloud.',
      ),
      built(
        'bread',
        'Put it all into bread for one mine, and call it a mistake',
        'It’s a mistake of four hundred loaves a week. It takes them three years to find. You get a very stiff letter about it, ' +
          'and you’ve kept that. It’s in with your medals.',
      ),
      built(
        'machine',
        'Have the old adding machine mended, and carry on',
        'It’s brass, and was your grandparent’s. Somebody comes for a week, with oil. Now it runs all day in the next room, and ' +
          'rings at every hundred, and you’d never know that there had been a war.',
      ),
    ],
  }),
  beat(3, 'c_lot_forty', {
    when: [ON_LUNA],
    title: 'Lot forty',
    text:
      'There’s a sale, and everybody from Mars has come, to look at each other’s chairs. Lot forty is a quota book. "Lykos," says ' +
      'the card. "Forty years. Several hands. Decorative." You know all of the hands. Somebody behind you thinks that it would ' +
      'cut up nicely for lampshades. There’s some money that you had put by, to do some good with, and it’s about that much. ' +
      'Then the auctioneer says your name. You’ve got your arm in the air.',
    choices: [
      built(
        'names',
        'Keep it there, and have the names out of the book',
        'You write them on cards, one to a card, and put them up round the walls of your room. It takes two years. Visitors think ' +
          'that it’s a game, and ask you how one wins.',
      ),
      built(
        'machine',
        'Keep it there, and carry the book on from where it stopped',
        'You rule a line under Lykos, and begin again: coal, lamp, bread. You’ve bought the little adding machine that goes with ' +
          'it. It comes out every quarter, to the crumb, and you sign it, and turn it round.',
      ),
      built(
        'school',
        'Put it down, and give the money to the school',
        'It’s in a cellar, for the children who came on the ships. They learn geography from an old map of home. You go in on ' +
          'Thursdays, and tell them which parts are sea.',
      ),
      built(
        'bread',
        'Put it down, and pay for the soup kitchen',
        'It’s for the Browns who came on the same ships as you, and weren’t given rooms. It does them three winters. One of them ' +
          'used to wait at your table, and still looks to see if you’ve finished.',
      ),
    ],
  }),
  beat(3, 'd_in_the_wash', {
    when: [any(HIDDEN, GUARDED)],
    title: 'In with the tablecloths',
    text:
      'It was in with the tablecloths. Somebody at the tally office had been using it to prop a door, and it got bundled up, and ' +
      'has come to be washed: Lykos, forty years, in your family’s hand. They’ve put it on the ironing table, and are standing ' +
      'round it with their arms wet. None of them can read it, and they all know what it is. "Well," says the forewoman, "it’d ' +
      'burn. Or it’d sell. Or somebody could tell us what it says." She doesn’t look at you.',
    variants: [
      {
        when: [HIDDEN, flagIs(HOME_FLAG, 'away')],
        text:
          'It came with the salt. They’ve been selling off a tally office, for paper to wrap fish in, and this one is still in its ' +
          'covers: Lykos, forty years, in your family’s hand. They have put it down on the nets, and are standing round it. None ' +
          'of them can read it, and they all know what it is. "Well," says the one whose boat it is, "it’d burn. Or it’d sell. ' +
          'Or somebody could tell us what it says." They’re all looking at the sea.',
      },
      {
        when: [GUARDED],
        text:
          'It was under the floor of the linen cupboard. You had gone in after a mouse. It’s the house’s own copy: Lykos, forty ' +
          'years, several hands, and the last of the hands is yours. You’ve got it open on the bed when the Gray comes in with ' +
          'the coal. The Gray looks at it, and then shuts the door, from the inside. "My mum’s lot were from there," says the ' +
          'Gray. "It’d burn. Or it’d sell. Or you could tell me what it says."',
      },
    ],
    choices: [
      built(
        'school',
        'Offer to teach them to read it',
        'You do it at night, with the shutters closed. By the next winter there’s one who can, and is showing two more. "Is that all ' +
          'it is?" they say. They’re very angry that nobody had told them.',
      ),
      built(
        'names',
        'Read them the names',
        'It takes until the spring, at an hour a night. Somebody has begun to sew them, very small, on the insides of hems. They go ' +
          'out with the wash, all over Mars, on other people’s tablecloths.',
      ),
      built(
        'bread',
        'Say that it ought to be sold',
        'It fetches more than you’d have thought. There’s meat twice a week until the summer, and white bread. Nobody says where it ' +
          'came from. "Pass the book," they say, when they want the gravy.',
      ),
      built(
        'machine',
        'Say that the covers are good thick board, and the mangle knocks',
        'It has knocked since before the war. Two thicknesses of Lykos go in behind the roller, and it runs like silk. The pages ' +
          'light the fire until June. You do the lighting. You don’t read them first.',
      ),
    ],
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 4: your own people

const kin = (v: 'kept' | 'apart' | 'none', label: string, text: string, role?: string): ChoiceDef =>
  answer(4, KIN_FLAG, v, label, text, role ? [opinion(role, v === 'kept' ? 15 : -10)] : []);
const NOT_AWAY = not(flagIs(HOME_FLAG, 'away'));

const MARKS_END = 'You’re the only one left who would know whose they were.';
const FORM =
  'There is somebody. They’ve no family whatever, and a laugh that can be heard through two doors. There’s a form for it, and ' +
  'under "family" there is room for one name.';

const homes: EventDef[] = [
  beat(4, 'a_spectacles', {
    when: [ending('house'), any(GOLD, GUARDED), NOT_AWAY],
    cast: { parent: { ...PARENT, notTags: ['family-renounced'] } },
    title: 'Young eyes',
    text:
      '{parent.name} still does the household figures, after breakfast. You found out by accident that they can’t see them. They’ve ' +
      'been going by the feel of the page, and by heart, and it has come out right for a year. This morning they’ve been up the ' +
      'same column three times. They put down the pencil, and square it to the edge. "Would you look that over?" says ' +
      '{parent.firstName}. "I’m sure that it’s right. It’s only that you’ve young eyes." You haven’t, particularly.',
    choices: [
      kin(
        'kept',
        'Say that it’s right',
        'It isn’t. You put it right at night, when they’re asleep, in their hand. It’s a hand that you can do. In the morning ' +
          '{parent.firstName} runs a thumb down the page, and is so pleased with it.',
        'parent',
      ),
      kin(
        'kept',
        'Read it out to them, a line at a time',
        'You read, and they add, with their eyes shut. When you were six you did it the other way about. {parent.firstName} has it ' +
          'before you’re at the bottom, every time, and tries not to look smug.',
        'parent',
      ),
      kin(
        'apart',
        'Tell them that they can’t see it',
        '"No," says {parent.firstName}. "I know." The book goes into its drawer. After that they sit on at the table when it has been ' +
          'cleared, with their hands on the cloth, until it’s lunch. You’ve taken to going out.',
        'parent',
      ),
    ],
  }),
  beat(4, 'b_bench', {
    when: [TALLY],
    cast: { parent: PARENT },
    title: 'A perfectly good chair',
    text:
      '{parent.name} comes on the first of the month, and takes a number, like anybody else, and tells you the weather, and who ' +
      'has died. This month they’ve brought a chair. It’s out of a sale. They have carried it the whole way from the lift, and ' +
      'they put it down on your side of the table, where the bench is. "It’s a perfectly good chair," says {parent.firstName}. ' +
      '"There was no reason not to." They go on about the chair until the bell.',
    choices: [
      kin(
        'kept',
        'Sit in it',
        'It’s a terrible chair. One of the legs is short. {parent.firstName} watches you find that out. "Perfectly good," says ' +
          '{parent.firstName}. You say that it is. On the first of the next month they’ve brought a folded napkin, for the leg.',
        'parent',
      ),
      kin(
        'apart',
        'Say that you don’t think you’re allowed one',
        '"No," says {parent.firstName}. "I suppose not." They carry it back to the lift. It’s a long way, and they stop twice. You ' +
          'could have asked. You ask the next morning, and it turns out that one is.',
        'parent',
      ),
    ],
  }),
  beat(4, 'b_chair', {
    // Whoever is on the upper floor for good can’t go and see anybody.
    when: [not(GUARDED)],
    cast: { parent: PARENT },
    title: 'A perfectly good chair',
    text:
      'It has been to four wrong addresses, and it isn’t signed. You’d know the hand anywhere. It’s {parent.name}’s. They don’t say ' +
      'anything about the war, or about what it cost them that you were theirs. They say that the stove draws well. They say ' +
      'that they’ve got a second chair, out of a sale. It’s a perfectly good chair. There was no reason not to. They go on ' +
      'about the chair for a page and a half.',
    variants: [
      {
        when: [RISING, endIs('freed'), ending('traitor'), NOT_AWAY],
        text:
          'It’s Thursday, so you’ve come about the drains. {parent.name} peels the pear, and cuts it, and passes you the first slice. ' +
          'They used to eat that one themselves. It stopped some time last year, and neither of you said anything. Now there’s a ' +
          'second chair. "It was in a sale," says {parent.firstName}. "It’s a perfectly good chair. There was no reason not to." ' +
          'They go on about the chair for some time.',
      },
      {
        when: [HIDDEN],
        text:
          'It’s in the Agea sheet, in with the lost dogs. Somebody shows it to you because it’s funny. It has been in every week for a ' +
          'year. "Chair," it says. "Second. Perfectly good. No reason not to. Stove draws well." There’s a street. You know who ' +
          'that is. {parent.name} wrote all of your family’s notices, and could never see the use of paying by the word and then ' +
          'saying what one meant.',
      },
      {
        when: [GOLD],
        text:
          '{parent.name} writes to you on the first of the month. It’s the weather, and who has died. This month there’s more of it. ' +
          'They’ve got a second chair, out of a sale, and have put it on the other side of the stove. It’s a perfectly good chair. ' +
          'There was no reason not to. They go on about the chair for a page and a half. They don’t say who they thought might be ' +
          'going to sit in it.',
      },
    ],
    choices: [
      kin(
        'kept',
        'Go and sit in it',
        'It’s a terrible chair. One of the legs is short. {parent.firstName} watches you find that out. "Perfectly good," says ' +
          '{parent.firstName}. You say that it is. The next time you come there’s a folded napkin under the leg.',
        'parent',
      ),
      kin(
        'apart',
        'Send a cushion for it',
        'You get a line back by return. It’s a very handsome cushion, and has been put on the chair, and nobody is allowed to sit ' +
          'there. That’s how you leave it, the two of you. It goes on for years.',
        'parent',
      ),
      kin(
        'apart',
        'Say nothing about the chair',
        'It’s what your family is good at. You hear about it again, now and then, as one might about a cousin. It has been moved to ' +
          'the window. It has been covered. Then you don’t hear about it.',
        'parent',
      ),
    ],
  }),
  beat(4, 'c_sleeve', {
    when: [not(ON_LUNA)],
    cast: { nurse: NURSE },
    title: 'Who did that?',
    text:
      'It has taken you years to find out where {nurse.name} was. It’s a long room, with a stove at one end, and nobody there is ' +
      'asked what they did before. You go down it looking at faces, and it’s the hands that you know. They are hemming ' +
      'something. {nurse.firstName} must be seventy. {nurse.firstName} looks up, and doesn’t start with your face. "Who did that ' +
      'sleeve?" says {nurse.firstName}. You did it yourself. You had been rather proud of it.',
    variants: [
      {
        when: [SOCIETY, nurseAtHome],
        text:
          '{nurse.name} is about seventy, and has been told to sit down. It isn’t going well. You’ve given them a room with the sun in ' +
          'it, and a bell. The bell has been rung once, and you ran up three flights. {nurse.firstName} was in the chair, quite ' +
          'well, with a needle, looking at you as you came in at the door. "Who did that sleeve?" says {nurse.firstName}. You did ' +
          'it yourself. You had been rather proud of it.',
      },
      {
        when: [TALLY],
        text:
          '{nurse.name} is about seventy, and has taken a room across from the tally office, and won’t say why. They come in at nine ' +
          'on a Monday, with a number, and sit down in front of you. They don’t want anything read. They only came to see. ' +
          '{nurse.firstName} has a good look, and doesn’t start with your face. "Who did that sleeve?" says {nurse.firstName}. You ' +
          'did it yourself. You had been rather proud of it.',
      },
      {
        when: [GUARDED],
        text:
          'There’s a Brown on the stairs, says the Gray, and there shouldn’t be. They’ve gone straight past the chair. It’s ' +
          '{nurse.name}, who must be seventy, and has a carpet bag, and has walked. {nurse.firstName} looks round your room, and ' +
          'then at you, and doesn’t start with your face. "Who did that sleeve?" says {nurse.firstName}. You did it yourself. You ' +
          'had been rather proud of it.',
      },
    ],
    choices: [
      kin(
        'kept',
        'Hold out your arm',
        'It’s unpicked and done again before you’ve finished saying that it’ll do. You can’t find the stitches afterwards. Most weeks ' +
          'something of yours is torn, now. You see to it yourself, on a nail.',
        'nurse',
      ),
      kin(
        'kept',
        'Ask to be shown how',
        '"At your age," says {nurse.firstName}, and moves over. You’re given a hem. It’s unpicked four times. The fifth is let stand, ' +
          'and {nurse.firstName} shows it to everybody, and tells them how old you are.',
        'nurse',
      ),
      kin(
        'apart',
        'Say that you have somebody who does it now',
        '"That’s nice," says {nurse.firstName}, and goes on with the hem. They want to know if you’re eating. You say yes. It’s some time before you see that they’d been holding out a hand for the coat.',
        'nurse',
      ),
    ],
  }),
  beat(4, 'd_form', {
    cast: { sibling: YOUNGER },
    title: 'Room for one name',
    text:
      `{sibling.name} wants to know how one knows. ${FORM} They’ve brought it, and they’ve ironed it. "I’ve put you," says ` +
      '{sibling.firstName}. "They said, is that all there is? And I said that it was plenty." They hold it out, and take it back, and blow on it, and hold it out again. You’re to sign at the bottom, to say that you’ve no objection.',
    variants: [
      {
        when: [HIDDEN],
        text:
          `{sibling.name} has come after dark, to ask how one knows. ${FORM} They’ve brought it, and they’ve ironed it. "I’ve put ` +
          'you," says {sibling.firstName}. "Not what you’re called. I’ve put, a relation. They said, is that all? And I said that it was plenty." They hold it out, and take it back, and blow on it, and hold it out. You’re to sign it, as that.',
      },
      {
        when: [flagIs(DOOR_FLAG, 'open'), not(ending('house')), not(HIDDEN)],
        text:
          `There’s a letter from {sibling.name}, the first since they came to your door. How does one know, it says. ${FORM} ` +
          'It’s enclosed. "I’ve put you," {sibling.firstName} has written, "as I didn’t like to leave it blank. I hope that’s convenient." You’re to sign, to say that you’ve no objection. They’ve put in a stamp, and then a second one, in case you lose the first.',
      },
    ],
    choices: [
      kin(
        'kept',
        'Read it through twice, and sign it',
        'It doesn’t say anything dreadful. You do look. You’ve never before put your name to a sheet of paper and had anybody be happy about it. There was a laugh, you hear, that they caught in the next street.',
        'sibling',
      ),
      kin(
        'kept',
        'Ask how they know',
        '"I don’t count things," says {sibling.firstName}, when you next have them to yourself. "When we’re in a room. I noticed ' +
          'it on the way home." You both think about that. Then you sign the form.',
        'sibling',
      ),
      kin(
        'apart',
        'Say that you’d rather not sign things',
        '"No," says {sibling.firstName}. "I see that." It’s quite all right. They ask the grocer. You’re sent a piece of the cake, in ' +
          'a very small box, with a card. The card is printed.',
        'sibling',
      ),
    ],
  }),
  beat(4, 'e_ancestors', {
    when: [flag(MATCH_STAYS)],
    cast: { match: MATCHED },
    title: 'Somebody to hang',
    text:
      '{match.name} has never said that they’ve moved in. There’s only rather more furniture than there was. Tonight ' +
      '{match.firstName} is standing on a chair, with nails in their mouth, and would like to know if it’s straight. It’s a ' +
      'portrait. You don’t know either of the people in it. They came with the frame. "Well, we haven’t anybody to hang," says ' +
      '{match.firstName}, and then hears it, and takes the nails out. "I meant," says {match.firstName}.',
    choices: [
      kin(
        'kept',
        'Say that it’s a little low on the left',
        'They have names by supper, and a scandal by the pudding. They’re your great-aunt and her second husband. She was wonderful ' +
          'with horses. After a year or two you find that you’re really quite fond of them.',
        'match',
      ),
      kin(
        'apart',
        'Say that you had people, and that isn’t them',
        '"I know you did," says {match.firstName}, and gets down. The picture goes up in the other room. You can hear the nail. ' +
          'You’re both very polite about it, and it’s a year before you see that they’ve been waiting to be told their names.',
        'match',
      ),
    ],
  }),
  beat(4, 'f_marks', {
    title: 'On the nursery door',
    text:
      'Somebody has been to Agea, and gone by your old house, and tells you about it, as they’d like to be told. There are a good ' +
      'many people in it. They’ve been measuring the children on the frame of the nursery door. "There were marks on it ' +
      'already," says whoever it is. "Two lots, next to each other. One’s always a bit behind. And then they stop, so they’ve ' +
      `just gone on up from there." ${MARKS_END}`,
    variants: [
      {
        when: [SOCIETY],
        text:
          'You’ve had to go up to the top of the old house, about the roof, with a candle, as nobody has been there for years. ' +
          'On the frame of the nursery door there are the marks. There are two lots, next to each other, and one is always a bit ' +
          'behind. Each has a date to it, in your parent’s hand. About as high as your chest, they stop. You had forgotten that ' +
          `anybody did that. ${MARKS_END}`,
      },
    ],
    choices: [
      kin(
        'none',
        'Say both the names',
        'You say them aloud. You haven’t for years, not one after the other. They sound like people who have been called for ' +
          'supper, and will be down in a minute, and are in the middle of something.',
      ),
      kin(
        'none',
        'Say that it’s only a door',
        'It is. You think about it on and off for the rest of the week. Your sibling always stood with their heels up, and thought ' +
          'that nobody saw. Your parent used to take off half an inch, and never mention it.',
      ),
    ],
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 5: the one who asks

const told = (v: 'true' | 'kind' | 'other', label: string, text: string): ChoiceDef =>
  answer(5, TOLD_FLAG, v, label, text);
const WHAT_WAS =
  '"It says ‘ordinary’ here," says the child. "‘Less three. Ordinary.’" She looks up. "What was ordinary about them?"';

const askers: EventDef[] = [
  beat(5, 'a_ordinary', {
    when: [any(AMONG_REDS, TALLY)],
    title: 'Less three',
    text:
      'There’s a child at the wall, going along it with one finger. She’s nine, and she doesn’t want a name. She wants to know what ' +
      `came before it. They’ve let her have a loose page, out of the back of the book. It’s one of yours. ${WHAT_WAS}`,
    variants: [
      {
        when: [flagIs(BUILT_FLAG, 'school')],
        text:
          'The teacher has sent you one who wants to know things. She’s nine. She learned to read from the book, and has brought it ' +
          'with her, in both arms, and it’s nearly the same size as she is. "I can read all of it," she says. "I just don’t know ' +
          `what it’s for." She has got it open at a page of yours. ${WHAT_WAS}`,
      },
      {
        when: [flagIs(BUILT_FLAG, 'bread')],
        text:
          'There was a page left, when they sold the book. It had come loose. It has been in the bread crock ever since, to keep the ' +
          'damp out, and a child has got hold of it. She’s nine. She has flattened it on your table, and is holding down both ends. ' +
          `It’s one of yours. ${WHAT_WAS}`,
      },
      {
        when: [flagIs(BUILT_FLAG, 'machine')],
        text:
          'The child who minds the scales is nine, and has never known them to be wrong. It’s a slow day. She has been reading the ' +
          `front of the book, from before there were any loaves in it, and has come to a page of yours. ${WHAT_WAS}`,
      },
    ],
    choices: [
      told(
        'true',
        'Tell her',
        'You tell her. She listens with her mouth a little open. "Did nobody tell you off?" she says. You say that you got a star. ' +
          'You watch her go home. She stops in the road, twice, and thinks about it.',
      ),
      told(
        'kind',
        'Say that it was a mistake, and there ought to be names there',
        '"Can I put them in?" says the child. You find her something to write with. She does them just as they sound. She has a ' +
          'dog called Bracken, and when she’s finished she asks if there’s room for him.',
      ),
      told(
        'other',
        'Say that whoever wrote it went away',
        '"Good," says the child. She tells you about a frog. It’s quite a long story, and you listen to all of it, and say "no!" in ' +
          'the right place.',
      ),
    ],
  }),
  beat(5, 'b_essay', {
    when: [GOLD],
    title: 'A prize for the best',
    text:
      'A school has written to ask if a pupil may come to tea. There’s a prize, for an essay about the war. This one is ten, with a ' +
      'very clean collar, and a list of questions, and a second slice of cake. They’ve brought a page out of a quota book. The ' +
      'teacher handed them round, one each, to make it real. It’s Lykos. It’s in your writing. "It says ‘less three, ' +
      'ordinary’," says the child. "Does that mean three of something?"',
    variants: [
      {
        when: [endIs('truce'), ending('traitor')],
        text:
          'A child has come over your wall. It’s for a dare. They’re ten, and have a very clean collar, and are to stay until they’ve ' +
          'counted a hundred. They’ve got to sixty, and are bored. They show you what they have in their pocket. It’s a page out of a quota book. The teacher handed them round, for an essay about the war. It’s Lykos. It’s in your writing. "It says ‘less ' +
          'three, ordinary’," says the child. "Does that mean three of something?"',
      },
    ],
    choices: [
      told(
        'true',
        'Say what it means',
        'They write it all down, and ask you how to spell two of the words. There’s a note from the school, afterwards, to say that ' +
          'there must have been some misunderstanding. The child has put at the bottom, "There wasn’t."',
      ),
      told(
        'kind',
        'Say that it was how people wrote things then',
        'They write that down: then. It’s kindly meant, and they’re ten. You cut them some cake to take home. At the ' +
          'gate they get the page out, and look at it again, and at you, and wave.',
      ),
      told(
        'other',
        'Say that the clerk who wrote it is dead',
        '"Were they nice?" says the child. You say that they were very neat. It goes into the essay, and the essay wins, and you’re ' +
          'sent a copy. "The clerk," it begins, "was very neat."',
      ),
    ],
  }),
  beat(5, 'c_gloves', {
    title: 'Why do you?',
    text:
      'There’s a child of seven who has taken to following you about. This morning she’d like to know why you wear gloves. Everybody ' +
      'does, you say. "They take them off to eat," says the child. She has a look round, to see who’s near. Then she tells you ' +
      'that she knows a bad word, and she’ll say it if you like. She has to stand on a bucket to reach your ear. It’s your name.',
    variants: [
      {
        when: [ending('last')],
        text:
          'There’s a child of seven who has taken to following you about. This morning she’d like to know why you wear gloves. ' +
          'Everybody does, you say. "They take them off to eat," says the child. She has a look round, to see who’s near. "Is it ' +
          'because you’re dead?" she says. "Gran says there’s a stone, with you on it." She isn’t frightened. She has been saving ' +
          'it up, and she’s brought you a bit of her bun.',
      },
      {
        when: [GUARDED],
        text:
          'The Gray has had to bring a child to work, as there’s nobody at home. She’s seven. She isn’t to go past the chair, and nor ' +
          'are you, so you sit on the floor on either side of it. "You’re not to be talked to," says the child. She thinks about ' +
          'that. "What did you do?" She thinks that it was probably stealing. She stole a bun, once, and nobody put her upstairs ' +
          'for it.',
      },
    ],
    choices: [
      told(
        'true',
        'Tell her',
        'You tell her, in the right order. She hears it to the end. Then she looks you over, and behind you, as one does with a ' +
          'conjuror, to see where it’s gone. "And now you’re just here," she says.',
      ),
      told(
        'kind',
        'Tell her about the dog',
        'There was a dog. That’s quite true. It belonged to a whole company, and could sit up. She’d like to know what happened to ' +
          'it. It went to live with a baker, you say. She pats your knee, and lets you have that.',
      ),
      told(
        'other',
        'Say that she’s thinking of somebody else',
        '"Who?" says the child. Somebody in a big house, you say, who was good at sums. "Were they horrible?" You say that you never ' +
          'really knew them. She’s disappointed. She had wanted it to be you.',
      ),
    ],
  }),
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6: the last page. It is put together out of the answers: where you live, what was built, and who there is.

const AT_LARGE = [not(TALLY), not(GUARDED)];
const OPENS: readonly (readonly [Condition[], string])[] = [
  [
    [TALLY],
    'It’s ten years. The nine were up in the spring. You came in the next morning at the usual time, and nobody said anything, and somebody had filled the lamp.',
  ],
  [
    [GUARDED],
    'It’s ten years. In the spring they gave up guarding the stairs. The Gray still comes, most days, and has the chair. It’s evening, and you’ve been down to the street and back.',
  ],
  [
    [...AT_LARGE, flagIs(HOME_FLAG, 'post')],
    'It’s ten years. You noticed it at the top of a page, where one has to put the date. It’s evening, and you’ve finished, and ' +
      'you are still sitting there.',
  ],
  [
    [...AT_LARGE, flagIs(HOME_FLAG, 'trade')],
    'It’s ten years. Nobody has marked it. It’s evening, and you’ve washed your hands, and had a look at them, and they might be ' +
      'anybody’s who does something.',
  ],
  [
    [...AT_LARGE, flagIs(HOME_FLAG, 'away')],
    'It’s ten years. Somebody asked how long you’d been here, and you had to work it out. It’s evening. They said that it felt like longer, and meant it nicely.',
  ],
];
const BUILT: readonly (readonly [string, string])[] = [
  ['school', 'There’s a note on your table, about the milk, from somebody who couldn’t have written it once.'],
  ['names', 'The names are where they were put. Two of them have been touched so often that they’re nearly gone.'],
  ['bread', 'Nobody ever mentions the bread. There are some rather tall young people about, that’s all.'],
  ['machine', 'The old machine’s still going. You can hear it from here, if you listen, and you do.'],
];
const PEOPLE: readonly (readonly [Condition[], string])[] = [
  [[flagIs(KIN_FLAG, 'kept')], 'There are two cups on the shelf, and neither of them is dusty.'],
  [
    [flagIs(KIN_FLAG, 'apart')],
    'There’s a letter that you’ve been meaning to answer, or they have. You’ve lost track of whose turn it is.',
  ],
  [
    [flagIs(KIN_FLAG, 'none'), flagIs(DOOR_FLAG, 'settled')],
    'Somebody came to find you once, and you’ve kept a second cup out ever since.',
  ],
  [
    [flagIs(KIN_FLAG, 'none'), flagIs(DOOR_FLAG, 'open')],
    'You still listen for a knock. One gets used to it, like a clock.',
  ],
  [[flagIs(KIN_FLAG, 'none'), flagIs(DOOR_FLAG, 'nobody')], 'Nobody is expected.'],
];
const madeOf = (tail: string): TextVariant[] =>
  OPENS.flatMap(([where, o]) =>
    BUILT.flatMap(([b, thing]) =>
      PEOPLE.map(([who, p]): TextVariant => ({
        when: [...where, flagIs(BUILT_FLAG, b), ...who],
        text: `${o} ${thing} ${p} ${tail}`,
      })),
    ),
  );
const closing = (label: string, text: string): ChoiceDef => ({ label, effects: [{ k: 'close', text }] });
const lastPage = (key: string, v: 'true' | 'kind' | 'other', tail: string, choices: ChoiceDef[]): EventDef =>
  beat(6, key, {
    when: [flagIs(TOLD_FLAG, v)],
    title: 'The last page',
    text: `It’s ten years. Nobody has marked it. It’s evening. ${tail}`,
    variants: madeOf(tail),
    choices,
  });

const lasts: EventDef[] = [
  lastPage(
    'a_true',
    'true',
    'Just outside there’s somebody small, who has heard that if one asks you things, you say.',
    [
      closing(
        'Ask them in',
        'They’ve brought two more. You begin at the beginning, and nobody interrupts, and it gets dark. When you stop, not one of ' +
          'them says that it’s all right. "Can we come tomorrow?" says the smallest.',
      ),
      closing(
        'Sit a minute longer first',
        'You’ve got as long as it takes to go up one column. You used to be able to do that without moving your lips. Then you get ' +
          'up, and see what it is that they want to know.',
      ),
    ],
  ),
  lastPage(
    'b_kind',
    'kind',
    'Just outside, somebody small is telling somebody smaller what you told them. There’s a dragon in it.',
    [
      closing(
        'Go out, and ask about the dragon',
        'It’s a very good dragon. It can add. You ask which side it was on, and they look at you with pity. "It’s a dragon," they ' +
          'say. Then they talk it over between them, and you’re let be a tree.',
      ),
      closing(
        'Stay where you are, and hear how it comes out',
        'Nobody’s hurt in it, and everyone is home in time for supper. It isn’t how it went. You find that your own supper is in ' +
          'front of you, and going cold, and you eat it.',
      ),
    ],
  ),
  lastPage(
    'c_other',
    'other',
    'Just outside, some children are playing at the war. One looks in, to ask if you know anybody who was in it.',
    [
      closing(
        'Say that you don’t',
        'They go off, and manage. You can hear them count. They’re one short, and they count again, and they still are. Then ' +
          'somebody is called in to supper, and the others go as well, and it’s quiet.',
      ),
      closing(
        'Say that you might have met one',
        '"What were they like?" says the child. You think about it for so long that the child sits down on the floor. "Very ' +
          'neat," you say. "They wanted," you say. The child waits. It’s a nice evening, and there’s no hurry.',
      ),
    ],
  ),
];

export const heirYears: readonly EventDef[] = [...doors, ...places, ...homes, ...askers, ...lasts];
