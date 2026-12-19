// De live bussen op de kaart (#922): de echte busposities zijn de USP, dus ze
// staan met hun dienst en lijn op de minikaart en de grote kaart, met een eigen
// icoon en label. Alleen bussen met een liveId horen hier; een gekaapte of
// losgeraakte bus is een gewone spelbus en verdwijnt uit deze laag.
// Puur: leest de bron uit buspop.js en tekent met canvas, geen THREE en geen DOM.
// Samen spelen (#922): een gast vraagt niets op; zijn kaart toont de bussen van de host (de voertuigen uit de snapshot plus het
// stukje MISC_BUSSEN met lijn, richting en live of rooster; multiplayerbussen.js), dus dezelfde Live- en Rooster-bussen als de host.
import { getLiveBussen, getBusLines } from './vehicle/buspop.js';
import { isGast } from './players.js';
import { standBussen } from './coopextra.js';
import { gastBussen } from './multiplayerbussen.js';
import { getSettings } from './settings.js';
import { bronStand, busLabel, SOORT } from './busbron.js';
import { hoofdspeler } from './players.js';

export const LIVE_BUS_ZOOM = 40; // m: dichterbij dan dit staat de bus vol in beeld

// De stand van de bron nu (Live, Rooster of uit), uit de bron zelf en de instelling. Elke fout geeft Rooster, nooit een uitzondering.
export function busBronNu(nu = Date.now()) {
  const bron = getLiveBussen();
  let instelling = true;
  try { instelling = getSettings().liveBussen !== false; } catch (e) { /* standaard aan */ }
  let stand = null;
  try { stand = bron && typeof bron.stand === 'function' ? bron.stand() : null; } catch (e) { stand = null; }
  // een bron zonder stand() (een test of een oudere bron) telt als live zolang hij bussen levert
  if (bron && !stand) stand = { aan: true, laatsteOk: nu, aantal: 1 };
  return bronStand({ instelling, stand, nu });
}

// De live bussen in de buurt van de speler, als markers voor de kaarten: lijn, richting en hoe oud de positie is.
// { x, y, angle, line, ref, label, sub, soort: 'live' }
export function liveBusMarks(player, max = 4, reach = 900, world = null) {
  if (world && isGast(world)) return gastMarks(world, player, true, max, reach);
  const bron = getLiveBussen();
  if (!bron || !player) return [];
  let list = [];
  try { list = bron.kandidaten(player.x, player.y, 0, reach, max) || []; } catch (e) { return []; }
  const st = busBronNu();
  return list.map((b) => {
    const line = b.line || {};
    const t = busLabel(line, b.dir, SOORT.live, st.soort === SOORT.live ? st.leeftijdS : null);
    return { x: b.x, y: b.y, angle: b.angle, line: t.label, ref: line.ref || '', label: t.label, sub: t.sub, soort: SOORT.live };
  });
}

// De terugval, duidelijk gemarkeerd: alleen als er GEEN live gegevens zijn (uit, niet bereikbaar, te oud of geen bussen) tonen we de bussen van het spel zelf als
// 'Rooster'. Met live gegevens staan er op de kaart alleen echte bussen, geen verzonnen erbij (#922). Een bus die de speler bestuurt hoort er niet bij.
export function roosterBusMarks(world, max = 3, reach = 700) {
  if (world && isGast(world)) return gastMarks(world, hoofdspeler(world), false, max, reach);
  if (!world || !world.vehicles) return [];
  if (busBronNu().soort === SOORT.live) return [];
  const p = hoofdspeler(world) || {};
  const uit = [];
  for (const v of world.vehicles) {
    if (!v.isBus || !v.busRun || v.wrecked || v.driver === 'player' || v.liveId != null || v.gekaapt) continue;
    const d = Math.hypot(v.x - p.x, v.y - p.y);
    if (d > reach) continue;
    const line = v.busRun.line || {};
    const t = busLabel(line, v.busRun.dir, SOORT.rooster);
    uit.push({ d, x: v.x, y: v.y, angle: v.angle, line: t.label, ref: line.ref || '', label: t.label, sub: t.sub, soort: SOORT.rooster });
  }
  return uit.sort((a, b) => a.d - b.d).slice(0, max);
}

// Een gekaapte live bus (#1493): hij is los van de echte bus en rijdt zijn eigen dienst, maar blijft met zijn lijn op de kaart staan,
// duidelijk als 'Gekaapte bus' (niet als Rooster en niet als Live), zodat je hem terugvindt als je uitstapt. De bus waar je zelf in zit
// hoort er niet bij (dat is jouw stip). Een gast ziet de gekaapte bus van de host als een gewone voertuigstip (de snapshot kent de vlag niet).
export function gekaapteBusMarks(world, max = 3, reach = 900) {
  if (!world || !world.vehicles || isGast(world)) return [];
  const p = hoofdspeler(world) || {};
  const uit = [];
  for (const v of world.vehicles) {
    if (!v.isBus || !v.gekaapt || !v.busRun || v.wrecked || v.driver === 'player') continue;
    const d = Math.hypot(v.x - p.x, v.y - p.y);
    if (d > reach) continue;
    const line = v.busRun.line || {};
    const t = busLabel(line, v.busRun.dir, SOORT.gekaapt);
    uit.push({ d, x: v.x, y: v.y, angle: v.angle, line: t.label, ref: line.ref || '', label: t.label, sub: t.sub, soort: SOORT.gekaapt });
  }
  return uit.sort((a, b) => a.d - b.d).slice(0, max);
}

// De kaart van een gast: de bussen van de host. Live: de live bussen; anders (rooster) alleen als de host geen enkele live bus heeft.
function gastMarks(world, player, live, max, reach) {
  if (!player) return [];
  let lijst = [];
  try { lijst = gastBussen(world.coopHost && world.coopHost.voertuigen, standBussen(world.coopExtra, world.time), getBusLines(), player.x, player.y, reach); } catch (e) { return []; }
  if (!live && lijst.some((b) => b.live)) return [];
  return lijst.filter((b) => b.live === live).slice(0, max).map((b) => {
    const soort = live ? SOORT.live : SOORT.rooster;
    const t = busLabel(b.line, b.dir, soort, live ? b.leeftijd : null);
    return { x: b.x, y: b.y, angle: b.angle, line: t.label, ref: b.line.ref || '', label: t.label, sub: t.sub, soort };
  });
}

// Het icoon: een groene bus met een cream raamband en een rode live-stip.
// Zelfde maat als de andere kaarticonen (ongeveer 10 eenheden breed).
// rooster: dezelfde bus, zonder rode live-stip en met een klokje (de bus rijdt de dienstregeling, geen echte positie)
export function drawLiveBusMapIcon(ctx, s, t = 0, rooster = false, gekaapt = false) {
  ctx.save();
  ctx.lineJoin = 'round';
  // de bak
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(-5 * s, -4.4 * s, 10 * s, 8.8 * s, 2.2 * s) : ctx.rect(-5 * s, -4.4 * s, 10 * s, 8.8 * s);
  ctx.fillStyle = gekaapt ? '#a67c3a' : rooster ? '#6b8f7b' : '#1e9e56';
  ctx.fill();
  ctx.lineWidth = Math.max(1, 1.1 * s);
  ctx.strokeStyle = '#0c140e';
  ctx.stroke();
  // ramen
  ctx.fillStyle = '#f0ede4';
  for (let i = 0; i < 3; i++) ctx.fillRect((-3.4 + i * 2.6) * s, -2.8 * s, 1.7 * s, 2.4 * s);
  // wielen
  ctx.fillStyle = '#1b1d22';
  ctx.beginPath(); ctx.arc(-2.6 * s, 4.6 * s, 1.2 * s, 0, Math.PI * 2); ctx.arc(2.6 * s, 4.6 * s, 1.2 * s, 0, Math.PI * 2); ctx.fill();
  if (gekaapt) {
    // gekaapt: een oranje stip met een uitroepteken, geen klokje en geen live-stip
    ctx.beginPath(); ctx.arc(4.4 * s, -4.4 * s, 2.3 * s, 0, Math.PI * 2);
    ctx.fillStyle = '#e8892b'; ctx.fill(); ctx.lineWidth = Math.max(0.8, 0.7 * s); ctx.strokeStyle = '#0c140e'; ctx.stroke();
    ctx.fillStyle = '#0c140e'; ctx.fillRect(4.1 * s, -5.8 * s, 0.7 * s, 1.7 * s); ctx.fillRect(4.1 * s, -3.7 * s, 0.7 * s, 0.7 * s);
    ctx.restore();
    return;
  }
  if (rooster) {
    ctx.beginPath(); ctx.arc(4.4 * s, -4.4 * s, 2.1 * s, 0, Math.PI * 2);
    ctx.fillStyle = '#f0ede4'; ctx.fill(); ctx.lineWidth = Math.max(0.8, 0.7 * s); ctx.strokeStyle = '#0c140e'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4.4 * s, -5.6 * s); ctx.lineTo(4.4 * s, -4.4 * s); ctx.lineTo(5.3 * s, -3.9 * s); ctx.stroke();
    ctx.restore();
    return;
  }
  // live-stip, rustig knipperend zodat hij opvalt zonder te schreeuwen
  const aan = 0.65 + 0.35 * Math.sin((Number.isFinite(t) ? t : 0) * 2.6);
  ctx.globalAlpha = aan;
  ctx.beginPath(); ctx.arc(4.6 * s, -4.6 * s, 1.9 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#d93f3f';
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}
