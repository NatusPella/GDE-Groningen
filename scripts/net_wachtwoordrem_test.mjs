// Veiligheid 13 (#1602): een rem op het raden van het wachtwoord van een sessie. Pure rem en de echte hub met geheugenverbindingen.
//   node scripts/net_wachtwoordrem_test.mjs
import assert from 'node:assert/strict';
import { createLink, makeRng } from '../game/js/net/memtransport.js';
import { HostHub } from '../game/js/net/hub.js';
import { ClientSession } from '../game/js/net/session.js';
import { maakRem, wachtwoordGelijk, REM } from '../game/js/net/wachtwoordrem.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// ---- de rem zelf
{
  let nu = 100;
  const rem = maakRem(() => nu);
  ok(rem.vrij() && rem.wacht() === 0, 'een nieuwe rem staat open');
  for (let i = 0; i < REM.maxFout - 1; i++) { nu += 1; ok(!rem.fout() && rem.vrij(), 'fout ' + (i + 1) + ': nog open'); }
  nu += 1; ok(rem.fout() && !rem.vrij(), 'de laatste fout sluit de rem');
  ok(rem.wacht() > 0 && rem.wacht() <= REM.blokkade, 'er is een wachttijd');
  nu += REM.blokkade + 1; ok(rem.vrij(), 'na de blokkade staat hij weer open');
  // fouten buiten het venster tellen niet mee
  const r2 = maakRem(() => nu);
  for (let i = 0; i < REM.maxFout - 1; i++) r2.fout();
  nu += REM.venster + 1; r2.fout(); ok(r2.vrij(), 'oude fouten vervallen');
  // goed wachtwoord zet de teller terug
  const r3 = maakRem(() => nu);
  for (let i = 0; i < REM.maxFout - 1; i++) r3.fout();
  r3.goed(); r3.fout(); ok(r3.vrij(), 'een goed wachtwoord zet de teller terug');
}
ok(wachtwoordGelijk('geheim', 'geheim') && !wachtwoordGelijk('geheim', 'geheiM') && !wachtwoordGelijk('geheim', 'geheim1') && !wachtwoordGelijk('geheim', null), 'vergelijken');

// ---- de hub: nieuwe verbindingen delen één rem
const INFO = { game: 'gde', proto: 1, version: 'x', tiles: '-', story: 'oud' };
let klok = 1000;
const sim = { applyInput() {}, snapshot: () => ({ players: [], shared: {} }), fullState: () => ({}) };
const hub = new HostHub({ info: INFO, seed: 1, sim, max: 4, caps: ['scene'], rand: makeRng(5), wachtwoord: 'geheim1', nu: () => klok });
const clients = []; const links = [];
const komt = (ww, seed) => {
  const l = createLink({ latency: 0.03, jitter: 0, loss: 0, seed });
  hub.accept(l.a);
  const c = new ClientSession(l.b, { info: { ...INFO, char: 'tammo', ...(ww != null ? { wachtwoord: ww } : null) }, caps: ['scene'] }, makeRng(seed));
  clients.push(c); links.push(l);
  for (let i = 0; i < 120; i++) { hub.tick(1 / 60); for (const x of clients) x.tick(1 / 60); for (const k of links) k.advance(1 / 60); }
  return c;
};
{
  const goed = komt('geheim1', 1);
  ok(goed.status === 'ok' || goed.joined, 'met het juiste woord kom je binnen (' + goed.status + ')');
  let laatste = null;
  for (let i = 0; i < REM.maxFout; i++) { laatste = komt('fout' + i, 20 + i); ok(laatste.rejected === 'wachtwoord', 'fout woord ' + i + ' geweigerd'); }
  const nietNu = komt('geheim1', 40);
  ok(nietNu.rejected === 'wachtwoord', 'tijdens de blokkade weigert ook het goede woord (' + nietNu.status + ')');
  klok += REM.blokkade + 1;
  const weer = komt('geheim1', 41);
  ok(weer.status === 'ok' || weer.joined, 'na de blokkade kom je weer binnen (' + weer.status + ')');
}
console.log(`net_wachtwoordrem_test: ${n}/${n} ok`);
