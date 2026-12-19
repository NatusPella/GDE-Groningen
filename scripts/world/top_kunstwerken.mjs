// Selectie van de 100 bekendste openbare kunstwerken in de provincie Groningen (#kunst, v077-x-kunst).
//
//   node scripts/world/top_kunstwerken.mjs [--osm=<map met c-*.json.gz>] [--wd=<wikidata.json>] [--uit=game/js/kunst/kunstwerken.js] [--check]
//
// Bronnen (alleen tijdens de ONTWIKKELING, nooit door het spel zelf): het lokale OSM-extract (tourism=artwork, amenity=fountain, historic=memorial|monument,
// memorial=*), Wikidata (SPARQL, generieke User-Agent, in --wd gecachet; zonder --wd wordt de opvraag gedaan) met het aantal Wikipedia-sitelinks, de
// afbeelding (P18) en de hoogte (P2048). Bekendheid = sitelinks, een Commons-afbeelding, een naam, het formaat en een handmatige lijst iconen (ICONEN).
// De stad Groningen krijgt er ca. 45, de rest van de provincie de overige 55 (met plafonds per soort, zodat het niet 30 oorlogsmonumenten worden).
//
// Persoonsnamen (constitution 2 en 4): een beeld van een historisch persoon krijgt in het spel GEEN naam van die persoon: de speltekst heet
// 'Standbeeld in het centrum van Groningen'. De bronnaam blijft alleen als herkomstverwijzing (Wikidata-nummer) in het bestand, niet als tekst; de
// kunstenaar wordt niet opgeslagen (de Commons-pagina noemt hem). Een titel van een kunstwerk (Peerd van Ome Loeks, Gasmolecule) blijft wel staan.
//
// Uitvoer: game/js/kunst/kunstwerken.js (export KUNSTWERKEN: een lijst rijen van de vorm [ { id, wd, osm, naam, plaats, stad, lat, lon, x, y, soort, sub, materiaal, h, b, score, persoon, bronnen[], commons } ] }
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { wgsToWorld } from '../../game/js/rdnew.js';
import { ontvouw, grensVan } from '../../game/js/grenzen.js';
import { OVERRIDES, UITSLUITEN } from './kunst_overrides.mjs';
import { classify, cleanNaam, plaatsVan, STAD_BOX, naamZonderPersoon, isPersoonsNaam, sokkelHoogte, defaultAfmeting, materiaalUitTag } from '../../game/js/kunst/kunstdata.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a ? a.slice(n.length + 3) : d; };
const OSM = arg('osm', 'C:/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/integratie-0.74/data/cache/_neu/province');
const WD = arg('wd', '');
const UIT = path.resolve(arg('uit', path.join(ROOT, 'game/js/kunst/kunstwerken.js')));
const CHECK = process.argv.includes('--check');

// De echte provinciegrens en de woonplaatsen (game/grenzen.json, Kadaster/CBS): alleen kunstwerken binnen de provincie; de plaats is de woonplaats.
const GRENZEN = ontvouw(JSON.parse(fs.readFileSync(path.join(ROOT, 'game/grenzen.json'), 'utf8')));
function plaatsUitGrens(lat, lon) {
  const [x, y] = wgsToWorld(lat, lon);
  const g = grensVan(GRENZEN, x, y);
  if (!g.provincie) return null;
  const wp = g.woonplaats ? g.woonplaats.naam : (g.gemeente ? g.gemeente.naam : 'de provincie');
  return { naam: wp, stad: !!(g.woonplaats && g.woonplaats.naam === 'Groningen') };
}
const AANTAL = 100, STAD_AANTAL = 45;
// Plafonds per soort: variatie boven aantal.
const PLAFOND = { stele: 12, abstract: 22, staand: 22, zittend: 8, dier: 14, buste: 5, zuil: 10, fontein: 6, poort: 4, muur: 8, kinetisch: 5, ruiter: 4 };

// Iconen: een patroon op de bronnaam geeft een bekendheidsbonus (en de plek in de lijst). Naam alleen als zoeksleutel, niet in de speltekst.
const ICONEN = [
  [/peerd van ome loeks|het witte paard/i, 400], [/sint maarten/i, 200], [/mercurius/i, 160], [/aletta jacobs/i, 180], [/jozef isra/i, 170],
  [/willem lodewijk/i, 100], [/coehoorn/i, 100], [/werkmanmonument|h\.?\s?n\.? werkman$/i, 120], [/gasmolecule/i, 220], [/wisent|bizon/i, 150], [/veulen/i, 130],
  [/sint-joris/i, 140], [/christus koning/i, 90], [/ultra/i, 100], [/olifantje/i, 100], [/provinciaal gedenkteken/i, 130], [/armeens monument/i, 90],
  [/verzetsmonument/i, 40], [/loodsenmonument/i, 100], [/lauwerszeedijk/i, 160], [/waalpalen/i, 110], [/graaf adolf/i, 110], [/schnitger/i, 100],
  [/wind, water en een mythisch paard/i, 120], [/zonaanbidster|liggende vrouw|leven en dood|madonna van de nevelen/i, 90], [/kinetische kubus|krullend lint/i, 80],
  [/joods monument/i, 20], [/de pijl|de ram|de boeg|ongebroken|balkenspringer/i, 70], [/muurschildering|muurplastiek/i, 55], [/fontein/i, 50], [/hooiruiters|ruitershorn/i, 60],
  [/vrouw met kat|haan|lepelaar|olifant|zeehond|schaap|herdershond|drents heideschaap/i, 50], [/obelisk/i, 60], [/stadsmarkering/i, 30],
];
const iconBonus = (n) => { let b = 0; for (const [re, v] of ICONEN) if (re.test(n)) b = Math.max(b, v); return b; };

// --- bronnen ---------------------------------------------------------------------------------------------------------------------
function leesOsm() {
  const uit = [];
  for (const f of fs.readdirSync(OSM)) {
    if (!/^c-?\d+_-?\d+\.json\.gz$/.test(f)) continue;
    const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(OSM, f))));
    for (const e of d.elements) {
      const t = e.tags; if (!t) continue;
      const lat = e.lat ?? (e.center && e.center.lat), lon = e.lon ?? (e.center && e.center.lon);
      if (lat == null || lon == null) continue;
      const art = t.tourism === 'artwork', fnt = t.amenity === 'fountain', mem = t.historic === 'memorial' || t.historic === 'monument' || t.memorial;
      if (!art && !fnt && !mem) continue;
      if (t.memorial === 'stolperstein' || t.memorial === 'ghost_bike' || t.memorial === 'bench' || t.amenity === 'bench') continue;
      if (!t.name && !t.artwork_type && !(art && t.material)) continue; // zonder naam of gegevens is er niets te kiezen
      uit.push({ osm: `${e.type}/${e.id}`, naam: t.name || '', lat, lon, tags: t, art, fnt, mem: !!mem });
    }
  }
  return uit;
}

async function leesWikidata() {
  if (WD && fs.existsSync(WD)) return JSON.parse(fs.readFileSync(WD, 'utf8')).results.bindings;
  const q = `SELECT ?item ?itemLabel ?coord ?sl ?img ?h ?classLabel WHERE {
  SERVICE wikibase:box { ?item wdt:P625 ?coord . bd:serviceParam wikibase:cornerSouthWest "Point(6.15 52.90)"^^geo:wktLiteral . bd:serviceParam wikibase:cornerNorthEast "Point(7.25 53.55)"^^geo:wktLiteral . }
  ?item wdt:P31 ?class .
  VALUES ?class { wd:Q860861 wd:Q179700 wd:Q4989906 wd:Q483453 wd:Q557141 wd:Q219423 wd:Q5003624 wd:Q721747 wd:Q1076486 wd:Q10952508 wd:Q2087181 wd:Q173387 wd:Q1331440 }
  ?item wikibase:sitelinks ?sl .
  OPTIONAL { ?item wdt:P18 ?img } OPTIONAL { ?item wdt:P2048 ?h }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "nl,en". } }`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { 'User-Agent': 'GDE-Groningen-dev/1.0', Accept: 'application/sparql-results+json' } });
  if (!r.ok) throw new Error('Wikidata ' + r.status);
  return (await r.json()).results.bindings;
}

function wdItems(bindings) {
  const m = new Map();
  for (const b of bindings) {
    const id = b.item.value.split('/').pop();
    const mm = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(b.coord.value); if (!mm) continue;
    let e = m.get(id);
    if (!e) { e = { wd: id, naam: b.itemLabel ? b.itemLabel.value : '', lon: +mm[1], lat: +mm[2], sl: +(b.sl ? b.sl.value : 0), img: b.img ? b.img.value : '', h: b.h ? +b.h.value : 0, klassen: new Set() }; m.set(id, e); }
    if (b.classLabel) e.klassen.add(b.classLabel.value);
  }
  return [...m.values()].filter((e) => !/^Q\d+$/.test(e.naam));
}

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const afstand = (a, b) => { const dy = (a.lat - b.lat) * 111200, dx = (a.lon - b.lon) * 66700; return Math.hypot(dx, dy); };

// --- samenvoegen -----------------------------------------------------------------------------------------------------------------
export function voegSamen(osm, wd) {
  const rijen = [];
  const gebruikt = new Set();
  for (const w of wd) {
    let beste = null, bd = 1e9;
    for (const o of osm) { if (gebruikt.has(o.osm)) continue; const d = afstand(w, o); if (d < 70 && (norm(o.naam) === norm(w.naam) || d < 25) && d < bd) { beste = o; bd = d; } }
    if (beste) gebruikt.add(beste.osm);
    rijen.push({ wd: w.wd, osm: beste ? beste.osm : '', bronNaam: w.naam || (beste && beste.naam) || '', lat: beste ? beste.lat : w.lat, lon: beste ? beste.lon : w.lon, sl: w.sl, img: w.img, h: w.h, klassen: [...w.klassen], tags: beste ? beste.tags : {}, bronnen: beste ? ['wikidata', 'osm'] : ['wikidata'] });
  }
  for (const o of osm) {
    if (gebruikt.has(o.osm)) continue;
    // dubbele OSM-plekken (zelfde naam binnen 40 m) tellen één keer
    if (rijen.some((r) => r.osm === '' && norm(r.bronNaam) === norm(o.naam) && o.naam && afstand(r, o) < 40)) continue;
    rijen.push({ wd: '', osm: o.osm, bronNaam: o.naam, lat: o.lat, lon: o.lon, sl: 0, img: '', h: 0, klassen: [], tags: o.tags, bronnen: ['osm'] });
  }
  return rijen;
}

export function verrijk(r) {
  const t = r.tags || {};
  const plaats = plaatsUitGrens(r.lat, r.lon);
  if (!plaats) return { r, c: { soort: 'abstract' }, plaats: { naam: '', stad: false }, score: -99, persoon: false, af: { h: 1, b: 1 }, mat: 'steen' };
  const persoon0 = isPersoonsNaam(r.bronNaam, r.klassen, '');
  const c = classify({ naam: r.bronNaam, klassen: r.klassen, tags: t, persoon: persoon0 });
  const ov = OVERRIDES[r.wd] || OVERRIDES[r.osm] || null;
  if (ov) Object.assign(c, { soort: ov.soort, sub: ov.sub, materiaal: ov.materiaal });
  const persoon = ov && typeof ov.persoon === 'boolean' ? ov.persoon : persoon0;
  const mat = materiaalUitTag(t.material) || c.materiaal;
  const af = defaultAfmeting(c.soort, c.sub, r.wd + r.osm, (ov && ov.h) || r.h || Number(t.height) || 0);
  if (ov && ov.b) af.b = ov.b;
  let score = r.sl * 8 + (r.wd ? 10 : 0) + (r.img ? 6 : 0) + (r.bronNaam ? 3 : 0) + (r.osm && r.wd ? 6 : 0) + (t.tourism === 'artwork' ? 2 : 0) + (t.start_date ? 1 : 0) + Math.min(10, af.h * 0.8) + iconBonus(r.bronNaam);
  if (c.soort === 'stele') score -= 6; // een plaquette is minder bekend dan een beeld
  if (persoon && !r.wd && t.memorial) score = -99; // een persoonsgedenkteken (steen met een naam) zonder Wikidata: niet kiezen
  if (UITSLUITEN.has(r.wd) || UITSLUITEN.has(r.osm) || /plaquette in het|in het gemeentehuis/i.test(r.bronNaam)) score = -99;
  return { r, c, ov, plaats, persoon, mat: (ov && ov.materiaal) || mat, af, score: Math.round(score * 10) / 10 };
}

function kies(lijst) {
  lijst = lijst.filter((x) => x.score > -50);
  const stad = lijst.filter((x) => x.plaats.stad).sort((a, b) => b.score - a.score);
  const rest = lijst.filter((x) => !x.plaats.stad).sort((a, b) => b.score - a.score);
  const telling = {};
  const uit = [];
  const neem = (bron, n, vast) => {
    let gedaan = 0;
    for (const x of bron) {
      if (gedaan >= n) break;
      if (uit.includes(x)) continue;
      const s = x.c.soort; telling[s] = telling[s] || 0;
      if (!vast && telling[s] >= (PLAFOND[s] || 8)) continue;
      // dichtbij een eerder gekozen werk (< 15 m) en dezelfde soort is meestal hetzelfde object
      if (uit.some((y) => y.c.soort === s && afstand(x.r, y.r) < 15)) continue;
      const nm = norm(x.r.bronNaam).replace(/ \d+$/, '');
      if (!vast && nm && uit.filter((y) => norm(y.r.bronNaam).replace(/ \d+$/, '') === nm).length >= 2) continue;
      if (!vast && /stadsmarkering/i.test(x.r.bronNaam) && uit.filter((y) => /stadsmarkering/i.test(y.r.bronNaam)).length >= 4) continue;
      uit.push(x); telling[s]++; gedaan++;
    }
  };
  neem(stad, STAD_AANTAL, false);
  neem(rest, AANTAL - uit.length, false);
  if (uit.length < AANTAL) neem(stad.concat(rest).sort((a, b) => b.score - a.score), AANTAL - uit.length, true);
  return uit.sort((a, b) => b.score - a.score);
}

async function main() {
  const osm = leesOsm();
  const wd = wdItems(await leesWikidata());
  const alle = voegSamen(osm, wd).map(verrijk);
  const gekozen = kies(alle);
  const namen = new Map();
  const rijen = gekozen.map((x, i) => {
    const [px, py] = wgsToWorld(x.r.lat, x.r.lon);
    let naam = x.persoon ? naamZonderPersoon(x.c.soort, x.plaats, x.r.lat, x.r.lon) : (x.r.bronNaam || naamZonderPersoon(x.c.soort, x.plaats, x.r.lat, x.r.lon));
    naam = cleanNaam(naam);
    if (x.ov && x.ov.naam) naam = x.ov.naam;
    const n = (namen.get(naam) || 0) + 1; namen.set(naam, n);
    if (n > 1) naam += ` (${n})`;
    return {
      id: 'kw' + String(i + 1).padStart(3, '0'), wd: x.r.wd, osm: x.r.osm, naam, plaats: x.plaats.naam, stad: x.plaats.stad,
      lat: Math.round(x.r.lat * 1e6) / 1e6, lon: Math.round(x.r.lon * 1e6) / 1e6, x: Math.round(px * 10) / 10, y: Math.round(py * 10) / 10,
      soort: x.c.soort, sub: x.c.sub, materiaal: x.mat, h: x.af.h, b: x.af.b, sok: x.ov && x.ov.sok != null ? x.ov.sok : sokkelHoogte(x.c.soort, x.af.h), ...(x.ov && x.ov.kleuren ? { kleuren: x.ov.kleuren } : {}), ...(x.ov && x.ov.opt ? { opt: x.ov.opt } : {}), geschat: !x.r.img, score: x.score, persoon: x.persoon, bronnen: x.r.bronnen, licentie: x.r.bronnen.map((b) => (b === 'wikidata' ? 'CC0 (Wikidata)' : 'ODbL (OpenStreetMap)')).join(' + '),
      commonsBestand: x.persoon || !x.r.img ? '' : decodeURIComponent(x.r.img.split('/').pop()), fotoBestand: x.r.img ? decodeURIComponent(x.r.img.split('/').pop()) : '',
    };
  });
  const uit = { versie: 1, bron: 'OpenStreetMap (ODbL), Wikidata (CC0); selectie op bekendheid, zie scripts/world/top_kunstwerken.mjs', rijen };
  // bestandsnaam van de foto is alleen voor het fotoscript (bevat soms een persoonsnaam): niet in het spelbestand
  const spel = { ...uit, rijen: rijen.map(({ fotoBestand, ...rest }) => rest) };
  if (CHECK) { console.log(rijen.length, 'rijen'); return; }
  const kop = '// GEGENEREERD door scripts/world/top_kunstwerken.mjs (niet met de hand bewerken; correcties staan in scripts/world/kunst_overrides.mjs).\n// De 100 bekendste openbare kunstwerken van de provincie Groningen: positie (spelwereld-meters), soort, afmetingen, materiaal en bekendheid. Bron: OSM (ODbL) en Wikidata (CC0).\n// Geen persoonsnamen: een beeld van een historisch persoon heet \'Standbeeld in ...\' (docs/KUNST-ONTWERP.md). Een Wikidata-nummer verwijst naar de herkomst.\n';
  fs.writeFileSync(UIT, kop + `export const KUNSTWERKEN_BRON = ${JSON.stringify(spel.bron)};\nexport const KUNSTWERKEN = [\n${spel.rijen.map((r) => '  ' + JSON.stringify(r)).join(',\n')},\n];\n`);
  const foto = arg('fotolijst', '');
  if (foto) fs.writeFileSync(foto, JSON.stringify(rijen.map((r) => ({ id: r.id, wd: r.wd, bestand: r.fotoBestand, persoon: r.persoon })), null, 1));
  const tel = {}; for (const r of rijen) tel[r.soort] = (tel[r.soort] || 0) + 1;
  console.log(`${rijen.length} kunstwerken (${rijen.filter((r) => r.stad).length} in de stad) -> ${path.relative(ROOT, UIT)}`, tel);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
