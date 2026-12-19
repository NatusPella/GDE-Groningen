// #1678 en #1685: foto als speldoel, kader met plaatsnaam, filmers, en telefoondiensten.
//   node scripts/fotodoel_test.mjs
const F = await import('../game/js/fotodoel.js');
const P = await import('../game/js/phonediensten.js');
const { afleverPrijs } = await import('../game/js/afleverprijs.js');
let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

// inFoto: camera kijkt naar +x
const cam = { x: 0, y: 0, yaw: 0 };
ok(F.inFoto(cam, { x: 50, y: 0 }), 'recht vooruit staat in beeld');
ok(!F.inFoto(cam, { x: -50, y: 0 }), 'achter de camera telt niet');
ok(F.inFoto(cam, { x: 50, y: 20 }) && !F.inFoto(cam, { x: 50, y: 40 }), 'binnen de beeldhoek (30 graden naar elke kant) wel, erbuiten niet');
ok(!F.inFoto(cam, { x: 3, y: 0 }), 'te dichtbij telt niet');
ok(!F.inFoto(cam, { x: F.FOTO_BEREIK_M + 5, y: 0 }), 'te ver weg telt niet');
ok(!F.inFoto(cam, { x: NaN, y: 0 }) && !F.inFoto(null, { x: 1, y: 1 }) && !F.inFoto({ x: 0, y: 0 }, { x: 50, y: 0 }), 'kapotte invoer is nooit een foto');
ok(F.inFoto({ x: 0, y: 0, yaw: Math.PI / 2 }, { x: 0, y: 60 }) && !F.inFoto({ x: 0, y: 0, yaw: Math.PI / 2 }, { x: 60, y: 0 }), 'de hoek volgt (cos, sin)');
ok(F.inFoto({ ...cam, fov: 120 }, { x: 20, y: 30 }) && !F.inFoto({ ...cam, fov: 30 }, { x: 50, y: 20 }), 'de beeldhoek van de camera telt');
const doelen = [{ id: 'molen', x: 60, y: 5 }, { id: 'kerk', x: -60, y: 0 }, { id: 'toren', x: 80, y: -4 }];
ok(F.gekiektDoelen(cam, doelen).map((d) => d.id).join() === 'molen,toren', 'twee punten in één foto');
ok(F.gekiektDoelen(cam, doelen, ['molen']).map((d) => d.id).join() === 'toren', 'al gekiekt telt niet nog een keer');
// kader
ok(F.kaderRegel({ plaats: 'de Vismarkt', hour: 14.5 }) === 'Groeten uit Grunn - de Vismarkt, 14:30', F.kaderRegel({ plaats: 'de Vismarkt', hour: 14.5 }));
ok(F.kaderRegel({ hour: 9 }) === 'Groeten uit Grunn, 09:00' && !/undefined|null|NaN/.test(F.kaderRegel({ plaats: undefined, hour: NaN })), 'zonder plaats of uur nooit undefined');
ok(/· dag 3/.test(F.kaderRegel({ plaats: 'x', hour: 1, dagLabel: 'dag 3' })), 'met dagLabel');
const km = F.kaderMaat(1920, 1080);
ok(km.rand > 0 && km.onder > km.rand && km.binnenW === 1920 - 2 * km.rand && km.binnenH === 1080 - km.rand - km.onder, 'kader: de foto past binnen de randen', JSON.stringify(km));
ok(F.kaderMaat(0, 0).binnenW >= 1 && F.kaderMaat(1080, 1920).rand === km.rand, 'kader: kapotte maat en staand beeld geven dezelfde rand als liggend');
// filmers
const ped = (x, y, extra = {}) => ({ x, y, state: 'wander', ...extra });
ok(F.filmers([ped(5, 0), ped(10, 0), ped(15, 0), ped(20, 0)], { x: 0, y: 0 }) === 3, 'hooguit drie filmers');
ok(F.filmers([ped(100, 0), ped(5, 0, { isCop: true }), ped(5, 0, { state: 'dead' }), ped(8, 0, { state: 'knockedDown' })], { x: 0, y: 0 }) === 0, 'te ver, agenten en gevelden filmen niet');
ok(F.filmers([ped(5, 0)], null) === 0, 'zonder speler niemand');

// telefoondiensten: auto
const auto = { kind: 'car', afstand: 2000 };
const pa = P.brengPlan(auto, { geld: 500 });
ok(pa.mag && pa.prijs === afleverPrijs(2000) && /je deur/.test(pa.tekst), 'auto: prijs naar afstand, bij je deur', JSON.stringify(pa));
ok(P.brengPlan({ kind: 'car', afstand: 100 }, { geld: 500 }).prijs === 10, 'dichtbij is het minimum');
// boot en heli: een plek in de buurt is nodig
const boot = P.brengPlan({ kind: 'boat', afstand: 2000 }, { geld: 500, afstandPlek: 200 });
ok(boot.mag && boot.prijs === Math.round(afleverPrijs(2000) * 1.5) && /steiger/.test(boot.tekst), 'boot komt bij de steiger en kost meer', JSON.stringify(boot));
ok(!P.brengPlan({ kind: 'boat', afstand: 100 }, { geld: 500, afstandPlek: 5000 }).mag && /steiger/.test(P.brengPlan({ kind: 'boat', afstand: 100 }, { geld: 500 }).reden), 'boot zonder steiger: reden in woorden');
const heli = P.brengPlan({ kind: 'heli', afstand: 3000 }, { geld: 500, afstandPlek: 800 });
ok(heli.mag && heli.prijs === Math.round(60 * 2.5) && /platform/.test(heli.plek), 'heli: platform, duurder', JSON.stringify(heli));
ok(!P.brengPlan({ kind: 'heli', afstand: 3000 }, { geld: 500, afstandPlek: 1000 }).mag, 'platform te ver weg');
ok(P.brengPlan(auto, { geld: 5 }).reden === 'Te weinig geld' && !P.brengPlan(auto, { geld: 5 }).mag, 'te weinig geld');
ok(/Niet nu/.test(P.brengPlan(auto, { geld: 500, bezig: true }).reden), 'niet midden in een missie');
ok(P.brengPlan({ kind: 'car', afstand: 100, lost: true, eigenRisico: 40 }, { geld: 500 }).prijs === 50, 'afgeschreven: plus het eigen risico');
ok(!P.brengPlan(null).mag, 'geen voertuig geen plan');
// taxi laten komen
const t = P.taxiKomtPlan({ afstand: 1100, geld: 100 });
ok(t.mag && t.prijs === 8 && t.wacht === 90, 'taxi: voorrijkosten en wachttijd begrensd', JSON.stringify(t));
ok(P.taxiKomtPlan({ afstand: 50, geld: 100 }).wacht === 8, 'minimale wachttijd');
ok(P.taxiKomtPlan({ afstand: 50, geld: 1 }).reden === 'Te weinig geld', 'taxi: te weinig geld');
ok(/Niet nu/.test(P.taxiKomtPlan({ afstand: 50, geld: 100, bezig: true }).reden), 'taxi: niet midden in een missie');
console.log(`fotodoel_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
