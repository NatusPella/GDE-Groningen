// Je huisdieren in de wereld (besluit V10 van de kwaliteitsronde 0.70, #1463): een kat of hond uit de dierenhoek van de Avondwinkel
// loopt met je mee. Eerst betaalde je voor een dier dat nergens verscheen. Het volgen is puur (petfollow.js); hier staan het model, de
// dagelijkse verzorging en het aaien.
// - De hond is het Quaternius-model (CC0, game/models/dieren/hond.json, animalmodels.js) met zijn eigen loop-, ren- en rustclips; de kat is
//   het eigen kattenmodel van de wereld (wildlife.js buildCatMesh3D): er is geen CC0-kat in de packs van Quaternius of Kenney.
// - Verzorging (dierenbezit.js): per kalenderdag 10 minder; onder 25 blijft het dier thuis ("verwaarloosd"). Verzorgen in de dierenhoek
//   vult aan, en een keer per dag aaien (stil naast je dier staan) geeft er 10 bij.
// - Hoogstens twee dieren volgen je (de eerste kat en de eerste hond); in een voertuig, je flat of een binnenruimte wachten ze en daarna
//   springen ze weer naar je toe.
// Samen spelen: per speler (eigen opslag gde-dieren-v1). F3e (#1474): de huisdieren van wie het spel opende gaan mee in de dierenlijst van de
// snapshot (world.hostHuisdieren, coopextra.js): elke gast ziet de hond of kat lopen en kan hem aaien (lokaal bij de gast, aaien.js; de
// verzorging blijft van de eigenaar). Een gast tekent zijn eigen huisdieren tijdens het samen spelen niet.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene, disposeObject } from './scene3d.js';
import { hoofdspeler } from './players.js';
import { buildAnimalModel } from './animalmodels.js';
import { buildCatMesh3D, animateWildlifeMesh3D } from './wildlife.js';
import { loadBezit, loadBezitCached, saveBezit, dagVerval, volgt, aai } from './dierenbezit.js';
import { KEYS } from './storagekeys.js';
import { nieuwVolger, volgStap } from './petfollow.js';
import { isInsideHome } from './home.js';
import { insideInterior } from './interiors.js';
import { devWarn } from './devwarn.js';

const S = { dieren: new Map(), sig: '', t: 0, last: null, aaiDag: new Map(), cache: { raw: null, b: null } };
const store = () => (typeof localStorage !== 'undefined' ? localStorage : null);
const ground = (w, x, y) => (w.map && w.map.groundHeightAt ? w.map.groundHeightAt(x, y, 0) || 0 : 0);
const vandaag = (w) => { const d = w && w.calendar && w.calendar.day; return Number.isFinite(d) && d >= 1 ? Math.floor(d) : 0; };

function bouw(x) {
  const mesh = x.id === 'hond' ? buildAnimalModel('hond') : buildCatMesh3D(Math.abs(hash(x.uid)) % 4);
  mesh.name = 'huisdier-' + x.id;
  if (x.upgrades.includes('halsband') || x.upgrades.includes('belletje')) {
    const kleur = x.upgrades.includes('halsband') ? 0xd8322a : 0xe0b84a;
    const band = new THREE.Mesh(new THREE.TorusGeometry(x.id === 'hond' ? 0.085 : 0.05, 0.012, 4, 10), new THREE.MeshLambertMaterial({ color: kleur }));
    band.rotation.y = Math.PI / 2;
    band.position.set(x.id === 'hond' ? 0.26 : 0.13, x.id === 'hond' ? 0.38 : 0.2, 0);
    mesh.add(band);
  }
  return mesh;
}
const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };

function weg(uid) {
  const e = S.dieren.get(uid);
  if (e) { if (e.mesh.parent) e.mesh.parent.remove(e.mesh); disposeObject(e.mesh); }
  S.dieren.delete(uid);
}
export function clearPets() { for (const uid of [...S.dieren.keys()]) weg(uid); S.sig = ''; }

// F3e (#1474): wat een gast van je huisdieren ziet. Per dier één vast object (de dierenlijst van coopextra.js houdt er een vast id bij), met
// plek, hoek en snelheid; alleen als het dier buiten met je meeloopt. Binnen, in een voertuig of zwemmend wacht het dier en ziet niemand het.
function netDier(e) {
  const n = e.net || (e.net = { kind: e.x.id === 'hond' ? 'dog' : 'cat', huisdier: true, bobSeed: e.a.bobSeed, variant: Math.abs(hash(e.x.uid)) % 4, x: 0, y: 0, angle: 0, speed: 0 });
  n.x = e.v.x; n.y = e.v.y; n.angle = e.v.ang; n.speed = e.v.speed || 0;
  return n;
}
function deelHuisdieren(w, lijst) {
  if (!w) return;
  if (!lijst.length && !(w.hostHuisdieren && w.hostHuisdieren.length)) return;
  w.hostHuisdieren = lijst;
}

// Wie volgt er nu: de eerste kat en de eerste hond die goed verzorgd zijn.
export function volgers(bezit) {
  const out = [];
  for (const id of ['hond', 'kat']) { const x = bezit.dieren.find((d) => d.id === id && volgt(d)); if (x) out.push(x); }
  return out;
}

// main.js, elk beeld (na het vee). Een gast tekent niets.
export function updatePets(w, dt) {
  if (!w || !w.map || !(dt > 0) || w.coopRole === 'client') { if (S.dieren.size) clearPets(); deelHuisdieren(w, []); return; }
  const sc = getScene(), p = hoofdspeler(w);
  if (!sc || !p) return;
  // eens per seconde: de opslag lezen (de dierenhoek kan net iets gekocht of verzorgd hebben) en de dag afboeken
  S.t += dt;
  if (S.t >= 1 || !S.sig) {
    S.t = 0;
    const st = store();
    let b = loadBezitCached(st, KEYS.dieren, S.cache); // #1591: alleen ontleden als de opslag veranderd is
    const r = dagVerval(b, vandaag(w));
    if (r.bezit !== b) { b = r.bezit; saveBezit(st, KEYS.dieren, b); }
    if (r.dagen && b.dieren.some((x) => !volgt(x) && x.verzorgd + 10 * r.dagen >= 25)) w.addMessage && w.addMessage('Je huisdier is verwaarloosd en blijft thuis. Verzorg het in de Avondwinkel.', 5, { key: 'huisdier-thuis' });
    const nu = volgers(b);
    const sig = nu.map((x) => `${x.uid}:${x.upgrades.join('+')}`).join('|') || '-';
    if (sig !== S.sig) {
      for (const uid of [...S.dieren.keys()]) if (!nu.some((x) => x.uid === uid)) weg(uid);
      for (const [i, x] of nu.entries()) {
        const oud = S.dieren.get(x.uid);
        if (oud && oud.sig === `${x.uid}:${x.upgrades.join('+')}`) continue;
        if (oud) weg(x.uid);
        const mesh = bouw(x);
        const v = nieuwVolger(p.x - 2, p.y - 1, p.angle || 0);
        S.dieren.set(x.uid, { x, mesh, v, side: i % 2 ? -1 : 1, sig: `${x.uid}:${x.upgrades.join('+')}`, a: { kind: x.id === 'hond' ? 'dog' : 'cat', speed: 0, stride: 0, bobSeed: (hash(x.uid) % 1000) / 1000, state: 'idle' } });
        sc.add(mesh);
      }
      S.sig = sig;
    } else for (const e of S.dieren.values()) e.x = nu.find((x) => x.uid === e.x.uid) || e.x;
  }
  if (!S.dieren.size) { deelHuisdieren(w, []); return; }
  const binnen = isInsideHome() || !!insideInterior();
  const gedeeld = [];
  const ps = S.last ? Math.hypot(p.x - S.last.x, p.y - S.last.y) / dt : 0;
  S.last = { x: p.x, y: p.y };
  const time = w.time || 0;
  for (const e of S.dieren.values()) {
    const verborgen = binnen || !!p.inVehicle || p.swimming;
    e.mesh.visible = !verborgen;
    const r = volgStap(e.v, { x: p.x, y: p.y, angle: p.angle, inVehicle: verborgen, speed: ps }, Math.min(dt, 0.1), { side: e.side, getraind: e.x.upgrades.includes('trainen') });
    if (verborgen) continue;
    gedeeld.push(netDier(e));
    if (r.aai) aaiMoment(w, e);
    e.mesh.position.set(e.v.x, ground(w, e.v.x, e.v.y), e.v.y);
    e.mesh.rotation.y = -e.v.ang;
    Object.assign(e.a, { speed: e.v.speed, stride: e.v.stride, state: e.v.state === 'zit' ? 'loer' : 'idle' });
    try { animateWildlifeMesh3D(e.mesh, e.a, time); } catch (err) { /* een model dat nog laadt: volgende beeld */ devWarn('pets', err); }
  }
  deelHuisdieren(w, gedeeld); // Samen spelen (F3e): de gasten zien ze via de dierenlijst van coopextra.js en kunnen ze aaien (lokaal, aaien.js)
}

// Aaien: één keer per dag per dier wat verzorging erbij, met een korte melding.
function aaiMoment(w, e) {
  const dag = vandaag(w);
  if (S.aaiDag.get(e.x.uid) === dag) return;
  S.aaiDag.set(e.x.uid, dag);
  const st = store();
  saveBezit(st, KEYS.dieren, aai(loadBezit(st, KEYS.dieren), e.x.uid));
  if (w.addMessage) w.addMessage(`Je aait ${e.x.naam}. ${e.x.id === 'hond' ? 'De staart gaat alle kanten op.' : 'Ze doet alsof ze het niet merkt.'}`, 3, { key: 'huisdier-aai' });
}

export const petCount = () => S.dieren.size;
if (typeof window !== 'undefined') window.__huisdieren = { count: petCount, list: () => [...S.dieren.values()].map((e) => ({ id: e.x.id, naam: e.x.naam, x: e.v.x, y: e.v.y, state: e.v.state, visible: e.mesh.visible })) };
