// Mapillary-wereldcontrole, deel 1: objecten uit de Mapillary-kaartdata tegen de objecten van de gebouwde wereld (alleen-lezen).
// Alleen voor de ONTWIKKELING (constitution 4: het spel haalt niets op); het token komt alleen uit scripts/lib/mapillary_token.mjs.
//   node scripts/qa/mapillary_objecten.mjs --gebied=paddepoel,binnenstad|alle|provincie|<w,s,e,n> [--klasse=bank,afvalbak] [--uit=<map>]
//        [--wereld=<map met .gdp>] [--cache=data/cache/mapillary-qa] [--jaren=8] [--alleen-nieuw] [--ververs] [--docs] [--droog]
// --droog: fixtures (scripts/qa/fixtures/mapillary), geen netwerk, geen echte wereld. --alleen-nieuw: gebieden met een resultaat in --uit overslaan.
// --docs: schrijft ook docs/MAPILLARY-OBJECTEN-19-12.md en docs/mapillary-objecten.html. Vakken die al in de cache staan worden niet opnieuw opgehaald.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient, readToken, tileBbox, mapFeaturesIn, mask } from '../lib/mapillary_api.mjs';
import { wgsToRd, rdToWgs } from '../../game/js/rdnew.js';
import { KLASSEN, OBJECT_VALUES, BRON, parseFeature, vergelijk, kaartje, pctTekst, esc, rijenNaarObjecten, somKlassen } from './lib/mapillary_objecten_lib.mjs';
import { GEBIEDEN, PROVINCIE } from './lib/gebieden.mjs';
import { pagina, feedback } from './lib/qa_html.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HIER, '..', '..');
const FIX = path.join(HIER, 'fixtures', 'mapillary');
const DEFAULT_WERELD = path.join(ROOT, 'desktop', 'build', 'game', 'world'); // zonder GAME_WORLD of --wereld: de wereld van de eigen werkboom

export const DROOG_GEBIED = { testwijk: { nl: 'Testwijk (fixture)', bbox: [6.55, 53.22, 6.56, 53.23], soort: 'woonwijk' } };

// ---------------------------------------------------------------- data ophalen (met cache)
export async function haalFeatures({ bbox, cache, client, ververs = false, log = () => {} }) {
  const dirMf = path.join(cache, 'mf');
  fs.mkdirSync(dirMf, { recursive: true });
  const out = [];
  for (const c of tileBbox(bbox, 0.01)) {
    const f = path.join(dirMf, c.join('_') + '.json');
    let data;
    if (!ververs && fs.existsSync(f)) data = JSON.parse(fs.readFileSync(f, 'utf8'));
    else {
      if (!client) throw new Error('vak ' + c.join(',') + ' staat niet in de cache en er is geen token');
      data = (await mapFeaturesIn(client, c, { objectValues: OBJECT_VALUES, fields: 'id,object_value,geometry,last_seen_at' }))
        .map((d) => ({ object_value: d.object_value, geometry: d.geometry, last_seen_at: d.last_seen_at }));
      fs.writeFileSync(f, JSON.stringify(data));
      log('vak opgehaald ' + c.join(','));
    }
    out.push(...data);
  }
  return out;
}

// ---------------------------------------------------------------- een gebied meten
export function meetGebied({ naam, def, features, spel, jaren = 8, klassen = null, nu = Date.now() }) {
  const grens = nu - jaren * 365.25 * 864e5;
  const real = [];
  for (const f of features) { const r = parseFeature(f); if (r && (r.last === null || r.last >= grens)) real.push(r); }
  const [w, s, e, n] = def.bbox;
  const [x0, y0] = wgsToRd(s, w), [x1, y1] = wgsToRd(n, e);
  const bbox = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
  const res = vergelijk(real, spel, { bbox });
  if (klassen) for (const k of Object.keys(res.perKlas)) if (!klassen.includes(k)) delete res.perKlas[k];
  // de klassen die Mapillary geeft maar die in geen enkele spelklasse vallen
  const onb = {};
  for (const r of real) if (!r.klas) onb[r.cls] = (onb[r.cls] || 0) + 1;
  return { naam, nl: def.nl, soort: def.soort, bbox: def.bbox, bboxRd: bbox.map(Math.round), ...res, onbekendeKlassen: Object.entries(onb).sort((a, b) => b[1] - a[1]).slice(0, 15), _real: real };
}

// ---------------------------------------------------------------- rapport
const WGS = (x, y) => { const [la, lo] = rdToWgs(x, y); return la.toFixed(5) + ', ' + lo.toFixed(5); };
function voorstellen(res) {
  const v = [];
  const som = {};
  for (const g of res) for (const [id, k] of Object.entries(g.perKlas)) { const t = som[id] || (som[id] = { echt: 0, spel: 0, nl: k.nl, meetbaar: k.meetbaar, gemist: 0, gedekt: 0, extra: 0 }); t.echt += k.echt; t.spel += k.spel; t.noot = k.noot; t.geenBron = k.geenBron; t.gemist += k.nGemist; t.extra += k.nExtra; }
  for (const [id, t] of Object.entries(som)) {
    if (!t.meetbaar && t.echt >= 20) v.push(`**${t.nl}**: ${t.echt} echte objecten, maar de tegels hebben er geen categorie voor. Voorstel: een plaatsregel of een kaartlaag uit deze data (alleen bij een nieuw spelonderdeel dat het nodig heeft).`);
    else if (t.meetbaar && !t.geenBron && t.echt >= 15 && t.gemist / t.echt > 0.6) v.push(`**${t.nl}**: ${t.gemist} van ${t.echt} echte objecten ontbreken in het spel (minder dan 40% dekking). Voorstel: bijplaatsen vanuit de Mapillary-posities (mapillary_borden.mjs-patroon) of de regel verfijnen.${t.noot ? " Let op: " + t.noot + "." : ""}`);
    if (t.meetbaar && !t.geenBron && t.spel >= 15 && t.extra / t.spel > 0.5) v.push(`**${t.nl}**: ${t.extra} van ${t.spel} spelobjecten liggen waar Mapillary wel kijkt maar niets ziet (verdacht: te veel of verschoven).`);
  }
  for (const g of res) if (g.totaalReal < 100) v.push(`**${g.nl}**: slechts ${g.totaalReal} Mapillary-objecten; de dekking van Mapillary is hier te dun voor een oordeel (een ander vak kiezen of de beeldmeting gebruiken).`);
  if (!v.length) v.push('Geen automatische voorstellen: alle meetbare klassen halen de drempels.');
  return v;
}

export function maakRapport(res, { titel = 'Mapillary-wereldcontrole: objecten (19-12)', datum = '' } = {}) {
  const klassen = KLASSEN.filter((k) => res.some((g) => g.perKlas[k.id] && (g.perKlas[k.id].echt || g.perKlas[k.id].spel)));
  let md = `# ${titel}\n\nBron: ${BRON}. Vergeleken met de objecten van de gebouwde wereld (straatmeubilair uit de tegels). Straal ${6} m.${datum ? ' Gemeten: ' + datum + '.' : ''}\n\n`;
  md += `Legenda: *ontbreekt (N)* = de wereld heeft geen spelklasse voor N echte objecten; *geen bron (N)* = Mapillary levert die klasse niet, het spel heeft N objecten.\n\nDekking = deel van de echte objecten met een spelobject binnen 6 m. Precisie = deel van de spelobjecten met een echt object binnen 6 m. **Precisie (waarneembaar)** telt alleen spelobjecten waar Mapillary binnen 40 m iets heeft gezien: Mapillary legt alleen straten vast, dus een bank op een binnenplaats mag ontbreken.\n\n`;
  md += `## Overzicht: dekking per klasse en gebied\n\n| Klasse | ${res.map((g) => esc(g.nl)).join(' | ')} |\n|---|${res.map(() => '---:').join('|')}|\n`;
  for (const k of klassen) md += `| ${k.nl} | ${res.map((g) => { const c = g.perKlas[k.id]; return !c ? '-' : c.geenBron ? `geen bron (spel ${c.spel})` : c.meetbaar ? `${pctTekst(c.dekking)} (${c.echt})` : `ontbreekt (${c.echt})`; }).join(' | ')} |\n`;
  for (const g of res) {
    md += `\n## ${g.nl}\n\nMapillary-objecten (alle klassen, recent): ${g.totaalReal}; spelobjecten in het vak: ${g.totaalGame}. Niet ingedeeld: ${g.onbekend}.\n\n| Klasse | Echt | Spel | Dekking | Precisie | Precisie (waarneembaar) | Mediaan fout (m) | P90 (m) |\n|---|---:|---:|---:|---:|---:|---:|---:|\n`;
    for (const k of klassen) { const c = g.perKlas[k.id]; if (!c || (!c.echt && !c.spel)) continue; md += `| ${c.nl} | ${c.echt} | ${c.meetbaar ? c.spel : '-'} | ${pctTekst(c.dekking)} | ${pctTekst(c.precisie)} | ${pctTekst(c.precisieWaarneembaar)} | ${c.mediaanFout ?? '-'} | ${c.p90Fout ?? '-'} |\n`; }
    const afw = [];
    for (const [id, c] of Object.entries(g.perKlas)) for (const a of c.afwijkingen) afw.push({ id, nl: c.nl, ...a });
    afw.sort((a, b) => (b.afstand === null ? 99 : b.afstand) - (a.afstand === null ? 99 : a.afstand)).splice(10);
    if (afw.length) { md += `\nGrootste afwijkingen:\n\n`; for (const a of afw) md += `- ${a.nl} (${a.soort}), dichtstbijzijnde ${a.soort === 'ontbreekt' ? 'spelobject' : 'echt object'}: ${a.afstand === null ? 'meer dan 40 m' : a.afstand + ' m'}; ${rdTekst(a)}; WGS84 ${WGS(a.x, a.y)}\n`; }
  }
  md += `\n## Voorstellen\n\n${voorstellen(res).map((v) => '- ' + v).join('\n')}\n`;
  const nietIng = {};
  for (const g of res) for (const [k, n] of g.onbekendeKlassen) nietIng[k] = (nietIng[k] || 0) + n;
  const top = Object.entries(nietIng).sort((a, b) => b[1] - a[1]).slice(0, 12);
  if (top.length) md += `\nMapillary-klassen zonder indeling hier (kandidaten voor een nieuwe klasse): ${top.map(([k, n]) => `${k} (${n})`).join(', ')}.\n`;
  md += `\nBeperkingen: de spelkant telt alleen gemapte objecten uit de tegels (OSM); regellantaarns en -borden ontstaan bij het laden en doen hier niet mee. Een klein verschil in kaartdatum geeft ruis. Zonder foto's: dit meet posities, geen uiterlijk (daarvoor deel 2, docs/MAPILLARY-QA.md).\n`;
  return md;
}
const rdTekst = (a) => `RD ${Math.round(a.x)}, ${Math.round(a.y)}`;

export function maakHtml(res, opts = {}) {
  const klassen = KLASSEN.filter((k) => res.some((g) => g.perKlas[k.id] && (g.perKlas[k.id].echt || g.perKlas[k.id].spel)));
  const cel = (v, drempel) => `<td class="${v === null || v === undefined ? '' : v >= drempel ? 'goed' : 'slecht'}">${pctTekst(v)}</td>`;
  let b = `<p>Vergelijking van ${res.length} gebied(en): echte objecten uit de Mapillary-kaartdata (herkend in straatbeelden) tegen de objecten van het spel. Straal 6 m. Blauwe ring = echt, oranje vlak = spel, rood kruis = het onderwerp van het kaartje.</p>`;
  b += `<h2>Overzicht: dekking per klasse</h2>${feedback('overzicht', 'Overzicht dekking')}<table><tr><th>Klasse</th>${res.map((g) => `<th>${esc(g.nl)}</th>`).join('')}</tr>`;
  for (const k of klassen) b += `<tr><td>${k.nl}</td>${res.map((g) => { const c = g.perKlas[k.id]; return !c ? '<td>-</td>' : c.geenBron ? `<td class="noot">geen bron (spel ${c.spel})</td>` : c.meetbaar ? cel(c.dekking, 0.6).replace('</td>', ` <small>(${c.echt})</small></td>`) : `<td class="noot">ontbreekt (${c.echt})</td>`; }).join('')}</tr>`;
  b += '</table>';
  for (const g of res) {
    b += `<h2>${esc(g.nl)}</h2>${feedback('gebied-' + g.naam, g.nl)}<p>Echt: ${g.totaalReal}; spel: ${g.totaalGame}; niet ingedeeld: ${g.onbekend}.</p><table><tr><th>Klasse</th><th>Echt</th><th>Spel</th><th>Dekking</th><th>Precisie</th><th>Precisie (waarneembaar)</th><th>Mediaan (m)</th><th>P90 (m)</th></tr>`;
    for (const k of klassen) { const c = g.perKlas[k.id]; if (!c || (!c.echt && !c.spel)) continue; b += `<tr><td>${c.nl}</td><td>${c.echt}</td><td>${c.meetbaar ? c.spel : '-'}</td>${cel(c.dekking, 0.6)}${cel(c.precisie, 0.6)}${cel(c.precisieWaarneembaar, 0.6)}<td>${c.mediaanFout ?? '-'}</td><td>${c.p90Fout ?? '-'}</td></tr>`; }
    b += '</table>';
    const afw = [];
    for (const [id, c] of Object.entries(g.perKlas)) for (const a of c.afwijkingen) afw.push({ id, nl: c.nl, ...a });
    afw.sort((a, b2) => (b2.afstand === null ? 99 : b2.afstand) - (a.afstand === null ? 99 : a.afstand) || a.x - b2.x).splice(8);
    if (afw.length) {
      b += `<h3>Grootste afwijkingen</h3><div class="kaartjes">`;
      for (const a of afw) {
        const real = (g._real || []).filter((r) => Math.hypot(r.rx - a.x, r.ry - a.y) < 60 && r.klas === a.id).map((r) => ({ x: r.rx, y: r.ry }));
        const game = (g._spel || []).filter((o) => Math.hypot(o.x - a.x, o.y - a.y) < 60 && (KLASSEN.find((k) => k.id === a.id).game.includes(o.kind)));
        b += `<div class="kaart">${kaartje({ cx: a.x, cy: a.y, real, game })}<br>${a.nl}: ${a.soort}${a.afstand === null ? '' : ', ' + a.afstand + ' m'}<br><small>${rdTekst(a)}<br>${WGS(a.x, a.y)}</small>${feedback(`${g.naam}-${a.id}-${Math.round(a.x)}-${Math.round(a.y)}`, `${g.nl}: ${a.nl} ${a.soort} (${rdTekst(a)})`)}</div>`;
      }
      b += '</div>';
    }
  }
  b += `<h2>Voorstellen</h2>${feedback('voorstellen', 'Voorstellen')}<ul>${voorstellen(res).map((v) => `<li>${esc(v).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</li>`).join('')}</ul>`;
  return pagina({ titel: opts.titel || 'Mapillary-wereldcontrole: objecten (19-12)', body: b, bron: BRON });
}

// ---------------------------------------------------------------- hoofdprogramma
const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes('--' + k);

export function kiesGebieden(spec, tabel = GEBIEDEN) {
  if (!spec || spec === 'alle') return Object.entries(tabel);
  if (/^-?\d/.test(spec)) { const b = spec.split(',').map(Number); if (b.length !== 4 || b.some((v) => !Number.isFinite(v))) throw new Error('--gebied: w,s,e,n'); return [['eigen', { nl: 'Eigen vak', bbox: b, soort: 'eigen' }]]; }
  return spec.split(',').map((n) => { if (!tabel[n]) throw new Error('onbekend gebied: ' + n + ' (kies uit ' + Object.keys(tabel).join(', ') + ')'); return [n, tabel[n]]; });
}

async function main() {
  const droog = flag('droog');
  const uit = path.resolve(arg('uit', path.join(ROOT, '.scr', 'mapillary-objecten')));
  fs.mkdirSync(uit, { recursive: true });
  const cache = path.resolve(arg('cache', path.join(ROOT, 'data', 'cache', 'mapillary-qa')));
  const wereld = arg('wereld', process.env.GAME_WORLD || DEFAULT_WERELD);
  const klassen = arg('klasse') ? arg('klasse').split(',') : null;
  const jaren = Number(arg('jaren', 8));
  let tabel = droog ? DROOG_GEBIED : GEBIEDEN, gebieden;
  if (arg('gebied') === 'provincie') gebieden = [['provincie', { nl: 'Provincie Groningen', bbox: PROVINCIE, soort: 'provincie' }]];
  else gebieden = kiesGebieden(arg('gebied', droog ? 'testwijk' : 'paddepoel,binnenstad'), tabel);
  let client = null;
  if (arg('gebied') === 'provincie') gebieden = [];
  if (!droog) {
    const token = readToken();
    if (!token) console.error('Geen Mapillary-token gevonden: alleen vakken uit de cache werken.');
    else client = createClient({ token });
  }
  const { laadSpelobjecten } = droog ? { laadSpelobjecten: null } : await import('./lib/wereld_objecten.mjs');
  for (const [naam, def] of gebieden) {
    const f = path.join(uit, 'gebied-' + naam + '.json');
    if (flag('alleen-nieuw') && fs.existsSync(f)) { console.log(naam + ': overgeslagen (resultaat staat er al)'); continue; }
    let features, spel;
    if (droog) {
      features = JSON.parse(fs.readFileSync(path.join(FIX, 'features.json'), 'utf8'));
      const { worldToRd } = await import('../../game/js/rdnew.js');
      spel = rijenNaarObjecten(JSON.parse(fs.readFileSync(path.join(FIX, 'wereld.json'), 'utf8')), worldToRd);
    } else {
      features = await haalFeatures({ bbox: def.bbox, cache, client, ververs: flag('ververs'), log: (t) => console.log(naam + ': ' + t) });
      const [x0, y0] = wgsToRd(def.bbox[1], def.bbox[0]), [x1, y1] = wgsToRd(def.bbox[3], def.bbox[2]);
      spel = (await laadSpelobjecten(wereld, [Math.min(x0, x1) - 60, Math.min(y0, y1) - 60, Math.max(x0, x1) + 60, Math.max(y0, y1) + 60], { regels: !flag('zonder-regels') })).objs;
    }
    const r = meetGebied({ naam, def, features, spel, jaren, klassen, nu: droog ? Date.parse('2026-12-19T12:00:00Z') : Date.now() });
    r._spel = spel.filter((o) => o.x >= r.bboxRd[0] - 60 && o.x <= r.bboxRd[2] + 60 && o.y >= r.bboxRd[1] - 60 && o.y <= r.bboxRd[3] + 60);
    // het resultaat bewaart de punten niet (te groot); het rapport vraagt alleen de afwijkingen
    const { _real, _spel, ...slank } = r;
    const keep = { ...slank, _punten: afwijkingsPunten(r) };
    fs.writeFileSync(f, JSON.stringify(keep));
    console.log(`${naam}: echt ${r.totaalReal}, spel ${r.totaalGame}` + (client ? `, verzoeken ${client.requests}` : ''));
  }
  if (arg('gebied') === 'provincie') await provincie({ uit, cache, wereld, client, laadSpelobjecten, jaren, klassen });
  // rapport uit alle resultaten in de map
  const alle = fs.readdirSync(uit).filter((n) => /^gebied-.*\.json$/.test(n)).sort().map((n) => JSON.parse(fs.readFileSync(path.join(uit, n), 'utf8')));
  for (const g of alle) { g._real = (g._punten?.real || []).map((p) => ({ rx: p[0], ry: p[1], klas: p[2] })); g._spel = (g._punten?.spel || []).map((p) => ({ x: p[0], y: p[1], kind: p[2] })); }
  const datum = droog ? '19-12-2026' : new Date().toISOString().slice(0, 10);
  fs.writeFileSync(path.join(uit, 'rapport.md'), maakRapport(alle, { datum }));
  fs.writeFileSync(path.join(uit, 'rapport.html'), maakHtml(alle));
  if (flag('docs')) {
    fs.writeFileSync(path.join(ROOT, 'docs', 'MAPILLARY-OBJECTEN-19-12.md'), maakRapport(alle, { datum }));
    fs.writeFileSync(path.join(ROOT, 'docs', 'mapillary-objecten.html'), maakHtml(alle));
  }
  console.log('rapport: ' + path.join(uit, 'rapport.html'));
}
// De provincie als steekproef: in elk blok van 0,05 x 0,05 graad (circa 3,3 x 5,5 km) het middelste vak van 0,01 graad (hervatbaar: een blok met een
// resultaat wordt overgeslagen); eind: gebied-provincie.json met de sommen. Zuinig met de limieten: 264 vakken in plaats van circa 6600. --blok=<graden> kiest een andere maaswijdte.
async function provincie({ uit, cache, wereld, client, laadSpelobjecten, jaren, klassen }) {
  const dir = path.join(uit, 'prov');
  fs.mkdirSync(dir, { recursive: true });
  const [w0, s0, e0, n0] = PROVINCIE;
  let k = 0, over = 0;
  const stap = Number(arg('blok', 0.05));
  for (let s = s0; s < n0 - 1e-9; s += stap) for (let w = w0; w < e0 - 1e-9; w += stap) {
    const m = (stap - 0.01) / 2, bb = [+(w + m).toFixed(3), +(s + m).toFixed(3), +(w + m + 0.01).toFixed(3), +(s + m + 0.01).toFixed(3)];
    const f = path.join(dir, 'blok-' + bb[0] + '_' + bb[1] + '.json');
    if (fs.existsSync(f)) { over++; continue; }
    const [x0, y0] = wgsToRd(bb[1], bb[0]), [x1, y1] = wgsToRd(bb[3], bb[2]);
    const sp = await laadSpelobjecten(wereld, [Math.min(x0, x1) - 60, Math.min(y0, y1) - 60, Math.max(x0, x1) + 60, Math.max(y0, y1) + 60], { regels: !flag('zonder-regels') });
    let r;
    if (!sp.tegels) r = { leeg: true, bbox: bb, perKlas: {}, totaalReal: 0, totaalGame: 0 }; // buiten de wereld: niets ophalen
    else {
      const features = await haalFeatures({ bbox: bb, cache, client, ververs: false });
      r = meetGebied({ naam: 'blok', def: { nl: 'blok', bbox: bb, soort: 'provincie' }, features, spel: sp.objs, jaren, klassen });
      delete r._real;
    }
    fs.writeFileSync(f, JSON.stringify(r));
    if (++k % 10 === 0) console.log('provincie: ' + k + ' blokken gedaan' + (client ? ', verzoeken ' + client.requests : ''));
  }
  const blokken = fs.readdirSync(dir).filter((n) => /^blok-/.test(n)).map((n) => JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8'))).filter((b) => !b.leeg);
  const perKlas = somKlassen(blokken);
  const tot = (k) => blokken.reduce((a, b) => a + (b[k] || 0), 0);
  fs.writeFileSync(path.join(uit, 'gebied-provincie.json'), JSON.stringify({ naam: 'provincie', nl: 'Provincie Groningen (steekproef: ' + blokken.length + ' vakken van 0,01 graad)', soort: 'provincie', bbox: PROVINCIE, perKlas, onbekend: tot('onbekend'), totaalReal: tot('totaalReal'), totaalGame: tot('totaalGame'), onbekendeKlassen: [], _punten: { real: [], spel: [] } }));
  console.log('provincie: ' + blokken.length + ' blokken met wereld, ' + over + ' overgeslagen');
}

// alleen de punten rond de afwijkingen (voor de kaartjes), klein gehouden
function afwijkingsPunten(r) {
  const a = [];
  for (const c of Object.values(r.perKlas)) for (const x of c.afwijkingen) a.push(x);
  const dicht = (x, y) => a.some((p) => Math.hypot(p.x - x, p.y - y) < 60);
  return { real: r._real.filter((p) => p.klas && dicht(p.rx, p.ry)).map((p) => [p.rx, p.ry, p.klas]), spel: r._spel.filter((p) => dicht(p.x, p.y)).map((p) => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, p.kind]) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(mask(e.stack || e.message)); process.exit(1); });
