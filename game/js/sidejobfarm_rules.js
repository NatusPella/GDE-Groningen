// Bijbanen op het land (besluit eigenaar 11-12, punt 5): hooien, melken en fruit plukken als korte klussen op het platteland.
// Alles hier is puur (geen DOM, geen THREE, geen Math.random: de regels krijgen een rng en een abstracte invoer), zodat de regels
// getest en herhaald kunnen worden. sidejob_farmchores.js is de dunne adapter op het sidejob-contract van sidejobs.js;
// scripts/farmchores_test.mjs dekt dit bestand.
//
//   hooien        trekker, een weiland: rij over de zwaden en pik het hooi op (op het zwad blijven, niet te hard)   - vak Landbouw
//   melken        te voet, een rij koeien: trek op het goede moment (de meter in het gele vak), dan de emmer weg  - vak Landbouw
//   fruitplukken  te voet, een boomgaard: pluk alleen het rode, rijpe fruit en breng de kist naar de wagen       - vak Landbouw
//
// Een ronde duurt 30 tot 90 seconden, zodat er drie tot zes in een dienst passen. Een kleine fout kost fooi, nooit de dienst:
// een ronde die je afmaakt is altijd betaald. Geen leed: een koe die je te vaak mist loopt even weg, onrijp fruit blijft hangen.
// Alle bedrijven en namen zijn verzonnen (constitution 2); de plekken zijn echte plattelandsstreken. De uitkomst van een ronde is
// { base, tip, flawless, text, failed } in euro's; sidejobs.js past SIDEJOB_PAY_MULT, het niveau en de loopbaanfactor er zelf op toe
// en de beloning is per speler (#429).
//
// Invoer per stap (alles optioneel):
//   hooien        { along, across, speed }   plek langs en dwars op het zwad (m), snelheid van de trekker (m/s)
//   melken        { near, pull, atTank }     bij de koe, nu trekken, bij de melkbussen
//   fruitplukken  { pick, atWagon }          index van de boom die je plukt, bij de wagen
import { makeRng } from './minigamekit.js';
import { HULP_MAX } from './bijbaanhulp.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lvlK = (level) => clamp(((level || 1) - 1) / 4, 0, 1);       // 0 bij niveau 1 .. 1 bij niveau 5
const lerp = (a, b, k) => a + (b - a) * k;
const rngOf = (r) => (typeof r === 'function' ? r : makeRng(r || 1));
const payout = (base, tip, flawless, text, failed = false) => ({ base: Math.max(0, Math.round(base)), tip: Math.max(0, Math.round(tip)), flawless: !!flawless, text, failed });

function shuffle(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// --- de drie banen: gegevens voor de adapter, de banen-app en de docs -------------------------------------------------------------
// place: het hart van de klus in WGS84 (bij een echt dorp op het platteland); de adapter zoekt daar de weg en het land.
export const FARM_JOBS = {
  hooien: {
    id: 'hooien', name: 'Hooien', firm: 'Loonbedrijf Zomerzwad', boss: 'Boer Wubbe', vak: 'landbouw', family: 'dienst',
    place: { lat: 53.212, lon: 6.272, streek: 'Westerkwartier', bij: 'Grootegast' },
    blurb: 'Rij met de trekker over de zwaden en pik het hooi op terwijl de zon schijnt',
    tagline: 'Loonbedrijf Zomerzwad: drie zwaden, één trekker en een pers die balen maakt',
    intro: [
      'Boer Wubbe heeft gemaaid en het gras ligt in lange zwaden te drogen in de zon. Nu moet het van het land.',
      'Rij over elk zwad, tussen anderhalve en zes meter per seconde. Blijf op het zwad: wat naast de pick-up blijft liggen, is gemist hooi.',
    ],
    boss1: 'Boer Wubbe: "Tammo zei dat je kunt sturen. Tessa zei dat je kunt luisteren. Het hooi zegt niks, dat ligt er gewoon."',
    bossStop: 'Boer Wubbe: "Laat maar liggen. Het hooi heeft geduld, ik iets minder."',
  },
  melken: {
    id: 'melken', name: 'Melken', firm: 'Melkveebedrijf De Tevreden Koe', boss: 'Boerin Grietje', vak: 'landbouw', family: 'kantoorklus',
    place: { lat: 53.317, lon: 6.438, streek: 'Hunsingo', bij: 'Ezinge' },
    blurb: 'Melk een rij koeien met de hand: trek op het goede moment en breng de emmer naar de melkbussen',
    tagline: 'Melkveebedrijf De Tevreden Koe: rustig trekken, op het ritme van de koe',
    intro: [
      'Boerin Grietje heeft een melkmachine die vandaag liever in de zon staat. De koeien wachten in een rij in de wei.',
      'Loop naar de koe en druk 1 als het streepje in het gele vak staat. Te vroeg of te laat is een misser: na drie missers loopt de koe even weg.',
    ],
    boss1: 'Boerin Grietje: "Tessa zei dat je met dieren kunt. Ik zei: dan kun je ook met Berendina. Succes."',
    bossStop: 'Boerin Grietje: "Geen punt. De koeien wachten wel, die hebben nergens anders te zijn."',
  },
  fruitplukken: {
    id: 'fruitplukken', name: 'Fruit plukken', firm: 'Fruitteelt De Rode Wang', boss: 'Fruitteler Harm', vak: 'landbouw', family: 'dienst',
    place: { lat: 53.172, lon: 6.968, streek: 'Oldambt', bij: 'Scheemda' },
    blurb: 'Pluk het rijpe, rode fruit in de boomgaard, laat het groene hangen en breng de kist naar de wagen',
    tagline: 'Fruitteelt De Rode Wang: rood is rijp, groen wacht nog een week',
    intro: [
      'Fruitteler Harm heeft een boomgaard vol fruit en te weinig handen. Rood is rijp, groen hangt er nog een week.',
      'Loop naar een boom met rood fruit en pluk met {E}. Groen fruit plukken kost fooi. Is de kist vol, breng hem dan naar de wagen.',
    ],
    boss1: 'Fruitteler Harm: "Tammo vroeg of hij er een mocht proeven. Ik zei: pas na de kist. Voor jou geldt hetzelfde."',
    bossStop: 'Fruitteler Harm: "Zet de kist maar neer. De bomen lopen niet weg."',
  },
};
export const FARM_IDS = Object.keys(FARM_JOBS);
export const farmJob = (id) => (Object.prototype.hasOwnProperty.call(FARM_JOBS, id) ? FARM_JOBS[id] : null);

// --- 1. Hooien ----------------------------------------------------------------------------------------------------------------------
// zwaden: aantal rijen; len: lengte van een zwad (m); afstand: tussen twee zwaden; vMin/vMax: snelheidsband; tol: hoe ver naast het
// zwad de pick-up nog alles pakt (m), tot 2,2 keer tol telt als "op het zwad maar ernaast" (gemist); baalM: om de zoveel meter
// opgepikt hooi valt er een baal uit de pers; maxSprong: een grotere sprong langs het zwad telt niet (begin bij het begin).
export const HAY = {
  zwaden: 3, len: [54, 62], afstand: 7, vMin: 1.5, vMax: [6, 5], tol: [1.8, 1.2], baalM: 20, maxSprong: 6,
  base: 9, perZwad: 1, tipMax: 9, helpMeters: 8, helpTip: 3,
};

function initHay(level, rng) {
  const k = lvlK(level);
  const len = HAY.len[0] + Math.floor(rng() * 3) * ((HAY.len[1] - HAY.len[0]) / 2);
  return {
    phase: 'zwad', rij: 0, rijen: HAY.zwaden, len, afstand: HAY.afstand, voortgang: 0,
    opgepikt: 0, gemist: 0, baalTeller: 0, balen: 0, tol: lerp(HAY.tol[0], HAY.tol[1], k), vMax: lerp(HAY.vMax[0], HAY.vMax[1], k),
    help: 0, done: false,
  };
}

function stepHay(s, i, dt) {
  const ev = [];
  if (s.done || !(dt > 0)) return ev;
  const along = Number.isFinite(i.along) ? i.along : -1, across = Number.isFinite(i.across) ? Math.abs(i.across) : 99;
  const speed = Number.isFinite(i.speed) ? Math.abs(i.speed) : 0;
  if (across > s.tol * 2.2 || along <= s.voortgang) return ev;
  const inc = Math.min(along, s.len) - s.voortgang;
  if (inc > HAY.maxSprong) { ev.push({ type: 'begin' }); return ev; }
  const from = s.voortgang;
  s.voortgang += inc;
  const tehard = speed > s.vMax, scheef = across > s.tol;
  if (tehard || scheef) {
    s.gemist += inc;
    ev.push({ type: 'pak', rij: s.rij, from, to: s.voortgang, ok: false }, { type: tehard ? 'tehard' : 'scheef' });
  } else {
    s.opgepikt += inc;
    s.baalTeller += inc;
    ev.push({ type: 'pak', rij: s.rij, from, to: s.voortgang, ok: true });
    if (s.baalTeller >= HAY.baalM) { s.baalTeller -= HAY.baalM; s.balen++; ev.push({ type: 'baal', n: s.balen }); }
  }
  // het laatste stukje voor de kopakker hoeft niet: wie tot anderhalve meter van het eind komt, heeft het zwad gehad
  if (s.voortgang >= s.len - 1.5) {
    s.rij++;
    s.voortgang = 0;
    ev.push({ type: 'zwad', n: s.rij });
    if (s.rij >= s.rijen) { s.done = true; s.phase = 'klaar'; ev.push({ type: 'done' }); }
  }
  return ev;
}

export const hayFraction = (s) => { const tot = s.opgepikt + s.gemist; return tot > 0 ? clamp(s.opgepikt / tot, 0, 1) : 1; };

function resultHay(s) {
  const f = hayFraction(s);
  const tip = HAY.tipMax * clamp((f - 0.5) / 0.5, 0, 1) + Math.min(s.help, HULP_MAX) * HAY.helpTip;
  const text = f >= 0.97 ? `Geen sprietje gemist: ${s.balen} balen.` : `${Math.round(f * 100)}% van het hooi opgepikt, ${s.balen} balen.`;
  return payout(HAY.base + s.rijen * HAY.perZwad, tip, f >= 0.97, text);
}

// Samen spelen: de hooivorkhulp steekt gemist hooi op (hooguit HULP_MAX keer per ronde). Geeft { ok, meters, why }.
export function helpHay(s) {
  if (!s || s.done) return { ok: false, meters: 0, why: 'Er ligt nu geen hooi te wachten.' };
  if (s.help >= HULP_MAX) return { ok: false, meters: 0, why: 'De hooivork heeft deze ronde genoeg gedaan.' };
  if (s.gemist < 1) return { ok: false, meters: 0, why: 'Er ligt geen gemist hooi: de trekker pakt alles.' };
  const m = Math.min(HAY.helpMeters, s.gemist);
  s.gemist -= m;
  s.opgepikt += m;
  s.help++;
  return { ok: true, meters: m, why: null };
}

// --- 2. Melken ----------------------------------------------------------------------------------------------------------------------
// koeien en trekken per koe groeien met het niveau; periode: de meter gaat in zoveel seconden heen en terug; zone: breedte van het
// gele vak (0..1); maxMis: na zoveel missers loopt een koe even weg (half gemolken, geen straf behalve fooi).
export const MILK = {
  koeien: [5, 6], trekken: [6, 7], periode: [1.8, 1.3], zone: [0.28, 0.18], maxMis: 3, literPerTrek: 1.5,
  base: 4, perKoe: 1, tipMax: 6, misTip: 1, helpTip: 3,
};
export const COW_NAMES = ['Berendina', 'Klaasje', 'Trientje', 'Hilde', 'Aafke', 'Geesje', 'Roelfien', 'Bontje'];

function initMilk(level, rng) {
  const k = lvlK(level);
  const n = Math.round(lerp(MILK.koeien[0], MILK.koeien[1], k));
  const breed = lerp(MILK.zone[0], MILK.zone[1], k);
  const namen = shuffle(COW_NAMES, rng);
  const cows = [];
  for (let c = 0; c < n; c++) {
    const mid = breed / 2 + 0.06 + rng() * (1 - breed - 0.12);
    cows.push({ name: namen[c % namen.length], from: mid - breed / 2, to: mid + breed / 2, trek: 0, mis: 0, door: null });
  }
  return {
    phase: 'melk', i: 0, t: 0, cows, need: Math.round(lerp(MILK.trekken[0], MILK.trekken[1], k)), periode: lerp(MILK.periode[0], MILK.periode[1], k),
    liters: 0, mis: 0, help: 0, done: false,
  };
}

// De stand van de meter (0..1): heen en terug in één periode, vanaf het moment dat je bij deze koe begint.
export function milkMeter(s) {
  const x = ((s.t / s.periode) % 1 + 1) % 1;
  return x < 0.5 ? x * 2 : 2 - x * 2;
}
const cowOpen = (cow, need) => cow.door == null && cow.trek < need && cow.mis < MILK.maxMis;
function nextCow(s) {
  for (let k = s.i + 1; k < s.cows.length; k++) if (cowOpen(s.cows[k], s.need)) return k;
  return -1;
}
function advanceMilk(s, ev) {
  const k = nextCow(s);
  s.t = 0;
  if (k >= 0) { s.i = k; return; }
  s.i = s.cows.length;
  s.phase = 'tank';
  ev.push({ type: 'emmervol', liters: s.liters });
}

function stepMilk(s, i, dt) {
  const ev = [];
  if (s.done) return ev;
  if (s.phase === 'tank') {
    if (i.atTank) { s.done = true; s.phase = 'klaar'; ev.push({ type: 'done' }); }
    return ev;
  }
  if (!i.near) return ev;
  if (dt > 0) s.t += dt;
  if (!i.pull) return ev;
  const cow = s.cows[s.i], v = milkMeter(s);
  if (v >= cow.from && v <= cow.to) {
    cow.trek++;
    s.liters += MILK.literPerTrek;
    ev.push({ type: 'goed', n: cow.trek, need: s.need });
    if (cow.trek >= s.need) { ev.push({ type: 'koe', n: s.i + 1, name: cow.name }); advanceMilk(s, ev); }
  } else {
    cow.mis++;
    s.mis++;
    ev.push({ type: 'mis', te: v < cow.from ? 'vroeg' : 'laat' });
    if (cow.mis >= MILK.maxMis) { ev.push({ type: 'wegloop', name: cow.name, cow: s.i }); advanceMilk(s, ev); }
  }
  return ev;
}

// Hoeveel van de rij is gemolken (0..1); een koe van de tweede melker telt helemaal.
export function milkFraction(s) {
  const totaal = s.cows.length * s.need;
  const kreeg = s.cows.reduce((a, c) => a + (c.door ? s.need : Math.min(c.trek, s.need)), 0);
  return totaal > 0 ? kreeg / totaal : 1;
}

function resultMilk(s) {
  const tip = Math.max(0, MILK.tipMax * milkFraction(s) - s.mis * MILK.misTip) + Math.min(s.help, HULP_MAX) * MILK.helpTip;
  const text = s.mis === 0 ? `Geen druppel gemorst: ${Math.round(s.liters)} liter.` : `${Math.round(s.liters)} liter in de bus, ${s.mis} keer mis getrokken.`;
  return payout(MILK.base + s.cows.length * MILK.perKoe, tip, s.mis === 0, text);
}

// Samen spelen: de tweede melker neemt de laatste koe over die nog niemand heeft gemolken (niet de koe waar jij nu zit).
export function helpMilk(s) {
  if (!s || s.done || s.phase !== 'melk') return { ok: false, cow: -1, why: 'Er is nu geen koe te melken.' };
  if (s.help >= HULP_MAX) return { ok: false, cow: -1, why: 'Jij hebt deze ronde al genoeg koeien gemolken.' };
  for (let k = s.cows.length - 1; k > s.i; k--) {
    const cow = s.cows[k];
    if (!cowOpen(cow, s.need)) continue;
    cow.door = 'hulp';
    s.liters += (s.need - cow.trek) * MILK.literPerTrek;
    s.help++;
    return { ok: true, cow: k, name: cow.name, why: null };
  }
  return { ok: false, cow: -1, why: 'Alle andere koeien zijn al gemolken.' };
}

// --- 3. Fruit plukken ---------------------------------------------------------------------------------------------------------------
// rijen x per rij bomen, afstand tussen de bomen; rijp: hoeveel bomen rood fruit dragen (de kist is vol als ze allemaal geplukt zijn).
export const FRUIT = {
  rijen: 3, perRij: 6, afstand: 7, rijp: [8, 10], bereik: 2.6, wagenR: 3.5,
  base: 1, perRijp: 0.5, tipMax: 5, onrijpTip: 2, helpTip: 3,
};

function initFruit(level, rng) {
  const k = lvlK(level);
  const n = FRUIT.rijen * FRUIT.perRij;
  const rijp = Math.round(lerp(FRUIT.rijp[0], FRUIT.rijp[1], k));
  const order = shuffle([...Array(n).keys()], rng);
  const trees = [...Array(n)].map(() => ({ ripe: false, picked: false, by: null }));
  for (let j = 0; j < rijp; j++) trees[order[j]].ripe = true;
  return { phase: 'pluk', trees, need: rijp, kist: 0, onrijp: 0, help: 0, done: false };
}

function pickTree(s, idx, ev, by = null) {
  const tree = s.trees[idx];
  if (!tree) return false;
  if (tree.picked) { ev.push({ type: 'leeg', idx }); return false; }
  if (!tree.ripe) {
    if (!by) s.onrijp++;
    ev.push({ type: 'onrijp', idx, by });
    return false;
  }
  tree.picked = true;
  tree.by = by;
  s.kist++;
  ev.push({ type: 'geplukt', idx, n: s.kist, need: s.need, by });
  if (s.kist >= s.need) { s.phase = 'wagen'; ev.push({ type: 'kistvol' }); }
  return true;
}

function stepFruit(s, i) {
  const ev = [];
  if (s.done) return ev;
  if (s.phase === 'pluk') {
    if (Number.isInteger(i.pick)) pickTree(s, i.pick, ev);
  } else if (s.phase === 'wagen' && i.atWagon) {
    s.done = true; s.phase = 'klaar'; ev.push({ type: 'done' });
  }
  return ev;
}

function resultFruit(s) {
  const tip = Math.max(0, FRUIT.tipMax - s.onrijp * FRUIT.onrijpTip) + Math.min(s.help, HULP_MAX) * FRUIT.helpTip;
  const text = s.onrijp === 0 ? 'Alleen rood geplukt: een volle kist.' : `Een volle kist, en ${s.onrijp} keer aan groen fruit getrokken.`;
  return payout(FRUIT.base + s.need * FRUIT.perRijp, tip, s.onrijp === 0, text);
}

// Samen spelen: de tweede plukker plukt een boom bij zich in de buurt. Groen fruit kost hem niets (alleen een melding).
export function helpFruit(s, idx) {
  if (!s || s.done || s.phase !== 'pluk') return { ok: false, events: [], why: 'Er is nu niets te plukken.' };
  const ev = [];
  const ok = pickTree(s, idx, ev, 'hulp');
  if (ok) s.help++;
  return { ok, events: ev, why: ok ? null : ev.length && ev[0].type === 'onrijp' ? 'Die is nog groen: laat hangen.' : 'Die boom is al leeg.' };
}

// --- de motor: één ingang voor de adapter en de test --------------------------------------------------------------------------------
const ENGINES = {
  hooien: { init: initHay, step: stepHay, result: resultHay },
  melken: { init: initMilk, step: stepMilk, result: resultMilk },
  fruitplukken: { init: initFruit, step: stepFruit, result: resultFruit },
};
// rng: een functie of een getal (het zaad). De adapter geeft Math.random mee; de test een vast zaad.
export function newRound(id, level = 1, rng = 1) {
  const e = ENGINES[id];
  if (!e) throw new Error('onbekende landklus: ' + id);
  return { id, s: e.init(level, rngOf(rng)) };
}
export function stepRound(round, input = {}, dt = 0) {
  if (!round || !ENGINES[round.id]) return [];
  return ENGINES[round.id].step(round.s, input || {}, dt);
}
// Een ronde die je afmaakt is altijd betaald: failed is hier nooit waar (een kleine fout kost fooi, nooit de dienst).
export const roundResult = (round) => ENGINES[round.id].result(round.s);

// De meldingen bij de gebeurtenissen (kort, Nederlands, voor c.msg).
export const FARM_MESSAGE = {
  tehard: 'Te hard: de pick-up laat hooi liggen.',
  scheef: 'Blijf op het zwad, er blijft hooi liggen.',
  begin: 'Begin bij het begin van het zwad.',
  baal: 'Er valt een baal uit de pers.',
  vroeg: 'Te vroeg getrokken.',
  laat: 'Te laat getrokken.',
  wegloop: (name) => `${name} heeft er even genoeg van en loopt een stukje weg.`,
  emmervol: 'De emmer is vol: breng hem naar de melkbussen.',
  onrijp: 'Dat is nog groen: laat hangen tot volgende week.',
  leeg: 'Deze boom is al leeg.',
  kistvol: 'De kist is vol: breng hem naar de wagen.',
};
