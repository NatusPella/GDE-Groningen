// Samen spelen, meestemmen bij meerkeuze (G19, #1460): na de kantoorklussen (G17, multiplayer_bijbaanstem_test.mjs) stemt wie J zei nu ook mee
// bij de rechtbank (tweede jurylid), BOA voor een dag (tweede BOA), Overlast bij de snackbar (handhaver) en de twee banen met meerkeuze uit het
// pakket van 22-11: het studentenfeest (tweede barkeeper) en de toeristengids (mede-gids). De stadsritten (sidejob_stad.js) hebben geen
// meerkeuze (rijden en een volumeschuif), de marktkraam ook niet (een weegschaal) en de vismarktkoerier niet (fietsen): daar valt niets te stemmen.
// Per baan: alleen stemt niemand en kies je zelf; met een meespeler opent elke vraag een stemming met de opties van de baan, de uitslag is het
// antwoord, en weglopen of stoppen sluit de stemming. Bij een baan met een klok (de bar, het verhaal bij een stop) sluit de stemming vlak voor die
// klok en beslist zonder stem de klok, zoals alleen.
//   node scripts/multiplayer_bijbaanstem_banen_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
// het keuzepaneel (choicepanel.js) tekent in de DOM: een nep-element dat alles slikt
const el = () => ({ style: { setProperty() {}, removeProperty() {} }, dataset: {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, appendChild() {}, remove() {}, setAttribute() {}, addEventListener() {}, querySelector: () => el(), querySelectorAll: () => [], hidden: true, innerHTML: '', textContent: '' });
globalThis.document.body = el(); globalThis.document.createElement = el;
const { bijbaanStemStap, BIJBAAN_STEM_SEC } = await import('../game/js/bijbaanstem.js');
const { stemKeuzeBegin, stemKeuzeAntwoord, stemKeuzeTik } = await import('../game/js/coopgroep.js');
const { BIJBAAN_REGELS } = await import('../game/js/coopbijbaan.js');
const RECHTBANK = (await import('../game/js/sidejob_rechtbank.js')).default;
const BOA = await import('../game/js/sidejob_boa.js');
const SNACK = (await import('../game/js/sidejob_snackbar.js')).default;
const { PACK_SIDE_JOBS } = await import('../game/js/sidejob_pack.js');
const { newRound } = await import('../game/js/sidejobpack_rules.js');
const SNACK_RULES = await import('../game/js/missie_snackbar.js');

let n = 0;
const t = (naam, f) => { f(); n++; console.log('ok  ' + naam); };
const invoer = () => { const s = new Set(); return { wasPressed: (k) => s.has(k), consume: (k) => s.delete(k), isDown: () => false, druk: (k) => s.add(k) }; };

// Een gastheer met de echte stemregel; stemmers = de gasten die J zeiden.
function wereld(stemmers = [1]) {
  const log = { begin: [], stop: 0 };
  const w = {
    time: 100, input: invoer(), pedestrians: [], player: { x: 0, y: 0, inVehicle: null },
    coopBijbaanStemmers: () => stemmers,
    coopKeuzeBegin(opties, tekst, fallback, opts) { if (this.st && this.st.uitslag == null) return null; log.begin.push({ opties, tekst, opts }); this.st = stemKeuzeBegin(log.begin.length, opties, [0, ...opts.slots], { fallback, tekst, sec: opts.sec }); return this.st; },
    coopKeuzeAntwoord(i) { return stemKeuzeAntwoord(this.st, 0, i); },
    coopKeuzeTik(dt) { return stemKeuzeTik(this.st, dt); },
    coopKeuzeStop() { log.stop++; this.st = null; return true; },
  };
  return { w, log };
}
function context(w, job, data = {}) {
  const uit = { klaar: null, skip: null, fail: null, msgs: [] };
  const c = {
    world: w, data, job: { id: job }, round: 0, streak: 0, earned: 0, level: 1, owner: 0, spot: { x: 0, y: 0 },
    msg: (m) => uit.msgs.push(m), skip: (m) => { uit.skip = m; }, fail: (m) => { uit.fail = m; }, complete: (r) => { uit.klaar = r; }, track: (x) => x,
  };
  return { c, uit };
}
const ped = (w, x = 1, y = 0) => { const p = { x, y, angle: 0, state: 'wander' }; w.pedestrians.push(p); return p; };

t('register: elke baan hier heeft een rol voor wie J zegt (anders stemt er niemand mee)', () => {
  for (const id of ['rechtbank', 'boa', 'snackoverlast', 'studentenfeest', 'toeristengids']) assert.ok(BIJBAAN_REGELS[id] && BIJBAAN_REGELS[id].rol, id);
});

t('bijbaanstem: een kortere stemtijd, geen stem is geen antwoord, en een nieuwe vraag sluit de vorige stemming', () => {
  const { w, log } = wereld();
  const c = { world: w, data: {}, owner: 0 };
  bijbaanStemStap(c, 'a', ['A', 'B'], 'Vraag?', 0.05, { sec: 3, leegIsGeen: true });
  assert.equal(log.begin[0].opts.sec, 3);
  const r = bijbaanStemStap(c, 'a', ['A', 'B'], 'Vraag?', 3.1, { sec: 3, leegIsGeen: true });
  assert.ok(r.vote && r.index === null, 'niemand stemde: geen antwoord, de klok van de baan beslist');
  bijbaanStemStap(c, 'b', ['A', 'B'], 'Vraag?', 0.05, { sec: 99 });
  assert.equal(log.begin[1].opts.sec, BIJBAAN_STEM_SEC, 'nooit langer dan de gewone stemtijd');
  bijbaanStemStap(c, 'c', ['A', 'B'], 'Vraag?', 0.05);
  assert.equal(log.stop, 1, 'de vraag liep af terwijl de stemming nog liep: die gaat eerst dicht');
  assert.equal(log.begin.length, 3, 'en de nieuwe vraag krijgt een eigen stemming');
  // zonder leegIsGeen blijft de regel van de verhaalkeuzes: de laatste optie
  const z = wereld(); const c2 = { world: z.w, data: {}, owner: 0 };
  bijbaanStemStap(c2, 'a', ['A', 'B'], 'V?', 0.05);
  assert.equal(bijbaanStemStap(c2, 'a', ['A', 'B'], 'V?', BIJBAAN_STEM_SEC + 1).index, 1);
});

t('rechtbank: het tweede jurylid stemt mee over elk antwoord; alleen kies je zelf', () => {
  const vraag = { q: 'Hoeveel fietsen?', options: [{ text: 'Twee', ok: false }, { text: 'Drie', ok: true }, { text: 'Vier', ok: false }] };
  const data = () => ({ phase: 'ask', questions: [vraag, vraag, vraag], qi: 0, right: 0, wrong: 0, dest: { x: 0, y: 0, name: 'Balie' }, jury: 2 });
  const { w, log } = wereld();
  const { c } = context(w, 'rechtbank', data());
  RECHTBANK.update(0.05, c);
  assert.deepEqual(log.begin[0].opties, ['Twee', 'Drie', 'Vier']);
  assert.equal(log.begin[0].tekst, 'Hoeveel fietsen?');
  w.input.druk('1'); RECHTBANK.update(0.05, c); // de opener stemt Twee
  assert.equal(c.data.phase, 'ask', 'wacht op het jurylid');
  stemKeuzeAntwoord(w.st, 1, 1); // het jurylid stemt Drie; gelijkspel: de opener beslist
  RECHTBANK.update(0.05, c);
  assert.equal(c.data.phase, 'answered'); assert.equal(c.data.picked, 0); assert.equal(c.data.wrong, 1);
  // alleen: de toets is meteen het antwoord, zonder stemming
  const a = wereld([]); const ac = context(a.w, 'rechtbank', data()).c;
  a.w.input.druk('2'); RECHTBANK.update(0.05, ac);
  assert.equal(ac.data.picked, 1); assert.equal(a.log.begin.length, 0);
  // weglopen sluit de stemming
  const b = wereld(); const bc = context(b.w, 'rechtbank', data()).c;
  RECHTBANK.update(0.05, bc); b.w.player.x = 50; RECHTBANK.update(0.05, bc);
  assert.equal(bc.data.phase, 'carry'); assert.equal(b.log.stop, 1);
});

t('BOA: de tweede BOA stemt mee over het bedrag; hij leest de regel en de aantallen in de vraag', () => {
  const zaak = { id: 'krat', scene: 'Een kratje.', rule: 'Kratbesluit: €3 per flesje zonder dopje, plus €14 voor het kratje.', terms: [{ label: 'flesjes', n: 6, unit: 3 }], flat: 14 };
  assert.equal(BOA.boaVraag(zaak), 'Kratbesluit: €3 per flesje zonder dopje, plus €14 voor het kratje. Hier: 6 flesjes.');
  const { w, log } = wereld();
  const p = ped(w);
  const { c, uit } = context(w, 'boa', { phase: 'case', case: zaak, options: [{ amount: 20, ok: false }, { amount: 32, ok: true }, { amount: 40, ok: false }], ped: p, farFor: 0, resultT: 0 });
  BOA.default.update(0.05, c);
  assert.equal(log.begin.length, 1); assert.equal(log.begin[0].opties.length, 3); assert.match(log.begin[0].tekst, /Hier: 6 flesjes/);
  w.input.druk('2'); BOA.default.update(0.05, c);
  stemKeuzeAntwoord(w.st, 1, 1);
  BOA.default.update(0.05, c);
  assert.equal(c.data.phase, 'result'); assert.equal(c.data.picked, 1); assert.equal(uit.skip, null);
  // Backspace sluit de stemming
  const b = wereld(); const bp = ped(b.w); const bc = context(b.w, 'boa', { phase: 'case', case: zaak, options: [{ amount: 20 }, { amount: 32, ok: true }, { amount: 40 }], ped: bp, farFor: 0 }).c;
  BOA.default.update(0.05, bc); b.w.input.druk('backspace'); BOA.default.update(0.05, bc);
  assert.equal(b.log.stop, 1);
});

t('snackbar: de handhaver stemt mee over elke actie, per poging een nieuwe stemming', () => {
  const { maakRonde } = SNACK_RULES;
  const { w, log } = wereld();
  const lead = ped(w);
  const { c } = context(w, 'snackoverlast', { phase: 'actie', ronde: maakRonde(() => 0.3), peds: [lead], farFor: 0, resultT: 0, plek: { x: 0, y: 0 } });
  SNACK.update(0.05, c);
  assert.equal(log.begin.length, 1);
  assert.deepEqual(log.begin[0].opties, c.data.ronde.acties.map((a) => a.label));
  stemKeuzeAntwoord(w.st, 0, 0); stemKeuzeAntwoord(w.st, 1, 0);
  SNACK.update(0.05, c);
  assert.equal(c.data.ronde.poging, 1, 'de eerste actie is gedaan');
  if (!c.data.ronde.klaar) { SNACK.update(0.05, c); assert.equal(log.begin.length, 2, 'de volgende poging: een nieuwe stemming'); }
});

const [, partyJob, , guideJob] = PACK_SIDE_JOBS;
t('studentenfeest: de tweede barkeeper stemt mee; de stemming sluit voor het geduld van de gast op is, zonder stem is hij te laat', () => {
  const { w, log } = wereld();
  const r = newRound('studentenfeest', 1);
  const { c } = context(w, 'studentenfeest', { phase: 'serve', round: r, crowd: [ped(w)], plek: { x: 0, y: 0 }, open: true });
  partyJob.update(0.05, c);
  const o = r.s.orders[0];
  assert.deepEqual(log.begin[0].opties, o.options.map((dr) => dr.label));
  assert.ok(log.begin[0].opts.sec < r.s.time, `de stemming (${log.begin[0].opts.sec} s) sluit voor de klok (${r.s.time} s)`);
  const goed = o.right;
  stemKeuzeAntwoord(w.st, 0, Math.max(0, goed)); stemKeuzeAntwoord(w.st, 1, Math.max(0, goed));
  partyJob.update(0.05, c);
  assert.equal(r.s.i, 1, 'het drankje is geschonken');
  assert.equal(r.s.late, 0);
  // zonder stemmen: geen antwoord van de stemming, de klok van de bar beslist (te laat)
  const s2 = wereld(); const r2 = newRound('studentenfeest', 1);
  const c2 = context(s2.w, 'studentenfeest', { phase: 'serve', round: r2, crowd: [ped(s2.w)], plek: { x: 0, y: 0 }, open: true }).c;
  for (let i = 0; i < Math.ceil((r2.s.time + 1) / 0.1); i++) partyJob.update(0.1, c2);
  assert.equal(r2.s.late, 1, 'te laat, net als alleen');
  assert.equal(r2.s.wrong, 0, 'de stemming koos niet zelf de laatste optie');
  assert.ok(s2.log.begin.length >= 2, 'de volgende gast: een nieuwe stemming');
});

t('toeristengids: de mede-gids stemt mee over het verhaal bij elke stop', () => {
  const { w, log } = wereld();
  const r = newRound('toeristengids', 1);
  r.s.phase = 'tell';
  const { c } = context(w, 'toeristengids', { phase: 'walk', round: r, crowd: [ped(w)], stops: [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], open: true });
  guideJob.update(0.05, c);
  const stop = r.s.stopsOf[0];
  assert.deepEqual(log.begin[0].opties, stop.options.map((o) => o.label));
  assert.equal(log.begin[0].tekst, stop.tourist.ask);
  assert.ok(log.begin[0].opts.sec < r.s.time);
  stemKeuzeAntwoord(w.st, 0, 2); stemKeuzeAntwoord(w.st, 1, 2);
  guideJob.update(0.05, c);
  assert.equal(r.s.i, 1, 'het verhaal is verteld, op naar de volgende stop');
});

t('bedrading: elke baan stemt en sluit de stemming bij het dichtgaan van zijn paneel', () => {
  const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  for (const f of ['sidejob_rechtbank.js', 'sidejob_boa.js', 'sidejob_snackbar.js', 'sidejob_pack.js']) {
    const s = lees(f);
    assert.ok((s.match(/bijbaanStemStap\(c, /g) || []).length >= 1, f + ': stemt');
    assert.match(s, /function closePanel\(c\) \{[^}]*bijbaanStemStop\(c\)/, f + ': het paneel dicht = de stemming dicht');
  }
  assert.equal((lees('sidejob_pack.js').match(/bijbaanStemStap\(c, /g) || []).length, 2, 'het pakket: de bar en de gids');
  assert.doesNotMatch(lees('sidejob_stad.js'), /bijbaanStem/, 'de stadsritten hebben geen meerkeuze');
});

console.log(`multiplayer_bijbaanstem_banen_test: ${n} groepen ok`);
