// Echte drukte (docs/ECHTE-DATA-VERKEER.md): bouwt game/data/drukte_profielen.json uit open data. Alleen bij het BOUWEN (ontwikkeling); het spel
// haalt hier niets voor op.
//
//   node scripts/data/drukte_build.mjs --cache=<map met de ruwe bestanden> [--uit=game/data/drukte_profielen.json]
//
// Ruwe bestanden (buiten git, in --cache; ophalen met generieke User-Agent, hooguit 1 verzoek per seconde):
//   uurverdeling_werkdagen_2024.json, uurverdeling_weekdagen_2024.json
//       curl -A "GDE-Groningen-dev/1.0" "https://geo.rijkswaterstaat.nl/services/ogc/gdr/inweva/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&OUTPUTFORMAT=application/json&TYPENAMES=<laag>&BBOX=190000,550000,275000,620000,urn:ogc:def:crs:EPSG::28992"
//       (Rijkswaterstaat INWEVA, CC0: het gemiddelde uurverloop per wegvak van het hoofdwegennet, werkdag en gemiddelde van alle dagen)
//   telcijfers.csv   https://data.groningen.nl/sites/default/files/open-data/tellingen_autoverkeer_werkdag.csv  (gemeente Groningen, CC-BY 4.0)
//   fiets2016.xlsx   https://open.utrecht.nl/sites/default/files/open-data/utrecht-fietstellingen-2016-totaal.xlsx  (gemeente Utrecht, CC0:
//                    10 vaste telpunten, het hele jaar 2016, uurverloop per dag van de week; de enige open uurtelling van fietsers die direct
//                    te downloaden is, dus een stand-in voor het Nederlandse fietsritme; de Fietstelweek en de Dexter-export van NDW vragen
//                    een aanvraag per e-mail en zijn niet gebruikt)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  normaliseer, afronden, optel, klasseVanWeg, middenVan, weekendUit, zipBestanden, bladRijen, sharedStrings, uurBlokken, profielUitBlok,
  zomerIndex, mediaan, sleutelNaam, leesTelcijfers,
} from './drukte_lib.mjs';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const CACHE = arg('cache');
if (!CACHE) { console.error('Gebruik: node scripts/data/drukte_build.mjs --cache=<map>'); process.exit(2); }
const UIT = arg('uit', 'game/data/drukte_profielen.json');
const lees = (f) => fs.readFileSync(path.join(CACHE, f));

// --- 1. auto's: INWEVA ---------------------------------------------------------------------------------------------------
const wr = JSON.parse(lees('uurverdeling_werkdagen_2024.json')).features;
const wk = new Map(JSON.parse(lees('uurverdeling_weekdagen_2024.json')).features.map((f) => [f.properties.vbn_id, f.properties]));
const uren = (p, suf) => Array.from({ length: 24 }, (_, i) => Number(p[`al_${String(i).padStart(2, '0')}_${suf}`]) || 0);
const klassen = {};
const segmenten = [];
for (const f of wr) {
  const p = f.properties;
  const [x, y] = middenVan(f.geometry && f.geometry.coordinates);
  const klasse = klasseVanWeg(p.wegnrhmp_b, x, y);
  const w = uren(p, 'wr');
  const totaal = Number(p.al_e_wr) || w.reduce((a, b) => a + b, 0);
  const z = wk.get(p.vbn_id);
  if (!klasse || !(totaal > 0) || !z) continue;
  const zeven = uren(z, 'wk');
  const k = (klassen[klasse] ||= { werk: [], zeven: [], n: 0 });
  k.werk.push(w); k.zeven.push(zeven); k.n++;
  segmenten.push({ nr: p.wegnrhmp_b, klasse, x: Math.round(x), y: Math.round(y), totaal });
}
const auto = {};
for (const [naam, k] of Object.entries(klassen)) {
  const werk = optel(k.werk), zeven = optel(k.zeven);
  const weekend = weekendUit(werk, zeven);
  const werkSom = werk.reduce((a, b) => a + b, 0), weekSom = weekend.reduce((a, b) => a + b, 0);
  auto[naam] = { n: k.n, werk: normaliseer(werk).map((v) => afronden(v)), weekend: normaliseer(weekend).map((v) => afronden(v)), weekendVol: afronden(weekSom / werkSom) };
}
// De stad en het dorp: lokale straten hebben geen eigen uurtelling in de open data. Afgeleid van de ring, verdund met een vlakke dagbasis
// (een woonstraat kent geen scherpe spits): 60% ring, 40% vlak. Dit is een modelkeuze en staat zo in het bestand.
const ring = auto.ring;
const meng = (lijst, a) => lijst.map((v) => afronden(a * v + (1 - a)));
auto.straat = { n: 0, afgeleid: 'ring 60% + vlak 40%', werk: meng(ring.werk, 0.6), weekend: meng(ring.weekend, 0.6), weekendVol: ring.weekendVol };
auto.dorp = { n: 0, afgeleid: 'regionaal 50% + vlak 50%', werk: meng(auto.regionaal.werk, 0.5), weekend: meng(auto.regionaal.weekend, 0.5), weekendVol: auto.regionaal.weekendVol };

// segmenten: de index 0..1 binnen de klasse (de drukste wegvak van de klasse is 1)
const maxPerKlasse = {};
for (const s of segmenten) maxPerKlasse[s.klasse] = Math.max(maxPerKlasse[s.klasse] || 0, s.totaal);
const hoofdweg = segmenten.map((s) => [s.nr, s.klasse, s.x, s.y, afronden(s.totaal / maxPerKlasse[s.klasse])]).sort((a, b) => b[4] - a[4]);

// --- 2. de stad: de telcijfers van de gemeente ----------------------------------------------------------------------------
const tel = leesTelcijfers(lees('telcijfers.csv').toString('utf8'));
const JAAR = '2019';   // het laatste jaar voor de pandemie (2020 is een dip)
const stad = [];
for (const r of tel) {
  const v = r.jaren[JAAR] ?? r.jaren['2018'];
  if (v > 0) stad.push({ weg: r.weg, vak: r.vak, v });
}
const maxStad = Math.max(...stad.map((s) => s.v));
// een straat kan meer telvakken hebben: de drukste telt
const perNaam = new Map();
for (const s of stad) { const k = sleutelNaam(s.weg); if (!perNaam.has(k) || perNaam.get(k).v < s.v) perNaam.set(k, s); }
const straten = [...perNaam.entries()].map(([k, s]) => [k, s.weg, s.v, afronden(s.v / maxStad)]).sort((a, b) => b[3] - a[3]);

// --- 3. fietsers: Utrecht 2016 -------------------------------------------------------------------------------------------
const zip = zipBestanden(lees('fiets2016.xlsx'));
const strings = sharedStrings(zip.get('xl/sharedStrings.xml')().toString('utf8'));
const werkL = [], zaL = [], zoL = [];
const wb = zip.get('xl/workbook.xml')().toString('utf8');
const bladen = [...wb.matchAll(/<sheet name="(Tp\d+)" sheetId="\d+"[^>]*r:id="rId(\d+)"/g)];
// rId -> sheet-bestand: de volgorde in de map is rId2 = sheet1 ...: lees de relaties
const rels = zip.get('xl/_rels/workbook.xml.rels')().toString('utf8');
const doel = new Map([...rels.matchAll(/<Relationship [^>]*Id="rId(\d+)"[^>]*Target="([^"]+)"/g)].map((m) => [m[1], m[2]]));
const doel2 = new Map([...rels.matchAll(/<Relationship [^>]*Target="([^"]+)"[^>]*Id="rId(\d+)"/g)].map((m) => [m[2], m[1]]));
for (const [, , rid] of bladen.map((b) => [b[0], b[1], b[2]])) {
  const t = doel.get(rid) || doel2.get(rid);
  const f = zip.get(`xl/${t}`);
  if (!f) continue;
  const rijen = bladRijen(f().toString('utf8'), strings);
  const b = uurBlokken(rijen)[0];
  if (!b) continue;
  const w = profielUitBlok(b, 'L'), za = profielUitBlok(b, 'J'), zo = profielUitBlok(b, 'K');
  if (!w || !za || !zo) continue;
  if (w.reduce((a, c) => a + c, 0) < 1500) continue;   // een leeg of bijna leeg telpunt
  werkL.push(w); zaL.push(za); zoL.push(zo);
}
if (!werkL.length) throw new Error('geen fietsprofielen gelezen');
const wS = optel(werkL), zaS = optel(zaL), zoS = optel(zoL);
const som = (l) => l.reduce((a, b) => a + b, 0);
const fiets = {
  n: werkL.length,
  werk: normaliseer(wS).map((v) => afronden(v)), za: normaliseer(zaS).map((v) => afronden(v)), zo: normaliseer(zoS).map((v) => afronden(v)),
  zaVol: afronden(som(zaS) / som(wS)), zoVol: afronden(som(zoS) / som(wS)),
};
// maandverloop uit het blad Indicatoren: de eerste tabel is de gemiddelde werkdag per maand (kolommen D tot en met O), de tweede de zaterdag
const ind = bladRijen(zip.get('xl/worksheets/sheet1.xml')().toString('utf8'), strings);
const tabellen = [];
let rijTabel = null;
for (const { cel } of ind) {
  if (typeof cel.D === 'string' && /^Gemiddelde/.test(cel.D)) { rijTabel = { kop: cel.D, rijen: [] }; tabellen.push(rijTabel); continue; }
  if (rijTabel && typeof cel.B === 'number' && typeof cel.D === 'number') rijTabel.rijen.push(['D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O'].map((c) => cel[c]));
}
const werkMaand = tabellen.find((t) => /werkdag/.test(t.kop));
const zaMaand = tabellen.find((t) => /zaterdag/.test(t.kop));
const zomerWerk = mediaan(werkMaand.rijen.map(zomerIndex));
const zomerZa = zaMaand ? mediaan(zaMaand.rijen.map(zomerIndex)) : NaN;

const uit = {
  v: 1,
  bronnen: [
    'Rijkswaterstaat INWEVA 2024 (uurverloop per wegvak, werkdag en alle dagen), CC0',
    'Gemeente Groningen, tellingen autoverkeer op een gemiddelde werkdag (telcijfers), CC-BY 4.0',
    'Gemeente Utrecht, fietstellingen 2016 (uurverloop, maandverloop), CC0: stand-in voor het Nederlandse fietsritme',
  ],
  stadRd: [227000, 575000, 240500, 588500],
  auto,
  fiets,
  // zomer: de index van juli/augustus ten opzichte van de gewone maanden. Fietsers uit de data (Utrecht 2016, mediaan over de telpunten).
  // Auto's: geen open uurdata per maand; modelaanname (het forensenverkeer neemt af, het recreatieve blijft): zie docs/ECHTE-DATA-VERKEER.md.
  zomer: {
    fietsWerk: afronden(zomerWerk), fietsZa: Number.isFinite(zomerZa) ? afronden(zomerZa) : null,
    autoWerk: { snelweg: 1, ring: 0.9, regionaal: 0.95, straat: 0.88, dorp: 0.95, aanname: true },
  },
  hoofdwegen: hoofdweg,
  straten,
};
fs.mkdirSync(path.dirname(UIT), { recursive: true });
const json = JSON.stringify(uit);
fs.writeFileSync(UIT, json);
console.log(`geschreven: ${UIT} ${(json.length / 1024).toFixed(0)} kB (gz ${(zlib.gzipSync(json).length / 1024).toFixed(0)} kB); klassen ${Object.entries(auto).map(([k, v]) => `${k}:${v.n}`).join(' ')}; hoofdwegen ${hoofdweg.length}; straten ${straten.length}; fietstelpunten ${fiets.n}; zomer fiets werk ${uit.zomer.fietsWerk} za ${uit.zomer.fietsZa}; weekendVol ring ${ring.weekendVol}`);
