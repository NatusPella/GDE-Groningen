// Vracht: urgentie en etappes (#1630).   node scripts/freighthud_test.mjs
import fs from 'node:fs';
import { urgentie, etappes, ETAPPE_MAX_S, ETAPPE_MIN_S, etappeStand, etappeMelding, ritKaartje, insteekBeoordeling } from '../game/js/freighthud.js';
let fails = 0; const ok = (c, n, i = '') => { if (!c) { fails++; console.log('FAIL ' + n + ' ' + i); } };
ok(urgentie({ deadlineS: 600, verstrekenS: 100 }).stand === 'ruim' && urgentie({ deadlineS: 600, verstrekenS: 100 }).tekst === 'nog 9 min', 'ruim');
ok(urgentie({ deadlineS: 600, verstrekenS: 500 }).stand === 'krap', 'krap in de laatste vijfde');
ok(urgentie({ deadlineS: 600, verstrekenS: 700 }).stand === 'laat' && /te laat/.test(urgentie({ deadlineS: 600, verstrekenS: 700 }).tekst), 'te laat');
ok(urgentie({}).stand === 'onbekend' && urgentie({ deadlineS: 600, verstrekenS: NaN }).tekst === '', 'onbekend zonder gegevens');
ok(etappes(0).etappes === 0 && etappes(600).etappes === 1 && etappes(ETAPPE_MAX_S).etappes === 1, 'korte rit is één etappe');
for (const s of [2200, 3600, 3 * 3600, 10800 + 1, 7 * 3600]) {
  const e = etappes(s);
  ok(e.elkS <= ETAPPE_MAX_S && (e.etappes === 1 || e.elkS >= ETAPPE_MIN_S / 1.5), 'etappe binnen de grens ' + s, JSON.stringify(e));
  ok(Math.abs(e.etappes * e.elkS - s) <= e.etappes, 'etappes tellen op tot de rit ' + s);
}
ok(etappes(3 * 3600).etappes === 6, 'drie uur is zes etappes van een halfuur');
// #1687: etappes aan de rit, ritkaartje, cijfer voor het insteken
{
  const t = 3 * 3600; // zes etappes
  const e = etappes(t);
  ok(etappeStand(t, 0).nu === 1 && etappeStand(t, 0).n === 6, 'begin is etappe 1 van 6');
  ok(etappeStand(t, e.elkS + 1).nu === 2, 'na een etappe begint de volgende');
  ok(etappeStand(t, t * 2).nu === 6 && etappeStand(t, t * 2).laatste, 'voorbij het einde blijft de laatste etappe');
  ok(etappeStand(t, 10).over === e.elkS - 10, 'de tijd tot de grens loopt af');
  ok(etappeStand(0, 5).n === 0 && etappeStand(t, NaN).n === 0, 'zonder rit of tijd: niets');
  ok(/Etappe 1 van 6/.test(etappeMelding(1, etappeStand(t, e.elkS + 1))), 'melding bij de grens');
  ok(etappeMelding(2, etappeStand(t, e.elkS + 1)) === '' && etappeMelding(1, etappeStand(900, 1000)) === '', 'geen melding binnen een etappe of bij één etappe');
  const k = ritKaartje({ what: 'cement', tons: 20, client: 'Bouwhal Noord', km: 54, deadlineS: 2 * 3600, loadS: 120, unloadS: 120, price: 1400 });
  ok(k.rijen[0].n === 'cement, 20 t' && k.rijen.some((r) => r.l === 'Etappes') && /€1400/.test(k.tekst), 'kaartje met lading, etappes en betaling');
  ok(!ritKaartje({ what: 'post', tons: 1, km: 3, deadlineS: 900, loadS: 60, unloadS: 60, price: 40 }).rijen.some((r) => r.l === 'Etappes'), 'een korte rit heeft geen etappes');
  ok(ritKaartje(null).tekst === '', 'geen opdracht, geen kaartje');
  ok(insteekBeoordeling({ dist: 0.2, hoek: 1 }).cijfer === 10, 'recht en tegen de deur is een tien');
  ok(insteekBeoordeling({ dist: 2, hoek: 18, klappen: 2, inklappers: 1 }).cijfer < 4, 'scheef, ver, klappen en een inklapper is laag');
  ok(insteekBeoordeling({ dist: 0.2, hoek: 1, klappen: 1 }).cijfer < insteekBeoordeling({ dist: 0.2, hoek: 1 }).cijfer, 'een klap kost een punt');
  ok(insteekBeoordeling({}).cijfer === 10 && insteekBeoordeling({ dist: NaN, hoek: NaN }).cijfer === 10 && insteekBeoordeling({ dist: 99, hoek: 99, klappen: 9, inklappers: 9 }).cijfer === 1, 'grenzen 1 en 10, rare invoer');
}
const src = fs.readFileSync(new URL('../game/js/sidejob_vracht.js', import.meta.url), 'utf8');
ok(/urgentie\(/.test(src), 'sidejob_vracht.js toont de urgentie');
{
  const { moeTrede, moeMelding, konvooiKlok } = await import('../game/js/freighthud.js');
  ok(moeTrede(0.3) === 0 && moeTrede(0.6) === 1 && moeTrede(0.9) === 2 && moeTrede(NaN) === 0, 'moe-treden bij 0,6 en 0,85');
  ok(moeMelding(0, 0.7).geluid === 'npc_sigh' && /moe/.test(moeMelding(0, 0.7).tekst), 'de eerste trede zucht en meldt');
  ok(moeMelding(1, 0.7).tekst === '' && moeMelding(2, 0.9).tekst === '', 'een trede meldt maar een keer');
  ok(/truckstop/.test(moeMelding(1, 0.9).tekst) && moeMelding(0, 0.9).trede === 2, 'de tweede trede wijst naar een truckstop');
  ok(moeMelding(2, 0.1).trede === 0 && moeMelding(0, 0.7).trede === 1, 'na een pauze geldt de trede opnieuw');
  ok(konvooiKlok([20, 10, 0], 6000).s === 600 && /10 min/.test(konvooiKlok([20, 10, 0], 6000).tekst), 'het konvooi rijdt op het tempo van de traagste, stilstaande tellen niet');
  ok(konvooiKlok([0, 0.2], 500).s === null && konvooiKlok([10], 0).s === null && konvooiKlok(null, 5).s === null, 'zonder rijdende leden of rest geen klok');
}
const src2 = fs.readFileSync(new URL('../game/js/sidejob_vracht.js', import.meta.url), 'utf8');
ok(/moeMelding\(/.test(src2) && /sfxEvent\(/.test(src2), 'sidejob_vracht.js laat de vermoeidheid horen');
{
  const { convoySnelheden } = await import('../game/js/vrachtkonvooinet.js');
  ok(convoySnelheden({ vkClock: {}, vkSpeeds: [12, 8] }).length === 2 && convoySnelheden({ vkSpeeds: [1] }) === null && convoySnelheden(null) === null, '#1687: de konvooiklok krijgt alleen snelheden in een lopend konvooi');
  ok(/konvooiKlok\(convoySnelheden|konvooiKlok\(sp,/.test(src2), '#1687: de klok staat in de voortgangsregel van de rit');
}
console.log(fails ? `freighthud_test: ${fails} fout(en)` : 'freighthud_test: ok'); process.exit(fails ? 1 : 0);
