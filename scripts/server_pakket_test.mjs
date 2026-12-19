// Dedicated server (#1460): de zip-inhoud klopt met het manifest (server/pakket-manifest.json). Per platform: de vaste bestanden, de
// statische netcode-sluiting, geen beeld, kaart of geluid, de versie in de stempel, de juiste start-scripts met de juiste regeleinden en
// rechten, een zip die zichzelf controleert (crc) en reproduceerbaar is. Het uitpakken en starten zelf staat in coop/server_smoke_test.mjs.
//   node scripts/server_pakket_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { leesManifest, sluiting, lijstPakket, maakPakket } from './server_pakket.mjs';
import { leesZip } from './server_zip.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-pakket-'));
let n = 0;
const ok = (f, m) => { n++; try { f(); } catch (e) { console.log('FAIL ' + m + ': ' + e.message); process.exitCode = 1; } };
const man = leesManifest();
const TOP = man.top + '/';

try {
  ok(() => assert.deepEqual([...man.platforms].sort(), ['linux', 'macos', 'windows']), 'het manifest kent drie platforms');
  for (const [van] of [...man.vast.alle, ...man.vast.windows, ...man.vast.linux, ...man.vast.macos]) ok(() => assert.ok(fs.existsSync(path.join(ROOT, van)), 'bestaat niet'), `manifestbestand ${van} bestaat`);
  const sl = sluiting(man.ingangen);
  ok(() => assert.deepEqual(sl.fouten, []), 'de netcode haalt niets binnen dat er niet hoort (three, een URL, een ontbrekend bestand)');
  ok(() => assert.ok(sl.bestanden.length > 100 && sl.bestanden.length < 800, `aantal modules ${sl.bestanden.length}`), 'het aantal modules is plausibel');
  for (const nodig of ['game/js/coopnet.js', 'game/js/net/session.js', 'game/js/net/hub.js', 'game/js/net/koploos.js', 'game/js/net/protocol.js', 'game/js/multiplayerloadsync.js', 'game/js/multiplayerkick.js', 'game/js/coophostwissel.js', 'game/js/version.js']) {
    ok(() => assert.ok(sl.bestanden.includes(nodig), 'ontbreekt in de sluiting'), `de sluiting bevat ${nodig} (stemregel, hostwissel, laadsync, hub)`);
  }

  const versie = '0.71.0';
  const hashes = {};
  for (const platform of man.platforms) {
    const { zipNaam, bestanden } = lijstPakket({ platform, versie });
    ok(() => assert.equal(zipNaam, `GDE-Groningen-${versie}-server-${platform}.zip`), `${platform}: de naam van de zip`);
    const namen = bestanden.map((f) => f.naam);
    ok(() => assert.equal(new Set(namen).size, namen.length, 'dubbele bestanden'), `${platform}: geen dubbele bestanden`);
    ok(() => assert.ok(namen.every((x) => x.startsWith(TOP)), 'alles onder één map'), `${platform}: alles onder ${TOP}`);
    // alle vaste bestanden van dit platform staan erin, en andere platforms hun start-scripts niet
    const verwacht = [...man.vast.alle, ...man.vast[platform]].map(([, naar]) => TOP + naar);
    for (const v of verwacht) ok(() => assert.ok(namen.includes(v), 'ontbreekt'), `${platform}: ${v} zit in de zip`);
    for (const andere of man.platforms.filter((p) => p !== platform)) for (const [, naar] of man.vast[andere]) {
      if (!man.vast[platform].some(([, x]) => x === naar)) ok(() => assert.ok(!namen.includes(TOP + naar), 'hoort er niet'), `${platform}: ${naar} (van ${andere}) zit er niet in`);
    }
    // wat er buiten het manifest in zit is precies de game/js-sluiting plus package.json
    const extra = namen.filter((x) => !verwacht.includes(x) && x !== TOP + 'package.json');
    ok(() => assert.deepEqual(extra, sl.bestanden.map((f) => TOP + f).sort()), `${platform}: de rest van de zip is precies de netcode-sluiting`);
    // geen beeld, kaart of geluid
    for (const v of man.verboden) ok(() => assert.ok(!namen.some((x) => x.includes(v)), `bevat ${v}`), `${platform}: geen "${v}" in de zip`);
    ok(() => assert.ok(!namen.some((x) => x.startsWith(TOP + 'game/world') || x.includes('/tiles/')), 'wereldtegels'), `${platform}: geen wereldtegels`);
    // de versiestempel
    const stempel = bestanden.find((f) => f.naam === TOP + man.stempel).data.toString('utf8');
    ok(() => assert.ok(stempel.includes(`export const VERSION = '${versie}';`) && /BUILD_DEV = false/.test(stempel), stempel), `${platform}: version.js draagt ${versie}`);
    const pj = JSON.parse(bestanden.find((f) => f.naam === TOP + 'package.json').data.toString('utf8'));
    ok(() => assert.deepEqual([pj.type, pj.version], ['module', versie]), `${platform}: package.json (type module, versie)`);
    const leesmij = bestanden.find((f) => f.naam === TOP + 'LEESMIJ.txt').data.toString('utf8');
    ok(() => assert.ok(leesmij.includes(versie) && !leesmij.includes('@VERSIE@')), `${platform}: de leesmij noemt de versie`);
    // de config in het pakket is het voorbeeld: privé
    const cfg = JSON.parse(bestanden.find((f) => f.naam === TOP + 'server.config.json').data.toString('utf8'));
    ok(() => assert.equal(cfg.openbaar, false), `${platform}: de meegeleverde config is privé`);
    // regeleinden en rechten
    for (const f of bestanden) {
      if (f.naam.endsWith('.bat')) ok(() => assert.ok(!/[^\r]\n/.test(f.data.toString('utf8')), 'LF in een bat'), `${platform}: ${f.naam.slice(TOP.length)} heeft CRLF`);
      if (f.naam.endsWith('.sh')) { ok(() => assert.ok(!f.data.includes(13), 'CR in een sh'), `${platform}: ${f.naam.slice(TOP.length)} heeft LF`); ok(() => assert.ok(f.uitvoerbaar), `${platform}: ${f.naam.slice(TOP.length)} is uitvoerbaar`); }
    }
    // schrijven en terugleggen
    const r = maakPakket({ platform, versie, uitMap: tmp });
    const terug = leesZip(r.pad);
    ok(() => assert.deepEqual(terug.map((f) => f.naam), namen), `${platform}: de zip bevat precies de lijst`);
    ok(() => assert.ok(terug.every((f, i) => f.data.equals(bestanden[i].data))), `${platform}: de inhoud is gelijk en de crc klopt`);
    ok(() => assert.equal(terug.filter((f) => f.uitvoerbaar).map((f) => f.naam).join(), bestanden.filter((f) => f.uitvoerbaar).map((f) => f.naam).join()), `${platform}: de uitvoerbare bestanden blijven uitvoerbaar`);
    ok(() => assert.ok(r.zipBytes < man.maxBytes / 2, `${r.zipBytes} bytes`), `${platform}: de zip is klein`);
    hashes[platform] = fs.readFileSync(r.pad).toString('base64').length;
    const tweede = maakPakket({ platform, versie, uitMap: path.join(tmp, 'again') });
    ok(() => assert.ok(fs.readFileSync(r.pad).equals(fs.readFileSync(tweede.pad)), 'verschillend'), `${platform}: dezelfde invoer geeft dezelfde zip`);
  }
  ok(() => assert.throws(() => lijstPakket({ platform: 'amiga', versie }), /Onbekend platform/), 'een onbekend platform wordt geweigerd');
  ok(() => assert.throws(() => lijstPakket({ platform: 'linux', versie: '1 2' }), /geen versie/), 'een rare versie wordt geweigerd');
  // de handleiding en de leesmij voor de speler noemen de zip
  const doc = fs.readFileSync(path.join(ROOT, 'docs', 'DEDICATED-SERVER.md'), 'utf8');
  ok(() => assert.ok(/GDE-Groningen-<versie>-server-<platform>\.zip/.test(doc)), 'de handleiding noemt de naam van de zip');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(process.exitCode ? 'server_pakket_test: FAIL' : `server_pakket_test: ${n} controles ok`);
