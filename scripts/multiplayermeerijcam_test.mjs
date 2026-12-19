// Test van multiplayermeerijcam.js (F3b, #1474): een gast die meerijdt krijgt het voertuig van de host als camera-voertuig.
//   node scripts/multiplayermeerijcam_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { meerijCamVoertuig, gastStuurVoertuig, isMeerijtip, trekMeerijtipIn, MEERIJTIP_KEY } from '../game/js/multiplayermeerijcam.js';
import { touchContext } from '../game/js/touchlogic.js';
import { meldVoertuig, handleEvent } from '../game/js/coopnet.js';
import { vehicleCamRig } from '../game/js/cammath.js';

const auto = { id: 7, soort: 'bakkie', x: 10, y: 20, angle: 1.2, len: 5.2, wid: 2.0, hoogte: 2.4, snelheid: 6, hoogteZ: 0 };
const gast = (extra = {}) => ({ coopRole: 'client', coopInVoertuig: true, coopZitId: 7, coopHost: { voertuigen: [{ id: 3, soort: 'auto', x: 0, y: 0, angle: 0 }, auto] }, ...extra });

const c = meerijCamVoertuig(gast());
assert.ok(c, 'een gast die meerijdt krijgt een camera-voertuig');
assert.equal(c.x, 10); assert.equal(c.y, 20); assert.equal(c.angle, 1.2); assert.equal(c.speed, 6); assert.equal(c.z, 0);
assert.equal(c.model.len, 5.2);
// de volgcamera staat op de afstand van een voertuig van die maat, niet op loopafstand (scale 1)
assert.ok(vehicleCamRig(c).scale > 1.5, 'de camerabaan groeit met de lengte van het voertuig: ' + JSON.stringify(vehicleCamRig(c)));
assert.equal(vehicleCamRig(null).scale, 1);

// geen camera-voertuig: de host zelf, een gast te voet, een onbekend voertuig, een kapotte positie
assert.equal(meerijCamVoertuig(gast({ coopRole: 'host' })), null, 'de host gebruikt zijn eigen voertuig');
assert.equal(meerijCamVoertuig(gast({ coopInVoertuig: false })), null, 'te voet');
assert.equal(meerijCamVoertuig(gast({ coopZitId: 99 })), null, 'een voertuig dat niet in het snapshot staat');
assert.equal(meerijCamVoertuig(gast({ coopHost: { voertuigen: [{ ...auto, x: NaN }] } })), null, 'geen NaN in de camera');
assert.equal(meerijCamVoertuig(null), null);

// een helikopter vliegt: de camera volgt op zijn hoogte; één object per wereld (geen afval per beeld)
const w = gast({ coopZitId: 9, coopHost: { voertuigen: [{ id: 9, soort: 'heli', x: 1, y: 2, angle: 0, len: 12, wid: 3, hoogte: 3.5, hoogteZ: 40 }] } });
const h1 = meerijCamVoertuig(w), h2 = meerijCamVoertuig(w);
assert.equal(h1.z, 40); assert.ok(h1.isHeli); assert.equal(h1, h2);

// scene3d.js gebruikt het als camVeh (anders draait de camera van de gast om zijn stoel)
const scene = fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8');
assert.match(scene, /const camVeh = player\.inVehicle \|\| world\.trainCam \|\| meerijCamVoertuig\(world\)/);
// prompts.js: geen hoge vijf of kusje als een van beiden bij de host in een voertuig zit
const prompts = fs.readFileSync(new URL('../game/js/prompts.js', import.meta.url), 'utf8');
assert.match(prompts, /!c\.coopVoertuig && !world\.coopInVoertuig/);
// een gast achter het stuur krijgt de rij-indeling en de snelheidsmeter; een passagier niet (testbank rijden4: loopknoppen, geen meter)
const stuur = gast({ coopBestuurder: true, player: { x: 10, y: 20 }, time: 0 });
assert.ok(gastStuurVoertuig(stuur));
assert.equal(gastStuurVoertuig(gast()), null, 'een passagier stuurt niet');
assert.equal(touchContext(stuur, { started: true, menuOpen: false, shiftMode: 'auto' }), 'vehicle');
assert.equal(touchContext(gast({ player: { x: 10, y: 20 }, time: 0 }), { started: true, menuOpen: false, shiftMode: 'auto' }), 'foot');
for (const f of ['gamepad.js', 'hud_panel.js']) assert.match(fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8'), /\|\| gastStuurVoertuig\(w(orld)?\)/, f + ' kijkt naar het voertuig van een gast achter het stuur');
// de tip 'zit in een voertuig, druk op E om mee te rijden' alleen voor wie nog te voet is, niet voor een gast in zijn eigen auto (rijden6)
{
  const hv = { model: { len: 4.4 } }, sent = [];
  const w = { player: { inVehicle: hv }, coopFigures: { 1: { inVeh: { model: {} } }, 2: {} }, coopRoster: [{ slot: 0, naam: 'Bouwer' }] };
  assert.equal(meldVoertuig(w, { hub: { roster: { spelers: [{ slot: 1 }, { slot: 2 }] }, announce: (m, s) => sent.push(s) } }), true);
  assert.deepEqual(sent, [2], 'alleen de gast te voet leest de tip');
}
// E in een voertuig van de host is uitstappen, ook naast een terras, winkel of bankje (rijden8: de gast bleef zonder melding zitten).
// coopgastlokaal.js laadt three van een CDN; net als coopgastlokaal_test.mjs leest deze test de bron.
{
  const bron = fs.readFileSync(new URL('../game/js/coopgastlokaal.js', import.meta.url), 'utf8');
  assert.ok(bron.includes("if (mag('winkel') && tryShopInteract(world)) return true;") && bron.includes("mag('automaat') && tryMachineInteract(world)") && bron.includes("mag('horeca') && tryHorecaInteract(world)"), 'geen winkel of horeca vanuit een voertuig');
  const kort = bron.indexOf('if (zitIn && mag('+"'uitstappen'"+')) {'), act = bron.indexOf("mag('activiteit') && tryActivityInteractGast(world)"), zit = bron.indexOf("const zit = mag('zitplek')");
  assert.ok(kort > 0 && kort < act && kort < zit, 'in een voertuig gaat E naar uitstappen vóór activiteit, uitkijkpunt en bankje');
}
// F3e (#1474): de meerijtip van vóór het instappen bleef staan terwijl de gast zelf reed. Nu een vaste sleutel bij de gast, weg bij instappen.
{
  const TIP = 'Wout zit in een voertuig. Druk bij het voertuig op {E} om mee te rijden.';
  assert.ok(isMeerijtip(TIP) && !isMeerijtip('Wout is door de politie gepakt.') && !isMeerijtip(null));
  const kaarten = [], ingetrokken = [];
  const w = { coopRole: 'client', coopNet: { role: 'client' }, coopInVoertuig: false, time: 0, messages: [],
    addMessage(text, dur, opts = {}) { this.messages.push({ text, key: opts.key || text }); kaarten.push(opts.key || text); },
    cardWithdraw: (k) => { ingetrokken.push(k); return true; } };
  assert.equal(handleEvent(w, { k: 'melding', tekst: TIP }), true);
  assert.deepEqual(kaarten, [MEERIJTIP_KEY], 'de tip komt met de vaste sleutel');
  w.messages.push({ text: 'Iets anders', key: 'Iets anders' });
  assert.equal(trekMeerijtipIn(w), true);
  assert.deepEqual(ingetrokken, [MEERIJTIP_KEY], 'de kaart wordt ingetrokken');
  assert.deepEqual(w.messages.map((m) => m.key), ['Iets anders'], 'alleen de tip gaat weg');
  w.coopInVoertuig = true;
  assert.equal(handleEvent(w, { k: 'melding', tekst: TIP }), true);
  assert.equal(kaarten.length, 1, 'een tip die binnenkomt als de gast al zit, komt niet in beeld');
  // coopnet.js roept het aan op het moment van instappen (meerijden of de eigen auto)
  const net = fs.readFileSync(new URL('../game/js/coopnet.js', import.meta.url), 'utf8');
  assert.match(net, /if \(world\.coopInVoertuig && !zatAl\) trekMeerijtipIn\(world\)/);
  assert.match(fs.readFileSync(new URL('../game/js/hudcards.js', import.meta.url), 'utf8'), /w\.cardWithdraw = \(key\) => withdrawCard\(key\)/);
  assert.equal(trekMeerijtipIn(null), false);
}
console.log('multiplayermeerijcam_test: ok');
