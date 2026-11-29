// Vroege loopbaanstart (#1393, 29-11): boeren en voetballen kunnen vanaf het Loket (M03), niet ervoor; geen dubbele start; de keten blijft consistent; de poort gaat
// via de bestaande ontgrendelpoort open; het loon is gedempt tot de akte-2-poort; oude profielen laden; een gast begint voor zichzelf.
//   node scripts/career_early_test.mjs
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const E = await import('../game/js/career_early.js');
const { STEPS } = await import('../game/js/storyarc.js');
const { worldOpen, newGate, progressFrom, PART_ORDER, gateWorld } = await import('../game/js/unlockgate.js');
const { CHAIN_STEPS, chainSteps, chainOfVak } = await import('../game/js/career_chains_data.js');
const { chainOn } = await import('../game/js/career_chains.js');
const { freshCareerChoiceProfile, loadCareerChoiceProfile, saveCareerChoiceProfile, getSeenMoments } = await import('../game/js/career_choice_save.js');
const { shouldShowCareerChoice } = await import('../game/js/career_choice.js');
const { buildCareerOverview, careerOverviewHtml, careerOverviewClick } = await import('../game/js/career_hub.js');
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (info !== '' ? ' (' + JSON.stringify(info) + ')' : '')); } };
const idx = (id) => STEPS.findIndex((s) => s.id === id);
const partOf = (id) => STEPS[idx(id)].part;
// een speler op een stap: alles ervoor is gedaan
const speler = (stepId, extra = {}) => {
  const k = idx(stepId);
  return { done: new Set(STEPS.slice(0, k).map((s) => s.id)), flags: new Set(), currentId: stepId, partNow: partOf(stepId), profiel: freshCareerChoiceProfile(), begun: () => false, ...extra };
};

// ---- 1. wanneer: vanaf M03, niet ervoor ----
ok(E.EARLY_FROM_STEP === 'M03' && idx('M03') >= 0, 'de vroege start begint bij het Loket (M03)');
for (const o of E.EARLY_OFFERS) {
  const ervoor = speler('N4');   // de stap vlak voor het Loket
  ok(idx('N4') < idx('M03') && E.earlyStatus(o.id, ervoor) === 'dicht', `${o.id}: niet beschikbaar voor het Loket`, E.earlyStatus(o.id, ervoor));
  const eerste = speler('M03');  // het Loket zelf loopt nog
  ok(E.earlyStatus(o.id, eerste) === 'dicht', `${o.id}: nog dicht tijdens het Loket zelf`);
  const na = speler('h3-omroeper'); na.done.add('M03');
  ok(idx('h3-omroeper') === idx('M03') + 1 && E.earlyStatus(o.id, na) === 'beschikbaar', `${o.id}: beschikbaar zodra M03 gedaan is`, E.earlyStatus(o.id, na));
  const voorbij = speler('N8');  // een overgeslagen stap: het verhaal staat al voorbij M03
  voorbij.done.delete('M03');
  ok(E.earlyStatus(o.id, voorbij) === 'beschikbaar', `${o.id}: ook beschikbaar als M03 is overgeslagen maar het verhaal verder staat`);
  const natuurlijk = speler('T1');
  ok(E.earlyStatus(o.id, natuurlijk) === 'regulier', `${o.id}: in akte 2 opent het verhaal zelf, geen vroege start meer`, E.earlyStatus(o.id, natuurlijk));
  const oud = speler('h3-omroeper', { open: () => true }); oud.done.add('M03');
  ok(E.earlyStatus(o.id, oud) === 'regulier', `${o.id}: een oude save met alles open krijgt geen aanbod`);
}

// ---- 2. de poort: voor de start dicht, erna open, en niets anders ----
const poort = (flags, stepId = 'h3-omroeper', gate = newGate()) => ({ ...progressFrom({ stepId, gate }), begun: (id) => E.earlyBegun(id, flags) });
const leeg = new Set();
for (const [id, werelden] of [['boer', ['landbouw', 'farm']], ['voetbal', ['voetbal']]]) {
  for (const w of werelden) ok(!worldOpen(w, poort(leeg)), `${w}: dicht voor de vroege start`);
  const flags = new Set([E.earlyFlag(id)]);
  for (const w of werelden) ok(worldOpen(w, poort(flags)), `${w}: open na de vroege start`);
  ok(PART_ORDER.indexOf(gateWorld(werelden[0]).part) > PART_ORDER.indexOf(partOf('h3-omroeper')), `${id}: zonder vroege start zou hij pas in een latere akte opengaan`);
}
ok(!worldOpen('bezit', poort(new Set([E.earlyFlag('boer'), E.earlyFlag('voetbal')]))), 'de panden (bezit) blijven dicht: de vroege start opent alleen boeren en voetballen');
ok(!worldOpen('snackwagen', poort(new Set([E.earlyFlag('boer')]))), 'de snackwagen blijft dicht');
ok(!worldOpen('voetbal', poort(new Set([E.earlyFlag('boer')]))) && !worldOpen('farm', poort(new Set([E.earlyFlag('voetbal')]))), 'de ene vroege start opent de andere wereld niet');
ok(E.earlyOfferOfWorld('farm').id === 'boer' && E.earlyOfferOfWorld('voetbal').id === 'voetbal' && E.earlyOfferOfWorld('bezit') === null, 'welke wereld bij welk aanbod hoort');

// ---- 3. beginnen: de vlag, de keten, geen tweede start ----
for (const o of E.EARLY_OFFERS) {
  const ctx = speler('h3-omroeper'); ctx.done.add('M03');
  const r = E.startEarly(o.id, ctx, 123);
  ok(r.ok && r.flag === 'vroeg:' + o.id && ctx.flags.has(r.flag), `${o.id}: beginnen zet de vlag`, r);
  ok(chainOn(ctx.profiel, o.chain) && ctx.profiel.vroeg[o.chain].stap === 'M03', `${o.id}: de keten 'dieper' staat aan en onthoudt vanaf welke stap`, ctx.profiel);
  ok(E.earlyStatus(o.id, ctx) === 'gestart', `${o.id}: status gestart`);
  const nog = E.startEarly(o.id, ctx, 456);
  ok(!nog.ok && nog.reden === 'gestart' && ctx.profiel.ketens[o.chain].sinds === 123, `${o.id}: een tweede start doet niets en laat de eerste staan`, nog);
  // een gewone 'dieper'-keuze (keten staat al aan) laat geen vroege start meer toe
  const ander = speler('h3-omroeper'); ander.done.add('M03');
  ander.profiel.ketens[o.chain] = { aan: true, sinds: 1 };
  ok(E.earlyStatus(o.id, ander) === 'bezig' && !E.startEarly(o.id, ander).ok, `${o.id}: keten al aan door een gewone keuze: geen dubbele start`);
  // een loopbaan die al begonnen is
  const bezig = speler('h3-omroeper', { begun: (id) => id === 'landbouw' || id === 'voetbal' }); bezig.done.add('M03');
  ok(E.earlyStatus(o.id, bezig) === 'bezig', `${o.id}: al begonnen: geen aanbod`);
  // niet voor het Loket
  const vroeg = speler('N4');
  ok(!E.startEarly(o.id, vroeg).ok && !vroeg.flags.size && !chainOn(vroeg.profiel, o.chain), `${o.id}: voor het Loket doet beginnen niets`);
}
ok(!E.startEarly('onbekend', speler('h3-omroeper')).ok, 'een onbekend aanbod doet niets');

// ---- 4. de keten blijft consistent: elke ketenstap komt ná het Loket, en de vroege start verandert de stappen niet ----
for (const o of E.EARLY_OFFERS) {
  const ids = chainSteps(o.chain);
  ok(ids.length > 0 && ids.every((id) => idx(id) > idx('M03')), `${o.chain}: alle ketenstappen liggen na het Loket (de start loopt niet vooruit op een stap)`, ids.filter((id) => idx(id) <= idx('M03')));
  ok(ids.every((id) => CHAIN_STEPS[id].loopbaan === o.chain), `${o.chain}: de ketenstappen horen bij dezelfde keten`);
}
const volgorde = STEPS.map((s) => s.id).join();
ok(volgorde.includes('M03,h3-omroeper'), 'de stapvolgorde van het verhaal is ongewijzigd rond M03 (saves breken niet)');

// ---- 5. geen dubbele start via de keuzekaart van het verhaal ----
{
  const p = freshCareerChoiceProfile();
  const lb = { landbouw: { xp: 60, niveau: 2 } };
  const moment = shouldShowCareerChoice({ stapId: 'M10', profiel: p, loopbaanProfiel: lb, gezieneMomenten: new Set(), laterBeslissen: [] });
  ok(moment && moment.loopbaan === 'landbouw', 'zonder vroege start komt de keuzekaart van het verhaal gewoon', moment);
  p.vroeg = { boer: { sinds: 1, stap: 'M03' } };
  ok(shouldShowCareerChoice({ stapId: 'M10', profiel: p, loopbaanProfiel: lb, gezieneMomenten: new Set(), laterBeslissen: [] }) === null, 'na een vroege start komt de keuzekaart van landbouw niet meer');
  ok(shouldShowCareerChoice({ stapId: 'A1', profiel: p, loopbaanProfiel: lb, gezieneMomenten: new Set(), laterBeslissen: [] }) === null, 'ook het rangmoment van landbouw niet');
  ok(!!shouldShowCareerChoice({ stapId: 'M11', profiel: p, loopbaanProfiel: { water: { xp: 60, niveau: 2 } }, gezieneMomenten: new Set(), laterBeslissen: [] }), 'andere loopbanen houden hun keuzekaart');
  ok(chainOfVak('landbouw') === 'boer', 'het vak landbouw hoort bij de keten boer (de trigger zette eerst de vlag op het vak: dat deed niets)');
}

// ---- 6. opslag: oud profiel laadt, nieuw profiel keert terug ----
mem.set('gde-loopbaan-keuze-v1', JSON.stringify({ v: 1, keuzes: {}, laterBeslissen: [], ketens: { water: { aan: true, sinds: 5 } } }));
{
  const oud = loadCareerChoiceProfile();
  ok(oud.vroeg && typeof oud.vroeg === 'object' && Object.keys(oud.vroeg).length === 0 && chainOn(oud, 'water'), 'een profiel van voor de vroege start laadt zonder fout en houdt zijn ketens');
  const ctx = speler('h3-omroeper', { profiel: oud }); ctx.done.add('M03');
  E.startEarly('boer', ctx, 7); saveCareerChoiceProfile(oud);
  const terug = loadCareerChoiceProfile();
  ok(terug.vroeg.boer && terug.vroeg.boer.sinds === 7 && chainOn(terug, 'boer') && chainOn(terug, 'water'), 'de vroege start overleeft bewaren en laden', terug);
}

// ---- 7. loon: 75 procent tot de poort van het verhaal, daarna volledig ----
{
  const vl = new Set([E.earlyFlag('boer')]);
  ok(E.earlyPayFactor('landbouw', vl, 'kop') === E.EARLY_PAY_FACTOR && E.EARLY_PAY_FACTOR < 1 && E.EARLY_PAY_FACTOR >= 0.5, 'in akte 1 betaalt een vroeg gestarte boer 75 procent');
  ok(E.earlyPayFactor('landbouw', vl, 'romp') === 1, 'in akte 2 (de poort opent zelf) volledig loon');
  ok(E.earlyPayFactor('landbouw', new Set(), 'kop') === 1, 'zonder vroege start verandert het loon niet');
  ok(E.earlyPayFactor('taxi', vl, 'kop') === 1, 'het loon van andere vakken verandert niet');
  ok(E.earlyPayFactor('landbouw', vl, null) === E.EARLY_PAY_FACTOR, 'zonder bekende akte blijft het gedempt');
}

// ---- 8. Overzicht: de knop, de start en de stand ----
{
  const ctx = speler('h3-omroeper'); ctx.done.add('M03');
  const early = () => E.EARLY_OFFERS.map((o) => ({ id: o.id, naam: o.naam, knop: o.knop, uitleg: o.uitleg, plek: o.plek, status: E.earlyStatus(o.id, ctx) }));
  const prof = { v: 1, vakken: {}, gestart: [], kaarten: [], duizendpoot: false };
  let m = buildCareerOverview({ loopbaanProfiel: prof, choice: null, early: early() });
  let html = careerOverviewHtml(m);
  ok(m.vroeg.length === 2 && (html.match(/data-cc-vroeg="/g) || []).length === 2 && /Nu al beginnen/.test(html), 'het Overzicht toont twee knoppen Nu al beginnen, ook voor een nieuwe speler', m.vroeg.length);
  ok(/Nu al boeren/.test(html) && /Nu al voetballen/.test(html), 'knoppen met eigen naam');
  const dicht = buildCareerOverview({ loopbaanProfiel: prof, choice: null, early: E.EARLY_OFFERS.map((o) => ({ ...o, status: 'dicht' })) });
  ok(dicht.vroeg.length === 0 && careerOverviewHtml(dicht) === '', 'voor het Loket staat er niets in het Overzicht');
  let gestart = 0, renders = 0;
  const el = { closest: (sel) => (sel === '[data-cc-vroeg]' ? { dataset: { ccVroeg: 'boer' } } : null) };
  careerOverviewClick(el, { addMessage() {} }, { rerender: () => { renders++; }, startEarly: (id) => { gestart++; return E.startEarly(id, ctx, 1); } });
  ok(gestart === 1 && renders === 1 && ctx.flags.has('vroeg:boer'), 'de knop start de loopbaan en ververst het Overzicht');
  m = buildCareerOverview({ loopbaanProfiel: prof, choice: null, early: early() });
  html = careerOverviewHtml(m);
  ok((html.match(/data-cc-vroeg="/g) || []).length === 1 && /Je begon al/.test(html), 'na de start blijft er één knop (voetbal) en staat boeren op "Je begon al"');
  for (const e of m.vroeg) ok(!/[<>]/.test(e.naam + e.uitleg) && e.uitleg.length < 140, `${e.id}: korte tekst`, e.uitleg.length);
}

// ---- 9. teksten: kort, Nederlands, geen echte namen, partner spreekt ----
for (const o of E.EARLY_OFFERS) for (const soort of ['aanbod', 'gestart']) for (const char of ['anita', 'tammo']) {
  const t = E.earlyText(o, soort, char);
  ok(t && t.tekst.split(/\s+/).length <= 14, `${o.id}.${soort}.${char}: hooguit 14 woorden`, t && t.tekst.split(/\s+/).length);
  ok(t && t.wie === (char === 'tammo' ? 'Tessa' : 'Tammo'), `${o.id}.${soort}.${char}: de partner spreekt`);
}

// ---- 10. Samen spelen: een gast begint voor zichzelf ----
{
  const host = speler('h3-omroeper'); host.done.add('M03');
  const gast = speler('h3-omroeper'); gast.done.add('M03');
  E.startEarly('voetbal', host, 1);
  ok(E.earlyStatus('voetbal', gast) === 'beschikbaar' && !E.earlyBegun('voetbal', gast.flags) && !chainOn(gast.profiel, 'voetbal'), 'de start van de host verandert niets voor de gast');
  ok(E.startEarly('voetbal', gast, 2).ok && E.startEarly('boer', gast, 3).ok && E.earlyStatus('boer', host) === 'beschikbaar', 'de gast begint zelf, ook iets anders dan de host');
}

// ---- 11. geen trekker nodig voor de eerste boerstappen (eigenaar 29-11: je kon niet farmen zonder een trekker te kopen) ----
{
  const src = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  const bron = { melkrit: 'sidejob_bijbaan.js', balenrit: 'sidejob_bijbaan.js', boerderij: 'sidejob_boerderij.js', bietenoogst: 'sidejob_bieten.js' };
  const eerste = chainSteps('boer').map((id) => STEPS.find((s) => s.id === id)).filter((s) => s.goal && s.goal.job).slice(0, 4);
  ok(eerste.length >= 3, 'de eerste ketenstappen van boer zijn bijbanen', eerste.map((s) => s.id));
  for (const s of eerste) {
    const f = bron[s.goal.job];
    ok(!!f, `${s.id}: bijbaan ${s.goal.job} heeft een bekende bron`);
    const t = f ? src(f) : '';
    ok(/spawnJobVehicle\(/.test(t), `${s.id}: de bijbaan ${s.goal.job} zet zelf een voertuig klaar (geen eigen trekker kopen of huren nodig)`);
    ok(!/ownedVehicles|garageKopen|dealer|heeftTrekker/.test(t), `${s.id}: ${f} vraagt geen bezit van een trekker`);
  }
  const ketenGoals = chainSteps('boer').slice(0, 4).map((id) => STEPS.find((x) => x.id === id).goal.type);
  ok(ketenGoals.every((t) => t === 'reis' || t === 'sideJob'), 'de eerste vier ketenstappen vragen alleen reizen en bijbanen, nooit een aankoop', ketenGoals);
  // de vroege start zelf kijkt nergens naar voertuigen
  ok(!/vehicle|voertuig|trekker|garage/i.test(src('career_early.js').replace(/\/\/.*$/gm, '')), 'career_early.js is los van voertuigbezit (garage-kopen-29-11 levert kopen en huren apart)');
}

console.log(`career_early_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
