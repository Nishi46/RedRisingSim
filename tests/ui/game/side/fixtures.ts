// Hand-built side-tab views with the prototype's seed 42 values, Winter 738 (game.md § Side tabs; prototype.html).

import type {
  ChronSeason,
  FacId,
  HouseRow,
  LocId,
  NpcId,
  PersonMemory,
  PersonRow,
  RumourRow,
  VisibleWorld,
} from '../../../../src/sim';

const fac = (id: string, name: string) => ({ id: id as FacId, name });
const loc = (id: string, name: string) => ({ id: id as LocId, name });
const npc = (id: string, name: string) => ({ id: id as NpcId, name });

const held = (id: string, name: string, initial: string, temperament: string, kind = 'house') => ({
  ...fac(id, name),
  mark: { initial, temperament, kind },
});
const AUGUSTUS = held('fac_augustus', 'House Augustus', 'A', 'cunning');
const BELLONA = held('fac_bellona', 'House Bellona', 'B', 'martial');
const SOVEREIGN = held('fac_sovereign', 'The Sovereign (House Lune)', 'L', 'cunning', 'throne');

const rumour = (id: string, name: string, controller: RumourRow['controller'], band: RumourRow['band']) => ({
  location: loc(id, name),
  controller,
  band,
});

export const lykosWorld: VisibleWorld = {
  here: {
    location: loc('loc_lykos', 'Lykos'),
    controller: AUGUSTUS,
    unrest: 56,
    band: 'restless',
    oppression: 66,
    garrison: 15,
    he3: { shipped: 86.5, quota: 100, short: true },
  },
  been: [],
  rumours: [
    rumour('loc_olympia', 'Olympia', BELLONA, 'restless'),
    rumour('loc_yorkton', 'Yorkton', AUGUSTUS, 'quiet'),
    rumour('loc_luna', 'Luna / Hyperion', SOVEREIGN, 'quiet'),
  ],
};

/** Act 2: at Yorkton, Lykos left behind in Summer 739 (turn 9 from 737). */
export const yorktonWorld: VisibleWorld = {
  here: {
    location: loc('loc_yorkton', 'Yorkton'),
    controller: AUGUSTUS,
    unrest: 18,
    band: 'quiet',
    oppression: 45,
    garrison: 15,
    he3: null,
  },
  been: [{ ...lykosWorld.here, unrest: 61, asOfTurn: 9 }],
  rumours: [rumour('loc_olympia', 'Olympia', BELLONA, 'uneasy')],
};

export const houses: HouseRow[] = [
  {
    faction: fac('fac_sovereign', 'The Sovereign (House Lune)'),
    kind: 'throne',
    temperament: 'cunning',
    power: 'mighty',
    conflicts: [],
    reputation: 0,
    reputationWord: 'unknown',
    holds: ['Earth', 'Luna / Hyperion', 'Phobos', 'The Institute'],
    alive: true,
    initial: 'L',
  },
  {
    faction: fac('fac_augustus', 'House Augustus'),
    kind: 'house',
    temperament: 'cunning',
    power: 'strong',
    conflicts: ['at war with House Bellona over Olympia'],
    reputation: 2,
    reputationWord: 'a name',
    holds: ['Agea', 'Lykos', 'Yorkton'],
    alive: true,
    initial: 'A',
  },
  {
    faction: fac('fac_bellona', 'House Bellona'),
    kind: 'house',
    temperament: 'martial',
    power: 'strong',
    conflicts: ['at war with House Augustus over Olympia'],
    reputation: 0,
    reputationWord: 'unknown',
    holds: ['Olympia'],
    alive: true,
    initial: 'B',
  },
  {
    faction: fac('fac_sons', 'The Sons of Ares'),
    kind: 'rebellion',
    temperament: 'cunning',
    power: 'weak',
    conflicts: [],
    reputation: 16,
    reputationWord: 'noticed',
    holds: [],
    alive: true,
    initial: 'S',
  },
];

const person = (
  id: string,
  name: string,
  role: string,
  group: PersonRow['group'],
  opinion: number,
  word: PersonRow['word'],
  death: string | null = null,
): PersonRow => ({
  npc: npc(id, name),
  color: 'red',
  role,
  group,
  alive: death === null,
  death,
  opinion,
  word,
  memories: [],
});

export const people: PersonRow[] = [
  person('npc_0001', 'Sorcha', 'your mother', 'family', 70, 'devoted'),
  person('npc_0002', 'Tadhg', 'your brother, a helldiver', 'family', 55, 'warm'),
  person('npc_0003', 'Brigid', 'your wife', 'family', 0, 'neutral', 'hanged · Winter 738'),
  person('npc_0004', 'Faolan', 'the clan’s elder', 'clan', 20, 'warm'),
  person('npc_0005', 'Narol', 'from Lambda, talks too much', 'others', -25, 'cold'),
];

const memory = (season: string, note: string, kind: PersonMemory['kind'] = 'saved', turn = 0): PersonMemory => ({
  kind,
  turn,
  season,
  note,
});

/** NPC memory (ticket 7.3): one, several, a long note, and a memory of someone dead; Faolan remembers nothing. */
export const rememberingPeople: PersonRow[] = people.map((p) => {
  const memories: Record<string, PersonMemory[]> = {
    npc_0001: [memory('Winter 738', 'you took the morning shift so she could see Brigid buried', 'owed')],
    npc_0002: [
      memory('Autumn 738', 'you took the blame for his short count', 'saved'),
      memory('Spring 738', 'you pulled him from the cave-in at the low tunnel', 'saved'),
      memory('Spring 737', 'you lied to the Grays about where he was on Laurel day', 'spared'),
    ],
    npc_0003: [memory('Autumn 737', 'you married her in the low tunnel, with the whole clan dancing', 'witnessed')],
    npc_0005: [
      memory(
        'Winter 738',
        'you hid him in your bunk for three nights while the Grays searched every hab in Omicron, and never asked what he had done',
        'owed',
      ),
    ],
  };
  return { ...p, memories: memories[p.npc.id] ?? [] };
});

export const chronicle: ChronSeason[] = [
  {
    turn: 7,
    season: 'Winter 738',
    entries: [
      {
        id: 'we_00040',
        tag: 'shortfall',
        tone: 'he3',
        text: 'The Sovereign’s He-3 quota fell short by 13.5: 86.5 shipped of 100 demanded.',
      },
      {
        id: 'we_00041',
        tag: 'knights',
        tone: 'order',
        text: 'The Sovereign sent Olympic Knights into Lykos; Sons of Ares cells were broken.',
      },
    ],
  },
  {
    turn: 6,
    season: 'Autumn 738',
    entries: [{ id: 'we_00030', tag: 'you', tone: 'story', text: 'You worked the double shift. Sixteen hours.' }],
  },
];
