// Samen spelen, de paneelbanen (G17, #1460): strandpost, kermisdraai en brugdienst hebben een rol voor een meespeler die J zei.
// Een tweede strandwacht fluit bij de zwemmer, een tweede kassa helpt de rij naar binnen, een tweede brugwachter wijst de auto's een omweg.
// Elke hulp levert een fooi op, hooguit drie per ronde; E claimt de baan alleen als er nu iets te helpen is (view().help).
//   node scripts/multiplayer_paneelbanen_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const R = await import('../game/js/bijbaanregels.js');
const P = await import('../game/js/sidejob_paneel.js');
const { BIJBAAN_REGELS, bijbaanMetCoop } = await import('../game/js/coopbijbaan.js');
const { samenStatus, WERKT } = await import('../game/js/coopstatus.js');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
let seed = 0.3; const rng = () => (seed = (seed * 9301 + 0.4927) % 1);

for (const id of ['strandpost', 'kermisdraai', 'brugdienst']) {
  const r = BIJBAAN_REGELS[id];
  ok(r && r.actie && r.positie && r.alleenBijHulp && /\{E\}/.test(r.hulp), `${id}: een rol te voet met E, alleen als er iets te helpen is`);
  ok(bijbaanMetCoop(id) && samenStatus('bijbaan', id) === WERKT, `${id}: register werkt`);
}

// strandpost: de regel
const st = R.startRonde('strandpost', 1, rng);
ok(/geen oproep/.test(R.hulpRonde(st, { doelDist: 1 }).tekst), 'strandpost: zonder oproep is er niets te fluiten');
st.s.active = { left: 20 };
ok(/zwemmer/.test(R.hulpRonde(st, { doelDist: 30 }).tekst), 'strandpost: te ver van de zwemmer');
let h = R.hulpRonde(st, { doelDist: 2 });
ok(h.ok && st.s.answered === 1 && st.s.active === null && st.s.hulpTip === R.HULP_FOOI, 'strandpost: fluiten bij de zwemmer beantwoordt de oproep, met een fooi');

// strandpost: de baan, met de oproep als marker
const wereld = () => { const meld = []; return { meld, world: { coopMeld: (slot, t) => meld.push({ slot, t }) } }; };
{
  const { meld, world } = wereld();
  const msgs = [];
  const c = { world, data: { ronde: R.startRonde('strandpost', 1, rng), call: { x: 100, y: 0 } }, vehicle: { x: 0, y: 0 }, msg: (t) => msgs.push(t) };
  c.data.ronde.s.active = { left: 20 };
  ok(P.strandpost.view(c).help === true, 'strandpost: view().help bij een oproep');
  ok(P.strandpost.helperActie(c, { slot: 1, x: 0, y: 0 }) === false && meld.some((m) => m.slot === 1), 'strandpost: van ver weg niet; de gast hoort waarom');
  ok(P.strandpost.helperActie(c, { slot: 1, x: 99, y: 1 }) === true && c.data.call === null, 'strandpost: bij de zwemmer fluit de gast en de marker verdwijnt');
  ok(P.strandpost.view(c).help === false, 'strandpost: daarna niets meer te helpen');
  ok(msgs.some((t) => /fooi/.test(t)), 'strandpost: de eigenaar hoort de fooi');
}

// kermisdraai: de regel en de baan
const ks = R.startRonde('kermisdraai', 1, rng);
ks.s.happy = 0.5;
ok(/attractie/.test(R.hulpRonde(ks, { naast: 40 }).tekst), 'kermis: van ver weg niet');
h = R.hulpRonde(ks, { naast: 3 });
ok(h.ok && ks.s.happy > 0.5 && ks.s.kassaRit === 0, 'kermis: de tweede kassa helpt de rij naar binnen');
ok(/al binnen/.test(R.hulpRonde(ks, { naast: 3 }).tekst), 'kermis: één keer per rit');
ks.s.phase = 'draaien';
ok(/instappen/.test(R.hulpRonde(ks, { naast: 3 }).tekst), 'kermis: alleen bij het instappen');
{
  const { world } = wereld();
  const c = { world, data: { ronde: R.startRonde('kermisdraai', 1, rng), home: { x: 0, y: 0 } }, msg() {} };
  ok(P.kermisdraai.view(c).help === true, 'kermis: view().help bij het instappen');
  ok(P.kermisdraai.helperActie(c, { slot: 2, x: 30, y: 0 }) === false, 'kermis: niet van ver');
  ok(P.kermisdraai.helperActie(c, { slot: 2, x: 4, y: 3 }) === true, 'kermis: bij de post wel');
}

// brugdienst: de regel en de baan
const bs = R.startRonde('brugdienst', 1, rng);
ok(/dicht/.test(R.hulpRonde(bs, { naast: 3 }).tekst), 'brug: bij een dichte brug rijdt het verkeer al');
bs.s.open = true; bs.s.cars = 10; bs.s.klachtT = 6; bs.s.shift = 30;
h = R.hulpRonde(bs, { naast: 3 });
ok(h.ok && bs.s.cars === 6 && bs.s.klachtT === 0, 'brug: de omweg maakt de rij korter en de klacht begint opnieuw');
ok(/net/.test(R.hulpRonde(bs, { naast: 3 }).tekst), 'brug: niet meteen nog eens');
bs.s.shift += R.BRUG_REGEL_S;
ok(R.hulpRonde(bs, { naast: 3 }).ok, 'brug: na de wachttijd weer');
bs.s.shift += R.BRUG_REGEL_S; bs.s.cars = 2;
ok(/geen rij/.test(R.hulpRonde(bs, { naast: 3 }).tekst), 'brug: zonder rij niets te doen');
{
  const { world } = wereld();
  const c = { world, data: { ronde: R.startRonde('brugdienst', 1, rng), home: { x: 0, y: 0 } }, msg() {} };
  c.data.ronde.s.open = true; c.data.ronde.s.cars = 9;
  ok(P.brugdienst.view(c).help === true && P.brugdienst.helperActie(c, { slot: 1, x: 2, y: 2 }) === true, 'brug: de baan neemt de hulp aan');
}

// de fooi telt in het loon en is begrensd
const ts = R.startRonde('kermisdraai', 1, rng);
for (let i = 0; i < 6; i++) { ts.s.kassaRit = -1; ts.s.phase = 'laden'; R.hulpRonde(ts, { naast: 1 }); }
ok(ts.s.hulpTip === R.HULP_FOOI * R.HULP_KEER, 'de fooi stopt na drie hulpjes');
ts.s.rides = ts.s.target;
const metHulp = R.rondeResultaat(ts).tip;
ts.s.hulpTip = 0;
ok(metHulp - R.rondeResultaat(ts).tip === R.HULP_FOOI * R.HULP_KEER, 'de fooi zit in het rondeloon');

console.log(`multiplayer_paneelbanen_test: ${n}/${n} ok`);
