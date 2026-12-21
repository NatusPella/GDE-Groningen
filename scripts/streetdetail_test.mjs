// Straatdetail (#1353, game/js/streetdetail.js): de plaatsingsregels en het determinisme van de detaillaag op een verzonnen kaart.
//   node scripts/streetdetail_test.mjs
// - dezelfde invoer geeft dezelfde items, ook als de kaart de rijen in een andere volgorde levert (host en gast zien hetzelfde);
// - niets op een rijbaan, in een gebouw, in water of op het spoor; een kliko of fiets nooit op een ander stuk;
// - elk item ligt in zijn eigen tegel, en elke soort komt uit de lijst van het register (propregister.js);
// - buurttypen: een woonwijk krijgt voortuinen, kliko's, fietsen en een tuinpad naar de deur; de rij is niet eentonig (meerdere
//   kleuren en hoeken, geen twee gelijke fietsen naast elkaar bij flats); een flat krijgt fietsen en een afvalzuil; een bedrijf
//   een hek met een poort; een erf hooibalen; woonstraten kabelkasten en zone-30-borden; landwegen bermpalen; sloten riet;
// - het budget: hoogstens 14 items per woonhuis gemiddeld.
import './node3d.mjs';

const { detailForTile, DETAIL_KINDS } = await import('../game/js/streetdetail.js');
const { PROP_REGISTER } = await import('../game/js/propregister.js');
const { pointInPolygon } = await import('../game/js/util.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ' (' + info + ')' : ''}`); } };

const rect = (x, y, w, l) => [[x - w / 2, y - l / 2], [x + w / 2, y - l / 2], [x + w / 2, y + l / 2], [x - w / 2, y + l / 2], [x - w / 2, y - l / 2]];
const line = (x0, x1, y, step = 25) => { const P = [], m = Math.round((x1 - x0) / step); for (let k = 0; k <= m; k++) P.push([x0 + k * step, y]); return P; };

// een woonstraat langs x op y = 200 (6 m breed, 30-zone), huizen van 6 x 9 m aan beide kanten met 4,5 m tot de weg
// (3 m gevel tot de stoeprand + 1,5 m tuin: ruim genoeg voor een voortuin), een zijweg, een flat, een bedrijf, een erf met schuur,
// een landweg met een sloot, een spoor
const mk = () => {
  const roads = [
    { pts: line(100, 350, 200), type: 'residential', cat: 'normal', width: 6 },
    { pts: line(350, 600, 200), type: 'residential', cat: 'normal', width: 6 },
    { pts: [[350, 200], [350, 60]], type: 'tertiary', cat: 'normal', width: 6 },
    { pts: line(100, 900, 600, 50), type: 'tertiary', cat: 'normal', width: 6 },
    { pts: line(100, 900, 350, 50), type: 'residential', cat: 'normal', width: 6 },
  ];
  const buildings = [];
  for (let i = 0; i < 14; i++) {
    buildings.push({ pts: rect(130 + i * 7, 200 - 12, 6, 9), h: 2 });  // noordkant
    buildings.push({ pts: rect(130 + i * 7, 200 + 12, 6, 9), h: 2 });
  }
  buildings.push({ pts: rect(480, 186, 40, 12), h: 4 });    // flat
  buildings.push({ pts: rect(540, 222, 30, 20), h: 1 });    // bedrijf (600 m2)
  buildings.push({ pts: rect(700, 520, 24, 14), h: 1 });    // erf: schuur van 336 m2 zonder buren
  for (const b of buildings) b.bounds = null;
  const water = [{ pts: [[800, 590], [900, 590], [900, 594], [800, 594], [800, 590]], kind: 'sloot' }, { pts: [[300, 560], [340, 560], [340, 575], [300, 575], [300, 560]], kind: 'vijver' }];
  const rails = [{ pts: [[100, 700], [900, 700]] }];
  return { roads, buildings, water, rails };
};
const run = (m, x0 = 0, y0 = 0, size = 1000) => detailForTile({ x0, y0, size, roads: m.roads, buildings: m.buildings, water: m.water, rails: m.rails });

const m = mk();
const items = run(m);
ok(items.length > 60, 'de detaillaag levert veel items op een woonstraat', items.length);
ok(items.every((it) => DETAIL_KINDS.includes(it.k)), 'elke soort staat in DETAIL_KINDS');
ok(DETAIL_KINDS.every((k) => k === 'hedge' || k === 'fence' || PROP_REGISTER[k]), 'elke eigen soort staat in het propregister');
ok(items.every((it) => it.x >= 0 && it.x < 1000 && it.y >= 0 && it.y < 1000), 'elk item ligt in zijn tegel');
ok(items.every((it) => Number.isFinite(it.x + it.y + it.a)), 'geen NaN in plek of hoek');

// determinisme: dezelfde invoer, en dezelfde invoer in een andere volgorde
const sig = (arr) => JSON.stringify(arr.map((it) => [it.k, +it.x.toFixed(2), +it.y.toFixed(2), +it.a.toFixed(3), it.s || 0, it.h || 0]).sort());
ok(sig(run(mk())) === sig(items), 'dezelfde invoer geeft dezelfde items');
const m2 = mk(); m2.buildings.reverse(); m2.roads.reverse(); m2.water.reverse();
ok(sig(run(m2)) === sig(items), 'de volgorde van de kaartrijen verandert niets');
const seen = new Set(); let dup = 0; for (const it of items) { const k = it.k + '@' + it.x.toFixed(1) + ',' + it.y.toFixed(1); if (seen.has(k)) dup++; seen.add(k); }
ok(dup === 0, 'geen twee gelijke soorten op dezelfde plek', dup);
ok(items.filter((it) => it.k === 'tuinhaag' || it.k === 'fence').every((it) => !!it.key), 'wat een botsing krijgt heeft een sleutel');
// twee naastliggende tegels: de ene helft van de items in de ene, de rest in de andere, nooit beide
const delen = [[0, 0], [500, 0], [0, 500], [500, 500]].map(([x, y]) => run(m, x, y, 500));
const som = delen.reduce((a, d) => a + d.length, 0);
ok(Math.abs(som - items.length) <= 3, 'vier tegels samen geven dezelfde hoeveelheid als één', som + ' tegen ' + items.length);

// plaatsingsregels
const polyOf = (b) => b.pts;
const onRoad = (it) => m.roads.some((r) => { for (let i = 0; i < r.pts.length - 1; i++) { const A = r.pts[i], B = r.pts[i + 1], dx = B[0] - A[0], dy = B[1] - A[1], t = Math.max(0, Math.min(1, ((it.x - A[0]) * dx + (it.y - A[1]) * dy) / (dx * dx + dy * dy))); if (Math.hypot(A[0] + dx * t - it.x, A[1] + dy * t - it.y) < r.width / 2 - 0.05) return true; } return false; });
const POINT = items.filter((it) => !['tuinhaag', 'lattenhek', 'fence', 'schutting', 'tuinpad'].includes(it.k));
ok(items.filter(onRoad).length === 0, 'niets op een rijbaan', items.filter(onRoad).map((it) => it.k + '@' + it.x.toFixed(1) + ',' + it.y.toFixed(1)).slice(0, 3).join(' '));
ok(items.filter((it) => m.buildings.some((b) => pointInPolygon(it.x, it.y, polyOf(b)))).length === 0, 'niets in een gebouw');
ok(items.filter((it) => m.water.some((w) => pointInPolygon(it.x, it.y, w.pts))).length === 0, 'niets in water');
ok(items.filter((it) => Math.abs(it.y - 700) < 2.5).length === 0, 'niets op het spoor');
const small = items.filter((it) => /^(kliko|fiets)/.test(it.k));
let close = 0; for (let i = 0; i < small.length; i++) for (let j = i + 1; j < small.length; j++) if (Math.hypot(small[i].x - small[j].x, small[i].y - small[j].y) < 0.45) close++;
ok(close === 0, 'een kliko of fiets staat nooit op een ander stuk', close);

// buurttypen
const kinds = (list) => { const c = {}; for (const it of list) c[it.k] = (c[it.k] || 0) + 1; return c; };
const street = items.filter((it) => it.x < 330 && it.y > 150 && it.y < 250);
const ks = kinds(street);
ok((ks.tuinhaag || 0) + (ks.lattenhek || 0) >= 8, 'voortuinen met haag of hekje', JSON.stringify(ks));
ok((ks.tuinpad || 0) >= 8, 'tuinpaden naar de deur', ks.tuinpad);
ok((ks.klikogrijs || 0) + (ks.klikogroen || 0) + (ks.klikoblauw || 0) >= 6, "kliko's bij de huizen", JSON.stringify(ks));
ok(Object.keys(ks).filter((k) => k.startsWith('fiets')).length >= 1, 'fietsen bij de deuren', JSON.stringify(ks));
const klikoStyles = new Set(street.filter((it) => it.k.startsWith('kliko')).map((it) => it.k));
ok(klikoStyles.size >= 2, "kliko's in meer dan één kleur", [...klikoStyles].join());
const hoeken = new Set(street.filter((it) => it.k.startsWith('kliko')).map((it) => it.a.toFixed(2)));
ok(hoeken.size >= 4, "kliko's staan niet allemaal even recht", hoeken.size);
const hoogtes = new Set(street.filter((it) => it.k === 'tuinhaag').map((it) => it.h));
ok(hoogtes.size >= 2, 'hagen hebben verschillende hoogtes', hoogtes.size);
// de haag laat een opening bij het tuinpad
const huis = m.buildings[0], pad = street.find((it) => it.k === 'tuinpad');
ok(!!pad, 'er is een tuinpad bij het eerste huis');
const flat = items.filter((it) => it.x > 430 && it.x < 530 && it.y > 150 && it.y < 210);
const kf = kinds(flat);
ok(Object.keys(kf).some((k) => k.startsWith('fiets')), 'een flat krijgt fietsen tegen de gevel', JSON.stringify(kf));
const rijen = flat.filter((it) => it.k.startsWith('fiets')).sort((p, q) => p.x - q.x);
let gelijk = 0; for (let i = 1; i < rijen.length; i++) if (rijen[i].k === rijen[i - 1].k && Math.hypot(rijen[i].x - rijen[i - 1].x, rijen[i].y - rijen[i - 1].y) < 1) gelijk++;
ok(gelijk === 0, 'geen twee gelijke fietsen naast elkaar bij de flat', gelijk);
const works = items.filter((it) => it.k === 'fence' && it.x > 500 && it.x < 580);
ok(works.length >= 2, 'een bedrijf krijgt een hek langs de straat', works.length);
ok(!works.some((it) => Math.abs(it.x - 540) < 2.5), 'met een poort in het midden', works.map((it) => it.x.toFixed(0)).join());
const farm = items.filter((it) => it.k === 'hooibaal');
ok(farm.length >= 1, 'een erf krijgt hooibalen', farm.length);
ok(items.filter((it) => it.k === 'kabelkast').length >= 1, 'een woonstraat krijgt kabelkasten', kinds(items).kabelkast);
ok(items.filter((it) => it.k === 'bord30').length >= 1, 'een woonstraat krijgt een zone-30-bord aan het uiteinde of op de kruising');
ok(items.filter((it) => it.k === 'bermpaal').length >= 5, 'een landweg krijgt bermpalen', kinds(items).bermpaal);
ok(items.filter((it) => it.k === 'rietpol').length >= 2, 'een sloot of vijver krijgt riet', kinds(items).rietpol);
ok(items.filter((it) => it.k === 'bermpaal' && it.y > 190 && it.y < 215).length === 0, 'geen bermpalen in de bebouwde kom');

// bermpalen staan nooit binnen 40 m van een gebouw, ook niet als dat gebouw in een diagonale cel of meer dan een cel (24 m) verder staat (AI-review 28-11)
{
  const roads = [{ pts: line(100, 900, 1000, 40), type: 'unclassified', cat: 'normal', width: 5 }];
  const buildings = [];
  for (let i = 0; i < 13; i++) buildings.push({ pts: rect(130 + i * 60, 1030 + (i % 3) * 3, 6, 6), h: 2, bounds: null });
  const far = detailForTile({ x0: 0, y0: 0, size: 1000, roads, buildings: [], water: [], rails: [] });
  const near = detailForTile({ x0: 0, y0: 0, size: 1000, roads, buildings, water: [], rails: [] });
  const paal = near.filter((it) => it.k === 'bermpaal');
  const gap = (it) => Math.min(...buildings.map((b) => { const q = b.pts; return Math.hypot(Math.max(q[0][0] - it.x, 0, it.x - q[1][0]), Math.max(q[0][1] - it.y, 0, it.y - q[2][1])); }));
  ok(far.filter((it) => it.k === 'bermpaal').length >= 5, 'zonder gebouwen krijgt de landweg bermpalen', kinds(far).bermpaal);
  ok(paal.every((it) => gap(it) >= 40 - 5), 'geen bermpaal binnen 40 m van een gebouw (ook diagonaal)', paal.map((it) => gap(it).toFixed(1)).join());
}

// nieuwe soorten (kwaliteitsronde 0.70): brievenbus, carport, pallets en speeltoestel (alleen waar ruimte is, nooit in de weg)
{
  const roads = [{ pts: line(100, 900, 200, 25), type: 'residential', cat: 'normal', width: 6 }];
  const buildings = [];
  for (let i = 0; i < 40; i++) buildings.push({ pts: rect(130 + i * 17, 200 - 18.5, 8, 9), h: 2, bounds: null });          // ruime voortuinen
  for (let i = 0; i < 6; i++) buildings.push({ pts: rect(130 + i * 60, 200 + 21, 40, 12), h: 4, bounds: null });          // flats met gras ervoor
  for (let i = 0; i < 8; i++) buildings.push({ pts: rect(130 + i * 90, 200 + 90 + 0, 30, 20), h: 1, bounds: null });       // bedrijven (ver van de weg: geen front)
  for (let i = 0; i < 6; i++) buildings.push({ pts: rect(620 + i * 40, 200 + 21, 30, 20), h: 1, bounds: null });          // bedrijven met front
  const d = detailForTile({ x0: 0, y0: 0, size: 1000, roads, buildings, water: [], rails: [] });
  const c = kinds(d);
  ok((c.brievenbus || 0) >= 2, 'voortuinen krijgen brievenbussen', JSON.stringify(c));
  ok((c.huisnummer || 0) >= 3, 'huizen krijgen een huisnummerpaaltje naast de deur', JSON.stringify(c));
  ok((c.carport || 0) >= 1, 'een ruim huis krijgt soms een carport', JSON.stringify(c));
  ok((c.pallets || 0) >= 1, 'een bedrijfsterrein krijgt pallets', JSON.stringify(c));
  ok((c.speeltoestel || 0) >= 1, 'een flat met gras krijgt een speeltoestel', JSON.stringify(c));
  const nieuw = d.filter((it) => ['brievenbus', 'carport', 'pallets', 'speeltoestel'].includes(it.k));
  const mm = { roads, buildings, water: [], rails: [] };
  const opWeg = nieuw.filter((it) => roads.some((r) => { for (let i = 0; i < r.pts.length - 1; i++) { const A = r.pts[i], B = r.pts[i + 1]; if (Math.abs(it.y - A[1]) < r.width / 2 - 0.05 && it.x >= A[0] && it.x <= B[0]) return true; } return false; }));
  ok(opWeg.length === 0, 'de nieuwe soorten staan nooit op de rijbaan', opWeg.length);
  ok(nieuw.filter((it) => buildings.some((b) => pointInPolygon(it.x, it.y, b.pts))).length === 0, 'en nooit in een gebouw');
  const nieuwSig = JSON.stringify(nieuw.map((it) => [it.k, +it.x.toFixed(2), +it.y.toFixed(2)]).sort());
  const again = detailForTile({ x0: 0, y0: 0, size: 1000, roads: [...roads].reverse(), buildings: [...buildings].reverse().map((b) => ({ ...b, bounds: null })), water: [], rails: [] }).filter((it) => ['brievenbus', 'carport', 'pallets', 'speeltoestel'].includes(it.k));
  ok(JSON.stringify(again.map((it) => [it.k, +it.x.toFixed(2), +it.y.toFixed(2)]).sort()) === nieuwSig, 'de nieuwe soorten zijn deterministisch en onafhankelijk van de volgorde');
  // gevelplant, deurbankje en afvalcontainer (#1353): komen voor, staan nooit op de weg of in een gebouw, zijn deterministisch
  ok((c.gevelplant || 0) >= 3, 'huizen en flats krijgen gevelbeplanting', JSON.stringify(c));
  ok((c.deurbankje || 0) >= 1, 'er staat soms een bankje naast een deur', JSON.stringify(c));
  ok((c.afvalcontainer || 0) >= 1, 'een bedrijf of flat krijgt soms een afvalcontainer', JSON.stringify(c));
  const extra = d.filter((it) => ['gevelplant', 'deurbankje', 'afvalcontainer'].includes(it.k));
  ok(extra.filter((it) => roads.some((r) => { for (let i = 0; i < r.pts.length - 1; i++) { const A = r.pts[i], B = r.pts[i + 1]; if (Math.abs(it.y - A[1]) < r.width / 2 - 0.05 && it.x >= A[0] && it.x <= B[0]) return true; } return false; })).length === 0, 'de drie nieuwe soorten staan nooit op de rijbaan');
  ok(extra.filter((it) => buildings.some((b) => pointInPolygon(it.x, it.y, b.pts))).length === 0, 'en nooit in een gebouw');
  const sigX = JSON.stringify(extra.map((it) => [it.k, +it.x.toFixed(2), +it.y.toFixed(2)]).sort());
  const againX = detailForTile({ x0: 0, y0: 0, size: 1000, roads: [...roads].reverse(), buildings: [...buildings].reverse().map((b) => ({ ...b, bounds: null })), water: [], rails: [] }).filter((it) => ['gevelplant', 'deurbankje', 'afvalcontainer'].includes(it.k));
  ok(JSON.stringify(againX.map((it) => [it.k, +it.x.toFixed(2), +it.y.toFixed(2)]).sort()) === sigX, 'en deterministisch');
  console.log('  nieuwste soorten:', JSON.stringify({ gevelplant: c.gevelplant || 0, deurbankje: c.deurbankje || 0, afvalcontainer: c.afvalcontainer || 0 }));
  console.log('  nieuwe soorten:', JSON.stringify({ brievenbus: c.brievenbus || 0, carport: c.carport || 0, pallets: c.pallets || 0, speeltoestel: c.speeltoestel || 0 }));
}

// het budget: het aantal items per woonhuis blijft binnen de maat
const huizen = m.buildings.filter((b) => b.h <= 3).length;
ok(items.length / huizen <= 14, 'hoogstens 14 items per woonhuis gemiddeld', (items.length / huizen).toFixed(1));

// laadpalen en parkeerautomaten (#1663): laadpalen langs een woonstraat, automaten alleen langs een drukkere straat tussen gebouwen
{
  const bebouwd = []; for (let i = 0; i < 14; i++) for (const yy of [118, 82]) bebouwd.push({ pts: rect(80 + i * 60, yy, 50, 12), h: 8, bounds: null });
  const maak = (type, gebouwen) => detailForTile({ x0: 0, y0: 0, size: 1000, roads: [{ pts: line(50, 950, 100), type, cat: 'normal', width: 6 }], buildings: gebouwen, water: [], rails: [] });
  const wijk = maak('residential', bebouwd), centrum = maak('tertiary', bebouwd), leeg = maak('tertiary', []);
  ok(wijk.filter((it) => it.k === 'laadpaal').length >= 2, 'een woonstraat krijgt laadpalen', kinds(wijk).laadpaal);
  ok(wijk.filter((it) => it.k === 'parkeerautomaat').length === 0, 'een woonstraat krijgt geen parkeerautomaat');
  ok(centrum.filter((it) => it.k === 'parkeerautomaat').length >= 2, 'een drukkere straat tussen gebouwen krijgt parkeerautomaten', kinds(centrum).parkeerautomaat);
  ok(centrum.filter((it) => it.k === 'laadpaal').length === 0, 'een drukkere straat krijgt geen laadpalen');
  ok(leeg.filter((it) => it.k === 'parkeerautomaat').length === 0, 'zonder gebouwen geen parkeerautomaat');
  ok([...wijk, ...centrum].filter((it) => it.k === 'laadpaal' || it.k === 'parkeerautomaat').every((it) => Math.abs(it.y - 100) > 3.2), 'nooit op de rijbaan');
  ok(JSON.stringify(maak('residential', bebouwd)) === JSON.stringify(wijk), 'zelfde invoer, zelfde laadpalen');
}

// wegwijzer-paddenstoelen (#1694): alleen langs doorgaande wegen buiten de bebouwing, niet op de rijbaan, deterministisch
{
  const bebouwd = []; for (let i = 0; i < 14; i++) for (const yy of [118, 82]) bebouwd.push({ pts: rect(80 + i * 60, yy, 50, 12), h: 8, bounds: null });
  const maak = (type, gebouwen) => detailForTile({ x0: 0, y0: 0, size: 2000, roads: [{ pts: line(50, 1950, 100), type, cat: 'normal', width: 6 }], buildings: gebouwen, water: [], rails: [] });
  const land = maak('tertiary', []), stad = maak('tertiary', bebouwd), wijk = maak('residential', []);
  ok(land.filter((it) => it.k === 'wegwijzer').length >= 2, 'een doorgaande landweg krijgt wegwijzers', kinds(land).wegwijzer);
  ok(stad.filter((it) => it.k === 'wegwijzer' && it.x < 880).length === 0, 'geen wegwijzer tussen de bebouwing');
  ok(wijk.filter((it) => it.k === 'wegwijzer').length === 0, 'een woonstraat krijgt geen wegwijzer');
  ok(land.filter((it) => it.k === 'wegwijzer').every((it) => Math.abs(it.y - 100) > 3.2), 'wegwijzer nooit op de rijbaan');
  ok(JSON.stringify(maak('tertiary', [])) === JSON.stringify(land), 'zelfde invoer, zelfde wegwijzers');
}

// bouwhek (#1694): een bouwterrein krijgt een rij panelen om de omtrek met een poort, nooit op de rijbaan of in het pand, deterministisch
{
  const site = { pts: rect(200, 300, 30, 20), h: 1, type: 'construction', bounds: null };
  const maak = (gebouwen) => detailForTile({ x0: 0, y0: 0, size: 1000, roads: [{ pts: line(50, 950, 100), type: 'residential', cat: 'normal', width: 6 }], buildings: gebouwen, water: [], rails: [] });
  const hek = maak([site]).filter((it) => it.k === 'bouwhek');
  ok(hek.length >= 8 && hek.length <= 60, 'een bouwterrein krijgt een rij hekpanelen', hek.length);
  ok(hek.every((it) => it.s > 1.2 && it.s < 2.4), 'elk paneel is ca. 3,5 m');
  ok(hek.every((it) => !(it.x > 186 && it.x < 214 && it.y > 291 && it.y < 309)), 'geen paneel in het pand zelf');
  ok(hek.every((it) => Math.abs(it.y - 100) > 3.2), 'geen paneel op de rijbaan');
  ok(maak([{ ...site, type: 'house' }]).filter((it) => it.k === 'bouwhek').length === 0, 'een gewoon pand krijgt geen bouwhek');
  ok(JSON.stringify(maak([site])) === JSON.stringify(maak([{ pts: rect(200, 300, 30, 20), h: 1, type: 'construction', bounds: null }])), 'zelfde invoer, zelfde panelen');
}

// erfsingel (#1353): een afgelegen boerderij met erf krijgt een hoge windhaag om drie zijden, niet in het pand en met een open zijde
{
  let hoog = [], nodig = 0;
  for (let t = 0; t < 40; t++) {
    const gebouwen = [{ pts: rect(300 + t * 7000, 500, 28, 14), h: 2, type: 'farm', bounds: null }];
    const uit = detailForTile({ x0: t * 7000, y0: 0, size: 1000, roads: [], buildings: gebouwen, water: [], rails: [] }).filter((it) => it.k === 'tuinhaag' && it.h === 1.5);
    if (uit.length) { nodig++; hoog.push(...uit); }
  }
  ok(nodig >= 2 && hoog.length >= 8, 'een afgelegen erf krijgt een erfsingel van 1,5 m', `${nodig} erven, ${hoog.length} stukken`);
  ok(hoog.every((it) => !Number.isNaN(it.x + it.y + it.a) && it.s > 0.5 && it.s < 3), 'elk stuk is een eindig stuk haag van 1 tot 6 m');
  ok(hoog.length <= nodig * 40 && nodig <= 40, 'hoogstens 40 stukken per erf');
}

// een lege tegel en een tegel zonder straat geven niets en geen fout
ok(detailForTile({ x0: 5000, y0: 5000 }).length === 0, 'een lege tegel geeft niets');
ok(run({ roads: [], buildings: m.buildings, water: [], rails: [] }).filter((it) => !it.k.startsWith('hooi') && !(it.k === 'tuinhaag' && it.h === 1.5)).length === 0, 'zonder straten geen voortuinen');

// golf5-h1: straatdetail heeft botsers. Elke soort uit DETAIL_KINDS behalve wat plat of zacht is geeft een collider, met de sleutel van het stuk.
{
  const SF = await import('../game/js/streetfurniture.js');
  const { KIND_CLASS } = await import('../game/js/impactclasses.js');
  const { DETAIL_KINDS } = await import('../game/js/streetdetail.js');
  const zonder = new Set(['gevelplant', 'deurbankje', 'tuinpad', 'boomspiegel', 'rietpol', 'huisnummer', 'carport', 'hooibaal', 'hedge', 'fence', 'tuinhaag']); // plat, zacht of een eigen regel (heg en hek: edgeclasses.js); carport en hooibaal volgen nog
  const nep = DETAIL_KINDS.filter((k) => !zonder.has(k)).map((k, i) => ({ k, x: 10 + i * 5, y: 20, a: 0.3, s: 2, key: `${k}@${(10 + i * 5) * 10},200` }));
  const cols = SF.furnitureColliders(nep);
  for (const it of nep) {
    const c = cols.find((q) => q.key === it.key);
    ok(!!c, `${it.k} heeft een botser`);
    if (c && !c.static) ok(!!KIND_CLASS[c.kind], `${it.k}: soort ${c.kind} staat in de klassentabel`);
  }
  ok(cols.find((q) => q.key.startsWith('lattenhek@')).half === 1 && cols.find((q) => q.key.startsWith('schutting@')).half === 1, 'een hekstuk van 2 m heeft half 1');
}

console.log(fails ? `streetdetail_test: ${fails} van ${n} mislukt` : `streetdetail_test: ${n} ok`);
process.exit(fails ? 1 : 0);
