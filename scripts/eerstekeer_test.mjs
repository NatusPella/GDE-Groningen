// Test: eerste-keer-momenten (game/js/eerstekeer.js): één keer per soort, geen stem, Nederlandse korte tekst, winkelsoort -> id.
import { EERSTE_KEER, eersteKeerVoorWinkel, meldEersteKeer, toonUitgesteld } from '../game/js/eerstekeer.js';
let ok = 0; let fout = 0;
const check = (c, m) => { if (c) ok++; else { fout++; console.error('FOUT:', m); } };
const gezien = new Set();
const opslag = { gezien: (id) => gezien.has(id), zet: (id) => gezien.add(id) };
const msgs = [];
const world = { addMessage: (t, s, o) => msgs.push({ t, s, o }) };
check(meldEersteKeer(world, 'eerste-koop', opslag) === 'eerste-koop', 'eerste keer toont');
check(meldEersteKeer(world, 'eerste-koop', opslag) === null, 'tweede keer stil');
check(msgs.length === 1 && msgs[0].o.kind === 'tip' && msgs[0].o.key === 'eerste-koop', 'één tip-melding met sleutel');
check(meldEersteKeer(world, 'bestaat-niet', opslag) === null, 'onbekend id doet niets');
check(meldEersteKeer(null, 'eerste-winkel', opslag) === null && meldEersteKeer(world, 'eerste-winkel', null) === null, 'zonder wereld of opslag niets');
check(eersteKeerVoorWinkel('kleding') === 'eerste-kleding' && eersteKeerVoorWinkel('spuit') === 'eerste-tuning' && eersteKeerVoorWinkel('wapens') === 'eerste-winkel', 'winkelsoort naar id');
// uitgesteld: pas na toonUitgesteld, en maar één keer
const w2 = { addMessage: (t) => msgs.push({ t }) }; const n0 = msgs.length;
meldEersteKeer(w2, 'eerste-kleding', opslag, true);
check(msgs.length === n0, 'uitgesteld: nog niets getoond');
toonUitgesteld(w2); toonUitgesteld(w2);
check(msgs.length === n0 + 1, 'uitgesteld: één melding na het sluiten');
for (const [id, t] of Object.entries(EERSTE_KEER)) {
  check(t.split(/\s+/).length <= 16, `${id}: hooguit 16 woorden`);
  check(!/winter|sneeuw/i.test(t), `${id}: altijd zomer`);
}
console.log(`eerstekeer_test: ${ok} controles ok${fout ? `, ${fout} FOUT` : ''}`);
process.exit(fout ? 1 : 0);
