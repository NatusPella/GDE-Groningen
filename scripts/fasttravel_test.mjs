// Snelreizen in de wereld (G49, fasttravel.js): bij een halte of taxistandplaats een bestemming kiezen, een korte rit, betalen; niet
// met sterren of tijdens een missie of dienst. Puur: de bestemmingen, de volgorde, de blokkades, de menuregel en de plek van de
// taxipaal; daarna de taxirit en de busrit via reiskaart.js reisOptieVoor (dezelfde prijs als Reis erheen op de kaart), en de lijm
// in de bronnen (halte, standplaats, prompt, kind, de rit van Reis erheen).
//   node scripts/fasttravel_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const F = await import('../game/js/fasttravel.js');
const { taxiPrice, TAXI_MIN_M, OV_MIN_M, busTrip, reisOpties, BUS_PRICE } = await import('../game/js/ovopties.js');
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${info !== '' ? ' (' + info + ')' : ''}`); } };

// --- bestemmingen ---
const landmarks = [{ name: 'Martinitoren', x: 214, y: 10 }, { name: 'Hoofdstation Groningen', x: -45, y: 956 }, { name: 'Kardinge', x: 2369, y: -2098 }, { name: 'Eemshaven', x: 17539, y: -24810 }];
const towns = [{ n: 'Groningen', x: 200, y: 0, kind: 'city' }, { n: 'Winsum', x: -3000, y: -14000, kind: 'village' }, { n: 'Delfzijl', x: 20000, y: -15000, kind: 'town' }, { n: 'Martinitoren', x: 1, y: 1, kind: 'town' }];
let pl = F.fastTravelPlaces({ landmarks, towns, home: { x: -1600, y: -1100 }, waypoint: { x: 500, y: 500, name: 'De Vismarkt' } });
ok(pl[0].soort === 'doel' && pl[0].name === 'Je doel: De Vismarkt', 'je doel op de kaart staat bovenaan');
ok(pl[1].soort === 'thuis' && pl[1].name === 'Thuis', 'daarna thuis');
ok(pl.filter((p) => p.soort === 'plek').length === 4, 'alle herkenningspunten');
ok(pl.some((p) => p.name === 'Delfzijl') && !pl.some((p) => p.name === 'Winsum'), 'plaatsen in het Ommeland: steden en dorpen met een kern, geen gehuchten', pl.map((p) => p.name).join(', '));
ok(!pl.some((p) => p.name === 'Groningen'), 'de stad zelf is geen bestemming');
ok(pl.filter((p) => p.name === 'Martinitoren').length === 1, 'geen dubbele naam');
ok(F.fastTravelPlaces({ landmarks: [{ name: 'X', x: NaN, y: 0 }] }).length === 0, 'een plek zonder geldige plek telt niet');
ok(F.fastTravelPlaces().length === 0, 'zonder gegevens geen bestemmingen');

const from = { x: 200, y: 0 };
let keus = F.pickDestinations(pl, from, { minM: TAXI_MIN_M, max: 4 });
ok(keus.length === 4 && keus[0].place.soort === 'doel' && keus[1].place.soort === 'thuis', 'doel en thuis eerst');
ok(!keus.some((k) => k.place.name === 'Martinitoren'), 'te dichtbij (onder de minimumafstand) valt weg');
ok(keus[2].place.name === 'Hoofdstation Groningen', 'daarna de plekken in de stad, dichtbij eerst', keus[2].place.name);
keus = F.pickDestinations(pl, from, { minM: 0, max: 20, route: (p) => (p.soort === 'plaats' ? null : { id: 'bus' }) });
ok(!keus.some((k) => k.place.soort === 'plaats') && keus.every((k) => k.route && k.route.id === 'bus'), 'alleen bestemmingen met een rit, met die rit erbij');
ok(F.pickDestinations(pl, null).length === 0, 'zonder beginplek niets');

// --- blokkades ---
ok(F.fastTravelBlock({}) === '', 'niets aan de hand: reizen kan');
ok(F.fastTravelBlock({ wanted: 1 }) === F.STERREN_TEKST, 'met sterren niet');
ok(F.fastTravelBlock({ gate: 'Niet nu: maak eerst je missie af' }) === 'Niet nu: maak eerst je missie af', 'tijdens een missie of dienst niet (de reden van playergate.js)');
ok(F.fastTravelBlock({ wanted: 2, gate: 'x' }) === F.STERREN_TEKST, 'sterren gaan voor');
ok(F.fastTravelBlock({ vehicle: true }) === 'Stap eerst uit', 'in een voertuig niet');
ok(F.fastTravelBlock({ swimming: true }) !== '', 'zwemmend niet');

// --- de menuregel ---
const optie = { id: 'bus', price: 3, afford: true, eta: '± 12 min', lines: [{ name: 'Lijn 5' }, { name: 'Lijn 5' }], transfers: 1 };
let rij = F.destinationRow(pl[2], optie);
ok(rij.label === pl[2].name && rij.price === 3 && rij.desc === 'Lijn 5 · 1 overstap · ± 12 min', 'lijn, overstap en reistijd, prijs apart', rij.desc);
ok(F.destinationRow(pl[2], optie, { gast: true }).desc.endsWith('alleen jij'), 'een gast leest dat alleen hij reist');
rij = F.destinationRow(pl[2], { id: 'taxi', price: 9, afford: false, blokkade: 'Je hebt €4 te weinig' });
ok(!rij.afford && rij.blokkade === 'Je hebt €4 te weinig', 'te duur: met de reden');

// --- de taxipaal ---
let s = F.rankSpot({ x: 10, y: 10, name: 'Taxistandplaats Binnenstad' }, { x: 14, y: 13 }, { x: 14, y: 20 });
ok(s.x === 14 && s.y === 13 && s.naam === 'Taxistandplaats Binnenstad', 'de paal staat op open grond naast het punt');
ok(Math.abs(s.ang - Math.PI / 2) < 1e-9, 'het bord kijkt naar de weg');
s = F.rankSpot({ x: 10, y: 10 }, { x: 100, y: 100 }, null);
ok(s.x === 10 && s.naam === 'Taxistandplaats' && s.ang === 0, 'open grond te ver weg: het punt zelf');
ok(F.rankSpot({ x: NaN, y: 0 }) === null, 'een kapot punt: geen paal');
ok(F.rankSpot({ x: 0, y: 0, name: 'Taxistandplaats Stationsgebied 2' }).naam === 'Taxistandplaats Stationsgebied', 'het volgnummer van de bron staat niet op het bord');

// --- de rit: dezelfde prijs als Reis erheen ---
const { reisOptieVoor } = await import('../game/js/reiskaart.js');
const speler = { x: 0, y: 0 };
const world = { player: speler, players: [speler], money: 100, wanted: 0 };
const doel = { x: 3000, y: 4000 };
const tx = reisOptieVoor(world, doel, 'taxi');
ok(tx && tx.id === 'taxi' && tx.price === taxiPrice(5000 * 1.25), 'de taxi kost wat hij op de kaart kost', tx && tx.price);
ok(tx && tx.afford && !tx.blokkade, 'genoeg geld: de taxi kan');
ok(!reisOptieVoor({ ...world, money: 2 }, doel, 'taxi').afford, 'te weinig geld: uitgeschakeld');
ok(reisOptieVoor({ ...world, wanted: 2 }, doel, 'taxi').blokkade, 'met sterren rijdt geen taxi');
ok(!reisOptieVoor(world, { x: 100, y: 0 }, 'taxi').afford, 'te dichtbij voor een taxi');
ok(reisOptieVoor(world, { x: 100, y: 0 }, 'bus') === null, 'te dichtbij voor de bus: geen rij');
ok(reisOptieVoor(world, doel, 'boot') === null, 'alleen bus en taxi bij een halte of standplaats');
// de bus rekent met busTrip zoals Reis erheen: een rechte lijn met haltes bij begin en eind
const lijn = { ref: '5', name: 'Lijn 5', stops: [], pts: [[0, 0], [6000, 0]], cum: [0, 6000], length: 6000 };
for (let i = 0; i <= 12; i++) lijn.stops.push({ s: i * 500, x: i * 500, y: 0 });
const rit = busTrip([lijn], [0, 0], [5900, 50]);
const bus = reisOpties({ bus: rit }, { directM: 5900, money: 100 }).find((o) => o.id === 'bus');
ok(rit && bus && bus.price === BUS_PRICE && bus.stops[0].kind === 'instap', 'de busrit begint bij de halte waar je staat en kost een buskaartje', bus && bus.price);
ok(OV_MIN_M > TAXI_MIN_M, 'de bus pas vanaf een langere afstand dan de taxi');

// --- de lijm ---
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
const live = src('fasttravellive.js'), halte = src('bushalte.js'), rank = src('taxirank.js'), prompts = src('prompts.js'), main = src('main.js');
ok(/gateWhy\(world, 'ov'\)/.test(live) && /wanted/.test(live), 'snelreizen vraagt de missie- en dienstslot (playergate.js) en de sterren');
ok(/startMeerijden\(world, optie, dest\)/.test(live), 'de rit is die van Reis erheen (reisrit.js startMeerijden)');
ok(/fastTravelSection\(world, 'bus'/.test(halte) && /title: 'Meerijden'/.test(halte), 'de halte heeft een sectie Meerijden');
ok(/fastTravelSection\(world, 'taxi'/.test(rank), 'de standplaats biedt de taxi');
ok(/FAC\.byKind\.get\('taxi'\)/.test(rank), 'de standplaatsen zijn de echte taxistandplaatsen (facilities.js)');
ok(/taxiRankPrompt\(world\)/.test(prompts) && /registerActivityKind\(taxiRankKind\)/.test(main), 'prompt en kind zijn aangemeld');
ok(/export function gastRankE/.test(rank) && /export function gastHalteE/.test(halte) && /gastHalteE\(world\) \|\| gastRankE\(world\)/.test(src('coopgastlokaal.js')), 'een gast drukt zelf E bij een halte of standplaats en reist voor zichzelf (#1563)');
const st = src('stationtravel.js');
ok(/w\.wanted > 0/.test(st) && /gateWhy\(w, 'ov'\)/.test(st), 'de trein (kaartautomaat) heeft dezelfde regels: geen sterren, geen missie');

console.log(fails ? `${fails} van ${n} mislukt` : `fasttravel_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
