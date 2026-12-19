import { ONDERWIJS } from './herostad2_onderwijs.js';
import { ZORG } from './herostad2_zorg.js';
import { CULTUUR } from './herostad2_cultuur.js';
import { SPORT } from './herostad2_sport.js';
import { HOOGBOUW } from './herostad2_hoogbouw.js';
import { WOON } from './herostad2_woon.js';

// Hero-landmarks stad 2: alle gebouwspecs per groep (de voetafdrukken komen uit herostad2_data.js, gegenereerd door
// scripts/data/hero_stad2_sites.mjs).
export const GROUPS = { onderwijs: ONDERWIJS, zorg: ZORG, cultuur: CULTUUR, sport: SPORT, hoogbouw: [...HOOGBOUW, ...WOON] };
export const ALL_SPECS = Object.entries(GROUPS).flatMap(([group, list]) => list.map((s) => ({ ...s, group })));
