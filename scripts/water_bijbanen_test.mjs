// Water-bijbanen (kwaliteitsronde 0.70, #1460): de rondvaartgids volgt de steiger, het loon van de ontspannen rondvaart, stoten bij
// pont, zeeschip en binnenvaart, de boeien van Lauwersoog en de HUD van de pont. Puur: geen wereld, geen DOM.
//   node scripts/water_bijbanen_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bootStoot, STOOT } from '../game/js/bootstoot.js';
import { HAVENS, VAART, havenById, boeiVan, maakVaart, doelVan, stapVaart, uitslagVan } from '../game/js/zeeschipvaart.js';
import { veerHudModel, watNu, STAPPEN, UITLEG } from '../game/js/veerstatus.js';

const bron = (f) => readFileSync(new URL(`../game/js/${f}`, import.meta.url), 'utf8');

// --- rondvaartgids: de tocht volgt de steiger, niet de reeks ------------------------------------
{
  const rv = bron('sidejob_rondvaart.js');
  assert.doesNotMatch(rv, /legBounds\(\s*c\.streak|const k = c\.streak/, 'de tocht komt niet meer uit de reeks');
  assert.match(rv, /d\.steiger = leg\.toJ; d\.richting = leg\.dir;/, 'na een tocht ligt de boot aan de volgende steiger');
  // pure nabouw van legVanaf (de module zelf trekt THREE en de wereld mee)
  const m = rv.match(/export function legVanaf\(j, dir = 1\) \{([\s\S]*?)\n\}/);
  assert.ok(m, 'legVanaf bestaat');
  const PIERS = [{ i: 0 }, { i: 34 }, { i: 55 }, { i: 99 }];
  const legVanaf = new Function('PIERS', `return function (j, dir = 1) {${m[1]}\n}`)(PIERS);
  let j = 0, dir = 1;
  const reis = [j];
  for (let k = 0; k < 7; k++) { const l = legVanaf(j, dir); assert.equal(l.from, PIERS[l.j]); assert.equal(l.to, PIERS[l.toJ]); j = l.toJ; dir = l.dir; reis.push(j); }
  assert.deepEqual(reis, [0, 1, 2, 3, 2, 1, 0, 1], 'heen en weer langs de steigers');
  // een mislukte of afgebroken tocht verandert de steiger niet: dezelfde tocht nog eens
  assert.deepEqual(legVanaf(2, -1).toJ, 1); assert.deepEqual(legVanaf(2, -1).toJ, 1);
  assert.equal(legVanaf(3, 1).toJ, 2, 'aan het eind keert de boot'); assert.equal(legVanaf(0, -1).toJ, 1);
  assert.equal(legVanaf(-4, 1).j, 0); assert.equal(legVanaf(40, 1).j, 3, 'buiten de lijst wordt geklemd');
}

// --- ontspannen rondvaart: een rustig rondje is een uitje met een echte fooi ----------------------
{
  const { tourLoon } = await import('../game/js/sidejob_rondvaarttour.js').catch(() => ({}));
  const tl = tourLoon || (() => {
    const m = bron('sidejob_rondvaarttour.js').match(/export function tourLoon\(pr\) \{([\s\S]*?)\n\}/);
    return new Function(`return function (pr) {${m[1]}\n}`)();
  })();
  const blij = tl({ joy: 100, told: 12 }), rustig = tl({ joy: 85, told: 12 }), matig = tl({ joy: 70, told: 12 }), bleek = tl({ joy: 30, told: 4 });
  assert.equal(blij.base, 36); assert.equal(blij.tip, 60); assert.equal(blij.flawless, true); assert.equal(blij.text, 'Applaus aan boord!');
  assert.equal(rustig.tip, 40); assert.equal(matig.tip, 15); assert.equal(matig.flawless, false); assert.equal(bleek.tip, 0);
  assert.ok(blij.base + blij.tip < 120, 'een uitje, geen bijbaan: onder het loon van een rondvaartgidstocht');
  assert.deepEqual(tl(null), { base: 30, tip: 0, flawless: false, text: 'De toeristen stappen wat bleekjes uit.' }, 'zonder stand geen fooi');
  assert.match(bron('sidejob_rondvaarttour.js'), /c\.complete\(tourLoon\(pr\)\)/, 'de baan betaalt via tourLoon');
}

// --- stoten: dezelfde regel als de rondvaartgids --------------------------------------------------
{
  const st = {};
  assert.equal(bootStoot(st, 3, 0), 0, 'eerste meting');
  assert.equal(bootStoot(st, 2.9, 0.1), 0, 'gewoon afremmen telt niet');
  assert.equal(bootStoot(st, 0.5, 0.2), 1, 'van 2,9 naar 0,5 m/s in één frame: een stoot');
  assert.equal(bootStoot(st, 3, 0.3), 0); assert.equal(bootStoot(st, -0.2, 0.4), 0, 'binnen de pauze telt hij niet dubbel');
  assert.equal(bootStoot(st, 2, 0.5 + STOOT.pauze), 0); assert.equal(bootStoot(st, -1, 0.6 + STOOT.pauze), 1, 'omkeren van de snelheid is een stoot');
  const los = { prev: 3 };
  assert.equal(bootStoot(los, 0, 5, false), 0, 'niet aan het roer: telt niet'); assert.equal(los.prev, null);
  assert.equal(bootStoot({ prev: 1.0 }, -1.0, 1), 0, 'langzaam varen: geen stoot');
  for (const f of ['sidejob_veer.js', 'sidejob_zeeschip.js', 'sidejob_binnenvaart.js']) {
    const s = bron(f);
    assert.match(s, /bootStoot\(/, `${f}: meet stoten`);
    assert.doesNotMatch(s, /bump: 0\b/, `${f}: geen vaste bump 0 meer`);
  }
  // het zeeschip: een stoot kost de fooi
  const s = maakVaart('zeeschipwad', 1);
  stapVaart(s, { x: 0, y: 0, speed: 0, bump: 1 }, 0.5);
  s.klaar = true;
  assert.equal(uitslagVan(s).flawless, false); assert.equal(uitslagVan(s).tip, 0);
}

// --- het zeeschip gaat niet altijd naar dezelfde boei ---------------------------------------------
{
  const h = havenById('zeeschipwad');
  assert.ok(h.boeien && h.boeien.length >= 1, 'Lauwersoog heeft meer boeien');
  const ronden = [0, 1, 2, 3].map((r) => doelVan(maakVaart('zeeschipwad', 1, r)));
  assert.equal(new Set(ronden.map((d) => `${d.x},${d.y}`)).size, 1 + h.boeien.length, 'elke ronde een andere boei, dan weer van voren');
  assert.deepEqual(boeiVan(h, 0), h.boei); assert.deepEqual(boeiVan(h, 3), h.boei);
  for (const b of [h.boei, ...h.boeien]) assert.ok(Math.hypot(b.x - h.kade.x, b.y - h.kade.y) > VAART.havenR, 'buiten de havenlimiet');
  const verder = maakVaart('zeeschipwad', 1, 2), eerste = maakVaart('zeeschipwad', 1, 0);
  assert.ok(verder.budget > eerste.budget, 'een verdere boei geeft extra tijd');
  assert.equal(eerste.budget, VAART.budget, 'de eerste boei: de oude tijd');
  const e = havenById('zeeschipeems');
  assert.deepEqual(doelVan(maakVaart('zeeschipeems', 1, 5)), { ...e.boei, label: 'de boei bij Eemshaven' }, 'de Eemshaven houdt zijn ene boei');
  assert.match(bron('sidejob_zeeschip.js'), /maakVaart\(haven\.id, c\.level, c\.round\)/);
  assert.equal(HAVENS.length, 2);
}

// --- de pont heeft een eigen strook ---------------------------------------------------------------
{
  assert.equal(veerHudModel(null), null); assert.equal(veerHudModel({}), null);
  const m = veerHudModel({ naar: 'de steiger Poelestraat', afstand: 182.4, haven: false, snelheid: 4, limiet: 2.5, tijd: 95.2, stoten: 0, uitleg: true });
  assert.deepEqual(m.stappen.map((s) => s.stand), ['nu', 'straks']); assert.equal(m.primair.waarde, '182 m');
  assert.deepEqual(m.cijfers.map((c) => [c.label, c.waarde]), [['Tijd over', '96 s'], ['Stoten', '0']]);
  assert.equal(m.nu, 'Vaar naar de steiger Poelestraat'); assert.equal(m.slecht, false); assert.equal(m.uitleg, UITLEG);
  const h = veerHudModel({ naar: 'de steiger Oosterhaven', afstand: 20, haven: true, snelheid: 3, limiet: 2.5, tijd: 10, stoten: 1 });
  assert.deepEqual(h.stappen.map((s) => s.stand), ['klaar', 'nu']); assert.equal(h.nu, 'In de haven stapvoets: gas eraf'); assert.equal(h.slecht, true);
  assert.equal(h.cijfers[0].staat, 'let-op'); assert.deepEqual(h.uitleg, []);
  assert.equal(watNu({ naar: 'X', haven: true, snelheid: 0.4, limiet: 2.5 }), 'Je ligt bij X');
  assert.equal(STAPPEN.length, 2);
  const veer = bron('sidejob_veer.js');
  assert.match(veer, /simHudTik\(0, veerHudModel\(/, 'de pont tekent zijn strook'); assert.match(veer, /if \(c\.owner\)/, 'niet voor de baan van een gast');
}
console.log('water_bijbanen_test ok');
