// Golf samen spelen (#453), de kant van de gast: het bord met de stand van de host en, als de gast aan de beurt is, richten en laden op
// zijn eigen scherm. De gast stuurt alleen zijn slag (golfcoop.js slagBericht); de host rekent de bal uit en iedereen ziet dezelfde baan.
// Draait vanuit updateGastLokaal (coopgastlokaal.js). Geen eigen opslag: wat een gast aan een ronde overhoudt komt later (zie docs/COOP-GAST.md).
import { createBoard, key, clamp } from './minigamekit.js';
import { golfStandVan, bestuur, kaartRijen, relatief, naamVoorSlot } from './golfcoop.js';
import { golfRij, krachtTekst, scoreTabel, scoreCel, ensureGolfCss } from './golfhud.js';
import { golfSlagVerzenden } from './coopnet.js';
import { relText } from './puttinglogic.js';

const ACCENT = '#46b36a';
let board = null;
const gast = { sleutel: '', yaw: 0, charge: 0, charging: false, verstuurd: false, aan: false };

// Toets ingedrukt, zonder de blokkade van input.stil (die de spatie van een gast tijdens de beurt anders op nul zet)
const omlaag = (input, k) => !!input && !input.typing && !input.blocked && (input.keys.has(k) || (input.padKeys && input.padKeys.has(k)));


function bord() {
  if (!board) { ensureGolfCss(); board = createBoard('PITCH & PUTT', ACCENT); }
  return board;
}

let world0 = {};   // de laatste wereld (voor world.golfGastYaw: de richting die een gast kiest, getekend door pitchputt.js)
function verberg() {
  if (board) board.hide();
  gast.aan = false; gast.sleutel = '';
  world0.golfGastYaw = null;
}

export function updateGolfGast(world, dt = 1 / 60) {
  world0 = world;
  const st = golfStandVan(world);
  const n = world.coopNet;
  const mijn = n && n.session ? n.session.slot : -1;
  if (!st || mijn < 0) { if (board && !board.root.hidden) verberg(); return false; }
  const ik = st.spelers.find((s) => s.slot === mijn);
  const mijnTurn = !!ik && st.fase === 'aim' && st.aanSlot === mijn;
  const sleutel = `${st.baan}|${st.aanSlot}|${ik ? ik.slagen : -1}`;
  if (sleutel !== gast.sleutel) { gast.sleutel = sleutel; gast.yaw = st.yaw; gast.charge = 0; gast.charging = false; gast.verstuurd = false; }
  gast.aan = mijnTurn && !gast.verstuurd;
  world.golfGastYaw = gast.aan ? gast.yaw : null;
  const input = world.input;
  let slag = null;
  if (gast.aan && input && !world.paused) {
    input.stil = 2;   // je lichaam staat stil bij de host zolang jij richt
    const ax = (omlaag(input, 'd') || omlaag(input, 'arrowright') ? 1 : 0) - (omlaag(input, 'a') || omlaag(input, 'arrowleft') ? 1 : 0);
    slag = bestuur(gast, dt, { ax, fijn: omlaag(input, 'shift'), laden: omlaag(input, ' ') }, st.putt);
    if (slag != null && golfSlagVerzenden(world, gast.yaw, slag)) { gast.verstuurd = true; gast.aan = false; world.golfGastYaw = null; }
  }
  // het bord: dezelfde rij en dezelfde scorekaart als bij de host
  const b = bord();
  if (b.root.hidden) b.show();
  const wie = naamVoorSlot(world.coopRoster, st.aanSlot);
  const aan = st.spelers.find((s) => s.slot === st.aanSlot);
  const dist = Math.hypot(st.cup.x - st.lie.x, st.cup.y - st.lie.y);
  const row = golfRij({ wie, baan: st.baan + 1, banen: st.banen, par: st.par, slag: aan ? (st.fase === 'aim' ? aan.slagen + 1 : aan.slagen) : 1, vlag: dist, club: st.putt ? 'putter' : 'wedge' });
  const extra = scoreTabel({
    nummers: st.pars.map((_, i) => i + 1), huidigeBaan: st.baan,
    spelers: st.spelers.map((s) => ({ id: String(s.slot), naam: naamVoorSlot(world.coopRoster, s.slot), aanDeBeurt: s.slot === st.aanSlot, klaar: s.klaar, totaal: relText(relatief(st, s)), cellen: kaartRijen(st, s).map((c, i) => scoreCel(c, i, st.baan, s.slagen)) })),
  });
  const kracht = mijnTurn ? gast.charge : st.aanSlot === 0 ? st.kracht : 0;
  const kleur = kracht > st.mark + 0.12 ? '#ff9a3c' : Math.abs(kracht - st.mark) < 0.04 ? '#ffd23f' : ACCENT;
  const flash = !ik ? 'Je kijkt mee: een ronde heeft geen late instap' : mijnTurn ? (gast.verstuurd ? 'Je slag is onderweg' : 'Jij bent aan de beurt') : st.fase === 'aim' ? `${wie} is aan de beurt` : '';
  const help = mijnTurn && !gast.verstuurd
    ? `${key('A')}${key('D')} richten (${key('SHIFT')} fijn) · houd ${key('SPATIE')} en laat los bij het streepje`
    : ik ? 'Wacht tot je aan de beurt bent' : 'Alleen kijken';
  b.set({ row, extra, meter: st.fase === 'aim' ? { v: clamp(kracht, 0, 1), mark: clamp(st.mark, 0, 1), color: kleur, text: krachtTekst(kracht) } : null, flash, help });
  return gast.aan;
}
