// Wegdek voor het geluid (#1651): node scripts/wegdekklank_test.mjs
import fs from 'node:fs';
import { roadSoundSurface } from '../game/js/wegdekklank.js';
let fails = 0;
const ok = (c, n) => { if (!c) { fails++; console.log('FAIL ' + n); } };
ok(roadSoundSurface({ cat: 'normal', type: 'residential', _surf: 'klinker_red' }) === 'klinkers', 'rode klinkers klinken als klinkers');
ok(roadSoundSurface({ cat: 'minor', type: 'residential', _surf: 'klinker_grey' }) === 'klinkers', 'grijze klinkers ook');
ok(roadSoundSurface({ cat: 'normal', type: 'residential', _surf: 'asphalt' }) === 'asfalt', 'asfalt blijft asfalt');
ok(roadSoundSurface({ cat: 'minor', type: 'track', _surf: 'gravel' }) === 'grind', 'grind klinkt als grind');
ok(roadSoundSurface({ cat: 'minor', type: 'track' }) === 'grind', 'een zandweg zonder getekend wegdek is grind');
ok(roadSoundSurface({ cat: 'minor', type: 'living_street' }) === 'klinkers', 'een woonerf is klinkers');
ok(roadSoundSurface({ cat: 'major', type: 'primary' }) === 'asfalt', 'een hoofdweg is asfalt');
ok(roadSoundSurface(null) === 'asfalt', 'geen weg is asfalt');
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
ok(/return roadSoundSurface\(r\)/.test(src('vehicle.js')), 'surfaceUnder gebruikt het getekende wegdek');
ok(/^\s*grind:/m.test(src('audio.js').split('const RUMBLE')[1].split('};')[0]), 'RUMBLE kent grind');
ok(/grind:/.test(src('landfeel.js')), 'stof kent grind');
console.log(fails ? `${fails} gefaald` : 'wegdekklank_test OK');
process.exit(fails ? 1 : 0);
