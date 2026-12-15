// De straat reageert op gevaar (#1627): paniek over de stoep in plaats van onder het verkeer, en vluchten is rennen.   node scripts/vluchtroute_test.mjs
// Een synthetische straat: een rijbaan van 8 m breed langs de x-as (|y| < 4), stoepen daarnaast, een gebouw aan de noordkant.
// Bron van het gevaar kan elke speler zijn (host of gast, te voet of in een voertuig): de voetganger rekent alleen met de plek van de bron.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { vluchtHoek, vluchtTempo, VLUCHT_RENTEMPO } from '../game/js/vluchtroute.js';

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', naam, '\n  ', e.message); } };
const kaart = { geblokkeerd: (x, y) => y > 12 && y < 30 && x > -50 && x < 50, opRijbaan: (x, y) => Math.abs(y) < 4 };

// een kleine sim: de voetganger loopt VLUCHT_RENTEMPO langs de gekozen hoek; tel hoe lang hij op het asfalt staat
function ren(start, bron, seconden = 8, k = kaart) {
  const p = { ...start }; let opAsfalt = 0, stappen = 0;
  for (let i = 0; i < seconden * 20; i++) {
    const weg = Math.atan2(p.y - bron.y, p.x - bron.x);
    const a = vluchtHoek(p, weg, k);
    p.x += Math.cos(a) * vluchtTempo(1) / 20; p.y += Math.sin(a) * vluchtTempo(1) / 20; stappen++;
    if (k.opRijbaan(p.x, p.y)) opAsfalt++;
    if (k.geblokkeerd(p.x, p.y)) return { p, opAsfalt, fout: 'in het gebouw' };
  }
  return { p, opAsfalt, stappen, fout: null };
}

t('op de stoep met het gevaar langs de stoep: hij blijft op de stoep en gaat niet de rijbaan op', () => {
  const r = ren({ x: 0, y: -6 }, { x: -6, y: -5 }); // gevaar schuin links, vluchtrichting schuin naar de rijbaan toe
  assert.equal(r.opAsfalt, 0, `stappen op het asfalt: ${r.opAsfalt}`);
  assert.ok(r.p.x > 20, 'hij is ver weggerend');
});
t('het gevaar staat aan de overkant van de straat: hij vlucht de straat af en kruist niet naar het gevaar toe', () => {
  const r = ren({ x: 0, y: -6 }, { x: 0, y: 6 });
  assert.equal(r.opAsfalt, 0); assert.ok(r.p.y < -6, 'van het gevaar af');
});
t('wie op de rijbaan staat verlaat hem zo snel mogelijk', () => {
  const a = vluchtHoek({ x: 0, y: -2 }, 0, kaart); // recht langs de rijbaan, maar de stoep ligt zijwaarts
  const nx = Math.cos(a) * 1.6, ny = -2 + Math.sin(a) * 1.6;
  assert.ok(!kaart.opRijbaan(nx, ny) || Math.abs(Math.sin(a)) > 0.4, 'schuin naar de stoep');
  const r = ren({ x: 0, y: -2 }, { x: -3, y: -2 }, 3);
  assert.ok(r.opAsfalt <= 20, `hooguit een seconde op het asfalt (2 m naar de stoep) (${r.opAsfalt} stappen)`);
});
t('een gebouw ligt in de weg: hij loopt eromheen en niet erin', () => {
  const r = ren({ x: 0, y: 6 }, { x: 0, y: 0 }, 6); // weg van de bron = noordwaarts, het gebouw in
  assert.equal(r.fout, null, r.fout);
});
t('zonder alternatief is het de rechte weg, zoals voorheen (geen vastlopen op een rare kaart)', () => {
  const dicht = { geblokkeerd: () => true, opRijbaan: () => false };
  assert.equal(vluchtHoek({ x: 0, y: 0 }, 1.25, dicht), 1.25);
  const alleenAsfalt = { geblokkeerd: () => false, opRijbaan: () => true };
  assert.equal(vluchtHoek({ x: 0, y: 0 }, 0.5, alleenAsfalt), 0.5, 'overal rijbaan: niet van de rechte weg af');
  assert.equal(vluchtHoek(null, 1, kaart), 1); assert.equal(vluchtHoek({ x: 0, y: 0 }, NaN, kaart), 0); assert.equal(vluchtHoek({ x: 0, y: 0 }, 2, null), 2);
});
t('vluchten is rennen, niet joggen; elke voetganger houdt zijn eigen ritme', () => {
  assert.ok(VLUCHT_RENTEMPO > 4.5 && VLUCHT_RENTEMPO < 6.8, 'sneller dan lopen, trager dan de sprint van de speler');
  assert.ok(vluchtTempo(0.85) > 4 && vluchtTempo(1.2) < 6.8);
  assert.equal(vluchtTempo(NaN), VLUCHT_RENTEMPO);
});
t('bedrading in pedestrians.js: de vluchtrichting en het rentempo komen uit vluchtroute.js', () => {
  const s = fs.readFileSync(new URL('../game/js/pedestrians.js', import.meta.url), 'utf8');
  assert.match(s, /from '\.\/vluchtroute\.js'/); assert.match(s, /vluchtHoek\(ped, away, vluchtKaart\(map\)\)/); assert.match(s, /fleeSpeed = vluchtTempo\(/);
});
console.log(fails ? `vluchtroute_test: ${fails} van ${n} mislukt` : `vluchtroute_test: ${n} ok`); process.exit(fails ? 1 : 0);
