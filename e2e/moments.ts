// The moments of history the browser tests visit, on seed 42 unless they say otherwise. A deliberate change to the engine's balance moves them:
// find new ones with `npm run simulate -- --seed 42 --turns 200` and change them here, then redraw the Lykos baseline.

/** The Sons are in revolt at Lykos, held by Augustus, while Augustus fights the Rim. */
export const REVOLT_SEASON = 56;
/** That season's battle at Lykos; its Frame spans Mars and the Rim. */
export const REVOLT_BATTLE = 'we_00545';
/** He-3 shipped that season, as the scene prints it. */
export const REVOLT_SHIPPED = '46.7';
/** How the timeline reads that season. */
export const REVOLT_READOUT = 'Spring 751 PCE';
/** In this world House Raa falls during this season: it stands at its start and is gone at the start of the next. */
export const RIM_FALL_SEED = 23;
export const RIM_FALL_SEASON = 72;
