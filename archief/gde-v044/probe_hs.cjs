const s = require('fs').readFileSync('game/js/coophostwisselnet.js','utf8');
const i = s.indexOf('world.clock = m.tijd.uur');
console.log(i > 0 ? 'v0.44.0 HAS unguarded world.clock = m.tijd.uur at ' + i : 'not present in v0.44.0');
