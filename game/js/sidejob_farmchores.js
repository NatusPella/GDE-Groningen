// Bijbanen op het land (besluit eigenaar 11-12, punt 5): hooien, melken en fruit plukken op het sidejob-contract van sidejobs.js.
// De regels, de teksten en de beloning staan puur in sidejobfarm_rules.js (getest in scripts/farmchores_test.mjs); dit bestand zoekt
// het land (vindAkker uit sidejob_bieten.js), zet het neer met bestaande modellen (de trekker, de koe uit wildlife.js, het
// boomgaardboompje uit farmcrops3d.js, de hooibaal, de balenwagen en de melkbussen uit sidejobprops3d.js), voedt de regels met de
// invoer en zet de gebeurtenissen om in meldingen, geluid en uitbetaling. Alleen tekst, geen opname. Altijd zomer.
//
// Samen spelen: de klus is van de speler die hem start (eigen voertuig, eigen paneel, eigen beloning en loopbaan, #429). Wie J zei
// bij Meedoen? helpt met E via coopbijbaan.js (helperActie): de hooivorkhulp steekt gemist hooi op, de tweede melker neemt een koe
// over, de tweede plukker plukt een boom. Elke hulp geeft een fooi voor iedereen die meedoet; wie N zei krijgt niets. Wegvallen of
// later aansluiten verandert niets aan wat een speler al heeft verdiend.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { accentVan } from './sidejobprofiel.js';
import { FARM_JOBS, FARM_MESSAGE, HAY, MILK, FRUIT, newRound, stepRound, roundResult, hayFraction, milkMeter, helpHay, helpMilk, helpFruit } from './sidejobfarm_rules.js';
import { HULP_MAX } from './bijbaanhulp.js';
import { wgsToWorld } from './rdnew.js';
import { spawnJobVehicle, vehicleSpeed, euro } from './sidejobkit.js';
import { TRACTOR_MODEL } from './vehicle.js';
import { ankerMetWeg } from './bijbaananker.js';
import { vindAkker } from './sidejob_bieten.js';
import { akkerRijen, rijPositie } from './bietenrules.js';
import { buildCowMesh3D } from './wildlife.js';
import { plantGeometrie, plantMateriaal } from './farmcrops3d.js';
import { GEWASSEN } from './boerderij.js';
import { buildFallenBale, buildHayWagon, buildChurnGroup } from './sidejobprops3d.js';
import { createChoicePanel, keycap } from './choicepanel.js';
import { hoofdspeler } from './spelersregister.js';
import { sfxEvent } from './sfx/haken.js';
import { stingen } from './sfx/stingen.js';
import { dist } from './util.js';

const HELP_R = 12;         // m: zo dicht staat een helper bij de trekker, de koeien of de boom
const MEL_GAP = 3;         // s tussen twee dezelfde meldingen
const plek = (job) => { const [x, y] = wgsToWorld(job.place.lat, job.place.lon); return { x, y }; };
const grond = (map, x, y) => map.groundHeightAt(x, y, 0) || 0;
const terugval = (job) => `Deze klus ligt bij ${job.place.bij} (${job.place.streek}). Ga eerst daarheen, dan staat het startpunt daar.`;

// Eén melding per soort per paar seconden (de regels geven elke stap een gebeurtenis).
function meld(c, key, text, s = 2.2) {
  const d = c.data;
  d.melT = d.melT || {};
  if ((d.melT[key] || -Infinity) > c.world.time) return;
  d.melT[key] = c.world.time + MEL_GAP;
  c.msg(text, s);
}
// Alles wat deze ronde neerzette weer weg: de eigen geometrie en materialen; de gedeelde (koe, boompje, props) blijven.
function ruim(c) {
  const d = c.data;
  if (d.groep) { c.removeMesh(d.groep); d.groep = null; }
  for (const o of d.eigen || []) { try { o.dispose(); } catch (e) { console.warn(e); } } // opruimen mag de klus nooit raken
  d.eigen = [];
}
const eigen = (c, o) => { (c.data.eigen = c.data.eigen || []).push(o); return o; };
function nieuweGroep(c, naam) {
  ruim(c);
  const g = new THREE.Group();
  g.name = naam;
  c.data.groep = c.addMesh(g);
  return g;
}
const meldHelper = (c, h, text) => { if (h && h.slot >= 1 && c.world.coopMeld) c.world.coopMeld(h.slot, text); };

// --- 1. Hooien: trekker, zwaden op een weiland ---------------------------------------------------------------------------------------
const HOOI_STAP = 2;   // m tussen twee plukjes hooi in de wereld
const NUL = new THREE.Matrix4().makeScale(0, 0, 0);

function bouwZwaden(c, rijen) {
  const map = c.world.map;
  const g = nieuweGroep(c, 'hooizwaden');
  const per = Math.ceil(rijen[0].len / HOOI_STAP);
  const geo = eigen(c, new THREE.IcosahedronGeometry(0.55, 0));
  const mat = eigen(c, new THREE.MeshLambertMaterial({ color: 0xcdb85e }));
  const hooi = new THREE.InstancedMesh(geo, mat, rijen.length * per);
  const stopGeo = eigen(c, new THREE.PlaneGeometry(1, 1));
  const stopMat = eigen(c, new THREE.MeshLambertMaterial({ color: 0xb9c46a }));
  const items = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1.5, 0.45, 0.85);
  let n = 0;
  rijen.forEach((r, ri) => {
    const mid = { x: (r.ax + r.bx) / 2, y: (r.ay + r.by) / 2 };
    const strook = new THREE.Mesh(stopGeo, stopMat);
    strook.scale.set(r.len, 3.2, 1);
    strook.rotation.set(-Math.PI / 2, 0, -Math.atan2(r.uy, r.ux));
    strook.position.set(mid.x, grond(map, mid.x, mid.y) + 0.03, mid.y);
    g.add(strook);
    q.setFromEuler(e.set(0, -Math.atan2(r.uy, r.ux), 0));
    for (let i = 0; i < per; i++) {
      const along = (i + 0.5) * HOOI_STAP;
      const x = r.ax + r.ux * along, y = r.ay + r.uy * along;
      m.compose(p.set(x, grond(map, x, y) + 0.18, y), q, s);
      hooi.setMatrixAt(n, m);
      items.push({ ri, along, n, weg: false, gemist: false });
      n++;
    }
  });
  hooi.instanceMatrix.needsUpdate = true;
  g.add(hooi);
  return { hooi, items };
}
// Plukjes tussen from en to op rij ri: opgepikt (weg) of gemist (blijft liggen, de hooivorkhulp kan het nog opsteken).
function markeerHooi(z, ri, from, to, ok) {
  let veranderd = false;
  for (const it of z.items) {
    if (it.ri !== ri || it.weg || it.gemist || it.along > to + 0.5 || it.along < from - HOOI_STAP) continue;
    if (ok) { z.hooi.setMatrixAt(it.n, NUL); it.weg = true; veranderd = true; } else it.gemist = true;
  }
  if (veranderd) z.hooi.instanceMatrix.needsUpdate = true;
}
function steekOp(z, meters) {
  let k = Math.ceil(meters / HOOI_STAP);
  for (const it of z.items) {
    if (k <= 0) break;
    if (!it.gemist || it.weg) continue;
    z.hooi.setMatrixAt(it.n, NUL); it.weg = true; k--;
  }
  z.hooi.instanceMatrix.needsUpdate = true;
}

const hayJob = {
  id: 'hooien',
  name: FARM_JOBS.hooien.name,
  kicker: 'Boerderij',
  color: accentVan('hooien'),
  glyph: 'suikerbieten',
  boss: FARM_JOBS.hooien.boss,
  vehicleWord: 'de trekker',
  blurb: FARM_JOBS.hooien.blurb,
  tagline: FARM_JOBS.hooien.tagline,
  intro: FARM_JOBS.hooien.intro,
  sikkom: (c) => `Hooien (${FARM_JOBS.hooien.firm}): ${c.streak} weilanden zonder gemist hooi`,
  anchor(map) { return ankerMetWeg(map, plek(FARM_JOBS.hooien), true); },
  start(c) {
    if (c.spot && c.spot.fallback) return terugval(FARM_JOBS.hooien);
    const v = spawnJobVehicle(c.world, c.spot.x, c.spot.y, { kind: 'car', model: { ...TRACTOR_MODEL } });
    if (!v) return 'Geen trekker beschikbaar';
    c.vehicle = v;
    c.msg(FARM_JOBS.hooien.boss1, 4);
    return true;
  },
  needsVehicle: () => true,
  round(c) {
    const d = c.data, v = c.vehicle;
    d.ronde = newRound('hooien', c.level, Math.random);
    const s = d.ronde.s;
    const maat = { rijen: s.rijen, len: s.len };
    const veld = vindAkker(c.world.map, { x: v.x, y: v.y }, [70, 110, 170, 260, 400], Math.random, maat);
    if (!veld) { ruim(c); c.skip(`Er ligt vandaag geen weiland vrij bij ${FARM_JOBS.hooien.place.bij}. Straks nog eens.`, 'pech'); return; }
    d.rijen = akkerRijen(veld.center, veld.angle, { rijen: s.rijen, len: s.len, afstand: s.afstand });
    d.zwad = bouwZwaden(c, d.rijen);
    d.balen = [];
    c.timeLeft = 240;
    if (c.round === 0) c.msg('Rij naar het weiland en begin bij het eerste zwad.', 3.5);
  },
  timeout: () => 'de zon zakt en het hooi blijft liggen',
  update(dt, c) {
    const d = c.data, v = c.vehicle, { world } = c;
    if (!d.ronde || !d.zwad || dt <= 0) return;
    const s = d.ronde.s;
    const rij = d.rijen[Math.min(s.rij, d.rijen.length - 1)];
    const pos = rijPositie(rij, v.x, v.y);
    for (const e of stepRound(d.ronde, { along: pos.along, across: pos.across, speed: vehicleSpeed(v) }, dt)) {
      if (e.type === 'pak') markeerHooi(d.zwad, e.rij, e.from, e.to, e.ok);
      else if (e.type === 'tehard' || e.type === 'scheef' || e.type === 'begin') meld(c, e.type, FARM_MESSAGE[e.type]);
      else if (e.type === 'baal') {
        const b = buildFallenBale(0.1 + Math.random() * 0.3);
        const bx = v.x - Math.cos(v.angle) * 4, by = v.y - Math.sin(v.angle) * 4;
        b.position.set(bx, grond(world.map, bx, by), by);
        b.rotation.y = -v.angle;
        d.groep.add(b);
        sfxEvent(world, 'harvest_cut', bx, by);
      } else if (e.type === 'zwad' && !s.done) { c.msg(`Zwad ${e.n} van ${s.rijen} binnen. Draai op de kopakker naar het volgende.`, 2.6); stingen.push(world, 'stap'); }
      else if (e.type === 'done') {
        const r = roundResult(d.ronde);
        c.complete({ base: r.base, tip: r.tip, flawless: r.flawless, text: r.text });
        return;
      }
    }
  },
  // Samen spelen: de hooivorkhulp (te voet of meerijdend, bij de trekker) steekt gemist hooi op.
  helperActie(c, h) {
    const d = c.data, v = c.vehicle;
    if (!d.ronde || !d.zwad || !v || !h) return false;
    if (Math.hypot(h.x - v.x, h.y - v.y) > HELP_R) { meldHelper(c, h, 'Kom bij de trekker staan om te helpen.'); return false; }
    const r = helpHay(d.ronde.s);
    if (!r.ok) { meldHelper(c, h, r.why); return false; }
    steekOp(d.zwad, r.meters);
    const tekst = `Je hooivorkhulp steekt het gemiste hooi op. Extra fooi: ${euro(HAY.helpTip)}.`;
    c.msg(tekst, 2.6);
    meldHelper(c, h, tekst);
    return true;
  },
  view(c) {
    const d = c.data;
    if (!d.ronde || !d.rijen) return {};
    const s = d.ronde.s;
    const rij = d.rijen[Math.min(s.rij, d.rijen.length - 1)];
    const pos = rijPositie(rij, c.vehicle.x, c.vehicle.y);
    const naarBegin = s.voortgang < 1 && (pos.along < -2 || pos.along > 6 || Math.abs(pos.across) > s.tol * 2);
    return {
      marker: naarBegin ? { x: rij.ax, y: rij.ay } : { x: rij.bx, y: rij.by },
      dots: d.rijen.slice(s.rij + 1).map((r) => ({ x: r.ax, y: r.ay })),
      help: s.gemist >= 1 && s.help < HULP_MAX,
      progress: `Hooien · zwad ${Math.min(s.rij + 1, s.rijen)}/${s.rijen} · opgepikt ${Math.round(hayFraction(s) * 100)}% · ${s.balen} balen`,
      goal: { label: naarBegin ? 'Naar het begin van het zwad' : 'Rij het zwad af', desc: `Op het zwad blijven, ${HAY.vMin.toString().replace('.', ',')} tot ${Math.floor(s.vMax)} meter per seconde` },
    };
  },
  stop(c) { ruim(c); c.msg(FARM_JOBS.hooien.bossStop, 3); },
};

// --- 2. Melken: te voet, een rij koeien en het keuzepaneel als meter ----------------------------------------------------------------
let melkPaneel = null;
const paneel = () => melkPaneel || (melkPaneel = createChoicePanel(accentVan('melken')));
const KOE_AFSTAND = 3.2;
const KOE_BEREIK = 2.6;
const TANK_R = 3;
function sluitPaneel(c) { if (melkPaneel) melkPaneel.hide(); c.data.open = false; }

function bouwKoeien(c, s, veld) {
  const map = c.world.map;
  const g = nieuweGroep(c, 'melkrij');
  const ux = Math.cos(veld.angle), uy = Math.sin(veld.angle);
  const n = s.cows.length;
  const koeien = s.cows.map((cow, k) => {
    const off = (k - (n - 1) / 2) * KOE_AFSTAND;
    const x = veld.center.x + ux * off, y = veld.center.y + uy * off;
    const mesh = buildCowMesh3D(0.11 + k * 0.23, k % 3 === 1);
    mesh.position.set(x, grond(map, x, y), y);
    mesh.rotation.y = -(veld.angle + Math.PI / 2);
    g.add(mesh);
    return { x, y, mesh };
  });
  const tx = veld.center.x + ux * ((n - 1) / 2 * KOE_AFSTAND + 4.5), ty = veld.center.y + uy * ((n - 1) / 2 * KOE_AFSTAND + 4.5);
  const bussen = buildChurnGroup(3);
  bussen.position.set(tx, grond(map, tx, ty), ty);
  bussen.rotation.y = -veld.angle;
  g.add(bussen);
  const emmer = new THREE.Mesh(eigen(c, new THREE.CylinderGeometry(0.2, 0.16, 0.3, 8)), eigen(c, new THREE.MeshLambertMaterial({ color: 0xb8bcc0 })));
  g.add(emmer);
  return { koeien, tank: { x: tx, y: ty }, emmer, ux, uy };
}
function zetEmmer(c) {
  const d = c.data, s = d.ronde.s, rij = d.rij;
  const k = Math.min(s.i, rij.koeien.length - 1), koe = rij.koeien[k];
  const x = koe.x - rij.uy * 0.9, y = koe.y + rij.ux * 0.9;
  rij.emmer.position.set(x, grond(c.world.map, x, y) + 0.15, y);
  rij.emmer.visible = s.phase === 'melk';
}
function verf(c) {
  const d = c.data, s = d.ronde.s, cow = s.cows[Math.min(s.i, s.cows.length - 1)];
  paneel().set({
    kicker: `MELKEN · KOE ${Math.min(s.i + 1, s.cows.length)} VAN ${s.cows.length} · ${cow.name.toUpperCase()}`,
    text: d.line || `Trek als het streepje in het gele vak staat. Nog ${s.need - cow.trek} keer bij ${cow.name}.`,
    options: [{ key: '1', label: 'Trekken', note: `${cow.trek} van ${s.need} in de emmer` }],
    meter: { v: milkMeter(s), from: cow.from, to: cow.to },
    flash: d.flash || `In de emmer: ${Math.round(s.liters)} liter`,
    bad: !!d.bad,
    help: `${keycap('1')} trekken · ${keycap('BACKSPACE')} laat maar`,
  });
}

const milkJob = {
  id: 'melken',
  name: FARM_JOBS.melken.name,
  kicker: 'Boerderij',
  color: accentVan('melken'),
  glyph: 'suikerbieten',
  boss: FARM_JOBS.melken.boss,
  vehicleWord: 'je emmer',
  blurb: FARM_JOBS.melken.blurb,
  tagline: FARM_JOBS.melken.tagline,
  intro: FARM_JOBS.melken.intro,
  sikkom: (c) => `Melken (${FARM_JOBS.melken.firm}): ${c.streak} rijen zonder misser`,
  anchor(map) { return ankerMetWeg(map, plek(FARM_JOBS.melken), false); },
  start(c) {
    if (c.spot && c.spot.fallback) return terugval(FARM_JOBS.melken);
    c.msg(FARM_JOBS.melken.boss1, 4);
    return true;
  },
  round(c) {
    const d = c.data;
    sluitPaneel(c);
    d.ronde = newRound('melken', c.level, Math.random);
    const s = d.ronde.s;
    const veld = vindAkker(c.world.map, c.spot, [25, 40, 60, 90, 130], Math.random, { rijen: 1, len: s.cows.length * KOE_AFSTAND + 6 });
    if (!veld) { ruim(c); c.skip(`De wei bij ${FARM_JOBS.melken.place.bij} staat vol. Straks nog eens.`, 'pech'); return; }
    d.rij = bouwKoeien(c, s, veld);
    d.flash = ''; d.bad = false; d.line = '';
    zetEmmer(c);
    c.timeLeft = 150;
    if (c.round === 0) c.msg('Loop naar de eerste koe in de wei.', 3);
  },
  timeout: () => 'de koeien lopen terug de wei in',
  update(dt, c) {
    const { world } = c;
    const d = c.data, s = d.ronde && d.ronde.s, input = world.input, p = hoofdspeler(world);
    if (!s || !d.rij || dt <= 0) return;
    if (s.phase === 'tank') {
      sluitPaneel(c);
      const at = dist(p.x, p.y, d.rij.tank.x, d.rij.tank.y) <= TANK_R && !p.inVehicle;
      for (const e of stepRound(d.ronde, { atTank: at }, dt)) {
        if (e.type === 'done') {
          sfxEvent(world, 'bucket_water', d.rij.tank.x, d.rij.tank.y);
          const r = roundResult(d.ronde);
          c.complete({ base: r.base, tip: r.tip, flawless: r.flawless, text: r.text });
          return;
        }
      }
      return;
    }
    const koe = d.rij.koeien[Math.min(s.i, d.rij.koeien.length - 1)];
    const near = dist(p.x, p.y, koe.x, koe.y) <= KOE_BEREIK && !p.inVehicle && !p.swimming;
    if (!near) {
      if (d.open) sluitPaneel(c);
      if (input.wasPressed('backspace')) { input.consume('backspace'); c.skip('Je laat de koeien even met rust.'); }
      stepRound(d.ronde, { near: false }, dt);
      return;
    }
    if (!d.open) { paneel().show(); d.open = true; }
    world.minigameUntil = world.time + 0.25;
    if (input.wasPressed('backspace') || input.wasPressed('0')) {
      input.consume('backspace'); input.consume('0');
      sluitPaneel(c);
      c.skip('Je zet de emmer neer. De koeien kijken je na.');
      return;
    }
    let pull = false;
    if (input.wasPressed('1')) { input.consume('1'); pull = true; }
    for (const e of stepRound(d.ronde, { near: true, pull }, dt)) {
      if (e.type === 'goed') { d.flash = 'Goed getrokken'; d.bad = false; d.line = ''; sfxEvent(world, 'milking_machine', koe.x, koe.y); }
      else if (e.type === 'mis') { d.flash = FARM_MESSAGE[e.te]; d.bad = true; }
      else if (e.type === 'koe') { c.msg(`${e.name} is gemolken. Op naar de volgende.`, 2.4); stingen.push(world, 'stap'); }
      else if (e.type === 'wegloop') {
        c.msg(FARM_MESSAGE.wegloop(e.name), 3);
        sfxEvent(world, 'cow_moo', koe.x, koe.y);
        koe.mesh.position.x += d.rij.uy * -2.5; koe.mesh.position.z += d.rij.ux * 2.5; // een paar stappen de wei in, geen leed
      } else if (e.type === 'emmervol') { c.msg(FARM_MESSAGE.emmervol, 3); sluitPaneel(c); }
    }
    zetEmmer(c);
    if (s.phase === 'melk' && d.open) verf(c);
  },
  // Samen spelen: de tweede melker neemt een koe over die nog niemand heeft gemolken.
  helperActie(c, h) {
    const d = c.data, s = d.ronde && d.ronde.s;
    if (!s || !d.rij || !h) return false;
    const mid = d.rij.koeien[Math.floor(d.rij.koeien.length / 2)];
    if (Math.hypot(h.x - mid.x, h.y - mid.y) > HELP_R) { meldHelper(c, h, 'Loop naar de koeien in de wei om te helpen.'); return false; }
    const r = helpMilk(s);
    if (!r.ok) { meldHelper(c, h, r.why); return false; }
    sfxEvent(c.world, 'milking_machine', d.rij.koeien[r.cow].x, d.rij.koeien[r.cow].y);
    const tekst = `De tweede melker neemt ${r.name} voor zijn rekening. Extra fooi: ${euro(MILK.helpTip)}.`;
    c.msg(tekst, 2.8);
    meldHelper(c, h, tekst);
    return true;
  },
  view(c) {
    const d = c.data, s = d.ronde && d.ronde.s;
    if (!s || !d.rij) return {};
    if (s.phase === 'tank') {
      return { marker: { x: d.rij.tank.x, y: d.rij.tank.y }, progress: `Melken · ${Math.round(s.liters)} liter in de emmer`, goal: { label: 'Naar de melkbussen', desc: 'Breng de volle emmer weg' } };
    }
    const koe = d.rij.koeien[Math.min(s.i, d.rij.koeien.length - 1)];
    const open = s.cows.some((cow, k) => k > s.i && cow.door == null && cow.trek < s.need && cow.mis < MILK.maxMis);
    return {
      marker: d.open ? null : { x: koe.x, y: koe.y },
      help: open && s.help < HULP_MAX,
      progress: `Melken · koe ${Math.min(s.i + 1, s.cows.length)}/${s.cows.length} · ${Math.round(s.liters)} liter${c.earned ? ` · verdiend ${euro(c.earned)}` : ''}`,
      goal: { label: d.open ? 'Trek op het gele vak' : 'Naar de koe', desc: d.open ? '1 trekt, Backspace laat de koe met rust' : 'Loop naar de koe, tot 2 meter' },
    };
  },
  stop(c) { sluitPaneel(c); ruim(c); c.msg(FARM_JOBS.melken.bossStop, 3); },
};

// --- 3. Fruit plukken: te voet, een boomgaard ---------------------------------------------------------------------------------------
const BOOM_SCHAAL = 2.3;
const fruitGeo = (stadium) => plantGeometrie('fruit', GEWASSEN.fruit, stadium);
// rijp: rood fruit (stadium 3); onrijp: groen fruit (stadium 2); leeg: een boompje zonder fruit (stadium 1, groter geschaald)
function zetBoom(b) {
  const leeg = b.tree.picked;
  b.mesh.geometry = fruitGeo(leeg ? 1 : b.tree.ripe ? 3 : 2);
  const k = leeg ? BOOM_SCHAAL * 1.75 : BOOM_SCHAAL;
  b.mesh.scale.set(k, k, k);
}
function bouwBoomgaard(c, s, veld) {
  const map = c.world.map;
  const g = nieuweGroep(c, 'boomgaard');
  const mat = eigen(c, plantMateriaal());
  const ux = Math.cos(veld.angle), uy = Math.sin(veld.angle), nx = -uy, ny = ux;
  const bomen = s.trees.map((tree, idx) => {
    const r = Math.floor(idx / FRUIT.perRij), j = idx % FRUIT.perRij;
    const a = (j - (FRUIT.perRij - 1) / 2) * FRUIT.afstand, b = (r - (FRUIT.rijen - 1) / 2) * FRUIT.afstand;
    const x = veld.center.x + ux * a + nx * b, y = veld.center.y + uy * a + ny * b;
    const mesh = new THREE.Mesh(fruitGeo(3), mat);
    mesh.position.set(x, grond(map, x, y), y);
    mesh.rotation.y = idx * 1.3;
    g.add(mesh);
    const boom = { x, y, mesh, tree, idx };
    zetBoom(boom);
    return boom;
  });
  const wa = ((FRUIT.perRij - 1) / 2) * FRUIT.afstand + 8;
  const wx = veld.center.x + ux * wa, wy = veld.center.y + uy * wa;
  const wagen = buildHayWagon(0);
  wagen.position.set(wx, grond(map, wx, wy), wy);
  wagen.rotation.y = -veld.angle;
  g.add(wagen);
  return { bomen, wagen: { x: wx, y: wy } };
}
function boomBij(c, x, y, r = FRUIT.bereik) {
  let best = null, bd = r;
  for (const b of (c.data.gaard && c.data.gaard.bomen) || []) {
    const dd = Math.hypot(b.x - x, b.y - y);
    if (dd < bd) { bd = dd; best = b; }
  }
  return best;
}
function verwerk(c, events) {
  const d = c.data, { world } = c;
  for (const e of events) {
    const boom = Number.isInteger(e.idx) ? d.gaard.bomen[e.idx] : null;
    if (e.type === 'geplukt') {
      zetBoom(boom);
      sfxEvent(world, 'ui_item_pickup', boom.x, boom.y);
      if (e.n < e.need) c.msg(`${e.by ? 'Je mede-plukker vult de kist' : 'In de kist'}: ${e.n} van ${e.need}.`, 1.8);
    } else if (e.type === 'onrijp' && !e.by) meld(c, 'onrijp', FARM_MESSAGE.onrijp, 2.4);
    else if (e.type === 'leeg' && !e.by) meld(c, 'leeg', FARM_MESSAGE.leeg, 1.8);
    else if (e.type === 'kistvol') { c.msg(FARM_MESSAGE.kistvol, 3); stingen.push(world, 'stap'); }
  }
}

const fruitJob = {
  id: 'fruitplukken',
  name: FARM_JOBS.fruitplukken.name,
  kicker: 'Boerderij',
  color: accentVan('fruitplukken'),
  glyph: 'suikerbieten',
  boss: FARM_JOBS.fruitplukken.boss,
  vehicleWord: 'je kist',
  blurb: FARM_JOBS.fruitplukken.blurb,
  tagline: FARM_JOBS.fruitplukken.tagline,
  intro: FARM_JOBS.fruitplukken.intro,
  sikkom: (c) => `Fruit plukken (${FARM_JOBS.fruitplukken.firm}): ${c.streak} kisten zonder groen fruit`,
  anchor(map) { return ankerMetWeg(map, plek(FARM_JOBS.fruitplukken), false); },
  start(c) {
    if (c.spot && c.spot.fallback) return terugval(FARM_JOBS.fruitplukken);
    c.msg(FARM_JOBS.fruitplukken.boss1, 4);
    return true;
  },
  round(c) {
    const d = c.data;
    d.ronde = newRound('fruitplukken', c.level, Math.random);
    const s = d.ronde.s;
    // de boomgaard blijft dezelfde plek; elke ronde hangt er nieuw rijp fruit aan andere bomen
    const veld = d.veld || vindAkker(c.world.map, c.spot, [30, 50, 80, 120, 180], Math.random, { rijen: FRUIT.rijen, len: (FRUIT.perRij - 1) * FRUIT.afstand + 10 });
    if (!veld) { ruim(c); c.skip(`De boomgaard bij ${FARM_JOBS.fruitplukken.place.bij} is nog niet klaar. Straks nog eens.`, 'pech'); return; }
    d.veld = veld;
    d.gaard = bouwBoomgaard(c, s, veld);
    c.timeLeft = 150;
    if (c.round === 0) c.msg('Loop de boomgaard in en zoek de bomen met rood fruit.', 3);
  },
  timeout: () => 'de kist bleef halfvol staan',
  update(dt, c) {
    const d = c.data, s = d.ronde && d.ronde.s, p = hoofdspeler(c.world);
    if (!s || !d.gaard || s.phase !== 'wagen') return;
    const at = dist(p.x, p.y, d.gaard.wagen.x, d.gaard.wagen.y) <= FRUIT.wagenR + 1.5 && !p.inVehicle;
    for (const e of stepRound(d.ronde, { atWagon: at }, dt)) {
      if (e.type === 'done') {
        sfxEvent(c.world, 'grain_pour', d.gaard.wagen.x, d.gaard.wagen.y);
        const r = roundResult(d.ronde);
        c.complete({ base: r.base, tip: r.tip, flawless: r.flawless, text: r.text });
        return;
      }
    }
  },
  interact(c) {
    const d = c.data, s = d.ronde && d.ronde.s, p = hoofdspeler(c.world);
    if (!s || !d.gaard || s.phase !== 'pluk' || p.inVehicle) return false;
    const boom = boomBij(c, p.x, p.y);
    if (!boom) return false;
    verwerk(c, stepRound(d.ronde, { pick: boom.idx }, 0));
    return true;
  },
  prompt(c) {
    const d = c.data, s = d.ronde && d.ronde.s, p = hoofdspeler(c.world);
    if (!s || !d.gaard || s.phase !== 'pluk' || p.inVehicle) return null;
    const boom = boomBij(c, p.x, p.y);
    if (!boom) return null;
    return { id: 'fruit-pluk', x: boom.x, y: boom.y, h: 3.2, key: 'E', label: 'Plukken', sub: `kist ${s.kist} van ${s.need}` };
  },
  // Samen spelen: de tweede plukker plukt de boom waar hij bij staat. Groen fruit kost hem niets.
  helperActie(c, h) {
    const d = c.data, s = d.ronde && d.ronde.s;
    if (!s || !d.gaard || !h) return false;
    const boom = boomBij(c, h.x, h.y, FRUIT.bereik + 0.4);
    if (!boom) { meldHelper(c, h, 'Ga bij een boom met rood fruit staan.'); return false; }
    const r = helpFruit(s, boom.idx);
    verwerk(c, r.events);
    if (!r.ok) { meldHelper(c, h, r.why); return false; }
    if (s.help <= HULP_MAX) meldHelper(c, h, `Geplukt. Extra fooi: ${euro(FRUIT.helpTip)}.`);
    return true;
  },
  view(c) {
    const d = c.data, s = d.ronde && d.ronde.s;
    if (!s || !d.gaard) return {};
    if (s.phase === 'wagen') {
      return { marker: { x: d.gaard.wagen.x, y: d.gaard.wagen.y }, progress: `Fruit plukken · kist vol (${s.kist})`, goal: { label: 'Naar de wagen', desc: 'Breng de volle kist naar de wagen' } };
    }
    const open = d.gaard.bomen.filter((b) => b.tree.ripe && !b.tree.picked);
    return {
      marker: null,
      dots: open.map((b) => ({ x: b.x, y: b.y })),
      help: true,
      progress: `Fruit plukken · kist ${s.kist}/${s.need}${s.onrijp ? ` · ${s.onrijp} keer groen` : ''}${c.earned ? ` · verdiend ${euro(c.earned)}` : ''}`,
      goal: { label: 'Pluk het rode fruit', desc: '{E} plukt bij de boom. Groen laat je hangen.' },
    };
  },
  stop(c) { ruim(c); c.msg(FARM_JOBS.fruitplukken.bossStop, 3); },
};

export const FARM_CHORE_JOBS = [hayJob, milkJob, fruitJob];
