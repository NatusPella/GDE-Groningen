// Pure test van inbreken (#1401, ADR 0068): scripts/inbraak_test.mjs. De regels staan in game/js/inbraakregels.js.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  hash01, bewonerVan, isNacht, schopKans, schopSlaagt, burenHoren, maakPick, pickTik, pickDruk, pickZone, PICK, maakBewoner, bewonerTik, bewonerNeer,
  BEL_S, REACTIE_S, buitVan, BUIT_MAX_PER_WONING, vrijePlekken, deurPrompt, INBRAAK_TEKST, LAWAAI, GEZOCHT_BIJ_BELLEN, politieTipOpAdres,
  SCHOON_FACTOR, isLawaaiKlap, isSchoneKlus, buitWaarde,
  TAS_CAP, maakTas, tasToevoegen, tasVeilig, tasVerloren, naklankUren, inNaklank,
} from '../game/js/inbraakregels.js';

// determinisme: dezelfde woning heeft altijd dezelfde bewoner en buit
assert.equal(hash01(5, 1), hash01(5, 1)); assert.notEqual(hash01(5, 1), hash01(6, 1));
for (const s of [1, 77, 1234567]) { assert.deepEqual(bewonerVan(s, 3), bewonerVan(s, 3)); assert.deepEqual(buitVan(s), buitVan(s)); }

// wie is thuis: 's nachts vaak en slapend, overdag zelden (steekproef over 4000 woningen)
const deel = (uur, f) => { let n = 0; for (let s = 1; s <= 4000; s++) if (f(bewonerVan(s * 7919, uur))) n++; return n / 4000; };
assert.ok(isNacht(2) && isNacht(23) && !isNacht(12));
const nachtThuis = deel(2, (b) => b.thuis), dagThuis = deel(12, (b) => b.thuis), avondThuis = deel(19, (b) => b.thuis);
assert.ok(nachtThuis > 0.82 && nachtThuis < 0.97, 'nacht thuis ' + nachtThuis);
assert.ok(dagThuis > 0.2 && dagThuis < 0.4, 'dag thuis ' + dagThuis);
assert.ok(avondThuis > dagThuis && avondThuis < nachtThuis, 'avond ertussen');
assert.ok(deel(2, (b) => b.slaapt) > 0.55, "'s nachts slaapt de meerderheid");
assert.ok(deel(12, (b) => b.slaapt) < 0.05, 'overdag slaapt bijna niemand');
assert.equal(bewonerVan(1, 12).fase === 'weg' || bewonerVan(1, 12).thuis, true);

// de ingang: een schop is nooit zeker bij de eerste, wel uiteindelijk; een schot hoort iedereen
assert.ok(schopKans(0) < 0.5 && schopKans(1) > schopKans(0) && schopKans(9) <= 0.9);
assert.equal(schopSlaagt(0, 0.99), false); assert.equal(schopSlaagt(5, 0.5), true);
assert.equal(burenHoren('schiet', 0.99), true); assert.equal(burenHoren('lockpick', 0), false); assert.equal(burenHoren('schop', 0.1), true); assert.equal(burenHoren('schop', 0.5), false);
assert.ok(LAWAAI.lockpick < LAWAAI.schop && LAWAAI.schop < LAWAAI.schot && LAWAAI.sluip < LAWAAI.loop, 'stil < schop < schot; sluipen < lopen');

// het lockpickspel: drie keer raak opent het slot, een misser zet een pen terug, vier missers breken de dietrich
const zetOpZone = (st) => { st.pos = pickZone(st).midden; };
let pk = maakPick(9);
for (let i = 0; i < PICK.pennen; i++) { zetOpZone(pk); assert.equal(pickDruk(pk), 'raak'); }
assert.ok(pk.klaar && pk.pen === PICK.pennen && pk.missers === 0, 'drie keer raak: open');
pk = maakPick(9); zetOpZone(pk); pickDruk(pk); pk.pos = (pickZone(pk).midden + 0.5) % 1; // pen 1 erin, dan ver ernaast
const mis = pickDruk(pk);
assert.equal(mis, 'mis'); assert.equal(pk.pen, 0, 'een misser zet een pen terug'); assert.equal(pk.missers, 1);
for (let i = 0; i < PICK.maxMissers; i++) { pk.pos = (pickZone(pk).midden + 0.5) % 1; pickDruk(pk); }
assert.ok(pk.kapot, 'te veel missers breken de dietrich'); assert.equal(pickDruk(pk), 'klaar');
pk = maakPick(3); const p0 = pk.pos; pickTik(pk, 0.2); assert.ok(pk.pos > p0, 'de tikker beweegt'); for (let i = 0; i < 500; i++) pickTik(pk, 0.1); assert.ok(pk.pos >= 0 && pk.pos <= 1, 'de tikker blijft op de balk');
for (const s of [1, 2, 3, 99]) { const z = maakPick(s).zones; assert.ok(z.every((c) => c > 0.1 && c < 0.9), 'de zones liggen binnen de balk'); }

// de bewoner: slapend wakker maken kost lawaai, sluipen niet; wakker en ziet je: belt na de reactietijd; neergeslagen: belt niet
let b = { ...maakBewoner(1, 12), fase: 'slaap', slaap: 0, thuis: true, slaapt: true };
let ev = [];
for (let i = 0; i < 600; i++) ev.push(...bewonerTik(b, { afstand: 4, beweegt: true, sluipt: true, zicht: false }, 0.1)); // 60 s sluipen op 4 m
assert.equal(b.fase, 'slaap', 'wie sluipt maakt een slapende bewoner niet wakker');
b = { ...maakBewoner(1, 12), fase: 'slaap', slaap: 0, thuis: true, slaapt: true };
for (let i = 0; i < 400; i++) { ev = bewonerTik(b, { afstand: 4, beweegt: true, sluipt: false, zicht: false }, 0.1); if (ev.includes('wakker')) break; }
assert.equal(b.fase, 'wakker', 'rennend en lopend naast zijn bed maakt hem uiteindelijk wakker');
b = { ...maakBewoner(1, 12), fase: 'slaap', slaap: 0 };
ev = bewonerTik(b, { lawaai: LAWAAI.schot, afstand: 3, zicht: false }, 0.1); assert.ok(ev.includes('wakker'), 'een schot in zijn huis maakt hem direct wakker');
b = { ...maakBewoner(1, 12), fase: 'slaap', slaap: 0 };
ev = bewonerTik(b, { lawaai: LAWAAI.lockpick, afstand: 3, zicht: false }, 0.1); assert.equal(b.fase, 'slaap', 'een stille dietrich maakt hem niet wakker');
ev = bewonerTik(b, { lawaai: LAWAAI.schop, afstand: 3, zicht: false }, 0.1); assert.ok(ev.includes('wakker') || b.slaap > 0.3, 'een schop op zijn deur schudt hem wakker of bijna');
b = { ...maakBewoner(1, 12), fase: 'slaap', slaap: 0 };
ev = bewonerTik(b, { lawaai: LAWAAI.schot, afstand: 40, zicht: false }, 0.1); assert.equal(b.fase, 'slaap', 'een schot ver weg maakt hem niet wakker');

// wakker + ziet je: belt na REACTIE_S, politie na BEL_S
b = { ...maakBewoner(4, 12), fase: 'wakker', thuis: true, slaapt: false };
let t = 0, log = [];
while (t < REACTIE_S + BEL_S + 2 && !log.includes('politie')) { log.push(...bewonerTik(b, { afstand: 5, zicht: true, beweegt: false, sluipt: true }, 0.1)); t += 0.1; }
assert.deepEqual(log.filter((e, i, a) => a.indexOf(e) === i), ['ziet', 'belt', 'politie'], 'ziet, belt, politie');
assert.ok(t > REACTIE_S + BEL_S - 0.3 && t < REACTIE_S + BEL_S + 0.4, 'de tijd tot het telefoontje klopt: ' + t);
assert.equal(GEZOCHT_BIJ_BELLEN, 3, 'een bewoner die belt geeft een hoog gezocht-niveau');
// neergeslagen tijdens het bellen: geen politie
b = { ...maakBewoner(4, 12), fase: 'wakker', thuis: true, slaapt: false }; log = [];
for (let i = 0; i < 25; i++) log.push(...bewonerTik(b, { afstand: 5, zicht: true }, 0.1));
assert.equal(b.fase, 'belt'); assert.ok(bewonerNeer(b), 'neergeslagen'); assert.equal(b.fase, 'neer');
for (let i = 0; i < 100; i++) log.push(...bewonerTik(b, { afstand: 5, zicht: true }, 0.1));
assert.ok(!log.includes('politie'), 'wie neerligt belt niet');
// te laat: al gebeld blijft gebeld
b = { ...maakBewoner(4, 12), fase: 'gebeld' }; assert.equal(bewonerNeer(b), false); assert.equal(b.fase, 'gebeld');
// niet in zicht (andere kamer, te ver): geen reactie
b = { ...maakBewoner(4, 12), fase: 'wakker', thuis: true, slaapt: false }; log = [];
for (let i = 0; i < 200; i++) log.push(...bewonerTik(b, { afstand: 30, zicht: true }, 0.1));
assert.deepEqual(log, [], 'te ver weg ziet hij niets');
for (let i = 0; i < 200; i++) log.push(...bewonerTik(b, { afstand: 3, zicht: false }, 0.1));
assert.deepEqual(log, [], 'zonder zicht ziet hij niets');
// niemand thuis: niets gebeurt
b = { ...maakBewoner(1, 12), fase: 'weg' }; assert.deepEqual(bewonerTik(b, { lawaai: 1, afstand: 1, zicht: true }, 1), []);

// de buit is klein, uit het zaad, binnen de grens
for (let s = 1; s <= 300; s++) {
  const buit = buitVan(s * 31);
  assert.ok(buit.length >= 3 && buit.length <= BUIT_MAX_PER_WONING);
  const som = buit.reduce((n, q) => n + q.waarde, 0);
  assert.ok(som > 0 && som <= 5 * 120, 'de buit blijft klein: ' + som);
  assert.ok(buit.every((q) => q.naam && q.waarde > 0));
}

// vrije plekken: op bereikbare vloer, ver genoeg uit elkaar, niet bij de deur
const nu = 12, nv = 10, free = new Uint8Array(nu * nv).fill(1), seen = new Uint8Array(nu * nv).fill(1);
free[5 * nu + 5] = 0; seen[0] = 0; // een obstakel en een onbereikbare cel
const grid = { free, nu, nv, H: { u0: 0, v0: 0, u1: 6, v1: 5 } }, reach = { seen };
let k = 0; const rnd = () => hash01(11, k++);
const plekken = vrijePlekken(grid, reach, 4, rnd, 0.5);
assert.equal(plekken.length, 4);
for (const q of plekken) { assert.ok(q.v >= 1.6, 'niet in de eerste 1,6 m'); assert.ok(!(Math.abs(q.u - 2.75) < 0.01 && Math.abs(q.v - 2.75) < 0.01), 'niet op het obstakel'); }
for (let i = 0; i < plekken.length; i++) for (let j = i + 1; j < plekken.length; j++) assert.ok(Math.hypot(plekken[i].u - plekken[j].u, plekken[i].v - plekken[j].v) >= 1.2);
assert.deepEqual(vrijePlekken(null, null, 3, rnd), []);

// de teksten: Nederlands, de gast krijgt geen knoppen
assert.match(deurPrompt({ heeftWapen: false }).sub, /E dietrich · F schoppen/); assert.doesNotMatch(deurPrompt({ heeftWapen: false }).sub, /schiet/);
assert.match(deurPrompt({ heeftWapen: true }).sub, /schiet op het slot/);
assert.doesNotMatch(deurPrompt({ gebroken: true }).sub, /dietrich/, 'audit 13-12: na een gebroken dietrich biedt de deur geen dietrich meer aan (E doet niets)'); assert.match(deurPrompt({ gebroken: true }).sub, /F schoppen/);
assert.match(deurPrompt({ pick: { kapot: true } }).sub, /^F schoppen/);
assert.match(INBRAAK_TEKST.buit('een horloge', 55), /€55/);
const woorden = JSON.stringify(INBRAAK_TEKST);
assert.doesNotMatch(woorden, /burglar|steal|police/i, 'alleen Nederlands');

// koppeling: de bronbestanden hangen aan elkaar
const bron = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
assert.match(bron('interiors.js'), /inbraakOpen\(ls\.b\)/, 'doorState krijgt de open woning mee');
assert.match(bron('interiors.js'), /inbraakTik\(w, ls, dt/, 'de tik loopt per pand');
assert.match(bron('interiors.js'), /hit\.s\.id === 'buit'/, 'de buit is een gebruiksplek');
assert.match(bron('wantedwhy.js'), /inbraakBewoner/); assert.match(bron('crime.js'), /inbraakLawaai/);
assert.doesNotMatch(bron('inbraak.js'), /gast\)? ?(=|:) ?true|alleen de host/i, 'elke speler kan inbreken');
assert.match(bron('inbraak.js'), /coopInbraakStuur/, 'een gast meldt zijn inbraak aan de host');
assert.match(bron('inbraak.js'), /legNeer\(w, h\.ped\)/, 'bij een gast ligt ook de figuur neer');
assert.match(bron('coopnet.js'), /'inbraak': \(world, body, van, n\) =>/, 'de host verwerkt het event');
assert.match(bron('coopextra.js'), /MISC_INBRAAK/, 'de open woningen gaan mee in het EXTRA-bericht');
assert.match(bron('inbraak.js'), /w\.wanted = Math\.max\(w\.wanted \|\| 0, GEZOCHT_BIJ_BELLEN\)/, 'het telefoontje zet het gezocht-niveau');
assert.match(bron('inbraak.js'), /deel\(w, 'politie'/, 'een gast krijgt zijn eigen niveau via de host');

// #1625: een schone klus betaalt de helft meer
assert.equal(SCHOON_FACTOR, 1.5);
assert.ok(isLawaaiKlap('schop') && isLawaaiKlap('schot') && isLawaaiKlap('slaan') && !isLawaaiKlap('lockpick') && !isLawaaiKlap('sluip'));
assert.ok(isSchoneKlus({ fase: 'slaap' }) && isSchoneKlus({ fase: 'weg' }));
assert.ok(!isSchoneKlus({ fase: 'wakker' }) && !isSchoneKlus({ fase: 'belt' }) && !isSchoneKlus({ fase: 'gebeld' }) && !isSchoneKlus({ fase: 'neer' }));
assert.ok(!isSchoneKlus({ fase: 'slaap', luid: true }) && !isSchoneKlus({ fase: 'weg', gezien: true }));
assert.equal(buitWaarde(40, false), 40); assert.equal(buitWaarde(40, true), 60); assert.equal(buitWaarde(NaN, true), 0);
{ const b = maakBewoner(11, 3); assert.ok(isSchoneKlus({ fase: b.fase })); bewonerTik(b, { lawaai: 1, afstand: 1 }, 0.5); assert.ok(!isSchoneKlus({ fase: b.fase }), 'een schot maakt de slaper wakker: niet meer schoon'); }
assert.ok(INBRAAK_TEKST.schoon('Horloge', 60).includes('de helft meer'));
{ const src = fs.readFileSync(new URL('../game/js/inbraak.js', import.meta.url), 'utf8'); assert.ok(src.includes('buitWaarde(item.waarde, schoon)') && src.includes('if (isLawaaiKlap(soort)) h.luid = true')); }
{ const w = fs.readFileSync(new URL('../game/js/world.js', import.meta.url), 'utf8'); assert.ok(/inbraken: 0, inbraakBuit: 0/.test(w), 'de inbraakstatistieken staan in STAT_DEFAULTS en overleven dus het laden'); }
console.log('inbraak_test: OK');

// #1648: dagquotum voor de buit: per speler en per speldag hoogstens BUIT_PER_DAG stukken, gemiddeld ruim onder de plafondnorm per speldag
{
  const { BUIT_PER_DAG } = await import('../game/js/inbraakregels.js');
  const { MONEY_NORM, GAME_DAY_HOURS } = await import('../game/js/moneynorm.js');
  let som = 0, n = 0;
  for (let s = 1; s <= 3000; s++) for (const it of buitVan(s * 104729)) { som += it.waarde; n++; }
  const perDagSchoon = BUIT_PER_DAG * (som / n) * SCHOON_FACTOR;
  assert.ok(perDagSchoon <= MONEY_NORM.cap * GAME_DAY_HOURS, `inbraak per speldag ${Math.round(perDagSchoon)} boven het plafond`);
  assert.ok(BUIT_PER_DAG >= 3 * 3 && BUIT_PER_DAG <= 15, 'ruim twee tot drie woningen per dag');
  assert.ok(INBRAAK_TEKST.opHoede.length > 10);
  const bron = fs.readFileSync(new URL('../game/js/inbraak.js', import.meta.url), 'utf8');
  assert.ok(/quotumNeem\('inbraakbuit', BUIT_PER_DAG\)/.test(bron), 'inbraakBuitNeem telt tegen het dagquotum');
  console.log('inbraak_test: dagquotum ok');
}

{
  // #1677: het telefoontje van de bewoner stuurt de politie naar het adres (world.policeTip, police.js)
  assert.deepEqual(politieTipOpAdres({ x: 12, y: -3 }, 41.5), { x: 12, y: -3, time: 41.5 }, 'tip met adres en tijd');
  assert.equal(politieTipOpAdres(null), null); assert.equal(politieTipOpAdres({ x: NaN, y: 1 }), null, 'een ongeldig adres geeft geen tip');
  assert.equal(politieTipOpAdres({ x: 1, y: 2 }, undefined).time, 0);
  const bron2 = fs.readFileSync(new URL('../game/js/inbraak.js', import.meta.url), 'utf8');
  assert.match(bron2, /w\.policeTip = politieTipOpAdres\(/, 'het telefoontje zet de tip op het adres');
  console.log('inbraak_test: politietip ok');
}

{
  // #1677: tas, terugweg en naklank
  const tas = maakTas();
  assert.equal(tasToevoegen(tas, { id: 'horloge', naam: 'een horloge', waarde: 40 }, true).item.waarde, 60);
  assert.equal(tasToevoegen(tas, { id: 'camera', naam: 'een camera', waarde: 30 }, false).item.waarde, 30);
  assert.equal(tas.totaal, 90);
  for (let i = tas.stukken.length; i < TAS_CAP; i++) assert.equal(tasToevoegen(tas, { id: 'x' + i, naam: 'iets', waarde: 10 }, false).ok, true);
  assert.deepEqual(tasToevoegen(tas, { id: 'extra', naam: 'te veel', waarde: 10 }, false), { ok: false, reden: 'vol' });
  const buit = tasVeilig(tas);
  assert.equal(buit.uitbetaling, 120);
  assert.equal(buit.aantal, TAS_CAP);
  assert.equal(buit.schoonAlles, false);
  assert.equal(tasVeilig(tas).uitbetaling, 0, 'dubbel veiligstellen betaalt niet opnieuw');

  const tas2 = maakTas();
  tasToevoegen(tas2, { id: 'ketting', naam: 'ketting', waarde: 50 }, true);
  assert.equal(tasVerloren(tas2), 75);
  assert.equal(tas2.stukken.length, 0);
  assert.equal(tas2.totaal, 0);

  assert.equal(naklankUren({ luid: false, gezien: false }), 24);
  assert.equal(naklankUren({ luid: true, gezien: false }), 48);
  assert.equal(naklankUren({ luid: false, gezien: true }), 48);
  assert.equal(inNaklank(48, 24), true);
  assert.equal(inNaklank(48, 48), false);
  console.log('inbraak_test: tas, terugweg en naklank ok');
}

// #1677: de tas, de terugweg en de naklank in het spel (inbraaktas.js).
{
  const { tasNeem, tasTik, opHoede, TERUG_M } = await import('../game/js/inbraaktas.js');
  const w = { money: 10, onRespawn: [], clock: 10, calendar: { day: 3 }, addMessage() {} };
  const huis = { seed: 7, x: 0, y: 0 };
  assert.ok(tasNeem(w, { id: 'a', naam: 'een klok', waarde: 40 }, false, huis).ok);
  assert.equal(w.money, 10, 'nog niet betaald');
  assert.equal(tasTik(w, { x: 5, y: 0 }), 0);
  w.wanted = 2; assert.equal(tasTik(w, { x: TERUG_M + 1, y: 0 }), 0, 'niet als je gezocht wordt'); w.wanted = 0;
  assert.equal(tasTik(w, { x: TERUG_M + 1, y: 0 }), 40);
  assert.equal(w.money, 50);
  assert.ok(opHoede(w, 7) && !opHoede(w, 8), 'naklank per woning');
  w.calendar.day = 6; assert.ok(!opHoede(w, 7));
  tasNeem(w, { id: 'b', naam: 'een lamp', waarde: 30 }, false, huis);
  for (const f of w.onRespawn) f(w, { busted: true });
  assert.equal(tasTik(w, { x: 500, y: 0 }), 0, 'opgepakt: de tas is weg');
  for (let i = 0; i < 5; i++) assert.ok(tasNeem(w, { id: 'c' + i, naam: 'x', waarde: 1 }, false, huis).ok);
  assert.equal(tasNeem(w, { id: 'z', naam: 'x', waarde: 1 }, false, huis).reden, 'vol');
  const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  assert.match(src('inbraak.js'), /tasNeem\(w, item/); assert.match(src('interiors.js'), /tasTik\(w, p\)/);
  console.log('inbraaktas: ok');
}
