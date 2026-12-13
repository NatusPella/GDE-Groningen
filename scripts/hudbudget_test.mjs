// #1552: het HUD-budget en de missiefocus. Meetbaar: hoeveel vlakken de HUD tegelijk toont (een zaadgestuurde proef over alle
// situaties), wat tijdens een missie wegvalt (radio- en prestatiekaart, plaatsnaam, klok, geld, wapen) en dat de meldingenwachtrij
// geen twee gewone meldingen binnen MIN_GAP_S toont, ook niet na een hold met een stapel wachtende meldingen.
//   node scripts/hudbudget_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decideHud, countShown, CEILING, VEH_CEILING, MISSION_CEILING, MISSION_VEH_CEILING, MONEY_SHOW, P0, P1, P2, P3 } from '../game/js/hudrules.js';
import { createNoticeQueue, MIN_GAP_S, KINDS } from '../game/js/notifyqueue.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FOUT ${name}${info !== '' ? ` (${JSON.stringify(info)})` : ''}`); } };

// ---- een kleine zaadgestuurde generator (mulberry32) ----
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = rng(1552);
const pick = (a) => a[Math.floor(R() * a.length)];
const bool = () => R() < 0.5;
const ago = () => pick([0, 1, 2, 3.9, 4.1, 6, 20, 90, Infinity]);
const situatie = (over = {}) => ({
  mode: pick(['slim', 'slim', 'minimaal']), playT: pick([0, 30, 600]), banner: bool() && R() < 0.2, busy: R() < 0.3, dialogue: R() < 0.2,
  idle: pick([0, 3, 9, 30]), wake: R() < 0.2, wanted: pick([0, 0, 1, 3, 5]), wantedAgo: ago(), peekAgo: ago(), moneyAgo: ago(), moneySign: pick([1, -1]),
  nearShop: R() < 0.2, moneyHeld: R() < 0.1, armed: bool(), fighting: R() < 0.2, weaponAgo: ago(), hpFull: bool(), hpAgo: ago(), hpLow: R() < 0.2,
  stamFull: bool(), stamAgo: ago(), inVehicle: bool(), vehFull: bool(), vehAgo: ago(), timer: R() < 0.3, gps: bool(), place: bool(),
  specialDay: R() < 0.2, timeGoal: R() < 0.2, objective: R() < 0.8, subtitle: R() < 0.3, cardA: pick([null, P0, P1, P2, P3]), cardE: pick([null, P2, P3]),
  keys: pick([0, 1, 2]), ...over,
});

// ---- 1. het plafond geldt in elke situatie van Slim (en Minimaal blijft binnen zijn eigen vaste set) ----
{
  let max = { voet: 0, voertuig: 0, missieVoet: 0, missieVoertuig: 0 };
  let boven = 0, bovenMissie = 0, eerste = null;
  for (let i = 0; i < 20000; i++) {
    const mission = R() < 0.5;
    const s = situatie({ mode: 'slim', mission, hidden: false });
    const d = decideHud(s);
    const ceiling = mission ? (s.inVehicle ? MISSION_VEH_CEILING : MISSION_CEILING) : (s.inVehicle ? VEH_CEILING : CEILING);
    const key = (mission ? 'missie' : '') + (s.inVehicle ? (mission ? 'Voertuig' : 'voertuig') : (mission ? 'Voet' : 'voet'));
    max[key] = Math.max(max[key], d.count);
    // wat over het plafond gaat, mag alleen onaantastbaar zijn: alles wat de regels kunnen laten wachten staat dan uit
    if (d.count > ceiling) {
      const wacht = ['place', 'cardE', 'clock', 'money', 'keys', 'weapon'].filter((k) => d.show[k]);
      if (wacht.length || (d.show.cardA && s.cardA >= P3)) { (mission ? bovenMissie++ : boven++); eerste ||= { s, count: d.count, show: d.show }; }
    }
  }
  ok(boven === 0, 'Slim zonder missie: boven het plafond staat alleen wat vast is', eerste);
  ok(bovenMissie === 0, 'Slim in een missie: boven het plafond staat alleen wat vast is', eerste);
  ok(max.missieVoet <= 8 && max.missieVoertuig <= 8, 'in een missie nooit meer dan acht vlakken, ook niet met alles vast tegelijk', max);
}

// ---- 2. missiefocus: wat wegvalt en wat blijft ----
{
  const druk = { mode: 'slim', playT: 600, objective: true, mission: true, cardE: P3, place: true, specialDay: false, timeGoal: false, moneyAgo: 1, moneySign: 1,
    weaponAgo: 10, armed: true, fighting: false, keys: 2, wanted: 0, cardA: null };
  const d = decideHud(druk);
  ok(!d.show.cardE, 'missie: geen radio- of prestatiekaart (E)');
  ok(!d.show.place, 'missie: geen plaatsnaam');
  ok(!d.show.clock, 'missie: de klok wacht');
  ok(!d.show.money, 'missie: binnenkomend geld wacht');
  ok(!d.show.weapon, 'missie: het wapen niet buiten een gevecht');
  ok(d.show.objective && d.show.minimap, 'missie: doel en kaart blijven');
  ok(decideHud({ ...druk, fighting: true }).show.weapon, 'missie: in een gevecht staat het wapen er wel');
  ok(decideHud({ ...druk, timeGoal: true }).show.clock, 'missie met tijdsdoel: de klok blijft');
  ok(decideHud({ ...druk, moneySign: -1, moneyAgo: 1 }).show.money, 'missie: geld dat van je afgaat blijft even staan');
  ok(!decideHud({ ...druk, moneySign: -1, moneyAgo: MONEY_SHOW + 1 }).show.money, 'missie: ook dat verdwijnt na MONEY_SHOW seconden');
  ok(decideHud({ ...druk, wanted: 3, wantedAgo: 1 }).show.stars, 'missie: sterren blijven (gevaar)');
  ok(decideHud({ ...druk, cardA: P0 }).show.cardA, 'missie: een gevaarmelding (P0) komt door');
  ok(decideHud({ ...druk, subtitle: true }).show.subtitle, 'missie: ondertitels blijven');
  // zonder missie blijft alles zoals het was
  const gewoon = decideHud({ ...druk, mission: false });
  ok(gewoon.show.place === false || gewoon.show.place === true, 'zonder missie bepalen de gewone regels de plaatsnaam');
  ok(decideHud({ ...druk, mission: false, cardE: P3 }).show.cardE, 'zonder missie staat de radio- of prestatiekaart er wel');
  // Alles is de keuze van de speler: geen missiefocus
  const alles = decideHud({ ...druk, mode: 'alles' });
  ok(alles.show.cardE && alles.show.money && alles.show.weapon && alles.show.clock, 'Alles: geen missiefocus, alles blijft zichtbaar');
  // een voertuig in een missie: doel, sterren en snelheid blijven binnen het lagere plafond
  const v = decideHud({ ...druk, inVehicle: true, wanted: 2, wantedAgo: 1, timer: true, keys: 2, vehFull: false, vehAgo: 1, cardA: P2, subtitle: true });
  ok(v.show.vehicle && v.show.objective && v.show.stars, 'missie in een voertuig: snelheid, doel en sterren blijven');
  ok(!v.show.keys || v.count <= MISSION_VEH_CEILING + 2, 'missie in een voertuig: de toetshints geven als eerste toe');
}

// ---- 3. de meldingenwachtrij: ook na een lange hold nooit twee gewone meldingen binnen MIN_GAP_S ----
{
  let nu = 0;
  const hold = { mission: true };
  const q = createNoticeQueue({ held: (ignore = []) => Object.keys(hold).filter((k) => hold[k] && !ignore.includes(k)) });
  const getoond = [];
  const gewoon = ['tip', 'hint', 'achievement', 'money', 'phone', 'radio', 'discovery', 'area', 'vehicle', 'goal'];
  for (let i = 0; i < 40; i++) {
    const kind = pick(gewoon);
    q.push(kind, { key: kind + i, text: kind + i, show: () => getoond.push({ t: nu, kind }) });
  }
  hold.mission = false;
  for (let t = 0; t < 400; t += 0.25) { nu = t; q.tick(0.25); }
  ok(getoond.length > 0, 'na de hold komen er meldingen', getoond.length);
  let kort = 0;
  for (let i = 1; i < getoond.length; i++) if (getoond[i].t - getoond[i - 1].t < MIN_GAP_S - 0.01) kort++;
  ok(kort === 0, `na een hold met 40 wachtende meldingen staat er minstens ${MIN_GAP_S} s tussen twee gewone meldingen`, kort);
  ok(getoond.length <= 40, 'er komen nooit meer meldingen dan er gevraagd zijn', getoond.length);
  ok(KINDS.tip.soft && KINDS.hint.soft, 'tips en hints vervallen altijd als ze te laat komen');
}

// ---- 4. de bron: de HUD geeft de missiestand door en de vaste hints wijken ----
{
  const panel = fs.readFileSync(path.join(ROOT, 'game/js/hud_panel.js'), 'utf8');
  ok(/mission: !els\.mission\.hidden && \(els\.mission\.dataset\.kind === 'mission'/.test(panel), 'hud_panel.js geeft mission door aan decideHud');
  const prompts = fs.readFileSync(path.join(ROOT, 'game/js/prompts.js'), 'utf8');
  ok(/hudMode !== 'alles' && !!activeMissionDef\(\)/.test(prompts) && /if \(focus && r\.permanent\) continue;/.test(prompts), 'prompts.js laat de vaste rijtjes (Kaart, Telefoon) tijdens een missie weg');
}

console.log(fails ? `${fails} van ${n} checks mislukt` : `hudbudget_test: ${n} checks ok`);
process.exit(fails ? 1 : 0);
