// De boerderij in de wereld (#415 stap 2): erf, machines en werktuigen verschijnen bij het erf, koppelen met E, aftakas en hef, veldwerk per cel, diesel,
// de aanhanger, en dat een gast er niets van doet.   node scripts/boerderijwereld_test.mjs
// Een nepwereld (vlak land, geen gebouwen) en een neptoetsenbord; schrijft nooit naar echte opslag.
import assert from 'node:assert/strict';
import './node3d.mjs';
import FS from 'node:fs';
const PC = await import('../game/js/percelen.js');
const B = await import('../game/js/boerderij.js');
const M = await import('../game/js/machines.js');
const WT = await import('../game/js/werktuigen.js');
const Live = await import('../game/js/boerderijlive.js');
const WW = await import('../game/js/boerderijwereld.js');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { akkerRijen } = await import('../game/js/bietenrules.js');

let n = 0, fails = 0;
const t = async (name, fn) => { n++; try { await fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 4).join('\n  ')); } };
const nepOpslag = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

const [ex, ey] = wgsToWorld(PC.erfDef(PC.START_ERF).lat, PC.erfDef(PC.START_ERF).lon);
const gedrukt = new Set();
const input = { wasPressed: (k) => gedrukt.has(k), consume: (k) => gedrukt.delete(k) };
const map = { groundHeightAt: () => 0, buildingsNear: () => [], nearestRoadPoint: (x, y) => ({ x, y }), spawnZ: () => 0 };
const msgs = [];
const w = { map, player: { x: ex, y: ey, angle: 0, inVehicle: null }, vehicles: [], money: 200000, input, time: 0, clock: 8, addMessage: (x) => msgs.push(x) };
const druk = (...k) => { for (const x of k) gedrukt.add(x); WW.interactBoerderijWereld(w); gedrukt.clear(); };
const tik = (s = 1, dt = 0.1) => { for (let i = 0; i < s / dt; i++) { w.time += dt; WW.updateBoerderijWereld(dt, w); } };
const laatste = () => msgs[msgs.length - 1] || '';

Live.zetBoerderijVoorTest(null, nepOpslag());
WW.resetBoerderijWereld();
const bd = () => Live.getBedrijf();
const koopCat = (type) => { const r = Live.koopMachineCat(w, type, PC.START_ERF); assert.ok(r.ok, r.reden); return r.uid; };

await t('bij het erf verschijnen het erf, de machines en de werktuigen; ver weg niet', () => {
  const trek = koopCat('trekker-klein'), ploeg = koopCat('ploeg-3'), kar = koopCat('aanhanger'), zaai = koopCat('zaaimachine');
  w.player.x = ex + 2000; w.player.y = ey;
  tik(1);
  assert.deepEqual(WW.boerderijWereldStand().voertuigen, []);
  w.player.x = ex + 20; w.player.y = ey + 30;
  tik(1);
  const st = WW.boerderijWereldStand();
  assert.deepEqual(st.voertuigen, [trek]); assert.equal(st.werktuigen.length, 3);
  assert.deepEqual(st.erven, [PC.START_ERF]);
  const v = w.vehicles.find((x) => x.farm === trek);
  assert.ok(v && v.playerOwned && v.model.name === 'tractor' && v.model.len === 3.9);
  // ver weg gaat het weer weg; terugkomen zet het op dezelfde plek
  const pos = { x: v.x, y: v.y };
  w.player.x = ex + 2000; tik(1);
  assert.equal(w.vehicles.length, 0);
  w.player.x = ex + 20; tik(1);
  const v2 = w.vehicles.find((x) => x.farm === trek);
  assert.ok(Math.hypot(v2.x - pos.x, v2.y - pos.y) < 0.01, 'terug op dezelfde plek');
  void ploeg; void kar; void zaai;
});

const stap = () => { const v = w.vehicles.find((x) => x.farm); return v; };
const stapIn = (v) => { w.player.inVehicle = v; v.driver = 'player'; w.player.x = v.x; w.player.y = v.y; };
const stapUit = (v) => { w.player.inVehicle = null; v.driver = null; };
const impPos = (uid) => { const i = WW._staat().werktuigen.get(uid); return i; };

await t('koppelen met E in de trekker bij het werktuig; niet te ver; niet twee; X koppelt los; te voet kan ook', () => {
  const v = stap();
  const werk = bd().machinepark.werktuigen;
  const ploeg = werk.find((x) => x.type === 'ploeg-3').uid;
  stapIn(v);
  // zet de trekker met zijn rug naar de ploeg, vlakbij
  const imp = impPos(ploeg);
  v.angle = 0; v.x = ex + 60; v.y = ey + 90; v.speed = 0;
  tik(0.6);
  assert.equal(WW.koppelKandidaat(w), null, 'het koppelpunt is te ver');
  v.angle = Math.PI; v.x = imp.x - (3.9 / 2 + 1.6 + 2);   // rug naar de ploeg, 2 m ervandaan
  v.y = imp.y;
  tik(0.6);
  const k = WW.koppelKandidaat(w);
  assert.ok(k && k.imp.uid === ploeg, 'de ploeg is te koppelen');
  assert.equal(WW.boerderijPrompt(w).key, 'E');
  druk('e');
  assert.match(laatste(), /Ploegbaas 3-schaar gekoppeld/);
  assert.equal(WW.boerderijWereldStand().rigs[v.farm].werktuig, ploeg);
  druk('e');                                       // nog eens E koppelt niets en laat je niet uitstappen?  Er is geen kandidaat meer: E blijft voor de rest
  tik(0.5);
  // het werktuig hangt achter de trekker
  const i2 = impPos(ploeg);
  assert.ok(Math.hypot(i2.x - v.x, i2.y - v.y) > 3 && Math.hypot(i2.x - v.x, i2.y - v.y) < 6);
  // hef en aftakas
  assert.equal(WW.boerderijWereldStand().rigs[v.farm].hef, 'omhoog');
  druk('t'); assert.equal(WW.boerderijWereldStand().rigs[v.farm].hef, 'omlaag');
  druk('g'); assert.match(laatste(), /aftakas/i); assert.equal(WW.boerderijWereldStand().rigs[v.farm].pto, false, 'de ploeg heeft geen aftakas');
  druk('t'); assert.equal(WW.boerderijWereldStand().rigs[v.farm].hef, 'omhoog');
  v.speed = 3; druk('x'); assert.match(laatste(), /stil/);
  v.speed = 0; druk('x');
  assert.equal(WW.boerderijWereldStand().rigs[v.farm].werktuig, null); assert.match(laatste(), /losgekoppeld/);
  // te voet: de speler staat bij de ploeg, de trekker er vlakbij
  stapUit(v);
  const i3 = impPos(ploeg);
  w.player.x = i3.x + 1.5; w.player.y = i3.y;
  tik(0.6);
  assert.ok(WW.koppelKandidaat(w), 'te voet koppelen kan'); druk('e');
  assert.equal(WW.boerderijWereldStand().rigs[v.farm].werktuig, ploeg);
  druk('e'); assert.equal(WW.boerderijWereldStand().rigs[v.farm].werktuig, null, 'tweede E te voet maakt los');
  // staat de speler bij de trekker en is het werktuig verder weg, dan is er niets te koppelen: E stapt dan in de trekker
  const o = impPos(ploeg); o.x = v.x + 6; o.y = v.y; w.player.x = v.x + 2.6; w.player.y = v.y; tik(0.6);
  assert.equal(WW.koppelKandidaat(w), null, 'bij de trekker stapt E in');
});

// een trekker die de rijen van het veld rijdt met het werktuig achter zich
function rijRijen(v, rig, { speed = 4, hoogte = 'omlaag', pto = null } = {}) {
  const b = Live.getBoerderij();
  const pos = B.veldPositie(b, b.bedrijf.actief);
  const rijen = akkerRijen({ x: pos.x, y: pos.y }, pos.a);
  const imp = WW._staat().werktuigen.get(rig.werktuig);
  const d = WT.WERKTUIG[imp.type];
  for (const r of rijen) {
    const ang = Math.atan2(r.uy, r.ux);
    const af = v.model.len / 2 + 0.3 + d.achter - 0.3;
    for (let l = -6; l <= 106; l += speed * 0.1) {
      const px = r.ax + r.ux * l, py = r.ay + r.uy * l;       // het midden van het werktuig
      v.angle = ang; v.x = px + Math.cos(ang) * af; v.y = py + Math.sin(ang) * af; v.speed = speed;
      w.time += 0.1; WW.updateBoerderijWereld(0.1, w);
      if (!WW._staat().werk && B.fase(b) !== 'braak' && hoogte === 'omlaag' && rig.hef) { /* klaar of nog niet begonnen */ }
    }
  }
}

await t('veldwerk: ploegen met trekker en ploeg verandert het veld; zonder hef omlaag gebeurt er niets; materiaal en diesel kosten geld', () => {
  const b = Live.getBoerderij(), v = stap(), rig = WW._staat().rigs.get(v.farm);
  const ploeg = bd().machinepark.werktuigen.find((x) => x.type === 'ploeg-3').uid;
  Live.zetVeldPositie(PC.START_PERCEEL, { x: ex + 150, y: ey, a: 0.3 });
  w.player.x = ex + 150; w.player.y = ey;
  stapIn(v);
  const imp = impPos(ploeg); v.angle = Math.PI; v.x = imp.x - 3.55 - 0.5; v.y = imp.y; tik(0.6);
  druk('e');
  assert.equal(rig.werktuig, ploeg);
  tik(1);
  assert.equal(B.fase(b), 'braak');
  // hef omhoog: er gebeurt niets
  rijRijen(v, rig);
  assert.equal(B.fase(b), 'braak'); assert.equal(WW.boerderijWereldStand().werk, null);
  assert.match(msgs.join('|'), /hef omlaag/);
  druk('t');
  const geld = w.money, brandstof = M.vind(bd(), v.farm).brandstof, slijtage = M.vind(bd(), v.farm).slijtage;
  rijRijen(v, rig);
  assert.equal(B.fase(b), 'geploegd', msgs.slice(-3).join('|'));
  assert.ok(b.veld.bodem > 0.9, String(b.veld.bodem));
  assert.match(msgs.join('|'), /Geploegd/);
  assert.equal(w.money, geld, 'ploegen kost met je eigen ploeg geen huur of materiaal');
  const m = M.vind(bd(), v.farm);
  assert.ok(m.brandstof < brandstof && m.slijtage > slijtage, 'diesel en slijtage lopen op');
  assert.ok(m.uren > 0);
});

await t('cultiveren, zaaien (aftakas nodig), bemesten en spuiten met de juiste werktuigen; verkeerd werktuig voor het gewas kan niet', () => {
  const b = Live.getBoerderij(), v = stap(), rig = WW._staat().rigs.get(v.farm);
  const park = () => bd().machinepark.werktuigen;
  const wissel = (type) => {
    M.vind(bd(), v.farm).brandstof = 90; v.speed = 0; druk('x');
    const uid = park().find((x) => x.type === type).uid;
    const imp = impPos(uid);
    v.angle = Math.PI; v.x = imp.x - 3.55 - 0.5; v.y = imp.y; tik(0.6);
    druk('e'); assert.equal(rig.werktuig, uid, type);
  };
  // zaaien kan zonder cultivator (de cultivator is niet gekocht); koop hem en doe het netjes
  koopCat('cultivator'); koopCat('mestwaaier'); koopCat('spuit'); koopCat('maaier');
  tik(1);
  wissel('cultivator');
  druk('t');
  rijRijen(v, rig);
  assert.ok(b.veld.cult > 0.9, 'gecultiveerd: ' + b.veld.cult);
  assert.equal(B.fase(b), 'geploegd');
  druk('t');
  // zaaien: hef omlaag en aftakas aan
  wissel('zaaimachine');
  druk('t');
  rijRijen(v, rig);
  assert.equal(B.fase(b), 'geploegd', 'zonder aftakas wordt er niet gezaaid');
  druk('g');
  w.money = 40;                         // precies genoeg voor het zaaigoed: het werk mag niet stoppen omdat het geld op is
  const geld = w.money;
  rijRijen(v, rig);
  assert.equal(B.fase(b), 'groeit'); assert.equal(b.veld.gewas, 'aardappelen');
  assert.equal(w.money, geld - 40, 'zaaigoed kost €40, geen huur');
  w.money = 200000;
  druk('t'); druk('g');
  wissel('mestwaaier'); druk('g');
  const g2 = w.money;
  rijRijen(v, rig);
  assert.ok(b.veld.mest > 0.9); assert.equal(w.money, g2 - 25);
  druk('g');
  wissel('spuit'); druk('g');
  rijRijen(v, rig);
  assert.ok(b.veld.spuit > 0.9);
  druk('g');
  // oogsten met de maaier kan niet (gras) en de maaidorser is er nog niet
  B.tikUren(b, 100);
  wissel('maaier'); druk('t'); druk('g');
  const voorMsg = msgs.length;
  rijRijen(v, rig);
  assert.equal(B.fase(b), 'rijp'); assert.match(msgs.slice(voorMsg).join('|'), /maaidorser/);
  druk('t'); druk('g');
});

await t('oogsten met de maaidorser, laden bij je erf, leveren met de aanhanger bij de afnemer', () => {
  const b = Live.getBoerderij();
  const trekker = stap();
  stapUit(trekker);
  const dorserUid = koopCat('laadmachine');
  void dorserUid;
  const dorser = koopCat('maaidorser');
  tik(1);
  const dv = w.vehicles.find((x) => x.farm === dorser);
  assert.ok(dv && dv.model.name === 'maaidorser' && dv.model.len > 7);
  stapIn(dv);
  const rig = WW._staat().rigs.get(dorser);
  druk('t'); druk('g');
  assert.equal(rig.hef, 'omlaag'); assert.equal(rig.pto, true);
  const pos = B.veldPositie(b, b.bedrijf.actief);
  const rijen = akkerRijen({ x: pos.x, y: pos.y }, pos.a);
  const geld = w.money;
  for (const r of rijen) {
    const ang = Math.atan2(r.uy, r.ux);
    for (let l = -6; l <= 106; l += 0.4) { const px = r.ax + r.ux * l, py = r.ay + r.uy * l; dv.angle = ang; dv.x = px - Math.cos(ang) * (dv.model.len / 2 - 0.5); dv.y = py - Math.sin(ang) * (dv.model.len / 2 - 0.5); dv.speed = 4; w.time += 0.1; WW.updateBoerderijWereld(0.1, w); }
  }
  assert.ok(b.schuur.kg > 1000, 'oogst in de schuur: ' + b.schuur.kg);
  assert.equal(B.fase(b), 'braak');
  assert.equal(w.money, geld, 'geen kosten voor het oogsten');
  const kg = b.schuur.kg;
  // laden: de aanhanger achter de trekker, bij het erf
  stapUit(dv); dv.speed = 0;
  const v = trekker; stapIn(v); v.speed = 0; druk('x');
  const rigT = WW._staat().rigs.get(v.farm);
  const kar = bd().machinepark.werktuigen.find((x) => x.type === 'aanhanger').uid;
  const i = impPos(kar); v.angle = Math.PI; v.x = i.x - 3.55 - 0.5; v.y = i.y; v.speed = 0; tik(0.6);
  druk('e'); assert.equal(rigT.werktuig, kar);
  v.x = ex; v.y = ey + 20; v.speed = 0; tik(0.6);
  assert.equal(WW.boerderijPrompt(w).label, 'Aanhanger laden');
  druk('e');
  assert.equal(rigT.lading.kg, Math.min(kg, WT.AANHANGER_KG)); assert.equal(b.schuur.kg, kg - rigT.lading.kg);
  // te hard rijden morst
  v.speed = 12; tik(2); assert.ok(rigT.lading.kwaliteit < 1);
  // bij de afnemer
  const a = WW._staat().afnemers.get(rigT.lading.gewas + ':0');
  assert.ok(a, 'de afnemer is op een weg gelegd');
  v.x = a.x + 3; v.y = a.y; v.speed = 0; w.player.x = v.x; w.player.y = v.y; tik(0.6);
  assert.ok(WW._staat().losplekken.has(a.naam), 'bij de afnemer staat een losplek in beeld');
  assert.equal(WW.boerderijPrompt(w).label, 'Lading lossen');
  const g3 = w.money;
  druk('e');
  assert.ok(w.money > g3); assert.equal(rigT.lading, null); assert.match(laatste(), /afgeleverd/);
  assert.ok(b.boek.velden[PC.START_PERCEEL].omzet > 0, 'de omzet staat bij het veld');
});

await t('diesel: een lege tank maakt de machine traag, R tankt bij het dieselvat (goedkoop) en bij een pomp niet als die er niet is', () => {
  const v = stap();
  stapIn(v);
  const m = M.vind(bd(), v.farm);
  m.brandstof = 0.001;
  v.speed = 4; tik(2, 0.5);
  assert.equal(m.brandstof, 0);
  tik(0.6);
  assert.ok(v.model.maxSpeed <= 0.7, 'kruipt: ' + v.model.maxSpeed);
  assert.match(msgs.join('|'), /zonder diesel/);
  v.x = ex + 100; v.y = ey + 100; v.speed = 0;
  druk('r'); assert.match(laatste(), /dieselvat|pomp/);
  const vat = WW.dieselvatPlek(WW._staat().erven.get(PC.START_ERF));
  v.x = vat.x + 2; v.y = vat.y; v.speed = 0; tik(0.6);
  const geld = w.money;
  assert.equal(WW.boerderijPrompt(w).key, 'R');
  druk('r');
  assert.ok(m.brandstof > 80 && geld - w.money === Math.round(m.brandstof * M.DIESEL_ERF * 1) || geld - w.money > 100, `getankt ${m.brandstof} voor ${geld - w.money}`);
  tik(0.6);
  assert.ok(v.model.maxSpeed > 5, 'weer vol vermogen: ' + v.model.maxSpeed);
  m.slijtage = 100; tik(1);
  assert.ok(v.model.maxSpeed <= 0.7, 'versleten machine kruipt');
  stapUit(v);
});

await t('samen spelen: een gast bestuurt de tweede trekker op jouw akker; koppelen, hef en aftakas gaan vanzelf; zijn werk levert hem een deel op', async () => {
  const CB = await import('../game/js/coopbestuur.js');
  Live.verkoopMachineCat(w, bd().machinepark.machines.find((x) => x.type === 'laadmachine').uid);   // een plek vrij
  const uid2 = koopCat('trekker-groot');
  const deel = [], meld = [];
  w.coopDeel = (bedrag, info) => deel.push({ bedrag, info }); w.coopMeld = (slot, tekst) => meld.push({ slot, tekst });
  w.player.inVehicle = null; w.player.x = ex + 150; w.player.y = ey + 30;
  tik(1);
  const g = w.vehicles.find((x) => x.farm === uid2);
  assert.ok(g, 'de tweede trekker staat in de wereld');
  assert.equal(CB.weigerReden(g), null, 'een gast mag een machine van de boerderij besturen (geen diefstal)');
  assert.equal(CB.weigerReden({ playerOwned: true }), 'niet', 'andere eigen voertuigen van de host blijven dicht');
  const b = Live.getBoerderij();
  assert.equal(B.fase(b), 'braak');
  const ploeg = bd().machinepark.werktuigen.find((x) => x.type === 'ploeg-3').uid;
  const imp = impPos(ploeg);
  let k = 1; for (const o of WW._staat().werktuigen.values()) if (o.uid !== ploeg && !WW._staat().rigs.get('x')) { o.x += 30 * k; o.y += 30; k++; }   // de andere werktuigen staan elders: alleen de ploeg is dichtbij
  g.driver = 'player'; g.coopBestuurder = 2; g.angle = Math.PI; g.x = imp.x - 3.75 - 0.6; g.y = imp.y; g.speed = 0;
  const hostMsgs = msgs.length;
  tik(1);
  const rig = WW._staat().rigs.get(uid2);
  assert.equal(rig.werktuig, ploeg, 'het werktuig vlak achter zijn trekker is vanzelf gekoppeld');
  assert.ok(meld.some((m) => m.slot === 2 && /gekoppeld/.test(m.tekst)), 'de melding gaat naar de gast');
  assert.equal(msgs.length, hostMsgs, 'de host krijgt zijn melding niet');
  M.vind(bd(), uid2).brandstof = 100;
  rijRijen(g, rig);
  assert.equal(B.fase(b), 'geploegd', 'de gast ploegde zonder toetsen: ' + JSON.stringify(meld.slice(-3)));
  assert.equal(rig.hef, 'omlaag', 'op het veld staat de hef vanzelf omlaag');
  // #1476: het loon komt per strook (een rij), niet pas bij "klaar"; samen is het wat de loonwerker voor de klus vraagt, met de groepsbonus (de host boerde net ook)
  assert.equal(deel.length, 4, 'vier stroken, vier keer loon: ' + JSON.stringify(deel));
  assert.ok(deel.every((d) => d.bedrag > 0 && d.info.vak === 'landbouw'), JSON.stringify(deel));
  for (const d of deel) assert.deepEqual(d.info.slots, [2], 'alleen de gast die reed krijgt het loon, niet elke verbonden gast');
  const ruw = deel.reduce((s, d) => s + (d.info.groepsbasis || d.bedrag), 0);
  assert.ok(Math.abs(ruw - M.loonwerkKosten('ploegen', PC.perceelDef(PC.START_PERCEEL).ha)) <= 2, 'samen het loonwerk van de klus: ' + ruw);
  assert.ok(deel.every((d) => d.info.groepsn === 2 && d.bedrag > d.info.groepsbasis), 'host en gast boerden samen: groepsbonus');
  assert.ok(meld.some((m) => m.slot === 2 && /Je loonwerk: €/.test(m.tekst)), 'de klusmelding noemt het loon van de gast');
  g.x = ex + 400; g.y = ey + 400; g.speed = 3; tik(0.6);
  assert.equal(rig.hef, 'omhoog', 'van het veld af gaat de hef omhoog');
  g.driver = null; g.coopBestuurder = 0; g.speed = 0;
  // de host tankt de machine van de gast te voet bij het dieselvat
  const vat = WW.dieselvatPlek(WW._staat().erven.get(PC.START_ERF));
  g.x = vat.x + 3; g.y = vat.y; w.player.x = vat.x + 2; w.player.y = vat.y + 1; M.vind(bd(), uid2).brandstof = 10; tik(0.6);
  druk('r');
  assert.ok(M.vind(bd(), uid2).brandstof > 100, 'R te voet tankt de machine naast je: ' + M.vind(bd(), uid2).brandstof);
  w.coopDeel = null; w.coopMeld = null;
});

await t('een gast bestuurt en ziet de boerderij van de gastheer niet; een verkochte of teruggebrachte machine verdwijnt uit de wereld', () => {
  const gast = { ...w, coopRole: 'client' };
  const voor = JSON.stringify(WW.boerderijWereldStand());
  WW.updateBoerderijWereld(0.5, gast);
  assert.equal(JSON.stringify(WW.boerderijWereldStand()), voor);
  assert.equal(WW.boerderijPrompt(gast), null);
  const uid = bd().machinepark.machines.find((x) => x.type === 'trekker-klein').uid;
  assert.ok(Live.verkoopMachineCat(w, uid).ok);
  tik(1);
  assert.equal(w.vehicles.filter((x) => x.farm === uid).length, 0);
  assert.equal(WW.boerderijWereldStand().voertuigen.includes(uid), false);
  assert.equal(WW.boerderijWereldStand().rigs[uid], undefined);
});

await t('elk gewas heeft een afnemerplek', () => {
  for (const id of B.GEWAS_IDS) assert.ok(WW.afnemerPlek(w, id), `geen afnemerplek voor ${id}`);
});

await t('een veld dat oogstklaar wordt geeft één melding (#985); de HUD-stand kent machine, taak en diesel', () => {
  const b = Live.getBoerderij();
  b.veld = { ...B.nieuweBoerderij().veld, fase: 'gezaaid', gewas: 'graan', gezaaidOp: b.uren, zaai: 1 };
  b.veldVan = b.bedrijf.actief;
  const voor = msgs.length;
  tik(1);
  assert.equal(msgs.length, voor, 'groeien is stil');
  B.tikUren(b, 40);
  tik(1);
  const nieuw = msgs.slice(voor).filter((x) => /oogstklaar/.test(x));
  assert.equal(nieuw.length, 1, 'precies één melding');
  tik(2);
  assert.equal(msgs.slice(voor).filter((x) => /oogstklaar/.test(x)).length, 1, 'niet nog een keer');
  assert.equal(WW.boerderijHudStand(w), null, 'te voet: geen strook');
});

await t('een akker die op water bleek te liggen krijgt een andere plek zolang hij onbewerkt is (beeldrun 20-11: de trekker zonk)', () => {
  Live.zetBoerderijVoorTest(null, nepOpslag());
  const b = Live.getBoerderij();
  const id = PC.START_PERCEEL;
  Live.zetVeldPositie(id, { x: ex + 300, y: ey + 300, a: 0.2 });
  const pos = B.veldPositie(b, id);
  const rijen = akkerRijen({ x: pos.x, y: pos.y }, pos.a);
  const droog = { ...map, waterNear: () => [] };
  assert.equal(WW.veldNatOpRijen(droog, pos), false, 'droog land');
  const dwars = { ...map, waterNear: () => [{ pts: [[pos.x - 500, pos.y - 500], [pos.x + 500, pos.y - 500], [pos.x + 500, pos.y + 500], [pos.x - 500, pos.y + 500]] }] };
  assert.equal(WW.veldNatOpRijen(dwars, pos), true, 'water op de rijen');
  // onbewerkt en nat: de plek vervalt; bewerkt of droog: de plek blijft
  assert.equal(B.veldOnbewerkt(b, id), true);
  assert.equal(WW._herkeurVeld({ map: droog }, id, pos), false); assert.ok(B.veldPositie(b, id), 'droog: de plek blijft');
  Live.zetVeldPositie(id, { x: ex + 310, y: ey + 310, a: 0.2 });
  const pos2 = B.veldPositie(b, id);
  assert.equal(WW._herkeurVeld({ map: dwars }, id, pos2), true); assert.equal(B.veldPositie(b, id), null, 'nat en onbewerkt: de plek vervalt');
  Live.zetVeldPositie(id, { x: ex + 320, y: ey + 320, a: 0.2 });
  B.rondTaakAf(b, 'ploegen', 1, { vrij: true });
  assert.equal(B.veldOnbewerkt(b, id), false);
  assert.equal(WW._herkeurVeld({ map: dwars }, id, B.veldPositie(b, id)), false); assert.ok(B.veldPositie(b, id), 'bewerkt: de plek blijft');
});

await t('laden kan bij elk eigen erf: met de hoeve ook bij Warffum, al blijft thuis De Zonnehoek', () => {
  Live.zetBoerderijVoorTest(null, nepOpslag());
  WW.resetBoerderijWereld();
  w.vehicles.length = 0; w.player.inVehicle = null; w.player.x = ex + 20; w.player.y = ey + 30;
  const trekUid = koopCat('trekker-klein'), kar = koopCat('aanhanger');
  tik(1);
  const v = w.vehicles.find((x) => x.farm === trekUid);
  stapIn(v);
  const i = impPos(kar); v.angle = Math.PI; v.x = i.x - 3.55 - 0.5; v.y = i.y; v.speed = 0; w.player.x = v.x; w.player.y = v.y; tik(0.6);
  druk('e'); assert.equal(WW._staat().rigs.get(trekUid).werktuig, kar);
  assert.ok(Live.schenkHoeve().ok);
  assert.equal(bd().thuis, PC.START_ERF, 'de schenking verandert thuis niet');
  const he = PC.erfDef(PC.SCHENK_ERF); const [hx, hy] = wgsToWorld(he.lat, he.lon);
  v.x = hx; v.y = hy + 20; v.speed = 0; w.player.x = v.x; w.player.y = v.y; tik(1);
  const b = Live.getBoerderij(); b.schuur = { gewas: 'aardappelen', kg: 900, kwaliteit: 1, veld: 'zeldenrust-akker' };
  tik(0.6);
  assert.equal((WW.boerderijPrompt(w) || {}).label, 'Aanhanger laden');
  druk('e');
  assert.equal(WW._staat().rigs.get(trekUid).lading.kg, 900);
  stapUit(v);
});

await t('na het werk zegt het veld wat de volgende stap is, geen kale weigering; de koppelhint van de aanhanger eindigt met één punt', () => {
  Live.zetBoerderijVoorTest(null, nepOpslag());
  const b = Live.getBoerderij();
  B.rondTaakAf(b, 'ploegen', 1, { vrij: true });
  assert.equal(WW.nietNuTekst(b, 'ploegen'), 'Ploegen kan hier nu niet. Volgende stap: zaaien, met de zaaimachine.');
  B.rondTaakAf(b, 'zaaien', 1, { vrij: true }); B.rondTaakAf(b, 'bemesten', 1, { vrij: true }); B.rondTaakAf(b, 'spuiten', 1, { vrij: true });
  assert.match(WW.nietNuTekst(b, 'zaaien'), /groeit/);
  assert.ok(!msgs.some((m) => /\.\.$/.test(m)), 'geen dubbele punt: ' + msgs.filter((m) => /\.\.$/.test(m)).join(' | '));
});

await t('samen boeren (#1476): de host ploegt perceel A en een gast perceel B tegelijk; geen van beiden zet het actieve perceel om', () => {
  Live.zetBoerderijVoorTest(null, nepOpslag());
  WW.resetBoerderijWereld();
  w.vehicles.length = 0; w.player.inVehicle = null; w.player.x = ex + 20; w.player.y = ey + 30; msgs.length = 0;
  const t1 = koopCat('trekker-klein'), t2 = koopCat('trekker-klein'), p1 = koopCat('ploeg-3'), p2 = koopCat('ploeg-3');
  assert.ok(Live.schenkHoeve().ok);
  const A = PC.START_PERCEEL, Bv = 'zeldenrust-akker';
  Live.zetVeldPositie(A, { x: ex + 150, y: ey, a: 0.3 });
  Live.zetVeldPositie(Bv, { x: ex + 150, y: ey + 160, a: -0.2 });
  tik(1);
  const b = Live.getBoerderij();
  const actief = bd().actief;
  const deel = [], meld = [];
  w.coopDeel = (bedrag, info) => deel.push({ bedrag, info }); w.coopMeld = (slot, tekst) => meld.push({ slot, tekst });
  const vA = w.vehicles.find((x) => x.farm === t1), vB = w.vehicles.find((x) => x.farm === t2);
  const rA = WW._staat().rigs.get(t1), rB = WW._staat().rigs.get(t2);
  rA.werktuig = p1; rA.hef = 'omlaag'; rB.werktuig = p2; rB.hef = 'omlaag';
  stapIn(vA); vB.driver = 'player'; vB.coopBestuurder = 3;
  M.vind(bd(), t1).brandstof = 100; M.vind(bd(), t2).brandstof = 100;
  const pad = (id) => {
    const pos = B.veldPositie(b, id), maat = WW.maatVan(id), uit = [];
    for (const r of akkerRijen({ x: pos.x, y: pos.y }, pos.a, { rijen: maat.rijen, len: maat.len })) { const ang = Math.atan2(r.uy, r.ux); for (let l = -6; l <= maat.len + 6; l += 0.4) uit.push({ x: r.ax + r.ux * l, y: r.ay + r.uy * l, ang }); }
    return uit;
  };
  const af = 3.9 / 2 + 0.3 + WT.WERKTUIG.ploeg.achter - 0.3;
  const zet = (v, q) => { v.angle = q.ang; v.x = q.x + Math.cos(q.ang) * af; v.y = q.y + Math.sin(q.ang) * af; v.speed = 4; };
  const pa = pad(A), pb = pad(Bv);
  let samen = null;
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if (i === pa.length) samen = WW.boerDeelnemers();   // de host is klaar met A; de gast werkt nog aan het grotere B
    if (pa[i]) zet(vA, pa[i]); else vA.speed = 0;
    if (pb[i]) zet(vB, pb[i]); else vB.speed = 0;
    w.player.x = vA.x; w.player.y = vA.y;
    w.time += 0.1; WW.updateBoerderijWereld(0.1, w);
  }
  assert.equal(B.veldStand(b, A).fase, 'geploegd', 'perceel A is geploegd: ' + msgs.slice(-3).join('|'));
  assert.equal(B.veldStand(b, Bv).fase, 'geploegd', 'perceel B is geploegd: ' + meld.slice(-3).map((m) => m.tekst).join('|'));
  assert.equal(bd().actief, actief, 'het actieve perceel bleef staan');
  assert.ok(![...msgs, ...meld.map((m) => m.tekst)].some((m) => /werkt nu op/.test(m)), 'geen "De boerderij werkt nu op ..."');
  // perceel B (5 ha) heeft twaalf rijen van 135 m (werkgang.veldMaat): één strook per rij
  const mB = WW.maatVan(Bv);
  assert.ok(mB.rijen === 12 && mB.len === 135, `maat van perceel B: ${mB.rijen}x${mB.len}`);
  assert.ok(deel.length >= mB.rijen - 1 && deel.length <= mB.rijen + 1 && deel.every((d) => d.info.slots[0] === 3), 'de gast kreeg per strook (rij) loon: ' + deel.length);
  const ha = PC.perceelDef(Bv).ha, ruw = deel.reduce((s, d) => s + (d.info.groepsbasis || d.bedrag), 0);
  assert.ok(Math.abs(ruw - M.loonwerkKosten('ploegen', ha)) <= 4, `het loon van perceel B (${ha} ha): ${ruw}`);
  assert.deepEqual(samen, [0, 3], 'host en gast boerden samen');
  assert.equal(WW.boerderijWereldStand().werken.length, 0, 'geen half werk meer open');
  stapUit(vA); vB.driver = null; vB.coopBestuurder = 0;
  w.coopDeel = null; w.coopMeld = null;
});

await t('samen boeren (#1476): een tweede machine met een andere klus op hetzelfde veld gooit het lopende werk niet weg', () => {
  Live.zetBoerderijVoorTest(null, nepOpslag());
  WW.resetBoerderijWereld();
  w.vehicles.length = 0; w.player.inVehicle = null; w.player.x = ex + 20; w.player.y = ey + 30; msgs.length = 0;
  const t1 = koopCat('trekker-klein'), t2 = koopCat('trekker-klein'), zaai = koopCat('zaaimachine'), cult = koopCat('cultivator');
  Live.zetVeldPositie(PC.START_PERCEEL, { x: ex + 150, y: ey, a: 0.3 });
  const b = Live.getBoerderij();
  B.rondTaakAf(b, 'ploegen', 1, { vrij: true });
  tik(1);
  const vA = w.vehicles.find((x) => x.farm === t1), vB = w.vehicles.find((x) => x.farm === t2);
  const rA = WW._staat().rigs.get(t1), rB = WW._staat().rigs.get(t2);
  rA.werktuig = zaai; rA.hef = 'omlaag'; rA.pto = true; rB.werktuig = cult; rB.hef = 'omlaag';
  stapIn(vA);
  M.vind(bd(), t1).brandstof = 100; M.vind(bd(), t2).brandstof = 100;
  const pos = B.veldPositie(b, PC.START_PERCEEL), [r0, r1] = akkerRijen({ x: pos.x, y: pos.y }, pos.a);
  const af = 3.9 / 2 + 0.3 + 3.0 - 0.3;
  const zet = (v, r, l) => { const ang = Math.atan2(r.uy, r.ux); v.angle = ang; v.x = r.ax + r.ux * l + Math.cos(ang) * af; v.y = r.ay + r.uy * l + Math.sin(ang) * af; v.speed = 4; };
  for (let l = -4; l < 40; l += 0.4) { zet(vA, r0, l); vB.speed = 0; vB.x = ex - 100; w.player.x = vA.x; w.player.y = vA.y; w.time += 0.1; WW.updateBoerderijWereld(0.1, w); }
  const voor = WW.boerderijWereldStand().werk;
  assert.ok(voor && voor.taak === 'zaaien' && voor.aandeel > 0.05, JSON.stringify(voor));
  vB.driver = 'player'; vB.coopBestuurder = 2;
  const meld = []; w.coopMeld = (slot, tekst) => meld.push({ slot, tekst });
  for (let l = -4; l < 40; l += 0.4) { zet(vB, r1, l); vA.speed = 0; w.time += 0.1; WW.updateBoerderijWereld(0.1, w); }
  const na = WW.boerderijWereldStand().werk;
  assert.ok(na && na.taak === 'zaaien' && na.aandeel >= voor.aandeel, 'het zaaiwerk staat er nog: ' + JSON.stringify(na));
  assert.ok(meld.some((m) => m.slot === 2 && /wordt nu al gezaaid/.test(m.tekst)), meld.map((m) => m.tekst).join('|'));
  stapUit(vA); vB.driver = null; vB.coopBestuurder = 0; w.coopMeld = null;
});

await t('samen boeren (#1476): een gast laadt bij het erf en lost bij de afnemer met E; hij tankt en maakt los met E; elders stapt hij gewoon uit', () => {
  Live.zetBoerderijVoorTest(null, nepOpslag());
  WW.resetBoerderijWereld();
  w.vehicles.length = 0; w.player.inVehicle = null; w.player.x = ex + 20; w.player.y = ey + 30; msgs.length = 0;
  const trek = koopCat('trekker-klein'), kar = koopCat('aanhanger');
  tik(1);
  const g = w.vehicles.find((x) => x.farm === trek), rig = WW._staat().rigs.get(trek);
  const deel = [], meld = [];
  w.coopDeel = (bedrag, info) => deel.push({ bedrag, info }); w.coopMeld = (slot, tekst) => meld.push({ slot, tekst });
  g.driver = 'player'; g.coopBestuurder = 2; g.speed = 0;
  rig.werktuig = kar;
  tik(0.2);
  assert.equal(w.coopMachineGebruik && typeof w.coopMachineGebruik, 'function', 'de haak voor coopnet.js staat klaar');
  // ver van het erf zonder lading: E is voor uitstappen
  g.x = ex + 600; g.y = ey; tik(0.2);
  assert.equal(WW.gastMachineGebruik(w, 2), false, 'geen actie: de gast stapt uit');
  assert.equal(WW.gastMachineGebruik(w, 1), false, 'een andere gast zit niet in deze machine');
  // bij het erf met oogst in de schuur: laden
  const b = Live.getBoerderij(); b.schuur = { gewas: 'aardappelen', kg: 2000, kwaliteit: 1, veld: PC.START_PERCEEL };
  g.x = ex; g.y = ey + 20; tik(0.2);
  assert.equal(WW.actiePrompt(WW.machineActie(w, g, 2)).label, 'Aanhanger laden');
  assert.equal(w.coopMachineGebruik(2), true);
  assert.equal(rig.lading.kg, 2000); assert.equal(b.schuur.kg, 0);
  assert.ok(meld.some((m) => m.slot === 2 && /2000 kg geladen.*op je kaart/.test(m.tekst)), meld.map((m) => m.tekst).join('|'));
  // bij de afnemer: eerst stilstaan, dan lossen; het geld is van de host, de gast krijgt het afleverloon
  const a = WW.afnemerPlek(w, 'aardappelen');
  g.x = a.x + 3; g.y = a.y; g.speed = 4; tik(0.2);
  assert.equal(WW.gastMachineGebruik(w, 2), true); assert.ok(rig.lading && rig.lading.kg === 2000, 'rijdend lost hij niet');
  assert.ok(meld.some((m) => /Sta stil/.test(m.tekst)));
  g.speed = 0; tik(0.2);
  const geld = w.money;
  assert.equal(WW.gastMachineGebruik(w, 2), true);
  assert.equal(rig.lading, null, 'gelost');
  assert.ok(w.money > geld, 'de opbrengst gaat naar wie het spel opende');
  assert.equal(deel.length, 1); assert.deepEqual(deel[0].info.slots, [2]);
  assert.ok(deel[0].bedrag > 0 && deel[0].bedrag < (w.money - geld), 'de gast krijgt het afleverloon, niet de hele oogst: ' + deel[0].bedrag);
  assert.ok(meld.some((m) => m.slot === 2 && /afgeleverd.*Je loonwerk: €/.test(m.tekst)), meld.map((m) => m.tekst).join('|'));
  assert.ok(!msgs.some((m) => /afgeleverd/.test(m)), 'de melding gaat naar de gast, niet naar de host');
  // tanken met E bij het dieselvat
  const vat = WW.dieselvatPlek(WW._staat().erven.get(PC.START_ERF));
  M.vind(bd(), trek).brandstof = 5;
  g.x = vat.x + 2; g.y = vat.y; tik(0.2);
  assert.equal(WW.machineActie(w, g, 2).soort, 'tanken');
  assert.equal(WW.machineActie(w, g, 0), null, 'de host heeft R: voor hem is E hier niets');
  assert.equal(w.coopMachineGebruik(2), true);
  assert.ok(M.vind(bd(), trek).brandstof > 50, 'getankt');
  // op het erf, vol getankt, lege aanhanger: E maakt hem los; de tweede E is voor uitstappen
  tik(0.2);
  assert.equal(WW.machineActie(w, g, 2).soort, 'los');
  assert.equal(w.coopMachineGebruik(2), true);
  assert.equal(rig.werktuig, null);
  assert.ok(meld.some((m) => /staat los\. Nog een keer \{E\}/.test(m.tekst)));
  assert.equal(w.coopMachineGebruik(2), false, 'niets meer om te doen: uitstappen');
  g.driver = null; g.coopBestuurder = 0; w.coopDeel = null; w.coopMeld = null;
});

await t('samen boeren (#1476): een gast ziet de werktuigen en de aanhanger met lading, en krijgt zijn HUD-strook en zijn E-prompt via EXTRA', async () => {
  const X = await import('../game/js/coopextra.js');
  Live.zetBoerderijVoorTest(null, nepOpslag());
  WW.resetBoerderijWereld();
  w.vehicles.length = 0; w.player.inVehicle = null; w.player.x = ex + 20; w.player.y = ey + 30; msgs.length = 0;
  const trek = koopCat('trekker-klein'), kar = koopCat('aanhanger'); koopCat('ploeg-3');
  tik(1);
  const g = w.vehicles.find((x) => x.farm === trek), rig = WW._staat().rigs.get(trek);
  g.driver = 'player'; g.coopBestuurder = 2; g.speed = 0; rig.werktuig = kar;
  const b = Live.getBoerderij(); b.schuur = { gewas: 'graan', kg: 3000, kwaliteit: 1, veld: PC.START_PERCEEL };
  g.x = ex; g.y = ey + 20; tik(0.3);
  // de host verzamelt het stukje voor de gast (zoals coopnet.js hostSim.extra), de gast leest het
  const bij = [{ x: w.player.x, y: w.player.y }, { x: g.x, y: g.y }];
  const stand = X.nieuweStand();
  X.pasExtraToe(stand, X.leesExtra(X.codeerExtra(X.verzamelExtra(w, bij, X.nieuwGeheugen(), {}), bij[1])), 50);
  const gw = { map, coopRole: 'client', coopExtra: stand, coopNet: { role: 'client', session: { slot: 2 } }, time: 50, player: { x: g.x, y: g.y }, vehicles: [] };
  WW.BOERDERIJ_WERELD_KIND.tick(0.1, gw);
  const gwt = [...WW._gastWerktuigen().keys()].map((k) => k.split(':')[1]).sort();
  assert.deepEqual(gwt, ['aanhanger', 'ploeg'], 'de gast bouwt de aanhanger en de ploeg: ' + gwt.join(','));
  assert.equal(WW.boerderijPrompt(gw).label, 'Aanhanger laden', 'het prompt van de gast');
  const r = X.standRig(stand, 50, 2), hud = WW.gastHudStand(r);
  assert.ok(hud && hud.laadMax > 0 && hud.nodig.length === 0, JSON.stringify(hud));
  WW.BOERDERIJ_WERELD_KIND.tick(0.1, { ...gw, coopNet: { role: 'client', session: { slot: 3 } } });
  assert.equal(WW.boerderijPrompt(gw), null, 'een andere gast (niet in deze machine) krijgt geen prompt');
  WW.BOERDERIJ_WERELD_KIND.tick(0.1, gw);
  // na het laden: de lading staat op de aanhanger bij de gast, en het doel naar de afnemer staat op zijn kaart
  assert.equal(WW.gastMachineGebruik(w, 2), true);
  tik(0.2);
  const stand2 = X.nieuweStand();
  X.pasExtraToe(stand2, X.leesExtra(X.codeerExtra(X.verzamelExtra(w, bij, X.nieuwGeheugen(), {}), bij[1])), 51);
  const kw = X.standWerktuigen(stand2, 51).find((q) => q.soort === 'aanhanger');
  assert.ok(kw && kw.gekoppeld && Math.abs(kw.lading - 3000 / WT.AANHANGER_KG) < 0.01, JSON.stringify(kw));
  const doel = X.standDoelen(stand2, 51).find((d) => d.soort === 'klus');
  assert.ok(doel && /Graan|graan|Coöperatie|Handel|Molen|De /.test(doel.label), 'de afnemer is het doel van de gast: ' + JSON.stringify(X.standDoelen(stand2, 51)));
  assert.equal(X.standRig(stand2, 51, 2).lading.kg, 3000);
  // de sessie is voorbij: de werktuigen van de ander gaan weg
  WW.BOERDERIJ_WERELD_KIND.tick(0.1, w);
  assert.equal(WW._gastWerktuigen().size, 0);
  g.driver = null; g.coopBestuurder = 0;
});

await t('de schuur loopt over naar de opslag; de aanhanger laadt uit de opslag; de laadmachine laadt een aanhanger of zet de schuur in de opslag (#1476)', () => {
  Live.zetBoerderijVoorTest(null, nepOpslag());
  WW.resetBoerderijWereld();
  w.vehicles.length = 0; w.player.inVehicle = null; w.player.x = ex + 20; w.player.y = ey + 30; msgs.length = 0;
  delete w.coopDeel; delete w.coopMeld;
  const trek = koopCat('trekker-klein'), kar = koopCat('aanhanger'), lader = koopCat('laadmachine');
  tik(1);
  const b = Live.getBoerderij();
  const tv = w.vehicles.find((x) => x.farm === trek), lv = w.vehicles.find((x) => x.farm === lader);
  assert.ok(tv && lv, 'trekker en laadmachine staan op het erf');
  const rig = WW._staat().rigs.get(trek); rig.werktuig = kar;
  // de laadmachine zonder aanhanger ernaast: de schuur gaat de opslag in
  b.schuur = { gewas: 'aardappelen', kg: 1500, kwaliteit: 1, veld: PC.START_PERCEEL };
  tv.x = ex + 300; tv.y = ey; lv.x = ex; lv.y = ey + 20; lv.speed = 0; tik(0.5);
  stapIn(lv);
  let act = WW.machineActie(w, lv, 0);
  assert.equal(act && act.soort, 'opslaan'); assert.equal(WW.actiePrompt(act, 'x').label, 'Oogst opslaan');
  druk('e');
  assert.equal(b.schuur.kg, 0); assert.equal(bd().opslag.zonnehoek.aardappelen, 1500);
  assert.ok(/in de opslag van/.test(laatste()), laatste());
  // met een lege aanhanger naast de laadmachine: hij laadt die, uit de opslag
  tik(0.5);
  const kimp = WW._staat().werktuigen.get(kar);
  kimp.x = lv.x + 4; kimp.y = lv.y;
  act = WW.machineActie(w, lv, 0);
  assert.equal(act && act.soort, 'laden-kar', JSON.stringify(act && act.soort));
  druk('e');
  assert.equal(rig.lading && rig.lading.kg, 1500); assert.ok(!(bd().opslag.zonnehoek || {}).aardappelen, 'de opslag is leeg');
  stapUit(lv);
  // de trekker zelf laadt ook uit de opslag (de schuur is leeg)
  WT.ledig(rig);
  PC.bergOp(bd(), 'zonnehoek', 'uien', 800);
  tv.x = ex; tv.y = ey + 20; tv.speed = 0; tik(0.5);
  act = WW.machineActie(w, tv, 0);
  assert.equal(act && act.soort, 'laden'); assert.match(WW.actiePrompt(act, 'x').sub, /uit de opslag/);
  stapIn(tv); druk('e'); stapUit(tv);
  assert.equal(rig.lading.kg, 800); assert.equal(rig.lading.gewas, 'uien');
});

await t('een tweede afnemer in het Hogeland: je levert bij de dichtstbijzijnde, de kaart toont ze allebei (landbouwaudit 09-12)', () => {
  const [hx, hy] = wgsToWorld(PC.erfDef(PC.SCHENK_ERF).lat, PC.erfDef(PC.SCHENK_ERF).lon);
  for (const g of ['aardappelen', 'bieten', 'graan', 'gras', 'uien']) {
    const dichtbijHoeve = WW.afnemerPlek(w, g, hx, hy), dichtbijStad = WW.afnemerPlek(w, g, ex, ey);
    assert.notEqual(dichtbijHoeve.naam, dichtbijStad.naam, g + ': twee afnemers');
    assert.equal(dichtbijStad.naam, B.GEWASSEN[g].afnemer, g + ': bij Hoogkerk de oude');
    assert.ok(Math.hypot(dichtbijHoeve.x - hx, dichtbijHoeve.y - hy) < 10000, g + ': de Hogelandse ligt binnen 10 km van de hoeve');
    assert.equal(WW.afnemerNaamBij(g, dichtbijHoeve.x, dichtbijHoeve.y), dichtbijHoeve.naam, g + ': een gast ziet dezelfde naam');
  }
  assert.equal(WW.afnemersVan('fruit').length, 1, 'fruit houdt één veiling');
  const FS = Object.keys(WW.AFNEMER_HOGELAND).length;
  assert.equal(FS, 5);
});

await t('Te doen kent de akker: een rijp veld en een volle schuur, met een kaartdoel; een gast ziet ze niet (landbouwaudit 09-12)', () => {
  Live.zetBoerderijVoorTest(null, nepOpslag());
  WW.resetBoerderijWereld();
  assert.deepEqual(Live.boerderijTodo(w), [], 'niets te doen: geen regels');
  const b = Live.getBoerderij();
  B.rondTaakAf(b, 'ploegen', 1); B.rondTaakAf(b, 'zaaien', 1, { gewas: 'aardappelen' }); B.tikUren(b, 200);
  let r = Live.boerderijTodo(w);
  assert.equal(r.length, 1); assert.match(r[0].title, /oogstklaar/); assert.ok(r[0].goal && Number.isFinite(r[0].goal.x), 'met een kaartdoel');
  B.rondTaakAf(b, 'oogsten', 1);
  r = Live.boerderijTodo(w);
  assert.equal(r.length, 1); assert.match(r[0].title, /Lever je oogst af/); assert.equal(r[0].goal.name, B.GEWASSEN.aardappelen.afnemer);
  assert.deepEqual(Live.boerderijTodo({ ...w, coopRole: 'client' }), [], 'niet bij een gast');
  const src = FS.readFileSync(new URL('../game/js/todo.js', import.meta.url), 'utf8');
  assert.ok(/\.\.\.boerderijTodo\(world\)/.test(src), 'todo.js neemt de regels op');
});

await t('medeboer: E bij de kudde voert en melkt; een gast krijgt de ervaring met een klein klusloon, de host houdt de bonus (#1476)', async () => {
  const BZ = await import('../game/js/bezitlive.js');
  const LB = await import('../game/js/loopbaanlive.js');
  const s = nepOpslag(); BZ.initBezit({ opslag: s }); Live.initBoerderij({ opslag: s }); LB.zetProfielVoorTest(null, nepOpslag());
  WW.resetBoerderijWereld();
  const r = BZ.schenkHoeveCompleet(); assert.ok(r.ok && r.kudde === 12, JSON.stringify(r));
  const HV = await import('../game/js/herdview.js');
  const c = HV.herdCenter('zeldenrust-wei', BZ.getBezit().parcels['zeldenrust-wei']);
  assert.equal(HV.planHerds(BZ.getBezit(), { x: c[0], y: c[1] }).length, 1, 'de koeien van de hoeve komen in beeld');
  assert.ok(c, 'de weide heeft een plek');
  w.vehicles.length = 0; w.player.inVehicle = null; w.player.x = c[0] + 10; w.player.y = c[1]; msgs.length = 0;
  delete w.coopFigures; tik(0.3);
  assert.equal(WW.boerderijPrompt(w).label, 'Kudde voeren');
  const xp0 = LB.getProfiel().vakken.landbouw.xp;
  druk('e');
  assert.ok(LB.getProfiel().vakken.landbouw.xp > xp0, 'de host krijgt zijn ervaring'); assert.match(laatste(), /voerde de kudde/);
  tik(0.3);
  assert.equal(WW.boerderijPrompt(w).label, 'Koeien melken');
  // een gast te voet bij de kudde: E melkt; de ervaring gaat naar hem, niet naar de host
  w.player.x = c[0] + 500;
  const deel = [], meld = [];
  w.coopDeel = (bedrag, info) => deel.push({ bedrag, info }); w.coopMeld = (slot, tekst) => meld.push({ slot, tekst });
  w.coopFigures = { 2: { slot: 2, x: c[0] - 8, y: c[1] + 4 } };
  const xp1 = LB.getProfiel().vakken.landbouw.xp;
  assert.equal(WW.gastMachineGebruik(w, 2), true);
  assert.equal(LB.getProfiel().vakken.landbouw.xp, xp1, 'de host krijgt geen ervaring voor de klus van de gast');
  assert.equal(deel.length, 1); assert.deepEqual(deel[0].info.slots, [2]); assert.equal(deel[0].info.xp, 6); assert.equal(deel[0].bedrag, 6 * WW.KUDDE_KLUSLOON);
  assert.ok(meld.some((m) => m.slot === 2 && /molk de koeien/.test(m.tekst)));
  // alles gedaan vandaag: E is weer voor iets anders
  assert.equal(WW.gastMachineGebruik(w, 2), false);
  assert.equal(WW.kuddeBij(c[0], c[1]), null);
  delete w.coopFigures; delete w.coopDeel; delete w.coopMeld;
});

await t('het personage wisselt één keer als je gaat boeren en één keer als je wegloopt, niet bij elk in- en uitstappen (landbouwaudit 09-12)', async () => {
  const KB = await import('../game/js/karakterbonus.js');
  Live.zetBoerderijVoorTest(null, nepOpslag());
  WW.resetBoerderijWereld();
  w.vehicles.length = 0; w.player.inVehicle = null; w.player.x = ex + 20; w.player.y = ey + 30; w.player.character = 'tammo'; w.activiteitKar = null;
  const wissels = [];
  KB.applySwitchHook({ toon: (ww, tekst) => wissels.push(tekst), mag: () => true });
  const trek = koopCat('trekker-klein'); koopCat('ploeg-3');
  tik(1);
  const v = w.vehicles.find((x) => x.farm === trek);
  for (let i = 0; i < 4; i++) { stapIn(v); tik(1); stapUit(v); w.player.x = v.x + 3; w.player.y = v.y; tik(6); }
  assert.equal(wissels.length, 1, 'één wissel bij het begin: ' + wissels.join(' | '));
  w.player.x = ex + 900; w.player.y = ey + 900; tik(6);
  assert.equal(wissels.length, 2, 'en één bij het weglopen: ' + wissels.join(' | '));
  KB.applySwitchHook(null); w.activiteitKar = null; w.player.character = 'tammo';
});

await t('een groot perceel is een groter veld (#1476): meer en langere rijen in het mesh, en een oude plek voor vier rijen die te klein is verhuist', () => {
  Live.zetBoerderijVoorTest(null, nepOpslag());
  WW.resetBoerderijWereld();
  w.vehicles.length = 0; w.player.inVehicle = null;
  assert.ok(Live.schenkHoeve().ok);
  const id = 'zeldenrust-akker', m = WW.maatVan(id);
  assert.ok(m.rijen === 12 && m.len === 135 && m.cellen === 27, `${m.rijen}x${m.len}`);
  assert.deepEqual([WW.maatVan(PC.START_PERCEEL).rijen, WW.maatVan(PC.START_PERCEEL).len], [4, 100], 'De Zonnehoek blijft vier rijen van 100 m');
  const pos = { x: ex + 600, y: ey + 600, a: 0 };
  // een weg evenwijdig aan de rijen, 30 m naast het midden: vier rijen (halve breedte 15,5 m) passen, twaalf (43,5 m) niet
  const weg = { ...map, waterNear: () => [], roadsNear: () => [{ pts: [[pos.x - 300, pos.y + 30], [pos.x + 300, pos.y + 30]], width: 5 }] };
  Live.zetVeldPositie(id, pos);
  const b = Live.getBoerderij();
  B.metVeld(b, id, () => B.rondTaakAf(b, 'ploegen', 1, { vrij: true }));
  assert.equal(B.veldOnbewerkt(b, id), false, 'het veld is al geploegd (een save van voor de grotere velden)');
  assert.equal(WW._herkeurVeld({ map: weg }, id, B.veldPositie(b, id)), true, 'de weg ligt op het grotere veld: een nieuwe plek');
  assert.equal(B.veldPositie(b, id), null);
  assert.equal(B.veldStand(b, id).fase, 'geploegd', 'het gewas en de stand gaan mee: die horen bij het perceel');
  // een plek waar het grote veld past: blijft, en het mesh heeft 12 x 27 cellen
  Live.zetVeldPositie(id, { x: ex + 900, y: ey + 900, a: 0 });
  const vrij = { ...map, waterNear: () => [], roadsNear: () => [] };
  assert.equal(WW._herkeurVeld({ map: vrij }, id, B.veldPositie(b, id)), false);
  w.player.x = ex + 900; w.player.y = ey + 900;
  tik(1);
  const veld = WW._staat().velden.get(id);
  assert.ok(veld && veld.rijen.length === 12 && veld.cellen.count === 12 * 27, 'het veldmesh: 12 rijen van 27 cellen');
  assert.ok(veld.rijen.every((r) => Math.abs(r.len - 135) < 1e-9));
  w.player.x = ex + 20; w.player.y = ey + 30;
});

await t('een cel volgt de helling van de grond en steekt nergens onder de grond (#1476: halve cellen onder een glooiend stuk Hogeland)', () => {
  const r = akkerRijen({ x: 0, y: 0 }, 0.6)[0];
  const helling = { map: { groundHeightAt: (x, y) => 0.08 * x - 0.03 * y } };
  const a = WW.celTilt(helling, 10, 4, r);
  assert.ok(Math.abs(a.gx - 0.08) < 1e-9 && Math.abs(a.gy + 0.03) < 1e-9 && Math.abs(a.h - (0.8 - 0.12)) < 1e-9, JSON.stringify(a));
  // een bult op een hoek: het midden gaat zo ver omhoog dat het schuine vlak boven elke hoek en elk randmidden ligt
  const bult = { map: { groundHeightAt: (x, y) => Math.max(0, 0.6 - Math.hypot(x - 12, y - 3)) } };
  const b = WW.celTilt(bult, 10, 1, r);
  const nx = -r.uy, ny = r.ux;
  for (const [s, d] of [[2.5, 3.5], [2.5, -3.5], [-2.5, 3.5], [-2.5, -3.5], [2.5, 0], [-2.5, 0], [0, 3.5], [0, -3.5]]) {
    const x = 10 + r.ux * s + nx * d, y = 1 + r.uy * s + ny * d;
    assert.ok(b.h + b.gx * (x - 10) + b.gy * (y - 1) >= bult.map.groundHeightAt(x, y) - 1e-9, `hoek ${s},${d}`);
  }
  const vlak = WW.celTilt({ map: { groundHeightAt: () => 2 } }, 5, 5, r);
  assert.deepEqual([vlak.h, vlak.gx, vlak.gy].map((v) => Math.round(v * 1e9) / 1e9), [2, 0, 0], 'vlak land: zoals voorheen');
});

await t('werkgeluiden (#1005): elke klus met een clip klinkt onderweg met een gap, alleen met bestaande sfx-ids; spuiten blijft stil', async () => {
  const { SFX_MAP } = await import('../game/js/sfx/sfxmap.js');
  for (const [taak, id] of Object.entries(WW.WERK_GELUID)) assert.ok(SFX_MAP[id], `${taak}: ${id} bestaat in sfxmap`);
  assert.equal(WW.WERK_GELUID.spuiten, undefined); assert.equal(WW.WERK_GELUID.oogsten, 'harvest_cut');
  const ws = {};
  assert.equal(WW.werkGeluidNu(ws, 'ploegen', 10), true, 'de eerste cel klinkt');
  assert.equal(WW.werkGeluidNu(ws, 'ploegen', 10.5), false, 'binnen de gap stil');
  assert.equal(WW.werkGeluidNu(ws, 'ploegen', 10 + WW.WERK_GELUID_GAP + 0.01), true, 'na de gap weer');
  assert.equal(WW.werkGeluidNu(ws, 'ploegen', 3), true, 'tijd teruggezet (nieuw spel): weer klinken');
  assert.equal(WW.werkGeluidNu({}, 'spuiten', 1), false); assert.equal(WW.werkGeluidNu(null, 'ploegen', 1), false); assert.equal(WW.werkGeluidNu({}, 'ploegen', NaN), false);
});

console.log(`boerderijwereld_test: ${n - fails}/${n}`);
if (fails) process.exit(1);
