import type { NpcDef } from '../sim/types';

// WORLD_BIBLE.md §7: the book-one cast at the 737 PCE start. Ages without a canon source are estimates, and
// loyalty/ambition are tuning values. Secrets live in tags ('secret-member', 'half-red', 'hidden-ambition', …)
// so the sim can reveal them later. The 542nd class starts at family seats and enters the Institute in March 738.
// One character per line, like the bible's §7 table.
// prettier-ignore
export const npcs: NpcDef[] = [
  // Lykos: Darrow's family and clan Lambda
  { id: 'npc_darrow', name: 'Darrow of Lykos', color: 'red', age: 16, faction: null, location: 'loc_lykos', traits: ['brave', 'proud', 'gifted'], loyalty: 60, ambition: 50, tags: ['family', 'lambda', 'helldiver'] },
  { id: 'npc_eo', name: 'Eo of Lykos', color: 'red', age: 16, faction: null, location: 'loc_lykos', traits: ['idealistic', 'defiant'], loyalty: 70, ambition: 40, tags: ['family', 'lambda', 'pregnant'] },
  { id: 'npc_narol', name: 'Narol', color: 'red', age: 35, faction: null, location: 'loc_lykos', traits: ['bitter', 'brave'], loyalty: 60, ambition: 30, tags: ['family', 'lambda', 'sons-contact'] },
  { id: 'npc_kieran', name: 'Kieran', color: 'red', age: 19, faction: null, location: 'loc_lykos', traits: ['loyal'], loyalty: 70, ambition: 20, tags: ['family', 'lambda'] },
  { id: 'npc_leanna', name: 'Leanna', color: 'red', age: 18, faction: null, location: 'loc_lykos', traits: [], loyalty: 70, ambition: 20, tags: ['family', 'lambda'] },
  { id: 'npc_deanna', name: 'Deanna', color: 'red', age: 35, faction: null, location: 'loc_lykos', traits: ['stoic'], loyalty: 80, ambition: 10, tags: ['family', 'lambda'] },
  { id: 'npc_dio', name: 'Dio', color: 'red', age: 14, faction: null, location: 'loc_lykos', traits: [], loyalty: 70, ambition: 10, tags: ['eo-family', 'lambda'] },
  { id: 'npc_loran', name: 'Loran', color: 'red', age: 16, faction: null, location: 'loc_lykos', traits: ['cheerful'], loyalty: 60, ambition: 30, tags: ['family', 'lambda'] },

  // Lykos: the player's own people, Clan Omicron (docs/ACT1_STORY.md). Original characters, never tagged 'family' or
  // 'lambda', so no card casts Darrow's family as the player's. Their names are outside the filler name table.
  { id: 'npc_sorcha', name: 'Sorcha', color: 'red', age: 38, faction: null, location: 'loc_lykos', traits: ['stoic', 'kind'], loyalty: 70, ambition: 10, tags: ['player-family', 'omicron', 'parent'] },
  { id: 'npc_tadhg', name: 'Tadhg', color: 'red', age: 19, faction: null, location: 'loc_lykos', traits: ['reckless', 'cheerful'], loyalty: 60, ambition: 30, tags: ['player-family', 'omicron', 'sibling', 'helldiver'] },
  { id: 'npc_brigid', name: 'Brigid', color: 'red', age: 16, faction: null, location: 'loc_lykos', traits: ['defiant', 'idealistic'], loyalty: 60, ambition: 40, tags: ['player-family', 'omicron', 'beloved'] },
  { id: 'npc_faolan', name: 'Faolan', color: 'red', age: 55, faction: null, location: 'loc_lykos', traits: ['weary', 'cunning'], loyalty: 60, ambition: 10, tags: ['omicron', 'elder'] },

  // Lykos: the administration
  { id: 'npc_podginus', name: 'Timony cu Podginus', color: 'copper', age: 50, faction: 'fac_augustus', location: 'loc_lykos', traits: ['greedy', 'petty'], loyalty: 50, ambition: 40, tags: ['mine-magistrate', 'laurel-rigged'] },
  { id: 'npc_dan', name: 'Dan the Ugly', color: 'gray', age: 40, faction: 'fac_augustus', location: 'loc_lykos', traits: ['cruel'], loyalty: 60, ambition: 30, tags: ['garrison-captain'] },

  // The Sons of Ares
  { id: 'npc_fitchner', name: 'Fitchner au Barca', color: 'gold', age: 45, faction: 'fac_sons', location: 'loc_institute', traits: ['cunning', 'irreverent'], loyalty: 95, ambition: 60, tags: ['ares', 'proctor', 'secret-member', 'carve-plan'] },
  { id: 'npc_dancer', name: "Dancer O'Faran", color: 'red', age: 45, faction: 'fac_sons', location: 'loc_yorkton', traits: ['patient', 'cunning'], loyalty: 90, ambition: 40, tags: ['sons-cell', 'sons-leader', 'carve-plan'] },
  { id: 'npc_harmony', name: 'Harmony', color: 'red', age: 35, faction: 'fac_sons', location: 'loc_yorkton', traits: ['ruthless', 'zealous'], loyalty: 90, ambition: 50, tags: ['sons-cell'] },
  { id: 'npc_mickey', name: 'Mickey', color: 'violet', age: 35, faction: 'fac_sons', location: 'loc_yorkton', traits: ['brilliant', 'mercenary'], loyalty: 30, ambition: 60, tags: ['carver', 'paid', 'carve-plan'] },
  { id: 'npc_evey', name: 'Evey', color: 'pink', age: 25, faction: 'fac_sons', location: 'loc_yorkton', traits: ['kind'], loyalty: 80, ambition: 20, tags: ['sons-cell'] },
  { id: 'npc_matteo', name: 'Matteo', color: 'pink', age: 35, faction: 'fac_sons', location: 'loc_yorkton', traits: ['refined', 'patient'], loyalty: 85, ambition: 20, tags: ['sons-cell', 'etiquette-tutor', 'quicksilver-spouse'] },
  { id: 'npc_titus', name: 'Titus', color: 'gold', age: 16, faction: 'fac_sons', location: 'loc_agea', traits: ['brutal', 'vengeful'], loyalty: 70, ambition: 60, tags: ['542nd-class', 'carved', 'secret-member'] },
  { id: 'npc_regulus', name: 'Regulus ag Sun', color: 'silver', age: 55, faction: null, location: 'loc_phobos', traits: ['greedy', 'pragmatic'], loyalty: 60, ambition: 70, tags: ['quicksilver', 'sons-financier'] },

  // Luna: the Sovereign's court
  { id: 'npc_octavia', name: 'Octavia au Lune', color: 'gold', age: 75, faction: 'fac_sovereign', location: 'loc_luna', traits: ['cunning', 'cold'], loyalty: 90, ambition: 80, tags: ['sovereign'] },
  { id: 'npc_lysander', name: 'Lysander au Lune', color: 'gold', age: 6, faction: 'fac_sovereign', location: 'loc_luna', traits: ['curious'], loyalty: 80, ambition: 10, tags: ['heir'] },
  { id: 'npc_magnus', name: 'Magnus au Grimmus', color: 'gold', age: 97, faction: 'fac_sovereign', location: 'loc_luna', traits: ['ruthless', 'loyal'], loyalty: 95, ambition: 40, tags: ['ash-lord', 'archimperator'] },
  { id: 'npc_aja', name: 'Aja au Grimmus', color: 'gold', age: 45, faction: 'fac_sovereign', location: 'loc_luna', traits: ['lethal', 'loyal'], loyalty: 95, ambition: 40, tags: ['olympic-knight'] },

  // Mars: unaligned
  { id: 'npc_lorn', name: 'Lorn au Arcos', color: 'gold', age: 90, faction: null, location: 'loc_agea', traits: ['honorable', 'weary'], loyalty: 50, ambition: 10, tags: ['former-olympic-knight', 'drafter'] },
  { id: 'npc_sevro', name: 'Sevro au Barca', color: 'gold', age: 16, faction: null, location: 'loc_institute', traits: ['feral', 'loyal'], loyalty: 70, ambition: 40, tags: ['542nd-class', 'half-red'] },
  { id: 'npc_roque', name: 'Roque au Fabii', color: 'gold', age: 16, faction: null, location: 'loc_agea', traits: ['poetic', 'loyal'], loyalty: 70, ambition: 30, tags: ['542nd-class'] },
  { id: 'npc_tactus', name: 'Tactus au Rath', color: 'gold', age: 16, faction: null, location: 'loc_agea', traits: ['reckless'], loyalty: 40, ambition: 50, tags: ['542nd-class'] },

  // House Augustus
  { id: 'npc_nero', name: 'Nero au Augustus', color: 'gold', age: 68, faction: 'fac_augustus', location: 'loc_agea', traits: ['proud', 'ruthless'], loyalty: 90, ambition: 85, tags: ['archgovernor'] },
  { id: 'npc_adrius', name: 'Adrius au Augustus', color: 'gold', age: 16, faction: 'fac_augustus', location: 'loc_agea', traits: ['sociopathic', 'brilliant'], loyalty: 15, ambition: 100, tags: ['542nd-class', 'jackal', 'hidden-ambition', 'claudius-plot'] },
  { id: 'npc_virginia', name: 'Virginia au Augustus', color: 'gold', age: 16, faction: 'fac_augustus', location: 'loc_agea', traits: ['clever', 'compassionate'], loyalty: 50, ambition: 50, tags: ['542nd-class', 'mustang'] },

  // House Bellona
  { id: 'npc_tiberius', name: 'Tiberius au Bellona', color: 'gold', age: 62, faction: 'fac_bellona', location: 'loc_olympia', traits: ['proud', 'vengeful'], loyalty: 90, ambition: 75, tags: ['imperator'] },
  { id: 'npc_karnus', name: 'Karnus au Bellona', color: 'gold', age: 25, faction: 'fac_bellona', location: 'loc_olympia', traits: ['brutal'], loyalty: 70, ambition: 60, tags: ['peerless-scarred', 'claudius-plot'] },
  { id: 'npc_cassius', name: 'Cassius au Bellona', color: 'gold', age: 16, faction: 'fac_bellona', location: 'loc_olympia', traits: ['charming', 'proud'], loyalty: 85, ambition: 55, tags: ['542nd-class'] },
  { id: 'npc_julian', name: 'Julian au Bellona', color: 'gold', age: 16, faction: 'fac_bellona', location: 'loc_olympia', traits: ['gentle'], loyalty: 85, ambition: 20, tags: ['542nd-class'] },

  // House Telemanus
  { id: 'npc_kavax', name: 'Kavax au Telemanus', color: 'gold', age: 55, faction: 'fac_telemanus', location: 'loc_agea', traits: ['jovial', 'loyal'], loyalty: 95, ambition: 30, tags: [] },
  { id: 'npc_pax', name: 'Pax au Telemanus', color: 'gold', age: 16, faction: 'fac_telemanus', location: 'loc_agea', traits: ['huge', 'loyal'], loyalty: 90, ambition: 30, tags: ['542nd-class'] },

  // House Julii
  { id: 'npc_agrippina', name: 'Agrippina au Julii', color: 'gold', age: 55, faction: 'fac_julii', location: 'loc_agea', traits: ['cunning', 'proud'], loyalty: 80, ambition: 80, tags: [] },
  { id: 'npc_victra', name: 'Victra au Julii', color: 'gold', age: 20, faction: 'fac_julii', location: 'loc_agea', traits: ['fierce', 'proud'], loyalty: 60, ambition: 60, tags: [] },
  { id: 'npc_antonia', name: 'Antonia au Severus-Julii', color: 'gold', age: 16, faction: 'fac_julii', location: 'loc_agea', traits: ['cruel', 'cunning'], loyalty: 40, ambition: 80, tags: ['542nd-class'] },

  // The Rim
  { id: 'npc_romulus', name: 'Romulus au Raa', color: 'gold', age: 45, faction: 'fac_rim', location: 'loc_rim', traits: ['honorable', 'proud'], loyalty: 85, ambition: 50, tags: ['moon-lord', 'archgovernor'] },
];
