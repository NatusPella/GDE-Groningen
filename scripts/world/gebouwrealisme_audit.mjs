// Audit gebouwrealisme (#1504, docs/GEBOUWEN-REALISME.md): klopt het gebouwprofiel (buildingprofile.js) dat het spel tekent met de
// brondata? Deterministisch, zonder beeld en zonder Electron. Twee delen:
//
//   1. de gebouwde wereld (GAME_WORLD of --world, alleen lezen), per wijk uit scripts/world/gebouwtype_plekken.json:
//      - gebruik: het aandeel woon / winkel / kantoor / industrie / maatschappelijk in het spel tegenover BAG (gebruiksdoel per pand)
//      - tijdperk: de stijl van het profiel tegenover de bouwperiode van het BAG-bouwjaar
//      - lagen: de wandhoogte (h x 3,1 m) binnen de gemeten hoogte van de 3D BAG (hm)
//      - dakvorm: plat / zadel / schild / mansarde / lessenaar tegenover de 3D BAG-dakvlakken (data/world/3dbag_dak.json.gz)
//      - dakkleur: pannen rood-bruin / donker-grijs / plat tegenover de luchtfoto (data/world/dakkleur.json.gz)
//   2. een kleine testkaart (altijd, ook zonder wereld): panden met bekende BAG-gegevens door buildBuilding en het profiel; de
//      verdeling moet precies de bron zijn, de kleuren moeten bestaande tinten zijn, en de bouwtijd per pand wordt gemeten.
//
//   node scripts/world/gebouwrealisme_audit.mjs [--world=<map>] [--only=wijk,wijk] [--json=pad] [--strict] [--grootte]
//   --strict: exit 1 als een wijk buiten de toleranties valt (gebruik 5 procentpunt, tijdperk 98 %, lagen 95 %, dakvorm 80 %,
//             dakkleur 12 procentpunt); zonder --strict alleen het rapport (de huidige wereld is nog zonder dakvlakken en dakkleur gebouwd)
//   --grootte: de tegelgrootte met de nieuwe velden (rd, dk, her, colour, mat) tegenover nu, en de decodeertijd in node
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { leesTegelRijen, heeftTegels } from '../lib/tegelrijen.mjs';
import { loadProvinceBag, bagMatcher, dakkleurMatcher } from './bag3d.mjs';
import { buildingProfile, useClassOfBag, ROOF_COLOURS, WALL_TONES } from '../../game/js/buildingprofile.js';
import { eraOf, USE } from '../../game/js/buildingtype.js';
import { DAK_SHAPES, heightOf, pitchedFits } from '../../game/js/buildingheights.js';
import { wgsToWorld } from '../../game/js/rdnew.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k, d = '') => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const has = (k) => process.argv.includes(`--${k}`);
const LEVEL = 3.1;
export const TOL = { use: 5, era: 98, levels: 95, roof: 80, colour: 12 };

const centre = (P) => { let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } return [x / P.length, y / P.length]; };
const pct = (a, n) => (n ? Math.round((1000 * a) / n) / 10 : 0);
const share = (counts, n) => Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, pct(v, n)]));
const inc = (o, k) => { o[k] = (o[k] || 0) + 1; };

// de stijl die bij een bouwjaar hoort (zonder monument): de audit vergelijkt het profiel daarmee
const STYLE_OF_ERA = ['onbekend', 'historisch', 'vooroorlogs', 'wederopbouw', 'jaren70', 'nieuwbouw'];
// grove dakkleurgroep: wat de luchtfoto betrouwbaar onderscheidt
export function colourGroup(k) {
  if (!k || k === 'onbekend') return null;
  if (k === 'pannen-rood' || k === 'pannen-oranje' || k === 'pannen-bruin' || k === 'riet') return 'rood-bruin';
  if (k.startsWith('plat') || k === 'grind') return 'plat';
  return 'donker-grijs';
}
// de dakvorm die de generator tekent (pitched als gable/hip/mansard; shed apart; anders plat)
const roofGroup = (r) => (r === 'gable' || r === 'mansard' ? 'zadel' : r === 'hip' ? 'schild' : r === 'shed' || r === 'sawtooth' ? 'lessenaar' : r === 'flat' ? 'plat' : null);

export function auditRows(rows, { bag3d = null, dakkleur = null } = {}) {
  const s = { n: 0, use: { bag: {}, game: {}, n: 0, same: 0 }, era: { n: 0, same: 0, game: {} }, lv: { n: 0, ok: 0 }, roof: { n: 0, same: 0, sameAfter: 0, nofit: 0, bag: {}, game: {} }, colour: { n: 0, same: 0, sameAfter: 0, photo: {}, game: {}, after: {} } };
  for (const b of rows) {
    const [cx, cy] = centre(b.pts);
    const p = buildingProfile(b, cx, cy);
    s.n++;
    const bu = useClassOfBag(b.ug, b.vo);
    if (bu && bu !== 'overig' && bu !== 'bijgebouw') {
      s.use.n++; inc(s.use.bag, bu);
      const gu = p.use === 'agrarisch' || p.use === 'bijgebouw' || p.use === 'overig' ? 'overig' : p.use;
      inc(s.use.game, gu);
      if (gu === bu) s.use.same++;
    }
    if (b.year && !b.mon && !b.her) {
      s.era.n++; inc(s.era.game, p.style);
      const want = STYLE_OF_ERA[eraOf(b.year)];
      if (p.style === want || (p.style === 'systeembouw' && (want === 'wederopbouw' || want === 'jaren70'))) s.era.same++;
    }
    if (b.hsrc === '3dbag' && Number.isFinite(b.hm) && b.type !== 'church') {
      s.lv.n++;
      if ((b.h || 1) * LEVEL <= b.hm + 1.0) s.lv.ok++;
    }
    // na een wereldbouw met de dakvlakken (rs) en de luchtfoto (dk): wat de wereldbouw dan zet (heightOf, zoals worldbuilder.js)
    let rkAfter = null;
    if (bag3d) {
      const rec = bag3d(b.pts, {});
      if (rec && Number.isFinite(rec.rs)) rkAfter = heightOf(null, rec, b.h, pitchedFits(b.pts), rec.a).roof;
      if (rec && Number.isFinite(rec.rs)) {
        // wat de generator tekent: een schuin dak op een rechthoek of in vleugels (pitchedFits, roofwings.js); wat ook in vleugels niet past wordt plat
        const fits = pitchedFits(b.pts);
        const want = roofGroup(DAK_SHAPES[rec.rs]);
        let got = roofGroup(p.roof);
        if (got && got !== 'plat' && !fits) got = 'plat';
        s.roof.n++; inc(s.roof.bag, want); inc(s.roof.game, got || 'onbekend');
        if (want !== 'plat' && !fits) s.roof.nofit++;
        if (want === got) s.roof.same++;
        if (want === roofGroup(rkAfter)) s.roof.sameAfter++;
      }
    }
    if (dakkleur) {
      const dk = dakkleur(b.pts);
      if (dk > 0) {
        const want = colourGroup(ROOF_COLOURS[dk].k);
        // het dak dat het spel tekent: een plat dak is plat, wat het profiel ook als pannenkleur heeft
        const got = p.roof === 'flat' ? 'plat' : colourGroup(p.roofColour) || 'onbekend';
        s.colour.n++; inc(s.colour.photo, want); inc(s.colour.game, got);
        if (want === got) s.colour.same++;
        const after = (rkAfter || p.roof) === 'flat' ? 'plat' : want;
        inc(s.colour.after, after);
        if (after === want) s.colour.sameAfter++;
      }
    }
  }
  return {
    n: s.n,
    use: { n: s.use.n, agree: pct(s.use.same, s.use.n), bag: share(s.use.bag, s.use.n), game: share(s.use.game, s.use.n) },
    era: { n: s.era.n, agree: pct(s.era.same, s.era.n), game: share(s.era.game, s.era.n) },
    levels: { n: s.lv.n, within: pct(s.lv.ok, s.lv.n) },
    roof: { n: s.roof.n, agree: pct(s.roof.same, s.roof.n), agreeAfter: pct(s.roof.sameAfter, s.roof.n), noFit: pct(s.roof.nofit, s.roof.n), bag: share(s.roof.bag, s.roof.n), game: share(s.roof.game, s.roof.n) },
    colour: { n: s.colour.n, agree: pct(s.colour.same, s.colour.n), agreeAfter: pct(s.colour.sameAfter, s.colour.n), photo: share(s.colour.photo, s.colour.n), game: share(s.colour.game, s.colour.n), after: share(s.colour.after, s.colour.n) },
  };
}

// de grootste afwijking in procentpunt tussen twee verdelingen
export const maxGap = (a, b) => Math.max(0, ...[...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => Math.abs((a[k] || 0) - (b[k] || 0))));

export function verdict(r) {
  const out = [];
  if (r.use.n && maxGap(r.use.bag, r.use.game) > TOL.use) out.push(`gebruik wijkt ${maxGap(r.use.bag, r.use.game).toFixed(1)} pp af`);
  if (r.era.n && r.era.agree < TOL.era) out.push(`tijdperk ${r.era.agree} %`);
  if (r.levels.n && r.levels.within < TOL.levels) out.push(`lagen ${r.levels.within} %`);
  if (r.roof.n && r.roof.agree < TOL.roof) out.push(`dakvorm ${r.roof.agree} %`);
  if (r.colour.n && maxGap(r.colour.photo, r.colour.game) > TOL.colour) out.push(`dakkleur wijkt ${maxGap(r.colour.photo, r.colour.game).toFixed(1)} pp af`);
  return out;
}

// --- testkaart -----------------------------------------------------------------------------------------------------------------
export async function testkaart() {
  const { buildBuilding } = await import('../../game/js/worldbuilder.js');
  const spec = [
    // [aantal, OSM-tag, BAG { ug, vo, year, lv }, hoogte m]
    [60, 'yes', { ug: USE.woon, vo: 1, year: 1932 }, 8],
    [40, 'yes', { ug: USE.woon, vo: 1, year: 1978 }, 7],
    [20, 'apartments', { ug: USE.woon, vo: 40, year: 1968, lv: 8 }, 25],
    [20, 'yes', { ug: USE.woon | USE.winkel, vo: 3, year: 1895 }, 11],
    [30, 'yes', { ug: USE.industrie, vo: 1, year: 1995 }, 8],
    [10, 'yes', { ug: USE.kantoor, vo: 2, year: 2008, lv: 6 }, 20],
    [20, 'house', { ug: USE.woon, vo: 1, year: 2012 }, 8],
  ];
  const rows = [];
  let k = 0;
  const t0 = process.hrtime.bigint();
  for (const [count, tag, bag, hmax] of spec) for (let i = 0; i < count; i++, k++) {
    const x = 3000 + (k % 20) * 30, y = 2000 + Math.floor(k / 20) * 30, // in de stad, buiten de binnenstad (streek: buildingprofile.js regionOf)
       w = 7 + (k % 3), d = 9;
    const pts = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
    const rec = { ...bag, hmax, hg: 0, h50: hmax * 0.8, a: w * d, rs: hmax > 15 ? 0 : 1, eave: hmax > 15 ? hmax : hmax - 3, rd: 0 };
    const row = buildBuilding({ pts, tag, bag3d: rec });
    if (row) { row.pts = pts; rows.push(row); }
  }
  const tBuild = Number(process.hrtime.bigint() - t0) / 1e6;
  const t1 = process.hrtime.bigint();
  const profs = rows.map((b) => buildingProfile(b, ...centre(b.pts)));
  const tProf = Number(process.hrtime.bigint() - t1) / 1e6;
  const r = auditRows(rows);
  const res = [];
  const check = (c, m) => res.push([!!c, m]);
  check(r.use.agree === 100, `gebruik volgt BAG op elk pand (${r.use.agree} %)`);
  check(r.era.agree === 100, `stijl volgt het bouwjaar op elk pand (${r.era.agree} %)`);
  check(r.levels.within === 100, `wanden binnen de gemeten hoogte (${r.levels.within} %)`);
  check(profs.filter((p) => p.shopfront).length === 20, 'een etalage alleen op de 20 winkelpanden');
  check(profs.slice(0, 60).every((p) => p.style === 'vooroorlogs' && p.brick), 'jaren-30: vooroorlogse baksteen');
  check(profs.slice(120, 140).every((p) => p.style === 'historisch'), 'voor 1900: historisch');
  check(profs.slice(140, 170).every((p) => p.kind === 'loods'), 'industrie: loodsen');
  const walls = new Set(Object.values(WALL_TONES).flat()), roofs = new Set(ROOF_COLOURS.map((c) => c.hex));
  check(profs.every((p) => p.wallHex === null || walls.has(p.wallHex)) && profs.every((p) => p.roofHex === null || roofs.has(p.roofHex)), 'alleen bestaande tinten (geen nieuwe materialen)');
  check(new Set(profs.map((p) => p.key)).size === profs.length, 'elk pand een eigen positieId');
  return { rows: rows.length, msBuild: Math.round(tBuild * 10) / 10, msProfile: Math.round(tProf * 10) / 10, usPerBuilding: Math.round(((tBuild + tProf) * 1000) / rows.length), checks: res, r };
}

// --- tegelgrootte ----------------------------------------------------------------------------------------------------------------
async function grootte(dir, { bag3d, dakkleur }) {
  const G = await import('../../game/js/gdt.js');
  const out = { tiles: 0, before: 0, after: 0, maxBefore: 0, maxAfter: 0, msDecodeBefore: 0, msDecodeAfter: 0, rdRows: 0, dkRows: 0 };
  for (const name of ['index.json', 'index-provincie.json']) {
    const file = path.join(dir, name);
    if (!fs.existsSync(file)) continue;
    const index = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!index.tiles || !index.packs) continue;
    const fds = new Map();
    for (const t of Object.values(index.tiles)) {
      const f = index.packs[t.pack].file;
      if (!fds.has(f)) fds.set(f, fs.openSync(path.join(dir, f), 'r'));
      const buf = Buffer.alloc(t.len);
      fs.readSync(fds.get(f), buf, 0, t.len, t.off);
      let t0 = process.hrtime.bigint();
      const raw = zlib.inflateRawSync(buf);
      const blob = G.decodeBlob(new Uint8Array(raw));
      out.msDecodeBefore += Number(process.hrtime.bigint() - t0) / 1e6;
      const sec = blob.sections.find((s) => s.type === G.SECTION.BUILDINGS);
      // de nieuwe velden zoals de wereldbouw ze zou zetten: rd uit de dakvlakken, dk uit de luchtfoto (voor de hele provincie
      // benaderd met de dakklasse van het profiel: een bovengrens, want elk pand krijgt er een)
      if (sec) for (const b of sec.rows) {
        if (!b.pts) continue;
        const rec = bag3d(b.pts, {});
        if (rec && Number.isFinite(rec.rd) && rec.rs > 0) { b.rd = rec.rd; out.rdRows++; }
        let dk = dakkleur(b.pts);
        if (!dk) { const p = buildingProfile(b, ...centre(b.pts)); dk = p.roofColour ? ROOF_COLOURS.findIndex((c) => c.k === p.roofColour) : 0; }
        if (dk > 0) { b.dk = dk; out.dkRows++; }
      }
      const enc = zlib.deflateRawSync(G.encodeBlob({ i: blob.i, j: blob.j, flags: blob.flags, builder: blob.builder, sections: blob.sections }), { level: 9 });
      t0 = process.hrtime.bigint();
      G.decodeBlob(new Uint8Array(zlib.inflateRawSync(enc)));
      out.msDecodeAfter += Number(process.hrtime.bigint() - t0) / 1e6;
      out.tiles++; out.before += t.len; out.after += enc.length;
      out.maxBefore = Math.max(out.maxBefore, t.len); out.maxAfter = Math.max(out.maxAfter, enc.length);
    }
    for (const fd of fds.values()) fs.closeSync(fd);
  }
  return out;
}

export async function main() {
  const only = arg('only') ? new Set(arg('only').split(',')) : null;
  const report = { made: new Date().toISOString().slice(0, 10) };
  let bad = 0;
  {
    // de testkaart draait altijd (ook zonder wereld): de afleiding zelf
    const t = await testkaart();
    report.testkaart = t;
    console.log(`testkaart: ${t.rows} panden, bouw ${t.msBuild} ms, profiel ${t.msProfile} ms (${t.usPerBuilding} us per pand)`);
    for (const [ok, m] of t.checks) { console.log(`  ${ok ? 'ok  ' : 'FOUT'} ${m}`); if (!ok) bad++; }
  }
  const dir = path.resolve(arg('world', process.env.GAME_WORLD || path.join(ROOT, 'game', 'world')));
  if (!heeftTegels(dir)) {
    console.log('SKIP wereld: geen tegels in ' + dir);
  } else {
    const bag3d = bagMatcher(loadProvinceBag());
    const dakkleur = dakkleurMatcher();
    if (has('grootte')) {
      const g = await grootte(dir, { bag3d, dakkleur });
      report.grootte = g;
      console.log(`tegels: ${g.tiles}, nu ${(g.before / 1e6).toFixed(1)} MB (max ${(g.maxBefore / 1e3).toFixed(0)} kB), met rd en dk ${(g.after / 1e6).toFixed(1)} MB (max ${(g.maxAfter / 1e3).toFixed(0)} kB), `
        + `+${pct(g.after - g.before, g.before)} %; decodeertijd ${g.msDecodeBefore.toFixed(0)} -> ${g.msDecodeAfter.toFixed(0)} ms; rd ${g.rdRows}, dk ${g.dkRows}`);
    }
    const { buildings } = await leesTegelRijen(dir);
    const places = JSON.parse(fs.readFileSync(path.resolve(ROOT, arg('plekken', 'scripts/world/gebouwtype_plekken.json')), 'utf8'));
    report.places = [];
    const pad = (s, n) => String(s).padEnd(n);
    console.log(pad('wijk', 28) + pad('panden', 8) + pad('gebruik', 18) + pad('tijdperk', 10) + pad('lagen', 8) + pad('dakvorm nu/na (past niet)', 22) + 'dakkleur rood-bruin/donker/plat: foto -> spel nu / na herbouw');
    for (const pl of places) {
      if (only && !only.has(pl.name)) continue;
      const [x, y] = wgsToWorld(pl.lat, pl.lon);
      const rows = buildings.filter((b) => b.pts && b.pts.length > 2 && !b.landmark && (() => { const c = centre(b.pts); return Math.hypot(c[0] - x, c[1] - y) <= pl.r; })());
      const r = auditRows(rows, { bag3d, dakkleur });
      const v = verdict(r);
      report.places.push({ name: pl.name, ...r, verdict: v });
      const cg = (o) => ['rood-bruin', 'donker-grijs', 'plat'].map((k) => Math.round(o[k] || 0)).join('/');
      console.log(pad(pl.name, 28) + pad(r.n, 8) + pad(`${r.use.agree} % (${maxGap(r.use.bag, r.use.game).toFixed(1)} pp)`, 18) + pad(`${r.era.agree} %`, 10) + pad(`${r.levels.within} %`, 8)
        + pad(`${r.roof.agree}/${r.roof.agreeAfter} % (${r.roof.noFit})`, 22) + `${cg(r.colour.photo)} -> ${cg(r.colour.game)} / ${cg(r.colour.after)} (${r.colour.n})` + (v.length ? `   ! ${v.join('; ')}` : ''));
      if (v.length) bad += has('strict') ? 1 : 0;
    }
  }
  if (arg('json')) fs.writeFileSync(path.resolve(ROOT, arg('json')), JSON.stringify(report, null, 1));
  console.log(bad ? `gebouwrealisme_audit: ${bad} fout(en)` : 'gebouwrealisme_audit: ok');
  return bad;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((bad) => process.exit(bad ? 1 : 0)).catch((e) => { console.error(e); process.exit(1); });
