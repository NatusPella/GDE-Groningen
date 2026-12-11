import { hoofdspeler } from './players.js';
import * as THREE from 'three';
// Zijmissies uit stadmissies.js (#26) op het sidejob-contract van sidejobs.js. De regels
// zijn puur; deze adapter zet plekken en voertuig neer, voedt de regels met snelheid,
// remvertraging en bochtkracht en vertaalt hun gebeurtenissen naar meldingen, HUD en
// uitbetaling. Vijf missies: Museumbus (Nationaal Busmuseum), Suikerbieten (Hoogkerk),
// Herstelploeg (Dorpshuis Noord, Hogeland), Live bij Radio Noordkust (OOGTV) en Rave in
// het Telefoonhuis (te voet, volumeregeling in een paneel).
import {
  STAD_MISSIES, startStadRonde, stapStadRonde, stadRondeResultaat, STAD_DOELEN, STAD_MELDING, RAVE_LENGTH, raveBand, stadKentHulp, stadHulpMogelijk, stadHulpRonde,
} from './stadmissies.js';
import { wgsToWorld } from './rdnew.js';
import { spawnJobVehicle, randomStreetPoint, vehicleSpeed, namedBuildingSpot, euro } from './sidejobkit.js';
import { createChoicePanel, keycap } from './choicepanel.js';
import { dist } from './util.js';

const STAD = { x: 213.81, y: 9.9 };
// #976: de bietencampagne rijdt met een vrachtauto en een oplegger vol bieten, niet met
// een bestelbusje. De vrachtwagen is een echte truck (zwaar, traag, weinig wendbaar) en de
// oplegger staat er zichtbaar achter; de bietenhoop groeit bij het laden en slinkt als er
// bieten van de kar rollen.
export const BEET_TRUCK = { name: 'truck', len: 6.8, wid: 2.5, maxSpeed: 18, accel: 3.2, brake: 12, turnRate: 1.25, color: '#1e9e56' };
export const BEET_TRAILER = { len: 8.4, wid: 2.55, hoog: 1.55, gap: 0.5 };
// De vulling van de hoop: tijdens het laden de laadstand, daarna de lading die overblijft.
export function bietenVulling(fase, fill, load) {
  const k = fase === 'laden' ? fill : (Number.isFinite(load) ? load / 100 : 0);
  return Math.max(0, Math.min(1, Number.isFinite(k) ? k : 0));
}
const MODELS = {
  oudebus: { kind: 'bus', model: { name: 'bus', len: 9.4, wid: 2.4, maxSpeed: 14, accel: 2.6, brake: 8, turnRate: 1.0, color: '#b9552b' } },
  vrachtwagen: { kind: 'car', model: BEET_TRUCK },
  bestelbus: { kind: 'car', model: { name: 'van', len: 5.4, wid: 2.1, maxSpeed: 24, accel: 6, brake: 18, turnRate: 1.9, color: '#d8a31c' } },
  camerabus: { kind: 'car', model: { name: 'van', len: 5.6, wid: 2.1, maxSpeed: 26, accel: 6.5, brake: 18, turnRate: 1.9, color: '#e8e6e0' } },
};
const KLEUR = { museumbus: '#b9552b', suikerbieten: '#7a8a3a', herstelploeg: '#d8a31c', oogtv: '#3b8ad0', telefoonrave: '#b04ad0', vandermeden: '#8fb8a8', schouwburg: '#c0392b', bernardrit: '#9a7a4a' };
const BAAS = { museumbus: 'Conservator Wielema', suikerbieten: 'Opzichter Bietenbult', herstelploeg: 'Voorman Stutter', oogtv: 'Verslaggever Wendt', telefoonrave: 'Organisator Kiepkap', vandermeden: 'Portier Stilman', schouwburg: 'Portier Kleppe', bernardrit: 'Bernhard' };
const DOEL_NAAM = {
  museumbus: ['Dorpsfeest Oost', 'Tentoonstelling Zuid'],
  suikerbieten: ['de bietenhoop', 'de suikerfabriek'],
  herstelploeg: ['het eerste dorpshuis', 'het tweede dorpshuis', 'het derde dorpshuis'],
  oogtv: ['live-plek 1', 'live-plek 2', 'live-plek 3'],
  vandermeden: ['de hoofdpoort', 'de tuinpoort'],
  schouwburg: ['de eerste hoek', 'de tweede hoek', 'de derde hoek'],
  bernardrit: ['het eerste bankje', 'het tweede bankje'],
};

function plek(map, regel) {
  if (regel.plek.wgs) {
    const [x, y] = wgsToWorld(regel.plek.wgs[0], regel.plek.wgs[1]);
    return { x, y };
  }
  if (regel.plek.gebouw) {
    const s = namedBuildingSpot(map, regel.plek.gebouw);
    if (s) return { x: s.x, y: s.y };
    const o = map.findOpenSpawn(regel.plek.fallback[0], regel.plek.fallback[1], 80);
    return o ? { x: o.x, y: o.y } : { x: regel.plek.fallback[0], y: regel.plek.fallback[1] };
  }
  return STAD;
}

// --- de bietenoplegger (#976) -------------------------------------------------------------
// Een kipoplegger met hoge zeilen en een berg bieten. De hoop is één geschaalde vorm met
// een paar losse bieten erop: goedkoop, en van een afstand leest hij als een volle kar.
function maakBietenoplegger() {
  const g = new THREE.Group();
  g.name = 'bietenoplegger';
  const body = new THREE.Mesh(new THREE.BoxGeometry(BEET_TRAILER.len, BEET_TRAILER.hoog, BEET_TRAILER.wid), new THREE.MeshLambertMaterial({ color: 0x1e9e56 }));
  body.position.set(0, 0.95 + BEET_TRAILER.hoog / 2, 0);
  g.add(body);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(BEET_TRAILER.len, 0.28, BEET_TRAILER.wid * 0.78), new THREE.MeshLambertMaterial({ color: 0x2b2b2e }));
  chassis.position.set(0, 0.66, 0);
  g.add(chassis);
  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.3, 10);
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1c });
  for (const dx of [-0.9, 0, 0.9]) for (const side of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(dx - BEET_TRAILER.len * 0.18, 0.48, side * (BEET_TRAILER.wid / 2 - 0.08));
    g.add(w);
  }
  // de berg bieten: een platgedrukte vorm plus losse knollen, samen in één schaalgroep
  const heap = new THREE.Group();
  heap.position.set(0, 1.02 + BEET_TRAILER.hoog * 0.42, 0);
  const hoop = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x9a5a3c }));
  hoop.scale.set(BEET_TRAILER.len * 0.44, 1.15, BEET_TRAILER.wid * 0.42);
  heap.add(hoop);
  const knolGeo = new THREE.IcosahedronGeometry(0.34, 0);
  const knolMat = new THREE.MeshLambertMaterial({ color: 0xb06a44 });
  for (let i = 0; i < 9; i++) {
    const k = new THREE.Mesh(knolGeo, knolMat);
    const a = (i / 9) * Math.PI * 2;
    k.position.set(Math.cos(a) * BEET_TRAILER.len * 0.3, 0.55 + (i % 3) * 0.16, Math.sin(a) * BEET_TRAILER.wid * 0.28);
    heap.add(k);
  }
  g.add(heap);
  return { group: g, heap };
}

function zetBietenoplegger(c, vulling) {
  const d = c.data;
  if (!d.oplegger || !c.vehicle) return;
  const v = c.vehicle, afstand = v.model.len / 2 + BEET_TRAILER.len / 2 + BEET_TRAILER.gap;
  d.oplegger.group.position.set(v.x - Math.cos(v.angle) * afstand, v.gz || 0, v.y - Math.sin(v.angle) * afstand);
  d.oplegger.group.rotation.set(0, -v.angle, 0);
  d.oplegger.heap.scale.y = 0.14 + 0.86 * bietenVulling(vulling.fase, vulling.fill, vulling.load);
  d.oplegger.heap.visible = d.oplegger.heap.scale.y > 0.16;
}

function ruimBietenoplegger(c) {
  const d = c && c.data;
  if (d && d.oplegger && c.removeMesh) { c.removeMesh(d.oplegger.group); d.oplegger.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); d.oplegger = null; }
}

function maakRit(regel) {
  const id = regel.id;
  const voertuig = MODELS[regel.voertuig];
  const doelen = STAD_DOELEN[id];
  return {
    id, name: regel.naam, color: KLEUR[id], glyph: id, boss: BAAS[id], vehicleWord: 'je voertuig',
    kicker: 'Zijmissie', blurb: regel.blurb, tagline: regel.tagline, intro: regel.intro,
    sikkom: (c) => `${regel.naam} (${regel.bedrijf}): ${c.streak} ritten zonder gedoe`,

    anchor(map) {
      const p = plek(map, regel);
      const rp = map.nearestRoadPoint(p.x, p.y, 400, true);
      // no road loaded there yet (the spot lies outside the city tiles): sidejobs.js looks again once it is
      return rp ? { x: rp.x, y: rp.y } : { x: p.x, y: p.y, fallback: true };
    },

    start(c) {
      const v = spawnJobVehicle(c.world, c.spot.x, c.spot.y, voertuig);
      if (!v) return 'Geen voertuig beschikbaar';
      c.vehicle = v;
      // #976: de bietenrit krijgt een zichtbare oplegger met een berg bieten achter de truck
      if (id === 'suikerbieten' && c.addMesh) {
        const op = maakBietenoplegger();
        c.addMesh(op.group);
        c.data.oplegger = op;
      }
      return true;
    },

    needsVehicle: () => true,

    round(c) {
      const d = c.data;
      d.ronde = startStadRonde(id, c.level);
      const n = doelen.total(d.ronde.s);
      d.doelen = [];
      let x = c.vehicle.x, y = c.vehicle.y;
      for (let k = 0; k < n; k++) {
        // Suikerbieten: de hoop ligt bij de start, de fabriek verderop.
        const p = id === 'suikerbieten' && k === 0 ? { x, y } : randomStreetPoint(c.world.map, x, y, 220, 520, { drivable: true }) || { x: x + 260, y };
        d.doelen.push({ x: p.x, y: p.y });
        x = p.x; y = p.y;
      }
      d.prev = null;
      c.timeLeft = id === 'suikerbieten' ? d.ronde.s.limit : 150 + n * 90;
      c.msg(`${regel.bedrijf}: ${regel.intro[0]}`, 3.5);
    },

    timeout: () => 'de klok liep af',

    update(dt, c) {
      const d = c.data, v = c.vehicle;
      if (!d.ronde || dt <= 0) return;
      const doel = d.doelen[Math.min(doelen.at(d.ronde.s), d.doelen.length - 1)];
      const speed = vehicleSpeed(v);
      const prev = d.prev || { speed, angle: v.angle };
      const turn = Math.abs(Math.atan2(Math.sin(v.angle - prev.angle), Math.cos(v.angle - prev.angle))) / dt;
      d.prev = { speed, angle: v.angle };
      const input = { speed, decel: Math.max(0, (prev.speed - speed) / dt), lat: speed * turn, dist: Math.hypot(doel.x - v.x, doel.y - v.y) };
      // de bietenhoop groeit bij het laden en slinkt als er bieten van de kar rollen
      if (id === 'suikerbieten') zetBietenoplegger(c, { fase: d.ronde.s.phase, fill: d.ronde.s.fill, load: d.ronde.s.load });
      for (const e of stapStadRonde(d.ronde, input, dt)) {
        // doorlopende gebeurtenissen (elke stap) melden we hooguit om de drie seconden
        const vaak = e.type === 'laden' || e.type === 'kras' || e.type === 'bieten' || e.type === 'tehard' || e.type === 'hardremmen';
        if (STAD_MELDING[e.type] && (!vaak || (d.melT || 0) < c.world.time)) {
          c.msg(STAD_MELDING[e.type], 2.2);
          if (vaak) d.melT = c.world.time + 3;
        }
        if (e.type === 'fail') { c.fail(e.why); return; }
        if (e.type === 'done') {
          const r = stadRondeResultaat(d.ronde);
          if (r.failed) c.fail(r.text);
          else c.complete({ base: r.base, tip: r.tip, flawless: r.flawless, text: r.text });
          return;
        }
      }
    },

    view(c) {
      const d = c.data;
      if (!d.ronde) return {};
      const i = Math.min(doelen.at(d.ronde.s), d.doelen.length - 1);
      const doel = d.doelen[i];
      const s = d.ronde.s;
      const namen = DOEL_NAAM[id];
      const extra = id === 'museumbus' ? ` · glans ${Math.round(s.shine)}%`
        : id === 'suikerbieten' ? (s.phase === 'laden' ? ` · laden ${Math.round(s.fill * 100)}%` : ` · lading ${Math.round(s.load)}%`)
          : id === 'herstelploeg' ? ` · vertrouwen ${Math.round(s.trust)}%`
            : id === 'vandermeden' ? ` · rust ${Math.round(s.rust)}%`
              : id === 'schouwburg' ? ` · klachten ${s.klacht}/3`
                : id === 'bernardrit' ? ` · verhalen ${Math.round(s.verhalen)}%`
                  : ` · beeld ${Math.round(Math.min(1, s.focus / 3) * 100)}%`;
      const v = c.vehicle;
      return {
        marker: { x: doel.x, y: doel.y },
        progress: `${regel.bedrijf} · ${Math.min(i + 1, d.doelen.length)}/${d.doelen.length}${extra}`,
        goal: { label: namen[Math.min(i, namen.length - 1)], desc: regel.blurb },
        // samen spelen (S4b): E van een meespeler in het voertuig gaat naar de rit zolang er nu iets te helpen is (coopbijbaan.js bijbaanGastE)
        help: !!v && stadHulpMogelijk(d.ronde, { speed: vehicleSpeed(v), doelDist: Math.hypot(doel.x - v.x, doel.y - v.y) }),
      };
    },

    // Samen spelen (S4b, #1481): museumbus (rondleider) en suikerbieten (bijrijder die meelaadt); de regel staat in stadmissies.js.
    helperActie: stadKentHulp(id) ? (c, h) => {
      const d = c.data, v = c.vehicle;
      if (!d.ronde || !v || !h || !Number.isFinite(h.x) || !Number.isFinite(h.y)) return false;
      if (Math.hypot(h.x - v.x, h.y - v.y) > STAD_HULP_R) return false; // wie helpt, rijdt mee of staat bij het voertuig
      const doel = d.doelen[Math.min(doelen.at(d.ronde.s), d.doelen.length - 1)];
      const r = stadHulpRonde(d.ronde, { speed: vehicleSpeed(v), doelDist: Math.hypot(doel.x - v.x, doel.y - v.y) });
      if (r.tekst) c.msg(r.tekst, r.ok ? 2.6 : 1.8);
      if (r.tekst && h.slot >= 1 && c.world.coopMeld) c.world.coopMeld(h.slot, r.tekst);
      return r.ok;
    } : undefined,

    stop(c) { ruimBietenoplegger(c); },
  };
}
const STAD_HULP_R = 14; // m van het voertuig: een bus of truck met oplegger is lang
const RAVE_HULP_R = 25; // m van de mengtafel: de tweede geluidsman staat in de zaal

// --- Rave in het Telefoonhuis: te voet, volume met 1/3 of pijltjes ---------------------------

const raveRegel = STAD_MISSIES.find((m) => m.id === 'telefoonrave');
let panel = null;
const ensurePanel = () => panel || (panel = createChoicePanel(KLEUR.telefoonrave));

function maakRave() {
  const regel = raveRegel;
  const close = (c) => { if (panel) panel.hide(); if (c) c.data.open = false; };
  const spot = (map) => plek(map, regel);
  const paint = (c) => {
    const s = c.data.ronde.s, b = raveBand(s.t);
    ensurePanel().set({
      kicker: `TELEFOONHUIS · ${b.name.toUpperCase()} · NOG ${Math.max(0, Math.ceil(RAVE_LENGTH - s.t))} S`,
      text: s.vol < b.lo ? 'De zaal wil meer volume.' : s.vol > b.hi ? 'De buren worden wakker.' : 'Het geluid zit goed.',
      meter: { v: s.vol / 10, from: b.lo / 10, to: b.hi / 10 },
      flash: `Zaal ${Math.round(s.mood)}% · klachten ${s.complaints}/3`,
      bad: s.vol < b.lo || s.vol > b.hi,
      help: `${keycap('1')} zachter · ${keycap('3')} harder · ${keycap('BACKSPACE')} weglopen`,
    });
  };
  return {
    id: regel.id, name: regel.naam, color: KLEUR.telefoonrave, glyph: regel.id, boss: BAAS.telefoonrave,
    kicker: 'Zijmissie', noIntro: false, allowWanted: false, blurb: regel.blurb, tagline: regel.tagline, intro: regel.intro,
    sikkom: (c) => `Rave in het Telefoonhuis: ${c.streak} avonden zonder klacht`,

    anchor(map) { const s = spot(map); return { x: s.x, y: s.y }; },
    start() { return true; },

    round(c) {
      const d = c.data;
      close(c);
      d.dest = spot(c.world.map);
      d.ronde = null;
      d.phase = 'lopen';
    },

    update(dt, c) {
      const { world } = c;
      const d = c.data, p = hoofdspeler(world), input = world.input;
      if (d.phase === 'lopen') {
        if (input.wasPressed('backspace')) { input.consume('backspace'); c.skip('Je laat de knoppen even met rust.'); return; }
        if (dist(p.x, p.y, d.dest.x, d.dest.y) <= 5.5 && !p.inVehicle) {
          d.phase = 'draaien';
          d.ronde = startStadRonde('telefoonrave', c.level);
          c.msg('Achter de mengtafel staat de zaal al te wachten.', 4);
          ensurePanel().show();
          d.open = true;
          paint(c);
        }
        return;
      }
      world.minigameUntil = world.time + 0.25;
      if (input.wasPressed('backspace')) { input.consume('backspace'); close(c); c.skip('Je loopt weg van de mengtafel. Het feest gaat zonder jou door.'); return; }
      let dir = 0;
      for (const [k, v] of [['1', -1], ['arrowdown', -1], ['3', 1], ['arrowup', 1]]) if (input.wasPressed(k)) { input.consume(k); dir = v; }
      for (const e of stapStadRonde(d.ronde, { dir }, dt)) {
        if (STAD_MELDING[e.type] && e.type !== 'leeg') c.msg(STAD_MELDING[e.type], 2.4);
        if (e.type === 'fail') { close(c); c.fail(e.why); return; }
        if (e.type === 'done') {
          close(c);
          const r = stadRondeResultaat(d.ronde);
          c.complete({ base: r.base, tip: r.tip, flawless: r.flawless, text: r.text });
          return;
        }
      }
      paint(c);
    },

    view(c) {
      const d = c.data;
      if (!d.dest) return {};
      return {
        marker: d.phase === 'lopen' ? { x: d.dest.x, y: d.dest.y } : null,
        progress: `Telefoonhuis${c.earned ? ` · verdiend ${euro(c.earned)}` : ''}`,
        goal: { label: 'Telefoonhuis', desc: d.phase === 'lopen' ? 'Loop naar de mengtafel' : 'Houd het volume in de groene band' },
        help: d.phase === 'draaien' && stadHulpMogelijk(d.ronde), // samen spelen (G11): de tweede geluidsman claimt E alleen als het te hard staat
      };
    },

    // Samen spelen (G11, #1460): de tweede geluidsman staat bij de mengtafel en praat de buren om als het te hard staat (stadmissies.js).
    helperActie(c, h) {
      const d = c.data;
      if (d.phase !== 'draaien' || !d.ronde || !h || !Number.isFinite(h.x) || !Number.isFinite(h.y)) return false;
      if (dist(h.x, h.y, d.dest.x, d.dest.y) > RAVE_HULP_R) { if (h.slot >= 1 && c.world.coopMeld) c.world.coopMeld(h.slot, 'Loop eerst naar de mengtafel in het Telefoonhuis.'); return false; }
      const r = stadHulpRonde(d.ronde);
      if (r.tekst) c.msg(r.tekst, r.ok ? 2.6 : 1.8);
      if (r.tekst && h.slot >= 1 && c.world.coopMeld) c.world.coopMeld(h.slot, r.tekst);
      return r.ok;
    },

    stop(c) { close(c); },
  };
}

const museumbus = maakRit(STAD_MISSIES[0]);
const suikerbieten = maakRit(STAD_MISSIES[1]);
const herstelploeg = maakRit(STAD_MISSIES[2]);
const oogtv = maakRit(STAD_MISSIES[3]);
const vandermeden = maakRit(STAD_MISSIES[5]);
const schouwburg = maakRit(STAD_MISSIES[6]);
const bernardrit = maakRit(STAD_MISSIES[7]);
const telefoonrave = maakRave();
export const STAD_JOBS = [museumbus, suikerbieten, herstelploeg, oogtv, telefoonrave, vandermeden, schouwburg, bernardrit];

