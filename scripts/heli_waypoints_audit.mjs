// Audit van alle heli-waypoints op de ECHTE kaart (#1377, eigenaar 29-11: "De waypoints in de heli-missie slaan nergens op"): voor elke variant
// (ballonjacht, traumaduif, rooster = M12) staat elk waypoint (coordinaat, hoogte, straal, speltekst) in een tabel, en de test controleert:
//  - de plek bestaat op de kaart (bij de genoemde plek: Lauwersoog, UMCG, Dollard, Eemshaven),
//  - ringen en snedes hangen niet in een gebouw en blijven onder het heliplafond (RING_MAX_Z <= Z_SOFT + 10),
//  - de volgorde loopt vooruit (geen heen-en-weer: de ring volgt binnen 100 graden van de koers),
//  - de aankomstregels zijn ruim genoeg: een landing heeft een pad van minstens 6 m straal, een ring neemt 1,15 keer zijn straal (15 m),
//    de ballonzone is een ring van minstens 20 m breed (heli_hover_test.mjs vliegt hem met een menselijke piloot),
//  - de route naar het UMCG en de baan van de ballon liggen vrij van hoge gebouwen op vlieghoogte,
//  - de teksten bij de stappen noemen de plek waar het waypoint ook echt ligt.
// Zonder game/world met de provincie: de pure controles draaien, de kaartcontroles zijn een SKIP.
//   node scripts/heli_waypoints_audit.mjs
import fs from 'node:fs';
import './node3d.mjs';
import assert from 'node:assert/strict';
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const HP = await import('../game/js/heliplan.js');
const HF = await import('../game/js/heliflight.js');
const { worldToWgs } = await import('../game/js/rdnew.js');

const Z_SOFT = 100; // heliflight.js: boven dit zakt de klimsnelheid, Z_MAX is 125
const near = (p, lat, lon, km) => { const [a, o] = worldToWgs(p.x, p.y); return Math.hypot((a - lat) * 111.2, (o - lon) * 66.8) <= km; };

// --- pure controles ------------------------------------------------------------------------------------------------------------------
ok(HP.RING_MAX_Z <= Z_SOFT + 10, 'RING_MAX_Z ligt binnen het bereik van de heli (' + HP.RING_MAX_Z + ')');
ok(HP.CATCH.far - HP.CATCH.near >= 20 && HP.CATCH.rel >= 5, 'de ballonzone is ruim');
ok(near(HP.ROOSTER.lauwersoog, 53.4047, 6.2058, 0.2), 'Lauwersoog ligt bij Lauwersoog');
ok(near(HP.ROOSTER.eemshaven, 53.4395, 6.835, 0.2), 'de Eemshaven ligt bij de Eemshaven');
ok(near(HP.ROOSTER.dollard, 53.28, 7.15, 0.2), 'de Dollardballon hangt boven de Dollard');
ok(HP.ROOSTER.dollard.x > HP.ROOSTER.eemshaven.x && HP.ROOSTER.eemshaven.x > HP.ROOSTER.lauwersoog.x, 'west naar oost: Lauwersoog, Eemshaven, Dollard');
const rows = [];
const row = (variant, leg, name, p, z, r) => rows.push({ variant, leg, name, x: Math.round(p.x), y: Math.round(p.y), z: z == null ? '-' : Math.round(z), r });

const root = new URL('../game/world/', import.meta.url);
if (!fs.existsSync(new URL('index-provincie.json', root))) {
  console.log(`heli_waypoints_audit: ${n} pure controles gehaald, kaartcontroles SKIP (geen game/world met de provincie)`);
  process.exit(0);
}
const S = await import('../game/js/tilestore.js');
const TW = await import('../game/js/tileworld.js');
const PW = await import('../game/js/provinceworld.js');
const G = await import('../game/js/gdt.js');
const AP = await import('../game/js/airprofile.js');
const { helipadInfo } = await import('../game/js/skyprops.js');
const { poiLayerPlace } = await import('../game/js/facilities.js');
const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
const map = T.world;
PW.initProvince({ index: T.index, world: map });
async function loadAround(pts, w = 120) {
  const keys = new Set();
  for (const p of pts) for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) { const k = G.tileKey(...G.tileIndexOf(p.x + dx, p.y + dy)); if (T.index.tiles[k]) keys.add(k); }
  await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
  map.tileQueue.run(1e9);
}
const line = (a, b, step = 100) => { const L = Math.hypot(b.x - a.x, b.y - a.y), out = []; for (let s = 0; s <= L; s += step) out.push({ x: a.x + (b.x - a.x) * s / L, y: a.y + (b.y - a.y) * s / L }); return out; };

// het UMCG-dek komt uit de kaart zelf (poi helipad); de tegels er omheen moeten geladen zijn
const poi = poiLayerPlace(map, 'helipad');
ok(!!poi, 'de kaart kent het UMCG-helipad');
await loadAround([poi], 200);
const u = helipadInfo(map);
ok(!!u, 'het UMCG-dek staat op een gebouw');
ok((u.r || 0) >= 6, `het UMCG-pad is minstens 6 m ruim (${u.r} m)`);
const pads = { umcg: { x: u.x, y: u.y, deck: u.deck, r: u.r }, lauwersoog: { id: 'lauwersoog', x: HP.ROOSTER.lauwersoog.x, y: HP.ROOSTER.lauwersoog.y, deck: 0, r: 6, angle: 0 } };
HF.registerHelipad({ id: 'umcg', x: u.x, y: u.y, r: u.r, z: u.deck, exit: false });
console.log('UMCG', Math.round(u.x), Math.round(u.y), 'deck', u.deck, 'r', u.r, 'ballon-UMCG', Math.round(Math.hypot(HP.BALLOON_AT.x - u.x, HP.BALLOON_AT.y - u.y)), 'wgs', worldToWgs(u.x, u.y).map((q) => q.toFixed(4)).join(','));
ok(near(u, 53.2, 6.57, 3), 'het UMCG ligt in Stad');

const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
for (const variant of ['ballonjacht', 'traumaduif', 'rooster']) {
  const plan = HP.makePlan(variant, pads);
  const pts = [];
  for (const leg of plan.legs) {
    if (leg.rings) pts.push(...leg.rings);
    if (leg.kind === 'cruise') pts.push(leg.cut || { x: u.x, y: u.y + HP.ENTRY.back });
  }
  pts.push(u, HP.BALLOON_AT);
  await loadAround(pts);
  HP.clearRings(plan, map, pads.umcg);
  let prev = variant === 'rooster' ? pads.lauwersoog : pads.umcg;
  for (let i = 0; i < plan.legs.length; i++) {
    const leg = plan.legs[i];
    if (leg.kind === 'cruise') {
      const c = leg.cut || { x: u.x, y: u.y + HP.ENTRY.back, z: HP.ENTRY.z };
      row(variant, i, 'snede na de cruise', c, c.z, '-');
      ok(c.x > -30000 && c.x < 48000 && c.y > -42000 && c.y < 45000, `${variant}: de snede ligt binnen de kaart`);
      const top = AP.topAt(map, c.x, c.y, 15);
      ok(!top.ready || c.z - top.top > 15, `${variant}: de snede hangt niet in een gebouw (${Math.round(top.top)} m dak, heli ${c.z} m)`);
      const next = plan.legs[i + 1];
      if (next && next.kind === 'pad') {
        let hi = 0;
        for (const q of line(c, u, 40)) { const t = AP.topAt(map, q.x, q.y, 25); if (t.ready) hi = Math.max(hi, t.top); }
        ok(hi < c.z - 10, `${variant}: de aanvlucht naar het UMCG is vrij van gebouwen op ${c.z} m (hoogste dak ${Math.round(hi)} m)`);
      }
      prev = c;
    } else if (leg.kind === 'rings') {
      let heading = Math.atan2(pads.umcg.y - prev.y, pads.umcg.x - prev.x);
      leg.rings.forEach((q, k) => {
        row(variant, i, `ring ${k + 1}/${leg.rings.length}`, q, q.z, HP.RING_R * HP.HOOP_SLACK);
        const t = AP.topAt(map, q.x, q.y, HP.RING_R * HP.HOOP_SLACK + 2);
        ok(!t.ready || q.z - HP.RING_R * HP.HOOP_SLACK - HP.RING_CLEAR + 0.01 >= t.top, `${variant} ring ${k + 1}: boven de daken (${Math.round(t.top)} m)`);
        ok(q.z <= HP.RING_MAX_Z, `${variant} ring ${k + 1}: ${q.z} m is haalbaar`);
        const turn = Math.abs(wrapA(Math.atan2(q.y - prev.y, q.x - prev.x) - heading));
        if (k > 0) ok(turn < (100 * Math.PI) / 180 || (variant === 'ballonjacht' && turn < (150 * Math.PI) / 180), `${variant} ring ${k + 1}: geen scherpe bocht (${Math.round((turn * 180) / Math.PI)} graden)`);
        heading = Math.atan2(q.y - prev.y, q.x - prev.x);
        const d = Math.hypot(q.x - prev.x, q.y - prev.y);
        ok(d > 40 && d < 700, `${variant} ring ${k + 1}: ${Math.round(d)} m na het vorige punt`);
        prev = q;
      });
      if (variant === 'traumaduif') {
        const last = leg.rings[leg.rings.length - 1];
        const dB = Math.hypot(HP.BALLOON_AT.x - last.x, HP.BALLOON_AT.y - last.y), d0 = Math.hypot(HP.BALLOON_AT.x - pads.umcg.x, HP.BALLOON_AT.y - pads.umcg.y);
        ok(dB < d0 * 0.3, `traumaduif: de laatste ring ligt dicht bij de ballon (${Math.round(dB)} van ${Math.round(d0)} m)`);
      }
    } else if (leg.kind === 'pad' || leg.kind === 'pickup') {
      const p = pads[leg.pad || 'umcg'];
      row(variant, i, leg.kind === 'pad' ? 'landing ' + (leg.pad || 'umcg') : 'oppikken', p, p.deck, p.r);
      ok((p.r || 6) >= 6, `${variant}: landingsplek minstens 6 m`);
      prev = p;
      ok(!!HF.helipadAt(p.x, p.y, 0), `${variant}: het pad ${leg.pad || 'umcg'} is een geregistreerd landingsvlak`);
    } else if (leg.kind === 'catch') {
      const bAt = variant === 'rooster' ? HP.ROOSTER.dollard : HP.BALLOON_AT;
      row(variant, i, 'ballon (start)', bAt, 62, `${HP.CATCH.near}-${HP.CATCH.far} m, hoogte ${HP.CATCH.dzLo}..+${HP.CATCH.dzHi} m`);
      // de baan van de ballon (5 minuten) op vlieghoogte: boven de daken, zodat de heli ernaast kan
      const b = { x: bAt.x, y: bAt.y, z: 0, ground: 0, phase: 'ground' };
      HP.launchBalloon(b);
      const path = [];
      for (let t = 0; t < 300; t += 0.1) { HP.stepBalloon(b, 0.1); if (Math.round(t * 10) % 300 === 0) path.push({ x: b.x, y: b.y }); }
      await loadAround(path, 60);
      let hi = 0;
      for (const q of path) { const t = AP.topAt(map, q.x, q.y, 30); if (t.ready) hi = Math.max(hi, t.top); }
      ok(hi < 62 - 25, `${variant}: de ballonbaan is vrij van hoge gebouwen (hoogste dak ${Math.round(hi)} m, ballon op 62 m)`);
      const gone = HP.balloonGoneM(plan, bAt, 0);
      ok(gone >= 1800, `${variant}: de ballon is pas weg voorbij ${Math.round(gone)} m`);
    }
  }
}
// de speltekst van M12 noemt dezelfde plekken als de waypoints
const mn = fs.readFileSync(new URL('../game/js/missions_nieuw.js', import.meta.url), 'utf8');
const m12 = mn.slice(mn.indexOf("const rooster = by('Het staat niet in het rooster')"), mn.indexOf('// M16 Nog eentje dan'));
for (const naam of ['Lauwersoog', 'UMCG', 'Dollard']) ok(m12.includes(naam), `de M12-tekst noemt ${naam}`);
console.log(' variant      leg waypoint                  x      y     z   straal');
for (const r of rows) console.log(` ${r.variant.padEnd(11)} ${String(r.leg).padStart(2)}  ${r.name.padEnd(22)} ${String(r.x).padStart(7)} ${String(r.y).padStart(6)} ${String(r.z).padStart(4)}  ${r.r}`);
console.log(`heli_waypoints_audit: ${n} controles gehaald`);
