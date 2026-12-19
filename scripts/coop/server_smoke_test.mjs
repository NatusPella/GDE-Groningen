// Dedicated server (#1460), rooktest: het serverpakket wordt gebouwd, uitgepakt en als echt subproces gestart (zonder de repo erbij:
// alleen wat in de zip zit). Een nep-client (scripts/coop/mockclient.mjs) joint over lokaal TCP (127.0.0.1, geen internet), de
// server meldt het aansluiten en vertrekken, de beheerder blokkeert een verbinding, een oude versie wordt geweigerd, stop en
// herstart werken, en in de uitvoer en het logbestand staat geen IP-adres en geen koppelcode (alleen op de UITNODIGING-regel).
//   node scripts/coop/server_smoke_test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { maakPakket } from '../server_pakket.mjs';
import { pakUit } from '../server_zip.mjs';
import { startMockGuest } from './mockclient.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms, wat) => { const e = Date.now() + ms; while (Date.now() < e) { if (f()) return; await sleep(50); } throw new Error('time-out: ' + wat); };
const vrijePoort = () => new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(0, '0.0.0.0', () => { const p = s.address().port; s.close(() => res(p)); }); });
const platform = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : 'linux';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-server-smoke-'));
let n = 0;
const t = async (naam, f) => { const r = await f(); n++; console.log(`  ok ${naam}${r ? ': ' + r : ''}`); };

// Een pakket bouwen en uitpakken onder tmp; de versie 'dev' is die van de repo, zodat de nep-client dezelfde versie spreekt.
function pak(versie, naam) {
  const zipMap = path.join(tmp, 'zips-' + naam), uit = path.join(tmp, 'pakket-' + naam);
  const r = maakPakket({ platform, versie, uitMap: zipMap });
  pakUit(r.pad, uit);
  return path.join(uit, 'GDE-Groningen-server');
}

// Een serverproces met zijn commando's en uitvoer.
async function startProces(dir, cfgExtra = {}, naam = 'a') {
  const poort = await vrijePoort();
  const logBestand = path.join(tmp, `log-${naam}.txt`);
  const cfg = { sessienaam: 'Rooktest', maxSpelers: 4, poort, adres: '127.0.0.1', upnp: false, logBestand, ...cfgExtra };
  const cfgPad = path.join(tmp, `config-${naam}.json`);
  fs.writeFileSync(cfgPad, JSON.stringify(cfg));
  const p = spawn(process.execPath, ['--no-warnings', 'server/gde-server.mjs', `--config=${cfgPad}`], { cwd: dir, stdio: ['pipe', 'pipe', 'pipe'] });
  const regels = []; let rest = '';
  p.stdout.on('data', (d) => { rest += d; const l = rest.split(/\r?\n/); rest = l.pop(); regels.push(...l); });
  p.stderr.on('data', (d) => { regels.push('STDERR ' + d); });
  const h = { p, regels, poort, logBestand, exit: null };
  p.on('exit', (c) => { h.exit = c; });
  h.zeg = (c) => p.stdin.write(c + '\n');
  await until(() => regels.some((r) => r.startsWith('Commando')) || h.exit !== null, 15000, 'de server meldt zich');
  if (h.exit !== null) throw new Error('de server stopte meteen: ' + regels.join(' | '));
  const code = regels.find((r) => r.startsWith('UITNODIGING: '));
  h.code = code ? code.slice(13) : '';
  h.tot = (re, ms = 8000) => until(() => regels.some((r) => re.test(r)), ms, String(re));
  h.stop = async () => { if (h.exit === null) { h.zeg('stop'); await until(() => h.exit !== null, 10000, 'de server stopt'); } return h.exit; };
  return h;
}

const gasten = [];
const gast = async (opts) => { const g = await startMockGuest({ net: { latency: 0.01 }, ...opts }); gasten.push(g); return g; };
let proces = null;
try {
  const dir = pak('dev', 'dev');
  await t('config controleren in het uitgepakte pakket (--check)', async () => {
    const out = await new Promise((res) => { const c = spawn(process.execPath, ['--no-warnings', 'server/gde-server.mjs', '--check'], { cwd: dir }); let o = ''; c.stdout.on('data', (d) => { o += d; }); c.on('exit', (code) => res({ code, o })); });
    assert.equal(out.code, 0, out.o); assert.match(out.o, /klopt/);
  });

  proces = await startProces(dir);
  await t('de server start uit het pakket en toont de uitnodigingscode', async () => {
    assert.match(proces.code, /^GDE2-127\.0\.0\.1:\d+-/); assert.ok(proces.regels.some((r) => /privé/.test(r)), 'standaard privé');
    return `poort ${proces.poort}`;
  });

  await t('een nep-client joint (voorlobby en later aansluiten) en vertrekt weer; de server meldt beide', async () => {
    const a = await gast({ code: proces.code, seed: 1 });
    await until(() => a.session.status === 'ok', 10000, 'gast 1 is binnen');
    assert.equal(a.session.slot, 1);
    await proces.tot(/speler-1 sloot aan \(1 van 4\)/);
    const b = await gast({ code: proces.code, seed: 2 }); // later aansluiten terwijl speler 1 al speelt
    await until(() => b.session.status === 'ok', 10000, 'gast 2 is binnen');
    await proces.tot(/speler-2 sloot aan \(2 van 4\)/);
    proces.zeg('status'); await proces.tot(/Spelers: 2 van 4/);
    await until(() => a.last() && a.last().players && a.last().players.length === 2, 8000, 'beide spelers in de snapshot');
    await a.stop(); await proces.tot(/speler-1 vertrok \(1 van 4\)/, 12000);
    return 'aansluiten, later aansluiten en vertrekken';
  });

  await t('de beheerder blokkeert een verbinding: speler-2 wordt verwijderd en komt er met zijn token niet meer in', async () => {
    const g2 = gasten[1];
    const token = g2.session.token;
    proces.zeg('blokkeer speler-2'); await proces.tot(/speler-2 is geblokkeerd door de beheerder/);
    await until(() => g2.session.status !== 'ok', 10000, 'speler 2 is eruit');
    const weer = await gast({ code: proces.code, seed: 3, token }).catch((e) => e);
    if (!(weer instanceof Error)) { await sleep(1500); assert.notEqual(weer.session.status, 'ok', 'met het oude token komt hij er niet in'); }
    proces.zeg('blokkeer speler-9'); await proces.tot(/Die speler bestaat niet/);
  });

  await t('herstart en stop: de server draait weer met een nieuwe code, en stopt netjes met exitcode 0', async () => {
    const oud = proces.code;
    proces.zeg('herstart'); await proces.tot(/Herstart\. De uitnodigingscode is nieuw/, 15000);
    const nieuw = [...proces.regels].reverse().find((r) => r.startsWith('UITNODIGING: ')).slice(13);
    assert.notEqual(nieuw, oud, 'nieuwe code na herstart');
    const c = await gast({ code: nieuw, seed: 4 });
    await until(() => c.session.status === 'ok', 10000, 'joinen na herstart');
    assert.equal(await proces.stop(), 0, 'exitcode 0');
  });

  await t('geen IP-adres en geen koppelcode in de log en de uitvoer (alleen de UITNODIGING-regel)', async () => {
    const log = fs.readFileSync(proces.logBestand, 'utf8');
    const uit = proces.regels.filter((r) => !/^(UITNODIGING|In het eigen netwerk): /.test(r)).join('\n');
    for (const [wat, tekst] of [['logbestand', log], ['uitvoer', uit]]) {
      assert.ok(!/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(tekst), `${wat} bevat een IPv4-adres`);
      assert.ok(!/GDE2-/.test(tekst), `${wat} bevat een koppelcode`);
      assert.ok(!/\b[0-9a-f]{1,4}(:[0-9a-f]{0,4}){3,7}\b/i.test(tekst.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '')), `${wat} bevat een IPv6-adres`);
    }
    assert.match(log, /speler-1 sloot aan/); assert.ok(!/Tammo|naam/i.test(log.replace(/sessie "Rooktest"/, '')), 'geen spelersnamen');
    return `${log.split('\n').filter(Boolean).length} logregels`;
  });

  await t('een client met een andere versie wordt geweigerd (versie-eis)', async () => {
    const dir2 = pak('9.9.9', 'oud');
    const p2 = await startProces(dir2, {}, 'b');
    try {
      const g = await startMockGuest({ code: p2.code, seed: 5 }); gasten.push(g);
      await until(() => g.session.rejected, 10000, 'de weigering');
      assert.equal(g.session.rejected, 'versie'); assert.equal(g.session.remoteVersion, '9.9.9');
      p2.zeg('status'); await p2.tot(/Spelers: 0 van 4/);
    } finally { await p2.stop(); }
  });

  await t('een wachtwoord werkt: zonder wachtwoord geweigerd', async () => {
    const p3 = await startProces(dir, { wachtwoord: 'zomer' }, 'c');
    try {
      const g = await gast({ code: p3.code, seed: 6 });
      await until(() => g.session.rejected, 10000, 'de weigering');
      assert.equal(g.session.rejected, 'wachtwoord');
    } finally { await p3.stop(); }
  });
  console.log(`server_smoke_test: ${n} controles ok`);
} catch (e) {
  console.log('FAIL ' + (e && e.stack ? e.stack : e)); if (proces) console.log(proces.regels.slice(-15).join('\n')); process.exitCode = 1;
} finally {
  for (const g of gasten) { try { await g.stop(); } catch (e) { /* al weg */ } }
  if (proces && proces.exit === null) { try { proces.p.kill(); } catch (e) { /* al weg */ } }
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(process.exitCode || 0);
}
