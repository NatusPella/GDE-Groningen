// Samen spelen, besluit eigenaar 13-12: geen hostrechten behalve kicken. Een gast koopt voertuigen voor zijn eigen collectie
// (eigen geld, eigen garage) en tunet ze in een werkplaats; de wereld van de host verandert er niet van.
//   node scripts/coop_gast_voertuigen_test.mjs   (eenmalig: cd desktop && npm run stage)
import './node3d.mjs';
import fs from 'node:fs';
const S = await import('../game/js/shops.js');
const G = await import('../game/js/coopgast.js');
const read = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };

for (const t of ['wapens', 'auto', 'fietsen', 'boot', 'heli', 'tuning', 'fietsenmaker']) ok(G.winkelMagVoorGast(t), 'een gast mag in winkel ' + t);
for (const t of ['pand', 'jacht', 'garagebox']) ok(G.winkelMagVoorGast(t), 'een gast mag in winkel ' + t + ' (#1560)');
{
  // het pand koopt van een gast wapens en vest uit zijn eigen zakken, maar nooit een gejatte bak die in zijn beeld van de wereld van de host staat
  const bak = { id: 7, x: 0, y: 0, stolenByPlayer: true, model: {}, playerOwned: false };
  const wereld = (rol) => ({ coopRole: rol, money: 0, armor: 0, ammo: { pistol: 20 }, weapon: 'fists', vehicles: [bak], addMessage() {}, time: 5 });
  const ids = (w) => S.pandSections(w, { x: 0, y: 0 }).flatMap((s) => s.items).map((x) => x.id);
  ok(ids(wereld('client')).includes('s-pistol'), 'een gast verkoopt zijn eigen pistool');
  ok(!ids(wereld('client')).some((i) => i.startsWith('s-v')), 'een gast verkoopt geen voertuig van de wereld van de host');
  ok(ids(wereld('host')).includes('s-v7'), 'wie het spel opende verkoopt zijn gejatte bak nog wel');
}
ok(!G.winkelMagVoorGast('bank'), 'een winkel buiten de lijst blijft eigen spel'); // #1560: wapens koopt een gast nu voor zijn eigen bezit

const meldingen = [];
const gast = { coopRole: 'client', money: 5000, vehicles: [], addMessage: (t) => meldingen.push(t), time: 0, stats: {} };
const voor = S.getOwnedEntries().length;
const sec = S.vehicleSections(gast, 'auto', { x: 0, y: 0, id: 'dealer' });
const item = sec.flatMap((s) => s.items).find((i) => i.id === 'v-laadbak');
ok(!!item, 'de pick-up staat bij de dealer');
const prijs = 1900;
const antwoord = item.buy();
ok(typeof antwoord === 'string' && /garage/.test(antwoord) && /bezorg/i.test(antwoord), 'de gast hoort dat hij in zijn garage staat', String(antwoord));
ok(S.getOwnedEntries().length === voor + 1, 'de collectie van de gast groeit');
ok(gast.vehicles.length === 0, 'er komt niets in de wereld te staan');
ok(gast.money === 5000 - prijs, 'eigen geld betaalt', String(gast.money));
const o = S.getOwnedEntries().find((x) => x.key === 'laadbak');
ok(o && o.v === null, 'het voertuig is opgeslagen, niet gespawnd');

// een boot van een gast: de tweeling is te tunen zonder water of steiger
{
  gast.player = { x: 10, y: 10, angle: 0 };
  const boot = S.vehicleSections(gast, 'boot', { x: 0, y: 0, id: 'steiger' }).flatMap((s) => s.items).find((i) => i.id === 'v-sloep');
  ok(!!boot, 'de sloep staat bij de bootverhuurder');
  boot.buy();
  let tw = [];
  try { tw = S.gastTweelingen(gast, { x: 0, y: 0 }, 'boat'); } catch (e) { ok(false, 'boottweeling bouwen', String(e && e.message)); }
  ok(tw.length === 1 && tw[0].isBoat && tw[0].playerOwned, 'de gast krijgt een boottweeling');
  ok(tw.length === 1 && S.ownedOf(tw[0]) && S.ownedOf(tw[0]).key === 'sloep', 'de tweeling hoort bij zijn bezit (tuning en onderdelen worden bewaard)');
  ok(gast.vehicles.length === 0, 'de tweeling staat niet in de wereld');
}

// dezelfde regel in de code: geen client-blokkade meer op de werkplaats en de pimp-werkplaats
const bron = read('shops.js');
ok(!/samen spelen: voertuigen en tuning alleen in je eigen spel/.test(bron), 'shops.js blokkeert de werkplaats niet meer voor een gast');
ok(/gastTweelingen/.test(bron) && /twin/.test(read('tuningbind.js')), 'de gast tunet een tweeling uit zijn eigen collectie');
ok(!/lk && w\.coopRole !== 'client'/.test(read('garages.js')), 'het loket is ook voor een gast');

console.log(`coop_gast_voertuigen_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
