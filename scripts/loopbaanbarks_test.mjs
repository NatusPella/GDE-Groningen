// #1389: barks per loopbaan en rang: volledig, droog, zonder herhaling of verboden woorden, en de keuzeregels.
//   node scripts/loopbaanbarks_test.mjs
import { VAK_IDS, MAX_NIVEAU } from '../game/js/loopbaan.js';
import { BARKS } from '../game/js/loopbaanbarks_data.js';
import { spreekBark, isGesproken, GESPROKEN_PER_SET, barkSet, kiesBark, barkMoment, barkNaKlus, nieuweBarkState, GEHEUGEN, MIN_TUSSENRUIMTE_S } from '../game/js/loopbaanbarks.js';

let bad = 0;
const check = (n, ok, info = '') => { if (!ok) { bad++; console.log('FAIL', n, info); } };

// Dekking: elk vak, elk niveau, 30 tot 60 zinnen.
check('alle vakken hebben een set', VAK_IDS.every((v) => BARKS[v]) && Object.keys(BARKS).length === VAK_IDS.length);
let totaal = 0;
const alle = [];
for (const v of VAK_IDS) for (let n = 1; n <= MAX_NIVEAU; n++) {
  const set = (BARKS[v] || {})[n] || [];
  totaal += set.length;
  check(`${v} niveau ${n}: 30 tot 60 zinnen`, set.length >= 30 && set.length <= 60, String(set.length));
  for (const s of set) alle.push({ v, n, s });
}

// Vorm van elke zin.
const WINTER = /\b(sneeuw|sneeuwt|winter|vorst|vriest|bevroren|kerst|ijsbaan|schaatsen|schaats|natuurijs|glad ijs|ijzel)\b/i;
const MERKEN = /\b(ns|albert heijn|jumbo|lidl|aldi|google|facebook|whatsapp|instagram|tiktok|netflix|spotify|amazon|coca|mcdonald|kfc|volkswagen|bmw|audi|mercedes|toyota|ikea|bol\.com|uber|tesla|shell|polygoon)\b/i;
const GRO = /\b(mien|nait|moar|kiek|joe|doar|hoes|wicht|oet|veur|zain|dij|lopst|rieden|bie mie)\b/i;
const FRIES = /\b(heit|mem|dêr|hoe giet|moai|frysk|ik bin fan)\b/i;
let fout = 0;
for (const { v, n, s } of alle) {
  const w = s.split(/\s+/).length;
  const reden = w < 3 || w > 12 ? 'woorden' : s.length > 80 ? 'lengte' : !/[.!?]$/.test(s) ? 'leesteken' : /["'()\d]/.test(s) ? 'tekens' : WINTER.test(s) ? 'winter' : MERKEN.test(s) ? 'merk' : GRO.test(s) ? 'gronings' : FRIES.test(s) ? 'fries' : null;
  if (reden) { fout++; if (fout < 8) console.log('  ', reden, v, n, s); }
}
check('elke zin voldoet aan de vorm (3 tot 12 woorden, max 80 tekens, geen winter, merk of dialect)', fout === 0, `${fout} afwijkend`);

// Geen herhaling: elke zin uniek, geen tic die zich meer dan acht keer herhaalt.
const uniek = new Set(alle.map((x) => x.s.toLowerCase()));
check('elke zin is uniek', uniek.size === alle.length, `${alle.length - uniek.size} dubbel`);
const eerste = {};
for (const { s } of alle) { const w = s.split(/\s+/)[0].toLowerCase(); eerste[w] = (eerste[w] || 0) + 1; }
const TICS = ['nou', 'tja', 'kijk', 'zo', 'eerlijk', 'tenminste', 'weer', 'haha', 'oeps', 'jemig', 'goh', 'ach'];
for (const t of TICS) check(`tic "${t}" als eerste woord hooguit acht keer`, (eerste[t] || 0) <= 8, String(eerste[t]));
// een gedeeld bijna-begin van meer dan acht regels (de eerste vier woorden) is een herhalende grap
const begin = {};
for (const { s } of alle) { const k = s.split(/\s+/).slice(0, 4).join(' ').toLowerCase(); begin[k] = (begin[k] || 0) + 1; }
const herhaald = Object.entries(begin).filter(([, c]) => c > 8);
check('geen beginformule van meer dan acht zinnen', herhaald.length === 0, JSON.stringify(herhaald.slice(0, 3)));

// De keuze: geen herhaling binnen het geheugen, elke zin komt aan bod, onbekend vak geeft niets.
{
  const st = nieuweBarkState();
  const gezien = [];
  let r = 0;
  const rnd = () => { r = (r * 7919 + 0.137) % 1; return r; };
  for (let i = 0; i < 200; i++) gezien.push(kiesBark(st, 'trein', 3, rnd));
  let nabij = 0;
  for (let i = 0; i < gezien.length; i++) for (let j = Math.max(0, i - GEHEUGEN); j < i; j++) if (gezien[i] === gezien[j]) nabij++;
  check('geen zin binnen de laatste twaalf opnieuw', nabij === 0, String(nabij));
  check('na tweehonderd keer zijn er veel verschillende zinnen gebruikt', new Set(gezien).size >= 25, String(new Set(gezien).size));
  check('alles komt uit de set van dat vak en niveau', gezien.every((s) => barkSet('trein', 3).includes(s)));
  check('onbekend vak geeft geen zin', kiesBark(nieuweBarkState(), 'bestaatniet', 2) === null);
  check('niveau buiten bereik valt terug op 1 tot en met 6', kiesBark(nieuweBarkState(), 'bus', 99) !== null && kiesBark(nieuweBarkState(), 'bus', 0) !== null && barkSet('bus', 99) === BARKS.bus[6]);
  check('kiesBark verdraagt een NaN uit rnd', typeof kiesBark(nieuweBarkState(), 'bus', 2, () => NaN) === 'string');
}

// De stem: alle zinnen per set zijn ingesproken; met een testclip in de lookup wordt hij afgespeeld, anders blijft het stil.
{
  const gespeeld = [];
  const speel = (src, dur, kl) => gespeeld.push({ src, dur, kl });
  const zin = barkSet('bus', 4)[0], stil = 'Een zin die in geen enkele set staat.';
  check('de eerste zin is ingesproken, een zin buiten de set niet', isGesproken('bus', 4, zin) && !isGesproken('bus', 4, stil));
  check('met een testclip speelt de stem af (Tammo)', spreekBark({ anita: false, vak: 'bus', niveau: 4, tekst: zin, lookup: (wie, t) => (wie === 'Tammo' && t === zin ? { src: 'testclip.mp3', dur: 1.5 } : null), speel }) && gespeeld.length === 1 && gespeeld[0].src === 'testclip.mp3' && gespeeld[0].kl === 'react');
  check('Tessa vraagt de opname van Anita', spreekBark({ anita: true, vak: 'bus', niveau: 4, tekst: zin, lookup: (wie) => (wie === 'Anita' ? { src: 'a.mp3', dur: 1 } : null), speel }) && gespeeld.length === 2);
  check('zonder opname in de manifest blijft het stil', spreekBark({ anita: false, vak: 'bus', niveau: 4, tekst: zin, lookup: () => null, speel }) === false && gespeeld.length === 2);
  check('een niet-ingesproken zin vraagt niets op', spreekBark({ anita: false, vak: 'bus', niveau: 4, tekst: stil, lookup: () => { throw new Error('niet vragen'); }, speel }) === false);
  check('ontbrekende afhankelijkheden zijn stil', spreekBark({ anita: false, vak: 'bus', niveau: 4, tekst: zin }) === false);
}


// Na de TTS-ronde: heeft een ingesproken zin een opname, dan hebben ze er allemaal een (voor Tammo en voor Anita).
{
  const fs = await import('node:fs');
  const man = JSON.parse(fs.readFileSync(new URL('../game/audio/voicelines/lines/manifest.json', import.meta.url), 'utf8'));
  const wacht = new Set(JSON.parse(fs.readFileSync(new URL('./voice_wacht.json', import.meta.url), 'utf8')).keys); // wachten op de volgende TTS-ronde (#735)
  for (const wie of ['Tammo', 'Anita']) {
    let heeft = 0, mist = 0;
    for (const v of VAK_IDS) for (let n = 1; n <= MAX_NIVEAU; n++) for (const z of barkSet(v, n).slice(0, GESPROKEN_PER_SET)) { if (man[`${wie}|${z}`]) heeft++; else if (!wacht.has(`${wie}|${z}`)) mist++; }
    check(`${wie}: de ingesproken loopbaanzinnen zijn allemaal opgenomen of nog geen enkele (${heeft} van ${heeft + mist})`, heeft === 0 || mist === 0, `${mist} ontbreken`);
    if (heeft) check(`${wie}: de opnamebestanden bestaan`, VAK_IDS.every((v) => [1, 2, 3, 4, 5, 6].every((n) => barkSet(v, n).slice(0, GESPROKEN_PER_SET).every((z) => !man[`${wie}|${z}`] || fs.existsSync(new URL('../game/audio/voicelines/lines/' + man[`${wie}|${z}`].src, import.meta.url))))));
  }
}

// Het moment: kans, tussenruimte, niet tijdens een film.
{
  const st = nieuweBarkState();
  check('eerste keer met geluk: een zin', typeof barkNaKlus(st, 'golf', 2, 100, { rnd: () => 0 }) === 'string');
  check('binnen de tussenruimte geen zin', barkNaKlus(st, 'golf', 2, 100 + MIN_TUSSENRUIMTE_S - 1, { rnd: () => 0 }) === null);
  check('na de tussenruimte weer een zin', typeof barkNaKlus(st, 'golf', 2, 100 + MIN_TUSSENRUIMTE_S + 1, { rnd: () => 0 }) === 'string');
  check('geen zin tijdens een film', barkNaKlus(nieuweBarkState(), 'golf', 2, 500, { bezig: true, rnd: () => 0 }) === null);
  check('geen kans is geen zin', barkNaKlus(nieuweBarkState(), 'golf', 2, 500, { rnd: () => 0.99 }) === null);
  check('NaN-tijd is geen zin', barkMoment(nieuweBarkState(), NaN, { rnd: () => 0 }) === false);
}


// Aangesloten op loopbaanTel (loopbaanlive.js): een klus kan een kaartje met de zin van het juiste vak en niveau geven.
{
  const Live = await import('../game/js/loopbaanlive.js');
  const L = await import('../game/js/loopbaan.js');
  const p = L.nieuwProfiel();
  p.vakken.bus.xp = 300; // niveau 4
  Live.zetProfielVoorTest(p, null);
  const meldingen = [];
  const w = { time: 1000, paused: false, money: 0, addMessage: (t, d, o) => meldingen.push({ t, o }) };
  const echt = Math.random; Math.random = () => 0;
  try {
    Live.loopbaanTel(w, 'bus', { n: 1, xp: 1 });
    const bark = meldingen.find((m) => m.o && m.o.key === 'loopbaan-bark');
    check('een klus geeft een barkkaartje', !!bark, JSON.stringify(meldingen));
    check('de zin hoort bij bus niveau 4 en heeft een sprekernaam', bark && /^(Tammo|Tessa): /.test(bark.t) && barkSet('bus', 4).includes(bark.t.replace(/^(Tammo|Tessa): /, '')), bark && bark.t);
    const n0 = meldingen.length; w.time += 5;
    Live.loopbaanTel(w, 'bus', { n: 1, xp: 1 });
    check('vlak daarna geen tweede bark', meldingen.slice(n0).every((m) => !m.o || m.o.key !== 'loopbaan-bark'));
  } finally { Math.random = echt; Live.zetProfielVoorTest(null, null); }
}

console.log(bad ? `${bad} mislukt` : `loopbaanbarks_test: alles goed (${totaal} zinnen in ${VAK_IDS.length * MAX_NIVEAU} sets)`);
process.exit(bad ? 1 : 0);
