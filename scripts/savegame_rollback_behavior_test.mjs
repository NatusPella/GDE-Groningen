// #1073, gedrag in plaats van brontekst: de echte applySave (savegame.js) met een save waarvan een LATE stap
// (applyShopSave, via shops.kleding) gooit. laadterugval_test.mjs bewijst de terugvalkern met een nepwereld en toetst de
// bedrading alleen op de bron; deze test draait de bedrading echt, in Node, met de opslag van node3d.mjs (geheugen,
// nooit de echte sleutels). Zonder de gevendorde three.js slaat de test zichzelf over.
//   node scripts/savegame_rollback_behavior_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { skipIfThreeMissing } from './lib/threeskip.mjs';

// home.js bouwt zijn indeling pas in het echte spel (zelfde stand-in als compat_saves_test.mjs)
const NL = String.fromCharCode(10);
registerHooks({
  load(url, ctx, next) {
    const r = next(url, ctx);
    if (/\/game\/js\/home\.js$/.test(url)) return { ...r, source: String(r.source) + NL + 'export function __zetHome(h) { home = h; }' + NL, shortCircuit: true };
    return r;
  },
});

let SG;
try {
  SG = await import('../game/js/savegame.js');
} catch (e) {
  skipIfThreeMissing('savegame_rollback_behavior_test.mjs', e);
}
const SS = await import('../game/js/saveslots.js');
const WORLD = await import('../game/js/world.js');
const HOME = await import('../game/js/home.js');
const SJ = await import('../game/js/sidejobs.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };

const mk = (over = {}) => ({
  stats: { ...WORLD.STAT_DEFAULTS },
  player: { x: 12.5, y: -3, angle: 0, character: 'tammo', inVehicle: null },
  companion: null, vehicles: [], messages: [],
  addMessage(t) { this.messages.push({ text: t }); },
  map: { nearestRoadPoint: () => null, findOpenSpawn: (x, y) => ({ x, y }), escapeBuilding: (x, y) => [x, y], meta: {} },
  money: 777, ammo: {}, weapon: 'fists', health: 100, armor: 0,
  ...over,
});
const stil = (f) => { const ce = console.error; console.error = () => {}; try { return f(); } finally { console.error = ce; } };
// sidejobs houdt de wereld in een modulevariabele; de init valt over de nepkaart maar zet die wel (zoals compat_saves_test)
stil(() => { try { SJ.initSideJobs(mk()); } catch (e) { /* de nepkaart heeft geen ankers */ } });
localStorage.clear();
SS.resetReadCache();
HOME.__zetHome({ center: { x: 1e6, y: 1e6 }, garage: { bays: [] } });

// een goede save: de fixture van de compat-suite met 123456 euro
// al op de huidige versie, zodat de migratie (die buiten de terugval ligt en een getter niet kan kopieren) niet meedoet
const SM = await import('../game/js/savemigrate.js');
const basis = { ...SM.migrateSave(JSON.parse(fs.readFileSync(new URL('./fixtures/saves/0.36-nieuw-verhaal-akte5.json', import.meta.url), 'utf8')).save).data, money: 123456 };
const kopie = () => JSON.parse(JSON.stringify(basis));
const kapotVeld = () => ({ ...kopie(), shops: { get kleding() { throw new Error('kapot veld'); } } });

{
  HOME.__zetHome(null); // een goede lading bouwt de flat niet in Node
  const w = mk({ money: 777 });
  const r = SG.applySave(w, kopie());
  HOME.__zetHome({ center: { x: 1e6, y: 1e6 }, garage: { bays: [] } }); // serialize (de momentopname) leest home.center
  ok(r === true && w.money === 123456, 'een goede lading wordt toegepast', `${r} ${w.money}`);
  ok(SG.bewarenGeblokkeerd() === false, 'bewaren blijft aan na een goede lading');
}
{
  const w = mk({ money: 777 });
  const r = stil(() => SG.applySave(w, kapotVeld()));
  ok(r === false, 'een kapotte late stap geeft false', String(r));
  ok(w.money === 777, 'het geld staat weer op de oude stand (geen gemengde wereld)', String(w.money));
  ok(SG.bewarenGeblokkeerd() === false, 'bewaren blijft aan als de terugval slaagde');
}
{
  const w = mk({ money: 777 });
  w.stats = null; // serialize gooit: er is geen momentopname om terug te zetten
  const r = stil(() => SG.applySave(w, kapotVeld()));
  ok(r === false && SG.bewarenGeblokkeerd() === true, 'zonder terugval staat bewaren uit', `${r} ${SG.bewarenGeblokkeerd()}`);
  ok(w.messages.some((m) => /half geladen/.test(m.text)), 'de speler krijgt de melding dat er niets bewaard wordt');
  HOME.__zetHome({ center: { x: 1e6, y: 1e6 }, garage: { bays: [] } });
  const voor = JSON.stringify(Object.keys(localStorage));
  stil(() => SG.saveGame(mk({ money: 5 }), { toast: false }));
  ok(JSON.stringify(Object.keys(localStorage)) === voor, 'saveGame schrijft niets zolang bewaren uit staat');
  HOME.__zetHome(null);
  ok(SG.applySave(mk({ money: 1 }), kopie()) === true && SG.bewarenGeblokkeerd() === false, 'een volgende goede lading zet bewaren weer aan');
}

console.log(fails ? `savegame_rollback_behavior_test: ${fails} van ${n} mislukt` : `savegame_rollback_behavior_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
