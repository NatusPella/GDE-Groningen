// Samen spelen, meerkeuze in een bijbaan (G17, #1460): wie J zei stemt mee over het antwoord, met de stemregel van de verhaalkeuzes
// (#686, coopgroep.js stemKeuze). Deze test dekt de stap van de baan (bijbaanstem.js), wie meestemt (coopbijbaan.js bijbaanStemmers),
// de cijfertoetsen van de gast zonder scène (coopgast.js keuzePaneel) en de bedrading in sidejob_keuze.js en coopnet.js.
//   node scripts/multiplayer_bijbaanstem_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { bijbaanStemStap, bijbaanStemStop, BIJBAAN_STEM_SEC } = await import('../game/js/bijbaanstem.js');
const { stemKeuzeBegin, stemKeuzeAntwoord, stemKeuzeTik } = await import('../game/js/coopgroep.js');
const { keuzePaneel, paneelToets, paneelEvent } = await import('../game/js/coopgast.js');
const B = await import('../game/js/coopbijbaan.js');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const input = (...keys) => { const s = new Set(keys); return { wasPressed: (k) => s.has(k), consume: (k) => s.delete(k), druk: (k) => s.add(k) }; };

// een gastheer met de echte stemregel en een gast (plek 1) die J zei
function host({ stemmers = [1] } = {}) {
  const log = { begin: null, stop: 0 };
  const w = {
    input: input(),
    coopBijbaanStemmers: () => stemmers,
    coopKeuzeBegin(opties, tekst, fallback, opts) { log.begin = { opties, tekst, fallback, opts }; this.st = stemKeuzeBegin(1, opties, [0, ...opts.slots], { fallback, tekst, sec: opts.sec }); return this.st; },
    coopKeuzeAntwoord(i) { return stemKeuzeAntwoord(this.st, 0, i); },
    coopKeuzeTik(dt) { return stemKeuzeTik(this.st, dt); },
    coopKeuzeStop() { log.stop++; this.st = null; return true; },
  };
  return { w, log, c: { world: w, data: {}, owner: 0 } };
}

// zonder meespelers: geen stemming, de toetsen blijven voor de baan
{
  const { w, c } = host({ stemmers: [] });
  w.input.druk('2');
  ok(bijbaanStemStap(c, 'r0', ['A', 'B'], 'Vraag?', 0.05).vote === false, 'alleen: geen stemming');
  ok(w.input.wasPressed('2'), 'de toets blijft voor de baan zelf');
}
// de eigen baan van een gast (owner >= 1): geen stemming met de toetsen van de host
{
  const { c } = host();
  c.owner = 2;
  ok(bijbaanStemStap(c, 'r0', ['A', 'B'], 'Vraag?', 0.05).vote === false, 'de baan van een gast: geen stemming');
}
// met een meespeler: één stemming per vraag, alleen voor wie J zei, met meer tijd
{
  const { w, log, c } = host();
  let r = bijbaanStemStap(c, 'r0', ['Formulier A', 'Formulier B', 'Formulier C'], 'Welk formulier?', 0.05);
  ok(r.vote === true && r.index === null, 'de stemming loopt');
  ok(log.begin.opts.slots.join() === '1' && log.begin.opts.sec === BIJBAAN_STEM_SEC && log.begin.tekst === 'Welk formulier?', 'alleen de deelnemers, met de vraag en BIJBAAN_STEM_SEC');
  w.input.druk('3');
  r = bijbaanStemStap(c, 'r0', ['Formulier A', 'Formulier B', 'Formulier C'], 'Welk formulier?', 0.05);
  ok(r.index === null && w.st.keuze[0] === 2, 'de eigenaar stemt met zijn eigen toets en wacht op de gast');
  stemKeuzeAntwoord(w.st, 1, 1); // de gast kiest B
  r = bijbaanStemStap(c, 'r0', ['Formulier A', 'Formulier B', 'Formulier C'], 'Welk formulier?', 0.05);
  ok(r.vote && r.index === 2, 'gelijkspel: de stem van wie de baan draait beslist');
  ok(c.data.stem === null, 'na de uitslag is de stemming klaar');
  // volgende vraag: een nieuwe stemming; de gast en een tweede gast winnen het samen
  const tweede = host({ stemmers: [1, 2] });
  bijbaanStemStap(tweede.c, 'r1', ['Ja', 'Nee'], 'Mag dat?', 0.05);
  tweede.w.input.druk('1'); bijbaanStemStap(tweede.c, 'r1', ['Ja', 'Nee'], 'Mag dat?', 0.05);
  stemKeuzeAntwoord(tweede.w.st, 1, 1); stemKeuzeAntwoord(tweede.w.st, 2, 1);
  ok(bijbaanStemStap(tweede.c, 'r1', ['Ja', 'Nee'], 'Mag dat?', 0.05).index === 1, 'de meerderheid wint, ook tegen wie de baan draait');
  // niemand antwoordt: na de tijd de standaard (de laatste optie), zoals bij een verhaalkeuze
  const stil = host();
  bijbaanStemStap(stil.c, 'r2', ['A', 'B'], 'Stil?', 0.05);
  ok(bijbaanStemStap(stil.c, 'r2', ['A', 'B'], 'Stil?', BIJBAAN_STEM_SEC + 1).index === 1, 'zonder stemmen na de tijd: de laatste optie');
  // weglopen of stoppen: de stemming vervalt
  const weg = host();
  bijbaanStemStap(weg.c, 'r3', ['A', 'B'], 'Weg?', 0.05);
  bijbaanStemStop(weg.c);
  ok(weg.log.stop === 1 && weg.c.data.stem === null && weg.c.data.stemRonde === null, 'stoppen sluit de stemming en een terugkeer opent een nieuwe');
}

// de gast: zijn cijfertoetsen worden een stem, ook zonder scène; na zijn stem, de uitslag of de wachttijd zijn ze weer vrij
{
  const keuze = { id: 7, opties: ['A', 'B', 'C'], eigen: null, uitslag: null, tot: 30 };
  const p = keuzePaneel(keuze, 10);
  ok(p && p.toetsen.join() === '1,2,3', 'een paneel met de cijfers van de opties');
  const ev = paneelEvent(paneelToets(input('2'), p), p);
  ok(ev && ev.k === 'paneel' && ev.a === '2', 'de toets gaat als paneel-bericht naar de gastheer');
  ok(keuzePaneel({ ...keuze, eigen: 1 }, 10) === null, 'na zijn stem: de toetsen zijn weer vrij');
  ok(keuzePaneel({ ...keuze, uitslag: 0 }, 10) === null, 'na de uitslag: vrij');
  ok(keuzePaneel(keuze, 31) === null, 'een stemming zonder uitslag houdt de toetsen niet vast');
  ok(keuzePaneel(null) === null, 'geen stemming: geen paneel');
}

// wie stemt mee: de verbonden gasten die J zeiden, niet de eigenaar en niet wie N zei of weg is
{
  const n0 = { role: 'host', hub: { roster: { spelers: [{ slot: 0 }, { slot: 1 }, { slot: 2 }, { slot: 3, verbinding: 'lost' }] } } };
  const world = { coopNet: n0 };
  const st = B.bijbaanStaat(n0, 0);
  B.beginBijbaan(st, 'loket', 'Het Loket', [1, 2, 3], null, 'Tammo');
  B.antwoordBijbaan(st, 1, true); B.antwoordBijbaan(st, 2, false); B.antwoordBijbaan(st, 3, true);
  ok(B.bijbaanStemmers(world, 0).join() === '1', 'J gezegd en verbonden: plek 1; N (2) en weg (3) niet');
  ok(B.bijbaanStemmers({ coopNet: { ...n0, role: 'client' } }, 0).length === 0, 'een gast telt geen stemmers');
}

// bedrading
const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
const keuze = lees('sidejob_keuze.js'), net = lees('coopnet.js'), lokaal = lees('coopgastlokaal.js');
ok(/bijbaanStemStap\(c, `\$\{c\.round\}\|\$\{d\.qi\}`/.test(keuze) && (keuze.match(/bijbaanStemStop\(c\)/g) || []).length >= 3, 'de kantoorklussen stemmen per vraag en sluiten bij weglopen, Backspace en stoppen');
ok(/coopKeuzeBegin = \(opties, tekst, fallback = -1, opts = null\)/.test(net) && /opts\.slots/.test(net), 'coopnet: de stemming kan op de deelnemers van een baan');
ok(/coopBijbaanStemmers = \(owner\) => bijbaanStemmers\(world, owner\)/.test(net), 'coopnet: de haak voor de stemmers');
ok(/keuzePaneel\(world\.coopKeuze/.test(lokaal), 'de gastlus leest de cijfertoetsen ook zonder scène');

console.log(`multiplayer_bijbaanstem_test: ${n}/${n} ok`);
