// Rapport van het gebouwregister op de echte wereld (ADR 0090, docs/GEBOUWREGISTER-INVENTARIS.md): per gebouw welke bron wint, de
// dubbelen, de tellingen per soort, met filter en zoekveld en feedbackknoppen. Alleen lezen: de wereld (.gdp-tegels) wordt niet
// geschreven; geen netwerk, geen foto's (alleen voetafdrukken als SVG).
//   node scripts/world/gebouwregister_rapport.mjs [--world <map>] [--uit docs/gebouwregister-rapport.html] [--json]
// De wereldmap komt uit --world of de gewone zoektocht (GAME_WORLD, desktop/build/game/world). Wat het rapport als bronnen leest:
//   - de snapshot van de bekende modelplaatsen (scripts/lib/gebouwregister_bekende_modellen.json), per item vertaald naar het
//     gebouw dat er staat (het pand dat het punt bevat, anders het dichtstbijzijnde binnen 15 m): hero's, kits, handmatige landmarks, thuis3d;
//   - wat main nu per gebouw zelf beslist: de kit van landmarkkit.js (kitItemFromBuilding), het oude handmatige model van landmarks3d.js
//     (hasLandmarkModel) en de Grote Markt-modellen (marktKind), en het thuismodel van homefootprint.js.
// Het gewone gebouwprofiel is de terugval en wordt niet per gebouw geregistreerd (geen winnaar = "het gewone gebouw").
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import '../node3d.mjs';
import { worldDir } from '../lib/worldlocator.mjs';
import { loadWorld, pointInPoly, distToBuilding } from '../lib/worldtiles.mjs';
import { snapshotItems, itemId, SNAPSHOT_SOORT, veiligeNaam } from '../lib/gebouwregister_bronnen.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const game = (f) => import(pathToFileURL(path.join(ROOT, 'game', 'js', f)).href);
const arg = (naam, std = null) => { const i = process.argv.indexOf(naam); return i >= 0 ? process.argv[i + 1] : std; };

const R = await game('gebouwregister.js');
const KIT = await game('landmarkkit.js');
const L3 = await game('landmarks3d.js');
const MK = await game('marktgebouwen.js');
const HF = await game('homefootprint.js');

export const oppervlak = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };

// Het gebouw dat bij een punt van de snapshot hoort: het pand dat het punt bevat (het kleinste), anders het dichtstbijzijnde binnen 15 m.
export function gebouwBijPunt(grid, x, y, straal = 15) {
  let beste = null, ba = Infinity;
  for (const b of grid.near(x - straal, y - straal, x + straal, y + straal)) if (b.pts.length >= 3 && pointInPoly(x, y, b.pts)) { const a = oppervlak(b.pts); if (a < ba) { ba = a; beste = b; } }
  if (beste) return beste;
  let d0 = straal;
  for (const b of grid.near(x - straal, y - straal, x + straal, y + straal)) { const d = distToBuilding(x, y, b); if (d < d0) { d0 = d; beste = b; } }
  return beste;
}

export async function bouwRapport(wereld, { log = () => {} } = {}) {
  const w = loadWorld(wereld, { sections: ['BUILDINGS'] });
  const alle = new Set();
  for (const arr of w.buildings.m.values()) for (const b of arr) alle.add(b);
  const rijen = [...alle].filter((b) => b.pts && b.pts.length >= 3).sort((a, b) => (a.osm || 0) - (b.osm || 0) || (a.gid || 0) - (b.gid || 0));
  log(`${rijen.length} gebouwen gelezen`);
  const reg = R.maakGebouwregister();
  const sleutelBij = new Map(); // gebouw -> sleutel
  const sl = (b) => { let k = sleutelBij.get(b); if (!k) { k = R.sleutelVan(b); sleutelBij.set(b, k); } return k; };
  const voeg = (inv) => { const id = inv.id; if (!reg.bron(id)) reg.registreer(inv); };

  // 1. de snapshot, per item vertaald naar het gebouw dat er staat
  let onopgelost = 0;
  const bezet = { gameplay: new Set(), handmatig: new Set() }; // de snapshot kent main al: wat daar staat registreren we niet nog eens uit de code
  const items = snapshotItems();
  for (const it of items) {
    const s = SNAPSHOT_SOORT[it.src];
    const b = gebouwBijPunt(w.buildings, it.x, it.y);
    if (!b) { onopgelost++; continue; }
    if (s.soort === 'gameplay') bezet.gameplay.add(sl(b));
    if (s.tag === 'handmatig') bezet.handmatig.add(sl(b));
    voeg({ soort: s.soort, id: `${itemId(it)}>${sl(b)}`, sleutel: sl(b), ring: b.pts, prio: s.prio, builder: `${it.src}:${it.name}`, tags: s.tag ? [s.tag] : [], naam: undefined });
  }
  log(`${items.length - onopgelost}/${items.length} snapshotitems op een gebouw gezet`);

  // 2. wat main nu per gebouw zelf beslist
  const telling = { kit: 0, handmatig: 0, markt: 0, thuis: 0, kitMetHeroOpPlek: 0 };
  for (const b of rijen) {
    const k = sl(b);
    if (HF.isHomeTowerRow(b) && !bezet.gameplay.has(k)) { voeg({ soort: 'gameplay', id: `main:thuis@${k}`, sleutel: k, ring: b.pts, builder: 'thuis3d.js:hogToren', gameplay: { woning: 'thuis' }, tags: ['thuis3d'] }); telling.thuis++; }
    let kit = null;
    try { kit = KIT.kitItemFromBuilding(b); } catch { kit = null; }
    // de kit van de tegel wijkt voor de kitlaag (prio -5: ommelandlandmarks.js coverBuildings verbergt hem)
    if (kit) { voeg({ soort: 'kit', id: `main:kit@${k}`, sleutel: k, ring: b.pts, prio: -5, builder: `landmarkkit:${kit.k}`, tags: ['tegelkit', `kit-${kit.k}`] }); telling.kit++; }
    let eigen = false;
    try { eigen = !kit && !!L3.hasLandmarkModel(b); } catch { eigen = false; }
    if (eigen && !bezet.handmatig.has(k)) { voeg({ soort: 'hero', id: `main:landmark@${k}`, sleutel: k, ring: b.pts, prio: -10, builder: `landmarks3d:${veiligeNaam(b.landmark || b.name || "model", 0, 0)}`, tags: ['handmatig'] }); telling.handmatig++; }
    let markt = null;
    try { markt = MK.marktKind(b); } catch { markt = null; }
    if (markt) { voeg({ soort: 'hero', id: `main:markt@${k}`, sleutel: k, ring: b.pts, prio: -10, builder: `marktgebouwen:${markt}`, tags: ['markt'] }); telling.markt++; }
  }
  log(`main: ${telling.kit} kits, ${telling.handmatig} handmatige modellen, ${telling.markt} marktpanden, ${telling.thuis} thuis`);

  // 3. de keuze per gebouw
  const perGebouw = new Map(); // sleutel -> rij van het rapport
  const winnaars = { gameplay: 0, hero: 0, kit: 0, top5000: 0, geen: 0 };
  const perLod = {};
  for (const b of rijen) {
    const k = reg.kies(b);
    const soort = k.winnaar ? k.winnaar.soort : 'geen';
    winnaars[soort]++;
    if (soort === 'geen') continue;
    perLod[k.lod] = (perLod[k.lod] || 0) + 1;
    const c = R.middelpunt(b);
    perGebouw.set(sl(b), {
      k: sl(b), n: veiligeNaam(b.name || '', c[0], c[1]), t: b.type || '', x: Math.round(c[0]), y: Math.round(c[1]), m2: Math.round(oppervlak(b.pts)), h: b.h ? Math.round(b.h * 10) / 10 : null,
      w: k.winnaar.id, s: soort, lod: k.lod, tags: k.velden.tags, bron: k.bronnen.map((x) => `${x.soort}:${x.builder || x.id}`), n_b: k.bronnen.length, reden: k.reden,
    });
  }
  // 4. de dubbelen met echte voetafdrukken: dezelfde sleutel of dezelfde plek
  const dub = reg.dubbel();
  const info = (id) => { const b = reg.bron(id); return { id, soort: b.soort, builder: b.builder, prio: b.prio }; };
  const ringVanBron = (id) => (reg.bron(id).ring || []).map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
  const dubbelen = dub.map((d) => ({ ...d, a_info: info(d.a), b_info: info(d.b), ra: ringVanBron(d.a), rb: ringVanBron(d.b) }));
  // elk gebouw met twee of meer modellen (de som per gebouw): hoeveel modellen concurreren er om dezelfde sleutel?
  const metMeerModellen = [...perGebouw.values()].filter((r) => r.bron.filter((x) => !x.startsWith('profiel')).length > 1);
  return { wereld, gebouwen: rijen.length, bronnen: reg.alles().length, onopgelost, telling, winnaars, perLod, rapport: reg.rapport(), dubbelen, rijen: [...perGebouw.values()], metMeerModellen: metMeerModellen.length };
}

// --- HTML --------------------------------------------------------------------------------------------------------------------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function maakHtml(r) {
  const data = { rijen: r.rijen, dubbelen: r.dubbelen.map((d) => ({ a: d.a, b: d.b, reden: d.reden, afstand: d.afstand, overlap: d.overlap, beslist: d.beslist, winnaar: d.winnaar, as: d.a_info.soort, bs: d.b_info.soort, ra: d.ra, rb: d.rb })) };
  const kop = (t) => `<tr><td>${esc(t[0])}</td><td class="num">${t[1]}</td></tr>`;
  return `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><title>Gebouwregister: rapport op de echte wereld</title>
<style>
body{font:14px system-ui,sans-serif;margin:1.2rem;color:#222;background:#fafaf7}
h1{margin:.2rem 0}h2{margin:1.4rem 0 .4rem;border-bottom:2px solid #ccc}
table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:3px 7px;text-align:left;vertical-align:top;font-size:13px}th{background:#efece3}
.num{text-align:right}.klein{font-size:12px;color:#555}
#balk{position:sticky;top:0;background:#fafaf7;padding:.4rem 0;z-index:2;border-bottom:1px solid #ddd}
button{padding:3px 8px;border:1px solid #bbb;border-radius:4px;background:#fff;cursor:pointer}button.aan{background:#333;color:#fff}
input,select{padding:3px 6px}
tr[data-f="klopt"]{background:#f2fbf2}tr[data-f="klopt-niet"]{background:#fdf0f0}tr[data-f="twijfel"]{background:#fff8e8}
.bots{color:#b33;font-weight:600}.beslist{color:#3a6}
svg{background:#f4f2ec;border-radius:4px}
</style></head>
<body>
<h1>Gebouwregister: rapport op de echte wereld</h1>
<p class="klein">Gegenereerd door <code>scripts/world/gebouwregister_rapport.mjs</code> uit de gebouwde wereld (alleen gelezen) en de snapshot van de bekende modelplaatsen. Zie <code>docs/GEBOUWREGISTER-INVENTARIS.md</code> en ADR 0090. Geen foto's: voetafdrukken. Je oordeel blijft in deze browser bewaard; <b>Kopieer mijn feedback</b> zet alles op het klembord.</p>
<div id="balk"><button id="kopieer">Kopieer mijn feedback</button> <span id="telling"></span> <span id="melding"></span></div>
<h2>Tellingen</h2>
<table><tbody>
${kop(['Gebouwen in de wereld', r.gebouwen.toLocaleString('nl')])}${kop(['Bronnen in het register', r.bronnen.toLocaleString('nl')])}${kop(['Snapshotitems zonder gebouw (kit-torens, molens, plekken buiten de tegels)', r.onopgelost])}
${kop(['Winnaar: gameplay (b.model, woning, bezit, missie)', r.winnaars.gameplay])}${kop(['Winnaar: hero (nieuw en oud handmatig)', r.winnaars.hero])}${kop(['Winnaar: kit', r.winnaars.kit])}${kop(['Winnaar: top 5000', r.winnaars.top5000])}${kop(['Gewoon gebouw (profiel, geen eigen model)', r.winnaars.geen.toLocaleString('nl')])}
${kop(['Gebouwen met twee of meer modellen die om de plek strijden', r.metMeerModellen])}${kop(['Paren op een plek (dubbel)', r.dubbelen.length])}${kop(['Waarvan beslist door rang of prio', r.dubbelen.filter((d) => d.beslist).length])}${kop(['Waarvan echte botsing (zelfde soort en prio)', r.dubbelen.filter((d) => !d.beslist).length])}
${Object.entries(r.perLod).map(([l, n]) => kop([`LOD-soort ${l}`, n])).join('')}
${Object.entries(r.telling).map(([l, n]) => kop([`main beslist zelf: ${l}`, n])).join('')}
</tbody></table>
<h2>Paren op een plek</h2>
<p class="klein">Dezelfde sleutel (hetzelfde gebouw) of middelpunten binnen 15 m met meer dan 50% overlap van de voetafdruk. <span class="beslist">beslist</span>: de voorrang kiest een winnaar en het oude model wordt reserve; <span class="bots">botsing</span>: twee modellen van dezelfde soort en prio, alleen de id beslist.</p>
<div id="dubbelen"></div>
<h2>Per gebouw</h2>
<p><input id="zoek" placeholder="zoek op naam, sleutel of bron" size="34"> <select id="soort"><option value="">alle soorten</option><option>gameplay</option><option>hero</option><option>kit</option><option>top5000</option></select>
<label><input type="checkbox" id="meer"> alleen gebouwen met meer dan een model</label> <span id="aantal" class="klein"></span> <button id="vorige">&lt;</button> <button id="volgende">&gt;</button></p>
<table id="tab"><thead><tr><th>Sleutel</th><th>Naam</th><th>Type</th><th>m2</th><th>Winnaar</th><th>Soort</th><th>LOD</th><th>Bronnen</th><th>Reden</th><th>Oordeel</th></tr></thead><tbody></tbody></table>
<script>
const DATA = ${JSON.stringify(data).replace(/</g, '\\u003c')};
const KEY = 'gebouwregister-rapport-feedback';
let FB = {};
try { FB = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { FB = {}; }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const telling = () => { document.getElementById('telling').textContent = Object.keys(FB).length + ' oordelen'; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(FB)); } catch (e) { /* geen opslag */ } telling(); };
const OORDEEL = ['klopt', 'klopt-niet', 'twijfel'];
const knoppen = (id) => OORDEEL.map((o) => '<button data-id="' + esc(id) + '" data-o="' + o + '" class="' + (FB[id] && FB[id].o === o ? 'aan' : '') + '">' + o.replace('-', ' ') + '</button>').join(' ') + '<br><input data-t="' + esc(id) + '" value="' + esc((FB[id] && FB[id].t) || '') + '" placeholder="opmerking" size="22">';
function ring(R, S, m, c, k) { return '<polygon points="' + R.map((p) => ((p[0] - c[0]) * k + S / 2).toFixed(1) + ',' + ((p[1] - c[1]) * k + S / 2).toFixed(1)).join(' ') + '" fill="none" stroke="' + m + '" stroke-width="1.5"/>'; }
function dubbelen() {
  const S = 90, rijen = DATA.dubbelen.map((d) => {
    const alle = d.ra.concat(d.rb); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of alle) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const k = alle.length ? (S - 10) / Math.max(x1 - x0, y1 - y0, 5) : 1, c = [(x0 + x1) / 2, (y0 + y1) / 2];
    const svg = alle.length ? '<svg width="' + S + '" height="' + S + '">' + ring(d.ra, S, '#b33', c, k) + ring(d.rb, S, '#27a', c, k) + '</svg>' : '';
    const id = 'dubbel:' + d.a + '|' + d.b;
    return '<tr data-f="' + ((FB[id] && FB[id].o) || '') + '"><td>' + svg + '</td><td>' + esc(d.a) + '<br>' + esc(d.b) + '</td><td>' + d.reden + (d.afstand != null ? ', ' + d.afstand + ' m, ' + Math.round((d.overlap || 0) * 100) + '%' : '') + '</td><td class="' + (d.beslist ? 'beslist' : 'bots') + '">' + (d.beslist ? 'beslist' : 'botsing') + '<br>wint: ' + esc(d.winnaar) + '</td><td>' + knoppen(id) + '</td></tr>';
  });
  document.getElementById('dubbelen').innerHTML = rijen.length ? '<table><thead><tr><th>Voetafdruk (rood a, blauw b)</th><th>a en b</th><th>Waarom</th><th>Uitkomst</th><th>Oordeel</th></tr></thead><tbody>' + rijen.join('') + '</tbody></table>' : '<p>Geen dubbelen.</p>';
}
let pagina = 0;
const PER = 150;
function lijst() {
  const z = document.getElementById('zoek').value.toLowerCase(), s = document.getElementById('soort').value, meer = document.getElementById('meer').checked;
  return DATA.rijen.filter((r) => (!s || r.s === s) && (!meer || r.n_b > 1) && (!z || (r.n + ' ' + r.k + ' ' + r.w + ' ' + r.bron.join(' ')).toLowerCase().includes(z)));
}
function teken() {
  const l = lijst(), max = Math.max(0, Math.ceil(l.length / PER) - 1);
  pagina = Math.min(pagina, max);
  document.getElementById('aantal').textContent = l.length + ' gebouwen, pagina ' + (pagina + 1) + ' van ' + (max + 1);
  document.querySelector('#tab tbody').innerHTML = l.slice(pagina * PER, pagina * PER + PER).map((r) => '<tr data-f="' + ((FB[r.k] && FB[r.k].o) || '') + '"><td>' + esc(r.k) + '</td><td>' + esc(r.n) + '</td><td>' + esc(r.t) + '</td><td class="num">' + r.m2 + '</td><td>' + esc(r.w) + '</td><td>' + r.s + '</td><td>' + r.lod + '</td><td class="klein">' + r.bron.map(esc).join('<br>') + '</td><td class="klein">' + esc(r.reden) + '</td><td>' + knoppen(r.k) + '</td></tr>').join('');
}
document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.dataset && t.dataset.o) { const id = t.dataset.id; FB[id] = { ...(FB[id] || {}), o: FB[id] && FB[id].o === t.dataset.o ? '' : t.dataset.o }; if (!FB[id].o && !FB[id].t) delete FB[id]; save(); dubbelen(); teken(); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset && t.dataset.t) { const id = t.dataset.t; FB[id] = { ...(FB[id] || {}), t: t.value }; if (!FB[id].t && !FB[id].o) delete FB[id]; save(); }
});
for (const id of ['zoek', 'soort', 'meer']) document.getElementById(id).addEventListener('input', () => { pagina = 0; teken(); });
document.getElementById('vorige').addEventListener('click', () => { pagina = Math.max(0, pagina - 1); teken(); });
document.getElementById('volgende').addEventListener('click', () => { pagina++; teken(); });
document.getElementById('kopieer').addEventListener('click', async () => {
  const regels = ['Feedback gebouwregister (sleutel of paar, oordeel, opmerking)'];
  for (const [id, f] of Object.entries(FB)) regels.push([id, f.o || '', f.t || ''].join(' | '));
  const tekst = regels.join('\\n');
  try { await navigator.clipboard.writeText(tekst); } catch (e) { const ta = document.createElement('textarea'); ta.value = tekst; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
  document.getElementById('melding').textContent = 'Gekopieerd.';
});
telling(); dubbelen(); teken();
</script>
</body></html>
`;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const wereld = arg('--world') || worldDir();
  if (!fs.existsSync(path.join(wereld, 'index.json'))) { console.log('SKIP: geen gebouwde wereld (GAME_WORLD of desktop/build/game/world)'); process.exit(0); }
  const r = await bouwRapport(wereld, { log: (t) => console.log(t) });
  if (process.argv.includes('--json')) console.log(JSON.stringify({ ...r, rijen: undefined, dubbelen: r.dubbelen.length }, null, 1));
  const uit = path.resolve(ROOT, arg('--uit', 'docs/gebouwregister-rapport.html'));
  fs.writeFileSync(uit, maakHtml(r));
  console.log(`rapport: ${path.relative(ROOT, uit)} (${r.rijen.length} gebouwen met een eigen model, ${r.dubbelen.length} paren, ${r.dubbelen.filter((d) => !d.beslist).length} botsingen)`);
}
