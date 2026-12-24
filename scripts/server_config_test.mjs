// Dedicated server (#1460): de configuratie en de log. Ongeldige poort, ontbrekende velden, standaard privé, de naamfilter van de
// openbare lijst, het voorbeeldbestand zelf, en een log die geen IP-adres, geen koppelcode en geen naam doorlaat.
//   node scripts/server_config_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { valideerConfig, leesConfig, STANDAARD } from '../server/config.mjs';
import { maakLog, schoon } from '../server/log.mjs';
import { schoonNaam } from '../game/js/net/serverlijst.js';
import { plekUitLabel, formatUptime } from '../server/gde-server.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0;
const ok = (f, m) => { n++; try { f(); } catch (e) { console.log('FAIL ' + m + ': ' + e.message); process.exitCode = 1; } };
const fout = (ruw, re, m, opt) => ok(() => { const r = valideerConfig(ruw, opt); assert.equal(r.ok, false, 'hoort te falen'); assert.ok(r.fouten.some((f) => re.test(f)), r.fouten.join(' | ')); assert.equal(r.config, null); }, m);

ok(() => { const r = valideerConfig({ sessienaam: 'Zomeravond' }); assert.ok(r.ok, r.fouten.join()); assert.equal(r.config.openbaar, false); assert.equal(r.config.wachtwoord, ''); assert.equal(r.config.versieEis, 'exact'); assert.equal(r.config.maxSpelers, 8); }, 'alleen een naam is genoeg en de standaard is privé zonder wachtwoord');
ok(() => assert.equal(STANDAARD.openbaar, false), 'de standaard van openbaar is uit');
ok(() => assert.ok(Object.isFrozen(valideerConfig({ sessienaam: 'Zomer' }).config)), 'de config is bevroren');
fout({}, /sessienaam/, 'een ontbrekende sessienaam');
fout({ sessienaam: '   ' }, /sessienaam/, 'een lege sessienaam');
fout({ sessienaam: 'x'.repeat(30) }, /te lang/, 'een te lange naam');
fout({ sessienaam: 'Zomer', poort: 0 }, /poort/, 'poort 0');
fout({ sessienaam: 'Zomer', poort: 70000 }, /poort/, 'poort boven 65535');
fout({ sessienaam: 'Zomer', poort: '41234' }, /poort/, 'een poort als tekst');
fout({ sessienaam: 'Zomer', poort: 80 }, /1024/, 'een poort onder 1024');
fout({ sessienaam: 'Zomer', poort: 4.5 }, /poort/, 'een poort met komma');
fout({ sessienaam: 'Zomer', maxSpelers: 1 }, /maxSpelers/, 'te weinig spelers');
fout({ sessienaam: 'Zomer', maxSpelers: 17 }, /maxSpelers/, 'te veel spelers');
fout({ sessienaam: 'Zomer', wachtwoord: 'x'.repeat(33) }, /wachtwoord/, 'een te lang wachtwoord');
fout({ sessienaam: 'Zomer', wachtwoord: 12 }, /wachtwoord/, 'een wachtwoord dat geen tekst is');
fout({ sessienaam: 'Zomer', openbaar: 'ja' }, /openbaar/, 'openbaar als tekst');
fout({ sessienaam: 'Zomer', versieEis: 'minimaal' }, /versieEis/, 'een versie-eis die niet bestaat');
fout({ sessienaam: 'Zomer', logNiveau: 'luid' }, /logNiveau/, 'een onbekend lognivo');
fout({ sessienaam: 'Zomer', pioort: 41234 }, /Onbekend veld/, 'een typfout in een veldnaam');
fout({ sessienaam: 'Zomer', adres: 'een adres met spaties' }, /adres/, 'een adres met spaties');
fout([], /JSON-object/, 'een array als config');
fout(null, /JSON-object/, 'null als config');
fout({ sessienaam: 'Bel 0612345678' }, /adres, telefoonnummer/, 'een telefoonnummer als naam (de filter van de openbare lijst)', { naamFilter: schoonNaam });
fout({ sessienaam: 'www.voorbeeld.nl' }, /internetadres|adres/, 'een internetadres als naam', { naamFilter: schoonNaam });
ok(() => { const r = valideerConfig({ sessienaam: '  Zomer   avond ' }, { naamFilter: schoonNaam }); assert.ok(r.ok); assert.equal(r.config.sessienaam, 'Zomer avond'); }, 'spaties in de naam worden opgeschoond');
ok(() => { const r = valideerConfig({ _opmerking: 'x', sessienaam: 'Zomer' }); assert.ok(r.ok, 'velden met _ worden genegeerd'); }, 'opmerkingvelden mogen');

// het voorbeeldbestand in het pakket moet zelf kloppen en privé zijn
ok(() => { const r = leesConfig(path.join(ROOT, 'server', 'server.config.json'), { naamFilter: schoonNaam }); assert.ok(r.ok, r.fouten.join()); assert.equal(r.config.openbaar, false); assert.equal(r.config.wachtwoord, ''); assert.equal(r.config.upnp, false); assert.equal(r.config.logBestand, ''); assert.equal(r.config.staatBestand, ''); }, 'server.config.json is geldig, privé en schrijft niets weg');
ok(() => { const r = leesConfig(path.join(ROOT, 'server', 'bestaat-niet.json')); assert.ok(!r.ok); assert.ok(/server\.config\.json/.test(r.fouten[0])); }, 'een ontbrekend bestand geeft een nette melding');
ok(() => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-cfg-')); const p = path.join(d, 'c.json'); fs.writeFileSync(p, '{ kapot'); const r = leesConfig(p); fs.rmSync(d, { recursive: true }); assert.ok(!r.ok); assert.ok(/geen geldige JSON/.test(r.fouten[0])); }, 'kapotte JSON geeft een nette melding');
ok(() => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-cfg-')); const p = path.join(d, 'c.json'); fs.writeFileSync(p, '\uFEFF{"sessienaam":"Zomer"}'); const r = leesConfig(p); fs.rmSync(d, { recursive: true }); assert.ok(r.ok, r.fouten.join()); }, 'een bestand met BOM (Kladblok) wordt gelezen');

// de log
ok(() => assert.equal(schoon('speler 192.168.1.5:41234 sloot aan'), 'speler [adres] sloot aan'), 'een IPv4-adres met poort verdwijnt');
ok(() => assert.equal(schoon('van fe80::1 en 2001:db8::ff00:42:8329'), 'van [adres] en [adres]'), 'IPv6 verdwijnt');
ok(() => assert.equal(schoon('code GDE2-10.0.0.2:41234-ABCD-1234 deel hem'), 'code [koppelcode] deel hem'), 'een koppelcode verdwijnt');
ok(() => assert.equal(schoon('aan sinds 00:12:30, versie 0.71.0'), 'aan sinds 00:12:30, versie 0.71.0'), 'een tijd en een versienummer blijven staan');
ok(() => {
  const regels = []; const l = maakLog({ niveau: 'info', uit: (r) => regels.push(r), klok: () => new Date('2026-12-19T12:00:00Z') });
  l.info('speler-1 sloot aan vanaf 8.8.8.8'); l.debug('stil'); l.fout('kapot bij GDE2-1.2.3.4:5-xx');
  assert.equal(regels.length, 2, 'debug valt weg bij niveau info'); assert.ok(!regels.join().includes('8.8.8.8') && !regels.join().includes('GDE2-'), regels.join());
  assert.ok(regels[0].startsWith('2026-12-19T12:00:00.000Z info  '), 'de tijd staat er ongeschoond in');
}, 'de log schoont elke regel en kent niveaus');
ok(() => { const regels = []; const l = maakLog({ niveau: 'stil', uit: (r) => regels.push(r) }); l.fout('x'); l.info('y'); assert.equal(regels.length, 0); }, 'niveau stil logt niets');
ok(() => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-log-')); const p = path.join(d, 'l.txt');
  const l = maakLog({ bestand: p, uit: () => {} }); l.info('van 10.1.2.3 naar GDE2-9.9.9.9:1-k'); l.sluit();
  const t = fs.readFileSync(p, 'utf8'); fs.rmSync(d, { recursive: true });
  assert.ok(/\[adres\]/.test(t) && !/10\.1\.2\.3|GDE2-/.test(t), t);
}, 'het logbestand krijgt dezelfde schone regels');
ok(() => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-log-rij-')); const p = path.join(d, 'l.txt');
  const l = maakLog({ bestand: p, uit: () => {}, maxRij: 3 });
  for (let i = 1; i <= 5; i++) l.info(`regel-${i} 10.0.0.${i}`);
  l.sluit();
  const regels = fs.readFileSync(p, 'utf8').trim().split('\n'); fs.rmSync(d, { recursive: true });
  assert.equal(regels.length, 3, 'de wachtrij is begrensd op maxRij');
  assert.ok(/regel-3/.test(regels[0]) && /regel-5/.test(regels[2]) && !/10\.0\.0\./.test(regels.join('\n')), regels.join(' | '));
}, 'de logwachtrij blijft begrensd en bewaart de nieuwste schone regels');
ok(() => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-log-fout-')); const p = path.join(d, 'bestaat-niet', 'l.txt');
  const l = maakLog({ bestand: p, uit: () => {} }); l.info('test'); l.sluit();
  fs.rmSync(d, { recursive: true });
}, 'een onschrijfbaar logpad laat de server niet crashen');

const okAsync = async (f, m) => { n++; try { await f(); } catch (e) { console.log('FAIL ' + m + ': ' + e.message); process.exitCode = 1; } };
await okAsync(async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-log-async-')); const p = path.join(d, 'l.txt');
  const l = maakLog({ bestand: p, uit: () => {} });
  try {
    l.info('eerste 192.168.1.1'); l.fout('tweede GDE2-1.2.3.4:5-abc');
    const einde = Date.now() + 2000;
    let tekst = '';
    while (Date.now() < einde) {
      if (fs.existsSync(p)) {
        tekst = fs.readFileSync(p, 'utf8');
        if (tekst.includes('eerste') && tekst.includes('tweede')) break;
      }
      await new Promise((r) => setTimeout(r, 15));
    }
    assert.ok(tekst.includes('eerste [adres]') && tekst.includes('tweede [koppelcode]'), tekst);
    assert.ok(!/192\.168\.1\.1|GDE2-/.test(tekst), tekst);
  } finally { l.sluit(); fs.rmSync(d, { recursive: true, force: true }); }
}, 'de log schrijft asynchroon weg zonder sluit() af te wachten');

// de beheerhulpjes
ok(() => { assert.equal(plekUitLabel('speler-3'), 3); assert.equal(plekUitLabel('3'), 3); assert.equal(plekUitLabel('0'), 0); assert.equal(plekUitLabel('speler-'), 0); assert.equal(plekUitLabel('1.2.3.4'), 0); assert.equal(plekUitLabel(''), 0); }, 'blokkeren gaat op het anonieme label; adressen en plek 0 bestaan niet');
ok(() => { assert.equal(formatUptime(3725), '1 u 2 min 5 s'); assert.equal(formatUptime(90061), '1 d 1 u 1 min 1 s'); assert.equal(formatUptime(-4), '0 u 0 min 0 s'); }, 'uptime in gewone taal');

console.log(process.exitCode ? 'server_config_test: FAIL' : `server_config_test: ${n} controles ok`);
