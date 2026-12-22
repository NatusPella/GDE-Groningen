// De vertrekborden bij de stationsplekken (#1740): bij een abri met een haltenaam (herostations_sites.js, veld board) staat een bord met de echte
// vertrektijden (stationborden.js, dienstregeling uit echtedienst.js) op de spelklok. Licht plan: hoogstens BORD_MAX borden, alleen binnen
// BORD_R meter, en de tekst wordt alleen opnieuw getekend als hij verandert (hoogstens eens per BORD_TIK_S seconden). Uit: ?perfoff=vertrekborden.
// Samen spelen: lokaal per speler; iedereen leest dezelfde dienstregeling op de gezamenlijke klok.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { STATION_SITES } from './landmarks/herostations_sites.js';
import { vertrekborden } from './stationborden.js';
import { getDienstregeling, vertrekkenBijHalte, haltesMetNaam, klokTekst, dagsoortVan } from './echtedienst.js';
import { weekdayOf } from './calendar.js';
import { hoofdspeler } from './players.js';
import { dsWereld } from './worldpalette.js';
import { plainBack } from './canvastex.js';
import { getScene } from './scene3d.js';
import { perfOff } from './devflags.js';
import { devWarn } from './devwarn.js';

const BORD_R = 60;
const BORD_MAX = 2;
const BORD_TIK_S = 5;
const css = (n) => '#' + dsWereld(n).toString(16).padStart(6, '0');
const BORD_KLEUR = { vlak: css(0x10233f), kop: css(0xffd23f), regel: css(0xffffff) };

// De plekken met een haltenaam, een per halte (drie abri's op een plein delen een bord).
let PLEKKEN = null;
export function bordPlekken() {
  if (!PLEKKEN) { const per = new Map(); for (const s of STATION_SITES) if (s.board && !per.has(s.board)) per.set(s.board, s); PLEKKEN = [...per.values()]; }
  return PLEKKEN;
}
export const nabijeBorden = (x, y) => bordPlekken().map((s) => ({ s, d: Math.hypot(s.x - x, s.y - y) })).filter((q) => q.d < BORD_R).sort((a, b) => a.d - b.d).slice(0, BORD_MAX).map((q) => q.s);

// De tekst van een bord op de spelklok.
export function bordRegels(world, plek, data = getDienstregeling()) {
  const bron = { data, vertrekkenBijHalte, haltesMetNaam, klokTekst, dagsoortVan };
  const tijd = { weekdag: weekdayOf(world.calendar.day), s: Math.floor(world.dayNight.hour * 3600) };
  return vertrekborden(bron, { naam: plek.board, soort: 'bus' }, tijd).regels;
}

const borden = new Map(); // plek -> { mesh, tex, canvas, tekst }
let tik = 0;

function teken(e, titel, regels) {
  const g = e.canvas.getContext('2d');
  g.fillStyle = BORD_KLEUR.vlak; g.fillRect(0, 0, 512, 256);
  g.fillStyle = BORD_KLEUR.kop; g.font = 'bold 34px system-ui, sans-serif'; g.textBaseline = 'top';
  g.fillText(titel, 18, 14, 476);
  g.fillStyle = BORD_KLEUR.regel; g.font = '30px system-ui, sans-serif';
  regels.slice(0, 4).forEach((r, i) => g.fillText(r, 18, 70 + i * 44, 476));
  e.tex.needsUpdate = true;
}
function ruim(scene, plek, e) { scene.remove(e.mesh); e.mesh.geometry.dispose(); e.mesh.material.dispose(); e.tex.dispose(); borden.delete(plek); }

export function syncStationborden(world, dt) {
  if ((tik -= dt) > 0) return;
  tik = 1;
  const scene = getScene();
  if (!scene || typeof document === 'undefined' || !world.calendar || !world.dayNight) return;
  const p = hoofdspeler(world);
  const nabij = p && getDienstregeling() && !perfOff('vertrekborden') ? nabijeBorden(p.x, p.y) : [];
  for (const [plek, e] of borden) if (!nabij.includes(plek)) ruim(scene, plek, e);
  for (const plek of nabij) {
    try {
      let e = borden.get(plek);
      if (!e) {
        const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 256;
        const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), plainBack(new THREE.MeshBasicMaterial({ map: tex })));
        const z = world.map && world.map.groundHeightAt ? world.map.groundHeightAt(plek.x, plek.y, 0) : 0;
        // naast de abri (aan het eind van de lengte), de voorkant naar de weg
        mesh.position.set(plek.x + Math.cos(plek.angle) * (plek.len / 2 + 1.1), z + 2.3, plek.y + Math.sin(plek.angle) * (plek.len / 2 + 1.1));
        mesh.rotation.y = -plek.angle;
        scene.add(mesh); borden.set(plek, e = { mesh, tex, canvas, tekst: null, t: 0 });
      }
      if (e.tekst !== null && (e.t += 1) < BORD_TIK_S) continue;
      e.t = 0;
      const regels = bordRegels(world, plek), tekst = regels.join('|');
      if (tekst !== e.tekst) { e.tekst = tekst; teken(e, plek.board, regels.length ? regels : ['Geen vertrekken bekend']); }
    } catch (er) { devWarn('stationbord3d', er); }
  }
}
