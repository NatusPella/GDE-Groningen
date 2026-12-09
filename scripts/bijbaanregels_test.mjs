// Tien nieuwe bijbanen (game/js/bijbaanregels.js, #192): elke baan haalt met goed spel een
// beloning, met slecht spel een mislukte ronde, is herhaalbaar met een seed en geeft geen NaN.
import { BIJBANEN, BIJBAAN_IDS, bijbaanById, startRonde, stapRonde, rondeResultaat } from '../game/js/bijbaanregels.js';
import { mulberry32 } from '../game/js/rng.js';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };

ok(BIJBANEN.length === 10 && new Set(BIJBAAN_IDS).size === 10, 'tien unieke banen');
const REGIOS = ['stad', 'hogeland', 'eemsdelta', 'wadden', 'westerkwartier', 'oldambt', 'veenkolonien'];
for (const b of BIJBANEN) {
  ok(REGIOS.includes(b.regio), 'regio', b.id);
  const txt = [b.naam, b.bedrijf, b.blurb, ...b.intro].join(' ');
  ok(b.intro.length >= 2 && b.blurb && b.bedrijf, 'tekst', b.id);
  ok(!/\b(uber|deliveroo|thuisbezorgd|flixbus|arriva|ns |connexxion|google|ikea|albert heijn)\b/i.test(txt), 'geen echte merken', b.id);
  ok(!/sneeuw|winter|vorst|bloed|dood|gewond|ziekenhuis/i.test(txt), 'zomer en geen leed', b.id);
  ok(!/de Grunn/.test(txt), 'Grunn', b.id);
}
ok(new Set(BIJBANEN.map((b) => b.bedrijf)).size === 10, 'tien eigen bedrijven');
ok(new Set(BIJBANEN.map((b) => b.regio)).size >= 6, 'spreiding over de streken');

// Een speler per baan: goed (rustig, op het doel af) en slecht (rijdt te hard, doet niks).
// `ctx` houdt bij waar het doel is: dist loopt af tot 0 en begint opnieuw bij een nieuw doel.
const GOOD = {
  fietssoep: (t, ctx) => ({ speed: 4, decel: 0.5, lat: 1, dist: ctx.near(3, 14) }),
  taxinacht: (t, ctx) => ({ speed: t < 60 ? 12 : 0.5, decel: 0.6, dist: t < 60 ? 400 - t * 6.5 : 3 }),
  veerdienst: (t) => ({ speed: t < 100 ? 2 : 0.3, harbour: true, dist: t < 100 ? 80 - t * 0.8 : 3 }),
  balenrit: (t) => ({ lat: 1.5, dist: t < 60 ? 100 - t : 2 }),
  kermisdraai: (t, ctx) => ({ act: ctx.pulse(t) }),
  berging: (t) => ({ speed: t < 5 ? 0.2 : t < 40 ? 8 : 0.5, dist: t < 5 ? 2 : t < 40 ? 80 : 3 }),
  strandpost: (t, ctx) => ({ act: !!ctx.activeNow, dist: ctx.activeNow ? 1 : 50 }),
  schoolrit: (t, ctx) => ({ speed: ctx.stopPhase(t) ? 0 : 9, decel: 0.5, dist: ctx.stopPhase(t) ? 1 : 60 }),
  melkrit: (t, ctx) => ({ speed: ctx.farmPhase(t) ? 0.2 : 10, dist: ctx.farmPhase(t) ? 1 : 100 }),
  brugdienst: (t, ctx) => ({ act: ctx.brug(t) }),
};
const BAD = {
  fietssoep: () => ({ speed: 9, decel: 6, lat: 7, dist: 50 }),
  taxinacht: () => ({ speed: 28, decel: 6, dist: 500 }),
  veerdienst: () => ({ speed: 6, harbour: true, dist: 60 }),
  balenrit: () => ({ lat: 9, dist: 500 }),
  kermisdraai: () => ({ act: true }),
  berging: () => ({ speed: 1, dist: 50 }),
  strandpost: () => ({ act: false, dist: 90 }),
  schoolrit: () => ({ speed: 25, decel: 6, dist: 80 }),
  melkrit: () => ({ speed: 12, dist: 200 }),
  brugdienst: () => ({ act: true }),
};

function ctxFor(r) {
  let nearT = 0, pulseT = 0, brugT = 0;
  return {
    near(every, hold) { nearT++; return nearT % (hold * 10) < 2 ? 1 : 50; },                 // af en toe bij een doel
    pulse(t) { pulseT++; return pulseT % 14 === 0; },                                         // om de 1,4 s
    get activeNow() { return !!r.s.active; },
    stopPhase(t) { return Math.round(t * 10) % 80 < 35; },                                      // 3,5 s stilstaan per 8 s (de kinderen stappen in: INSTAP_S)
    farmPhase(t) { return Math.round(t * 10) % 140 < 50; },                                     // 5 s pompen per 14 s (POMP_S)
    brug(t) { brugT++; return brugT % 300 === 0; },                                           // om de 30 s wisselen
  };
}

function speel(id, speler, seed, level, seconds = 400) {
  const r = startRonde(id, level, mulberry32(seed));
  const ctx = ctxFor(r);
  const log = [];
  for (let k = 0; k < seconds * 10 && !r.over; k++) {
    const t = k / 10;
    log.push(...stapRonde(r, speler[id](t, ctx), 0.1).map((e) => e.type));
  }
  return { r, log, res: rondeResultaat(r) };
}

for (const id of BIJBAAN_IDS) {
  ok(startRonde('xx') === null && bijbaanById('xx') === null, 'onbekende baan');
  const bad = speel(id, BAD, 3, 2);
  ok(bad.res.failed || bad.res.base + bad.res.tip < 40, 'slecht spel levert weinig of niets', `${id} ${JSON.stringify(bad.res)}`);
  ok(bad.res.base + bad.res.tip <= (bad.res.failed ? 0 : 40), 'slecht = geen volle beloning', id);
  const good = speel(id, GOOD, 3, 2);
  const again = speel(id, GOOD, 3, 2);
  ok(JSON.stringify(good.log) === JSON.stringify(again.log) && JSON.stringify(good.res) === JSON.stringify(again.res), 'zelfde seed, zelfde ronde', id);
  const nums = [good.res.base, good.res.tip, bad.res.base, bad.res.tip];
  ok(nums.every((v) => Number.isFinite(v) && v >= 0 && v < 1000), 'beloning netjes', `${id} ${nums}`);
  ok(good.r.over === 'done' && !good.res.failed, 'goed spel rondt af', `${id} over=${good.r.over} ${JSON.stringify(good.res)} ${good.log.slice(-4)}`);
  ok(good.res.base > 0 && good.res.text, 'goed spel verdient', id);
  ok(good.res.base + good.res.tip > bad.res.base + bad.res.tip, 'goed loont meer dan slecht', id);
  // niveau 1 tot 5: de ronde blijft geldig
  for (const lvl of [1, 3, 5]) {
    const r = startRonde(id, lvl, mulberry32(9));
    const nanFree = Object.values(r.s).every((v) => typeof v !== 'number' || Number.isFinite(v));
    ok(nanFree, 'beginstand zonder NaN', `${id} ${lvl}`);
  }
}
// hogere niveaus zijn merkbaar lastiger
ok(startRonde('fietssoep', 5).s.drops > startRonde('fietssoep', 1).s.drops, 'fietssoep: meer adressen op niveau 5');
ok(startRonde('balenrit', 5).s.limit < startRonde('balenrit', 1).s.limit, 'balenrit: strengere bochtlimiet');
ok(startRonde('schoolrit', 5).s.limit < startRonde('schoolrit', 1).s.limit, 'schoolrit: lagere limiet');
ok(startRonde('melkrit', 5).s.heat > startRonde('melkrit', 1).s.heat, 'melkrit: warmer');
// kwaliteitsronde 0.70: de melkrit is op elk niveau te halen met de tankwagen (max 24 m/s); stops van ~480 m over de weg, 8 s per halte
for (let lvl = 1; lvl <= 5; lvl++) {
  const m = startRonde('melkrit', lvl).s;
  const nodig = (v) => { let temp = 4; for (let at = 0; at <= m.farms; at++) temp += m.heat * (480 / v + 8) * (1 + Math.min(at, m.farms) * 0.2); return temp; };
  ok(nodig(16) < 12, 'melkrit niveau ' + lvl + ': te halen op 16 m/s (' + nodig(16).toFixed(1) + ' graden)');
  ok(nodig(4) >= 12 || lvl === 1, 'melkrit niveau ' + lvl + ': stapvoets lukt het niet (de klok telt)');
}
// Samen spelen (#1481): de hulp van een meespeler in de vier rijdende banen met een rol, via één ingang (hulpRonde)
{
  const { hulpRonde, hulpMogelijk, kentHulp, SPANBAND_S, INSTAP_S, POMP_S, HULP_FOOI } = await import('../game/js/bijbaanregels.js');
  ok(['balenrit', 'melkrit', 'schoolrit', 'berging'].every(kentHulp) && !kentHulp('taxinacht') && !kentHulp('fietssoep') && !kentHulp('xx'), 'vier banen met een E-hulp, de passagier en de tweede koerier zonder');
  // balenrit: alleen bij stilstand, daarna houden de balen meer zijkracht
  const b = startRonde('balenrit', 3);
  ok(!hulpMogelijk(b, { speed: 5 }) && !hulpRonde(b, { speed: 5 }).ok, 'balenrit: rijdend geen spanbanden');
  ok(hulpRonde(b, { speed: 0 }).ok && b.s.spanband === SPANBAND_S, 'balenrit: stil, de spanbanden zitten');
  ok(!hulpRonde(b, { speed: 0 }).ok, 'balenrit: niet meteen nog eens');
  const lat = b.s.limit * 1.2; let weg = 0; for (let k = 0; k < 200; k++) weg += stapRonde(b, { lat, dist: 300 }, 0.1).filter((e) => e.type === 'baalWeg').length;
  const b2 = startRonde('balenrit', 3); let weg2 = 0; for (let k = 0; k < 200; k++) weg2 += stapRonde(b2, { lat, dist: 300 }, 0.1).filter((e) => e.type === 'baalWeg').length;
  ok(weg === 0 && weg2 > 0, 'balenrit: met spanbanden glijdt er in dezelfde bochten geen baal af, zonder wel', weg + ' ' + weg2);
  // melkrit: pompen duurt POMP_S, met de slang van de bijrijder de helft, en de tank koelt
  const m = startRonde('melkrit', 1); m.s.temp = 6;
  ok(!hulpRonde(m, { speed: 0, doelDist: 40 }).ok, 'melkrit: niet ver van de boerderij');
  ok(hulpRonde(m, { speed: 0, doelDist: 3 }).ok && m.s.temp === 5.5, 'melkrit: de slang aan, een halve graad koeler');
  let tPomp = 0; while (m.s.at === 0 && tPomp < 20) { stapRonde(m, { dist: 2, speed: 0 }, 0.1); tPomp += 0.1; }
  ok(Math.abs(tPomp - POMP_S / 2) < 0.25, 'melkrit: samen pompen kost de helft', tPomp.toFixed(1));
  const m2 = startRonde('melkrit', 1); let t2 = 0; while (m2.s.at === 0 && t2 < 20) { stapRonde(m2, { dist: 2, speed: 0 }, 0.1); t2 += 0.1; }
  ok(Math.abs(t2 - POMP_S) < 0.25, 'melkrit: alleen pompen kost POMP_S', t2.toFixed(1));
  // schoolrit: de kinderen stappen in INSTAP_S, met een begeleider de helft en een fooi
  const sr = startRonde('schoolrit', 1);
  ok(hulpRonde(sr, { speed: 0, doelDist: 2 }).ok && !hulpRonde(sr, { speed: 0, doelDist: 2 }).ok, 'schoolrit: één hulp per halte');
  let ts = 0; while (sr.s.at === 0 && ts < 20) { stapRonde(sr, { dist: 1, speed: 0 }, 0.1); ts += 0.1; }
  ok(Math.abs(ts - INSTAP_S / 2) < 0.25 && sr.s.hulpTip === HULP_FOOI, 'schoolrit: halve instaptijd en een fooi', ts.toFixed(1));
  // berging: samen aanhaken haalt een seconde van de twee af, één keer
  const bg = startRonde('berging', 1);
  ok(hulpRonde(bg, { speed: 0, doelDist: 2 }).ok && !hulpRonde(bg, { speed: 0, doelDist: 2 }).ok, 'berging: één keer meehaken');
  let tb = 0; while (!bg.s.hooked && tb < 10) { stapRonde(bg, { dist: 2, speed: 0 }, 0.1); tb += 0.1; }
  ok(tb < 1.25, 'berging: aanhaken in de helft van de tijd', tb.toFixed(1));
  // nachttaxi: eerst de klant, de meter loopt pas daarna
  const tx = startRonde('taxinacht', 1);
  stapRonde(tx, { speed: 12, dist: 200 }, 0.25);
  ok(!tx.s.picked && tx.s.distTravelled === 0, 'nachttaxi: zonder klant loopt de meter niet');
  const ev = stapRonde(tx, { speed: 0.5, dist: 4 }, 0.1);
  ok(tx.s.picked && ev.some((e) => e.type === 'ingestapt') && !ev.some((e) => e.type === 'done'), 'nachttaxi: de klant stapt in, de rit begint');
}
// na het einde doet stapRonde niks meer
const e = startRonde('balenrit', 1);
for (let k = 0; k < 400 && !e.over; k++) stapRonde(e, { lat: 9, dist: 500 }, 0.1);
ok(e.over === 'fail' && stapRonde(e, { dist: 0 }, 0.1).length === 0, 'na fail geen events meer');
// Kwaliteitsronde 0.70: niets doen en de brug één keer openzetten zijn geen winnende tactiek meer
for (const lvl of [1, 5]) {
  const speelVast = (id, act) => { const r = startRonde(id, lvl, mulberry32(5)); for (let k = 0; k < 4000 && !r.over; k++) stapRonde(r, { act: act(k) }, 0.1); return rondeResultaat(r); };
  ok(speelVast('kermisdraai', () => false).failed, 'kermis: niets doen mislukt', lvl);
  ok(speelVast('brugdienst', () => false).failed, 'brug: niets doen mislukt', lvl);
  ok(speelVast('brugdienst', (k) => k === 10).failed, 'brug: één keer open laten staan mislukt', lvl);
}
console.log(`bijbaanregels_test: ${n - fails}/${n} ok`);
process.exitCode = fails ? 1 : 0;

// adapter-gegevens: doelen per rijdende baan (sidejob_bijbaan.js gebruikt DOELEN)
{
  const { DOELEN, startRonde: sr } = await import('../game/js/bijbaanregels.js');
  for (const id of Object.keys(DOELEN)) {
    for (const lvl of [1, 3, 5]) {
      const r = sr(id, lvl);
      const total = DOELEN[id].total(r.s), at = DOELEN[id].at(r.s);
      if (!(total >= 1 && at >= 0 && at < total)) { console.log('FAIL doelen', id, lvl, total, at); process.exitCode = 1; }
    }
  }
  const src = (await import('node:fs')).readFileSync(new URL('../game/js/sidejobs.js', import.meta.url), 'utf8');
  if (!/BIJBAAN_JOBS\]/.test(src) && !/\.\.\.BIJBAAN_JOBS/.test(src)) { console.log('FAIL bijbanen staan niet in SIDE_JOBS'); process.exitCode = 1; }
  const ad = (await import('node:fs')).readFileSync(new URL('../game/js/sidejob_bijbaan.js', import.meta.url), 'utf8');
  for (const id of Object.keys(DOELEN)) if (!ad.includes(`maak('${id}'`)) { console.log('FAIL adapter mist', id); process.exitCode = 1; }
}

// veerdienst-adapter (sidejob_veer.js): vaarlijn, steigerdoel en registratie
{
  const fs = await import('node:fs');
  // rondvaart importeert three: de lijn tellen we uit de bron
  const rv = fs.readFileSync(new URL('../game/js/sidejob_rondvaart.js', import.meta.url), 'utf8');
  const LINE = (rv.match(/export const LINE = (\[\[.*?\]\]);/s) || [, '[]'])[1].match(/\[[-\d.]+, [-\d.]+\]/g) || [];
  const v = fs.readFileSync(new URL('../game/js/sidejob_veer.js', import.meta.url), 'utf8');
  const s = fs.readFileSync(new URL('../game/js/sidejobs.js', import.meta.url), 'utf8');
  if (!/veerdienst/.test(s.split(/\r?\n/).find((l) => l.startsWith('export const SIDE_JOBS')))) { console.log('FAIL veerdienst niet in SIDE_JOBS'); process.exitCode = 1; }
  const m = v.match(/VAN = (\d+), NAAR = (\d+)/);
  if (!m || !LINE[+m[1]] || !LINE[+m[2]] || +m[1] === +m[2]) { console.log('FAIL veerdienst-lijnindices'); process.exitCode = 1; }
  else console.log('veerdienst-adapter ok');
  // #1460: een veer pendelt. Na de overtocht ligt de boot aan de steiger; de volgende ronde moet naar de overkant,
  // anders betaalt elke ronde meteen (de boot ligt al stil binnen de marge).
  const { veerOverkant } = await import('../game/js/bijbaanregels.js');
  const st = [JSON.parse(LINE[+m[1]]), JSON.parse(LINE[+m[2]])];
  const ok = veerOverkant(st, st[0][0], st[0][1]) === 1 && veerOverkant(st, st[1][0] + 2, st[1][1] - 1) === 0;
  const roundRe = /round\(c\) \{[\s\S]*?veerOverkant\(/;
  if (!ok || !roundRe.test(v)) { console.log('FAIL veerdienst pendelt niet: elke ronde naar de overkant'); process.exitCode = 1; }
  else console.log('veerdienst pendelt ok');
}

// paneel-adapter (sidejob_paneel.js): strandpost, kermisdraai, brugdienst in SIDE_JOBS
{
  const fs = await import('node:fs');
  const p = fs.readFileSync(new URL('../game/js/sidejob_paneel.js', import.meta.url), 'utf8');
  const s = fs.readFileSync(new URL('../game/js/sidejobs.js', import.meta.url), 'utf8');
  let bad = 0;
  for (const id of ['strandpost', 'kermisdraai', 'brugdienst']) if (!p.includes(`'${id}'`)) { console.log('FAIL paneel mist', id); bad++; }
  if (!/PANEEL_JOBS/.test(s.split(/\r?\n/).find((l) => l.startsWith('export const SIDE_JOBS')))) { console.log('FAIL PANEEL_JOBS niet in SIDE_JOBS'); bad++; }
  if (bad) process.exitCode = 1; else console.log('paneel-adapter ok');
}
