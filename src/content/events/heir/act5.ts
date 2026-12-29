import type { EventDef } from '../../../sim/events/dsl';
import { fallback } from '../act5/fallback';
import { heirMornings } from './act5Morning';
import { heirYears } from './act5Years';

// The heir's years after the war (docs/EPILOGUE_STORY.md, ticket E.3): led by HEIR_ENDING_FLAG, and by who keeps the book.
// act5Where.ts says where each ending leaves them. The last versions, 'z', are the ones everybody shares.
export const heirAct5: readonly EventDef[] = [...heirMornings, ...heirYears, ...fallback('h5')];
