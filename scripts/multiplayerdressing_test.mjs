// Samen spelen (G46, #1499): de stadsdressing van wie het spel opende (citystate.js: posters, borden, kramen, bloembakken, buurtfeest)
// staat ook bij een gast, ook na later aansluiten. De gastheer stuurt een bitmasker (MISC_DRESSING in het EXTRA-bericht); de gast bouwt
// dezelfde props zelf (citydressing3d.js) uit die lijst en niet uit zijn eigen stand. Puur, geen opslag.
//   node scripts/multiplayerdressing_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const { WERELD_DRESSING, codeerDressing, leesDressing, telDressing } = await import('../game/js/multiplayerdressing.js');
const X = await import('../game/js/coopextra.js');
const { zichtbareDressing, VERANDERINGEN } = await import('../game/js/citystate.js');
const { dressingItem } = await import('../game/js/citydressing.js');

let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };

// een save waarin alles doorgevoerd is: de stad als na het hele verhaal
const alles = { v: 1, aangekondigd: {}, doorgevoerd: {} };
for (const v of VERANDERINGEN) { alles.aangekondigd[v.id] = 1; alles.doorgevoerd[v.id] = 2; }
const vol = zichtbareDressing(alles);
const wereldVol = vol.filter((d) => dressingItem(d));

// 1. de lijst van wereldveranderingen dekt precies wat citydressing3d bouwt
{
  ok(WERELD_DRESSING.length >= 10 && WERELD_DRESSING.length < 255, `een redelijk aantal wereldveranderingen: ${WERELD_DRESSING.length}`);
  ok(wereldVol.length > 0 && wereldVol.every((d) => WERELD_DRESSING.some((v) => v.id === d.id)), 'elke gebouwde dressing heeft een plek in het masker');
  ok(WERELD_DRESSING.every((v) => dressingItem({ id: v.id, soort: v.soort, ...v.dressing })), 'elke wereldverandering bouwt een prop (geen lege bit)');
  ok(telDressing(vol) === WERELD_DRESSING.length && telDressing([]) === 0 && telDressing(null) === 0, 'tellen');
}

// 2. coderen en lezen: dezelfde lijst, in dezelfde vorm als zichtbareDressing
{
  const b = codeerDressing(vol);
  ok(b.length === 1 + Math.ceil(WERELD_DRESSING.length / 8), `klein: ${b.length} bytes`);
  const terug = leesDressing(b);
  ok(JSON.stringify(terug) === JSON.stringify(vol.filter((d) => WERELD_DRESSING.some((v) => v.id === d.id))), 'terug gelezen, zelfde vorm en volgorde');
  const een = vol.filter((d) => d.id === 'poster_ontzet');
  const t1 = leesDressing(codeerDressing(een));
  ok(t1.length === 1 && t1[0].plek === 'grotemarkt' && t1[0].prop === 'poster' && t1[0].tekst, 'alleen de poster van het ontzet');
  ok(leesDressing(Uint8Array.of(0)).length === 0, 'het opruimstukje (n = 0): leeg');
  ok(leesDressing(new Uint8Array([16, 1])) === null && leesDressing(null) === null, 'een kapot stukje: null');
  // een nieuwere gastheer met meer veranderingen: wat de gast niet kent, slaat hij over
  const nieuw = new Uint8Array(1 + Math.ceil((WERELD_DRESSING.length + 3) / 8)); nieuw[0] = WERELD_DRESSING.length + 3; nieuw.fill(255, 1);
  ok(leesDressing(nieuw).length === WERELD_DRESSING.length, 'nieuwere gastheer: onbekende bits overgeslagen');
  ok(codeerDressing([{ id: 'zin_buschauffeurs' }, { id: 'thuis_2' }, { id: 'bestaat_niet' }]).slice(1).every((x) => x === 0), 'zinnen, thuis en onbekend gaan niet mee');
}

// 3. in het EXTRA-bericht van de gastheer, over de draad, bij de gast; later aansluiten; opruimen
{
  const bij = [{ x: 0, y: 0 }];
  const host = { time: 10, stadDressing: vol, props: [], peds: [] };
  const geheugen = X.nieuwGeheugen();
  const uit = X.verzamelExtra(host, bij, geheugen, {});
  const st = (uit.misc || []).find((s) => s.tag === X.MISC_DRESSING);
  ok(st && leesDressing(st.data).length === WERELD_DRESSING.length, 'de gastheer stuurt de dressing mee');
  const stand = X.nieuweStand();
  X.pasExtraToe(stand, X.leesExtra(X.codeerExtra(uit, bij[0])), 10);
  ok(X.standDressing(stand, 11).some((d) => d.id === 'kraam_soep_vismarkt'), 'de gast leest de soepkraam op de Vismarkt');
  ok(X.standDressing(stand, 30) === null, 'te oud: null (de gast houdt dan wat hij had)');
  // hetzelfde stukje komt niet elk bericht, wel ter controle elke MISC_EVERY s
  host.time = 10.2;
  ok(!(X.verzamelExtra(host, bij, geheugen, {}).misc || []).some((s) => s.tag === X.MISC_DRESSING), 'ongewijzigd: niet meteen opnieuw');
  host.time = 10 + X.MISC_EVERY + 0.1;
  ok((X.verzamelExtra(host, bij, geheugen, {}).misc || []).some((s) => s.tag === X.MISC_DRESSING), 'ter controle opnieuw (een verloren bericht herstelt)');
  // een gast die later aansluit (eigen, nieuw geheugen) krijgt hem in zijn eerste bericht
  host.time = 500;
  ok((X.verzamelExtra(host, bij, X.nieuwGeheugen(), {}).misc || []).some((s) => s.tag === X.MISC_DRESSING), 'later aansluiten: meteen in het eerste bericht');
  // een andere save bij de gastheer zonder dressing: een leeg stukje ruimt het bij de gast op
  host.time = 501; host.stadDressing = [];
  const leeg = (X.verzamelExtra(host, bij, geheugen, {}).misc || []).find((s) => s.tag === X.MISC_DRESSING);
  ok(leeg && leesDressing(leeg.data).length === 0, 'opruimen: een leeg stukje');
  host.time = 502;
  ok(!(X.verzamelExtra(host, bij, geheugen, {}).misc || []).some((s) => s.tag === X.MISC_DRESSING), 'leeg blijft stil (geen stukje per bericht)');
  ok(!(X.verzamelExtra({ time: 1, props: [], peds: [] }, bij, X.nieuwGeheugen(), {}).misc || []).some((s) => s.tag === X.MISC_DRESSING), 'zonder dressing: geen stukje');
}

// 4. de bedrading: de gast bouwt uit de lijst van de gastheer, niet uit zijn eigen stand; zijn gastlus draait het
{
  const d3 = fs.readFileSync(new URL('../game/js/citydressing3d.js', import.meta.url), 'utf8');
  const gl = fs.readFileSync(new URL('../game/js/coopgastlokaal.js', import.meta.url), 'utf8');
  ok(!/coopRole === 'client' \|\| perfOff/.test(d3), 'citydressing3d slaat een gast niet meer over');
  ok(/standDressing\(w\.coopExtra/.test(d3) && /const bron = dressingBron\(w\)/.test(d3), 'een gast leest de lijst van de gastheer');
  ok(/if \(l\) gastLijst = l;/.test(d3), 'een verloren bericht laat de props staan');
  ok(/updateCityDressing\(dt, world\)/.test(gl), 'de gastlus bouwt de dressing');
  const ce = fs.readFileSync(new URL('../game/js/coopextra.js', import.meta.url), 'utf8');
  const tags = [...ce.matchAll(/MISC_[A-Z0-9]+ = (\d+)/g)].map((m) => Number(m[1]));
  ok(tags.filter((t) => t === X.MISC_DRESSING).length === 1, 'MISC_DRESSING heeft een eigen tag');
}

console.log(`multiplayerdressing_test: ${n} controles ok`);
