// De eierballen van de stad als verzamelobjecten met een verhaal (G49, cityfinds.js): per wijk 3 tot 5, elk met een titel en een
// kort verhaaltje, dertig in totaal; een save houdt zijn vondsten (dezelfde ids als voor G49); de wijk vol maken telt voor de
// beloningen van G38 (collectrewards.js). Met de gebouwde wereld (game/world) ook: elk anker bestaat op de echte kaart, elke
// eierbal ligt in de stad op een open plek, en geen twee liggen op elkaar.
//   node scripts/cityfinds_test.mjs
import './node3d.mjs';
const C = await import('../game/js/cityfinds.js');
const { EIERBAL_TOTAL } = await import('../game/js/achievements.js');
const R = await import('../game/js/collectrewards.js');
let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${m}${info !== '' ? ' (' + info + ')' : ''}`); } };

ok(C.CITY_EGGS.length === EIERBAL_TOTAL, 'dertig eierballen, zoals de prestaties tellen', C.CITY_EGGS.length);
for (const w of C.STADSDELEN) {
  const k = C.eggsOfWijk(w).length;
  ok(k >= 3 && k <= 5, `wijk ${w}: 3 tot 5 eierballen`, k);
}
ok(C.CITY_EGGS.every((e) => C.STADSDELEN.includes(e.wijk)), 'elke eierbal hoort bij een van de wijken');
const ids = C.CITY_EGGS.map((e) => C.eggId(e.key));
ok(new Set(ids).size === ids.length, 'geen twee eierballen met dezelfde id');
ok(new Set(C.CITY_EGGS.map((e) => e.at)).size === C.CITY_EGGS.length, 'geen twee eierballen op hetzelfde anker');
ok(new Set(C.CITY_EGGS.map((e) => e.title)).size === C.CITY_EGGS.length, 'elke eierbal heeft zijn eigen titel');
for (const e of C.CITY_EGGS) {
  ok(e.title && e.title.length <= 28, 'een korte titel', e.title);
  ok(e.text && e.text.length >= 30 && e.text.length <= 140, 'een kort verhaaltje (30 tot 140 tekens)', `${e.text.length}: ${e.text}`);
  ok(!/[—–]|!{2}/.test(e.text + e.title), 'geen gedachtestreep of dubbel uitroepteken', e.title);
  ok(/^[lw]:/.test(e.key) && /^[lw]:/.test(e.at), 'anker is een herkenningspunt of buurt', e.key);
}

// --- de ids van voor G49 (achievementtracker.js eggSpots: alle herkenningspunten en elke vierde buurt) ---
const OUDE_SLEUTELS = ['l:Martinitoren', 'l:Martinikerk', 'l:Grote Markt', 'l:Vismarkt', 'l:Der Aa-kerk', 'l:Forum Groningen', 'l:Groninger Museum', 'l:Hoofdstation Groningen', 'l:Prinsentuin', 'l:Academiegebouw', 'l:Goudkantoor', 'l:Noorderplantsoen', 'l:Winkelcentrum Paddepoel', 'l:Euroborg', 'l:Kardinge', 'l:Suikerfabriek', 'l:Eemshaven', 'l:Vesting Bourtange', 'l:Bouwpakhuis', 'w:Bernoullipleinbuurt', 'w:Schuitenschuiverskwartier', 'w:Westerhaven', 'w:Damsterkwartier', 'w:De Meeuwen', 'w:Zeeheldenbuurt', 'w:Martini Trade Park', 'w:Florabuurt', 'w:Het Blauwe Dorp', 'w:De Hoogte', 'w:Oranjewijk'];
const oudHash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const oudeIds = new Set(OUDE_SLEUTELS.map((k) => 'e' + (oudHash(k) % 100000).toString(36)));
ok(ids.every((id) => oudeIds.has(id)) && oudeIds.size === ids.length, 'een save houdt zijn eierballen: elke id is een id van voor G49');
const verhuisd = C.CITY_EGGS.filter((e) => e.at !== e.key);
ok(verhuisd.length === 2 && verhuisd.every((e) => e.at.startsWith('w:')), 'alleen de twee eierballen van ver buiten de stad (Eemshaven, Bourtange) liggen nu in een stadswijk', verhuisd.map((e) => e.key).join(', '));

// --- stand per wijk en de kaart ---
const wijk0 = C.STADSDELEN[0], eggs0 = C.eggsOfWijk(wijk0).map((e) => C.eggId(e.key));
ok(C.wijkenVol([]) === 0 && C.wijkenVol(new Set(ids)) === C.STADSDELEN.length, 'geen vondsten geen volle wijk, alles is acht');
ok(C.wijkenVol(eggs0) === 1, 'één wijk helemaal gevonden');
ok(C.wijkenVol(eggs0.slice(1)) === 0, 'één eierbal mist: de wijk is niet vol');
ok(C.wijkenVol([...eggs0, 'onbekend', 'eoud']) === 1, 'een onbekende id in een oude save telt niet mee');
let card = C.eggCard(eggs0[0], [eggs0[0]], { pay: 10 });
ok(card.kicker.includes('1/30') && card.kicker.includes(`${wijk0} 1/${eggs0.length}`), 'de kaart zegt hoeveel in totaal en in de wijk', card.kicker);
ok(card.title === C.EGG_BY_ID.get(eggs0[0]).title && card.body.startsWith(C.EGG_BY_ID.get(eggs0[0]).text) && card.body.endsWith('(+€10)'), 'titel, verhaaltje en beloning', card.body);
ok(!card.wijkVol, 'eerste van de wijk: nog niet vol');
card = C.eggCard(eggs0[eggs0.length - 1], eggs0);
ok(card.wijkVol && card.body.includes(`Alle eierballen van ${wijk0} gevonden.`), 'de laatste van een wijk zegt dat de wijk vol is', card.body);
ok(C.eggCard('onbekend', ['onbekend']).title === 'Eierbal gevonden', 'een id zonder tabelregel geeft toch een kaart');

// --- G38: de beloningen ---
const have = (found) => ({ geheimen: new Set(), eierballen: found.length, eierbalwijken: C.wijkenVol(found) });
const ew = R.REWARDS.filter((r) => r.source === 'eierbalwijken');
ok(ew.length >= 3, 'de volle wijken hebben eigen beloningen', ew.length);
ok(!R.earnedIds(have(eggs0)).some((id) => id.startsWith('ew-')), 'één volle wijk: nog geen wijkbeloning');
ok(R.earnedIds(have(ids)).filter((id) => id.startsWith('ew-')).length === ew.length, 'alle wijken vol: alle wijkbeloningen');
for (const r of ew) if (r.kind === 'souvenir') ok(!!R.SOUVENIRS[r.souvenir], 'het souvenir bestaat', r.souvenir);

// --- op de echte kaart ---
const { loadGameWorld } = await import('./worldload.mjs');
const T = await loadGameWorld();
if (!T) console.log('SKIP de kaartcontroles: geen game/world');
else {
  const map = T.world, meta = map.meta || {};
  const ankers = C.CITY_EGGS.map((e) => [e, C.eggAnchor(e, meta)]);
  for (const [e, a] of ankers) ok(!!a, 'het anker staat op de kaart', e.at);
  // ligt in de stad: binnen 3,5 km van de Martinitoren
  for (const [e, a] of ankers) if (a) ok(Math.hypot(a.x - 214, a.y - 10) < 3600, 'in de stad, niet ver erbuiten', `${e.at} ${Math.round(a.x)},${Math.round(a.y)}`);
  // per wijk dicht bij elkaar: elke eierbal binnen 2,2 km van het midden van zijn wijk
  for (const w of C.STADSDELEN) {
    const p = ankers.filter(([e, a]) => a && e.wijk === w).map(([, a]) => a);
    const mx = p.reduce((s, a) => s + a.x, 0) / p.length, my = p.reduce((s, a) => s + a.y, 0) / p.length;
    for (const a of p) ok(Math.hypot(a.x - mx, a.y - my) < 2200, `wijk ${w} ligt bij elkaar`, Math.round(Math.hypot(a.x - mx, a.y - my)));
  }
}

console.log(fails ? `${fails} van ${n} mislukt` : `cityfinds_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
