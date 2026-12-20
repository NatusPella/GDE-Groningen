import { STEDEN } from './herosteden_data.js';
// Hero-steden: the footprint rows in the shape of herofootprints.js (entry id, key, rectangle of the outline), for the tests and the gallery.
export const STEDEN_FOOTPRINTS = STEDEN.map((d) => ({ entry: 'steden-' + d.slug, key: 'steden:' + d.slug, x: d.x, y: d.y, len: d.len, wid: d.wid, angle: d.angle }));
