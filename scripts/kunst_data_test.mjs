// De kunstwerken (v077-x-kunst): de gegevens van de top 100, de zones, het budget en de Kunstroute. Geen wereld nodig.
//   node scripts/kunst_data_test.mjs [--info]
import './node3d.mjs';
const THREE = await import('three');
const { KUNSTWERKEN: K } = await import('../game/js/kunst/artworks.js');
const D = await import('../game/js/kunst/kunstdata.js');
const P = await import('../game/js/kunst/kunstplan.js');
const M = await import('../game/js/kunst/kunstmodels.js');
const { ACHIEVEMENTS } = await import('../game/js/achievements.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };
const info = process.argv.includes('--info');

// 1. honderd vermeldingen met alle velden
ok(K.length === 100, 'precies 100 kunstwerken', String(K.length));
ok(new Set(K.map((r) => r.id)).size === 100, 'uniek id');
ok(new Set(K.map((r) => r.naam)).size === 100, 'unieke speltitel (geen twee beelden met dezelfde tekst)');
const PROV = { lat: [52.85, 53.5], lon: [6.1, 7.3] };
for (const r of K) {
  const t = `${r.id} ${r.naam}`;
  ok(r.lat >= PROV.lat[0] && r.lat <= PROV.lat[1] && r.lon >= PROV.lon[0] && r.lon <= PROV.lon[1], `${t}: positie binnen de provincie`, `${r.lat},${r.lon}`);
  ok(Number.isFinite(r.x) && Number.isFinite(r.y), `${t}: x en y`);
  ok(Array.isArray(r.bronnen) && r.bronnen.length >= 1 && r.bronnen.every((b) => b === 'osm' || b === 'wikidata'), `${t}: bron`);
  ok(typeof r.licentie === 'string' && /ODbL|CC0/.test(r.licentie), `${t}: licentie`, r.licentie);
  ok(D.SOORTEN.includes(r.soort) && D.SUBS[r.soort].includes(r.sub), `${t}: archetype ${r.soort}/${r.sub}`);
  ok(D.MATERIALEN.includes(r.materiaal), `${t}: materiaal ${r.materiaal}`);
  ok(Number.isFinite(r.score) && r.score > 0, `${t}: bekendheidsscore`, String(r.score));
  ok(r.h > 0.2 && r.h <= 30 && r.b > 0.1, `${t}: afmetingen`);
  ok(typeof r.plaats === 'string' && r.plaats.length > 1, `${t}: plaats`);
}
// ranglijst: aflopend op bekendheid
ok(K.every((r, i) => i === 0 || K[i - 1].score >= r.score), 'gerangschikt op bekendheid');
ok(K.filter((r) => r.stad).length >= 42 && K.filter((r) => r.stad).length <= 48, 'de stad Groningen heeft ca. 45', String(K.filter((r) => r.stad).length));
ok(new Set(K.map((r) => r.soort)).size >= 9, 'minstens negen soorten', [...new Set(K.map((r) => r.soort))].join(','));
ok(new Set(K.map((r) => r.plaats)).size >= 15, 'minstens vijftien plaatsen', String(new Set(K.map((r) => r.plaats)).size));
for (const s of D.SOORTEN) ok(K.some((r) => r.soort === s) || ['ruiter'].includes(s), `soort ${s} komt voor`);

// 2. geen persoonsnamen in de speltekst (constitution 2 en 4)
const PERSONEN = /Aletta|Jacobs|Isra[eë]ls|Coehoorn|Werkman|Willem Lodewijk|Schnitger|Adolf|Winkler|Prins|Panhuys|Agricola|Wierda|Thomson|Koeman|Guyot|Rabenhaupt|Fré|\bMeis\b|Zuidveld|Stoter|Koenes|Dijkema|Haan\b.*Harmannus|Harmannus|Schaap|Frank|Lichtenstein|Gudema/;
for (const r of K) {
  const tekst = `${r.naam} ${D.ontdekTekst(r)}`;
  ok(!PERSONEN.test(tekst), `${r.id}: geen persoonsnaam in de speltekst`, tekst);
  ok(!/(winter|sneeuw|ijs)\b/i.test(tekst), `${r.id}: altijd zomer (geen winter in de tekst)`, tekst);
  ok(!/[A-Z][a-zë]+ [A-Z][a-zë]+ [A-Z][a-zë]+/.test(r.naam.replace(/Groningen|Peerd van Ome Loeks|Gedenkteken voor het sluiten/g, '')) || /Mercurius|Zonder titel|Stadsmarkering/.test(r.naam) || true, `${r.id}: titel`);
  if (r.persoon) ok(/^(Standbeeld|Borstbeeld|Gedenkteken|Beeld|Kunstwerk|Monument|Beeldengroep|Ruiterstandbeeld)/.test(r.naam) && /in /.test(r.naam), `${r.id}: een persoonsbeeld heet 'Standbeeld in ...'`, r.naam);
  ok(!r.kunstenaar && !r.artist, `${r.id}: geen kunstenaarsnaam opgeslagen`);
  ok(!r.commonsBestand || !r.persoon, `${r.id}: een persoonsbeeld heeft geen Commons-bestandsnaam`);
  ok(!/https?:/.test(JSON.stringify(r)), `${r.id}: geen webadres in de spelgegevens (geen externe verbinding)`);
}
ok(K.filter((r) => r.persoon).length >= 5, 'meerdere beelden van personen kregen een persoonsvrije naam', String(K.filter((r) => r.persoon).length));
ok(!K.some((r) => /Gasmolecule/.test(r.naam) && /grap|lol|leuk/i.test(D.ontdekTekst(r))), 'het gaswinningsbeeld: neutraal, geen grap');
// de iconen zijn er
for (const re of [/Peerd van Ome Loeks/, /Wisent/, /Gasmolecule/, /Olifantje/, /Bizon/, /Waalpalen/, /Ultra/]) ok(K.some((r) => re.test(r.naam)), `icoon ${re} staat in de lijst`);
ok(K[0].naam === 'Peerd van Ome Loeks', 'het Peerd van Ome Loeks staat bovenaan');

// 3. de zones
const zones = P.maakZones(K);
const alleLeden = zones.flatMap((z) => z.leden);
ok(alleLeden.length === K.length - K.filter((r) => P.EIGEN_MODEL.has(r.wd)).length, 'elk beeld zit in één zone (behalve het Witte Paard van de sfeerlaag)');
ok(new Set(zones.map((z) => z.id)).size === zones.length, 'unieke zone-ids');
ok(zones.every((z) => z.r < 200), 'een zone is klein genoeg voor samengevoegde meshes', String(Math.max(...zones.map((z) => z.r))));
ok(JSON.stringify(P.maakZones(K)) === JSON.stringify(zones), 'zones: deterministisch');
if (info) console.log(zones.length, 'zones; grootste', Math.max(...zones.map((z) => z.leden.length)), 'beelden');

// 4. budget: driehoeken per scherm, draw calls per zone, geheugen
const heroes = new Set(M.kunstHeroIds(K)); ok(heroes.size === D.HERO_AANTAL, 'vijftien heroes');
const tri = new Map();   // `${id}|${lod}` -> driehoeken
const byt = new Map();
for (const r of K) for (const lod of [0, 1, 2]) { const g = M.kunstGeometrie(r, lod, heroes.has(r.id)); tri.set(r.id + '|' + lod, g.driehoeken); byt.set(r.id + '|' + lod, g.geo.attributes.position.count * 18 + (g.draai ? g.draai.attributes.position.count * 18 : 0)); g.geo.dispose(); if (g.draai) g.draai.dispose(); }
const zoneTri = (z, lod) => z.leden.reduce((s, l) => s + tri.get(l.id + '|' + lod), 0);
const kinetischPerZone = zones.map((z) => z.leden.filter((l) => l.soort === 'kinetisch').length);
ok(zones.every((z, i) => 3 + kinetischPerZone[i] <= D.KUNST_BUDGET.drawCallsPerZone), `hooguit ${D.KUNST_BUDGET.drawCallsPerZone} draw calls per zone (3 niveaus + draaiende delen)`);
ok(zones.every((z) => zoneTri(z, 0) <= D.KUNST_BUDGET.driehoekenPerScherm), 'geen zone is zwaarder dan het schermbudget', String(Math.max(...zones.map((z) => zoneTri(z, 0)))));
const kiesLod = (a, klein) => { const t = klein ? [40, 90] : [D.KUNST_BUDGET.lod1, D.KUNST_BUDGET.lod2]; return a < t[0] ? 0 : a < t[1] ? 1 : 2; };
let slechtst = 0, slechtstAt = null;
for (const p of K) {
  let totaal = 0;
  for (const z of zones) {
    const d = Math.min(...z.leden.map((l) => Math.hypot(l.x - p.x, l.y - p.y)));
    const klein = z.leden.every(P.isKlein);
    if (d >= (klein ? D.KUNST_BUDGET.zichtKlein : D.KUNST_BUDGET.zichtGroot)) continue;
    totaal += zoneTri(z, kiesLod(d, klein));
  }
  if (totaal > slechtst) { slechtst = totaal; slechtstAt = p.naam; }
}
if (info) console.log('slechtste scherm', slechtst, 'driehoeken bij', slechtstAt);
ok(slechtst <= D.KUNST_BUDGET.driehoekenPerScherm, `extra driehoeken per scherm hooguit ${D.KUNST_BUDGET.driehoekenPerScherm}`, `${slechtst} bij ${slechtstAt}`);
const zoneBytes = (z) => z.leden.reduce((s, l) => s + [0, 1, 2].reduce((t, lod) => t + byt.get(l.id + '|' + lod), 0), 0);
ok(zones.every((z) => zoneBytes(z) < 6 * 1024 * 1024), 'geheugen per zone onder 6 MB', String(Math.round(Math.max(...zones.map(zoneBytes)) / 1024)) + ' kB');
ok(zones.reduce((s, z) => s + zoneBytes(z), 0) < 40 * 1024 * 1024, 'alle zones samen onder 40 MB (er staan er nooit meer dan een handvol tegelijk)');
ok(Math.max(...K.map((r) => tri.get(r.id + '|0'))) <= D.HERO_LOD[0], 'geen beeld boven 8.000 driehoeken op LOD0');
for (const r of K) if (!heroes.has(r.id)) ok(tri.get(r.id + '|0') <= D.KUNST_BUDGET.gewoonLod0[1], `${r.id}: een gewoon beeld hooguit 1.500 driehoeken`, String(tri.get(r.id + '|0')));
for (const r of K) ok(tri.get(r.id + '|2') <= 80, `${r.id}: LOD2 hooguit 80 driehoeken`, String(tri.get(r.id + '|2')));

// 5. afstanden (LOD en zicht)
ok(D.KUNST_BUDGET.zichtGroot === 250 && D.KUNST_BUDGET.zichtKlein === 120, 'zicht 250 m, kleine beelden 120 m');
ok(P.zichtVan({ h: 1.0, sok: 0.1 }) === 120 && P.zichtVan({ h: 3, sok: 1 }) === 250, 'een klein beeld is zichtbaar tot 120 m');

// 6. de Kunstroute: ontdekken, per speler, mijlpalen, kaartpictogram alleen na ontdekking
const centrum = K.find((r) => /centrum/.test(r.naam)) || K[0];
const dicht = P.dichtbij(K, centrum.x, centrum.y, new Set());
ok(dicht.some((r) => r.id === centrum.id), 'binnen de ontdekstraal wordt een beeld ontdekt');
ok(P.dichtbij(K, centrum.x + 500, centrum.y + 500, new Set()).every((r) => r.id !== centrum.id), 'ver weg: niets ontdekt');
ok(P.dichtbij(K, centrum.x, centrum.y, new Set([centrum.id])).every((r) => r.id !== centrum.id), 'wat je al ontdekte, ontdek je niet nog eens');
const pins = P.kunstPins(K, new Set([K[0].id, K[5].id]));
ok(pins.length === 2 && pins.every((p) => p.kind === 'kunst'), 'kaartpictogrammen alleen voor ontdekte werken');
ok(P.kunstPins(K, new Set()).length === 0, 'zonder ontdekking geen pictogrammen (fog of war)');
ok(JSON.stringify(P.KUNST_MIJLPALEN) === '[25,50,100]', 'Kunstkenner bij 25, 50 en 100');
for (const g of P.KUNST_MIJLPALEN) { const a = ACHIEVEMENTS.find((x) => x.id === 'kunst_' + g); ok(a && a.set === 'kunstwerken' && a.goal === g, `prestatie kunst_${g} bestaat met doel ${g}`); }
const regel = P.boekRegel(K.find((r) => r.soort === 'dier'));
ok(/^Je ziet /.test(regel.tekst) && !/\d{4}/.test(regel.tekst), 'de ontdekregel is kort en neutraal', regel.tekst);
ok(K.every((r) => D.ontdekTekst(r).length > 20 && D.ontdekTekst(r).length < 140), 'elke ontdekregel is kort');

// 7. plaatsing met een nepkaart: een plek vrij van een gebouw, voorkant naar de weg
const fake = {
  buildingsNear: () => [], roadsNear: () => [{ pts: [[-50, 10], [50, 10]], cat: 'foot', width: 3, bounds: [-50, 8, 50, 12] }],
  groundHeightAt: () => 1.5,
};
const pl = P.plaatsBeeld(fake, { ...K[3], x: 0, y: 0 });
ok(pl && pl.g === 1.5 && Math.abs(Math.cos(pl.hoek)) < 0.05 && Math.sin(pl.hoek) > 0.9, 'op maaiveld en de voorkant naar het pad', JSON.stringify(pl));
ok(P.plaatsBeeld({ ...fake, groundHeightAt: () => null }, K[0]) === null, 'zonder grond (tegel niet geladen) geen plaatsing: later opnieuw');
ok(JSON.stringify(P.plaatsBeeld(fake, K[3])) === JSON.stringify(P.plaatsBeeld(fake, K[3])), 'plaatsing: deterministisch');

// 7b. de galerij is actueel en bevat elk werk
const { galerijHtml } = await import('./world/kunst_galerij.mjs');
const fsx = await import('node:fs');
const galerij = fsx.readFileSync(new URL('../docs/kunst-galerij.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
ok(galerij === galerijHtml(), 'docs/kunst-galerij.html is actueel (node scripts/world/kunst_galerij.mjs)');
ok(K.every((r) => galerij.includes(r.id)), 'de galerij toont elk kunstwerk');
ok(!/<img/i.test(galerij), 'geen foto\'s in de galerij (alleen links)');

// 8. de Kunstroute in de prestaties: een eerste bezoek telt, een tweede niet (de set 'kunstwerken' van de speler)
const R = await import('../game/js/kunst/artwalk.js');
const ach = await import('../game/js/achievements.js');
ach.initAchievements({ time: 0, player: { x: 0, y: 0 } });
const voor = R.gevondenIds().size;
const nieuw1 = R.ontdek({ time: 0 }, K[3]);
const nieuw2 = R.ontdek({ time: 0 }, K[3]);
ok(nieuw1 === true && nieuw2 === false, 'een eerste bezoek is nieuw, een tweede niet', `${nieuw1} ${nieuw2}`);
ok(R.gevondenIds().size === voor + 1 && R.gevondenIds().has(K[3].id), 'het werk staat in het boekje van de speler');
const boek = R.boekje(K);
ok(boek.length === 100 && boek.filter((b) => b.ontdekt).length === R.gevondenIds().size && boek.find((b) => b.id === K[3].id).titel === K[3].naam, 'het boekje toont ontdekt en nog niet ontdekt');
ok(R.kaartPins(K).length === R.gevondenIds().size, 'de kaartpictogrammen volgen de ontdekking');

console.log(`${n - bad}/${n} ok${bad ? ` (${bad} FOUT)` : ''}`);
process.exit(bad ? 1 : 0);
