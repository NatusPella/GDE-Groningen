// Samen spelen: een gastrol voor de stadsbijbanen die nog niets voor een meespeler hadden (G11, kwaliteitsronde 0.70, #1460).
// Herstelploeg (tweede ploeglid), Radio Noordkust (camerahulp), Stille levering (sjouwer), Cabaretgeluid (geluidsman), Bernhards karretje (luisteraar),
// de rave in het Telefoonhuis (tweede geluidsman), de fietsdepot-handhaver (tweede handhaver) en BOA voor een dag (tweede BOA). Per rol: de hulp kan
// alleen op het goede moment, maakt de stop korter of voorkomt een klacht, geeft een fooi, en het register zegt werkt. Pure regels en een nepbaan.
//   node scripts/multiplayer_stadsrollen_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const { startStadRonde, stapStadRonde, stadRondeResultaat, stadHulpRonde, stadHulpMogelijk, stadKentHulp, STAD_HULP_FOOI, RAVE_SUSSEN, raveBand } = await import('../game/js/stadmissies.js');
const { BIJBAAN_REGELS } = await import('../game/js/coopbijbaan.js');
const S = await import('../game/js/coopstatus.js');
const FD = await import('../game/js/sidejob_fietsdepot.js');
const BOA = await import('../game/js/sidejob_boa.js');
const { STAD_JOBS } = await import('../game/js/sidejob_stad.js');
const { HULP_MAX } = await import('../game/js/bijbaanhulp.js');

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n  ')); } };

// Een rit met stops: sta stil bij de stop en tel de seconden tot de rit klaar is; met of zonder hulp bij elke stop.
function rit(id, hulp) {
  const r = startStadRonde(id, 1);
  let stil = 0, hulpen = 0;
  for (let i = 0; i < 4000 && !r.over; i++) {
    if (hulp && stadHulpMogelijk(r, { speed: 0, doelDist: 2 })) { const h = stadHulpRonde(r, { speed: 0, doelDist: 2 }); assert.ok(h.ok && h.tekst.length > 20, id + ': ' + h.tekst); hulpen++; }
    stapStadRonde(r, { speed: 0, dist: 2, decel: 0, lat: 0 }, 0.1);
    stil += 0.1;
  }
  return { r, stil, hulpen, uit: stadRondeResultaat(r) };
}

for (const id of ['herstelploeg', 'oogtv', 'vandermeden', 'schouwburg', 'bernardrit']) {
  t(`${id}: de hulp kan alleen bij een stop met een stilstaand voertuig, één keer per stop; de stop is sneller klaar en er komt een fooi bij`, () => {
    assert.ok(stadKentHulp(id), 'de rit kent een hulp');
    const r = startStadRonde(id, 1);
    assert.equal(stadHulpMogelijk(r, { speed: 5, doelDist: 2 }), false, 'rijdend: niet');
    assert.equal(stadHulpMogelijk(r, { speed: 0, doelDist: 40 }), false, 'ver van de stop: niet');
    assert.match(stadHulpRonde(r, { speed: 0, doelDist: 40 }).tekst, /stilstaat/);
    assert.equal(stadHulpRonde(r, { speed: 0, doelDist: 2 }).ok, true);
    assert.equal(stadHulpRonde(r, { speed: 0, doelDist: 2 }).ok, false, 'twee keer bij dezelfde stop telt niet');
    const zonder = rit(id, false), met = rit(id, true);
    assert.equal(zonder.r.over, 'done'); assert.equal(met.r.over, 'done');
    assert.ok(met.stil < zonder.stil * 0.75, `sneller klaar: ${met.stil.toFixed(1)} s tegen ${zonder.stil.toFixed(1)} s`);
    assert.equal(met.uit.tip - zonder.uit.tip, met.hulpen * STAD_HULP_FOOI, 'een fooi per hulp');
    assert.equal(met.uit.base, zonder.uit.base, 'het basisloon blijft');
  });
}

t('rave: de tweede geluidsman sust de buren alleen als het te hard staat, hooguit twee keer; de klacht blijft uit', () => {
  assert.ok(stadKentHulp('telefoonrave'));
  const r = startStadRonde('telefoonrave', 1);
  assert.equal(stadHulpMogelijk(r), false, 'het geluid zit goed: niets te sussen');
  for (let i = 0; i < 5; i++) stapStadRonde(r, { dir: 1 }, 0.1); // te hard tijdens de binnenkomst (band 3..6)
  assert.ok(r.s.vol > raveBand(r.s.t).hi);
  for (let i = 0; i < 50; i++) stapStadRonde(r, {}, 0.1);
  assert.ok(r.s.annoy > 4, 'de buren worden wakker: ' + r.s.annoy);
  assert.equal(stadHulpMogelijk(r), true);
  const h = stadHulpRonde(r); assert.ok(h.ok, h.tekst);
  assert.equal(r.s.annoy, 0, 'de klacht is van tafel');
  stadHulpRonde(r);
  assert.equal(r.s.gesust, RAVE_SUSSEN);
  assert.equal(stadHulpMogelijk(r), false, 'twee keer per avond');
  assert.match(stadHulpRonde(r).tekst, /al twee keer/);
  assert.equal(stadRondeResultaat({ rule: r.rule, s: { ...r.s, t: 999 } }).tip >= RAVE_SUSSEN * STAD_HULP_FOOI, true, 'de fooi telt mee');
});

t('de adapters: elke stadsrit en de rave hebben een helperActie en een help-vlag; de rave alleen bij de mengtafel', () => {
  for (const job of STAD_JOBS) assert.equal(typeof job.helperActie, 'function', job.id + ' heeft een helperActie');
  const rave = STAD_JOBS.find((j) => j.id === 'telefoonrave');
  const meld = [], msgs = [];
  const c = { data: { phase: 'draaien', ronde: startStadRonde('telefoonrave', 1), dest: { x: 0, y: 0 } }, world: { coopMeld: (s, x) => meld.push([s, x]) }, msg: (x) => msgs.push(x), earned: 0 };
  assert.equal(rave.helperActie(c, { slot: 1, x: 100, y: 0 }), false, 'te ver van de mengtafel');
  assert.match(meld[0][1], /mengtafel/);
  assert.equal(rave.view(c).help, false, 'het geluid zit goed: E blijft E');
  c.data.ronde.s.vol = 10;
  assert.equal(rave.view(c).help, true);
  assert.equal(rave.helperActie(c, { slot: 1, x: 3, y: 0 }), true, 'bij de mengtafel, te hard: sussen');
  assert.ok(meld.some(([s, x]) => s === 1 && /buren/.test(x)), 'de helper hoort het op zijn eigen scherm');
});

// Een nepbaan voor de fietsdepot en de BOA (geen wereld nodig: alleen de voetganger en de meldingen).
const nepWereld = () => ({ time: 0, pedestrians: [], meld: [], coopMeld(s, x) { this.meld.push([s, x]); } });
const nepPed = (w, x, y) => { const p = { x, y, state: 'walk', jobPed: true }; w.pedestrians.push(p); return p; };

t('fietsdepot: de tweede handhaver kalmeert een boze eigenaar als hij bij hem staat; een fooi per keer, hooguit HULP_MAX', () => {
  const job = FD.default;
  const w = nepWereld(), msgs = [];
  const c = { world: w, data: { bikes: [{ state: 'parked', x: 0, y: 0 }], loaded: 0, help: 0, protester: null }, msg: (x) => msgs.push(x) };
  assert.equal(job.helperActie(c, { slot: 1, x: 0, y: 0 }), false, 'geen eigenaar: niets te doen');
  assert.equal(job.view(c).help, false, 'E blijft gewoon E');
  for (let k = 1; k <= HULP_MAX + 1; k++) {
    const ped = nepPed(w, 20, 0);
    c.data.protester = { ped, bike: c.data.bikes[0], t: 0 };
    assert.equal(job.view(c).help, k <= HULP_MAX, 'de E-claim volgt of er nog geholpen kan worden');
    assert.equal(job.helperActie(c, { slot: 1, x: 0, y: 0 }), false, 'te ver van de eigenaar');
    const ok = job.helperActie(c, { slot: 1, x: 18, y: 0 });
    assert.equal(ok, k <= HULP_MAX, 'keer ' + k);
    if (ok) { assert.equal(c.data.protester, null, 'de eigenaar loopt weg'); assert.equal(ped.jobPed, false); }
  }
  assert.equal(FD.calmTip(c.data.help), HULP_MAX * FD.CALM_TIP);
  assert.ok(msgs.some((m) => /kalmeert de eigenaar/.test(m)));
});

t('BOA: de tweede BOA leest één keer per boete mee als hij bij de overtreder staat; het goede bedrag licht op', () => {
  const job = BOA.default;
  const w = nepWereld(), msgs = [];
  const ped = nepPed(w, 0, 0);
  const c = { world: w, streak: 0, earned: 0, data: { phase: 'walk', ped, meegelezen: false, options: [{ amount: 10, ok: false }, { amount: 20, ok: true }, { amount: 30, ok: false }], case: { scene: 'x', rule: 'y' } }, msg: (x) => msgs.push(x) };
  assert.equal(job.helperActie(c, { slot: 1, x: 1, y: 0 }), false, 'nog geen zaak open');
  assert.equal(job.view(c).help, false);
  c.data.phase = 'case';
  assert.equal(job.view(c).help, true);
  assert.equal(job.helperActie(c, { slot: 1, x: 40, y: 0 }), false, 'te ver');
  assert.match(w.meld[0][1], /overtreder/);
  assert.equal(job.helperActie(c, { slot: 1, x: 2, y: 0 }), true);
  assert.equal(c.data.meegelezen, true);
  assert.equal(job.helperActie(c, { slot: 1, x: 2, y: 0 }), false, 'één keer per boete');
  assert.equal(job.view(c).help, false);
  assert.ok(BOA.MEELEES_TIP > 0);
});

t('register en regels: elke rol heeft een hulptekst met {E}, staat op werkt, en een rol te voet claimt E alleen bij hulp', () => {
  const rollen = { herstelploeg: 'tweede ploeglid', oogtv: 'camerahulp', vandermeden: 'sjouwer', schouwburg: 'geluidsman', bernardrit: 'luisteraar', telefoonrave: 'tweede geluidsman', fietsdepot: 'tweede handhaver', boa: 'tweede BOA' };
  for (const [id, rol] of Object.entries(rollen)) {
    const r = BIJBAAN_REGELS[id];
    assert.ok(r, id + ': regel');
    assert.equal(r.rol, rol, id);
    assert.equal(r.actie, true, id + ': E-hulp');
    assert.match(r.hulp, /\{E\}/, id + ': de toets als plaatsaanduiding');
    assert.ok(!/gastheer/i.test(r.hulp), id + ': spelerstaal');
    assert.equal(S.samenStatus('bijbaan', id), 'werkt', id + ': register');
    if (r.positie) assert.equal(r.alleenBijHulp, true, id + ': te voet claimt E alleen bij hulp');
  }
});

console.log(`multiplayer_stadsrollen_test: ${n - fails}/${n} ${fails ? 'MISLUKT' : 'ok'}`);
process.exit(fails ? 1 : 0);
