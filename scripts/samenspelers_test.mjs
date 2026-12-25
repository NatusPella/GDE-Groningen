// Samen spelen: Spelers, Uitnodigen and Sessie (samenspelers.js): wie wat ziet, verbinding in woorden, geen milliseconden en geen IP-adres.
//   node scripts/samenspelers_test.mjs
import assert from 'node:assert/strict';
import { uitnodigenHtml, sessieHtml, wachtkamerVoetHtml, detailHtml, jijStrookHtml, signaalHtml, kaartenHtml, spelersBladHtml, roepHtml, IP_REGEL, STEL_VOOR } from '../game/js/samenspelers.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok ' + naam); };
const rij = (slot, o = {}) => ({ slot, naam: 'Speler' + slot, kleur: '#4fb3ff', vorm: 'cirkel', doet: 'loopt', verbinding: 'ok', niveau: 'goed', ms: 420, jij: false, passief: true, groep: '', afstandTekst: slot ? '120 m' : '', richting: slot ? { pijl: '→', woord: 'oost' } : null, x: 1, y: 1, ...o });
const RIJEN = [rij(0, { jij: true, naam: 'Sem' }), rij(1, { naam: 'Iris' }), rij(2, { naam: 'Tijn', niveau: 'matig' }), rij(3, { naam: 'Liv', verbinding: 'lost', niveau: 'weg' }), rij(4, { naam: 'Gijs', passief: false })];

t('de kaarten: één per speler met vorm en kleur, jij heet Jij, alleen wat afwijkt staat erbij, de laatste tegel nodigt uit', () => {
  const h = kaartenHtml(RIJEN, { sel: 2 });
  assert.equal((h.match(/data-kies=/g) || []).length, 5);
  assert.match(h, /data-kies="2" data-slot="2" aria-pressed="true"/); assert.match(h, />Jij</);
  assert.equal((h.match(/background:#4fb3ff/g) || []).length, 5, 'iedere speler in zijn eigen kleur');
  for (const w of ['Matig', 'Weg', 'Actief']) assert.match(h, new RegExp(w));
  assert.doesNotMatch(h, />Goed</); assert.match(h, /data-goto-sub="spel:uitnodigen"/);
});
t('nooit milliseconden of een IP-adres in beeld, ook niet in het detail', () => {
  const alles = kaartenHtml(RIJEN, { sel: 2 }) + RIJEN.map((r) => detailHtml(r, { rol: 'host' })).join('');
  assert.doesNotMatch(alles, /\bms\b|\b420\b|ping/i); assert.doesNotMatch(alles, /\b\d{1,3}(\.\d{1,3}){3}\b|GDE2-/);
});
t('Spel overdragen bij wie host is; Stem om te verwijderen bij elke speler voor een ander, nooit bij zichzelf (ADR 0069)', () => {
  const host = detailHtml(RIJEN[2], { rol: 'host' });
  assert.match(host, /data-geef="2"/); assert.match(host, /data-kick="2"/); assert.match(host, /Stem om te verwijderen/);
  const gast = detailHtml(RIJEN[2], { rol: 'gast', openerNaam: 'Sem' });
  assert.doesNotMatch(gast, /data-geef/); assert.match(gast, /data-kick="2"/, 'ook een gast kan een stemming voorstellen');
  const zelf = detailHtml(RIJEN[0], { rol: 'host' });
  assert.doesNotMatch(zelf, /data-geef|data-kick|data-stand/);
});
t('dempen en blokkeren zijn twee ronde schakelknoppen met de huidige keuze, voor iedereen behalve jezelf', () => {
  const h = detailHtml(RIJEN[1], { rol: 'gast', muteStaat: () => 'gedempt' });
  assert.match(h, /data-stand="gewoon" data-slot="1" aria-pressed="true" title="Dempen"/, 'nog een keer zet het terug');
  assert.match(h, /data-stand="geblokkeerd"/);
  assert.match(detailHtml(RIJEN[1], { rol: 'gast' }), /data-stand="gedempt"/);
  assert.match(h, /alleen voor jou/);
});
t('Matig, Slecht en Weg krijgen een uitleg, Goed niet', () => {
  assert.doesNotMatch(detailHtml(RIJEN[1], { rol: 'gast' }), /ss-uitleg/);
  assert.match(detailHtml(RIJEN[2], { rol: 'gast' }), /ss-uitleg--matig/); assert.match(detailHtml(RIJEN[3], { rol: 'gast' }), /ss-uitleg--weg/);
  assert.match(detailHtml(rij(5, { niveau: 'matig', jij: true }), { rol: 'gast' }), /Anderen zien je soms schokken/);
});
t('verwijderen is een ronde knop voor elke speler die een stemming start; de bevestiging komt van spelbevestig.js', () => {
  assert.match(detailHtml(RIJEN[2], { rol: 'host' }), /class="sm-rond ss-eruit" data-kick="2"/);
  assert.match(detailHtml(RIJEN[2], { rol: 'gast' }), /data-kick="2"/);
});
t('jouw stand is één schuif, alleen als de stand te kiezen is, en roepen is een stap dieper', () => {
  assert.match(jijStrookHtml({ passief: true, kan: true, tekstUitleg: 'Uitleg.' }), /role="switch"[^>]*aria-checked="true" data-passief="0"/);
  assert.match(jijStrookHtml({ passief: false }), /aria-checked="false" data-passief="1"/);
  assert.doesNotMatch(jijStrookHtml({ kan: false }), /data-passief/);
  assert.match(detailHtml(RIJEN[1], { rol: 'gast' }), /data-view="roep"/);
  assert.match(roepHtml([{ toets: '7', soort: 'hier', tekst: 'Kom hier' }]), /data-ping="hier"/);
});
t('het blad: stel voor wat bestaat, de code, Uit de groep voor een gast en Samen stoppen als voorstel, weinig woorden, geen procent', () => {
  const blad = (rol) => spelersBladHtml({ rijen: RIJEN.slice(0, 3), sel: 1, rol, code: 'GRN-482', uitleg: 'Uitleg.' });
  const h = blad('gast');
  assert.deepEqual(STEL_VOOR.map((x) => x.label), ['Reizen', 'Missie', 'Spelletje', 'Laden']);
  for (const a of ['data-goto="map"', 'data-goto="verhaal"', 'data-goto="spelen"', 'data-goto-sub="spel:acties"', 'data-kopieer="GRN-482"', 'data-verlaat']) assert.ok(h.includes(a), a);
  assert.doesNotMatch(h, /data-stop-voorstel/); assert.match(blad('host'), /data-stop-voorstel/);
  const zichtbaar = h.replace(/<details[\s\S]*?<\/details>/g, '').replace(/<[^>]+>/g, ' ').trim().split(/\s+/);
  assert.ok(zichtbaar.length <= 60, `${zichtbaar.length} woorden`); assert.doesNotMatch(zichtbaar.join(' '), /%|\d+ van \d+/);
});
t('een speler die weg is heeft een eigen vorm zonder kleur-alleen: het woord Weg staat er', () => {
  assert.match(signaalHtml('weg'), /Weg/);
});
t('Uitnodigen: de code groot met een gele Kopieer code en de IP-melding; een openbare sessie heeft geen code, een gast kent hem dan niet', () => {
  const R2 = RIJEN.slice(0, 3);
  const prive = uitnodigenHtml({ code: 'K3J9D-8F2MN', rol: 'host', spelers: R2 });
  assert.match(prive, /K3J9D-8F2MN/); assert.match(prive, /class="ds-z-knop sm-kopieer" data-kopieer/); assert.match(prive, /Kopieer code/);
  assert.ok(prive.includes(IP_REGEL), 'constitution 4a en 10'); assert.match(prive, /data-ww\b/); assert.doesNotMatch(prive, /data-privaat|data-lijstwoord/);
  assert.doesNotMatch(prive, /data-ww-invoer/); assert.match(uitnodigenHtml({ rol: 'host', wachtwoordOpen: true, spelers: R2 }), /data-ww-invoer[\s\S]*data-ww-zet/);
  const open = uitnodigenHtml({ openbaar: true, openbaarNaam: 'Zomeravond', code: 'K3J9D-8F2MN', rol: 'gast', openerNaam: 'Sem', spelers: R2 });
  assert.doesNotMatch(open, /K3J9D|data-kopieer|data-ww|data-privaat/); assert.match(open, /Openbare sessies/); assert.match(open, /Alleen Sem kent de kamercode/); assert.ok(open.includes(IP_REGEL));
  const host = uitnodigenHtml({ openbaar: true, openbaarNaam: 'Z', rol: 'host', spelers: R2 });
  assert.match(host, /data-privaat/); assert.match(host, /data-lijstwoord/);
  assert.doesNotMatch(prive + open, /\b\d{1,3}(\.\d{1,3}){3}\b/, 'geen IP-adres');
});
t('Sessie: instellingen zijn van wie het spel draait, de keuzes zijn van iedereen, stoppen is een voorstel', () => {
  const host = sessieHtml({ naam: 'Zomeravond', rol: 'host', logboek: [{ titel: 'Race', namen: ['Sem', 'Iris'], tijd: '19:52' }] });
  assert.match(host, /Dit kun alleen jij instellen/); assert.match(host, /Race/); assert.match(host, /data-stop-voorstel/); assert.doesNotMatch(host, /data-verlaat/);
  const gast = sessieHtml({ naam: 'Zomeravond', rol: 'gast', openerNaam: 'Sem' });
  assert.match(gast, /Dit stelt Sem in/); assert.match(gast, /data-verlaat/); assert.match(gast, /Cheats aan/); assert.match(gast, /Nog niets samen gedaan/);
});
t('de wachtkamervoet: de gele start met zijn reden, uitgeschakeld als het niet kan', () => {
  assert.match(wachtkamerVoetHtml({ label: 'Spel starten', disabled: false, hint: 'Alle 3 spelers zijn er.' }), /data-start-spel>Spel starten/);
  assert.match(wachtkamerVoetHtml({ label: 'Spel starten', disabled: true, hint: 'Wacht op een medespeler.' }), /disabled/);
});
console.log(`samenspelers_test: ${n} tests ok`);
