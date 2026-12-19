// Speelbaarheid van de keten aan één veld in een simulatie (veldwerk.js, machinedelen.js), puur en zonder net.   node scripts/farmketen_sim_test.mjs
// Elke werker pakt het eerstvolgende vrije vak van de eerstvolgende taak, werkt er VAK_S seconden aan en meldt het klaar. Bewijst: de keten loopt nooit vast (ook niet met
// één werker of met een die halverwege wegvalt), samen is sneller en levert per uur meer op dan solo, het totaal loon ligt vast (geen geld uit het niets) en het veld is
// na één ronde precies één keer afgeleverd.
import assert from 'node:assert/strict';
import * as VW from '../game/js/veldwerk.js';
import * as MD from '../game/js/machinedelen.js';
import { metGroepsbonus } from '../game/js/groepsbonus.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; console.log('  ok ' + naam); } catch (e) { console.error('FAIL ' + naam + '\n  ' + String((e && e.stack) || e).split('\n').slice(0, 6).join('\n   ')); process.exitCode = 1; } };
const VAK_S = { ploegen: 20, zaaien: 12, spuiten: 15, oogsten: 25, laden: 8, afleveren: 14 };   // seconden per vak (de werkgang van de minigame is ongeveer zo lang)
const KETEN = ['ploegen', 'zaaien', 'oogsten', 'laden', 'afleveren'];
const WIE = ['aaaaaaaa', 'bbbbbbbb', 'cccccccc', 'dddddddd'];
const GROEI = 40;                                // seconden speltijd omgerekend: het gewas is rijp na zoveel seconden na het zaaien

function simuleer(aantal, { valtWegNa = null } = {}) {
  const v = VW.nieuwVeldwerk({ key: 'aaaaaaaa:sim', eigenaar: WIE[0], perceel: 'sim', ha: 1.2, kgTotaal: 3200, prijsKg: 0.25, groeiUren: GROEI });
  const werkers = WIE.slice(0, aantal).map((wie) => ({ wie, vak: -1, taak: '', tot: 0, laatste: -1, klaar: 0, loon: 0, weg: false }));
  let nu = 0; const stap = 1; const wagen = { betaald: 0 };
  for (let tik = 0; tik < 6000; tik += stap) {
    nu = tik;
    for (const [i, w] of werkers.entries()) {
      if (w.weg) continue;
      if (w.vak >= 0) VW.claimVak(v, w.vak, w.wie, nu);                     // wie werkt houdt zijn claim vers (veldHoud)
      if (valtWegNa != null && i === 1 && nu >= valtWegNa) { w.weg = true; if (w.vak >= 0) { /* zijn claim verloopt vanzelf */ } continue; }
      if (w.vak >= 0 && nu >= w.tot) {
        const r = VW.stapKlaar(v, w.vak, w.taak, w.wie, nu, nu);
        assert.ok(r.ok, r.reden); if (r.nieuw) w.klaar++; w.laatste = w.vak; w.vak = -1;
      }
      if (w.vak < 0) {
        for (const taak of KETEN) {
          const vak = VW.volgendVak(v, taak, w.wie, nu, nu, w.laatste);
          if (vak >= 0 && VW.claimVak(v, vak, w.wie, nu)) { w.vak = vak; w.taak = taak; w.tot = nu + VAK_S[taak]; break; }
        }
      }
    }
    for (const w of werkers) for (const st of VW.afrekenen(v, w.wie, nu)) { const u = VW.stapUitbetaling({ v, taak: st.taak, werker: w.wie, deelnemers: aantal }); w.loon += u.loon; wagen.betaald += u.loon; }
    if (VW.rondeAf(v)) break;
  }
  for (const w of werkers) for (const st of VW.afrekenen(v, w.wie, nu + 10)) { const u = VW.stapUitbetaling({ v, taak: st.taak, werker: w.wie, deelnemers: aantal }); w.loon += u.loon; }
  return { v, werkers, duur: nu, af: VW.rondeAf(v) };
}

t('één werker rondt de hele keten af, zonder vastlopen', () => {
  const s = simuleer(1);
  assert.ok(s.af, 'af na ' + s.duur + ' s');
  assert.equal(s.werkers[0].klaar, 5 * VW.VAKKEN);
});
t('samen is sneller: meer werkers is een kortere ronde, en elke stap is door precies één speler gedaan', () => {
  const duur = [1, 2, 3, 4].map((k) => { const s = simuleer(k); assert.ok(s.af, k + ' werkers'); assert.equal(s.werkers.reduce((x, w) => x + w.klaar, 0), 5 * VW.VAKKEN, 'geen dubbel werk'); return s.duur; });
  assert.ok(duur[1] < duur[0] && duur[2] < duur[1] && duur[3] <= duur[2], 'duur ' + duur.join(', '));
});
t('wie halverwege wegvalt blokkeert niets: zijn claim verloopt en de rest maakt het af', () => {
  const s = simuleer(3, { valtWegNa: 60 });
  assert.ok(s.af, 'af na ' + s.duur);
  assert.equal(s.werkers.reduce((x, w) => x + w.klaar, 0), 5 * VW.VAKKEN);
});
t('loon per actief uur: samen werken levert per werker minstens zoveel op als solo (de groepsbonus), de ronde duurt korter en het totaal is begrensd', () => {
  const v = VW.nieuwVeldwerk({ key: 'aaaaaaaa:sim', eigenaar: 'zzzzzzzz', perceel: 'sim', ha: 1.2, kgTotaal: 3200, prijsKg: 0.25 });
  const loonVeld = (k) => KETEN.reduce((som, taak) => som + VW.stapUitbetaling({ v, taak, werker: 'x', deelnemers: k }).loon * VW.VAKKEN, 0);
  const actief = KETEN.reduce((som, taak) => som + VAK_S[taak] * VW.VAKKEN, 0);                // seconden werk voor het hele veld, voor iedereen gelijk
  const perUur = (k) => loonVeld(k) / (actief / 3600);                                       // wie een heel veld alleen of samen doet, per uur werk
  assert.ok(perUur(3) >= perUur(1), 'per actief uur is samen minstens solo: ' + Math.round(perUur(3)) + ' ≥ ' + Math.round(perUur(1)));
  assert.ok(loonVeld(3) <= loonVeld(1) * 1.5 + 6 * VW.VAKKEN, 'en nooit meer dan de groepsbonus (afgerond per vak)');
  assert.ok(perUur(1) < 3000 * 1.5, 'binnen de bandbreedte van de akkerbalans (plafond €3.000 per actief uur)');
  assert.ok(simuleer(3).duur < simuleer(1).duur, 'de ronde duurt korter');
  const totaalDrie = simuleer(3).werkers.reduce((x2, w) => x2 + w.loon, 0);
  assert.ok(totaalDrie <= loonVeld(3) + VW.VAKKEN, 'het totaal loon is wat het veld waard is, hoe je het ook verdeelt (maar de eigenaar is zelf werker: dan minder)');
});

t('machines delen: geven verplaatst één machine, uitlenen maakt er geen bij, en het aantal machines blijft gelijk', () => {
  const d = MD.nieuweDeling();
  const A = 'aaaaaaaa', B = 'bbbbbbbb';
  MD.meldBezit(d, A, ['trekker1', 'kar1']); MD.meldBezit(d, B, ['ploeg1']);
  const totaal = () => Object.keys(d.eigenaar).length;
  assert.equal(totaal(), 3);
  const r = MD.vraag(d, { id: 'vrg1', van: A, naar: B, soort: 'geven', uid: 'kar1', nu: 0 });
  assert.ok(r.ok);
  assert.equal(MD.antwoord(d, 'vrg1', A, true, 1).ok, false, 'de gever kan niet voor de ontvanger antwoorden');
  assert.equal(MD.antwoord(d, 'vrg1', B, true, 70).ok, false, 'te laat: geen antwoord is nee');
  MD.vraag(d, { id: 'vrg2', van: A, naar: B, soort: 'geven', uid: 'kar1', nu: 100 });
  const ok = MD.antwoord(d, 'vrg2', B, true, 105);
  assert.ok(ok.uitgevoerd && ok.gaMachine.uid === 'kar1'); assert.equal(d.eigenaar.kar1, B); assert.equal(totaal(), 3);
  assert.equal(MD.antwoord(d, 'vrg2', B, true, 106).ok, false, 'een tweede keer niets');
  MD.vraag(d, { id: 'vrg3', van: A, naar: B, soort: 'uitlenen', uid: 'trekker1', nu: 110 }); MD.antwoord(d, 'vrg3', B, true, 111);
  assert.equal(d.eigenaar.trekker1, A); assert.equal(MD.magBedienen(d, 'trekker1', B), true); assert.equal(totaal(), 3);
  MD.valWeg(d, B); assert.equal(MD.magBedienen(d, 'trekker1', B), false, 'wie wegvalt leent niet meer');
  assert.equal(MD.vraag(d, { id: 'vrg4', van: B, naar: A, soort: 'geven', uid: 'trekker1', nu: 120 }).ok, false, 'niet jouw machine');
  assert.equal(MD.vraag(d, { id: 'vrg5', van: A, naar: A, soort: 'geven', uid: 'trekker1', nu: 120 }).ok, false, 'niet aan jezelf');
});

console.log(`${n} ok`);
