// The moments of history the browser tests visit, on the seed each names. A deliberate change to the engine's balance moves them:
// find new ones with `npm run simulate -- --seed N --turns 200` and change them here, then redraw the Lykos baseline.

/** The Sons are in revolt at Lykos, held by Augustus, while Augustus fights the Rim. Seed 42 has no such season. */
export const REVOLT_SEED = 10;
export const REVOLT_SEASON = 57;
/** That season's battle at Lykos; its Frame spans Mars and the Rim. */
export const REVOLT_BATTLE = 'we_00509';
/** He-3 shipped that season. The 3D scene prints it with one decimal (66.0), the flat map without a trailing zero (66). */
export const REVOLT_SHIPPED = 66;
/** How the timeline reads that season. */
export const REVOLT_READOUT = 'Summer 751 PCE';
/** In this world House Raa falls during this season: it stands at its start and is gone at the start of the next. */
export const RIM_FALL_SEED = 30;
export const RIM_FALL_SEASON = 50;
