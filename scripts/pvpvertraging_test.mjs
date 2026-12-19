// PvP-interpolatievertraging (#806): is het een echt gevecht (minstens twee
// niet-passieve spelers), dan interpoleert een gast korter.  node scripts/pvpvertraging_test.mjs
import { pvpAanDeGang } from '../game/js/cooppvp.js';
import { INTERP_DELAY, PVP_INTERP_DELAY, interpDelayVoorPvp } from '../game/js/net/interp.js';
import { ClientSession } from '../game/js/net/session.js';
import { createLink, makeRng } from '../game/js/net/memtransport.js';

let fails = 0;
const ok = (c, name, extra) => { if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };

ok(pvpAanDeGang(null) === false && pvpAanDeGang(undefined) === false, 'zonder PvP-stand geen gevecht');
ok(pvpAanDeGang({ actief: {} }) === false, 'niemand actief: geen gevecht');
ok(pvpAanDeGang({ actief: { 0: true } }) === false, 'één actieveling: nog geen gevecht');
ok(pvpAanDeGang({ actief: { 0: true, 1: true } }) === true, 'twee niet-passieve spelers: gevecht');
ok(pvpAanDeGang({ actief: { 0: true, 2: true, 5: true } }) === true, 'drie actievelingen: gevecht');

ok(INTERP_DELAY === 0.12 && PVP_INTERP_DELAY === 0.06, 'de vertragingen zijn 120 en 60 ms');
ok(interpDelayVoorPvp(false) === INTERP_DELAY, 'buiten PvP de gewone 120 ms');
ok(interpDelayVoorPvp(true) === PVP_INTERP_DELAY, 'in PvP de korte 60 ms');

// De koppeling (#1299 punt 13, geen brontekst meer): zetPvpVertraging van coopnet.js zet de vertraging van een gast uit de echte PvP-stand.
const { zetPvpVertraging } = await import('../game/js/coopnet.js');
const gastSessie = {};
const wereld = (pvp, role = 'client', session = gastSessie) => ({ coopNet: { role, session }, coopPvp: pvp });
zetPvpVertraging(wereld({ actief: { 0: true, 1: true } }));
ok(gastSessie.interpDelay === PVP_INTERP_DELAY, 'een gast in een echt gevecht krijgt 60 ms', gastSessie.interpDelay);
zetPvpVertraging(wereld({ actief: { 0: true } }));
ok(gastSessie.interpDelay === INTERP_DELAY, 'weer één actieveling: terug naar 120 ms', gastSessie.interpDelay);
const hostSessie = {}; zetPvpVertraging(wereld({ actief: { 0: true, 1: true } }, 'host', hostSessie));
ok(hostSessie.interpDelay === undefined, 'een host heeft geen interpolatievertraging');
zetPvpVertraging({ coopNet: null }); zetPvpVertraging({ coopNet: { role: 'client' } });
ok(true, 'zonder sessie gebeurt er niets');
// #1298: gedrag in plaats van brontekst: een echte ClientSession geeft zijn interpDelay door aan de snapshotbuffer
const gast = new ClientSession(createLink({ latency: 0 }).b, { info: {}, caps: [] }, makeRng(1));
gast.joined = true; const gezien = []; gast.buf.advance = (dt, delay) => gezien.push(delay);
gast.tick(1 / 30); gast.interpDelay = PVP_INTERP_DELAY; gast.tick(1 / 30); gast.interpDelay = null; gast.tick(1 / 30);
ok(gezien.length === 3 && gezien[0] === INTERP_DELAY && gezien[1] === PVP_INTERP_DELAY && gezien[2] === INTERP_DELAY, 'de gastbuffer gebruikt de vertraging van de sessie, zonder vertraging de gewone', gezien);

console.log(fails ? `${fails} FAIL` : 'pvpvertraging_test ok');
process.exit(fails ? 1 : 0);
