// P28: foutmeldingen zeggen de oorzaak en de vervolgstap: mislukt opslaan, instellingen die niet bewaard konden worden, de beeldfout.
//   node scripts/foutmelding_oorzaak_test.mjs
import { readFileSync } from 'node:fs';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (i !== '' ? ' (' + JSON.stringify(i) + ')' : '')); } };
const gebeurtenissen = [];
globalThis.window = { dispatchEvent: (e) => { gebeurtenissen.push(e); return true; }, addEventListener() {}, removeEventListener() {} };
globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } };
globalThis.localStorage = { getItem: () => null, setItem() { throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' }); }, removeItem() {}, key: () => null, length: 0 };
const cl = { add() {}, remove() {}, toggle() {}, contains: () => false };
globalThis.document = { documentElement: { classList: cl, dataset: {}, style: { setProperty() {} } }, addEventListener() {}, body: { classList: cl, dataset: {} }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null };
globalThis.matchMedia = globalThis.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} }));

const { opslaanMisluktTekst, saveFailText } = await import('../game/js/saveslots.js');
const t = opslaanMisluktTekst(saveFailText(Object.assign(new Error('x'), { name: 'QuotaExceededError' })));
ok(/vol/.test(t) && /verwijderen/.test(t) && /opnieuw/.test(t), 'opslaan mislukt: reden en vervolgstap', t);
ok(/Het spel is niet geladen/.test(opslaanMisluktTekst('x', 'Het spel is niet geladen.')), 'een extra zin past erin');
ok(!/^Opslaan mislukt\.$/.test(opslaanMisluktTekst('')), 'nooit meer kaal "Opslaan mislukt."');

const { setSetting, INSTELLINGEN_NIET_BEWAARD, flushSettings } = await import('../game/js/settings.js');
setSetting('uiScale', 1.1);
if (typeof flushSettings === 'function') flushSettings();
await new Promise((r) => setTimeout(r, 400));
const ev = gebeurtenissen.find((e) => e.type === 'gde-instellingen-niet-bewaard');
ok(ev && ev.detail === INSTELLINGEN_NIET_BEWAARD && /vol of geblokkeerd/.test(ev.detail), 'een mislukte schrijfactie van de instellingen meldt zich aan de speler', gebeurtenissen.map((e) => e.type));
ok(gebeurtenissen.filter((e) => e.type === 'gde-instellingen-niet-bewaard').length === 1, 'maar één keer');

const pm = readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
ok(/gde-instellingen-niet-bewaard/.test(pm) && /status\(String\(\(e && e\.detail\)/.test(pm), 'het pauzemenu toont de regel');
const ui = readFileSync(new URL('../game/js/saveslotsui.js', import.meta.url), 'utf8');
ok(!/say\('Opslaan mislukt\.'\)/.test(ui), 'saveslotsui: geen kale melding meer');
const ft = readFileSync(new URL('../game/js/fouttoast.js', import.meta.url), 'utf8');
ok(/Fout of idee\?/.test(ft) && /pauzemenu/.test(ft), 'de foutkaart noemt waar je het meldt');
console.log(fails ? `${fails} van ${n} controles mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
