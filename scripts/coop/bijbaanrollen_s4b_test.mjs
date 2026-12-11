// Kwaliteitsronde 0.70, S4b (#1481): de rollen van een meespeler bij de rest van de rijdende en sjouwende bijbanen, met de pure regels
// die de baan zelf gebruikt: museumbus (rondleider), suikerbieten (bijrijder die meelaadt), zeeschip (uitkijk en bootsman), de eigen
// boerderij (bijrijder op de trekker, loonwerk), het taxibord voor de gast, en in de bron de haken van verhuizing, kantoorklussen,
// vismarktkoerier, lijn 3 en de lijndienst.
//   node scripts/coop/bijbaanrollen_s4b_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { startStadRonde, stapStadRonde, stadRondeResultaat, stadHulpRonde, stadHulpMogelijk, stadKentHulp, STAD_HULP_FOOI } from '../../game/js/stadmissies.js';
import { maakVaart, stapVaart, uitslagVan, bemanningHelpt, bemanningWaarom, BEMANNING, havenById, VAART } from '../../game/js/zeeschipvaart.js';
import { BOER_HULP, boerLoonwerk, boerHulpWaarom } from '../../game/js/bijbaanhulp.js';
import { taxiAan, taxiUit, taxiBordRekwisieten, TAXIBORD } from '../../game/js/taxibord.js';
import { REKW_SOORTEN, verzamelRekwisieten, codeerRekwisieten, leesRekwisieten } from '../../game/js/coopextra.js';
import { BIJBAAN_REGELS } from '../../game/js/coopbijbaan.js';

const bron = (p) => fs.readFileSync(new URL('../../game/js/' + p, import.meta.url), 'utf8');
let n = 0, fout = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fout++; console.log('FAIL', naam, '\n  ', e.message); } };

// ------------------------------------------------------------------ museumbus: de rondleider
t('museumbus: de rondleider helpt alleen bij een stop met een stilstaande bus; de foto is twee keer zo snel klaar en er komt een fooi bij', () => {
  assert.ok(stadKentHulp('museumbus') && stadKentHulp('suikerbieten'));
  assert.equal(stadKentHulp('oogtv'), true, 'sinds G11 heeft elke stadsrit een hulp');
  assert.equal(stadKentHulp('bestaatniet'), false, 'een onbekende rit heeft geen hulp');
  const zonder = startStadRonde('museumbus', 1), met = startStadRonde('museumbus', 1);
  assert.equal(stadHulpMogelijk(met, { speed: 5, doelDist: 2 }), false, 'rijdend: niet');
  assert.equal(stadHulpMogelijk(met, { speed: 0, doelDist: 40 }), false, 'ver van de stop: niet');
  const r = stadHulpRonde(met, { speed: 0, doelDist: 2 });
  assert.ok(r.ok && /rondleider/i.test(r.tekst));
  assert.equal(stadHulpRonde(met, { speed: 0, doelDist: 2 }).ok, false, 'één keer per stop');
  // stil bij de stop: zonder hulp 2 s, met hulp 1 s tot de foto
  let tz = 0, tm = 0;
  for (let k = 0; k < 40 && zonder.s.at < 1; k++) { stapStadRonde(zonder, { speed: 0, dist: 2 }, 0.1); tz += 0.1; }
  for (let k = 0; k < 40 && met.s.at < 1; k++) { stapStadRonde(met, { speed: 0, dist: 2 }, 0.1); tm += 0.1; }
  assert.ok(tm < tz * 0.7, `met hulp sneller (${tm.toFixed(1)} tegen ${tz.toFixed(1)} s)`);
  for (const x of [zonder, met]) for (let k = 0; k < 40 && !x.over; k++) stapStadRonde(x, { speed: 0, dist: 2 }, 0.1);
  assert.equal(stadRondeResultaat(met).tip - stadRondeResultaat(zonder).tip, STAD_HULP_FOOI, 'de fooi van de rondleider');
});

// ------------------------------------------------------------------ suikerbieten: meeladen en het zeil
t('suikerbieten: meeladen bij de hoop maakt de kar twee keer zo snel vol, het zeil houdt onderweg meer bieten op de kar', () => {
  const zonder = startStadRonde('suikerbieten', 1), met = startStadRonde('suikerbieten', 1);
  assert.ok(stadHulpRonde(met, { speed: 0, doelDist: 3 }).ok);
  let tz = 0, tm = 0;
  while (zonder.s.phase === 'laden' && tz < 20) { stapStadRonde(zonder, { speed: 0, dist: 2 }, 0.1); tz += 0.1; }
  while (met.s.phase === 'laden' && tm < 20) { stapStadRonde(met, { speed: 0, dist: 2 }, 0.1); tm += 0.1; }
  assert.ok(Math.abs(tm * 2 - tz) < 0.5, `twee keer zo snel (${tm.toFixed(1)} tegen ${tz.toFixed(1)} s)`);
  assert.equal(stadHulpRonde(met, { speed: 0, doelDist: 3 }).ok, false, 'na het laden niets meer te helpen');
  for (let k = 0; k < 30; k++) { stapStadRonde(zonder, { speed: 8, lat: 6, dist: 300 }, 0.1); stapStadRonde(met, { speed: 8, lat: 6, dist: 300 }, 0.1); }
  assert.ok(met.s.load > zonder.s.load, 'met het zeil rollen er minder bieten af');
});

// ------------------------------------------------------------------ zeeschip: uitkijk en bootsman
t('zeeschip: de uitkijk meldt de boei (ruimer keren), de bootsman legt de trossen klaar (korter aanleggen), elk een fooi', () => {
  const s = maakVaart('zeeschipwad', 1), h = havenById('zeeschipwad');
  assert.ok(bemanningWaarom(s, { x: h.kade.x, y: h.kade.y }), 'ver van de boei: nog niets te melden');
  const bijBoei = { x: h.boei.x + 55, y: h.boei.y, speed: 2 };
  assert.ok(bemanningHelpt(s, bijBoei).ok, 'uitkijk');
  assert.equal(bemanningHelpt(s, bijBoei).ok, false, 'één keer');
  const ev = stapVaart(s, bijBoei, 0.1);
  assert.ok(ev.some((e) => e.type === 'boei'), `na "boei vrij" telt de boei op ${BEMANNING.boeiR} m (anders ${VAART.boeiR} m)`);
  const kade = { x: h.kade.x + 55, y: h.kade.y, speed: 1.8 };
  assert.ok(bemanningWaarom(s, { ...kade, speed: 6 }), 'eerst vaart minderen');
  assert.ok(bemanningHelpt(s, kade).ok, 'bootsman');
  assert.ok(stapVaart(s, kade, 0.1).some((e) => e.type === 'klaar'), 'met de trossen klaar ligt het schip stil genoeg op 55 m en 1,8 m/s');
  const zonder = maakVaart('zeeschipwad', 1); zonder.fase = 'terug';
  assert.ok(!stapVaart(zonder, kade, 0.1).some((e) => e.type === 'klaar'), 'zonder bootsman nog niet');
  assert.equal(uitslagVan(s).tip, 30 + 2 * BEMANNING.fooi, 'schone vaart plus twee keer de fooi van de bemanning');
});

// ------------------------------------------------------------------ eigen boerderij: de bijrijder
t('boerderij: de bijrijder moet meerijden, helpt één keer per klus, en krijgt loonwerk naar hoe netjes de klus ging', () => {
  assert.ok(boerHulpWaarom({ soort: 'rijen', naast: 40 }), 'te ver van de trekker');
  assert.equal(boerHulpWaarom({ soort: 'rijen', naast: 3 }), null);
  assert.ok(boerHulpWaarom({ soort: 'rijen', naast: 3, bijgesteld: true }), 'één keer per klus');
  assert.equal(boerHulpWaarom({ soort: 'rit', laden: true, naast: 3 }), null);
  assert.ok(boerHulpWaarom({ soort: 'rit', laden: false, naast: 3 }), 'na het laden niets');
  assert.ok(boerLoonwerk('rijen', 1) > boerLoonwerk('rijen', 0.2), 'netjes werk betaalt meer');
  assert.equal(boerLoonwerk('rijen', 1), BOER_HULP.loon.rijen);
  assert.equal(boerLoonwerk('onzin', 1), 0);
  const src = bron('sidejob_boerderij.js');
  assert.match(src, /helperActie\(c, h\)/); assert.match(src, /coopBijbaanBeloning\('boerderij'/, 'het loonwerk gaat via de regel (alleen wie J zei)');
  assert.match(src, /help: !d\.bijgesteld/); assert.match(src, /d\.meeLaden = false; d\.bijgesteld = false/, 'de hulp geldt per klus');
});

// ------------------------------------------------------------------ taxibord voor de gast
t('taxibord: een lopende taxirit geeft een bord op het dak als rekwisiet; na de rit is het weg', () => {
  assert.ok(REKW_SOORTEN.includes('taxibord') && REKW_SOORTEN.length <= 32, 'soort op de draad (5 bits)');
  const c = { owner: 0, job: { id: 'taxi' }, vehicle: { x: 10, y: 20, angle: 0 } };
  taxiAan(c);
  const r = taxiBordRekwisieten();
  assert.equal(r.length, 1); assert.equal(r[0].soort, 'taxibord');
  assert.ok(Math.abs(r[0].x - (10 + TAXIBORD.voor)) < 1e-9 && r[0].z === TAXIBORD.hoogte);
  const g = { owner: 2, job: { id: 'taxinacht' }, vehicle: { x: 0, y: 0, angle: 1 } };
  taxiAan(g);
  const ids = taxiBordRekwisieten().map((x) => x.id);
  assert.equal(new Set(ids).size, 2, 'twee taxi\'s, twee ids');
  // over de draad: verzamelen bij de gast, coderen, lezen
  const lijst = verzamelRekwisieten([{ x: 5, y: 5 }], { taxibord: () => taxiBordRekwisieten() });
  assert.equal(lijst.length, 2);
  const terug = codeerRekwisieten(lijst).flatMap((b) => leesRekwisieten(b) || []);
  assert.equal(terug.filter((x) => x.soort === 'taxibord').length, 2, 'de gast leest twee taxiborden');
  assert.ok(terug.every((x) => Math.abs(x.z - TAXIBORD.hoogte) < 0.11), 'op dakhoogte');
  taxiUit(c); taxiUit(g);
  assert.equal(taxiBordRekwisieten().length, 0);
  c.ended = true; taxiAan(c); assert.equal(taxiBordRekwisieten().length, 0, 'een geëindigde rit valt vanzelf weg');
  assert.match(bron('coopbronnen.js'), /registreerRekwisieten\('taxibord'/);
  assert.match(bron('coopextra3d.js'), /taxibord\(\)/, 'de gast bouwt het bord');
  assert.match(bron('sidejob_taxi.js'), /taxiAan\(c\)/); assert.match(bron('sidejob_taxi.js'), /taxiUit\(c\)/);
  assert.match(bron('sidejob_rideworld.js'), /taxiAan\(c\)/); assert.match(bron('sidejob_rideworld.js'), /taxiUit\(c\)/);

});

// ------------------------------------------------------------------ de haken in de bron
t('de haken: tweede sjouwer, kantoorklussen bij de bezoeker, tweede vis-koerier, bus en lijn met coopSlots', () => {
  const vh = bron('sidejob_verhuizing.js');
  assert.match(vh, /helperActie\(c, h\)/, 'verhuizing: E van de tweede sjouwer');
  assert.match(vh, /updateGasten\(c\)/, 'wat de gast draagt volgt hem en gaat er vanzelf in');
  assert.match(vh, /x\.state === 'gast'/, 'wat de gast draagt telt bij "nog te gaan"');
  assert.match(vh, /help\b/, 'de baan zegt wanneer er iets te sjouwen is');
  assert.match(bron('sidejob_keuze.js'), /helperActie\(c, h\)[\s\S]{0,300}ARRIVE_R \+ 12/, 'kantoorklus: de helper staat bij de bezoeker');
  assert.match(bron('sidejob_pack.js'), /coopHelpers\(\)[\s\S]{0,200}goal\.x - h\.x/, 'vismarktkoerier: de tweede koerier telt bij het restaurant');
  assert.match(bron('sidejob_bus.js'), /coopSlots: aanBoordGasten\(c\.world, c\.vehicle\)/, 'lijn 3: loon voor wie aan boord zit');
  assert.match(bron('sidejob_lijn.js'), /coopSlots: bc \?/, 'lijndienst: loon voor wie aan boord meedeed');
  assert.match(bron('sidejob_lijn.js'), /lijnBasis\(e\.score, d\.ride\.table\)/, 'lijndienst: loon volgens lijnloon.js');
  assert.match(bron('sidejob_stad.js'), /helperActie: stadKentHulp\(id\)/);
  assert.match(bron('sidejob_zeeschip.js'), /bemanningHelpt/);
  for (const id of ['bus', 'lijn']) assert.equal(BIJBAAN_REGELS[id].betaaltZelf, true, id);
});

console.log(fout ? `bijbaanrollen_s4b_test: ${fout} van ${n} mislukt` : `bijbaanrollen_s4b_test: ${n}/${n} ok`);
process.exit(fout ? 1 : 0);
