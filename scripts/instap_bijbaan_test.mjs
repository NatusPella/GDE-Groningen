// Kwaliteitsronde 0.70, S11 (#1478): instappen met Y (controller) of E faalde 10 van 15 keer naast een auto op de Grote Markt.
// Oorzaak (gemeten in het spel met scripts/qa/tester_instap.page.js): de bijbaanplek daar pakte de toets. Tijdens een missie toont
// sideJobPrompt geen bijbaanprompt (missiestart.js), dus de speler zag "Instappen", maar trySideJobInteract weigerde met "Niet nu:
// maak eerst je missie af" en at de toets op. Nu geldt: geen bijbaanprompt, dan ook geen toets; en een bijbaan die nu niet kan
// starten pakt het instappen niet af van een voertuig binnen de instapzone.
//   node scripts/instap_bijbaan_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const S = await import('../game/js/sidejobs.js');
const bron = fs.readFileSync(new URL('../game/js/sidejobs.js', import.meta.url), 'utf8');

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok', naam); };

t('tijdens een missie (geen bijbaanprompt) laat de bijbaanplek de toets door', () => {
  assert.equal(S.bijbaanPaktE({ toegestaan: false, why: 'Niet nu: maak eerst je missie af', voertuig: true }), 'laat');
  assert.equal(S.bijbaanPaktE({ toegestaan: false, why: null, voertuig: false }), 'laat', 'ook zonder voertuig: geen prompt, geen toets');
});

t('een bijbaan die nu niet kan, pakt het instappen niet af', () => {
  assert.equal(S.bijbaanPaktE({ why: 'Niet nu: eerst de politie kwijt', voertuig: true }), 'laat');
  assert.equal(S.bijbaanPaktE({ why: 'Niet nu: eerst de politie kwijt', voertuig: false }), 'weiger', 'zonder voertuig blijft de reden in beeld');
});

t('een bijbaan die kan, start gewoon (ook met een auto ernaast)', () => {
  assert.equal(S.bijbaanPaktE({ why: null, voertuig: true }), 'start');
  assert.equal(S.bijbaanPaktE({}), 'start');
});

t('trySideJobInteract en sideJobPrompt volgen dezelfde regel', () => {
  const inter = bron.slice(bron.indexOf('export function trySideJobInteract'), bron.indexOf('export function bijbaanPaktE'));
  assert.match(inter, /bijbaanPaktE\(\{ toegestaan: bijbaanPromptToegestaan\(w\.mission\), why, voertuig: !!why && voertuigBinnenBereik\(w\) \}\)/);
  assert.match(inter, /if \(keus === 'laat'\) return false;/);
  const prompt = bron.slice(bron.indexOf('export function sideJobPrompt'));
  assert.match(prompt, /if \(!bijbaanPromptToegestaan\(w\.mission\)\) return null;/);
  assert.match(prompt, /if \(why && voertuigBinnenBereik\(w\)\) return null;/);
  assert.match(bron, /findEnterableVehicle\(p\.x, p\.y, p\.sameLevel \? p\.sameLevel\(w\.vehicles\) : w\.vehicles\)/, 'dezelfde instapzone als player.js');
});

console.log(`instap_bijbaan_test: ${n} ok`);
