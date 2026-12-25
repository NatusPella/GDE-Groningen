// De heli-ringtocht tegen elkaar (#1586, #443): een baanwedstrijd (soort 'baan', coopwedstrijdbaan.js) boven Stad. Iedereen die meedoet vliegt zijn EIGEN helikopter
// door dezelfde ringen (de tour van de Ballonjacht, heliplan.js), vanaf een vliegende start naast elkaar boven het UMCG, met een gezamenlijk aftellen. Wie de
// wedstrijd opende of een gast: iedereen kan hem starten (E bij het UMCG-dek; een gast vraagt het aan de gastheer, gastPlek), de anderen krijgen "Meedoen?".
// Een gast vliegt zelf: zijn heli draait bij de gastheer door zijn proxy (coopbestuur.js, flyHeli met zijn eigen invoer). De gastheer houdt per speler de
// ringen bij met dezelfde ringregel als de solo-vlucht (heliringrules.js) en meldt de voortgang aan de baanlaag, die de stand, de uitslag en de prijs per plek
// (in ieders eigen portemonnee en loopbaan Lucht) rekent. De gast tekent de ringen zelf uit het bericht van de gastheer (kodeerRingen).
// Alleen is het gewoon de Ballonjacht met Dokter Dijkstra (helirun.js, `solo`).
import { holdStartLock } from './startlock.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene, disposeObject } from './scene3d.js';
import { registreerWedstrijd, zetWedGastHaken, wedNodigUit, wedNuStarten, wedHostBaan, wedBaanStand, wedScoreStop, wedHostStopRegel, wedHostVerlaat } from './multiplayerwedstrijd.js';
import { createBoard, key, fmtTime, stopPressed, gameUi } from './minigamekit.js';
import { activityBlock } from './activitykit.js';
import { loopbaanVerdien } from './loopbaanlive.js';
import { hoofdspeler } from './spelersregister.js';
import { lichaamVan, bestuurInstappenIn, bestuurLos } from './coopbestuur.js';
import { helipadInfo } from './skyprops.js';
import { makeHeli, HELI_MODEL } from './heliflight.js';
import { makePlan, clearRings, RING_R } from './heliplan.js';
import { escapeHtml as esc } from './htmlescape.js';
import { ruimHelisOp, heeftOpruimHeli, kodeerRingen, leesRingen, maakVlieger, tikVlieger, startRij, ringTekst, TOCHT_CAP_S, NA_EERSTE_S } from './heliringrules.js';
import { devWarn } from './devwarn.js';
import { euro } from './geldtekst.js';

const NAAM = 'Heli-ringtocht';
const COUNTDOWN = 4;
const MAX_DEELN = 4;
const REACH = 40; // m: zo dicht bij het UMCG-dek zie je de start
const KLEUREN = ['#e8e6e0', '#f2c230', '#5aa0e0', '#e0644a'];

let run = null;      // de lopende tocht bij de gastheer
let board = null;
let hudT = 0;
let soloStart = null; // helirun.js: de gewone Ballonjacht voor wie alleen is
let wereld = null;
let tekening = null;  // { sleutel, groep, ringen, meshes } de ringen in de scene (gastheer en gast)

export const zetHeliRingSolo = (f) => { soloStart = f; };

const MAT = {
  next: new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: 0.95, fog: false }),
  later: new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.55, fog: false }),
  done: new THREE.MeshBasicMaterial({ color: 0x5dff7a, transparent: true, opacity: 0.8, fog: false }),
};
const GEO = new THREE.TorusGeometry(RING_R, 0.5, 8, 44);

const dek = (w) => helipadInfo(w.map);
const dichtbij = (w, p) => { const d = dek(w); return !!d && !!p && Math.hypot(p.x - d.x, p.y - d.y) <= REACH; };
const eigenPunt = (w) => { const p = hoofdspeler(w); return (p && (p.inVehicle || p)) || null; };

// Het plan: alle ringen van de tour, met wie er boven de daken blijft en op welke hoogte (de gastheer); de gast leest dat uit het bericht.
function maakRingen(w) {
  const d = dek(w);
  if (!d) return null;
  const plan = makePlan('ballonjacht', { umcg: { id: 'umcg', x: d.x, y: d.y, deck: d.deck } });
  const leg = plan.legs.find((l) => l.kind === 'rings');
  const alle = leg.rings.slice();
  clearRings(plan, w.map, { x: d.x, y: d.y });
  return { alle, ringen: leg.rings, dek: d };
}

// --- de ringen in de scene (gastheer en gast) ------------------------------------

function wisTekening() {
  if (!tekening) return;
  const sc = getScene();
  if (sc && tekening.groep) { sc.remove(tekening.groep); try { disposeObject(tekening.groep); } catch (e) { devWarn('heliringwedstrijd', e); } }
  tekening = null;
}
function zetTekening(sleutel, ringen) {
  if (tekening && tekening.sleutel === sleutel) return;
  wisTekening();
  const sc = getScene();
  if (!sc || !ringen || !ringen.length) return;
  const groep = new THREE.Group();
  groep.name = 'heliring-ringen';
  const meshes = ringen.map((r) => {
    const m = new THREE.Mesh(GEO, MAT.later);
    m.position.set(r.x, r.z, r.y);
    m.rotation.y = -r.yaw + Math.PI / 2;
    groep.add(m);
    return m;
  });
  sc.add(groep);
  tekening = { sleutel, groep, ringen, meshes };
}
function kleurRingen(volgende) {
  if (!tekening) return;
  tekening.meshes.forEach((m, i) => { const mat = i < volgende ? MAT.done : i === volgende ? MAT.next : MAT.later; if (m.material !== mat) m.material = mat; m.visible = i >= volgende - 1; });
}

// --- de gastheer: start, tik, einde -------------------------------------------------

function autoVan(w, d) {
  if (!d.slot) { const h = hoofdspeler(w); return h ? h.inVehicle : null; }
  const l = lichaamVan(w, d.slot);
  return l ? l.inVeh || l.inVehicle || null : null;
}

function ruimHelis(w) { ruimHelisOp(w.vehicles || []); }

function start(w, sc) {
  if (run) return false;
  const deeln = sc.deeln.slice(0, MAX_DEELN).map((d) => ({ ...d }));
  const r = deeln.length ? maakRingen(w) : null;
  if (!r) return false;
  ruimHelis(w);
  const rij = startRij({ x: r.dek.x, y: r.dek.y, deck: r.dek.deck }, r.ringen[0], deeln.length);
  const vliegers = deeln.map((d, k) => {
    const p = rij[k];
    const auto = makeHeli(p.x, p.y, p.z, p.angle, { ...HELI_MODEL, color: KLEUREN[k % KLEUREN.length] });
    auto.onGround = false; auto.airborne = true; auto.rotor = 1; auto.heliRingCar = true; auto.missionCar = true;
    auto.groundZ = w.map.groundHeightAt ? w.map.groundHeightAt(p.x, p.y, 0) : 0;
    w.vehicles.push(auto);
    return { ...maakVlieger(d.slot), naam: d.naam, auto };
  });
  sc.cps = r.ringen.length; // een ring die niet boven de daken past valt weg: de baanlaag telt de ringen die er echt hangen
  const hostMee = deeln.some((d) => d.slot === 0);
  if (hostMee) {
    const p = hoofdspeler(w), ik = vliegers.find((d) => !d.slot);
    if (p && ik) {
      if (p.inVehicle && p.inVehicle !== ik.auto) p.exitVehicle(w.map, w);
      p.x = ik.auto.x; p.y = ik.auto.y;
      p.enterVehicle(ik.auto, w);
    }
  }
  for (const d of vliegers) {
    if (!d.slot) continue;
    const l = lichaamVan(w, d.slot);
    if (l) { l.x = d.auto.x; l.y = d.auto.y; l.angle = d.auto.angle || 0; l.vx = 0; l.vy = 0; }
    const erin = bestuurInstappenIn(w, d.slot, d.auto);
    if (!erin.gedaan && w.coopMeld) w.coopMeld(d.slot, 'Stap in je heli en druk op {E}: bij het aftellen gaat iedereen samen weg.');
  }
  if (!board) board = createBoard(NAAM, '#e0644a');
  board.show();
  run = { deeln: vliegers, ringen: r.ringen, alle: r.alle, af: COUNTDOWN, said: null, t: 0, gestopt: false, sc, w, kode: kodeerRingen(r.alle, r.ringen) };
  zetTekening('host', r.ringen);
  return true;
}

function tik(w, dt) {
  const r = run;
  if (stopPressed(w.input) && !r.hostWeg) { // Backspace stopt alleen wie meedoet, en alleen zichzelf zolang anderen vliegen (ADR 0069, audit 13-12)
    const regel = wedHostStopRegel(w, r.deeln.some((d) => !d.slot));
    if (regel === 'allen') { if (!r.gestopt) { r.gestopt = true; wedScoreStop(w); } return; }
    if (regel === 'zelf') { r.hostWeg = true; wedHostVerlaat(w); w.addMessage('Je doet niet meer mee met de ringtocht. De anderen vliegen door.', 3); }
  }
  if (r.gestopt) return;
  if (r.af > 0) {
    r.af -= dt;
    for (const d of r.deeln) if (d.auto) { d.auto.speed = 0; d.auto.vz = 0; }
    holdStartLock(w, r.deeln.map((d) => d.auto), r.af > 0 ? w.time + 0.25 : 0);
    const sec = Math.max(0, Math.ceil(r.af - 0.5));
    if (r.said !== sec) {
      r.said = sec;
      const tekst = sec > 0 ? String(sec) : 'VLIEGEN!';
      for (const d of r.deeln) if (d.slot && w.coopMeld) w.coopMeld(d.slot, tekst);
      if (r.deeln.some((d) => !d.slot)) w.addMessage(tekst, sec > 0 ? 0.5 : 1.4, { key: 'heliring-count', exact: true });
    }
    kleurRingen(0);
    if ((hudT -= dt) <= 0) { hudT = 0.1; hud(w); }
    return;
  }
  r.t += dt;
  for (const d of r.deeln) {
    if (d.klaar) continue;
    const a = autoVan(w, d);
    if (!a) continue; // wie (nog) niet zit staat stil aan de start
    const was = d.st.ring;
    const ev = tikVlieger(d, r.ringen, { x: a.x, y: a.y, z: a.z }, r.t);
    if (ev && d.slot && w.coopMeld && d.st.ring !== was) w.coopMeld(d.slot, ev.klaar ? 'Binnen! De anderen vliegen door.' : `Ring ${d.st.ring}/${r.ringen.length}`);
    const volgende = r.ringen[d.st.ring];
    const vorige = d.st.ring > 0 ? r.ringen[d.st.ring - 1] : null;
    const s = volgende && vorige ? Math.max(0, Math.hypot(volgende.x - vorige.x, volgende.y - vorige.y) - Math.hypot(volgende.x - a.x, volgende.y - a.y)) : 0;
    wedHostBaan(w, d.slot, { cp: d.st.ring, s, klaar: d.klaar, tijd: d.tijd });
  }
  const ik = r.deeln.find((d) => !d.slot);
  kleurRingen(ik ? ik.st.ring : 0);
  if ((hudT -= dt) <= 0) { hudT = 0.1; hud(w); }
}

function hud(w) {
  if (!run || !board) return;
  const r = run, stand = wedBaanStand(w), n = r.ringen.length;
  const mijn = stand.find((x) => x.slot === 0) || null;
  const ik = r.deeln.find((d) => !d.slot);
  const regels = stand.map((s) => `<span>${s.weg ? '<s>' : ''}${s.plek}. ${esc(String(s.naam).slice(0, 12))} <b>${s.klaar && s.tijd != null ? fmtTime(Math.max(0, s.tijd)) : `${Math.min(s.cp, n)}/${n}`}</b>${s.weg ? '</s>' : ''}</span>`).join('');
  board.set({
    row: `<span>Tijd <b>${fmtTime(Math.max(0, r.t))}</b></span><span>Plaats <b>${mijn ? mijn.plek : '-'}/${stand.length || r.deeln.length}</b></span><span>Ring <b>${mijn ? Math.min(mijn.cp + 1, n) : 0}/${n}</b></span>`,
    cells: Array.from({ length: n }, (_, i) => ({ t: i + 1, cls: i < (mijn ? mijn.cp : 0) ? 'good' : i === (mijn ? mijn.cp : 0) ? 'on' : '' })),
    flash: ik && ik.gemist ? `${ringTekst(ik, n)}` : '',
    extra: regels || '',
    help: `${key('BACKSPACE')} stopt jouw deelname`,
  });
}

function eind(w, res) {
  const r = run;
  run = null;
  wisTekening();
  holdStartLock(w, [], 0);
  if (board) board.hide();
  if (res && r) {
    const jij = res.jij;
    if (jij) loopbaanVerdien(w, 'lucht', jij.geld, { xp: jij.xp, n: 1, uniek: 'heliring', deel: false });
    if (jij && jij.geld > 0) w.addMessage(`Beloning: ${euro(jij.geld)}`, 4);
    gameUi.showBanner({
      kind: jij && jij.plek === 1 ? 'pass' : 'fail',
      title: jij && jij.plek === 1 ? 'WINNAAR VAN DE HELI-RINGTOCHT' : 'De heli-ringtocht is gevlogen',
      reason: jij && jij.weg ? 'Je stopte onderweg: de rest vloog door.' : jij && jij.fin ? 'Iedereen dezelfde ringen, elk een eigen heli' : 'Niet alle ringen gehad voor de tijd om was',
      reward: jij ? jij.geld : 0, stats: res.rijen.map((x) => [`${x.plek}. ${x.naam}`, x.tekst || '']),
    });
  } else w.addMessage('Heli-ringtocht gestopt', 2.5);
  if (r) ruimHelis(w);
}

// --- de koppeling aan de wedstrijdlaag ------------------------------------------------

registreerWedstrijd('heli', {
  naam: NAAM, soort: 'baan', vak: 'lucht', minSpelers: 2,
  opties: () => ({ cps: 11, cpNaam: 'ringen', cap: TOCHT_CAP_S, naEerste: NA_EERSTE_S }),
  start: (w, sc) => start(w, sc),
  plek: (w) => { const d = dek(w); return d ? { x: d.x, y: d.y } : { x: 0, y: 0 }; },
  gastPlek: (w, x, y) => dichtbij(w, { x, y }),
  extra: () => ({ v: run ? run.kode : '' }),
  // een gast valt weg: hij blijft in zijn heli (in de lucht stap je niet uit) maar telt niet meer mee; de rest vliegt door
  weg: () => true,
  eind: (w, res) => eind(w, res),
  solo: (w) => (soloStart ? soloStart(w) : false), // niemand deed mee: dan is het de gewone Ballonjacht
});
// Een gast bij het UMCG-dek kan de wedstrijd zelf aanvragen (#452).
zetWedGastHaken('heli', { vanuitVoertuig: true, dichtbij: (w) => !run && dichtbij(w, eigenPunt(w)) });

// De E bij het dek (helirun.js tryHeliSpotInteract): met gasten in de sessie eerst "Meedoen?", anders de gewone Ballonjacht. Geeft true als de wedstrijd het afhandelde.
export function heliRingInteract(w) {
  if (run) return true;
  const why = activityBlock(w);
  if (why) return false;
  const uit = wedNodigUit(w, 'heli');
  if (uit.ok) { if (uit.reden === 'wacht') wedNuStarten(w); return true; }
  return false;
}

// Elke frame: de gastheer telt en kleurt, een gast tekent de ringen uit het bericht van de gastheer (main.js, helirun.js updateHeliSpot).
export function heliRingTik(w, dt) {
  wereld = w;
  if (run) { tik(w, dt); return; }
  if (w.vehicles && heeftOpruimHeli(w.vehicles)) ruimHelisOp(w.vehicles); // een heli met een inzittende van een eerdere tocht gaat weg zodra hij leeg is (audit 13-12)
  const G = w.coopWedGast;
  const B = G && G.baan && G.baan.id === 'heli' ? G.baan : null;
  if (!B) { if (tekening && tekening.sleutel !== 'host') wisTekening(); return; }
  if (!(tekening && tekening.sleutel === `gast:${B.v}`)) { // dezelfde ringen staan er al: geen nieuw plan elk beeld (audit 13-12)
    const d = dek(w);
    const plan = d ? makePlan('ballonjacht', { umcg: { id: 'umcg', x: d.x, y: d.y, deck: d.deck } }) : null;
    const leg = plan && plan.legs.find((l) => l.kind === 'rings');
    const ringen = leg ? leesRingen(leg.rings, B.v, { x: d.x, y: d.y }) : null;
    if (!ringen) return;
    zetTekening(`gast:${B.v}`, ringen);
  }
  const mijn = w.coopNet && w.coopNet.session ? w.coopNet.session.slot : -1;
  const rij = (B.stand || []).find((x) => x.slot === mijn);
  kleurRingen(rij ? rij.banen | 0 : 0);
}

export const heliRingBezig = () => !!run;

// Beeldscene (#1586, window.__heliring.samenDemo): n helis op de startlijn met de ringen erachter, zoals de gast ze ziet, zonder net; de speler staat erachter.
let demoRingen = null;
function demo(w, n = 3) {
  const r = maakRingen(w);
  if (!r) return false;
  demoRingen = r.ringen.map((q) => ({ x: q.x, y: q.y, z: q.z || 0 }));
  wisTekening();
  zetTekening('demo', r.ringen);
  kleurRingen(0);
  startRij({ x: r.dek.x, y: r.dek.y, deck: r.dek.deck }, r.ringen[0], Math.max(1, Math.min(MAX_DEELN, n))).forEach((p, k) => {
    const h = makeHeli(p.x, p.y, p.z, p.angle, { ...HELI_MODEL, color: KLEUREN[k % KLEUREN.length] });
    h.onGround = false; h.airborne = true; h.rotor = 1; h.heliRingCar = true; h.missionCar = true;
    w.vehicles.push(h);
  });
  const p = hoofdspeler(w), a = Math.atan2(r.ringen[0].y - r.dek.y, r.ringen[0].x - r.dek.x);
  if (p) { p.x = r.dek.x - Math.cos(a) * 12; p.y = r.dek.y - Math.sin(a) * 12; p.angle = a; }
  w.camYaw = a;
  return true;
}
if (typeof window !== 'undefined') window.__heliring = { samenDemo: (n) => (wereld ? demo(wereld, n) : false), demoRingen: () => demoRingen };
