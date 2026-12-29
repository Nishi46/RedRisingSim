import type { EventDef } from '../../../sim/events/dsl';
import { act3Ambient } from './ambient';
import { act3Books } from './books';
import { act3Heads } from './heads';
import { act3Memory } from './memory';
import { act3Regents } from './regents';
import { act3Spine } from './spine';

// Act 3, the Court (docs/ACT3_STORY.md): the spine's seven beats from the Oath (three openings) to the Strike, with
// the Act 3 confrontation (spine.ts), the ambient pool (ambient.ts), and the callbacks that pay off NPC memory
// (memory.ts, ticket 7.2), and the cards that answer a house or the throne changing hands (heads.ts) or held for a child
// (regents.ts), and what a game that follows the books adds (books.ts).
export const act3Events: readonly EventDef[] = [
  ...act3Spine,
  ...act3Ambient,
  ...act3Memory,
  ...act3Heads,
  ...act3Regents,
  ...act3Books,
];
