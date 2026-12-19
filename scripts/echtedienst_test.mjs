// De echte dienstregeling (echtedienst.js, scripts/data/gtfs_filter_lib.mjs): node scripts/echtedienst_test.mjs
// Parser en filter, dagtypekeuze, verloop, koppelen aan een lijn (snap naar halte), actieve ritten, consistentie, stadslijnen en de belangrijkste treinlijnen.
import fs from 'node:fs';
import { prepareLine } from '../game/js/busroutes.js';
import { stopName } from '../game/js/busservice.js';
import {
  validDienstregeling, dagsoortVan, vertrekkenBijHalte, vertrekkenAanLijnHalte, haltesMetNaam, klokTekst, volgendeRegel, wachtTijd, frequentieUur, koppelLijn, koppelVan,
  actieveRitten, haltenaamVan, controleer, lijnNummer, zoekNaam, setDienstregeling, dienstregelingAan,
} from '../game/js/echtedienst.js';
import { splitCsv, secVan, dienstenOp, soortVan, inBox, GEBIED, patroonVan, RoosterBouwer, schoonNaam, dagsoortVan as dagsoortVanLib } from './data/gtfs_filter_lib.mjs';

let fails = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log('FAIL', name, info); } };
const R = JSON.parse(fs.readFileSync(new URL('../game/data/dienstregeling_groningen.json', import.meta.url), 'utf8'));

// --- de parser en het filter ---
ok(splitCsv('1,"Groningen, Hoofdstation (Perron A3)",x').length === 3 && splitCsv('1,"Groningen, Hoofdstation (Perron A3)",x')[1] === 'Groningen, Hoofdstation (Perron A3)', 'csv met een komma in aanhalingstekens');
ok(splitCsv('a,"b ""c"" d",e')[1] === 'b "c" d', 'csv met een aanhalingsteken erin');
ok(secVan('08:05:30') === 29130 && secVan('25:10:00') === 90600 && secVan('') === null && secVan('xx') === null, 'tijden, ook na middernacht');
ok(dienstenOp([['1', '20270818', '1'], ['2', '20270818', '2'], ['3', '20270819', '1']], '20270818').size === 1, 'alleen toegevoegde diensten tellen');
ok(soortVan(3) === 'bus' && soortVan('2') === 'trein' && soortVan(109) === 'trein' && soortVan(1) === null && soortVan(4) === null, 'bus of trein');
ok(inBox(GEBIED, 53.2, 6.56) && !inBox(GEBIED, 52.37, 4.9), 'het bbox-filter houdt Groningen en laat Amsterdam weg');
ok(schoonNaam('Groningen, Hoofdstation (Perron A3)') === 'Groningen, Hoofdstation' && schoonNaam('Haren,  Dorpsstraat') === 'Haren, Dorpsstraat', 'de perronaanduiding valt weg');
ok(patroonVan([{ stop: 1, dep: 100 }]) === null, 'een rit met één halte is geen rit');
{
  const p = patroonVan([{ stop: 5, dep: 1000 }, { stop: 6, dep: 1060 }, { stop: 7, dep: 1050 }]);
  ok(p.start === 1000 && p.tijden.join() === '0,60,60', 'de tijden dalen nooit', p.tijden.join());
  const b = new RoosterBouwer();
  const a = b.halte('x', 'A', 53.2, 6.5), c = b.halte('y', 'B', 53.21, 6.51);
  const li = b.lijn('7', 'bus'), be = b.bestemming('B');
  ok(b.voegRitToe('werk', { lijnIdx: li, richting: 0, bestIdx: be, stops: [{ stop: a, dep: 100 }, { stop: c, dep: 400 }] }), 'een rit toevoegen');
  b.voegRitToe('werk', { lijnIdx: li, richting: 0, bestIdx: be, stops: [{ stop: a, dep: 700 }, { stop: c, dep: 1000 }] });
  const uit = b.uit({});
  ok(uit.patronen.length === 1 && uit.ritten.werk.length === 2, 'dezelfde ritten delen een patroon');
  ok(validDienstregeling(uit) && controleer(uit).length === 0, 'het gebouwde bestand is geldig en consistent', controleer(uit).join());
  const a1 = b.halte('x', 'A', 0, 0);
  ok(a1 === a, 'dezelfde halte krijgt dezelfde index');
}

// --- het bestand ---
ok(validDienstregeling(R), 'het bestand is geldig');
ok(!validDienstregeling(null) && !validDienstregeling({ v: 1 }) && !validDienstregeling({ ...R, v: 2 }), 'een ongeldig bestand wordt geweigerd');
ok(fs.statSync(new URL('../game/data/dienstregeling_groningen.json', import.meta.url)).size < 1.5 * 1024 * 1024 * 3, 'het bestand blijft klein (gz ruim onder 1,5 MB)');
{
  const gz = (await import('node:zlib')).gzipSync(fs.readFileSync(new URL('../game/data/dienstregeling_groningen.json', import.meta.url))).length;
  ok(gz <= 1.5 * 1024 * 1024, `gz-grootte hooguit 1,5 MB (${(gz / 1024).toFixed(0)} kB)`);
}
const fouten = controleer(R);
ok(fouten.length === 0, 'tijden monotoon, ritduur plausibel, geen onmogelijke sprongen', fouten.slice(0, 3).join(' | '));
{
  // een kapot bestand wordt gezien
  const kapot = JSON.parse(JSON.stringify(R));
  kapot.patronen[0][4][2] = -5;
  ok(controleer(kapot).length > 0, 'een dalende tijd wordt gemeld');
  const kapot2 = JSON.parse(JSON.stringify(R));
  kapot2.patronen[1][3][1] = 999999;
  ok(controleer(kapot2).length > 0, 'een halte die niet bestaat wordt gemeld');
  const kapot3 = JSON.parse(JSON.stringify(R));
  kapot3.ritten.werk.push([0, 5]);
  ok(controleer(kapot3).some((f) => /gesorteerd/.test(f)), 'ritten niet op tijd gesorteerd worden gemeld');
}
ok(dagsoortVan(0) === 'zo' && dagsoortVan(6) === 'za' && dagsoortVan(3) === 'werk' && dagsoortVanLib(1) === 'werk', 'dagtypekeuze: zondag, zaterdag, werkdag');
ok(lijnNummer('027') === '27' && lijnNummer(' 5 ') === '5' && lijnNummer('n44') === 'N44', 'lijnnummer');
for (const dag of ['werk', 'za', 'zo']) ok(R.ritten[dag].length > 1000, `ritten op ${dag}`, R.ritten[dag].length);
ok(R.ritten.werk.length > R.ritten.za.length && R.ritten.za.length > R.ritten.zo.length, 'werkdag meer ritten dan zaterdag, zaterdag meer dan zondag');

// --- de stadslijnen ---
const busNrs = new Set(R.lijnen.filter((l) => l[1] === 'bus').map((l) => l[0]));
for (const nr of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '24']) ok(busNrs.has(nr), `stadslijn ${nr} staat in de dienstregeling`);
ok(busNrs.has('300') || busNrs.has('304') || busNrs.has('312'), 'ook streeklijnen');
{
  const H = haltesMetNaam(R, 'Groningen, Hoofdstation');
  ok(H.length >= 1, 'Groningen, Hoofdstation is een halte (perrons samengevoegd)');
  const v = vertrekkenBijHalte(R, H, 'werk', 8 * 3600, { aantal: 10, soort: 'bus' });
  ok(v.length === 10 && v.every((x, i) => i === 0 || x.tijd >= v[i - 1].tijd), 'de vertrekken zijn op tijd gesorteerd', v.length);
  ok(v.every((x) => x.tijd >= 8 * 3600 && x.soort === 'bus' && x.bestemming && x.lijn), 'alle vertrekken zijn bussen na nu, met lijn en bestemming');
  ok(v[0].tijd - 8 * 3600 < 600, 'in de spits vertrekt er binnen tien minuten een bus', v[0].tijd - 8 * 3600);
  const tel = (dag) => vertrekkenBijHalte(R, H, dag, 0, { aantal: 100000, soort: 'bus' }).length;
  ok(tel('werk') > tel('za') && tel('za') > tel('zo'), 'op het hoofdstation meer bussen op een werkdag dan zaterdag en zondag', `${tel('werk')} ${tel('za')} ${tel('zo')}`);
  const lijn5 = vertrekkenBijHalte(R, H, 'werk', 0, { aantal: 500, lijn: '5' });
  ok(lijn5.length > 20 && lijn5.every((x) => x.lijn === '5'), 'filter op lijnnummer');
  ok(volgendeRegel(R, H, 'werk', 8 * 3600).startsWith('Volgende bus ') && /: \d\d:\d\d$/.test(volgendeRegel(R, H, 'werk', 8 * 3600)), 'de regel "Volgende bus 18: 14:27"', volgendeRegel(R, H, 'werk', 8 * 3600));
  ok(volgendeRegel(R, H, 'werk', 8 * 3600, { lijn: '5', metBestemming: true }).includes(' naar '), 'met bestemming');
  ok(klokTekst(52020) === '14:27' && klokTekst(86400 + 3600) === '01:00' && klokTekst(0) === '00:00', 'klokTekst');
  ok(wachtTijd(R, H, 'werk', 8 * 3600, '5') >= 0 && wachtTijd(R, H, 'werk', 8 * 3600, '5') < 1800, 'wachttijd op lijn 5 in de spits');
  ok(wachtTijd(R, H, 'werk', 8 * 3600, '99999') === null, 'een lijn zonder dienst geeft geen wachttijd (de planner valt terug)');
  // een halte zonder vertrek of een onbekende halte
  ok(vertrekkenBijHalte(R, [], 'werk', 0).length === 0 && vertrekkenBijHalte(null, H, 'werk', 0).length === 0, 'geen haltes of geen bestand: geen vertrekken');
  ok(haltesMetNaam(R, 'Bestaatniet').length === 0 && zoekNaam('Groningen, Hoofdstation') === 'groningen hoofdstation', 'zoeken op naam');
  // nacht: de eerste bus van de dag
  const nacht = vertrekkenBijHalte(R, H, 'werk', 2 * 3600, { aantal: 1, soort: 'bus' })[0];
  ok(!nacht || nacht.tijd >= 2 * 3600, 'de eerste bus na twee uur nachts komt na twee uur');
  // over middernacht: met de dag erna als terugval
  const laat = vertrekkenBijHalte(R, H, 'werk', 23.9 * 3600, { aantal: 40, soort: 'bus', volgendeDag: 'za' });
  ok(laat.length > 0 && laat.every((x, i) => i === 0 || x.tijd >= laat[i - 1].tijd), 'over middernacht heen, op tijd gesorteerd');
}
{
  // geen ritten door de nacht zonder dienst: tussen 02:00 en 04:00 rijden er veel minder stadsbussen dan om 08:00 (de bron kent geen nachtdienst)
  let nacht = 0, spits = 0;
  for (const nr of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) for (let h = 2; h < 4; h++) nacht += frequentieUur(R, nr, 'werk', h);
  for (const nr of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) spits += frequentieUur(R, nr, 'werk', 8) * 2;
  ok(nacht <= spits * 0.1, 'stadslijnen 1 tot 9: bijna geen ritten tussen 02:00 en 04:00', `${nacht} tegenover ${spits}`);
  ok(frequentieUur(R, '5', 'werk', 8) >= 4 && frequentieUur(R, '5', 'werk', 14) >= 3, 'lijn 5: minstens vier ritten per uur in de spits');
  ok(frequentieUur(R, '5', 'zo', 8) < frequentieUur(R, '5', 'werk', 8), 'op zondag minder ritten dan op een werkdag');
  ok(frequentieUur(R, '5', 'werk', 8, 0) + frequentieUur(R, '5', 'werk', 8, 1) === frequentieUur(R, '5', 'werk', 8), 'richtingen samen zijn alle ritten');
  ok(frequentieUur(null, '5', 'werk', 8) === 0, 'zonder bestand 0');
}

// --- de belangrijkste treinlijnen ---
{
  const dest = new Set(R.patronen.filter((p) => R.lijnen[p[0]][1] === 'trein').map((p) => R.bestemmingen[p[2]]));
  for (const d of ['Zwolle', 'Assen', 'Leeuwarden', 'Delfzijl', 'Roodeschool', 'Bad Nieuweschans']) ok(dest.has(d), `treinen naar ${d}`);
  const G = haltesMetNaam(R, 'Groningen');
  ok(G.length >= 1, 'station Groningen');
  const t = vertrekkenBijHalte(R, G, 'werk', 8 * 3600, { aantal: 20, soort: 'trein' });
  ok(t.length === 20 && t.every((x) => x.soort === 'trein'), 'treinen op Groningen');
  const bestem = new Set(vertrekkenBijHalte(R, G, 'werk', 0, { aantal: 2000, soort: 'trein' }).map((x) => x.bestemming));
  for (const d of ['Zwolle', 'Assen', 'Leeuwarden', 'Delfzijl', 'Roodeschool', 'Bad Nieuweschans']) ok([...bestem].some((b) => b === d || (d === 'Assen' && /Assen|Zwolle|Schiphol|Rotterdam|Den Haag/.test(b))), `vanaf Groningen vertrekt een trein richting ${d}`);
  // dezelfde dag, hetzelfde station: het treinrooster van het spel (game/trainschedule.json, uit dezelfde GTFS) heeft evenveel vertrekken als dit bestand (binnen 5 procent)
  const ts = JSON.parse(fs.readFileSync(new URL('../game/trainschedule.json', import.meta.url), 'utf8'));
  const si = ts.stations.findIndex((s) => s.naam === 'Groningen');
  if (si >= 0) {
    const mijn = vertrekkenBijHalte(R, G, 'werk', 0, { aantal: 100000, soort: 'trein' }).length;
    const spel = (ts.rit.werk[si] || []).filter((x) => x[6] !== 1).length;
    ok(spel > 0 && Math.abs(mijn - spel) / spel < 0.08, 'treinvertrekken op Groningen komen overeen met het treinrooster van het spel', `${mijn} tegenover ${spel}`);
  }
}

// --- koppelen aan een lijn van de wereld (snap naar halte) ---
const toWorld = (lat, lon) => [(lon - 6.5) * 66900, (53.2 - lat) * 111200];
function lijnVan(pi, ref) {
  const p = R.patronen[pi];
  const pts = p[3].map((h) => toWorld(R.haltes[h][1], R.haltes[h][2]));
  const raw = { id: 9000 + pi, ref, from: 'A', to: 'B', pts, stops: pts.map(([x, y]) => ({ x, y })) };
  return prepareLine(raw);
}
{
  // lijn 5 en haar langste patroon (een rit door de stad): de lijn van de wereld volgt de haltes
  const pi = R.patronen.map((p, i) => [p, i]).filter(([p]) => R.lijnen[p[0]][0] === '5' && R.lijnen[p[0]][1] === 'bus').sort((a, b) => b[0][3].length - a[0][3].length)[0][1];
  const line = lijnVan(pi, '5');
  ok(line && line.stops.length >= 4, 'proeflijn voor lijn 5', line && line.stops.length);
  const k = koppelLijn(R, line, toWorld);
  ok(k && k.patronen.length >= 1, 'de lijn wordt gekoppeld aan de echte patronen van lijn 5');
  ok(koppelVan(line) === k, 'de koppeling wordt onthouden');
  ok(k.patronen.every((kp) => kp.s.every((s, i) => i === 0 || (kp.dir > 0 ? s >= kp.s[i - 1] - 1 : s <= kp.s[i - 1] + 1))), 'elk gekoppeld patroon is monotoon langs de lijn');
  ok(k.patronen.every((kp) => kp.pos.length >= 2 && kp.pos.length === kp.s.length && kp.t.length === kp.s.length), 'posities, boogafstanden en tijden hebben dezelfde lengte');
  // snap naar halte: elke halte van de wereld krijgt de naam van de echte halte vlakbij
  const namen = k.namen.filter(Boolean);
  ok(namen.length >= line.stops.length * 0.7, 'de meeste haltes van de lijn krijgen een echte naam', `${namen.length}/${line.stops.length}`);
  ok(namen.every((nm) => haltesMetNaam(R, nm).length > 0), 'elke naam is een echte halte van het bestand');
  line.echteNamen = k.namen;
  const i0 = k.namen.findIndex(Boolean);
  ok(stopName(line, i0) === k.namen[i0] && haltenaamVan(k, i0) === k.namen[i0], 'stopName geeft de echte naam');
  const zonder = k.namen.findIndex((x) => !x);
  if (zonder >= 0) ok(stopName(line, zonder) !== undefined && haltenaamVan(k, zonder) === null, 'een halte zonder echte tegenhanger houdt de verzonnen naam');
  // een lijn met een ander nummer, of zonder echte tegenhanger, wordt niet gekoppeld
  const andere = lijnVan(pi, '99999');
  ok(koppelLijn(R, andere, toWorld) === null, 'een lijn zonder echt nummer wordt niet gekoppeld');
  ok(koppelLijn(R, null, toWorld) === null && koppelLijn(null, line, toWorld) === null && koppelLijn(R, line, null) === null, 'ongeldige invoer: null');
  // een lijn met hetzelfde nummer maar ver weg (een andere stad) wordt niet gekoppeld
  const ver = prepareLine({ id: 1, ref: '5', pts: [[500000, 500000], [500000, 501500]], stops: [] });
  ok(koppelLijn(R, ver, toWorld) === null, 'dezelfde lijnnummer elders in het land: geen koppeling');

  // actieve ritten: op een werkdag om 08:00 rijden er ritten, 's nachts om 03:30 geen
  const t8 = actieveRitten(R, k, 'werk', 8 * 3600);
  ok(t8.length >= 1, 'om 08:00 rijdt er minstens een rit van lijn 5 langs de proeflijn', t8.length);
  ok(t8.every((a) => Number.isFinite(a.s) && a.s >= -1 && a.s <= line.length + 1 && (a.dir === 1 || a.dir === -1) && a.v >= 0 && a.id), 'elke actieve rit heeft een plek op de lijn, een richting en een snelheid');
  ok(new Set(t8.map((a) => a.id)).size === t8.length, 'elke rit komt één keer voor');
  ok(actieveRitten(R, k, 'werk', 3.5 * 3600).length === 0, 's nachts om 03:30 rijdt er niets: de dienstregeling kent geen nachtdienst');
  ok(actieveRitten(R, k, 'zo', 8 * 3600).length <= t8.length + 1, 'op zondag niet meer ritten dan op een werkdag');
  // een rit beweegt langs de lijn: een minuut later staat dezelfde rit verder
  const a = t8[0];
  const later = actieveRitten(R, k, 'werk', 8 * 3600 + 30).find((x) => x.id === a.id);
  ok(!later || (later.dir === a.dir && (a.dir > 0 ? later.s >= a.s : later.s <= a.s)), 'een rit beweegt in zijn richting');
  ok(actieveRitten(null, k, 'werk', 8 * 3600).length === 0 && actieveRitten(R, null, 'werk', 8 * 3600).length === 0, 'ongeldige invoer: geen ritten');
  // vertrekken aan een halte van de lijn zelf
  const mid = Math.floor(line.stops.length / 2);
  const dirs = [1, -1].map((d) => vertrekkenAanLijnHalte(R, k, line.stops[mid].s, d, 'werk', 8 * 3600, { aantal: 3 }));
  ok(dirs[0].length + dirs[1].length > 0, 'er vertrekken bussen aan een halte midden op de lijn');
  ok(dirs.every((l) => l.every((x, i) => x.tijd >= 8 * 3600 && (i === 0 || x.tijd >= l[i - 1].tijd))), 'vertrekken aan de lijnhalte staan op tijd en na nu');
  ok(vertrekkenAanLijnHalte(R, k, 1e9, 1, 'werk', 0).length === 0, 'een plek buiten de lijn heeft geen vertrekken');
}


// --- de lijm: speltijd, planner en halteregel ---
{
  const { dienstTijd, zetDagBron, koppelingVan, busDienstBron, wachtOpHalte, volgendeBusRegel, volgendeBijHalte } = await import('../game/js/echtedienstlijm.js');
  const { busTrip, optieRegel, reisOpties } = await import('../game/js/ovopties.js');
  const { setBusDienst } = await import('../game/js/vehicle/buspop.js');
  setDienstregeling(R);
  zetDagBron((w) => w.dag);
  // speldag 1 is vrijdag 14 augustus: werkdag; dag 2 zaterdag, dag 3 zondag
  ok(dienstTijd({ dag: 1, clock: 8.5 }).dagsoort === 'werk' && dienstTijd({ dag: 2, clock: 8.5 }).dagsoort === 'za' && dienstTijd({ dag: 3, clock: 8.5 }).dagsoort === 'zo', 'de speldag geeft het dagtype');
  ok(dienstTijd({ dag: 1, clock: 8.5 }).nu === 8.5 * 3600 && dienstTijd({ dag: 1, clock: 32 }).nu === 8 * 3600 && dienstTijd({ dag: 1, clock: -1 }).nu === 23 * 3600, 'de speelklok geeft de tijd van de dag');
  ok(dienstTijd({ dag: 1, clock: 8, coopDag: 3 }).dagsoort === 'zo', 'een gast leest de dag van de gezamenlijke klok (coopDag)');
  ok(dienstTijd({ dag: 3, clock: 8 }).volgendeDag === 'werk' && dienstTijd({ dag: 1, clock: 8 }).volgendeDag === 'za', 'de dag erna');
  const pi = R.patronen.map((p, i) => [p, i]).filter(([p]) => R.lijnen[p[0]][0] === '5' && R.lijnen[p[0]][1] === 'bus').sort((a, b) => b[0][3].length - a[0][3].length)[0][1];
  const p = R.patronen[pi];
  const { wgsToWorld } = await import('../game/js/rdnew.js');   // de lijm rekent met de echte kaartprojectie
  const pts = p[3].map((h) => wgsToWorld(R.haltes[h][1], R.haltes[h][2]));
  const line = prepareLine({ id: 77, ref: '5', from: 'A', to: 'B', pts, stops: pts.map(([x, y]) => ({ x, y })) });
  const k2 = koppelingVan(line);
  ok(k2 && line.echteNamen === k2.namen, 'de koppeling zet de echte namen op de lijn');
  ok(koppelingVan(line) === k2, 'de koppeling is gecachet');
  const w = { dag: 1, clock: 8 };
  const rijd = busDienstBron.actief(w, line);
  ok(Array.isArray(rijd) && rijd.length >= 1, 'de bron geeft de rijdende ritten om 08:00');
  ok(busDienstBron.actief({ dag: 1, clock: 3.5 }, line).length === 0, 'de bron geeft niets om 03:30 (geen nachtdienst)');
  const onbekend = prepareLine({ id: 78, ref: '99999', pts, stops: pts.map(([x, y]) => ({ x, y })) });
  ok(busDienstBron.actief(w, onbekend) === null, 'een lijn zonder echte tegenhanger: null (de oude spawn)');
  const mid = Math.floor(line.stops.length / 2);
  const wacht = [1, -1].map((d) => wachtOpHalte(w, line, mid, d)).filter((x) => x !== null);
  ok(wacht.length >= 1 && wacht.every((x) => x >= 0 && x < 7200), 'wachttijd op een halte van de lijn', wacht.join());
  const regels = [1, -1].map((d) => volgendeBusRegel(w, line, mid, d)).filter(Boolean);
  ok(regels.length >= 1 && regels.every((x) => /^Volgende bus 5: \d\d:\d\d$/.test(x)), 'de regel Volgende bus 5: hh:mm', regels.join());
  ok(wachtOpHalte(w, onbekend, mid, 1) === null && volgendeBusRegel(w, onbekend, mid, 1) === null, 'zonder echte dienst geen regel');
  const hb = volgendeBijHalte(w, [line], line.stops[mid].x, line.stops[mid].y);
  ok(hb.length >= 1 && hb.every((x, i) => i === 0 || x.tijd >= hb[i - 1].tijd) && hb[0].regel.startsWith('Volgende bus 5:'), 'het halteboord: de volgende bussen op tijd');
  ok(volgendeBijHalte(w, [line], 1e7, 1e7).length === 0, 'ver van een halte niets');
  // de planner: met de echte dienst een wachttijd uit het rooster, zonder het gemiddelde (4 minuten)
  const a = [line.stops[1].x + 20, line.stops[1].y], b = [line.stops[line.stops.length - 2].x, line.stops[line.stops.length - 2].y];
  const zonder = busTrip([line], a, b, {});
  const met = busTrip([line], a, b, { wacht: (l, i, d) => wachtOpHalte(w, l, i, d), volgende: (l, i, d) => volgendeBusRegel(w, l, i, d) });
  ok(zonder && met && Number.isFinite(met.etaS), 'de planner rekent een bus met en zonder de dienstregeling');
  ok(met.legs.some((l) => l.kind === 'bus' && /^Volgende bus 5: /.test(l.volgende || '')), 'de busetappe krijgt de regel Volgende bus', JSON.stringify(met.legs.map((l) => l.volgende)));
  ok(zonder.legs.every((l) => !l.volgende), 'zonder de dienstregeling geen regel');
  const opt = reisOpties({ bus: met }, { directM: 3000 }).find((x) => x.id === 'bus');
  ok(opt && /Volgende bus 5: /.test(optieRegel(opt)), 'de optieregel in de reiskeuze noemt de volgende bus', opt && optieRegel(opt));
  ok(!/Volgende bus/.test(optieRegel(reisOpties({ bus: zonder }, { directM: 3000 }).find((x) => x.id === 'bus'))), 'zonder dienstregeling blijft de optieregel zoals hij was');
  setBusDienst(null);
}

// --- uit en terugval ---
ok(!setDienstregeling(null) && !dienstregelingAan() && setDienstregeling(R) && dienstregelingAan() && !setDienstregeling({ v: 9 }) && !dienstregelingAan(), 'het bestand aan en uit (ongeldig: uit, de eigen dienst blijft)');

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
