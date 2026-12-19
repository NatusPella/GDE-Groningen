// Samen spelen: iedereen mag overal op de kaart zijn (besluit eigenaar 19-12, speeltest 0.70.0: "iedereen moet overal op de map kunnen zijn,
// zowel in freeroam als in missies"). Twee, vier en acht spelers, zonder Electron, met de echte coopnet, hub, codec en een in-memory transport.
// Eisen: op 5 km, 20 km en de hoeken van de kaart (WORLD_EXTENT van cinematics.js, de provincie plus marge) wordt niemand teruggezet,
// geblokkeerd of gewaarschuwd; niemand krijgt een tekst over "te ver" of "bij de groep"; snapshots, kaartpunten en roepjes blijven werken;
// een opdracht met twee spelers op 10 km van elkaar start, loopt en eindigt per speler; en de verboden afstandsteksten staan nergens meer in de code.
//   node scripts/coop/vrij_rondlopen_test.mjs [--n=2,4,8]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createLink } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';
import { coopStep } from '../../game/js/coopglue.js';
import { VERBODEN_AFSTAND } from './afstand_teksten.mjs';

const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const AANTALLEN = String(arg('n', '2,4,8')).split(',').map(Number).filter((x) => x >= 2 && x <= 16);
const KAART = [-28000, -41000, 46000, 43000]; // x0, y0, x1, y1: de hele provincie plus marge (game/js/cinematics.js WORLD_EXTENT)
let checks = 0;
const ok = (c, m) => { checks++; assert.ok(c, m); };
const eq = (a, b, m) => { checks++; assert.equal(a, b, m); };
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => { const s = new Set(); return { s, wasPressed: (k) => s.delete(k), isDown: () => false, axis: () => [0, 0] }; };
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita', vx: 0, vy: 0, radius: 0.4 }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), ...extra });
// host + gasten; de host draait ook "companion.js": Tessa loopt op de invoer van haar speler zolang het spel niet op pauze staat
function avond(spelers, { max = spelers, scene } = {}) {
  const hw = mkWorld(), gs = [], holds = [];
  N.startHost(hw, INFO, { seed: 5, max, scene, onHold: (r, slot, reden) => holds.push([r, slot, reden]) });
  const sluit = (i) => {
    const link = createLink({ latency: 0.04, jitter: 0.015, loss: 0, seed: 11 + i * 7 });
    N.addGuest(hw, link.a);
    const gw = mkWorld({ player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'tammo' } });
    N.startClient(gw, link.b, INFO, {});
    const g = { gw, link }; gs.push(g); return g;
  };
  for (let i = 0; i < spelers - 1; i++) sluit(i);
  const step = (secs, f) => {
    for (let k = 0; k < Math.round(60 * secs); k++) {
      if (f) f(k);
      if (!hw.paused && !hw.companion.inVehicle) coopStep(hw.companion, 1 / 60, hw, hw.coopMove || ((q, d) => { q.x += q.vx * d; q.y += q.vy * d; }));
      N.tickCoopNet(hw, 1 / 60);
      for (const g of gs) { if (g.gw.coopNet) N.tickCoopNet(g.gw, 1 / 60); g.link.advance(1 / 60); g.gw.time += 1 / 60; }
      hw.time += 1 / 60;
    }
  };
  return { hw, gs, holds, step, sluit, all: () => [hw, ...gs.map((g) => g.gw)] };
}

const tekst = (w) => w.messages.join(' | ');

// De plekken waar de spelers gaan staan: 5 km, 20 km en de hoeken van de kaart, elk een kleine marge van de rand.
const PLEKKEN = [[5000, 0], [0, -5000], [20000, 20000], [-20000, 15000], [KAART[0] + 100, KAART[1] + 100], [KAART[2] - 100, KAART[1] + 100], [KAART[0] + 100, KAART[3] - 100], [KAART[2] - 100, KAART[3] - 100]];

for (const spelers of AANTALLEN) {
  const t0 = Date.now();
  const s = avond(spelers, { max: Math.max(spelers, 4) });
  s.step(4);
  const gw = s.gs.map((g) => g.gw);
  const figs = () => Object.values(s.hw.coopFigures).filter((f) => f.slot >= 1).sort((a, b) => a.slot - b.slot);
  eq(figs().length, spelers - 1, `${spelers}: elke gast is een figuur`);

  // ---- 1. iedereen ver weg, lopend: niemand wordt teruggezet, geblokkeerd of gewaarschuwd
  const start = new Map();
  figs().forEach((f, i) => { const [x, y] = PLEKKEN[i % PLEKKEN.length]; f.x = x; f.y = y; f.vx = 0; f.vy = 0; start.set(f.slot, [x, y]); });
  gw.forEach((w) => { w.input.axis = () => [0, -0.5]; }); // half vooruit
  s.step(30);
  for (const f of figs()) {
    const [x0, y0] = start.get(f.slot);
    ok(Math.hypot(f.x - x0, f.y - y0) > 20, `${spelers}: slot ${f.slot} liep door op ${x0},${y0}: nu ${f.x.toFixed(0)},${f.y.toFixed(0)}`);
    ok(Math.hypot(f.x, f.y) > 0.9 * Math.hypot(x0, y0), `${spelers}: slot ${f.slot} is niet naar de gastheer teruggezet: ${f.x.toFixed(0)},${f.y.toFixed(0)}`);
    ok(!f.wacht && !f.vastTijd, `${spelers}: slot ${f.slot} staat niet stil of vast`);
  }
  const info = s.hw.coopFociInfo;
  ok(info && info.buiten.size === 0, `${spelers}: niemand valt buiten het register van interessegebieden`);
  eq(info.bediend.size, spelers, `${spelers}: iedereen heeft een eigen interessegebied`);
  for (const w of [s.hw, ...gw]) ok(!VERBODEN_AFSTAND.test(tekst(w)) && !/te ver/i.test(tekst(w)), `${spelers}: geen melding over afstand: ${tekst(w).slice(0, 200)}`);

  // ---- 2. snapshots en kaartpunten: elke speler ziet de anderen op hun echte plek, ook 20 km weg
  gw.forEach((w) => { w.input.axis = () => [0, 0]; });
  s.step(3);
  for (const w of gw) {
    eq(w.coopPartners.length, spelers - 1, `${spelers}: een kaartpunt per medespeler`);
    for (const p of w.coopPartners) ok(Number.isFinite(p.x) && Number.isFinite(p.y), `${spelers}: kaartpunt met een plek`);
  }
  for (const f of figs()) {
    const gezien = gw[0].coopPartners.find((p) => p.slot === f.slot);
    if (gezien && f.slot !== 1) ok(Math.hypot(gezien.x - f.x, gezien.y - f.y) < 60, `${spelers}: slot ${f.slot} staat bij de gast op ${gezien.x.toFixed(0)},${gezien.y.toFixed(0)} i.p.v. ${f.x.toFixed(0)},${f.y.toFixed(0)}`);
  }
  eq(gw.every((w) => w.coopNet.session.status === 'ok'), true, `${spelers}: alle verbindingen ok`);

  // ---- 3. roepjes (pings) van iedereen komen overal aan
  for (const w of [s.hw, ...gw]) { w.audioEvents = []; w.input.s.add('7'); }
  s.step(2);
  for (const w of [s.hw, ...gw]) eq(w.coopPingMarks.length, spelers, `${spelers}: een baken per speler, ook van wie 20 km weg staat`);
  s.step(10);

  // ---- 4. een opdracht met twee spelers 10 km uit elkaar: start, loopt en eindigt per speler
  const eerste = figs()[0]; eerste.x = 10000; eerste.y = 0; s.hw.player.x = 0; s.hw.player.y = 0;
  const wasPressed0 = gw.map((w) => w.input.wasPressed);
  gw.forEach((w, i) => { let eens = true; const f = wasPressed0[i]; w.input.wasPressed = (k) => { if (k === 'j' && eens) { eens = false; return true; } return f(k); }; });
  const geld0 = gw.map((w) => w.money || 0);
  s.hw.mission = { phase: 'active', label: 'Het Loket', type: 'stages', index: 3, progressText: 'Stap in de auto', marker: { x: 30, y: 30 } }; s.step(3);
  gw.forEach((w, i) => { w.input.wasPressed = wasPressed0[i]; });
  for (const w of gw) ok(/Tammo speelt: Het Loket/.test(tekst(w)), `${spelers}: opdracht gemeld, ook aan wie 10 km weg staat`);
  s.hw.mission.progressText = 'Rij naar het loket'; s.step(2);
  ok(gw.every((w) => /volgende stap: Rij naar het loket/.test(tekst(w))), `${spelers}: de volgende stap komt bij iedereen aan`);
  ok(Math.hypot(eerste.x - 10000, eerste.y) < 5, `${spelers}: de opdracht zet niemand bij de groep: ${eerste.x.toFixed(0)},${eerste.y.toFixed(0)}`);
  s.hw.coopUitslag(true, 'Het Loket', '', 400); s.step(1);
  ok(gw.every((w) => /Het Loket gelukt!.*Jouw deel: €400\./.test(tekst(w))), `${spelers}: gelukt, per speler zijn deel`);
  ok(Math.hypot(eerste.x - 10000, eerste.y) < 5, `${spelers}: ook na het einde nog waar hij was`);
  for (const w of [s.hw, ...gw]) ok(!VERBODEN_AFSTAND.test(tekst(w)) && !/te ver/i.test(tekst(w)), `${spelers}: ook tijdens de opdracht geen melding over afstand`);

  // ---- 5. B blijft een vrijwillige hulp: geen dwang, geen tip; wie drukt komt bij de groep
  eq(N.bijGroepGebaar(gw[0]), true, `${spelers}: B werkt nog`); s.step(2);
  ok(Math.hypot(eerste.x - s.hw.player.x, eerste.y - s.hw.player.y) < 8, `${spelers}: na B staat hij bij de gastheer`);
  console.log(`  ${spelers} spelers: ok (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}

// ---- 6. de verboden teksten komen nergens in het spel terug (code, niet commentaar)
{
  const wortel = new URL('../../game/js/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  const bestanden = []; const loop = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) loop(p); else if (e.name.endsWith('.js')) bestanden.push(p); } };
  loop(wortel);
  const treffers = [];
  for (const b of bestanden) fs.readFileSync(b, 'utf8').split(/\r?\n/).forEach((r, i) => {
    const m = VERBODEN_AFSTAND.exec(r); if (!m) return;
    const c = r.indexOf('//'); if (c >= 0 && c < m.index && !/['"`][^'"`]*$/.test(r.slice(0, c))) return; // in commentaar
    if (/^\s*\*|^\s*\/\*/.test(r)) return;
    treffers.push(`${path.relative(wortel, b)}:${i + 1}: ${r.trim().slice(0, 140)}`);
  });
  ok(treffers.length === 0, 'verboden afstandstekst in de code:\n  ' + treffers.join('\n  '));
  const bron = (p) => fs.readFileSync(new URL('../../game/js/' + p, import.meta.url), 'utf8');
  ok(!/export (const|function) (LEASH_DIST|leash|FIGUUR_BAND|FIGUUR_WAARSCHUWING|FIGUUR_TERUG_S|bandFiguren|bandMetgezel|TE_VER_S|BUDGET_TEKST|LOS_TEKST|MAX_AFSTAND|ONGELADEN_S)\b/.test(bron('coop.js') + bron('coopnet.js') + bron('coopfoci.js') + bron('coopbestuur.js')), 'de oude band-API is weg');
  checks += 2;
}
console.log(`vrij_rondlopen_test: ${checks} controles ok (spelers: ${AANTALLEN.join(', ')})`);
