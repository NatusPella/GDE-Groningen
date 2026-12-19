// Data- en geometriecontroles voor beeldscenes zonder Electron (#1703): waar een scene iets belooft (een boot, een binnenplan, een camera, een
// plek, een menutab, een geladen module) controleert dit in de data dat het kan. Een scene die zo'n controle heeft en haalt, bewaakt zijn belofte
// zonder dat er iets gerenderd hoeft te worden; een falende controle maakt de audit rood. Een scene zonder enige toepasselijke controle blijft
// onbewaakt (belofte_baseline.json). Puur: de registers komen als argument (laadRegisters() leest de echte).
//   const reg = await laadRegisters(); dataControles(scene, reg) -> [{ naam, ok, melding }]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
export const KAART_BOX = 80000; // m: de provincie ligt ruim binnen dit vierkant om de oorsprong (de scenes staan tussen -15000 en 43000)
export const CAM_MAX_M = 600;   // m: een camera verder dan dit van zijn plek ziet iets anders dan de plek
export const BOOT_AFSTAND_MAX = 200;
export const ARENA_STRAAL_M = 110;
const getal3 = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

// Alle id's van pauzemenu-onderdelen en hun subtabs uit de tabellen in pausemenu.js (data, geen gedrag): ['id', 'Naam' ...]-paren.
export function menuTabIds(bron) {
  return new Set([...String(bron || '').matchAll(/\[\s*'([a-z][a-z0-9-]*)',\s*["'][A-Z][^"'\n]*["']/g)].map((m) => m[1]));
}

// reg = { straatEvents:{id:{rollen,props}}, boten:Set, binnenPlannen:Set, arena:{x,y}, tabs:Set, moduleBestaat(naam)->bool, voertuigen:Set|null }
export function dataControles(scene, reg = {}) {
  const c = [];
  const voeg = (naam, ok, melding = '') => c.push({ naam, ok: !!ok, melding: ok ? '' : melding });
  const p = scene.plek;
  if (p && typeof p === 'object' && 'x' in p) voeg('plek', Number.isFinite(p.x) && Number.isFinite(p.y) && Math.abs(p.x) <= KAART_BOX && Math.abs(p.y) <= KAART_BOX, `plek ${JSON.stringify(p)} ligt niet binnen de kaart (±${KAART_BOX} m)`);
  if (scene.cam !== undefined || scene.kijk !== undefined) {
    const kijkOk = scene.kijk === undefined || (getal3(scene.kijk) && Math.hypot(scene.cam[0] - scene.kijk[0], scene.cam[1] - scene.kijk[1], scene.cam[2] - scene.kijk[2]) > 0.5); // zonder kijk kijkt de camera naar de speler
    voeg('camera', getal3(scene.cam) && Math.hypot(...scene.cam) <= CAM_MAX_M && kijkOk, `cam ${JSON.stringify(scene.cam)} en kijk ${JSON.stringify(scene.kijk)} zijn niet drie getallen binnen ${CAM_MAX_M} m, of vallen samen`);
  }
  if (scene.soort === 'boot') {
    voeg('bootmodel', reg.boten && reg.boten.has(scene.model), `model ${scene.model} is geen bootsoort van boattypes.js`);
    voeg('bootafstand', Number.isFinite(scene.afstand) && scene.afstand > 0 && scene.afstand <= BOOT_AFSTAND_MAX, `afstand ${scene.afstand} valt buiten 0 tot ${BOOT_AFSTAND_MAX} m`);
  }
  for (const a of scene.acties || []) {
    if (a && typeof a.straatEvent === 'string') {
      const k = reg.straatEvents && reg.straatEvents[a.straatEvent];
      voeg('straatevent', !!k && Array.isArray(k.rollen) && k.rollen.length >= 1, `de straatgebeurtenis ${a.straatEvent} bestaat niet of heeft geen rollen (streetevents.js)`);
      if (/veld/i.test(scene.id || '') && k) voeg('veldje', (k.props || []).filter((x) => x.id === 'paaltje').length >= 4 && k.rollen.length >= 5, `een veldje heeft vier paaltjes en minstens vijf spelers (nu ${(k.props || []).length} rekwisieten, ${k.rollen.length} rollen)`);
    }
    if (a && a.camRel && /van binnen/i.test(scene.titel || '')) voeg('camrel', getal3(a.camRel.cam) && Math.hypot(...a.camRel.cam) <= 4, `"van binnen": de camera ${JSON.stringify(a.camRel.cam)} ligt buiten 4 m van het voertuig`);
    if (a && typeof a.planBinnen === 'string') voeg('binnenplan', reg.binnenPlannen && reg.binnenPlannen.has(a.planBinnen), `het binnenplan ${a.planBinnen} bestaat niet in homeplans.js`);
  }
  if (scene.soort === 'menu' && typeof scene.tab === 'string') voeg('menutab', reg.tabs && reg.tabs.has(scene.tab), `de pauzemenu-tab ${scene.tab} bestaat niet`);
  if (/euroborg/i.test(scene.id || '') && p && 'x' in p && reg.arena) {
    voeg('arenaplek', Math.hypot(p.x - reg.arena.x, p.y - reg.arena.y) <= ARENA_STRAAL_M, `de plek ligt ${Math.round(Math.hypot(p.x - reg.arena.x, p.y - reg.arena.y))} m van de Euroborg (grens ${ARENA_STRAAL_M} m)`);
    if (/van boven/i.test(scene.titel || '') && getal3(scene.cam)) voeg('arenahoogte', scene.cam[2] >= 40, `"van boven" met een camera op ${scene.cam[2]} m hoogte (minimaal 40)`);
  }
  // modules die een eval met import('/js/x.js') of imp('x') laadt, moeten bestaan
  if (reg.moduleBestaat) {
    const tekst = JSON.stringify([scene.acties, scene.voor, scene.na]);
    const namen = new Set([...tekst.matchAll(/import\(\\?['"]\/js\/([A-Za-z0-9_\/-]+)\.js/g)].map((m) => m[1]));
    for (const nm of namen) voeg('module:' + nm, reg.moduleBestaat(nm), `de module /js/${nm}.js bestaat niet`);
  }
  return c;
}

// Bewaakt de data de belofte? Minstens één controle die iets over de inhoud zegt (niet alleen een plek) en geen enkele die faalt.
const INHOUD = (n) => n !== 'plek';
export function databewaakt(scene, reg) {
  const c = dataControles(scene, reg);
  return { bewaakt: c.some((x) => INHOUD(x.naam)) && c.every((x) => x.ok), fouten: c.filter((x) => !x.ok) };
}

// De echte registers uit de repo.
export async function laadRegisters() {
  if (!globalThis.document) await import(pathToFileURL(path.join(ROOT, 'scripts', 'node3d.mjs')).href);
  const imp = (f) => import(pathToFileURL(path.join(ROOT, 'game', 'js', f)).href);
  const { BOAT_KINDS } = await imp('boattypes.js');
  const { HOME_PLANS } = await imp('homeplans.js');
  const { ARENA } = await imp('arenacrowd.js');
  return {
    boten: new Set(Object.keys(BOAT_KINDS)), binnenPlannen: new Set(Object.keys(HOME_PLANS)), arena: { x: ARENA.x, y: ARENA.y },
    tabs: new Set([...menuTabIds(fs.readFileSync(path.join(ROOT, 'game', 'js', 'pausemenu.js'), 'utf8')), 'cheats']), // 'cheats' is de oude naam van tab 'streken' (pausemenu.js: if (name === 'cheats') name = 'streken')
    straatEvents: (await imp('streetevents.js')).EVENT_KINDS,
    moduleBestaat: (nm) => fs.existsSync(path.join(ROOT, 'game', 'js', nm + '.js')),
  };
}
