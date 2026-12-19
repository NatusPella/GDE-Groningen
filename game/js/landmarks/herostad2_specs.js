import { ONDERWIJS } from './herostad2_onderwijs.js';

// Hero-landmarks stad 2: alle gebouwspecs per groep (de voetafdrukken komen uit herostad2_data.js).
export const GROUPS = { onderwijs: ONDERWIJS };
export const ALL_SPECS = Object.entries(GROUPS).flatMap(([group, list]) => list.map((s) => ({ ...s, group })));
