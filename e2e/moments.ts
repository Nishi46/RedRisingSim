// The moments of history the browser tests visit, on the seed each names. A deliberate change to the engine's balance moves them:
// find new ones with `npm run simulate -- --seed N --turns 200` and change them here, then redraw the Lykos baseline.

/** The Sons are in revolt at Lykos, held by Augustus, while Augustus fights the Rim. Seed 42 has no such season. */
export const REVOLT_SEED = 63;
export const REVOLT_SEASON = 39;
/** That season's battle at Lykos; its Frame spans Mars and the Rim. */
export const REVOLT_BATTLE = 'we_00421';
/** He-3 shipped that season, to one decimal: the 3D scene prints it with one decimal, the flat map without a trailing zero. */
export const REVOLT_SHIPPED = 90.3;
/** How the timeline reads that season. */
export const REVOLT_READOUT = 'Winter 746 PCE';
/** In this world House Raa falls during this season: it stands at its start and is gone at the start of the next. */
export const RIM_FALL_SEED = 162;
export const RIM_FALL_SEASON = 96;
/** A world to turn "Follow the books" on in. Which beats land, and when, is looked up in the list, never written here. */
export const BOOKS_SEED = 42;
/** By this season (ten years on) at least one beat has surely landed. */
export const BOOKS_LANDED_BY = 40;
