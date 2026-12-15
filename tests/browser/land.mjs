// The map's plan (static/draft-land.js) for the checks: where the bases, the towers and the open ground are is asked here, or of the game in the page (__dg.view3d.land: the same plan), never written by hand, so that no check is left on an older map.
import { readFileSync } from 'node:fs';
const L = await import('data:text/javascript;base64,' + readFileSync(new URL('../../static/draft-land.js', import.meta.url)).toString('base64'));
export default L; export const { MAP, MIDDLES, MEET, PRACTICE, TOWERS, FLOOR } = L;
// is somebody at y in the base of that side (0 blue, 1 dark)?
export const athome = (side, y) => Math.abs(y - MIDDLES[side ? 1 : 0].y) < FLOOR;
