// Fotomap van de desktopschil (desktop/fotomap.cjs, #1640): welke bestandsnaam en grootte mogen naar de vaste map.
//   node scripts/fotomap_test.mjs
import { createRequire } from 'module';
import path from 'path';
const { veiligeFotoNaam, fotoDoelpad, MAP_NAAM } = createRequire(import.meta.url)('../desktop/fotomap.cjs');
let bad = 0, n = 0;
const check = (name, ok) => { n++; if (!ok) { bad++; console.log('FAIL', name); } };
check('gewone fotonaam blijft', veiligeFotoNaam('gde-vismarkt-001.png') === 'gde-vismarkt-001.png');
check('pad wordt kaal', veiligeFotoNaam('../../etc/x.png') === 'x.png');
check('geen png is niets', veiligeFotoNaam('foto.exe') === null && veiligeFotoNaam('') === null && veiligeFotoNaam(null) === null);
check('vreemde tekens worden streepjes', veiligeFotoNaam('a b?.png') === 'a-b-.png');
const map = path.join('X', MAP_NAAM);
check('doelpad ligt in de fotomap', fotoDoelpad(map, 'gde-a-001.png', 100) === path.join(map, 'gde-a-001.png'));
check('lege of te grote foto wordt geweigerd', fotoDoelpad(map, 'a.png', 0) === null && fotoDoelpad(map, 'a.png', 41 * 1024 * 1024) === null && fotoDoelpad(map, 'a.png', NaN) === null);
console.log(bad ? `${bad} van ${n} mislukt` : `fotomap_test ok (${n} checks)`);
process.exit(bad ? 1 : 0);
