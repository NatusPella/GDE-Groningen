import { ONDERWIJS } from './herocity2_education.js';
import { ZORG } from './herocity2_care.js';
import { CULTUUR } from './herocity2_culture.js';
import { SPORT } from './herocity2_sport.js';
import { HOOGBOUW } from './herocity2_highrise.js';
import { WOON } from './herocity2_housing.js';
import { MORE } from './herocity2_more.js';
import { COMMERCE } from './herocity2_commerce.js';

// Hero-landmarks stad 2: alle gebouwspecs per groep (de voetafdrukken komen uit herocity2_data.js, gegenereerd door
// scripts/data/hero_stad2_sites.mjs).
export const GROUPS = { onderwijs: ONDERWIJS, zorg: ZORG, cultuur: CULTUUR, sport: SPORT, hoogbouw: [...HOOGBOUW, ...WOON] };
export const ALL_SPECS = [...Object.entries(GROUPS).flatMap(([group, list]) => list.map((s) => ({ ...s, group }))), ...MORE, ...COMMERCE];
