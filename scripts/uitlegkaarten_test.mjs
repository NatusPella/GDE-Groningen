// #989: de regelkaart van Even pinnen: bruikbaar voor regelkaart.js (kaartVan), een doel en een stappenregel met bestaande iconen,
// en hij hangt aan de garage-stap van M02. Puur, geen Electron.
//   node scripts/uitlegkaarten_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { KAART_M02 } = await import('../game/js/uitlegkaarten.js');
const { kaartVan, MAX_REGELS } = await import('../game/js/regelkaart.js');
const { ICONEN, vorm } = await import('../game/js/regelwidget.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FOUT ${name}${info !== '' ? ` (${JSON.stringify(info)})` : ''}`); } };

const k = kaartVan({ kaart: KAART_M02 });
ok(k && k.doel && k.druk, 'M02: een doel en een tijdsdruk');
ok(k.regels.length === 1 && k.regels.length <= MAX_REGELS && k.regels[0].type === 'stappen', 'M02: een stappenregel');
const r = KAART_M02.regels[0];
ok(r.inv.stappen.length === 3 && r.inv.stappen.every((s) => ICONEN[s.icoon] && s.label), 'M02: drie stappen met een bestaand icoon en een woord');
ok(!vorm('stappen', r.inv, {}).verborgen, 'M02: de regelwidget geeft een vorm');
ok(k.regels.every((x) => x.zin.length <= 90), 'M02: elke zin past op de kaart');
const defs = fs.readFileSync(path.join(ROOT, 'game/js/missions_defs.js'), 'utf8');
ok(/kind: 'garage', kaart: KAART_M02/.test(defs) && /from '\.\/uitlegkaarten\.js'/.test(defs), 'M02: de kaart hangt aan de garage-stap');
const doc = fs.readFileSync(path.join(ROOT, 'docs/UITLEG-MET-ICONEN.md'), 'utf8');
ok(/Even pinnen[^\n]*\*\*gedaan\*\*/.test(doc), 'docs/UITLEG-MET-ICONEN.md noemt Even pinnen als gedaan');

console.log(fails ? `${fails} van ${n} checks mislukt` : `uitlegkaarten_test: ${n} checks ok`);
process.exit(fails ? 1 : 0);
