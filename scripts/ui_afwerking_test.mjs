// UI-afwerking 0.70 (G26, #1460): pure controles op de schermen die in die ronde zijn bijgewerkt. Elk blok noemt zijn issue.
//   node scripts/ui_afwerking_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const lees = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
let n = 0;
const t = async (naam, f) => { try { await f(); n++; } catch (e) { console.error('FOUT', naam); throw e; } };
const geheugen = {};
globalThis.localStorage = { getItem: (k) => (k in geheugen ? geheugen[k] : null), setItem: (k, v) => { geheugen[k] = String(v); }, removeItem: (k) => { delete geheugen[k]; } };

await t('#1224: de naamkaart herhaalt het akkoord niet als het al aan staat; zonder akkoord blijft de schakelaar', async () => {
  const { onlineStartHtml } = await import('../game/js/onlineconsentui.js');
  const al = onlineStartHtml({ naam: 'Tammo', akkoordAl: true });
  assert.doesNotMatch(al, /os-consent-vink/, 'geen tweede schakelaar');
  assert.doesNotMatch(al, /os-wie-uit/, 'geen tweede tabel Wie ziet wat');
  assert.match(al, /staat al aan/);
  assert.match(onlineStartHtml({ naam: 'Tammo' }), /os-consent-vink/, 'zonder akkoord vraagt de kaart het wel');
});

await t('#1278: Instellingen > Samen spelen is één kaart: naam met een gele hoofdknop en de schakelaar van het akkoord', async () => {
  const { onlineInstellingHtml } = await import('../game/js/onlineconsentui.js');
  const uit = onlineInstellingHtml({ naam: '', meedoen: false });
  assert.match(uit, /os-inst-kaart[\s\S]*data-naam-bewaar[\s\S]*os-inst-akkoord/, 'naam en akkoord in één kaart');
  assert.match(uit, /class="os-knop os-doorgaan" data-naam-bewaar/, 'Naam bewaren is de hoofdknop');
  assert.match(uit, /m-sw os-inst-sw" disabled/, 'zonder akkoord: de schakelaar staat dicht, met de reden erbij');
  assert.doesNotMatch(uit, /data-akkoord-in/);
  const aan = onlineInstellingHtml({ naam: 'Tammo', meedoen: true });
  assert.match(aan, /data-akkoord-in checked/, 'met akkoord: uitzetten trekt het in');
});

await t('#1278, #1279: Samen spelen zonder naam is een lege staat met de stappen; Hulp wijst er alleen naartoe', async () => {
  const sp = lees('game/js/samenpanel.js');
  assert.match(sp, /root\.innerHTML = samenLeegHtml\(\)/);
  assert.match(sp, /samenLeegHtml[\s\S]*?data-profiel[\s\S]*?SAMEN_HULP/, 'de hoofdknop en daaronder de stappen');
  assert.doesNotMatch(sp, /cs-kop-t">Samen spelen</, 'geen tweede kop Samen spelen onder de paginakop');
  const { HELP_TOPICS, SAMEN_HULP } = await import('../game/js/helpoverview.js');
  const samen = HELP_TOPICS.find((x) => x.id === 'samen');
  assert.equal(samen.lines.length, 1, 'Besturing > Hulp: één regel met de weg naar Spel > Samen spelen');
  assert.match(samen.lines[0], /Spel › Samen spelen/);
  assert.ok(SAMEN_HULP.length >= 4 && SAMEN_HULP.every((r) => r.length < 160), 'de stappen zijn kort');
});

await t('#1280: Veroverd gebruikt de onderstreepte tabrij van het menu, geen pillen', async () => {
  const v = lees('game/js/veroverdpanel.js');
  assert.match(v, /class="m-tabs vo-tabs"><nav class="m-tablist" role="tablist"/);
  assert.doesNotMatch(v, /class="ds-z-tab"/);
});

await t('#1279: Standaard herstellen staat binnen de rand van het blad', async () => {
  const css = lees('game/js/pausemenu.css');
  assert.match(css, /\.pm-reset-voet \{[^}]*padding: var\(--ds-s-3\) var\(--pm-pad-x/);
});

console.log(`ui_afwerking_test: ${n} controles ok`);
