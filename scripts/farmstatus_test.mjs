// De stand van een veld (farmstatus.js), de veldkaarten (farmcards.js), de HUD-strook (farmhud.js, alleen het model) en de
// kaartstatus (perceelmap.js) zonder DOM of Electron (#985).   node scripts/farmstatus_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
const B = await import('../game/js/boerderij.js');
const PC = await import('../game/js/percelen.js');
const S = await import('../game/js/farmstatus.js');
const K = await import('../game/js/farmcards.js');
const BM = await import('../game/js/farmmodel.js');
const H = await import('../game/js/farmhud.js');
const Live = await import('../game/js/boerderijlive.js');
const PM = await import('../game/js/perceelmap.js');
const IC = await import('../game/js/icons.js');
const MI = await import('../game/js/mapicons.js');
const MF = await import('../game/js/mapfilters.js');

Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: (() => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; })() });   // nooit de echte opslag
let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
const nepOpslag = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
Live.zetBoerderijVoorTest(null, nepOpslag());
const b = Live.getBoerderij();
const id = b.bedrijf.actief;

t('stadia: een derde, twee derde, rijp', () => {
  assert.equal(S.stadiumVan(0), 0); assert.equal(S.stadiumVan(0.33), 0); assert.equal(S.stadiumVan(0.34), 1);
  assert.equal(S.stadiumVan(0.66), 1); assert.equal(S.stadiumVan(0.67), 2); assert.equal(S.stadiumVan(0.999), 2); assert.equal(S.stadiumVan(1), 3);
  assert.equal(S.stadiumVan(NaN), 0); assert.equal(S.stadiumVan(7), 3);
});

t('de lus van een veld: braak, geploegd, zaailing, groeiend, bijna, rijp, stoppel', () => {
  assert.equal(S.veldStatus(b, id).statusId, 'braak');
  assert.equal(S.veldStatus(b, id).volgende, 'ploegen');
  B.rondTaakAf(b, 'ploegen', 0.9, { vrij: true });
  let s = S.veldStatus(b, id);
  assert.equal(s.statusId, 'geploegd'); assert.equal(s.volgende, 'zaaien'); assert.equal(s.aandacht, true);
  B.rondTaakAf(b, 'zaaien', 0.9, { gewas: 'graan', vrij: true });
  s = S.veldStatus(b, id);
  assert.equal(s.statusId, 'zaailing'); assert.equal(s.gewas, 'graan'); assert.equal(s.volgende, null); assert.equal(s.aandacht, false);
  B.tikUren(b, 40 * 0.4);
  assert.equal(S.veldStatus(b, id).statusId, 'groeiend');
  B.tikUren(b, 40 * 0.3);
  s = S.veldStatus(b, id);
  assert.equal(s.statusId, 'bijna'); assert.ok(s.urenRest > 0);
  B.tikUren(b, 40);
  s = S.veldStatus(b, id);
  assert.equal(s.statusId, 'rijp'); assert.equal(s.klaar, true); assert.equal(s.volgende, 'oogsten'); assert.equal(s.stadium, 3);
  B.rondTaakAf(b, 'oogsten', 0.9, { vrij: true });
  s = S.veldStatus(b, id);
  assert.equal(s.statusId, 'stoppel'); assert.equal(s.gewas, 'graan'); assert.equal(s.volgende, 'ploegen');
  B.rondTaakAf(b, 'ploegen', 0.9, { vrij: true });
  assert.equal(S.veldStatus(b, id).statusId, 'geploegd', 'ploegen haalt het stoppelveld weg');
});

t('stoppel overleeft opslaan en laden, een oude opslag zonder stoppel blijft braak', () => {
  B.rondTaakAf(b, 'zaaien', 1, { gewas: 'bieten', vrij: true }); B.tikUren(b, 100); B.rondTaakAf(b, 'oogsten', 1, { vrij: true });
  const kopie = B.normaliseer(JSON.parse(JSON.stringify(b)));
  assert.equal(S.veldStatus(kopie, id).statusId, 'stoppel');
  const oud = JSON.parse(JSON.stringify(b)); delete oud.veld.stoppel;
  assert.equal(S.veldStatus(B.normaliseer(oud), id).statusId, 'braak');
  const kapot = JSON.parse(JSON.stringify(b)); kapot.veld.stoppel = 'bestaatniet';
  assert.equal(S.veldStatus(B.normaliseer(kapot), id).statusId, 'braak');
});

t('elke status heeft icoon, kaartstijl met letter, wereldkleur en een verschillende letter of vorm', () => {
  for (const sid of S.STATUS_IDS) {
    assert.ok(IC.iconBekend(S.STATUS[sid].icoon), sid);
    assert.ok(S.KAART_STIJL[sid].letter, sid); assert.ok(Number.isInteger(S.WERELD_KLEUR[sid]), sid);
  }
  assert.equal(new Set(S.STATUS_IDS.map((x) => S.WERELD_KLEUR[x])).size, S.STATUS_IDS.length, 'elke stand een eigen wereldkleur');
  assert.equal(S.KAART_STIJL.rijp.vul, 'green'); assert.equal(Object.values(S.KAART_STIJL).filter((x) => x.vul === 'green').length, 1, 'groen is alleen oogstklaar (klaar en in orde)');
  for (const sid of ['zaailing', 'groeiend', 'bijna']) assert.equal(S.KAART_STIJL[sid].vul, 'yellow', 'geel is bezig: ' + sid);
  assert.equal(S.KAART_STIJL.braak.vul, 'grey', 'braak is dof');
});

t('watNu: oogsten, ploegen, zaaien, wachten en de oogst afleveren', () => {
  const basis = { statusId: 'rijp', klaar: true, urenRest: 0 };
  assert.equal(S.watNu(basis), 'Oogsten');
  assert.equal(S.watNu({ statusId: 'braak', klaar: false }), 'Ploegen');
  assert.equal(S.watNu({ statusId: 'geploegd', klaar: false }), 'Zaaien');
  assert.match(S.watNu({ statusId: 'groeiend', klaar: false, urenRest: 12.4 }), /Wacht nog 12 speluren/);
  assert.equal(S.watNu({ statusId: 'stoppel', klaar: false }, 500), 'Lever de oogst af');
});

t('de lus in stappen: klaar, nu en straks', () => {
  assert.equal(S.lusKlaar({ statusId: 'braak' }), 0); assert.equal(S.lusKlaar({ statusId: 'geploegd' }), 1);
  assert.equal(S.lusKlaar({ statusId: 'groeiend', klaar: false }), 2); assert.equal(S.lusKlaar({ statusId: 'rijp', klaar: true }), 3);
  assert.equal(S.lusKlaar({ statusId: 'stoppel' }, 800), 4);
  const html = K.lusHtml({ statusId: 'geploegd', klaar: false });
  assert.match(html, /data-stand="klaar"[\s\S]*data-stand="nu" aria-current="step"[\s\S]*data-stand="straks"/);
});

t('Samen spelen: een veld als één byte-achtig record en terug', () => {
  const s = { statusId: 'bijna', gewas: 'graan', groei: 0.7 };
  const c = S.codeerVeld(s);
  assert.ok(c.s >= 0 && c.s < 8 && c.g < 32 && c.f >= 0 && c.f <= 255);
  const d = S.decodeerVeld(c);
  assert.equal(d.statusId, 'bijna'); assert.equal(d.gewas, 'graan'); assert.ok(Math.abs(d.groei - 0.7) < 0.01);
  assert.equal(S.decodeerVeld({ s: 99 }), null); assert.equal(S.decodeerVeld(null), null);
});

t('veldkaarten: status, voortgang en de ene knop; de uitleg verdwijnt na Begrepen', () => {
  const b2 = B.nieuweBoerderij();
  B.rondTaakAf(b2, 'ploegen', 1, { vrij: true }); B.rondTaakAf(b2, 'zaaien', 1, { gewas: 'aardappelen', vrij: true }); B.tikUren(b2, 5);
  const html = K.kaartenBlok(b2);
  assert.match(html, /class="ds-z-kaart ds-z-kaart--recht bd-veld"/, 'elk veld is een kaart (#1013)'); assert.match(html, /bd-nu/); assert.match(html, /data-status="zaailing"/); assert.match(html, /role="progressbar"/); assert.match(html, /Legenda van de kaart/);
  assert.equal((html.match(/class="ds-z-knop"/g) || []).length, 1, 'één gele hoofdknop');
  assert.match(html, /data-bd-naar=/);
  assert.match(html, /<details class="ds-z-kaart ds-z-kaart--recht bd-uitleg-kaart"><summary/); assert.doesNotMatch(html, /data-bd-uitleg/, 'geen losse Begrepen-knop meer');
  const kk = BM.veldKaart(b2, b2.bedrijf.actief);
  assert.match(K.veldKaartHtml(kk), /class="ds-z-kaart ds-z-kaart--recht bd-veld"/, 'de veldkaart zelf');
});

t('HUD-model: voortgang, snelheid in de band, diesel laag en wat nu', () => {
  const stand = { machine: 'Kleine trekker', taak: 'ploegen', veld: 'Akker De Zonnehoek', bezig: true, voortgang: 0.42, snelheid: 4, band: { vMin: 2.5, vMax: 5 }, diesel: 0.1, nodig: [], lading: null };
  const m = H.hudModel(stand);
  assert.equal(m.taak, 'Ploegen'); assert.equal(m.voortgang, 42); assert.equal(m.staat, 'goed'); assert.equal(m.dieselLaag, true);
  assert.match(m.snelheidTekst, /km\/u · netjes/); assert.ok(m.zoneA < m.zoneB && m.naald >= m.zoneA && m.naald <= m.zoneB);
  assert.equal(H.hudModel({ ...stand, snelheid: 7 }).staat, 'te'); assert.match(H.hudModel({ ...stand, snelheid: 7 }).nu, /Gas terug/);
  assert.equal(H.hudModel({ ...stand, snelheid: 1 }).staat, 'lang');
  assert.match(H.hudModel({ ...stand, bezig: false, nodig: ['hef omlaag (T)'] }).nu, /Nog nodig: hef omlaag \(T\)/);
  assert.match(H.hudModel({ ...stand, taak: null, band: null, bezig: false, nodig: [], lading: null, laadMax: 8000 }).nu, /Lege aanhanger/, 'een lege aanhanger vraagt niet om een werktuig');
  assert.match(H.hudModel({ ...stand, taak: null, band: null, bezig: false, nodig: [], lading: null, laadMax: 0 }).nu, /Koppel een werktuig/);
  assert.equal(H.hudModel(null), null);
  assert.equal(H.hudModel({ taak: null, lading: { kg: 3200 }, snelheid: 3, band: null, diesel: 0.8, nodig: [] }).lading, 'Lading 3.200 kg');
  // audit landbouw 0.70: de vruchtbaarheid bij het zaaien in de strook, en een andere grond is een andere vingerafdruk
  const zaai = { ...stand, taak: 'zaaien', bezig: false, nodig: [], grond: 82 };
  assert.match(H.hudModel(zaai).nu, /zaaien · grond 82%/); assert.ok(!/grond/.test(H.hudModel({ ...zaai, grond: null }).nu));
  assert.notEqual(H.hudSig(zaai), H.hudSig({ ...zaai, grond: 90 }));
});

t('kaart: een veld van jou krijgt een kaartstijl en een statusicoon, aangeboden velden niet', () => {
  const spots = PM.perceelMapSpots();
  const eigen = spots.find((q) => q.id === PC.START_PERCEEL);
  assert.match(eigen.kind, /^perceel-eigen-[a-z]+$/); assert.match(eigen.sub, /nu: /);
  assert.ok(spots.some((q) => /^perceel-(koop|huur)$/.test(q.kind)));
  const vlakken = PM.eigenPerceelVlakken();
  assert.ok(vlakken.length >= 1 && vlakken[0].stijl && vlakken[0].stijl.letter && vlakken[0].statusNaam);
  const calls = []; const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push(k); }), set: (o, k, v) => { o[k] = v; return true; } });
  assert.equal(PM.drawPerceelMapIcon(ctx, 'perceel-eigen-rijp', 1), true);
  assert.ok(calls.includes('fillText'), 'de letter wordt getekend');
  assert.equal(PM.drawPerceelMapIcon(ctx, 'perceel-eigen-bestaatniet', 1), true, 'een onbekende stand valt terug op groen of faalt niet');
});

t('kaart: je machines staan er met hun dieselstand, en zonder bron geen machines', () => {
  assert.deepEqual(S.machinePlekken(), []);
  S.zetMachinePlekken(() => [{ uid: 'm1', x: 10, y: 20, naam: 'Kleine trekker', diesel: 0.1 }]);
  const m = PM.perceelMapSpots().find((q) => q.kind === 'perceel-machine');
  assert.ok(m && /diesel 10%/.test(m.sub) && /bijna leeg/.test(m.sub) && m.goal.x === 10);
  const calls = []; const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push(k); }), set: (o, k, v) => { o[k] = v; return true; } });
  assert.equal(PM.drawPerceelMapIcon(ctx, 'perceel-machine', 1), true); assert.ok(calls.includes('fillText'));
  S.zetMachinePlekken(() => { throw new Error('kapot'); });
  assert.deepEqual(S.machinePlekken(), [], 'een kapotte bron telt niet mee');
  S.zetMachinePlekken(null);
});

t('toestanden per veld (20-11): elke stand heeft een eigen Phosphor-icoon, letter en patroon, nooit alleen kleur', () => {
  const ids = S.STATUS_IDS;
  assert.equal(ids.length, 7);
  for (const sid of ids) assert.ok(IC.iconBekend(S.STATUS[sid].icoon), 'icoon van ' + sid + ' staat in iconmap.js');
  assert.equal(new Set(ids.map((i) => S.STATUS[i].icoon)).size, 7, 'zeven verschillende pictogrammen');
  assert.equal(new Set(ids.map((i) => S.KAART_STIJL[i].letter + S.STATUS[i].patroon)).size >= 6, true, 'letter en patroon onderscheiden de standen');
  for (const sid of ids) assert.match(IC.icoon(S.STATUS[sid].icoon, { cls: 'x' }), /<svg class="ic x"/);
  // alleen de standen met een gewas krijgen een groeibalk (wereld) en een voortgangsring (kaart)
  assert.deepEqual(S.GROEI_STANDEN, ['zaailing', 'groeiend', 'bijna', 'rijp']);
});

t('kaartvlak: de vulling groeit met het gewas mee en oogstklaar is het volst', () => {
  const al = (statusId, groei) => PM.vulAlpha({ statusId, groei });
  assert.ok(al('braak', 0) < al('zaailing', 0.05), 'een leeg veld is rustiger dan een zaailing');
  assert.ok(al('zaailing', 0.1) < al('groeiend', 0.5) && al('groeiend', 0.5) < al('bijna', 0.9), 'de vulling groeit');
  assert.ok(al('bijna', 1) < al('rijp', 1), 'oogstklaar is het volst');
  assert.equal(al('stoppel', 0.8), al('braak', 0));
});

t('kaartvlak van een veld in elke stand: icoon, ring alleen bij een groeiend gewas, per speler uit de eigen boerderij', () => {
  Live.zetBoerderijVoorTest(null, nepOpslag());
  const b = Live.getBoerderij(), id = b.bedrijf.actief;
  const lees = () => PM.eigenPerceelVlakken().find((v) => v.id === id);
  let v = lees();
  assert.equal(v.statusId, 'braak'); assert.equal(v.groei, null); assert.equal(v.icoon, 'veld_braak');
  B.rondTaakAf(b, 'ploegen', 1, { vrij: true });
  v = lees(); assert.equal(v.statusId, 'geploegd'); assert.equal(v.groei, null); assert.equal(v.icoon, 'veld_geploegd');
  B.rondTaakAf(b, 'zaaien', 1, { gewas: 'aardappelen', vrij: true }); B.tikUren(b, 20);
  v = lees(); assert.ok(['zaailing', 'groeiend', 'bijna'].includes(v.statusId)); assert.ok(v.groei > 0 && v.groei < 1, 'ring met het deel'); assert.ok(v.alpha > 0.14);
  B.tikUren(b, 400);
  v = lees(); assert.equal(v.statusId, 'rijp'); assert.equal(v.groei, 1); assert.equal(v.icoon, 'veld_rijp');
  // tekenen zonder Path2D (node): de schijf en de ring komen er zonder fout uit
  const calls = []; const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push(k); }), set: (o, k, w) => { o[k] = w; return true; } });
  PM.tekenVeldBadge(ctx, 10, 10, 8, v);
  assert.ok(calls.filter((c) => c === 'arc').length >= 3, 'schijf, ring en voortgang');
  B.rondTaakAf(b, 'oogsten', 1, { vrij: true });
});

t('je velden blijven op de kaart staan, ook ver uitgezoomd; aangeboden akkers volgen het gewone filter', () => {
  for (const sid of S.STATUS_IDS) {
    assert.equal(MI.mapCategory('perceel-eigen-' + sid), 'home');
    assert.equal(MI.mapKindVisible('perceel-eigen-' + sid, 0), true, 'zichtbaar op de provinciekaart (zoom 0)');
  }
  assert.equal(MI.mapKindVisible('perceel-machine', 0), true);
  assert.equal(MI.mapCategory('perceel-koop'), 'ommeland');
  const geplaatst = MI.placeIcons([{ kind: 'mission', sx: 10, sy: 10 }, { kind: 'perceel-eigen-rijp', sx: 12, sy: 12 }, { kind: 'perceel-koop', sx: 11, sy: 11 }], 20);
  assert.ok(geplaatst.some((q) => q.kind === 'perceel-eigen-rijp'), 'je veld wordt niet weggedrukt door een naburig pictogram');
  assert.ok(!geplaatst.some((q) => q.kind === 'perceel-koop'), 'een aangeboden akker wijkt wel');
  const calls = []; const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push(k); }), set: (o, k, w) => { o[k] = w; return true; } });
  for (const sid of S.STATUS_IDS) assert.equal(PM.drawPerceelMapIcon(ctx, 'perceel-eigen-' + sid, 2.1), true);
  assert.ok(calls.includes('fillText'), 'de letter van de stand staat op de pin');
});
t('afnemers staan op de kaart (#1005)', () => {
  assert.deepEqual(S.afnemerPlekken(), [], 'zonder bron geen afnemers');
  S.zetAfnemerPlekken(() => [{ naam: 'Coöperatie Noorderveld', gewas: 'aardappelen', x: 10, y: 20 }]);
  assert.equal(S.afnemerPlekken().length, 1);
  assert.equal(MI.mapCategory('perceel-afnemer'), 'home');
  assert.equal(MI.mapKindVisible('perceel-afnemer', 0), true);
  const calls = []; const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push(k); }), set: (o, k, w) => { o[k] = w; return true; } });
  assert.equal(PM.drawPerceelMapIcon(ctx, 'perceel-afnemer', 2.1), true);
  assert.ok(calls.includes('fillText'), 'de letter A staat op de pin');
  S.zetAfnemerPlekken(null);
});
t('kaartfilter Alleen oogstklaar (#1005): uit is alles, aan blijft oogstklaar, machine en afnemer', () => {
  const lijst = [{ kind: 'perceel-eigen-rijp' }, { kind: 'perceel-eigen-groeiend' }, { kind: 'perceel-koop' }, { kind: 'perceel-machine' }, { kind: 'perceel-afnemer' }];
  assert.equal(PM.alleenOogstklaar(lijst, false), lijst, 'uit: dezelfde lijst');
  assert.deepEqual(PM.alleenOogstklaar(lijst, true).map((q) => q.kind), ['perceel-eigen-rijp', 'perceel-machine', 'perceel-afnemer']);
  const vlakken = [{ statusId: 'rijp' }, { statusId: 'geploegd' }, { statusId: 'groeiend' }];
  assert.deepEqual(PM.alleenOogstklaar(vlakken, true), [{ statusId: 'rijp' }], 'kaartvlakken: alleen rijp');
  assert.deepEqual(PM.alleenOogstklaar([], true), []);
});
t('de laag oogstklaarAlleen staat standaard uit en volgt de schakelaar (geen echte opslag)', () => {
  assert.equal(MF.layerOn('oogstklaarAlleen'), false);
  MF.setLayer('oogstklaarAlleen', true);
  assert.equal(MF.layerOn('oogstklaarAlleen'), true);
  const spots = PM.perceelMapSpots();
  assert.ok(spots.every((q) => ['perceel-eigen-rijp', 'perceel-machine', 'perceel-afnemer'].includes(q.kind)), 'met het filter aan blijft alleen oogstklaar over');
  MF.setLayer('oogstklaarAlleen', false);
  assert.ok(PM.perceelMapSpots().some((q) => q.kind === 'perceel-koop' || q.kind === 'perceel-huur' || q.kind.startsWith('perceel-eigen')), 'uit: de percelen zijn er weer');
});
t('Dieren-kaart (#1101): leeg zegt waar je vee koopt, met vee staat soort, aantal en status in woorden', () => {
  assert.match(K.dierenKaartHtml([]), /nog geen dieren[^<]*Land en bedrijf/);
  const h = K.dierenKaartHtml([{ id: 'x', naam: 'Weide Noord', soort: 'Melkvee', n: 10, ziek: false, perDag: 220, eenheid: 'liter' }, { id: 'y', naam: 'Weide Zuid', soort: 'Schapen', n: 1, ziek: true, perDag: 0.12, eenheid: 'kg' }]);
  assert.match(h, /Melkvee · 10 dieren/); assert.match(h, /Schapen · 1 dier</); assert.match(h, /Gezond · 220 liter per dag/); assert.match(h, /Ziek: dierenarts nodig/);
  assert.ok(!/Dieren: er lopen nog geen dieren/.test(K.kaartenBlok(b)), 'het oude "bestaan niet" is weg');
});
t('randpijl van de minikaart (#1005): één pijl naar het dichtstbijzijnde oogstklaar veld buiten beeld, niets in beeld of zonder rijp veld', () => {
  const buiten = (x) => x > 100;
  const spots = [{ kind: 'perceel-eigen-rijp', x: 500, y: 0, name: 'Ver' }, { kind: 'perceel-eigen-rijp', x: 200, y: 0, name: 'Dichterbij' }, { kind: 'perceel-eigen-rijp', x: 50, y: 0, name: 'In beeld' }, { kind: 'perceel-eigen-groeiend', x: 150, y: 0, name: 'Groeit' }, { kind: 'perceel-afnemer', x: 120, y: 0 }, { kind: 'perceel-eigen-rijp', x: NaN, y: 0 }];
  assert.deepEqual(PM.oogstRandMarkers(spots, 0, 0, buiten), [{ x: 200, y: 0, naam: 'Dichterbij' }]);
  assert.deepEqual(PM.oogstRandMarkers(spots.filter((q) => q.name === 'In beeld'), 0, 0, buiten), [], 'in beeld heeft het veld zijn eigen badge');
  assert.deepEqual(PM.oogstRandMarkers([], 0, 0, buiten), []); assert.deepEqual(PM.oogstRandMarkers(null, 0, 0, buiten), []);
  assert.deepEqual(PM.oogstRandMarkers(spots, 400, 0, buiten).map((q) => q.naam), ['Ver'], 'dichtstbij wint vanaf elke plek');
  PM.resetOogstklaarSpots();
  const a = PM.oogstklaarSpots(10), b = PM.oogstklaarSpots(10.5), c = PM.oogstklaarSpots(11.2);
  assert.equal(a, b, 'binnen een seconde dezelfde lijst'); assert.notEqual(b, c, 'daarna opnieuw'); assert.ok(a.every((q) => q.kind === 'perceel-eigen-rijp'));
  assert.equal(PM.oogstklaarSpots(3), PM.oogstklaarSpots(3.2) , 'tijd teruggezet: opnieuw rekenen, dan weer vast'); PM.resetOogstklaarSpots();
});
// #1005: de afleverroute in de HUD-strook: de dichtstbijzijnde afnemer voor je lading, met de afstand
t('afleverroute: dichtstbijzijnde afnemer', () => {
  const plekken = [{ naam: 'Suikerfabriek', gewas: 'bieten', x: 1000, y: 0 }, { naam: 'Graanhandel', gewas: 'tarwe', x: 300, y: 400 }, { naam: 'Kapot', x: NaN, y: 0 }];
  assert.equal(S.dichtstbijzijndeAfnemer(plekken, 0, 0, 'bieten').naam, 'Suikerfabriek', 'het gewas bepaalt wie afneemt');
  assert.equal(S.dichtstbijzijndeAfnemer(plekken, 0, 0, 'tarwe').afstand, 500);
  assert.equal(S.dichtstbijzijndeAfnemer(plekken, 0, 0).naam, 'Graanhandel', 'zonder gewas de dichtstbijzijnde');
  assert.equal(S.dichtstbijzijndeAfnemer([], 0, 0), null); assert.equal(S.dichtstbijzijndeAfnemer(null, 0, 0), null); assert.equal(S.dichtstbijzijndeAfnemer(plekken, NaN, 0), null);
  assert.equal(H.afstandTekst(437), '440 m'); assert.equal(H.afstandTekst(5), '10 m'); assert.equal(H.afstandTekst(1540), '1,5 km'); assert.equal(H.afstandTekst(NaN), '');
  const m = H.hudModel({ taak: null, lading: { kg: 3000 }, afnemer: { naam: 'Graanhandel', afstand: 520 }, snelheid: 2 });
  assert.ok(m.nu.includes('Graanhandel') && m.nu.includes('520 m'), 'de strook noemt de afnemer en de afstand: ' + m.nu);
  assert.ok(H.hudModel({ taak: null, lading: { kg: 3000 }, snelheid: 2 }).nu.includes('de afnemer'), 'zonder bekende plek de oude zin');
  assert.notEqual(H.hudSig({ lading: { kg: 1 }, afnemer: { naam: 'A', afstand: 100 } }), H.hudSig({ lading: { kg: 1 }, afnemer: { naam: 'A', afstand: 300 } }), 'de strook ververst als de afstand verandert');
});
console.log(`farmstatus_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
