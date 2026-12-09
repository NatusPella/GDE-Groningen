// Test van de keuring van de suite boeren (#1476): de stille mislukking van de live run (09-12) moet nu falen, een volledige run slagen.
// Draaien: node scripts/coop/boeren_check_test.mjs
import assert from 'node:assert/strict';
import { keurBoeren } from './boeren_check.mjs';

// de live run van 09-12: de gast stond in de stad, werd nooit bestuurder en verdiende niets, maar de testbank zei "ALLES OK"
const stil = {
  host: [
    { type: 'boeren-erf', kopen: [true, true, true, true, true], perceel: true, trekkers: 2 },
    { type: 'boeren-gast-in-trekker', gast: false, slot: null },
    { type: 'boeren-fout', reden: 'geen trekker voor de gast of de host' },
  ],
  gast: [
    { type: 'boeren-gast-ziet-trekkers', n: 0 },
    { type: 'boeren-gast-in', bestuurder: false, meldingen: [] },
    { type: 'boeren-gast-eind', bestuurder: false, werktuigen: 0, hudGezien: false, eLaden: 0, eLossen: 0, geld: 0, meldingen: [] },
  ],
};
const f1 = keurBoeren(stil);
const heeft = (f, re) => f.some((m) => re.test(m));
assert.ok(heeft(f1, /host stopte/), 'een boeren-fout faalt');
assert.ok(heeft(f1, /niet bij het erf/), 'de gast die niet bij het erf komt faalt');
assert.ok(heeft(f1, /ziet de trekkers/), 'geen trekkers gezien faalt');
assert.ok(heeft(f1, /stapte niet met E/), 'nooit bestuurder faalt');
assert.ok(heeft(f1, /geen werktuig/) && heeft(f1, /laadde nooit/) && heeft(f1, /loste nooit/) && heeft(f1, /verdiende niets/), 'werktuig, laden, lossen en geld tellen');

// een volledige run: niets te melden
const goed = {
  host: [
    { type: 'boeren-erf', kopen: [true, true, true, true, true], perceel: true, trekkers: 2 },
    { type: 'boeren-gast-in-trekker', gast: true, slot: 1 },
    { type: 'boeren-velden', A: 'zonnehoek', B: 'wierdeakker', posA: true, posB: true },
    { type: 'boeren-maat', A: '4x100', B: '7x95' },
    { type: 'boeren-velden-klaar', faseA: 'geploegd', faseB: 'geploegd', werk: [], geld: 10 },
    { type: 'boeren-geladen', kg: 2000, schuur: 0 },
    { type: 'boeren-gelost', afnemer: 'x', over: 0, verdiend: 300, losplek: true },
  ],
  gast: [
    { type: 'boeren-gast-bij-erf', ok: true, druk: 1, afstand: 30 },
    { type: 'boeren-gast-ziet-trekkers', n: 2 },
    { type: 'boeren-gast-in', bestuurder: true },
    { type: 'boeren-gast-eind', bestuurder: true, werktuigen: 2, hudGezien: true, eLaden: 1, eLossen: 1, geld: 120 },
  ],
};
assert.deepEqual(keurBoeren(goed), []);

// een gast zonder eindstand (venster viel weg) faalt ook
assert.ok(heeft(keurBoeren({ host: goed.host, gast: goed.gast.slice(0, 3) }), /geen eindstand/));
// de host verkocht niets: faalt
const nietVerkocht = { ...goed, host: goed.host.map((e) => (e.type === 'boeren-gelost' ? { ...e, verdiend: 0 } : e)) };
assert.ok(heeft(keurBoeren(nietVerkocht), /niet verkocht/));
// het perceel van de host bleef braak (zijn trekker zonk): faalt, ook al is 'braak' een niet-lege tekst
const braak = { ...goed, host: goed.host.map((e) => (e.type === 'boeren-velden-klaar' ? { ...e, faseA: 'braak' } : e)) };
assert.ok(heeft(keurBoeren(braak), /host kwam niet verder/));
// #1476: het tweede perceel met dezelfde vier rijen als De Zonnehoek (of geen maat gelogd): faalt
const zelfde = { ...goed, host: goed.host.map((e) => (e.type === 'boeren-maat' ? { ...e, B: '4x100' } : e)) };
assert.ok(heeft(keurBoeren(zelfde), /eigen maat/));
assert.ok(heeft(keurBoeren({ ...goed, host: goed.host.filter((e) => e.type !== 'boeren-maat') }), /eigen maat/));
console.log('boeren_check_test: ok');
