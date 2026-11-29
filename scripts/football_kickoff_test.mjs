// De start van een voetbalwedstrijd (29-11): de stappenflow is kort, heeft geen dode einden, back en doorgaan werken overal, elk scherm blijft binnen zijn tekstlimiet,
// alles is met toetsenbord, controller en aanraking te bedienen, en het aftellen volgt de klok zonder dubbele sprongen.
//   node scripts/football_kickoff_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as F from '../game/js/footballkickoffflow.js';
import { schermHtml, hulpbalkHtml, aftelHtml } from '../game/js/footballkickoffui.js';
import { UITLEG } from '../game/js/voetbalstatus.js';
import { resolveAction } from '../game/js/hintregistry.js';
import { STIJLEN, FORMATEN, formationNames, TEAMS } from '../game/js/voetbalrules.js';
import { CAMERA_MODI } from '../game/js/voetbalregie.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (info !== '' ? ' (' + (typeof info === 'string' ? info : JSON.stringify(info)) + ')' : '')); } };

const voorkeuren = [];
for (const modus of ['vriendschappelijk', 'competitie']) for (const formaat of ['klein', 'groot']) for (const duur of ['kort', 'normaal']) for (const derby of [false, true]) {
  const f = modus === 'competitie' ? 'groot' : formaat;
  for (const stijl of STIJLEN) for (const vorming of formationNames(f)) voorkeuren.push({ modus, formaat, duur, derby, stijl, vorming });
}
const tvs = [{ camera: CAMERA_MODI[0], regels: { kaarten: true, blessures: true } }, { camera: CAMERA_MODI[CAMERA_MODI.length - 1], regels: { kaarten: false, blessures: false } }];
const ctx = { thuis: { naam: TEAMS[0].naam, kleur: '#2f9e5b' }, uit: { naam: TEAMS[1].naam, kleur: '#c0482b' }, ronde: null, moeilijkheid: 'standaard', record: null, tessa: null };

// ---------- 1. de flow: bereikbaarheid, geen dode einden, lengte ----------
const modelVan = (s, v, tv) => (s.stap === 'kaart' ? F.kaartModel(v, ctx) : s.stap === 'aanpassen' ? F.aanpasModel(v, tv) : s.stap === 'uitleg' ? F.uitlegKaartModel(UITLEG, s.uitlegAuto) : F.keuzeModel(s.stap, v, tv));
const sleutel = (s) => `${s.stap}|${s.terugNaar.join('>')}|${s.uitlegGezien}|${s.uitlegAuto}|${s.uit || ''}|${s.gewijzigd}`;
for (const gezien of [false, true]) {
  const v = voorkeuren[0], tv = tvs[0];
  const begin = F.nieuweFlow({ uitlegGezien: gezien });
  const diepte = new Map([[sleutel(begin), 0]]), staten = new Map([[sleutel(begin), begin]]), kanten = new Map();
  const rij = [begin];
  while (rij.length) {
    const s = rij.shift(), d = diepte.get(sleutel(s));
    if (s.uit) continue;
    const m = modelVan(s, v, tv);
    const acties = F.actiesVan(s.stap, m && m.opties ? m.opties.length : 0);
    kanten.set(sleutel(s), []);
    for (const a of acties) {
      const t = F.stap(s, a);
      ok(t !== s || a.t === 'kies', `${s.stap}: ${JSON.stringify(a)} doet iets`);
      kanten.get(sleutel(s)).push(sleutel(t));
      if (!diepte.has(sleutel(t))) { diepte.set(sleutel(t), d + 1); staten.set(sleutel(t), t); rij.push(t); }
    }
  }
  const eind = (uit) => [...staten.values()].filter((s) => s.uit === uit);
  ok(eind('start').length > 0 && eind('sluit').length > 0, `uitlegGezien=${gezien}: de aftrap en het sluiten zijn bereikbaar`);
  // elke toestand komt met de acties van zijn scherm weer bij een eind: geen dood eind (omgekeerde bereikbaarheid)
  const goed = new Set([...staten.keys()].filter((k) => staten.get(k).uit));
  for (let ronde = 0, nieuw = true; nieuw; ronde++) { nieuw = false; for (const [k, lijst] of kanten) if (!goed.has(k) && lijst.some((x) => goed.has(x))) { goed.add(k); nieuw = true; } }
  ok([...staten.keys()].every((k) => goed.has(k)), `uitlegGezien=${gezien}: elke toestand komt bij de aftrap of bij sluiten (geen dood eind)`);
  // de aftrap zonder iets aan te passen: hoogstens twee drukken (kaart, uitleg)
  const kortste = Math.min(...eind('start').filter((s) => !s.gewijzigd).map((s) => diepte.get(sleutel(s))));
  ok(kortste <= (gezien ? 1 : F.MAX_STAPPEN_ZONDER_AANPASSEN), `uitlegGezien=${gezien}: zonder aanpassen hoogstens ${gezien ? 1 : F.MAX_STAPPEN_ZONDER_AANPASSEN} drukken tot de aftrap`, kortste);
  ok(gezien ? kortste === 1 : kortste === 2, `uitlegGezien=${gezien}: de uitleg komt precies de eerste keer`, kortste);
  // met één aangepaste instelling: Aanpassen, de rij, de keuze, Klaar, en dan de gewone weg
  const metWijziging = Math.min(...eind('start').filter((s) => s.gewijzigd).map((s) => diepte.get(sleutel(s))));
  ok(metWijziging <= (gezien ? 1 : F.MAX_STAPPEN_ZONDER_AANPASSEN) + F.MAX_STAPPEN_PER_INSTELLING + 1, `uitlegGezien=${gezien}: met één wijziging hoogstens ${F.MAX_STAPPEN_PER_INSTELLING + 1} drukken extra`, metWijziging);
  // terug: uit elke toestand sluit je met hoogstens drie keer terug (aanpassen, rij, kaart)
  for (const s of staten.values()) {
    if (s.uit) continue;
    let t = s, k = 0;
    while (!t.uit && k < 10) { t = F.stap(t, { t: 'terug' }); k++; }
    ok(t.uit === 'sluit' && k <= 4, `${s.stap}: terug sluit binnen vier drukken`, k);
  }
  // doorgaan (ok) komt overal bij de aftrap uit zonder te blijven hangen
  for (const s of staten.values()) {
    if (s.uit || F.KEUZESCHERMEN.includes(s.stap)) continue;
    let t = s, k = 0;
    while (!t.uit && k < 12) { t = F.stap(t, { t: 'ok' }); k++; }
    ok(t.uit === 'start', `${s.stap}: herhaald ok bereikt de aftrap`, k);
  }
}
// de uitleg verschijnt maar één keer vanzelf: na de eerste keer is uitlegGezien gezet en vraagt een tweede start hem niet meer; via Uitleg altijd, en dan terug naar de kaart
let s = F.nieuweFlow({ uitlegGezien: false });
s = F.stap(s, { t: 'ok' });
ok(s.stap === 'uitleg' && s.uitlegAuto && s.uitlegGezien, 'de eerste Aftrap toont de uitleg en onthoudt dat');
s = F.stap(s, { t: 'ok' });
ok(s.uit === 'start', 'de uitleg gaat door naar de aftrap');
s = F.stap(F.nieuweFlow({ uitlegGezien: true }), { t: 'uitleg' });
ok(s.stap === 'uitleg' && !s.uitlegAuto, 'Uitleg op de kaart opent de uitleg altijd');
s = F.stap(s, { t: 'ok' });
ok(s.stap === 'kaart' && !s.uit, 'Begrepen brengt je terug op de kaart (niet naar de aftrap)');
ok(F.stap(F.nieuweFlow(), { t: 'bestaat-niet' }).stap === 'kaart', 'een onbekende actie verandert niets');
const klaar = F.stap(F.nieuweFlow({ uitlegGezien: true }), { t: 'ok' });
ok(F.stap(klaar, { t: 'terug' }) === klaar, 'na het einde doet niets meer iets');

// ---------- 2. tekstlengtes per scherm ----------
const L = F.LIMIETEN;
const kort = (t, max, wat) => ok(String(t).length > 0 && String(t).length <= max, `${wat} past (${String(t).length} <= ${max}): ${t}`);
const gezien = new Set();
for (const v of voorkeuren) for (const tv of tvs) {
  const sleutelV = JSON.stringify([v, tv]);
  const k = F.kaartModel(v, { ...ctx, ronde: v.modus === 'competitie' ? { nr: 5, van: 5 } : null, record: 'Record: 2 - 0 · goud', tessa: null });
  kort(k.titel, L.titel, 'kaarttitel'); kort(k.wat, L.regel, 'kaart wat'); kort(k.samenvatting, L.samenvatting, 'samenvatting');
  for (const r of k.regels) { kort(r.label, L.rij, 'kaartregel'); kort(r.waarde, L.rijWaarde, 'kaartregelwaarde'); }
  for (const b of k.knoppen) kort(b.label, L.knop, 'knop');
  ok(k.knoppen.filter((b) => b.primair).length === 1 && k.knoppen[0].primair && k.knoppen[0].label === 'Aftrap', 'de kaart heeft precies één hoofdknop, Aftrap, als eerste');
  ok(k.knoppen.some((b) => b.label === 'Terug'), 'de kaart heeft Terug');
  const a = F.aanpasModel(v, tv);
  ok(a.rijen.length === F.AANPASROWS.length, 'Aanpassen heeft alle rijen');
  for (const r of a.rijen) { kort(r.label, L.rij, 'aanpasrij'); kort(r.waarde, L.rijWaarde, 'aanpaswaarde'); }
  for (const naam of F.KEUZESCHERMEN) {
    const m = F.keuzeModel(naam, v, tv);
    const sl = naam + m.opties.map((o) => o.id).join(',');
    if (gezien.has(sl)) { /* zelfde tekst, al gemeten */ } else {
      gezien.add(sl);
      kort(m.titel, L.titel, `${naam} titel`); kort(m.vraag, L.vraag, `${naam} vraag`);
      for (const o of m.opties) { kort(o.label, L.optie, `${naam} optie`); if (o.uitleg) kort(o.uitleg, L.optieUitleg, `${naam} uitleg`); }
    }
    ok(m.opties.length >= 2 && m.opties.length <= 4, `${naam}: twee tot vier keuzes (de D-pad heeft er vier)`, m.opties.length);
    ok(m.opties.filter((o) => o.actief).length === 1, `${naam}: precies één keuze is de huidige`, sleutelV);
    // een keuze toepassen geeft een geldige voorkeur en laat het origineel ongemoeid
    for (const o of m.opties) {
      const voor = JSON.stringify([v, tv]);
      const r = F.pasKeuzeToe(naam, o.id, v, tv);
      ok(JSON.stringify([v, tv]) === voor, `${naam}/${o.id}: pasKeuzeToe verandert de invoer niet`);
      const f = r.v.modus === 'competitie' ? 'groot' : r.v.formaat;
      ok(formationNames(f).includes(r.v.vorming), `${naam}/${o.id}: de vorming past bij het formaat`, r.v);
      if (naam === 'soort') ok(!(r.v.modus === 'competitie' && r.v.formaat !== 'groot'), `soort/${o.id}: een competitie is altijd elf tegen elf`);
      const na = F.keuzeModel(naam, r.v, r.tv);
      ok(na.opties.find((x) => x.id === o.id).actief, `${naam}/${o.id}: na het kiezen is dit de huidige`, na.opties.map((x) => x.id + ':' + x.actief));
    }
  }
}
const kaartKort = F.kaartModel(voorkeuren[0], { ...ctx, tessa: 'Een regel van Tessa.' });
ok(kaartKort.notitie === 'Een regel van Tessa.', 'de Tessa-regel staat als notitie op de kaart');
for (const r of UITLEG) kort(r.tekst, L.uitlegRegel, 'uitlegregel');
ok(UITLEG.length <= 4, 'de uitleg heeft hoogstens vier regels');
const uk = F.uitlegKaartModel(UITLEG, true);
kort(uk.titel, L.titel, 'uitlegtitel'); kort(uk.vraag, L.vraag, 'uitlegvraag');
ok(uk.knoppen.length === 2 && uk.knoppen[0].primair, 'de automatische uitleg heeft Aftrap en Terug');
ok(F.uitlegKaartModel(UITLEG, false).knoppen.length === 1, 'de opgeroepen uitleg heeft alleen Begrepen');
// geen echte merken of clubs in de teksten van de flow
const alleTeksten = read('game/js/footballkickoffflow.js') + read('game/js/footballkickoffui.js');
ok(!/FC Groningen|Euroborg stadion|Ajax|Feyenoord|PSV|FIFA|UEFA/i.test(alleTeksten.replace(/Euroborg/g, '')), 'geen echte clubs of merken in de flowteksten');

// ---------- 3. toetsen, cursor en focusbaarheid (controller_nav-stijl) ----------
const v0 = voorkeuren[0], tv0 = tvs[0];
const alleSchermen = ['kaart', 'aanpassen', 'uitleg', ...F.KEUZESCHERMEN];
for (const naam of alleSchermen) {
  const s = { ...F.nieuweFlow({ uitlegGezien: false }), stap: naam, uitlegAuto: naam === 'uitleg' };
  const m = modelVan(s, v0, tv0);
  const lijst = F.cursorLijst(naam, m);
  ok(lijst.length >= 2 || naam === 'uitleg', `${naam}: de cursor heeft elementen`, lijst);
  ok(new Set(lijst).size === lijst.length, `${naam}: elke cursorplek komt één keer voor`);
  ok(lijst.every((id) => F.actieVan(id)), `${naam}: elk element doet iets`, lijst);
  const html = schermHtml(m, lijst[F.cursorStart(naam, m)]);
  const knoppen = [...html.matchAll(/<button type="button"[^>]*data-id="([^"]+)"/g)].map((x) => x[1]);
  ok(JSON.stringify(knoppen) === JSON.stringify(lijst), `${naam}: de knoppen staan in dezelfde volgorde als de cursor (DOM-volgorde = focusvolgorde)`, [knoppen, lijst]);
  ok((html.match(/aria-current="true"/g) || []).length === 1, `${naam}: precies één element heeft de cursor`);
  ok(!/tabindex="-1"|disabled/.test(html), `${naam}: geen knop buiten bereik van de focus`);
  ok(!/\{[A-Z0-9]+\}/.test(html.replace(/<[^>]+>/g, ' ')), `${naam}: geen ruwe toetsnamen in de tekst`);
  ok(/role="dialog"|data-stap=/.test(html), `${naam}: herkenbaar als scherm`);
  // een toets doet op elk scherm iets verstandigs of niets, nooit een fout
  for (const t of F.TOETSEN) { let r; try { r = F.toetsNaarActie(naam, m, 0, t); } catch (e) { r = 'fout'; } ok(r !== 'fout', `${naam}: toets ${t} geeft geen fout`); }
  // Backspace en Esc gaan overal terug; de cursor loopt rond (geen dode rand)
  ok(F.toetsNaarActie(naam, m, 0, 'backspace').actie.t === 'terug' && F.toetsNaarActie(naam, m, 0, 'escape').actie.t === 'terug', `${naam}: Backspace en Esc zijn terug`);
  ok(F.toetsNaarActie(naam, m, lijst.length - 1, 's').cursor === 0 && F.toetsNaarActie(naam, m, 0, 'w').cursor === lijst.length - 1, `${naam}: de cursor loopt rond`);
  // de hoofdactie (ok) op de cursor van het begin is bereikbaar met F, Spatie en Enter
  const okActies = ['f', ' ', 'enter'].map((t) => JSON.stringify(F.toetsNaarActie(naam, m, F.cursorStart(naam, m), t)));
  ok(new Set(okActies).size === 1 && okActies[0] !== 'null', `${naam}: F, Spatie en Enter doen hetzelfde`, okActies);
}
// de cijfers 1 tot 4 (de D-pad op een controller) kiezen op elk keuzescherm direct
for (const naam of F.KEUZESCHERMEN) {
  const m = F.keuzeModel(naam, v0, tv0);
  for (let i = 0; i < m.opties.length; i++) ok(F.toetsNaarActie(naam, m, 0, String(i + 1)).actie.id === i, `${naam}: ${i + 1} kiest keuze ${i + 1}`);
}
ok(F.toetsNaarActie('kaart', F.kaartModel(v0, ctx), 0, 'e').actie.t === 'uitleg' && F.toetsNaarActie('kaart', F.kaartModel(v0, ctx), 0, '?').actie.t === 'uitleg', 'E en ? roepen de uitleg op de kaart');
ok(F.toetsNaarActie('kaart', F.kaartModel(v0, ctx), 0, ' ').actie.t === 'ok', 'Spatie op de beginplek van de kaart is Aftrap');
// de begin-cursor van een keuzescherm staat op de huidige keuze
ok(F.cursorStart('stijl', F.keuzeModel('stijl', { ...v0, stijl: 'aanvallend' }, tv0)) === 2, 'de cursor begint op de huidige keuze');

// de hulpbalk volgt de hintregistry: elke knop heeft op toetsenbord en controller een eigen glyph (aanraken: de knoppen zelf)
for (const token of ['SPATIE', 'BACKSPACE', 'E']) {
  for (const dev of ['kb', 'pad']) {
    const r = resolveAction({ role: 'confirm', prio: 1, label: 'x', token }, dev, 'minigame', 'minigame');
    ok(r.kind === 'key' || r.kind === 'pad', `${token}/${dev}: een zichtbare knop in de keuzesituatie`, r);
  }
  const t = resolveAction({ role: 'confirm', prio: 1, label: 'x', token }, 'touch', 'minigame', 'menu');
  ok(['touch', 'tap'].includes(t.kind), `${token}/touch: de knoppen op het scherm zelf zijn de hint`, t);
}
for (const naam of alleSchermen) ok(/data-pad-ctx="minigame"/.test(hulpbalkHtml(naam)) && /BACKSPACE|hud-key|Terug/.test(hulpbalkHtml(naam)), `${naam}: de hulpbalk noemt Terug met de juiste situatie`);
ok(/data-pad-ctx="voetbal"/.test(schermHtml(F.uitlegKaartModel(UITLEG, true))), 'de uitleg toont de knoppen van de wedstrijd (voetbal), niet die van het keuzescherm');

// ---------- 4. het aftellen en overslaan ----------
const stand = (f, r, s) => F.startStand(f, r, s);
ok(stand('intro', 7.5, 0).soort === 'opstelling' && stand('intro', 3.01, 4).soort === 'opstelling', 'eerst de opstelling');
ok(stand('intro', 3.0, 4.5).getal === 3 && stand('intro', 2.4, 5).getal === 3 && stand('intro', 2.0, 5.5).getal === 2 && stand('intro', 1.5, 6).getal === 2 && stand('intro', 0.8, 6.7).getal === 1 && stand('intro', 0.01, 7.4).getal === 1, 'dan 3, 2, 1');
const getallen = []; for (let r = 3; r > 0; r -= 0.05) { const g = stand('intro', r, 5).getal; if (getallen[getallen.length - 1] !== g) getallen.push(g); }
ok(JSON.stringify(getallen) === '[3,2,1]', 'het aftellen loopt 3, 2, 1 zonder te springen', getallen);
ok(stand('aftrap', 0, 0.2).soort === 'aftrap' && stand('aftrap', 0, 1.2).soort === null && stand('spel', 0, 0).soort === null && stand('rust', 3, 1).soort === null, '"Aftrap!" kort in beeld, daarna niets; de rust heeft geen aftellen');
ok(aftelHtml(stand('intro', 2.5, 5)).includes('>3<') && aftelHtml(stand('aftrap', 0, 0)).includes('Aftrap!') && aftelHtml(stand('intro', 6, 1)) === '', 'het aftellen toont het getal, Aftrap! en bij de opstelling niets');
const alleGetallenNaar = (stand, ...r) => stand;
ok(F.springNaar('intro', 6, 0.2, 9) === null, 'de eerste 0,4 s van de opstelling telt niets');
ok(F.springNaar('intro', 6, 1, 9) === F.TEL_S, 'een druk op de opstelling springt naar het aftellen');
ok(F.springNaar('intro', 2.4, 5, 9) === 0.05, 'een druk op het aftellen springt naar de aftrap');
ok(F.springNaar('intro', 6, 1, 0.2) === null && F.springNaar('intro', 2.4, 5, 0.3) === null, 'een dubbele druk springt maar één keer');
ok(F.springNaar('intro', 0.04, 7, 9) === null && F.springNaar('spel', 3, 9, 9) === null && F.springNaar('intro', NaN, 9, 9) === null, 'geen sprong als er niets te springen valt');
// simuleer de hele introfase: een speler die drie keer drukt (dubbeltik daarbij) komt zonder te hangen bij de aftrap
{
  let rest = 7.5, sindsFase = 0, sindsSprong = 9, sprongen = 0;
  const druk = [1.0, 1.1, 2.0, 5.2];
  for (let t = 0; t < 8 && rest > 0.05; t += 0.05) {
    rest -= 0.05; sindsFase += 0.05; sindsSprong += 0.05;
    if (druk.some((d) => Math.abs(d - t) < 0.025)) { const nw = F.springNaar('intro', rest, sindsFase, sindsSprong); if (nw != null) { rest = Math.min(rest, nw); sindsSprong = 0; sprongen++; } }
  }
  ok(rest <= 0.05 && sprongen === 2, 'drie drukken (een dubbeltik erbij) geven twee sprongen: opstelling -> aftellen -> aftrap', { rest, sprongen });
}

// ---------- 5. de bedrading en de stijl ----------
const vb = read('game/js/voetbal.js'), css = read('game/js/footballkickoff.css'), idx = read('game/index.html');
ok(/maakStartUi\(/.test(vb) && /viaKaart: true/.test(vb) && /startStand\(/.test(vb) && /springNaar\(/.test(vb), 'voetbal.js start de flow en het aftellen');
ok(/toonStartkaart\(w, 'voetbal', \{ record: recText\(\) \}\)/.test(vb) && /!viaKaart/.test(vb), 'de oude startkaart komt niet over de opstelling als je via de kaart start');
ok(/footballkickoff.css/.test(idx), 'index.html laadt footballkickoff.css');
ok(!/#[0-9a-fA-F]{3,8}\b/.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), 'footballkickoff.css gebruikt geen kleur buiten de tokens');
ok(!/font-size:\s*\d+px/.test(css), 'footballkickoff.css gebruikt alleen tekstgroottes uit de tokens');
ok(/min-height: var\(--ds-hoogte-knop\)|ds-z-knop/.test(css + schermHtml(F.kaartModel(v0, ctx))), 'de knoppen zijn .ds-z-knop (minstens aanraakgrootte)');
ok(/@media \(max-width: 640px\)/.test(css) && /prefers-reduced-motion/.test(css), 'er is een kleine-schermen- en een rustige-beweging-regel');
ok(!/coop|Samen spelen|multiplayer/i.test(read('game/js/footballkickoffflow.js').replace(/\/\/[^\n]*/g, '')), 'de flow zelf kent geen netwerk: wat een gast ziet bepaalt voetbal.js');
ok(FORMATEN.klein.n === 5 && FORMATEN.groot.n === 11, 'de formaten zijn 5 en 11 tegen');

console.log(`${n} controles, ${fails} fout${fails === 1 ? '' : 'en'}`);
process.exit(fails ? 1 : 0);
