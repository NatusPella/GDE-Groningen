// #1533: NPC's (een taxiklant) stappen zichtbaar in en uit: loopt naar de deur, deur open, in, deur dicht; het voertuig wacht (npcinstap.js).
//   node scripts/npcinstap_test.mjs
import assert from 'node:assert/strict';
import { bouwNpcInstap, stapStand, stapNpcInstap, startUitstap, tickNpcUit, MAX_UIT } from '../game/js/npcinstap.js';
import { instapVast } from '../game/js/instapketen.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const auto = (o = {}) => ({ x: 100, y: 50, angle: 0.4, speed: 0, model: { name: 'sedan', len: 4.5, wid: 1.8 }, ...o });
const ver = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

t('de keten van een instapper begint bij zijn plek en heeft naderen, deur open, instappen en deur dicht', () => {
  const v = auto();
  const job = bouwNpcInstap(v, { x: 108, y: 56 }, { kant: 1 });
  const fasen = job.keten.fasen.map((f) => f.fase);
  assert.equal(fasen[0], 'naderen');
  assert.ok(fasen.includes('instappen'));
  assert.ok(job.keten.duur > 0.5);
  const s0 = stapStand(job, 0);
  assert.ok(ver(s0, { x: 108, y: 56 }) < 1.5, 'begint dicht bij zijn plek: ' + ver(s0, { x: 108, y: 56 }).toFixed(2));
});
t('het lichaam beweegt van de plek naar de deur en dan naar de stoel, zonder sprongen groter dan een loopstap', () => {
  const v = auto();
  const job = bouwNpcInstap(v, { x: 106, y: 53 }, { kant: 1 });
  let vorige = stapStand(job, 0), max = 0;
  for (let tt = 0.02; tt <= job.keten.duur; tt += 0.02) {
    const s = stapStand(job, tt);
    max = Math.max(max, ver(s, vorige) / 0.02);
    vorige = s;
  }
  assert.ok(max < 6, 'hoogste snelheid ' + max.toFixed(2) + ' m/s');
});
t('de deur staat open tijdens het instappen en is dicht aan het eind; de figuur is dan onzichtbaar (hij zit)', () => {
  const v = auto();
  const job = bouwNpcInstap(v, { x: 104, y: 52 }, { kant: 1 });
  let ooit = false;
  for (let tt = 0; tt < job.keten.duur; tt += 0.02) if (stapStand(job, tt).deurOpen === 1) ooit = true;
  assert.ok(ooit, 'de deur ging open');
  const eind = stapStand(job, job.keten.duur + 0.5);
  assert.equal(eind.klaar, true);
  assert.equal(eind.deurOpen, 0);
  assert.equal(eind.zichtbaar, false);
});
t('het voertuig wacht zolang de klant er niet in zit en is daarna vrij', () => {
  const v = auto();
  const job = bouwNpcInstap(v, { x: 104, y: 52 }, { kant: 1 });
  const nu = 1000000;
  let vast = false, einde = null;
  for (let i = 0; i < 400 && !einde; i++) {
    const r = stapNpcInstap(job, 1 / 60, nu);
    vast = vast || instapVast(v, nu + 1);
    einde = r.einde;
  }
  assert.ok(vast, 'het voertuig werd vastgehouden');
  assert.equal(einde, 'klaar');
  assert.equal(instapVast(v, nu + 10000), false, 'daarna is de deadline verlopen');
});
t('een voertuig dat gaat rijden midden in de keten: de klant grijpt vast; een wrak stopt de keten', () => {
  const v = auto();
  const job = bouwNpcInstap(v, { x: 104, y: 52 }, { kant: 1 });
  job.t = job.keten.fasen[0].tot + 0.01;
  v.speed = 3;
  assert.equal(stapNpcInstap(job, 0.02).einde, 'vastgrijpen');
  const w = auto({ wrecked: true });
  assert.equal(stapNpcInstap(bouwNpcInstap(w, { x: 104, y: 52 }, { kant: 1 }), 0.02).einde, 'wrak');
});
t('uitstappen: de klant begint op de stoel, eindigt naast het voertuig en de deur gaat open en dicht', () => {
  const v = auto();
  const ped = { x: 0, y: 0, angle: 0, state: 'wander' };
  let klaarMet = null;
  const wereld = { npcUit: null };
  const job = startUitstap(wereld, v, ped, { kant: 1, onEind: (p) => { klaarMet = p; } });
  assert.ok(job && wereld.npcUit.length === 1);
  assert.equal(ped.scripted, true);
  const deurId = job.pun.deurId;
  assert.ok(deurId, 'een sedan heeft een deur aan de rechterkant');
  const start = { x: ped.x, y: ped.y };
  assert.ok(ver(start, v) < 2.2, 'begint bij het voertuig');
  let open = false;
  for (let i = 0; i < 400 && wereld.npcUit.length; i++) { tickNpcUit(wereld, 1 / 60); if (v.doors && v.doors.want[deurId] === 1) open = true; }
  assert.ok(open, 'de deur ging open');
  assert.equal(wereld.npcUit.length, 0);
  assert.equal(klaarMet, ped);
  assert.equal(ped.scripted, false);
  assert.ok(ver(ped, v) > 1.4 && ver(ped, v) < 3.5, 'staat naast het voertuig: ' + ver(ped, v).toFixed(2));
  assert.equal(v.doors.want[deurId], 0);
});
t('te veel gelijktijdige uitstappers: de oudste wordt meteen afgerond, een dode klant verdwijnt uit de lijst', () => {
  const v = auto();
  const wereld = {};
  const peds = [];
  for (let i = 0; i < MAX_UIT + 2; i++) { const p = { x: 0, y: 0, state: 'wander' }; peds.push(p); startUitstap(wereld, v, p, {}); }
  assert.equal(wereld.npcUit.length, MAX_UIT);
  assert.equal(peds[0].scripted, false);
  peds[MAX_UIT + 1].state = 'dead';
  tickNpcUit(wereld, 0.02);
  assert.equal(wereld.npcUit.length, MAX_UIT - 1);
  assert.equal(tickNpcUit({}, 0.1), 0);
});
t('zonder voertuig of figuur geen fout', () => {
  assert.equal(startUitstap({}, null, {}), null);
  assert.equal(startUitstap({}, auto(), null), null);
});
console.log(`npcinstap: alle ${n} checks groen`);
