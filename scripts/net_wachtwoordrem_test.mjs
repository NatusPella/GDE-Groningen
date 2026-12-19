// Veiligheid 13 (#1602): een rem op het raden van het wachtwoord van een sessie. Pure rem en de echte hub met geheugenverbindingen.
//   node scripts/net_wachtwoordrem_test.mjs
import assert from 'node:assert/strict';
import { createLink, makeRng } from '../game/js/net/memtransport.js';
import { HostHub } from '../game/js/net/hub.js';
import { ClientSession } from '../game/js/net/session.js';
import { maakRem, maakAanvragerRem, wachtwoordGelijk, REM, AANVRAGER_REM } from '../game/js/net/wachtwoordrem.js';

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

// ---- de rem per aanvrager: een vreemde sluit alleen zichzelf buiten (AI-review 19-12)
{
  let nu = 100;
  const r = maakAanvragerRem(() => nu);
  for (let i = 0; i < REM.maxFout; i++) { nu += 1; r.toelaten('vreemde'); r.fout('vreemde'); }
  ok(!r.toelaten('vreemde'), 'de vreemde is geblokkeerd');
  ok(r.toelaten('gast'), 'een andere aanvrager is niet geblokkeerd');
  ok(r.wacht('vreemde') > 0 && r.wacht('gast') === 0, 'alleen de vreemde moet wachten');
  // een gokker met steeds een nieuwe id: pacing, geen slot
  const p = maakAanvragerRem(() => nu);
  const PL = AANVRAGER_REM.plafond;
  for (let i = 0; i < PL.maxFout; i++) { nu += 1; p.fout('g' + i); }
  ok(p.gepaced(), 'na een reeks fouten van wie dan ook gaat de pacing in');
  nu += PL.tempo; ok(p.toelaten('nieuw1'), 'na het tempo mag er weer één beoordeling door');
  ok(!p.toelaten('nieuw2'), 'twee beoordelingen binnen het tempo niet');
  nu += PL.venster + 1; ok(!p.gepaced() && p.toelaten('nieuw3') && p.toelaten('nieuw4'), 'zonder nieuwe fouten is de pacing voorbij');
  // begrensd geheugen
  const k = maakAanvragerRem(() => nu, { maxAanvragers: 8 });
  for (let i = 0; i < 100; i++) k.fout('x' + i);
  ok(k.aantal() <= 8, 'het geheugen van de rem is begrensd');
}

// ---- de hub: een geblokkeerde verbinding sluit alleen zichzelf buiten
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
  for (let i = 0; i < REM.maxFout; i++) { const x = komt('fout' + i, 20 + i); ok(x.rejected === 'wachtwoord', 'fout woord ' + i + ' geweigerd'); klok += 1; }
  const goed = komt('geheim1', 1);
  ok(goed.status === 'ok' || goed.joined, 'na vijf fouten van vreemden komt de goede gast met het juiste woord gewoon binnen (' + goed.status + ')');
  for (let i = 0; i < AANVRAGER_REM.plafond.maxFout; i++) { komt('gok' + i, 60 + i); klok += 1; }
  const nietNu = komt('geheim1', 40);
  ok(nietNu.rejected === 'wachtwoord', 'tijdens de pacing van een gokker wacht ook een nieuwe aanvrager (' + nietNu.status + ')');
  klok += AANVRAGER_REM.plafond.tempo + 1;
  const weer = komt('geheim1', 41);
  ok(weer.status === 'ok' || weer.joined, 'na het tempo komt de goede gast binnen (' + weer.status + ')');
}
console.log(`net_wachtwoordrem_test: ${n}/${n} ok`);
