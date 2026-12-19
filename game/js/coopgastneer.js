// Samen spelen: een gast kan neergaan en staat fatsoenlijk weer op (kwaliteitsronde 0.70, S13; was S3 taak 4).
// Het lichaam van een gast is van wie het spel opende (de host), zijn gezondheid is van hemzelf (#434). Daarom:
//  - de host merkt de klap (een politiekogel, de trein, en nu ook een auto die hem aanrijdt) en stuurt de schade als bericht;
//  - de gast trekt het af van zijn eigen gezondheid. Op 0 gaat hij neer en zegt hij dat tegen de host ('neer');
//  - de host legt zijn lichaam neer (iedereen ziet het via de momentopname), zet na NEER_S seconden het lichaam bij de groep
//    en zegt 'opgestaan' met het oude sterrenniveau van die gast;
//  - de gast betaalt bij sterren dezelfde boete als de host (economy.js deathFine, S1 #1475), in zijn eigen spel; zonder sterren
//    de rekening van de dokter, net als de ziekenhuisrekening van de host (G40, besluit eigenaar 11-12). Dood door een medespeler
//    (PvP) loopt via multiplayerpvpwereld.js en kost niets.
// Vallen en verdrinken: het lichaam van een gast loopt altijd op de grond en komt niet in het water (companion.js moveFigure);
// in de mand, de heli of het vliegtuig stapt hij alleen aan de grond uit (coopgast.js kanUitstappen). Die paden bestaan voor een
// gast dus niet. Zakt zijn voertuig weg, dan zet de host hem op het droge (coopnet.js wachtFiguren).
// Tijdens een missie (G41, besluit eigenaar 11-12) kost neergaan of opgepakt worden ook een gast niets: de host weet of de gast
// deelnemer is van een missiegroep (coopmissie.js) en zet dan m: 1 in 'opgestaan' en 'gepakt'; de gast rekent met missionFailFine.
// Oude spelers: een oude host kent 'neer' niet; dan staat de gast na TERUGVAL_S vanzelf weer op, zonder boete. Een oude host stuurt
// geen m: dan betaalt de gast zoals voorheen.
import { deathFine, bustFineIn, NEER_MELDING } from './economy.js';
import { missionFailFine } from './missioncheckpoint.js';
import { scaleFine } from './difficulty.js';
import { noteMoney } from './finance.js';
import { devWarn } from './devwarn.js';
import { pasGepaktToe } from './gepaktinzet.js'; // #1597: de buit en de bekendheid van de gast zelf

export const NEER_S = 4;              // s dat een neergegane gast ligt voor hij bij de groep opstaat
export const TERUGVAL_S = 10;         // s: hoort de gast niets van de host, dan staat hij zelf op (oude host)
export const AANRIJ_SNELHEID = 5.5;   // m/s: zo hard moet een auto op je af komen om je om te rijden (player.js KNOCKDOWN_CLOSING)
export const AANRIJ_PAUZE_S = 1;      // s tussen twee klappen van het verkeer op dezelfde gast
const LICHAAM_R = 0.35;

export const NEER_TEKST = {
  host: (naam) => `${naam} is neergegaan.`,
  op: 'Je staat weer op bij de groep.',
  boete: (euro) => `Je staat weer op bij de groep. Boete (gezocht): €${euro.toLocaleString('nl-NL')}.`,
  rekening: (euro) => `Je staat weer op bij de groep. Rekening van de dokter: €${euro.toLocaleString('nl-NL')}.`,
  missie: 'Je staat weer op bij de groep. Tijdens een missie kost dat niets.',
};
export const GEPAKT_TEKST = {
  boete: (euro) => `Gepakt door de politie. Boete: €${euro.toLocaleString('nl-NL')}.`,
  missie: 'Gepakt door de politie. Tijdens een missie kost dat niets.',
};

// Is deze groep (coopmissie.js groepVan) een missie? Alleen dan geldt "geen kosten" (een bijbaan of activiteit niet, net als bij de host).
export const missieGroep = (g) => !!g && (g.activiteit || 'missie') === 'missie';

// De schade van een auto die op een lopende gast af komt (zelfde formule als player.js knockedByVehicle).
export const aanrijSchade = (closing) => (closing > AANRIJ_SNELHEID ? Math.round((closing - 4) * 3) : 0);

// Een cirkel uit de rompvorm van een voertuig duwen (een capsule over de lengte, zoals vehicle.js pushCircleOutOfVehicle).
// Eigen kopie zodat dit bestand vehicle.js niet nodig heeft. Geeft { x, y, nx, ny } of null.
export function duwUitVoertuig(x, y, r, v) {
  const hl = Number.isFinite(v.halfLen) ? v.halfLen : 2.2, hw = Number.isFinite(v.halfWid) ? v.halfWid : 0.9;
  const c = Math.cos(v.angle || 0), s = Math.sin(v.angle || 0), half = Math.max(0, hl - hw);
  const ax = v.x - c * half, ay = v.y - s * half, bx = v.x + c * half, by = v.y + s * half;
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2)) : 0;
  const px = ax + dx * t, py = ay + dy * t;
  const ex = x - px, ey = y - py, d = Math.hypot(ex, ey), min = hw + r;
  if (d >= min) return null;
  const nx = d > 1e-4 ? ex / d : -s, ny = d > 1e-4 ? ey / d : c;
  return { x: px + nx * min, y: py + ny * min, nx, ny };
}

const fin = Number.isFinite;
const meetbaar = (v) => v && fin(v.x) && fin(v.y) && !v.isBoat && !v.isTrain && !v.wrecked && !v.sinking;
const inDeLucht = (v, f) => ((v.isHeli || v.isPlane || v.isBalloon) && v.onGround !== true) || Math.abs((v.z || 0) - (f.gz || 0)) > 2;

// ---------------------------------------------------------------- de host

// Elke frame bij de host, voor elke lopende gast: auto's duwen hem opzij en een harde klap kost gezondheid (bericht 'schade',
// soort 'verkeer'); wie ligt, staat na NEER_S op bij de groep. haken: { schade(slot, n, soort), opstaan(world, fig), meld(slot, body) }.
export function gastNeerTik(world, dt, figuren, haken = {}) {
  const nu = world.time || 0;
  for (const f of Object.values(figuren || {})) {
    if (!f || !(f.slot >= 1)) continue;
    if (f.neerTot != null) {
      f.vx = 0; f.vy = 0;
      if (nu >= f.neerTot) staOp(world, f, haken);
      continue;
    }
    if (f.inVeh || f.coopBestuurt || f.coopWedstrijd || !fin(f.x)) continue;
    for (const v of world.vehicles || []) {
      if (!meetbaar(v) || Math.abs(v.x - f.x) > 12 || Math.abs(v.y - f.y) > 12 || inDeLucht(v, f)) continue;
      const duw = duwUitVoertuig(f.x, f.y, LICHAAM_R, v);
      if (!duw) continue;
      f.x = duw.x; f.y = duw.y;
      const sp = v.speed || 0, vvx = Math.cos(v.angle || 0) * sp + (v.driftX || 0), vvy = Math.sin(v.angle || 0) * sp + (v.driftY || 0);
      const closing = vvx * duw.nx + vvy * duw.ny;
      const schade = v.isBike || v.isScooter ? 0 : aanrijSchade(closing);
      if (schade > 0 && !(nu - (f.aanrijAt ?? -1e9) < AANRIJ_PAUZE_S)) {
        f.aanrijAt = nu;
        if (haken.schade) haken.schade(f.slot, schade, 'verkeer');
      }
    }
  }
}

// Een gast meldt dat hij neerging (bericht 'neer'). Het lichaam ligt, stapt uit wat het bestuurde of waarin het zat, en zijn
// sterren gaan weg (de boete betaalt hij zelf bij het opstaan). Geeft true als hij nu ligt.
export function gastNeerHost(world, fig, haken = {}) {
  if (!fig || !(fig.slot >= 1) || fig.neerTot != null) return false;
  const slot = fig.slot;
  if (haken.losLaten) haken.losLaten(world, slot); // een voertuig dat hij bestuurde blijft stil achter (coopbestuur.js bestuurLos)
  if (fig.inVeh) { fig.inVeh = null; fig.coopVoertuig = false; fig.stoel = undefined; }
  if (fig.zit) fig.zit = null;
  const cw = world.coopWanted;
  fig.neerSterren = cw ? (cw[slot] | 0) : 0;
  if (cw) cw[slot] = 0; // stil: geen "je bent de politie kwijt" (het opstaan zegt wat het kost)
  // G41: neergaan tijdens een missie kost niets; nu vastleggen, want na NEER_S kan de groep (en de missie) al voorbij zijn
  fig.neerInMissie = !!(haken.inMissie && haken.inMissie(slot));
  fig.coopDown = true; fig.neerTot = (world.time || 0) + NEER_S; fig.vx = 0; fig.vy = 0;
  if (world.addMessage) world.addMessage(NEER_TEKST.host(fig.naam || 'Een medespeler'), 3);
  return true;
}

function staOp(world, f, haken) {
  const sterren = f.neerSterren | 0, inMissie = !!f.neerInMissie;
  f.neerTot = null; f.neerSterren = 0; f.neerInMissie = false; f.coopDown = false; f.vx = 0; f.vy = 0;
  if (haken.opstaan) haken.opstaan(world, f); // naast de gastheer na neergaan, op een droge plek (coopnet.js zetBijGroep)
  if (haken.meld) haken.meld(f.slot, { k: 'opgestaan', wanted: sterren, ...(inMissie ? { m: 1 } : null) });
}

// Ligt dit lichaam neer? Dan beweegt het niet (coopnet.js stepFigures).
export const ligtNeerGast = (f) => !!f && f.neerTot != null;

// ---------------------------------------------------------------- de gast

// Schade in het spel van de gast (bericht 'schade' van de host, buiten PvP). Op 0 gaat hij neer en stuurt hij 'neer'.
// stuur(body): het bericht naar de host. Geeft true als de schade telde.
export function gastSchade(world, n, stuur) {
  if (!(n > 0)) return false;
  if (world.coopNeer) return true; // hij ligt al: geen tweede keer
  let d = n;
  if ((world.armor || 0) > 0) { const a = Math.min(world.armor, d); world.armor -= a; d -= a; }
  world.health = Math.max(0, (world.health === undefined ? 100 : world.health) - d);
  if (world.health > 0) return true;
  world.health = 0;
  world.coopNeer = { t: world.time || 0 };
  if (world.addMessage) world.addMessage(NEER_MELDING, 3.5);
  try { if (stuur) stuur({ k: 'neer' }); } catch (e) { /* de verbinding is er even niet: de terugval zet hem overeind */ devWarn('coopgastneer', e); }
  return true;
}

// De host zet de gast weer overeind ('opgestaan'): volle gezondheid, en bij sterren de boete in zijn eigen spel. Tijdens een missie
// (m: 1 van de host, G41) kost het niets, net als bij de host (world.js requestRespawn).
export function gastOpgestaan(world, body) {
  const sterren = Math.max(0, Math.min(5, (body && body.wanted) | 0));
  const inMissie = !!(body && body.m);
  const boete = missionFailFine(Math.floor(scaleFine(deathFine(sterren, world.money || 0, null))), inMissie);
  world.coopNeer = null; world.health = 100; world.armor = 0;
  if (boete > 0) { noteMoney(sterren > 0 ? 'Boetes' : 'Ziekenhuis'); world.money = Math.max(0, (world.money || 0) - boete); }
  if (world.addMessage) world.addMessage(boete > 0 ? (sterren > 0 ? NEER_TEKST.boete : NEER_TEKST.rekening)(boete) : inMissie ? NEER_TEKST.missie : NEER_TEKST.op, 4);
  return boete;
}

// De politie pakte de gast in het spel van de host ('gepakt', #434): de boete van zijn eigen aanhouding (police.js, met de boetefactor
// van de moeilijkheid) uit zijn eigen geld. Tijdens een missie (m: 1, G41) kost het niets. Geeft de boete.
export function gastGepaktBoete(world, body) {
  const sterren = Math.max(1, Math.min(5, (body && body.wanted) | 0));
  const inMissie = !!(body && body.m);
  const boete = missionFailFine(Math.floor(scaleFine(bustFineIn(sterren, world.money || 0, null))), inMissie);
  if (boete > 0) { noteMoney('Boetes'); world.money = Math.max(0, (world.money || 0) - boete); }
  if (world.addMessage) world.addMessage(boete > 0 ? GEPAKT_TEKST.boete(boete) : GEPAKT_TEKST.missie, 5);
  // #1597: net als bij wie het spel opende gaat de verse buit van de gast zelf in beslag en staat hij een tijd bekend bij de politie (per speler,
  // in zijn eigen wereldstand; tijdens een missie kost het niets). Een gast die geen buit had, merkt alleen de bekendheid.
  try { const m = pasGepaktToe(world, { inMissie }); if (m && world.addMessage) world.addMessage(m, 5); } catch (e) { devWarn('gastgepakt', e); }
  return boete;
}

// Elke frame bij de gast: zonder antwoord van de host (een oude versie) staat hij na TERUGVAL_S zelf op, zonder boete.
export function gastNeerTerugval(world) {
  const nr = world.coopNeer;
  if (!nr || (world.time || 0) - nr.t < TERUGVAL_S) return false;
  world.coopNeer = null; world.health = 100;
  if (world.addMessage) world.addMessage(NEER_TEKST.op, 3);
  return true;
}
