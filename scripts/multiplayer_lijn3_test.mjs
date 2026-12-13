// Samen spelen, stadsbus lijn 3 (G17, #1460): een gast die J zei en meerijdt is het hulpje. Bij een halte helpt hij met E de
// wachtende reizigers instappen: ze zijn meteen binnen, de bus kan weg en er komt een fooi bij, één keer per halte.
//   node scripts/multiplayer_lijn3_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const bus = (await import('../game/js/sidejob_bus.js')).default;
const { hulpStand } = await import('../game/js/sidejob_bus.js');
const { lijnHulpWaarom, hulpTip, LIJN_HULP_R, HULP_MAX } = await import('../game/js/bijbaanhulp.js');
const { BIJBAAN_REGELS, gastMagStarten } = await import('../game/js/coopbijbaan.js');
const { samenStatus, toelichtingVan, WERKT } = await import('../game/js/coopstatus.js');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// de regel, puur
ok(lijnHulpWaarom({ naast: 3, halte: true, gedaan: false, wachtend: 2 }) === null, 'in de bus, bij een open halte met wachtenden: helpen kan');
ok(/Rijd mee/.test(lijnHulpWaarom({ naast: LIJN_HULP_R + 1, halte: true, wachtend: 2 })), 'te ver van de bus: niet');
ok(/halte/.test(lijnHulpWaarom({ naast: 2, halte: false, wachtend: 2 })), 'onderweg: niet');
ok(/al/.test(lijnHulpWaarom({ naast: 2, halte: true, gedaan: true, wachtend: 2 })), 'twee keer bij dezelfde halte: niet');
ok(/niemand/.test(lijnHulpWaarom({ naast: 2, halte: true, wachtend: 0 })), 'niemand wacht: niet');
ok(hulpTip('instap', 1) > 0 && hulpTip('instap', HULP_MAX + 2) === hulpTip('instap', HULP_MAX), 'een fooi per hulp, hooguit HULP_MAX keer');

// de regel in het register: een actie-rol vanuit de bus, elke speler start (besluit 13-12), de baan betaalt zelf wie aan boord zat
const r = BIJBAAN_REGELS.bus;
ok(r.rol === 'hulpje' && r.actie === true && r.positie === false, 'lijn 3: hulpje met een E-actie vanuit de bus');
ok(r.gastStart !== false && r.betaaltZelf === true && gastMagStarten('bus'), 'elke speler start lijn 3 (geen hostrecht)');
ok(/\{E\}/.test(r.hulp) && /instappen/.test(r.hulp), 'de uitleg noemt E en het instappen');
ok(samenStatus('bijbaan', 'bus') === WERKT && /\{E\}/.test(toelichtingVan('bijbaan', 'bus')), 'register: werkt, met de taak in de toelichting');

// de baan zelf: een halte met twee wachtende reizigers, de bus staat stil met open deuren
function ctx() {
  const peds = [{ state: 'guard' }, { state: 'guard' }];
  const meld = [];
  const world = { pedestrians: [...peds], coopMeld: (slot, t) => meld.push({ slot, t }) };
  const msgs = [];
  const c = { world, vehicle: { x: 0, y: 0, speed: 0 }, data: { dwell: 2, dwellT: 0.3, next: 2, waiting: peds, help: 0, hulpHalte: -1 }, msg: (t) => msgs.push(t) };
  return { c, meld, msgs };
}
const { c, meld, msgs } = ctx();
ok(lijnHulpWaarom(hulpStand(c, null)) === null, 'view: help staat aan zolang er bij de halte iemand wacht');
ok(bus.view({ ...c, data: { ...c.data, stops: [{ name: 'A', x: 0, y: 0 }, { name: 'B', x: 9, y: 0 }, { name: 'C', x: 20, y: 0 }], due: [0, 30, 60], clock: 10 } }).help === true, 'view().help is waar bij de halte');
ok(bus.helperActie(c, { slot: 1, x: 40, y: 0 }) === false && /Rijd mee/.test(meld.at(-1).t), 'van ver weg: geen hulp, de gast hoort waarom');
ok(bus.helperActie(c, { slot: 1, x: 2, y: 1 }) === true, 'in de bus: het hulpje helpt');
ok(c.data.waiting.length === 0 && c.world.pedestrians.length === 0, 'de reizigers zijn binnen');
ok(c.data.dwellT >= 1.2, 'de bus mag meteen weg (de minimale stoptijd is voorbij)');
ok(c.data.help === 1 && c.data.hulpHalte === 2, 'de hulp telt voor deze halte');
ok(msgs.some((t) => /Extra fooi: €\d+/.test(t)) && meld.some((m) => m.slot === 1 && /fooi/.test(m.t)), 'de chauffeur en het hulpje horen de fooi');
ok(lijnHulpWaarom(hulpStand(c, null)) !== null, 'daarna is er bij deze halte niets meer te helpen');
c.data.waiting = [{ state: 'guard' }]; c.world.pedestrians.push(c.data.waiting[0]);
ok(bus.helperActie(c, { slot: 1, x: 2, y: 1 }) === false, 'niet twee keer bij dezelfde halte');
c.data.next = 3; c.data.dwell = 0;
ok(bus.helperActie(c, { slot: 1, x: 2, y: 1 }) === false, 'onderweg naar de volgende halte: niet');

// het rondeloon telt de fooi mee
const bron = (await import('node:fs')).readFileSync(new URL('../game/js/sidejob_bus.js', import.meta.url), 'utf8');
ok(/tip: tip \+ hulpTip\('instap', d\.help \| 0\)/.test(bron), 'de fooi van het hulpje zit in het rondeloon');
ok(/d\.help = 0; d\.hulpHalte = -1;/.test(bron), 'elk rondje begint zonder hulp');

console.log(`multiplayer_lijn3_test: ${n}/${n} ok`);
