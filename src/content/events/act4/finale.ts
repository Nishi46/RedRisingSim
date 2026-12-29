import {
  CONFRONT_EXPOSURE,
  CONFRONT_RESET,
  FATE_FLAG,
  type Fate,
  KEEPER_SAFE_OPINION,
  PATRON_FLAG,
  TRUST_FLAG,
} from '../../../sim/constants';
import type {
  CastRole,
  ChoiceDef,
  Condition,
  Effect,
  EventDef,
  RisingOutcome,
  TextVariant,
} from '../../../sim/events/dsl';
import type { EndStatus, FacId } from '../../../sim/types';
import { HELM_TAG } from '../../canon';
import { CONFRONT_DC } from '../act3/spine';
import { BLOOD_GRUDGE_TAG } from '../darrow/tags';
import {
  BEAT_FROM,
  command,
  exposure,
  flag,
  flagIs,
  force,
  fromSeason,
  gate,
  health,
  morale,
  notFlag,
  onSide,
  opinion,
  set,
  SIDE_FLAG,
  story,
  trust,
  TURNED_FLAG,
  WAR_ENDING_FLAG,
} from './shared';

// Act 4, beats 5 to 7 and the endings (ticket A4.3, docs/ACT4_STORY.md), and Act 4's confrontation for a player still
// passing on the Gold side.
//
// The spine draws the first eligible card in id order, so a beat's versions are lettered in the order they are tried,
// and the last letter ('z') needs no one and no place: whatever the war has done to the map, the act goes on.
// - beat 5, the offer. Rising: with nothing held, an envoy with a smaller bargain; else a house, one already at war
//   first, then any living one, each with its own price; else soldiers with no lord. BARGAIN_FLAG keeps the answer.
//   Gold: the Sons ask a last time (Dancer, else a note). Only here can the player change sides (turnEffects).
// - beat 6, the one you knew. Rising: the Act 3 friend, the Act 2 friend, Mustang, a classmate, else a stranger commands
//   the other army. Gold: the beloved, the brother, the mother, else the clan is behind the barricade.
// - beat 7, the last field: an order that spends the army on the map (attack, or chain to a card about holding), then,
//   READ_FROM seasons into the act, the reading. The freed and truce readings ask the map ('outcome'); the crushed one
//   comes last and asks nothing, so the war always ends. Every reading sets WAR_ENDING_FLAG and FATE_FLAG, then ends
//   the game.
// - the confrontation: Act 3's rules (a keeper once, while a3.keeper_saved is unset, then the rolls alone).
// Flags set here: a4.beat5..a4.beat7, a4.read, BARGAIN_FLAG, FATE_FLAG, WAR_ENDING_FLAG, and SIDE_FLAG with TURNED_FLAG
// when the player goes over.
// 'freed' promises only Agea, Phobos and two more places, and 'truce' only one place, which may not be Lykos: no text
// here may claim more.

// ---------------------------------------------------------------------------------------------------------------
// Tunables

/** The first season of the act the map is read: the last order (BEAT_FROM.field) has to have been fought over. */
export const READ_FROM = BEAT_FROM.field + 2;
/** What the player answered at beat 5 on the rising side: 'struck', 'false' (a promise not meant) or 'refused'. */
export const BARGAIN_FLAG = 'a4.bargain';
/** What an offer brings over: a house's lancers, or a lordless legion. */
const HOUSE_ARMY = 15;
const LEGION = 12;
/** Changing sides: what every Gold house thinks of it, and the soldiers who come along when it goes well. */
export const TURNED_REP = -50;
const COMPANY = 15;
/** The command it takes to throw everything in at the last field. */
export const ALL_IN_COMMAND = 25;

// ---------------------------------------------------------------------------------------------------------------
// Small builders

const GOLD = onSide('gold');
const is = (o: RisingOutcome): Condition => ({ k: 'outcome', is: o });
const not = (c: Condition): Condition => ({ k: 'not', c });
const alive = (fac: FacId): Condition => ({ k: 'faction', fac, field: 'alive', op: '==', v: true });
const sonsStand = alive('fac_sons');
const isSons = flagIs(PATRON_FLAG, 'sons');
/** Hanged at Lykos and cut down by the Sons: the original Red's rope, or Darrow's own gallows. */
const HANGED: Condition = { k: 'any', of: [flag('a1.cut_down'), flag('d1.hanged')] };
const trustAt = (op: '<=' | '>=', v: number): Condition => ({ k: 'flag', flag: TRUST_FLAG, op, v });
const lykos = (field: 'unrest' | 'oppression' | 'resentment', d: number): Effect => ({
  k: 'loc',
  loc: 'loc_lykos',
  field,
  d,
});
const sons = (d: number): Effect => force('fac_sons', 'reserve', d);
const SPINE = { act: 4, kind: 'spine', unique: true } as const;
const letter = (i: number): string => String.fromCharCode('a'.charCodeAt(0) + i);

// ---------------------------------------------------------------------------------------------------------------
// Beat 5, rising: a house offers to change sides

/** Beat 5's gate and flag, for Darrow's versions too. */
export const offered = set('a4.beat5');
export const offerGate = (side: 'rising' | 'gold'): Condition[] => [
  ...gate('a4.beat4', 'a4.beat5', BEAT_FROM.offer),
  onSide(side),
];
const bargain = (v: 'struck' | 'false' | 'refused'): Effect => set(BARGAIN_FLAG, v);

interface Bidder {
  key: string;
  fac: FacId;
  name: string;
  /** Who comes, and how; then `terms`. */
  envoy: string;
  envoyAgain: string;
  terms: string;
  /** What is said when the player shakes hands, and the chronicle's words for the price. */
  struck: string;
  price: string;
}

const BIDDERS: Record<'bellona' | 'augustus' | 'telemanus' | 'julii', Bidder> = {
  bellona: {
    key: 'bellona',
    fac: 'fac_bellona',
    name: 'House Bellona',
    envoy:
      'The envoy from House Bellona walks through your camp with a hand on a blade that nobody has dared to ask for.',
    envoyAgain:
      'House Bellona has sent you an old soldier with one good eye, who looks over your trenches and is polite about ' +
      'them.',
    terms:
      'Half the house will bring its lancers over to the rising, whatever the other half says. ' +
      'In return, when this is finished, the mine at Cydonia is ' +
      'to be Bellona’s, with its Reds in it, still digging. "We are not asking for yours," the envoy points out.',
    struck:
      'The envoy’s grip is dry and quick. That night the lancers ride in, beautifully, two by two. Nobody has told ' +
      'Cydonia yet. You decide that it ought to be you, and then that it can wait.',
    price: 'and promised it the mine at Cydonia',
  },
  augustus: {
    key: 'augustus',
    fac: 'fac_augustus',
    name: 'House Augustus',
    envoy:
      'The envoy from House Augustus will not sit down, and cannot stop looking at your face, as if it might still be ' +
      'explained.',
    envoyAgain:
      'House Augustus sends a lawyer. She has crossed two lines of rifles in good shoes, and she would like the ' +
      'lamp nearer.',
    terms:
      'Half the house will bring its lancers over to the rising, whatever the other half says. ' +
      'In return, nobody who ever signed a hanging list at Lykos ' +
      'is to answer for it. There is a schedule of names attached, so that there can be no mistake. It runs to four ' +
      'pages.',
    struck:
      'You sign under the fourth page. You had meant not to read the names. The lancers ride in that night, and one of ' +
      'their officers is on page two, and salutes you.',
    price: 'and pardoned the men who signed the hanging lists at Lykos',
  },
  telemanus: {
    key: 'telemanus',
    fac: 'fac_telemanus',
    name: 'House Telemanus',
    envoy: 'The envoy from House Telemanus is enormous, and embarrassed, and has brought you a cheese.',
    envoyAgain:
      'You had half hoped for this one. The envoy from House Telemanus shakes hands with your sentries on the way in, ' +
      'and asks what they are called.',
    terms:
      'Half the house will bring its lancers over to the rising, whatever the other half says. ' +
      'In return, when it is done, the estates at Elysium are to ' +
      'be theirs as they always were: the fields, the kitchens, and the people who work in them. "They are well ' +
      'treated," the envoy says, and seems to think that this will help.',
    struck:
      'It is a warm, sincere handshake, and it goes on too long. The lancers ride in that night and share their ' +
      'rations. You keep thinking about the kitchens.',
    price: 'and left it the people of its estates',
  },
  julii: {
    key: 'julii',
    fac: 'fac_julii',
    name: 'House Julii',
    envoy:
      'The envoy from House Julii has brought a clerk and her own folding chair, and sets it down in front of you as ' +
      'if this were a bank.',
    envoyAgain:
      'House Julii would like to be early. Its envoy says so at once, before the white cloth is off the pole, and ' +
      'opens a ledger on her knee.',
    terms:
      'Half the house will bring its lancers over to the rising, whatever the other half says. ' +
      'In return, every debt the mines ever ran up at the company ' +
      'store stays owed, and from now on it is owed to House Julii. "You would have had to pay somebody," she says.',
    struck:
      'The clerk blots your name. The lancers ride in that night, new boots and all. In the ledger there is a page for ' +
      'your own family, and somebody has kept it very neatly.',
    price: 'and signed the mines’ debts over to it',
  },
};

const houseOffer = (b: Bidder, id: string, fits: Condition): EventDef => ({
  ...SPINE,
  id,
  conditions: [...offerGate('rising'), fits],
  title: 'The offer',
  text: `${b.envoy} ${b.terms}`,
  variants: [
    { text: `${b.envoyAgain} ${b.terms}` },
    {
      when: [flagIs(PATRON_FLAG, b.fac)],
      text:
        `You swore an oath to ${b.name} once, on your knees, and you know how that turned out. Its envoy does not ` +
        `bring it up. ${b.terms}`,
    },
    {
      when: [{ k: 'atWar', fac: b.fac }],
      text: `${b.name} is in a war it did not budget for, and has begun to count. ${b.envoy} ${b.terms}`,
    },
    {
      when: [trustAt('<=', 0)],
      text: `${b.envoy} Two of the Sons are standing against the wall, to hear what you will say. ` + b.terms,
    },
  ],
  choices: [
    {
      label: 'Shake hands on it',
      effects: [
        offered,
        bargain('struck'),
        { k: 'war', op: 'end', between: ['fac_sons', b.fac] },
        force(b.fac, 'reserve', -HOUSE_ARMY),
        sons(HOUSE_ARMY),
        command(10),
        trust(-1),
        morale(-8),
        lykos('resentment', 8),
        story(`{player.name} made terms with half of ${b.name}, ${b.price}.`, 'world'),
      ],
      resultText: b.struck,
    },
    {
      label: 'Shake hands on it, and mean none of it',
      effects: [
        offered,
        {
          k: 'roll',
          stat: 'cunning',
          dc: 12,
          pass: [
            bargain('false'),
            { k: 'war', op: 'end', between: ['fac_sons', b.fac] },
            force(b.fac, 'reserve', -HOUSE_ARMY),
            sons(HOUSE_ARMY),
            command(6),
            morale(-5),
            story(`{player.name} made terms with half of ${b.name}.`, 'world'),
          ],
          fail: [bargain('refused'), force(b.fac, 'power', 5), command(-10), trust(-1)],
          passText:
            'You haggle over one small clause, so as to seem honest. The lancers ride in that night. They will want ' +
            'what they were promised, some day, and they will have kept the paper.',
          failText:
            'You agree too fast. The envoy looks at you a moment longer and folds the paper up again. By morning the ' +
            'whole of Mars has been told what your word is worth, and some of your own people believe it.',
        },
      ],
    },
    {
      label: 'Read the terms out to the clans, and let them answer',
      effects: [
        offered,
        bargain('refused'),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [trust(1), morale(10), command(8)],
          fail: [command(-10), morale(-6)],
          passText:
            'You read it all, down to the date. Nobody shouts. An old woman asks you to read the price again, slowly, ' +
            'and then the envoy is given water and shown the road.',
          failText:
            'The answer is no, but it is not a loud no. Half of them would have taken it. Until you read it out, they ' +
            'had not known there was anything to take.',
        },
      ],
    },
  ],
});

/** Houses already fighting somebody come first; then any that still stands. The orders differ, so the offers do. */
const PRESSED = [BIDDERS.bellona, BIDDERS.augustus, BIDDERS.telemanus, BIDDERS.julii];
const STANDING = [BIDDERS.telemanus, BIDDERS.julii, BIDDERS.augustus, BIDDERS.bellona];

/** The rising holds nothing: nobody changes sides for that, but somebody may still find a use for it. */
const nothingLeft: EventDef = {
  ...SPINE,
  id: 'a4.spine.05_offer_a_nothing_left',
  conditions: [...offerGate('rising'), is('crushed')],
  title: 'A smaller offer',
  text:
    'There is no town left on Mars that the rising can call its own. What you command now sleeps in dead shafts and ' +
    'moves at night. The man who finds you is a Copper, alone and badly frightened, sent by a house he is not allowed ' +
    'to name. It has rifles to spare, and would like its neighbours kept busy. In return, when this is over, Lykos ' +
    'goes back to digging, at the old quota.',
  variants: [
    {
      text:
        'You are living in a pumping station, forty of you, with the maps spread on a boiler, and not a town on any of ' +
        'them is yours. A Copper has come to see you there. He will not say which house sent him. He says there are ' +
        'rifles, a whole barge of them, for somebody who would keep that house’s neighbours awake. The price is Lykos: ' +
        'when it is over it digs again, at the old quota.',
    },
    {
      when: [trustAt('<=', 1)],
      text:
        'The Sons bring the Copper to you with a sack on his head, and then they stay, all of them, to hear what you ' +
        'will say. He comes from a house he may not name. The rising has lost every town it had, he observes, but his ' +
        'house could spare it rifles, to keep the neighbours busy. The price is Lykos, digging again at the old quota ' +
        'when this is over. Nobody in the shaft looks at him. They look at you.',
    },
  ],
  choices: [
    {
      label: 'Take the rifles, and sign for Lykos',
      effects: [
        offered,
        bargain('struck'),
        sons(20),
        command(12),
        trust(-1),
        morale(-12),
        lykos('resentment', 10),
        story('{player.name} took rifles from a Gold house, and promised it Lykos.'),
      ],
      resultText:
        'They are good rifles. You put your name to a paper about people nobody has asked, and the Copper blows on the ' +
        'ink for you.',
    },
    {
      label: 'Send him away, and go back into Lykos by the old shafts',
      requires: [sonsStand],
      effects: [
        offered,
        bargain('refused'),
        {
          k: 'roll',
          stat: 'might',
          dc: 13,
          pass: [
            { k: 'take', loc: 'loc_lykos', by: 'fac_sons', garrison: 15 },
            command(-6),
            morale(15),
            story('{player.name} led the rising back into Lykos through the old shafts.', 'world'),
          ],
          fail: [health(-20), command(-12), sons(-8)],
          passText:
            'They are watching the lifts. Nobody is watching the air shafts, which are older than the lifts and not on ' +
            'any plan a Copper ever drew. By the end of the shift you have Lykos back, and people are crying in the ' +
            'canteen.',
          failText:
            'Somebody has put a grate across the last shaft, and somebody else is behind it. You bring out the ones ' +
            'you can carry.',
        },
      ],
    },
    {
      label: 'Send him away, and tell your own people to go to ground',
      effects: [offered, bargain('refused'), command(-10), trust(1), morale(4), health(8)],
      resultText:
        'They go in twos and threes, with bread, to cousins. You tell each of them you will send word. The few who ' +
        'will not go sit down in the dark again, and somebody deals the cards.',
    },
  ],
};

/** No house to deal with: soldiers whose lord is gone. */
const legionOffer: EventDef = {
  ...SPINE,
  id: 'a4.spine.05_offer_z_legion',
  conditions: offerGate('rising'),
  title: 'The offer',
  text:
    'This offer comes from no house. It comes from a legion of Grays camped on the ridge, whose lord is dead and whose ' +
    'pay stopped months ago. Their sergeant has shaved for the occasion. They will fight for the rising, all of them, ' +
    'he says. They want a pardon, for everything, and nobody to ask what everything is. "Some of us did our time at ' +
    'Lykos," he adds, since you would find out.',
  variants: [
    {
      text:
        'The Grays on the ridge have run out of lords. The last one is buried up there, under a neat pile of stones, ' +
        'and nobody has paid them since. They send you a sergeant with a clean chin and a short list. They will come ' +
        'over, the whole legion. They want a pardon, for all of it, with no questions. "You’ll have had some of us at ' +
        'Lykos," the sergeant says. "On the gate, and that. And the ropes."',
    },
  ],
  choices: [
    {
      label: 'Pardon them, and hand out bread',
      effects: [
        offered,
        bargain('struck'),
        sons(LEGION),
        command(10),
        trust(-1),
        morale(-8),
        lykos('resentment', 6),
        story('{player.name} pardoned a legion of Grays, and it came over to the rising.', 'world'),
      ],
      resultText:
        'They queue for the bread in perfect order. A woman from Lykos is serving it. She looks at one of them for a ' +
        'long time, and then she fills his bowl.',
    },
    {
      label: 'Take their rifles, and send them home without them',
      effects: [
        offered,
        bargain('refused'),
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [sons(5), command(5), trust(1)],
          fail: [command(-10), health(-10)],
          passText: 'They stack them by the road, a rifle at a time, and walk away lighter than they came.',
          failText: 'The sergeant had thought you might say that. The ridge opens fire while he is still walking back.',
        },
      ],
    },
    {
      label: 'Say yes, and have the ones from the gate picked out',
      effects: [
        offered,
        bargain('false'),
        sons(6),
        command(-4),
        trust(1),
        morale(-10),
        story('Grays who came over to the rising under a pardon were hanged at the roadside.', 'world'),
      ],
      resultText:
        'It takes a morning, with some women from Lykos walking down the ranks. Nineteen of them. The rest of the legion ' +
        'fights for you after that, as men fight who have nowhere else to stand.',
    },
  ],
};

const risingOffers: EventDef[] = [
  nothingLeft,
  ...PRESSED.map((b, i) =>
    houseOffer(b, `a4.spine.05_offer_${letter(i + 1)}_${b.key}_at_war`, { k: 'atWar', fac: b.fac }),
  ),
  ...STANDING.map((b, i) => houseOffer(b, `a4.spine.05_offer_${letter(i + 5)}_${b.key}`, alive(b.fac))),
  legionOffer,
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 5, gold: the Sons ask one last time, and here only the player can change sides

const GOLDS: readonly FacId[] = ['fac_augustus', 'fac_bellona', 'fac_julii', 'fac_telemanus', 'fac_sovereign'];

/**
 * Going over to the rising: the side, the secret told, a rung of trust, and every Gold house's good opinion, the
 * patron's among them. It moves the player to Yorkton, where the Sons have always had cellars, whoever holds the city.
 */
const turnEffects: Effect[] = [
  offered,
  set(SIDE_FLAG, 'rising'),
  set(TURNED_FLAG),
  { k: 'unmask' },
  trust(1),
  ...GOLDS.map((fac): Effect => ({ k: 'rep', fac, d: TURNED_REP })),
  { k: 'rep', fac: 'fac_sons', d: 20 },
  force('patron', 'power', -5),
  { k: 'move', to: 'loc_yorkton' },
  story(
    '{player.name}, a Peerless Scarred, went over to the rising, and told the Society where they were born.',
    'world',
  ),
];

/** The two ways to go over. `extra` is what it means to whoever asked. */
export const turnChoices = (extra: Effect[] = []): ChoiceDef[] => [
  {
    label: 'Go over tonight, with whoever will follow you',
    effects: [
      ...turnEffects,
      ...extra,
      morale(10),
      {
        k: 'roll',
        stat: 'bearing',
        dc: 11,
        pass: [force('patron', 'reserve', -COMPANY), sons(COMPANY), command(-5)],
        fail: [sons(4), command(-22), health(-18)],
        passText:
          'You wake the company and tell them where you were born. Some of them spit. Most of them pick up their packs. ' +
          'Three nights later you are in a cellar under Yorkton, counting heads, and you have to go back and count again, ' +
          'because there are more than you had let yourself hope.',
        failText:
          'You are three sentences in when somebody shoots. After that it is a matter of who is standing near you. You ' +
          'reach a cellar under Yorkton with a hole in your side and eleven people.',
      },
    ],
  },
  {
    label: 'Go over alone, and leave your soldiers out of it',
    effects: [...turnEffects, ...extra, morale(14), command(-30)],
    resultText:
      'You leave the good coat on its hook, with a letter in the pocket, so that nobody else hangs for it. The letter ' +
      'says everything. Three nights later you are in a cellar under Yorkton. "Just the one of you, then," somebody says, ' +
      'and moves up on the bench.',
  },
];

const goldOffers: EventDef[] = [
  {
    ...SPINE,
    id: 'a4.spine.05_offer_g1_dancer',
    cast: { dancer: { tags: ['sons-leader'] } },
    conditions: offerGate('gold'),
    title: 'The last time of asking',
    text:
      'The Red who comes in at midnight to trim your lamp is {dancer.name}, and he does not trim it. There is a price ' +
      'on him in every Gold town on Mars. He sits down in your chair. "I’ll ask the once," says {dancer.firstName}. ' +
      '"Come over. Bring who you can. After tonight I’ve no way to tell the lads you’re anything but what you look ' +
      'like."',
    variants: [
      {
        text:
          'You have your boots off when you see that the servant laying the fire is {dancer.name}. He goes on laying ' +
          'it. "They’ll not let me ask again," he says to the kindling. "Half of them didn’t want me asking now. So. ' +
          'Come over to us, you and whoever’s fool enough to follow. Or don’t, and I’ll stop telling folk to aim ' +
          'round you."',
      },
      {
        when: [is('crushed')],
        text:
          '{dancer.name} is waiting in your tent in the dark, and he looks like a man who has slept in a pipe. "We’ve ' +
          'lost the lot," says {dancer.firstName}. "Every town. I’ll not dress it up. There’s nothing to come over to ' +
          'but tunnels, and some people in them." He turns his cap round in his hands. "I’m asking all the same. It’s ' +
          'the last time I’ll be able to."',
      },
      {
        when: [is('freed')],
        text:
          '{dancer.name} walks into your tent at midnight in a servant’s apron, and he is nearly smiling. "We’ve got ' +
          'Agea," says {dancer.firstName}. "We’ve got the docks. You’ll have noticed." He takes the apron off and folds ' +
          'it. "It’d be easy, coming over now, and there’s some will say so. I’m asking anyway. I’ll not be let ask ' +
          'twice."',
      },
      {
        when: [trustAt('<=', 0)],
        text:
          '"I’m not here," says {dancer.name}, out of the dark by your lamp. "They voted on it. I lost." The Sons ' +
          'stopped trusting you a good while ago, and {dancer.firstName} has walked through your sentries to ask you ' +
          'regardless, once, on nobody’s word but his own. Come over. Bring who you can. He has not sat down. He is ' +
          'watching your hands.',
      },
      {
        when: [isSons],
        text:
          '"We put you there," says {dancer.name}. He has come in with the coal, and he sets it down. "Gave you the ' +
          'face and the papers, and sent you up. And there you stayed." {dancer.firstName} does not raise his voice. ' +
          '"I’m asking you to come home. Bring who you can. It’s the last time, and I’d not have had this time if I ' +
          'hadn’t begged for it."',
      },
    ],
    choices: [
      {
        label: 'Tell him no, and see him safe past the sentries',
        effects: [
          offered,
          trust(-1),
          morale(-14),
          exposure(6),
          opinion('dancer', -15),
          { k: 'remember', role: 'dancer', kind: 'spared', note: 'you would not come over, and walked them out alive' },
        ],
        resultText:
          'You walk him to the last picket yourself, talking loudly about firewood. He does not say goodbye. A sentry ' +
          'looks at the two of you a moment too long: a Gold, carrying a servant’s basket.',
      },
      ...turnChoices([opinion('dancer', 30)]),
      {
        label: 'Tell him no, and call the guard',
        effects: [
          offered,
          { k: 'kill', role: 'dancer', cause: 'was taken in an officer’s tent, and shot before it was light' },
          trust(-1),
          { k: 'rep', fac: 'fac_sons', d: -40 },
          force('fac_sons', 'power', -8),
          command(8),
          exposure(-20),
          morale(-25),
        ],
        resultText:
          'He does not run. He looks at you the whole time, more tired than angry, like someone who has added a column ' +
          'twice and got the same answer. It will be a while before anybody wonders about you again. You are given a ' +
          'better tent.',
      },
    ],
  },
  {
    ...SPINE,
    id: 'a4.spine.05_offer_gz_note',
    conditions: offerGate('gold'),
    title: 'The last time of asking',
    text:
      'There is a note under your plate, in the hand-signs of the mines, drawn by somebody who has never had to draw ' +
      'them before. The Sons are asking you to come over, and to bring who you can. A lamp in your north window ' +
      'tonight means yes, and there will be a guide at the wall. If there is no lamp they will not write again.',
    variants: [
      {
        text:
          'Somebody has left you a note in the lid of your shaving box, a row of small marks that a Gold would take for ' +
          'wear. Come over, they say. Bring who you can. Light a lamp in the north window tonight, and there will be ' +
          'a guide at the wall. The last mark is one you have not seen since you were a child. It is what you knock ' +
          'on the pipe when you are going up and will not be back down.',
      },
      {
        when: [is('crushed')],
        text:
          'The rising has lost every town it ever had, and it has written to you. The note is under your plate, in the ' +
          'hand-signs of the mines, and very short. There is nothing to come over to. Come anyway. A lamp in the north ' +
          'window tonight, and a guide at the wall. They will not be able to write again.',
      },
    ],
    choices: [
      {
        label: 'Burn the note, and leave the window dark',
        effects: [offered, trust(-1), morale(-14), exposure(3)],
        resultText:
          'You sit by the window all the same, until it is light. Once you think you see somebody by the wall, and ' +
          'then it is only the wall.',
      },
      ...turnChoices(),
      {
        label: 'Light the lamp, and put the guard at the wall',
        effects: [
          offered,
          trust(-1),
          { k: 'rep', fac: 'fac_sons', d: -40 },
          force('fac_sons', 'power', -5),
          command(8),
          exposure(-20),
          morale(-25),
          story('A guide of the Sons of Ares was taken at the wall of a Gold camp, by a lamp in a window.', 'world'),
        ],
        resultText:
          'The guide is about twelve. She had brought a coat for you, in case you came without one. Your officers ' +
          'drink your health.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6, rising: a friend from the Institute commands the other army

/** Beat 6's gate and flag, for Darrow's versions too. */
export const known = set('a4.beat6');
export const knownGate = (side: 'rising' | 'gold'): Condition[] => [
  ...gate('a4.beat5', 'a4.beat6', BEAT_FROM.known),
  onSide(side),
];

/**
 * Nobody who is secretly a Red or a Son leads a Gold army, nor whoever marched at the player's side ('a4-second', from
 * beat 2), nor whoever has a deeper quarrel with Darrow than this.
 */
const NOT_THEM = ['carved', 'half-red', 'secret-member', 'a4-second', BLOOD_GRUDGE_TAG, HELM_TAG];
const FRIENDS: readonly { key: string; role: CastRole }[] = [
  { key: 'a_court_friend', role: { color: ['gold'], tags: ['a3-friend'], notTags: NOT_THEM } },
  { key: 'b_friend', role: { color: ['gold'], tags: ['a2-friend'], notTags: NOT_THEM } },
  { key: 'c_mustang', role: { color: ['gold'], tags: ['mustang'], notTags: NOT_THEM } },
];
const CLASSMATE: CastRole = {
  color: ['gold'],
  tags: ['542nd-class', 'filler'],
  notTags: [...NOT_THEM, 'a2-rival', 'a3-rival'],
};
const OWES: Condition = { k: 'remembers', role: 'friend', kinds: ['saved', 'owed', 'spared'] };
const HURT: Condition = { k: 'remembers', role: 'friend', kinds: ['betrayed', 'wronged'] };

const friendChoices: ChoiceDef[] = [
  {
    label: 'Ride out between the lines, and tell {friend.firstName} all of it',
    effects: [
      known,
      {
        k: 'roll',
        stat: 'bearing',
        dc: 12,
        pass: [
          opinion('friend', 25),
          morale(10),
          command(4),
          sons(8),
          {
            k: 'remember',
            role: 'friend',
            kind: 'witnessed',
            note: 'you told them where you came from, between two armies',
          },
        ],
        fail: [opinion('friend', -20), health(-15), command(-6)],
        passText:
          'You tell it in order, from the mine up. {friend.firstName} listens to the end and asks only one question: ' +
          'how many others. The guns on that side stay quiet for nine days. Your people sleep, and eat, and more of ' +
          'them come in.',
        failText:
          '{friend.firstName} hears you as far as the Carver, and turns the horse. Somebody behind takes that for a ' +
          'signal. You ride back a good deal faster than you came, and bleeding.',
      },
    ],
  },
  {
    label: 'Ask {friend.firstName} for what you are owed',
    requires: [OWES],
    effects: [known, sons(12), command(8), opinion('friend', -25), morale(-4)],
    resultText:
      'You get it, to the ounce. For one night the army across from you is on the wrong ridge, looking the wrong way, ' +
      'and yours goes by underneath. There is a second letter in the morning. "Now we are level," it says.',
  },
  {
    label: 'Attack before dawn, while {friend.firstName} waits for your answer',
    effects: [
      known,
      {
        k: 'roll',
        stat: 'might',
        dc: 12,
        pass: [
          { k: 'kill', role: 'friend', cause: 'was killed before dawn, in front of the tents, half dressed' },
          command(12),
          sons(6),
          morale(-20),
        ],
        fail: [opinion('friend', -40), command(-14), sons(-8), health(-15), morale(-8)],
        passText:
          'The sentries had been told to let a messenger through. That is how you get in. {friend.firstName} comes out ' +
          'of the tent with one boot on, and sees that it is you, and is about to say something.',
        failText:
          '{friend.firstName} knew you better than that. The tents are empty, and the ground behind them is not. You ' +
          'leave a third of your people in the wire.',
      },
    ],
  },
  {
    label: 'Write back, and let that army march away whole',
    effects: [
      known,
      opinion('friend', 20),
      morale(6),
      command(-4),
      trust(-1),
      { k: 'remember', role: 'friend', kind: 'spared', note: 'you let their whole army march off the field' },
    ],
    resultText:
      'They go by in the rain for most of a day. Your people stand along the road and watch the guns pass, every one ' +
      'of which they may have to meet again. Nobody says anything to you about it, and several of them take the ' +
      'trouble not to.',
  },
];

const LETTER =
  'There is a letter for you, under a white cloth, not sealed. "I would like to hear it from you," it says. It does ' +
  'not say what.';

const friendCard = (key: string, role: CastRole): EventDef => ({
  ...SPINE,
  id: `a4.spine.06_known_${key}`,
  cast: { friend: role },
  conditions: knownGate('rising'),
  title: 'The one you knew',
  text:
    'The army across from yours has a new commander, and you know who it is before the scouts are done. The campfires ' +
    'are too far apart. {friend.name} always set them too far apart. You used to argue about it, on cold nights at ' +
    `the Institute. ${LETTER}`,
  variants: [
    {
      text:
        'For three days the other army has stood exactly where you would least like it. This morning you got a clear ' +
        'look at its new commander through the glasses, and it was {friend.name}, out of your own year at the ' +
        `Institute, eating an apple and looking back at you through another pair. ${LETTER}`,
    },
    {
      when: [OWES],
      text:
        '{friend.name} owes you something, and has never pretended not to. Perhaps the Golds know that. Perhaps that ' +
        'is why, of everyone they have, they gave {friend.firstName} the army across from yours: they would like to ' +
        `see whether it gets paid. ${LETTER}`,
    },
    {
      when: [HURT],
      text:
        '{friend.name} has the army across from yours now. The scouts say it was asked for. You did {friend.firstName} ' +
        'harm once, and had hoped it was forgotten, the way one does. There is a letter for you, under a white cloth, ' +
        'not sealed. "I should like to hear you explain it," it says. It does not say which part.',
    },
    {
      when: [flag(TURNED_FLAG)],
      text:
        'Until you went over, you and {friend.name} were on the same side of every map. You remember the last thing ' +
        'you said to each other, and it was about the soup. Now the army across from yours has {friend.firstName} at ' +
        `the head of it. ${LETTER}`,
    },
    {
      when: [is('crushed')],
      text:
        'What you have left is not much of an army, and they have sent a good one to finish it. It has stopped, a ' +
        'mile short, when it had no need to. Then you see who is in front. {friend.name} was at the Institute with ' +
        `you, and has taken off the helmet so that you will know it. ${LETTER}`,
    },
  ],
  choices: friendChoices,
});

const strangerCard: EventDef = {
  ...SPINE,
  id: 'a4.spine.06_known_y_stranger',
  conditions: knownGate('rising'),
  title: 'No one you knew',
  text:
    'You ask who has the army across from yours, and it is nobody you know. You have them say the name twice. You had ' +
    'got yourself ready for one face or another out of the Institute, and gone over what you would say. This one is ' +
    'fifty, has a cough, and hangs his deserters on the first of the month. It ought to make things easier.',
  variants: [
    {
      text:
        'The scouts have found out who commands the other army. You put down your cup to hear it. It is a name you ' +
        'have never heard in your life. He is careful, they say, and slow, and writes to his daughters. You had been ' +
        'expecting somebody from the Institute. You had almost been hoping for it, and that is a thing to find out ' +
        'about yourself.',
    },
  ],
  choices: [
    {
      label: 'Attack before he is settled',
      effects: [
        known,
        {
          k: 'roll',
          stat: 'might',
          dc: 12,
          pass: [command(10), sons(6), morale(4)],
          fail: [command(-12), sons(-6), health(-15)],
          passText: 'He is careful and slow, and you are neither. By noon you are eating his breakfast.',
          failText: 'Careful turns out to mean mines. The ground in front of his trenches is full of them.',
        },
      ],
    },
    {
      label: 'Offer him terms, one stranger to another',
      effects: [
        known,
        {
          k: 'roll',
          stat: 'bearing',
          dc: 11,
          pass: [sons(8), morale(6)],
          fail: [command(-6), morale(-6)],
          passText:
            'He is tired, and he likes being asked. He finds a reason to go and guard a bridge. Your people get nine ' +
            'days’ sleep out of it.',
          failText: 'He sends your messenger back on foot, without his boots, with the terms pinned to his coat.',
        },
      ],
    },
    {
      label: 'Dig in, and let him come to you',
      effects: [known, command(4), morale(-6), sons(3)],
      resultText:
        'He does not come. The two of you look at each other across a wet field for the better part of a month. Boots ' +
        'rot. Somebody on his side has a fiddle.',
    },
  ],
};

const friendCards: EventDef[] = [
  ...FRIENDS.map((f) => friendCard(f.key, f.role)),
  {
    ...friendCard('d_classmate', CLASSMATE),
    text:
      'You knew {friend.name} at the Institute, a little. By the end of that year everybody knew everybody a little. ' +
      'You shared a fire once, or a wall. Now {friend.firstName} has the army across from yours, and does not seem to ' +
      `be in a hurry to use it. ${LETTER}`,
  },
  strangerCard,
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 6, gold: your own people behind the barricade

const BARRICADE =
  'The scouts bring you a drawing of the barricade: ore carts, a winch, the door off somebody’s kitchen. Reds out of ' +
  'Lykos built it, and they have held it for two days. You take the glasses up the hill.';
const BY_DARK = 'You have orders to have it down by dark.';

const KIN: readonly { key: string; tag: string; seen: string }[] = [
  {
    key: 'beloved',
    tag: 'beloved',
    seen: 'The one on top of it, calling for more sandbags, is {kin.name}. You would know the back of that head anywhere.',
  },
  {
    key: 'brother',
    tag: 'sibling',
    seen: 'The one on top of it is {kin.name}, your brother, holding a rifle the way he used to hold a drill.',
  },
  {
    key: 'mother',
    tag: 'parent',
    seen: 'The one going along it with the water is {kin.name}, your mother. You learned to drink from that tin cup.',
  },
];

/** The barricade's three ways out, for whoever stands behind it. */
export const barricadeChoices = (kin: string | null): ChoiceDef[] => [
  {
    label: 'Give the order, and watch it through the glasses',
    effects: [
      known,
      ...(kin === null
        ? []
        : [
            {
              k: 'kill',
              role: kin,
              cause: 'was killed when the Grays stormed a barricade of ore carts',
            } satisfies Effect,
          ]),
      trust(-1),
      command(8),
      exposure(-15),
      morale(kin === null ? -20 : -28),
      lykos('resentment', 8),
      story('A barricade held by Reds of Lykos was stormed on the order of {player.name}.', 'world'),
    ],
    resultText:
      kin === null
        ? 'It is down by dark. They sing until about four o’clock, fewer and fewer. An officer remarks on how still you ' +
          'stood, and that it was an example to everybody.'
        : 'It is down by dark. You make yourself look for as long as there is light to do it in. An officer tells you ' +
          'afterwards that you never moved, not once, and that it was an example to everybody.',
  },
  {
    label: 'Walk down to it alone, with your hands open',
    tags: ['redInstinct'],
    effects: [
      known,
      exposure(8),
      {
        k: 'roll',
        stat: 'bearing',
        dc: 12,
        pass: [
          morale(18),
          ...(kin === null
            ? []
            : ([
                opinion(kin, 25),
                { k: 'reveal', role: kin },
                {
                  k: 'remember',
                  role: kin,
                  kind: 'saved',
                  note: 'you walked up to the barricade alone, and let them go home',
                },
              ] satisfies Effect[])),
        ],
        fail: [health(-22), exposure(8), morale(-4)],
        passText:
          'At ten paces you say one thing, low, in the voice you had before. Nobody on the carts moves for a long time. ' +
          'In the morning the barricade is still there, and there is no one behind it.',
        failText:
          'You get to twenty paces. They see a Gold in a good coat, and somebody does what you would have done. Your ' +
          'people carry you back up the hill, and all the way up you are talking, and not in the voice you were taught.',
      },
    ],
  },
  {
    label: 'Lose the order until they have had time to leave',
    effects: [
      known,
      {
        k: 'roll',
        stat: 'cunning',
        dc: 12,
        pass: [morale(8), command(-3)],
        fail: [exposure(14), command(-8), morale(-8)],
        passText:
          'The order has the wrong seal. Then it has the wrong date. It is a scandal, the state of the clerks. By the ' +
          'time it is right it is the next day, and the scouts report some ore carts, and nobody.',
        failText:
          kin === null
            ? 'A captain finds the order under your cup, and sees to it himself, to spare you the trouble. You go down ' +
              'afterwards, and you know too many of the faces. The captain watches you look.'
            : 'A captain finds the order under your cup, and sees to it himself, to spare you the trouble. You go down ' +
              `afterwards and turn over every one of them. {${kin}.firstName} is not there. The captain watches you look.`,
      },
    ],
  },
];

const kinKnows: Condition = { k: 'cast', role: 'kin', field: 'knowsSecret', op: '==', v: true };

const barricades: EventDef[] = [
  ...KIN.map((k, i): EventDef => ({
    ...SPINE,
    id: `a4.spine.06_known_g${String(i + 1)}_${k.key}`,
    cast: { kin: { color: ['red'], tags: [k.tag, 'player-family'] } },
    conditions: knownGate('gold'),
    title: 'The barricade',
    text: `${BARRICADE} ${k.seen} ${BY_DARK}`,
    variants: [
      {
        text:
          'It is not a bad barricade, for people who have never made one. They have used ore carts, and wedged the ' +
          'wheels as you do on a slope. They are Reds out of Lykos, the scouts say, forty or so. You look through ' +
          `the glasses along the top of it. ${k.seen} ${BY_DARK}`,
      },
      {
        when: [kinKnows],
        text:
          `${BARRICADE} ${k.seen} Then {kin.firstName} turns, and looks up the hill, straight into the glasses. ` +
          `{kin.firstName} has known for a long time what face to look for. ${BY_DARK}`,
      },
      {
        when: [{ k: 'remembers', role: 'kin', kinds: ['betrayed', 'wronged'] }],
        text:
          `${BARRICADE} ${k.seen} You did {kin.firstName} a wrong, before all this, and had always meant to put it ` +
          `right. ${BY_DARK}`,
      },
      {
        when: [HANGED, not(kinKnows)],
        text:
          'They have chalked names along the ore carts, as people do in Lykos for their dead. You go down the row ' +
          `with the glasses, reading, until you get to your own. ${k.seen} ${BY_DARK}`,
      },
      {
        when: [is('crushed')],
        text:
          'The rising has no town left on Mars. It has this: some ore carts across a road, and forty Reds out of ' +
          `Lykos who have not been told, or have. You look through the glasses. ${k.seen} ${BY_DARK}`,
      },
    ],
    choices: [
      ...barricadeChoices('kin'),
      {
        label: 'Send down the one word {kin.firstName} would know you by',
        requires: [kinKnows],
        effects: [
          known,
          exposure(10),
          morale(10),
          command(-5),
          {
            k: 'remember',
            role: 'kin',
            kind: 'spared',
            note: 'you sent a word down the hill, and they got away by night',
          },
        ],
        resultText:
          'You give it to a Red water carrier, who does not ask. An hour after dark the carts are empty. The water ' +
          'carrier now knows a word, and who sent it, and that is one more person than yesterday.',
      },
    ],
  })),
  {
    ...SPINE,
    id: 'a4.spine.06_known_gz_clan',
    conditions: knownGate('gold'),
    title: 'The barricade',
    text:
      `${BARRICADE} You look along the top of it for your own family, one face at a time, and they are not there. The ` +
      'others are. You know the way they knot a rope. They are from {player.clan}, and half of them taught you ' +
      `something. ${BY_DARK}`,
    variants: [
      {
        text:
          'Forty Reds have pulled ore carts across the road and wedged the wheels, as you do on a slope. You do not ' +
          'need the scouts to tell you that they are out of Lykos. You can hear them from the hill. It is a shift song, ' +
          'and they are leaving the gap in the second line that only {player.clan} ever left. You had not thought of ' +
          `that gap in years. ${BY_DARK}`,
      },
      {
        when: [is('crushed')],
        text:
          'The rising has no town left on Mars. It has some ore carts across a road, and forty Reds out of Lykos behind ' +
          'them, with perhaps a dozen rifles. They are from {player.clan}. You know it from how they knot a rope. There ' +
          `is no reason left to hold that road, and they are holding it. ${BY_DARK}`,
      },
    ],
    choices: barricadeChoices(null),
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 7: the last field. First the order, which spends the army on the map; the reading comes seasons later.

const fielded = set('a4.beat7');
const fieldGate = (side: 'rising' | 'gold'): Condition[] => [
  ...gate('a4.beat6', 'a4.beat7', BEAT_FROM.field),
  onSide(side),
];
const FIELD = { ...SPINE, title: 'The last field' } as const;
const place = (d: number): Effect => ({ k: 'garrison', loc: 'place', d });
const allIn: Condition[] = [{ k: 'player', field: 'command', op: '>=', v: ALL_IN_COMMAND }];
const HOLD = 'a4.spine.07_field_hold';
const STRIKE = 'a4.spine.07_field_strike';

const holdChoices: ChoiceDef[] = [
  {
    label: 'Put everyone into {place}',
    effects: [fielded, place(20), command(-20)],
    resultText:
      'They go in along the one good road, all day, with bedding on their backs. You walk round {place} that night and ' +
      'put your hand on every gun. It is a comfort to you, and no use to the guns.',
  },
  {
    label: 'Keep them on the road, ready to go wherever they are needed',
    effects: [fielded, sons(20), command(-20)],
    resultText:
      'They sleep with their packs on, beside the carts. Nobody has all the help they asked for, and everybody has ' +
      'been promised some.',
  },
  {
    label: 'Send half of them home to sleep, and hold with the rest',
    effects: [fielded, place(6), command(-5), morale(14), trust(1)],
    resultText:
      'Some of them do not believe you, and stand about. Then they are gone, running, like a shift let up early. The ' +
      'ones who are left move closer together.',
  },
];

const risingFields: EventDef[] = [
  {
    ...FIELD,
    id: 'a4.spine.07_field_a_march',
    place: { pick: 'march' },
    conditions: fieldGate('rising'),
    text:
      'Both sides are nearly out of everything, and both sides know it. There is bread for one more push, and people ' +
      'enough, if you ask all of them. The map is on a kitchen table with a lamp holding down the corner. The place ' +
      'within reach is {place}. Whatever is decided there, nobody will have the strength to decide it again.',
    variants: [
      {
        text:
          'You have counted it three ways. There is one more battle in the rising, and after it there is nothing. ' +
          '{place} is the nearest thing you do not hold and could. Round the table they have stopped arguing, which ' +
          'they never do. They are looking at your hands, to see where on the map you will put them.',
      },
      {
        when: [flagIs(BARGAIN_FLAG, 'struck')],
        text:
          'You sold something to get this far, and tonight you can see what you bought: the campfires go on a good way ' +
          'past where they used to stop. It is enough for one more battle. After that both sides will be done. {place} ' +
          'is within reach. If you are going to spend it, this is where it gets spent.',
      },
      {
        when: [flag(TURNED_FLAG)],
        text:
          'You know how the other side will be sitting tonight, since you used to sit there: the good chairs, the wine, ' +
          'the pins in the map. Their pins and yours agree. Everybody has one more battle left, and {place} is within ' +
          'reach of it. Somebody at your own table says "we", and looks at you, to check.',
      },
    ],
    choices: [
      {
        label: 'Throw everything you have at {place}',
        requires: allIn,
        effects: [fielded, { k: 'march', on: 'place' }, sons(25), command(-30), health(-8), morale(-4)],
        resultText:
          'The order goes out before it is light, and it is only one line long. You go with them. There did not seem to ' +
          'be anywhere else to stand.',
      },
      {
        label: 'Send the ones who offer, and keep the rest back',
        effects: [fielded, { k: 'march', on: 'place' }, sons(10), command(-10)],
        resultText:
          'You ask for volunteers for {place}, and look at your boots so as not to be choosing. When you look up, they ' +
          'have sorted themselves out. It is the ones you would have kept.',
      },
      {
        label: 'Empty the mines into the line, down to the children',
        effects: [
          fielded,
          { k: 'march', on: 'place' },
          sons(35),
          command(-10),
          trust(-1),
          morale(-20),
          lykos('resentment', 12),
        ],
        resultText:
          'You had said sixteen. They come at fourteen, and twelve, with somebody else’s boots on, and there is no time ' +
          'to send them back. That is what you tell the first mother. You do not remember what you told the others.',
      },
      {
        label: 'Go no farther: dig in, and hold what you have',
        effects: [{ k: 'chain', event: HOLD }],
      },
    ],
  },
  {
    ...FIELD,
    id: 'a4.spine.07_field_b_hold',
    place: { pick: 'held' },
    conditions: fieldGate('rising'),
    text:
      'There is nowhere left to march on. That should feel better than it does. Everything you have now has to be kept, ' +
      'by the same tired people who took it, and the likeliest to be lost is {place}. They will come once more, with ' +
      'whatever they have. So will you, except that you have to stand still to do it.',
    choices: holdChoices,
  },
  {
    ...FIELD,
    id: HOLD,
    trigger: 'chain',
    place: { pick: 'held' },
    conditions: [onSide('rising')],
    text:
      'So you will stand. Nobody cheers, but somebody lets out a long breath. Of all that the rising holds, {place} is ' +
      'the likeliest to be lost, and everyone at the table puts a finger on it at the same time. It is only a question ' +
      'of who will be there when they come.',
    choices: holdChoices,
  },
  {
    ...FIELD,
    id: 'a4.spine.07_field_z_nothing_held',
    conditions: fieldGate('rising'),
    text:
      'You spread out the map from habit. There is nothing on it that is yours. There are some people in the next ' +
      'gallery with their boots on, waiting to hear what you will do with them. The Golds are looking for you with ' +
      'dogs. You could do one more thing, and it had better be worth doing.',
    variants: [
      {
        text:
          'Somebody has drawn a map on the gallery wall, in chalk, for the look of it. It has no towns on it of yours. ' +
          'It has an arrow, which says US. You can hear them trying not to cough in the dark. They will do one more ' +
          'thing if you ask it, perhaps two. The Golds have brought dogs down into the upper levels.',
      },
    ],
    choices: [
      {
        label: 'Go into Lykos by the water main, and hold it',
        requires: [sonsStand],
        effects: [
          fielded,
          {
            k: 'roll',
            stat: 'might',
            dc: 13,
            pass: [
              { k: 'take', loc: 'loc_lykos', by: 'fac_sons', garrison: 20 },
              command(-15),
              morale(12),
              story('{player.name} came up into Lykos through the water main, and the mine rose again.', 'world'),
            ],
            fail: [health(-25), command(-20), sons(-10)],
            passText:
              'It is an hour under black water, holding the belt of the one in front. Then a hatch, and a laundry, and ' +
              'a woman with her arms full of sheets, who looks at you all and says, "Well, shut it behind you." By ' +
              'morning you have the lifts.',
            failText:
              'The main is not as dry as it was drawn. You lose the lamps first. You come out where you went in, fewer, ' +
              'and spend the night calling names down a pipe.',
          },
        ],
      },
      {
        label: 'Go out and meet them once, in the open, where people can see',
        effects: [
          fielded,
          health(-20),
          command(-15),
          morale(10),
          trust(1),
          { k: 'loc', loc: 'loc_yorkton', field: 'unrest', d: 12 },
        ],
        resultText:
          'It lasts about as long as you thought it would. People watch from the roofs. For weeks afterwards they will ' +
          'tell each other that there were hundreds of you.',
      },
      {
        label: 'Get as many out as you can, one family at a time',
        effects: [fielded, command(-20), morale(8), sons(-10), health(5)],
        resultText:
          'Laundry carts, a hearse, an ore barge with a false floor. You learn a great deal about false floors. Nobody ' +
          'will write a song about it, and there are children who will be thirty some day.',
      },
    ],
  },
];

/** The Sons hold something in the theatre, so a card about the place they hold can always follow. */
const SONS_HOLD: Condition = { k: 'any', of: [is('truce'), is('freed')] };

const strikeChoices: ChoiceDef[] = [
  {
    label: 'Go in at the head of your command',
    effects: [
      fielded,
      { k: 'war', op: 'start', attacker: 'patron', defender: 'fac_sons', target: 'place' },
      force('patron', 'reserve', 10),
      exposure(-10),
      morale(-10),
      trust(-1),
      {
        k: 'roll',
        stat: 'might',
        dc: 12,
        pass: [place(-20), command(-15)],
        fail: [place(-6), command(-28), health(-22)],
        passText:
          'You are through the outer works by noon. They fight like people defending a kitchen. When you pull back at ' +
          'dusk, half the lamps on that side do not come on.',
        failText:
          'They have dug, of course. They are miners. The ground goes from under your first company, and you spend the ' +
          'rest of the day getting the second one out.',
      },
    ],
  },
  {
    label: 'Stand off, and let the guns do it',
    effects: [
      fielded,
      { k: 'war', op: 'start', attacker: 'patron', defender: 'fac_sons', target: 'place' },
      place(-15),
      { k: 'loc', loc: 'place', field: 'resentment', d: 15 },
      command(-10),
      exposure(-6),
      trust(-1),
      morale(-20),
    ],
    resultText:
      'It takes two days, and you hardly need to be there. In the pauses you can hear a bell. It is a shift bell. Over ' +
      'in {place}, somebody is still ringing the hours.',
  },
  {
    label: 'Stop short, and send back for clearer orders',
    effects: [fielded, exposure(12), command(-5), morale(8)],
    resultText:
      'It takes them a week to be clearer. For a week your guns do not fire. You are asked in writing to account for it, ' +
      'and you do, at length, in a beautiful hand.',
  },
];

const goldFields: EventDef[] = [
  {
    ...FIELD,
    id: 'a4.spine.07_field_g1_defend',
    place: { pick: 'threatened' },
    conditions: [...fieldGate('gold'), SONS_HOLD],
    text:
      'The officers have given up quarrelling, and that frightens you more than the quarrels did. They agree on one ' +
      'thing: if the Sons are to be stopped anywhere it will be at {place}. There is one battle left in the army, ' +
      'perhaps. Yours is the only command that has slept. A pointer is put into your hand, and they make room for you ' +
      'at the map.',
    variants: [
      {
        text:
          'It has come down to arithmetic. The Society can fight for Mars once more, properly, and after that it can ' +
          'only write letters. {place} is where the Sons are or where they will be next. Somebody pours you a glass, ' +
          'and nobody else drinks. "We thought you," says the officer in the chair, "since you seem to understand ' +
          'them."',
      },
    ],
    choices: [
      {
        label: 'Put your whole command into {place}',
        requires: allIn,
        effects: [fielded, place(22), command(-28), exposure(-10), trust(-1), morale(-8)],
        resultText:
          'You do it well. You put the guns where you would least like to meet them, and you know exactly where that ' +
          'is. Every one of them points at the people you were born among.',
      },
      {
        label: 'Send {place} what you can spare, and say that it is all you have',
        effects: [fielded, place(8), command(-8), exposure(4), morale(-2)],
        resultText: 'They thank you for it. Somebody writes down the number, and somebody else asks to see the page.',
      },
      {
        label: 'Leave {place} to its garrison, and go at what the Sons hold',
        effects: [{ k: 'chain', event: STRIKE }],
      },
      {
        label: 'Move the garrison of {place} to the wrong side of it',
        tags: ['redInstinct'],
        effects: [
          fielded,
          place(-14),
          trust(1),
          morale(8),
          exposure(6),
          {
            k: 'roll',
            stat: 'cunning',
            dc: 12,
            pass: [morale(2)],
            fail: [exposure(14), command(-10)],
            passText:
              'There is a very good reason for it, with a diagram. Nobody will read the diagram until afterwards.',
            failText:
              'There is a very good reason for it, with a diagram. A major of engineers asks if he might borrow the ' +
              'diagram.',
          },
        ],
      },
    ],
  },
  {
    ...FIELD,
    id: 'a4.spine.07_field_g2_retake',
    place: { pick: 'held' },
    conditions: fieldGate('gold'),
    text:
      'There is nothing left to defend, so they have decided to attack. The officers’ table has fewer chairs at it than ' +
      'it had. Of everything the Sons hold, {place} looks the likeliest to be lost again, and you are to be the one who ' +
      'loses it for them. You have what is left of an army and one good road.',
    choices: strikeChoices,
  },
  {
    ...FIELD,
    id: STRIKE,
    trigger: 'chain',
    place: { pick: 'held' },
    conditions: [GOLD],
    text:
      'So it is to be {place}. Of what the Sons hold, it is the part they are least sure of. You have the glasses on it ' +
      'by the next evening. There is washing out. Somebody has painted over the crest on the gate, and has run out of ' +
      'paint before the end. Your officers are very pleased with the ground. They are waiting for you to be pleased ' +
      'with it too.',
    choices: strikeChoices,
  },
  {
    ...FIELD,
    id: 'a4.spine.07_field_gz_tunnels',
    conditions: fieldGate('gold'),
    text:
      'There is not a town on Mars with the rising’s colours on it. There are only the tunnels, and whoever is in them. ' +
      'You are given a list of shafts and a season to make sure. It is the last work of the war, says the order, and an ' +
      'honour. You know most of the shafts. You were a child in one of them.',
    variants: [
      {
        text:
          'The war has got very quiet, and gone underground. The rising holds no town. What is left of it lives in old ' +
          'workings with the lamps out, and you are sent to finish it, because you are said to have a feeling for ' +
          'tunnels. They mean it as a compliment. They have given you gas, dogs, and a map with a third of the ' +
          'galleries missing. You could draw in the rest.',
      },
    ],
    choices: [
      {
        label: 'Clear them, shaft by shaft, down to the last one',
        effects: [fielded, sons(-20), exposure(-12), command(-6), trust(-1), morale(-20), lykos('resentment', 12)],
        resultText:
          'You are thorough. At the bottom of the last one there is a stove, still warm, and seven bowls. You report ' +
          'the shaft clear, and by then it is.',
      },
      {
        label: 'Report them empty, and see that nobody checks',
        effects: [
          fielded,
          {
            k: 'roll',
            stat: 'cunning',
            dc: 11,
            pass: [sons(10), morale(10)],
            fail: [exposure(16), command(-8)],
            passText:
              'You write the same sentence thirty-one times: no sign of habitation. In the ninth shaft somebody had left ' +
              'you a cup of tea.',
            failText: 'A sergeant of the dogs says, respectfully, that his dogs do not agree with the report.',
          },
        ],
      },
      {
        label: 'Knock on the pipes before you go in',
        tags: ['redInstinct'],
        effects: [fielded, exposure(9), morale(12), trust(1), sons(4)],
        resultText:
          'Three, and a gap, and two: gas coming, get up and go. You do it at every shaft head, with a wrench, as if you ' +
          'were testing the metal. A Gray who grew up near a mine stops whistling.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// Beat 7: the reading of the map, and the endings

const readGate = (side: 'rising' | 'gold'): Condition[] => [
  flag('a4.beat7'),
  notFlag('a4.read'),
  notFlag(WAR_ENDING_FLAG),
  notFlag(FATE_FLAG),
  fromSeason(READ_FROM),
  onSide(side),
];

interface Ending {
  label: string;
  /** How the map read. */
  read: RisingOutcome;
  fate: Fate;
  status: EndStatus;
  /** The chronicle's last line. */
  line: string;
  text: string;
  requires?: Condition[];
  /** What else happens to the player, before the end. */
  extra?: Effect[];
}

const finish = (e: Ending): ChoiceDef => ({
  label: e.label,
  ...(e.requires ? { requires: e.requires } : {}),
  effects: [
    set('a4.read'),
    set(WAR_ENDING_FLAG, e.read),
    set(FATE_FLAG, e.fate),
    ...(e.extra ?? []),
    story(e.line, 'world'),
    { k: 'settle', status: e.status, text: e.text },
  ],
});

const FREED_LINE = 'The last great battle for Mars was over, and the Sons of Ares held Agea and Phobos.';
const TRUCE_LINE = 'The Society and the Sons of Ares signed a truce over Mars.';
const CRUSHED_LINE = 'The rising on Mars was over, and the Society said that it had never been much.';

const keepTheChair = finish({
  label: 'Keep the chair: somebody has to',
  read: 'freed',
  fate: 'won',
  status: 'won',
  line: `${FREED_LINE} {player.name} took charge in Agea.`,
  text:
    'You mean it to be for a season. There is grain to count, and there are houses that have not given in, and a fleet ' +
    'that may come, and you are good at it. By the second year people stand up when you enter a room, and you ask them ' +
    'not to. You sign things until the lamp goes out. By the fourth year they are still standing up, and you have ' +
    'stopped asking.',
});
const readTheDead = finish({
  label: 'Go down to the square with the Sons, and read out the dead',
  read: 'freed',
  fate: 'won',
  status: 'won',
  line: `${FREED_LINE} {player.name} read out the names of the dead.`,
  text:
    'It takes three days. The Sons read in turns, and when your voice goes, somebody holds the lamp and somebody else ' +
    'goes on. You had thought people would drift away. They bring bread and stay. After the last name nobody knows what ' +
    'to do, and then a child asks if it is finished. For today it is, and you all go and look for something to eat.',
  requires: [trustAt('>=', 2)],
});

const stayWithThem = finish({
  label: 'Stay with the ones who are staying',
  read: 'crushed',
  fate: 'died',
  status: 'dead',
  line: `${CRUSHED_LINE} {player.name} died with it.`,
  text:
    'You hold the gallery for most of a day, which is longer than anybody needed. There is time to talk, in the pauses. ' +
    'Nobody says anything worth writing down. Somebody has a joke about a Copper and a pitviper, and you never hear the ' +
    'end of it. The Society closes the shaft and takes it off the map. People in the next one can tell you where it was.',
});
const giveYourself = finish({
  label: 'Give yourself up, if they will let the others walk away',
  read: 'crushed',
  fate: 'died',
  status: 'dead',
  line: `${CRUSHED_LINE} {player.name} was hanged for it.`,
  text:
    'They keep to it, more or less. You are allowed to stand at the gate and count. Then it is a great deal of ceremony ' +
    'for one rope. The crowd has been told to jeer, and it is quiet, and in the quiet you can hear them, a long way off ' +
    'by now, on the road, still walking.',
});
const underground = finish({
  label: 'Go back underground, and be nobody',
  read: 'crushed',
  fate: 'underground',
  status: 'quiet',
  line: `${CRUSHED_LINE} Nobody could say what had become of {player.name}.`,
  text:
    'You keep a scarf over the scar, and take a dead man’s number and a place on the night shift, in a mine where nobody ' +
    'looks up. They notice how you hold a drill, and say nothing. Years go by down there without being told apart. Once, ' +
    'in the canteen, a boy is telling the story of the rising and has got all of it wrong, and you eat your soup and let ' +
    'him finish.',
});

const readings: EventDef[] = [
  {
    ...SPINE,
    id: 'a4.spine.08_read_a_freed_turned',
    conditions: [...readGate('rising'), is('freed'), flag(TURNED_FLAG)],
    title: 'The map',
    text:
      'A little after dawn the messages stop contradicting each other. The rising has Agea, and it has Phobos, and more ' +
      'besides. Whatever the houses still hold on Mars, they have lost the war for it. Somebody kisses you. Somebody ' +
      'else, across the room, does not. There will always be people here who remember which side you were on when it ' +
      'started, and they are quite right. All the same, there is a chair for you.',
    choices: [
      finish({
        label: 'Leave the chair empty, and ask what needs carrying',
        read: 'freed',
        fate: 'won',
        status: 'won',
        line: `${FREED_LINE} {player.name} would take no part in ruling there.`,
        text:
          'There is a great deal to carry. You carry flour, mostly, and then bricks. Some people cross the road when they ' +
          'see that face, and you have learned to let them. In the second winter a woman you do not know puts a cup of ' +
          'something hot into your hands and goes back in without a word. You came late. You are here now. You drink it.',
      }),
      keepTheChair,
      readTheDead,
    ],
  },
  {
    ...SPINE,
    id: 'a4.spine.08_read_b_freed',
    conditions: [...readGate('rising'), is('freed')],
    title: 'The map',
    text:
      'A little after dawn the messages stop contradicting each other. Agea is yours. So is Phobos, and the docks with ' +
      'it, and other places besides. Whatever the houses still hold on Mars, nothing leaves it by those docks now ' +
      'unless somebody with drill oil under their nails agrees. In Agea they have found a chair for you. A room full ' +
      'of people is waiting, quite politely, to be told what happens next.',
    variants: [
      {
        when: [flagIs(BARGAIN_FLAG, 'struck')],
        text:
          'Agea is yours, and Phobos over it, and more besides. They have found you a chair in Agea, and on the table in ' +
          'front of it is a paper with your name at the bottom: a bargain you shook hands on when you needed soldiers. ' +
          'Somebody has come about it already, and is waiting in the corridor. So is everyone else. They would like to ' +
          'know what happens next.',
      },
      {
        when: [flagIs(BARGAIN_FLAG, 'false')],
        text:
          'Agea is yours, and Phobos over it, and more besides. There is a chair for you, and a table, and the first ' +
          'letter on the table is about a promise you made when you needed rifles and did not mean a word of it. It ' +
          'asks, civilly, when. The room is waiting to hear what happens next, and so, it seems, is somebody else.',
      },
    ],
    choices: [
      finish({
        label: 'Give it to the clans, and go home',
        read: 'freed',
        fate: 'won',
        status: 'won',
        line: `${FREED_LINE} {player.name} gave up command there.`,
        text:
          'They argue for a month about who should have your chair, and then they take the chair away. There are towns ' +
          'still to be won, and other people go and win some of them. You have a room near the lift. Every morning you ' +
          'ride it up to the top, because you can, and stand there in the wind. Nobody ever asks to see a pass, and ' +
          'every time, for a second, you feel for one.',
      }),
      keepTheChair,
      readTheDead,
    ],
  },
  {
    ...SPINE,
    id: 'a4.spine.08_read_c_truce',
    conditions: [...readGate('rising'), is('truce')],
    title: 'The line',
    text:
      'The guns stop because nobody has anything left to put in them. The Sons still hold ground on Mars, and it is not ' +
      'enough, and nobody can move them off it. So there is to be a line. Somebody has ruled it on the map with a ' +
      'school pencil. On one side of it nobody owns anybody. It is not as long as you wanted. There is a paper to sign.',
    variants: [
      {
        when: [flag(TURNED_FLAG)],
        text:
          'The guns have stopped, for want of shells. The Sons have some of Mars, and not enough, and there is to be a ' +
          'line, and a paper about the line. You have stood on both sides of it. The Sons have asked you to look over ' +
          'the wording, since you know how those people write. It is a fair paper, for one of theirs. It is a smaller ' +
          'country than you turned your coat for.',
      },
      {
        when: [flagIs(BARGAIN_FLAG, 'struck')],
        text:
          'It ends for want of shells. The Sons hold some of Mars, and not enough, and round it somebody has ruled a ' +
          'line with a school pencil. On your side of it nobody owns anybody, apart from what you signed away when you ' +
          'needed soldiers. That is in the paper too, in a footnote. The rest of it is waiting for a name.',
      },
    ],
    choices: [
      finish({
        label: 'Sign it',
        read: 'truce',
        fate: 'won',
        status: 'won',
        line: `${TRUCE_LINE} {player.name} signed for the rising.`,
        text:
          'You sign, and there is a border. It has a hut on it, and a pole, and a Gray on one side and a Red on the other ' +
          'who have started to share their tobacco. Behind you there are people who belong to nobody. It is not Mars. ' +
          'You could walk across it in a few days, and in the first spring somebody does, only to be able to say so.',
      }),
      finish({
        label: 'Sign it, and start on the next tunnel the same night',
        read: 'truce',
        fate: 'won',
        status: 'won',
        line: `${TRUCE_LINE} {player.name} signed for the rising, and did not stop digging.`,
        text:
          'They have your name on a paper that says you will stop. You stop where they can see. Underneath, a yard a day, ' +
          'it goes on toward the people on the other side of the line, and you take your own shift at the face like ' +
          'everyone else. You will be old before it comes up anywhere. You find that you sleep very well.',
      }),
      finish({
        label: 'Let the clans choose somebody else to sign it',
        read: 'truce',
        fate: 'won',
        status: 'won',
        line: `${TRUCE_LINE} {player.name} would not put a name to it.`,
        text:
          'They argue until two in the morning and pick a cook, who reads every word before she signs and makes them ' +
          'change a comma. It is a small country. You are given a room in it, with a window, and people nod to you in the ' +
          'bread queue. You had not known how much you wanted to stand in a queue.',
      }),
    ],
  },
  {
    ...SPINE,
    // Last, and it asks nothing of the map: with no freed and no truce, this is what is left.
    id: 'a4.spine.08_read_z_crushed',
    conditions: readGate('rising'),
    title: 'What is left',
    text:
      'There is no map any more. Somebody used it to light the stove, and nobody minded. The rising does not hold a ' +
      'street on Mars. You have the people in this gallery, and you can hear the drills of the ones coming to dig you ' +
      'out: good drills, well kept, with Reds working them. There is a way out at the back for a few, if they go now ' +
      'and go quietly.',
    variants: [
      {
        when: [flag(TURNED_FLAG)],
        text:
          'You came over late, and it is ending early. The rising does not hold a street on Mars. You have the people ' +
          'in this gallery. They have stopped being careful of what they say in front of you, and you would not have ' +
          'missed that. You can hear drills. There is a way out at the back for a few, if they go now and go quietly, ' +
          'and one of them is holding out your coat.',
      },
      {
        when: [flagIs(BARGAIN_FLAG, 'struck')],
        text:
          'You made a bargain to keep this alive, and here is what it bought: one gallery, some rifles, and the drills ' +
          'coming. The rising does not hold a street on Mars. Nobody in here has mentioned the bargain. There is a way ' +
          'out at the back for a few, if they go now and go quietly, and they are all being very polite about who.',
      },
    ],
    choices: [stayWithThem, giveYourself, underground],
  },
  {
    ...SPINE,
    id: 'a4.spine.08_read_g1_freed',
    conditions: [...readGate('gold'), is('freed')],
    title: 'The wrong side',
    text:
      'It is over, and you are on the wrong side of it. The Sons have Agea, and they have Phobos, and there is singing in ' +
      'streets where it used to be a hanging matter. Whatever else the houses still hold, they will not get those back. ' +
      'A few officers mean to make a stand, for the look of it. There is a ship on a private field with one place in it. ' +
      'You go to the mirror to think, and there is that face.',
    variants: [
      {
        when: [trustAt('<=', 0)],
        text:
          'The Sons have Agea, and Phobos, and the war for Mars is lost. They asked you to be part of it, and in the end ' +
          'they stopped asking. A few officers mean to make a stand, for the look of it. There is a ship on a private ' +
          'field with one place in it. And there is the glass, with your face in it, or anyhow the face you kept.',
      },
    ],
    choices: [
      finish({
        label: 'Make the stand with the officers',
        read: 'freed',
        fate: 'died',
        status: 'dead',
        line: `${FREED_LINE} {player.name} died fighting them.`,
        text:
          'You die in a doorway in a good coat, facing the right way, beside people who never knew your name. The Reds who ' +
          'come through afterwards turn you over to look at the scar on your cheek. One of them says that this one ' +
          'fought like a miner. The others laugh, and they go on into the house.',
      }),
      finish({
        label: 'Take the place on the ship to Luna',
        read: 'freed',
        fate: 'fled',
        status: 'won',
        line: `${FREED_LINE} {player.name} got away to Luna.`,
        extra: [{ k: 'move', to: 'loc_luna' }],
        text:
          'They give you rooms on Luna, a pension, and a seat at dinners, where you are asked what it was like. You are ' +
          'good at telling it. You have kept everything: the rank, the scar, the face. On clear nights Mars comes up in ' +
          'the east window, small and red, like a lamp at the far end of a gallery. You have the bed moved, and later on ' +
          'you have the window bricked in.',
      }),
      finish({
        label: 'Take off the coat, and walk in among them',
        read: 'freed',
        fate: 'unmasked',
        status: 'quiet',
        line: `${FREED_LINE} {player.name} walked in among them, and gave the name of a clan.`,
        extra: [{ k: 'unmask' }],
        text:
          'You cut your hair with a field knife and go in at the gate with ten thousand others who are looking for ' +
          'somebody. At the long table a girl with ink on her chin is writing people down. You say your name. "Clan?" she ' +
          'says, and then she looks up and sees your face. You tell her. It is a long moment. "Next," she says, and gives ' +
          'you the bread.',
      }),
    ],
  },
  {
    ...SPINE,
    id: 'a4.spine.08_read_g2_truce',
    conditions: [...readGate('gold'), is('truce')],
    title: 'Across the table',
    text:
      'Neither side can finish it, so there is to be a truce, and somebody has to sign for the Society. They choose you. ' +
      'You have fought the Sons, and that seems to be thought a qualification. The table is a door laid over two barrels. ' +
      'The four people across it came up out of the mines, and you have not said a word yet, because you know from ' +
      'their voices which shafts.',
    variants: [
      {
        when: [{ k: 'player', field: 'exposure', op: '>=', v: 60 }],
        text:
          'There is to be a truce, and you are to sign it for the Society. Some of the people who chose you have been ' +
          'talking about you behind their hands, and would like to see you sit opposite the Sons in a good light. The ' +
          'table is a door laid over two barrels. There are four miners across it. One of them has your accent, the one ' +
          'you left behind, and you keep your eyes on the paper.',
      },
      {
        when: [trustAt('<=', 0)],
        text:
          'There is to be a truce, since nobody can afford anything else, and you are to sign it for the Society. The ' +
          'table is a door laid over two barrels. The four people across it are Sons, up out of the mines, and they ' +
          'know exactly what you are and what you chose. They could say it, aloud, in front of everyone. They look at ' +
          'you, all four, and pass you the pen.',
      },
    ],
    choices: [
      finish({
        label: 'Sign where they show you',
        read: 'truce',
        fate: 'signed',
        status: 'won',
        line: `${TRUCE_LINE} {player.name} signed for the Society.`,
        text:
          'Your signature is much admired. The line runs where they said it would, and you have a house on the better side ' +
          'of it, on a hill. On feast days, when the wind is right, there is music from over there. Your guests ask what ' +
          'on Mars that noise is. You say that you have no idea, and you go in last.',
      }),
      finish({
        label: 'Give them one more village than you were told to',
        read: 'truce',
        fate: 'signed',
        status: 'won',
        line: `${TRUCE_LINE} {player.name} signed for the Society, and gave the Sons a village too many.`,
        text:
          'You move the pencil by the width of a finger. It is a slip, you explain afterwards, for years, to one committee ' +
          'after another. It costs you every promotion you might have had. There are nine hundred people under that ' +
          'finger. You will never meet any of them. You go and look at it on the map sometimes, when it has been a bad day.',
      }),
      finish({
        label: 'Sign, and say goodbye to them in the mine tongue',
        read: 'truce',
        fate: 'signed',
        status: 'won',
        line: `${TRUCE_LINE} {player.name} signed for the Society.`,
        text:
          'You say it quietly, as you gather up the pens. It is only what you say at the lift when somebody else is going ' +
          'on shift. The oldest of the four stops with one arm in his coat. He looks at you as if across a great deal of ' +
          'water. Then he says the other half of it, and goes, and there is a country between you.',
      }),
    ],
  },
  {
    ...SPINE,
    // As on the rising side: the last card, for a map with nothing else to read.
    id: 'a4.spine.08_read_gz_crushed',
    conditions: readGate('gold'),
    title: 'The triumph',
    text:
      'You have won. The rising does not hold a street on Mars, and they are giving you a triumph for it. There are ' +
      'flowers, and white horses, and a boy to stand behind you and hold the laurel over your head. The route is lined ' +
      'with Reds, brought up for the day in clean shirts. They have been told when to cheer. You have been told to look ' +
      'straight ahead.',
    variants: [
      {
        when: [trustAt('<=', 0)],
        text:
          'You have won. The rising does not hold a street on Mars. For that they are giving you white horses, and a ' +
          'laurel, and a day named after you. Reds have been brought up in clean shirts to line the route. The Sons ' +
          'gave up on you some time ago, and there are not many of them now to say what you were. You have been told to ' +
          'look straight ahead.',
      },
      {
        when: [HANGED],
        text:
          'You have won. The rising does not hold a street on Mars, and you are to have a triumph: white horses, ' +
          'flowers, a laurel held over your head. The last time a crowd of Reds was brought out to look at you, there ' +
          'was a rope. These have clean shirts, and have been told when to cheer. Your collar is tight. You have been ' +
          'told to look straight ahead.',
      },
    ],
    choices: [
      finish({
        label: 'Look straight ahead',
        read: 'crushed',
        fate: 'won',
        status: 'won',
        line: `${CRUSHED_LINE} {player.name} was given a triumph.`,
        text:
          'You do it perfectly. There is a statue, afterwards, and it is a good likeness of the face. School parties are ' +
          'taken to see it. They are told that you had an almost uncanny understanding of the lowColors. You live for a ' +
          'very long time, as Golds do, and it never comes out. After a while you notice that you have stopped waiting ' +
          'for it to.',
      }),
      finish({
        label: 'Ask for Lykos as your reward',
        read: 'crushed',
        fate: 'won',
        status: 'won',
        line: `${CRUSHED_LINE} {player.name} asked for Lykos, and was given it.`,
        text:
          'They think it is a joke, and then a kind of modesty. You are a good master. You take the quota down a tenth and ' +
          'have the lamps replaced. You see to it that nobody is hanged on a feast day. When you walk the galleries they ' +
          'stop work and look at the floor, every one of them, and you go by, and somewhere behind you, when you are far ' +
          'enough off, it starts: very low, not quite a song.',
      }),
      finish({
        label: 'Look at them',
        read: 'crushed',
        fate: 'won',
        status: 'won',
        line: `${CRUSHED_LINE} {player.name} was given a triumph.`,
        text:
          'You look at them all the way down the route, one after another. You are looking for somebody, and it is a mile ' +
          'long. They cheer when they are told to. Near the end an old man is not cheering. He is looking back at you, ' +
          'with his head on one side, puzzled, as if you had someone’s walk. Then the horses go on. You have won ' +
          'everything there is, and you have it still.',
      }),
    ],
  },
];

// ---------------------------------------------------------------------------------------------------------------
// The Act 4 confrontation, for the Gold side (an unmasked player has nothing left to be accused of)

const confrontReset = exposure(CONFRONT_RESET - CONFRONT_EXPOSURE);
const exposedEnd = (text: string): Effect => ({ k: 'end', status: 'exposed', text });

/** Act 3's three kinds of keeper (act3/spine.ts), by the tag that marks each. */
const KEEPERS: readonly { key: string; tag: string }[] = [
  { key: 'keeper', tag: 'a2-keeper' },
  { key: 'ares', tag: 'ares' },
  { key: 'friend', tag: 'a2-friend' },
];

const CONFRONT_TEXT =
  'You are sent for at an hour when nobody is sent for, and they lace the tent shut behind you. On the map table, on ' +
  'top of the map, is the rest of it: a mine registry, a list of words you have used in front of the men, a drawing ' +
  'of the scar under your hair. "It seems we have been looking for Reds on the wrong side of the lines," says the ' +
  'officer in the chair. "Do explain. Take your time over the vowels."';

/** `seen` names the keeper in the tent, or nobody. */
const confrontVariants = (seen: string): TextVariant[] => [
  {
    text:
      'There are six officers in the tent, and none of them gets up. Somebody has been putting you together for weeks: ' +
      'the lowColors you were soft with, the slang, a page from a mine registry, the scar under your hair. In peacetime ' +
      'it would have been gossip. "There is a war on," says the one in the chair, almost sorry about it, "so we shall ' +
      `have to be quick. Say something. Anything you like."${seen}`,
  },
  {
    text:
      'It starts as supper. There is a cloth on the map table, and they let you sit down before anybody laces the tent ' +
      'shut. Then the plates go, and under the cloth is a mine registry, and a drawing of the scar under your hair, and ' +
      'a list of words that no Gold uses, each with a date. "Somebody here talks in their sleep," says the officer in ' +
      `the chair. "We thought we would ask you awake."${seen}`,
  },
  {
    when: [isSons],
    text:
      'They lace the tent shut. "We looked for your house," says the officer in the chair, "to be fair to you. You have ' +
      'not got one." The rest of it is on the map table: a mine registry, a list of odd words, a drawing of the scar ' +
      'under your hair. Outside, somebody is being marched past in chains, singing, and all of them watch to see ' +
      `whether you know the tune.${seen}`,
  },
  {
    when: [flag('a3.keeper_saved')],
    text:
      'Once already you have been accused, and somebody swore it was a lie. The file has only got thicker since: the ' +
      'lowColors you were soft with, the words, the scar under your hair. They have laced the tent shut. "Nobody to speak ' +
      'for you this time," says the officer in the chair, looking round. "What a pity. Go on, then. In your own ' +
      `words."${seen}`,
  },
];

const confrontRolls: ChoiceDef[] = [
  {
    label: 'Ask which of them has held a line this month',
    effects: [
      {
        k: 'roll',
        stat: 'bearing',
        dc: CONFRONT_DC,
        pass: [confrontReset, story('{player.name} was accused in the command tent, and stared the accusers down.')],
        fail: [
          exposedEnd(
            'It is a good speech, and it is nearly enough. Then someone outside calls the change of shift, and before you ' +
              'can stop it your hand has gone to a lamp that is not on your belt. They all see. It is very quiet. They ' +
              'do it that night, against the wagons, and the report says that you fell in action.',
          ),
        ],
        passText:
          'You ask it pleasantly, and go round the tent by name. By the fourth name they are looking at the map again. ' +
          'Somebody unlaces the door for you.',
      },
    ],
  },
  {
    label: 'Give them a better Red to look for',
    effects: [
      {
        k: 'roll',
        stat: 'cunning',
        dc: CONFRONT_DC,
        pass: [
          confrontReset,
          morale(-10),
          story('{player.name} was accused in the command tent, and gave the accusers another name.'),
        ],
        fail: [
          exposedEnd(
            'You give them a name, and they are ahead of you: they asked that one yesterday, and what they got was yours. ' +
              'The Society is short of time, and wastes none of it. They take back the coat first. It is a good coat, and ' +
              'there is somebody waiting for it.',
          ),
        ],
        passText:
          'There is a clerk with a cough and no family who has been selling boots. You let them get there by themselves. ' +
          'By midnight he has confessed to everything, and you have learned what a face like yours is for.',
      },
    ],
  },
];

const CONFRONT_BASE = { act: 4, kind: 'spine', trigger: 'confrontation', title: 'The laced tent' } as const;

const confrontations: EventDef[] = [
  ...KEEPERS.map((k, i): EventDef => ({
    ...CONFRONT_BASE,
    id: `a4.spine.confront_${letter(i)}_${k.key}`,
    cast: { keeper: { tags: [k.tag], opinion: [KEEPER_SAFE_OPINION, 100] } },
    conditions: [
      GOLD,
      { k: 'cast', role: 'keeper', field: 'knowsSecret', op: '==', v: true },
      notFlag('a3.keeper_saved'),
    ],
    text: `${CONFRONT_TEXT} {keeper.name} is standing at the back, by the lamp.`,
    variants: confrontVariants(' {keeper.name} is standing at the back, by the lamp.'),
    choices: [
      ...confrontRolls,
      {
        label: 'Look at {keeper.firstName}, who has kept your secret',
        effects: [
          confrontReset,
          set('a3.keeper_saved'),
          opinion('keeper', -15),
          morale(-10),
          story('{player.name} was accused in the command tent, and {keeper.name} swore the charge was a lie.'),
        ],
        resultText:
          '{keeper.firstName} lets it go on just long enough, and then tells them, wearily, a story about you and a pack ' +
          'of dogs. It is so long and so dull that nobody could have made it up. Outside, not looking at you, ' +
          '{keeper.firstName} says: "That was the only one I had."',
      },
    ],
  })),
  {
    ...CONFRONT_BASE,
    id: 'a4.spine.confront_z',
    conditions: [GOLD],
    text: CONFRONT_TEXT,
    variants: confrontVariants(''),
    choices: confrontRolls,
  },
];

export const act4Finale: readonly EventDef[] = [
  ...risingOffers,
  ...goldOffers,
  ...friendCards,
  ...barricades,
  ...risingFields,
  ...goldFields,
  ...readings,
  ...confrontations,
];
