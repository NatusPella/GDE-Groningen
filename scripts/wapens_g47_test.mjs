// G47 (kwaliteitsronde 0.70, besluiten eigenaar 11-12): komische wapens, zeldzame vuurwapens en sneller sterren door schieten.
// Pure wereld, geen DOM: de wapentabel en het protocol (nieuwe sleutels alleen achteraan), wie wat verkoopt (Pang & Zo, de
// jachtwinkel, de garagebox, de snackbar), de prijzen, de dubbelloops (twee schoten, dan herladen, ook bij een gast), de
// meldingen bij een leeg wapen, Beppe die geen zeldzame wapens weggeeft, en de politie: een salvo gezien door de politie is een
// ster, ongezien stapelt het op, één melding per schutter per anderhalve seconde, tot drie sterren, niet in de PvP-arena en niet
// in een missie, en een gast krijgt zijn eigen ster. De plek van de twee winkels op de echte kaart: scripts/wapens_g47_wereld_test.mjs.
//   node scripts/wapens_g47_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const W = await import('../game/js/weapons.js');
const S = await import('../game/js/shops.js');
const D = await import('../game/js/shopdata.js');
const G = await import('../game/js/gunfirerules.js');
const C = await import('../game/js/crime.js');
const A = await import('../game/js/ammorules.js');
const CS = await import('../game/js/coopspeler.js');
const CW = await import('../game/js/coopwapen.js');
const CG = await import('../game/js/coopgast.js');
const M3 = await import('../game/js/models3d_weapons.js');
const read = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n').slice(0, 3).join(' | ')); } };
const wereld = (o = {}) => ({ money: 100000, armor: 0, health: 100, ammo: {}, weapon: 'fists', vehicles: [], pedestrians: [], time: 10, wanted: 0, addMessage() {}, ...o });
const items = (secs) => secs.flatMap((s) => s.items);
const vind = (secs, id) => items(secs).find((x) => x.id === id);
const NIEUW = ['frituurschep', 'revolver', 'karabijn', 'mitrailleur', 'dubbelloops'];
const ZELDZAAM = ['revolver', 'karabijn', 'mitrailleur', 'dubbelloops', 'jachtgeweer'];

t('de nieuwe wapens staan achteraan: de wapencode van Samen spelen blijft voor de oude wapens gelijk', () => {
  const oud = ['fists', 'knuppel', 'hockeystick', 'bezem', 'fietspomp', 'klomp', 'polsstok', 'pistol', 'uzi', 'waterpistool', 'shotgun', 'jachtgeweer', 'carbidbus', 'vuurwerk'];
  assert.deepEqual(W.WEAPON_KEYS.slice(0, oud.length), oud);
  assert.deepEqual(W.WEAPON_KEYS.slice(oud.length), NIEUW);
  for (const k of NIEUW) assert.equal(CS.wapenNaam(CS.wapenCode(k)), k, `${k} heen en terug`);
  for (const k of NIEUW) assert.ok(M3.hasWeaponModel(k), `${k} heeft een model`);
});

t('komische wapens: knuppel, waterpistool en vuurwerk bestonden al, de frituurschep is er nu ook, elk met een eigen klank', () => {
  for (const k of ['knuppel', 'waterpistool', 'vuurwerk', 'frituurschep']) assert.ok(W.WEAPONS[k], k);
  const s = W.WEAPONS.frituurschep;
  assert.equal(s.kind, 'melee'); assert.equal(s.slot, 1); assert.equal(s.sound, 'pan');
  const audio = read('audio.js');
  assert.match(audio, /m === 'pan'/, 'audio.js speelt de pan');
  assert.match(audio.slice(audio.indexOf("m === 'pan'"), audio.indexOf("m === 'pan'") + 900), /fryer_sizzle/, 'met het sissen van de frituur (bestaand geluid)');
  const klanken = new Set(['knuppel', 'frituurschep', 'fietspomp', 'bezem'].map((k) => W.WEAPONS[k].sound));
  assert.equal(klanken.size, 4, 'elk slagwapen klinkt anders');
});

t('elk nieuw vuurwapen heeft een eigen geluid uit bestaande opnames, een eigen terugslag en een eigen flits', () => {
  const audio = read('audio.js');
  const buf = audio.match(/const GUN_BUF = \{([^\n]*)\};/)[1];
  const stem = {};
  for (const m of buf.matchAll(/(\w+): \['(\w+)', (\d+), ([\d.]+)(?:, ([\d.]+))?\]/g)) stem[m[1]] = `${m[2]}|${m[4]}|${m[5] || 1}`;
  for (const k of ['revolver', 'karabijn', 'mitrailleur', 'dubbelloops']) {
    assert.ok(stem[k], `${k} in GUN_BUF`);
    assert.equal(Object.values(stem).filter((v) => v === stem[k]).length, 1, `${k} klinkt als een ander wapen`);
    assert.match(read('combat.js'), new RegExp(`${k}: \\[`), `${k}: terugslag (KICK)`);
    assert.match(read('gunfx3d.js'), new RegExp(`${k}: \\[`), `${k}: flits`);
    assert.match(read('models3d_people.js'), new RegExp(`${k}: \\{ tip`), `${k}: in de hand`);
  }
  const hud = read('hud_panel.js');
  for (const k of NIEUW) { assert.match(hud, new RegExp(`${k}: '[A-Z]+'`), `${k}: naam in de HUD`); assert.match(hud, new RegExp(`${k}: '<`), `${k}: icoon in de HUD`); }
});

t('Pang & Zo houdt het gewone arsenaal; de jachtwinkel verkoopt alleen de legale jachtgeweren, de garagebox de rest', () => {
  const w = wereld();
  const ids = (type) => items(S.weaponSections(w, type)).map((x) => x.id).filter((x) => x.startsWith('w-')).sort();
  const pz = ids('wapens');
  for (const k of ['pistol', 'uzi', 'shotgun', 'knuppel', 'frituurschep', 'waterpistool', 'vuurwerk', 'carbidbus']) assert.ok(pz.includes('w-' + k), `Pang & Zo: ${k}`);
  for (const k of ZELDZAAM) assert.ok(!pz.includes('w-' + k), `Pang & Zo verkoopt geen ${k}`);
  assert.deepEqual(ids('jacht'), ['w-dubbelloops', 'w-jachtgeweer']);
  assert.deepEqual(ids('garagebox'), ['w-karabijn', 'w-mitrailleur', 'w-revolver']);
  assert.ok(D.SHOP_TYPES.jacht && D.SHOP_TYPES.garagebox, 'twee nieuwe winkelsoorten');
  assert.equal(D.SHOP_TYPES.jacht.group, 'shopsWapens'); assert.equal(D.SHOP_TYPES.garagebox.group, 'shopsWapens');
  assert.equal(S.RARE_GUN_SHOPS.length, 2, 'één jachtwinkel en één garagebox: zeldzaam');
  assert.ok(CG.winkelMagVoorGast('jacht') && CG.winkelMagVoorGast('garagebox'), 'een gast koopt er met eigen geld voor zijn eigen bezit (#1560, #1701)');
});

t('zeldzaam en prijzig: elk zeldzaam vuurwapen kost meer dan het duurste gewone, en de garagebox meer dan de jachtwinkel', () => {
  const st = Object.fromEntries(S.WEAPON_STOCK.map((x) => [x.key, x]));
  const gewoon = Math.max(...['pistol', 'uzi', 'shotgun'].map((k) => st[k].gun));
  for (const k of ZELDZAAM) assert.ok(st[k].gun > gewoon, `${k} kost ${st[k].gun}, niet meer dan ${gewoon}`);
  assert.ok(Math.min(st.revolver.gun, st.karabijn.gun, st.mitrailleur.gun) > Math.max(st.jachtgeweer.gun, st.dubbelloops.gun));
  for (const x of S.WEAPON_STOCK) assert.ok(!/\b(uzi|glock|kalashnikov|ak-?47|colt|beretta|remington|browning|smith|walther|heckler|sig sauer|mossberg)\b/i.test(x.label + ' ' + x.desc), `geen echt merk of model: ${x.label}`);
});

t('kopen bij de garagebox: geld eraf, wapen in de hand, patronen erbij met een evenredige prijs', () => {
  const w = wereld({ money: 5000 });
  const it = vind(S.weaponSections(w, 'garagebox'), 'w-revolver');
  assert.equal(it.price, 1100);
  assert.ok(it.buy());
  assert.equal(w.money, 3900); assert.equal(w.ammo.revolver, 18); assert.equal(w.weapon, 'revolver');
  const bij = vind(S.weaponSections(w, 'garagebox'), 'w-revolver');
  assert.match(bij.label, /erbij/); assert.equal(bij.price, 45);
});

t('de garagebox blijft dicht voor wie sterren heeft; zonder sterren gaat hij open', () => {
  const box = { type: 'garagebox', name: 'Box 13 Selwerd' };
  assert.ok(S.boxShut(wereld({ wanted: 1 }), box));
  assert.ok(!S.boxShut(wereld({ wanted: 0 }), box));
  assert.ok(!S.boxShut(wereld({ wanted: 2 }), { type: 'jacht' }), 'de jachtwinkel volgt de gewone regel');
  assert.match(S.BOX_SHUT('Box 13 Selwerd'), /dicht zolang de politie je zoekt/);
});

t('de snackbar verkoopt de frituurschep, behalve aan een gast in het spel van een ander', () => {
  const w = wereld();
  const secs = S.snackScoopSections(w);
  assert.ok(vind(secs, 'w-frituurschep'), 'achter de toonbank');
  assert.ok(vind(secs, 'w-frituurschep').buy());
  assert.equal(w.ammo.frituurschep, 1);
  assert.deepEqual(S.snackScoopSections(wereld({ coopRole: 'client' })), []);
});

t('de dubbelloops: twee snelle schoten, dan herladen; per wapen geteld; ook de klok van een gast', () => {
  const st = {};
  const reeks = [1, 2, 3, 4].map(() => W.shotCooldown(st, 'dubbelloops'));
  assert.deepEqual(reeks, [0.3, 1.8, 0.3, 1.8]);
  assert.equal(W.shotCooldown(st, 'pistol'), W.WEAPONS.pistol.cooldown, 'een gewoon wapen houdt zijn cooldown');
  const klok = { timer: 0 };
  const a = CW.stapAanvalKlok(klok, 0.016, true, 'dubbelloops', 10);
  assert.ok(a.schiet); assert.equal(klok.timer, 0.3);
  const b = CW.stapAanvalKlok(klok, 0.31, true, 'dubbelloops', a.n);
  assert.ok(b.schiet); assert.equal(klok.timer, 1.8);
  assert.match(read('combat.js'), /fireTimer = shotCooldown\(world, world\.weapon\)/);
});

t('een leeg wapen noemt de winkel waar de patronen liggen', () => {
  assert.equal(A.slotMessage(2, true, true), 'Dit wapen is leeg. Munitie koop je bij Pang & Zo');
  assert.equal(A.slotMessage(2, true, true, S.weaponShopChain('revolver')), 'Dit wapen is leeg. Munitie koop je bij Box 13');
  assert.equal(S.weaponShopChain('jachtgeweer'), 'Wildwissel');
  assert.equal(S.weaponShopChain('pistol'), 'Pang & Zo');
});

t('het verhaal telt een zeldzaam vuurwapen als wapen (eis "weapon")', () => {
  const R = read('missionrequirements.js');
  for (const k of ZELDZAAM) assert.match(R.slice(R.indexOf('weapon: {'), R.indexOf('weapon: {') + 300), new RegExp(`'${k}'`));
  assert.match(read('storyshop.js'), /'mitrailleur'/);
});

t('Beppe vult aan maar geeft geen zeldzaam wapen weg', () => {
  const src = read('beppe_garden.js');
  const f = src.slice(src.indexOf('function giveAllWeapons'), src.indexOf('function giveAllWeapons') + 700);
  assert.match(f, /weaponShop\(s\.key\) !== 'wapens' && !Number\.isFinite\(w\.ammo\[s\.key\]\)\) continue/);
});

// ---- de politie (gunfirerules.js en crime.js)
const politie = (o = {}) => wereld({ wanted: 0, vehicles: [], pedestrians: [], player: { x: 0, y: 0 }, ...o });
t('schieten waar de politie bij is: meteen een ster, met de reden op de kaart', () => {
  const w = politie(); const meld = [];
  w.addMessage = (x) => meld.push(x);
  C.reportCrime(w, 'gunfire', { seen: true, severity: G.gunfireSeverity(W.WEAPONS.pistol), maxStars: G.GUNFIRE.maxStars });
  assert.equal(w.wanted, 1);
  assert.ok(meld.some((x) => /geschoten/.test(x)), meld.join(' | '));
});
t('ongezien stapelt het op: één salvo is nog geen ster', () => {
  const w = politie();
  C.reportCrime(w, 'gunfire', { seen: false, severity: G.gunfireSeverity(W.WEAPONS.pistol), maxStars: 3 });
  assert.equal(w.wanted, 0);
  assert.ok(w.crimeHeat.heat >= 70 && w.crimeHeat.heat < C.RAMPAGE_HEAT);
});
t('schieten alleen brengt je hooguit tot drie sterren', () => {
  const w = politie({ wanted: 3 });
  for (let i = 0; i < 5; i++) { w.time += 2; C.reportCrime(w, 'gunfire', { seen: true, severity: 70, maxStars: 3 }); }
  assert.equal(w.wanted, 3);
  const w2 = politie({ wanted: 1 });
  for (let i = 0; i < 6; i++) { w2.time += 1.6; C.reportCrime(w2, 'gunfire', { seen: true, severity: 70, maxStars: 3 }); }
  assert.equal(w2.wanted, 3, 'gezien schieten loopt op tot drie');
});
t('één melding per schutter per anderhalve seconde; elke schutter zijn eigen klok', () => {
  const last = {};
  assert.ok(G.gunfireDue(last, 0, 10));
  assert.ok(!G.gunfireDue(last, 0, 10.5));
  assert.ok(G.gunfireDue(last, 2, 10.5), 'een gast telt los');
  assert.ok(G.gunfireDue(last, 0, 11.6));
  assert.ok(G.gunfireDue(last, 0, 3), 'een klok die terugspringt telt meteen');
});
t('alleen echte vuurwapens; niet in de PvP-arena, niet in een missie; zwaardere wapens tellen zwaarder', () => {
  for (const k of ['knuppel', 'frituurschep', 'waterpistool', 'vuurwerk', 'carbidbus']) assert.ok(!G.gunfireCounts({}, W.WEAPONS[k]), k);
  assert.ok(G.gunfireCounts({}, W.WEAPONS.revolver));
  assert.ok(!G.gunfireCounts({ pvpArena: {} }, W.WEAPONS.pistol), 'PvP blijft zoals het is');
  assert.ok(!G.gunfireCounts({}, W.WEAPONS.pistol, { inMission: true }));
  assert.ok(G.gunfireSeverity(W.WEAPONS.mitrailleur) > G.gunfireSeverity(W.WEAPONS.karabijn));
  assert.ok(G.gunfireSeverity(W.WEAPONS.karabijn) > G.gunfireSeverity(W.WEAPONS.pistol));
  // de oude weg, het telefoontje van een getuige, blijft bestaan naast de nieuwe
  assert.match(read('pedestrians.js'), /kind: 'shot', x: player\.x, y: player\.y, r: 42, crime: true/);
});
t('Samen spelen: het salvo van een gast telt voor zijn eigen gezocht-niveau, niet voor dat van de host', () => {
  const w = politie();
  C.reportCrime(w, 'gunfire', { dader: 2, seen: true, severity: 70, maxStars: 3 });
  assert.equal(w.wanted, 0, 'de host blijft schoon');
  assert.ok(w.coopHeat && w.coopHeat[2] && w.coopHeat[2].heat > 0, 'de warmte staat bij de gast');
  assert.match(read('combat.js'), /reportGunfire\(world, weapon, ctx \? ctx\.dader \| 0 : 0\)/);
});

console.log(`wapens_g47_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
