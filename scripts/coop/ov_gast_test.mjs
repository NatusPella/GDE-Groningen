// Een gast reist zelfstandig (pakket 12, besluit eigenaar 13-12: niets is alleen van de host, alleen kicken): bij een bushalte, een
// taxistandplaats en een station (kaartautomaat) heeft een gast dezelfde prompt en hetzelfde Meerijden-menu als wie het spel opende, met
// zijn eigen geld, zonder dat de trein of de bus van de host iets doet. Alleen een dienst als chauffeur of machinist (voertuigen van de
// wereld) blijft voor de gast uit het menu. Ook: zijn eigen voertuig rijdt niet door een trein (railway.gastTreinContact).
//   node scripts/coop/ov_gast_test.mjs
import '../node3d.mjs';
import fs from 'node:fs';
import { prepareLine } from '../../game/js/busroutes.js';
const { setBusLines } = await import('../../game/js/vehicle/buspop.js');
const BH = await import('../../game/js/bushalte.js');
let n = 0, fails = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };

const a = prepareLine({ id: 'a', ref: '7', pts: [[0, 0], [1000, 0], [2000, 0]], stops: [{ x: 0, y: 0 }, { x: 900, y: 0 }, { x: 2000, y: 0 }] });
setBusLines([a]);
const speler = { x: 902, y: 2, z: 0, gz: 0, vx: 0, vy: 0, inVehicle: null, radius: 0.35 };
const mkWorld = (rol) => ({ coopNet: rol ? {} : null, coopRole: rol, player: speler, companion: null, vehicles: [], money: 100, time: 0, wanted: 0, addMessage() {}, input: null });
const host = BH.bushaltePrompt(mkWorld('host'));
const gast = BH.bushaltePrompt(mkWorld('client'));
ok(!!host, 'de host krijgt een prompt bij de halte');
ok(!!gast, 'een gast krijgt ook een prompt bij de halte');
ok(gast && host && gast.label === host.label, 'dezelfde halte voor host en gast');
ok(gast && /Meerijden/.test(gast.sub) && /busdienst/.test(gast.sub), 'de gast leest ook de busdienst (elke speler kan hem starten, #1584)');
ok(host && /busdienst/.test(host.sub), 'de host leest ook de busdienst');

// de bronnen: standplaats en kaartautomaat
const src = (f) => fs.readFileSync(new URL('../../game/js/' + f, import.meta.url), 'utf8');
ok(!/coopRole === 'client'\) return null/.test(src('taxirank.js')), 'een gast drukt E bij de taxistandplaats');
ok(!/coopRole === 'client'\) return null/.test(src('bushalte.js')), 'een gast drukt E bij de halte');
ok(/w\.coopRole === 'client'\) \{[\s\S]{0,400}startMeerijden\(w, optie/.test(src('stationtravel.js')), 'een gast koopt een kaartje bij de automaat en reist via startMeerijden (zijn eigen scène, de host zet zijn lichaam neer)');
const st = src('stationtravel.js');
ok(!/coopRole === 'client' \? \[\] : stationOpties/.test(st), 'een gast heeft de treindiensten van de automaat in zijn menu (#1584)');
ok(st.indexOf("w.coopRole === 'client') {") < st.indexOf('if (!startTrip3d(w, here'), 'de gast neemt de eigen route vóór de rit die de treinen van de wereld verplaatst');

// het menu Meerijden van een gast: dezelfde bestemmingen, zijn eigen reis
const FT = await import('../../game/js/fasttravel.js');
const row = FT.destinationRow({ name: 'Delfzijl', x: 20000, y: -15000, soort: 'plek' }, { id: 'taxi', price: 40, label: 'Taxi' }, { gast: true });
ok(/alleen jij/.test(row.desc), 'een gast leest dat alleen hij reist');

console.log(fails ? `${fails} van ${n} mislukt` : `ov_gast_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
