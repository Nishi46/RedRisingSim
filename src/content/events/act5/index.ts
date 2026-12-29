import type { EventDef } from '../../../sim/events/dsl';
import { forBorn, forPlayer } from '../playing';
import { act5Darrow } from './darrow';
import { fallback } from './fallback';
import { act5Red } from './red';
import { act5Small } from './small';

// Act 5, the years after the war (docs/EPILOGUE_STORY.md): six beats over ten years for whoever lived, one page for
// whoever didn't. A Red's cards are here, the heir's in heir/act5.ts, and the small pool is everybody's.
export const act5Events: readonly EventDef[] = [
  ...forPlayer('npc_darrow', act5Darrow),
  ...forBorn('red', [...act5Red, ...fallback('a5')]),
  ...act5Small,
];
