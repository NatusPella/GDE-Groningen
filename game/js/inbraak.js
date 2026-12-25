// Inbreken in een woning (#1401, ADR 0068): de koppeling van de pure regels (inbraakregels.js) met het spel. Een woning van een ander die op
// slot zit, open je door te schoppen (F), op het slot te schieten (met een vuurwapen) of te lockpicken (E, een timingspel). Binnen sluipt
// de speler (Control); de bewoner is een echte voetganger, dus hij is te slaan en neer te schieten, met getoond geweld (constitution 6 sinds
// 13-12). Wakker en ziet hij je, dan belt hij de politie: gezocht-niveau 3. De buit is klein en komt uit het pandzaad.
//
// Samen spelen: elke speler (host en gast) kan inbreken. De open woning en de neergeslagen bewoner zijn wereldtoestand (multiplayerinbraak.js: een
// gast meldt ze met het event 'inbraak', de host stuurt de lijst als MISC_INBRAAK mee in het EXTRA-bericht); het gezocht-niveau is per speler; de buit
// gaat in de eigen portemonnee van wie hem pakt. Twee spelers mogen tegelijk in dezelfde woning zijn.
import { hoofdspeler, isGast } from './players.js';
import { standInbraak, standInbraakBuit } from './coopextra.js';
import { zetInbraak, inbraakMap, genomenVan, voegBuitSamen, I_OPEN, I_NEER } from './multiplayerinbraak.js';
import { toWorld } from './interiorframe.js';
import { Pedestrian, setPedPose } from './pedestrians.js';
import { DEAD_DURATION } from './pedconst.js';
import { reportCrime } from './crime.js';
import { noteWantedWhy } from './wantedwhy.js';
import { noteMoney, quotumNeem } from './finance.js';
import { sfxEvent } from './sfx/haken.js';
import { devWarn } from './devwarn.js';
import { recordStarSafe, changeReputation } from './reputationlive.js'; // golf4-g2: elke ster raakt je naam, ook die van een getuige, een inbraak of een aangevallen agent
import {
  hash01, bewonerVan, maakBewoner, bewonerTik, bewonerNeer, LAWAAI, schopSlaagt, burenHoren, maakPick, pickTik, pickDruk, pickZone, PICK,
  buitVan, vrijePlekken, isLawaaiKlap, isSchoneKlus, buitWaarde, deurPrompt, INBRAAK_TEKST, GEZOCHT_BIJ_BELLEN, politieTipOpAdres, METHODES, BUIT_PER_DAG,
} from './inbraakregels.js';
import { noteInbreker, uitkijkEffect, bewonerAfgeleid } from './inbraakuitkijk.js'; // een medespeler als uitkijk: de bewoner afleiden of de inbreker waarschuwen
import { inbraakMeter, deurSignaal } from './inbraakmeter.js';
import { toonMeter } from './inbraakmeterui.js'; // #1677: wat het spel denkt, en wat de deur vertelt
import { tasNeem, opHoede, TAS_TEKST } from './inbraaktas.js';
import { noteOntdekt } from './inbraakburen.js'; // de buren herkennen je: elke ontdekte inbraak in dezelfde buurt weegt zwaarder (per speler)
import { GESPREK_TOETS, GESPREK_TEKST, kanPraten, boeteVoor, praatJeEruit, afgesproken, REPUTATIE_GESPREK } from './inbraakgesprek.js'; // de geweldloze uitweg: leges betalen

const huizen = new WeakMap(); // pand -> { open, pick, pogingen, bewoner, ped, buit, genomen, lawaai, kickT, gezien }
const REIKWIJDTE = 2.4;       // m van de deur waar de inbreekknoppen werken
const SCHOT_R = 4.5;          // m: een schot zo dichtbij en op de deur gericht schiet het slot eruit

// Een appartement in een flat (ls.plan.flatApt) is een eigen woning: eigen bewoner, buit en stand, naast die van de begane grond.
const appartementen = new WeakMap(); // pand -> Map(seed -> sleutel)
const sleutelVan = (ls) => {
  if (!ls.plan.flatApt) return ls.b;
  let m = appartementen.get(ls.b);
  if (!m) appartementen.set(ls.b, m = new Map());
  const s = ls.plan.seed >>> 0;
  if (!m.has(s)) m.set(s, {});
  return m.get(s);
};
const huisVanLs = (ls) => huizen.get(sleutelVan(ls));
const huisVan = (w, ls, uur) => {
  const k = sleutelVan(ls);
  let h = huizen.get(k);
  if (h && h.epoch !== (w.inbraakEpoch | 0)) h = null; // een andere save of sessie: deze woning begint opnieuw (wisInbraak)
  if (!h) { h = { epoch: w.inbraakEpoch | 0, open: false, pick: null, pogingen: 0, bewoner: maakBewoner(ls.plan.seed, uur), ped: null, buit: buitVan(ls.plan.seed), genomen: genomenVan(w, ls.plan.seed), lawaai: 0, kickT: -9, bullets: new WeakSet(), gezien: false }; if (ls.plan.layout && ls.plan.layout.apt && ls.plan.layout.apt.empty) Object.assign(h.bewoner, { thuis: false, fase: 'weg' }); huizen.set(k, h); }
  return h;
};

export const inbraakOpen = (b) => { const h = huizen.get(b); return !!(h && h.open); };
// de bewoner van een woning waar ingebroken is is echt (een voetganger): de losse figuranten uit de indeling blijven dan weg (interiors.js addNpcs)
export const inbraakBewoond = (b) => { const h = huizen.get(b); return !!(h && h.open); };
export const inbraakOpenIn = (ls) => { const h = huisVanLs(ls); return !!(h && h.open); };
// Is er in dit appartement ingebroken (door wie dan ook)? Dan staat de voordeur aan de gang open (#1401).
export const appartementOpen = (w, seed) => (inbraakMap(w).get(seed >>> 0) || 0) >= I_OPEN;

// ---- de voordeur van een appartement aan de gang (#1401): F start het slot, F drukt de pennen ------------------------------------
const SLOT_R = 1.1; // m van de belplek
let gangSlot = null; // { seed, pick, kapot }
// Elke tik op een verdieping met een gang. deur: { seed, x, y, number } van de dichtstbijzijnde dichte voordeur, of null.
// Geeft true op het moment dat het slot open is; de aanroeper gaat dan naar binnen. Lawaai van een schop is hier niet: stil werk.
export function inbraakGangTik(w, deur, dt) {
  const p = hoofdspeler(w);
  if (!deur || !p || Math.hypot(p.x - deur.x, p.y - deur.y) > SLOT_R + 0.6) { gangSlot = null; toonPick(null); return false; }
  if (gangSlot && gangSlot.seed !== deur.seed) gangSlot = null;
  const druk = !!(w.input && w.input.wasPressed('f'));
  if (gangSlot) pickTik(gangSlot.pick, dt);
  if (druk) {
    w.input.consume('f');
    if (!gangSlot) gangSlot = { seed: deur.seed, pick: maakPick(deur.seed) };
    else if (!gangSlot.pick.kapot) {
      const r = pickDruk(gangSlot.pick);
      geluid(w, r === 'raak' ? 'key_lock_turn' : 'door_wood_close', deur.x, deur.y);
      if (gangSlot.pick.kapot) meld(w, INBRAAK_TEKST.pickKapot);
    }
  }
  if (!gangSlot) { toonPick(null); return false; }
  if (gangSlot.pick.klaar) {
    gangSlot = null; toonPick(null);
    meld(w, INBRAAK_TEKST.slotOpen);
    w.stats = w.stats || {}; w.stats.inbraken = (w.stats.inbraken || 0) + 1;
    deel(w, 'open', deur.seed);
    return true;
  }
  const g = gangSlot.pick, z = pickZone(g);
  toonPick({ pos: g.pos, zone: [z.midden - z.breed / 2, z.midden + z.breed / 2], pen: g.pen, pennen: PICK.pennen, missers: g.missers, tekst: g.melding || 'Druk {F} als de tikker in het groen staat' });
  return false;
}
// Binnen in een appartement waar is ingebroken: zet de woning open voor de tik (bewoner, buit, politie).
export function inbraakAppartement(w, ls, uur) { const h = huisVan(w, ls, uur); h.open = true; }

// Een uitkijk (inbraakuitkijk.js) seint dat de bewoner van deze woning wordt afgeleid of dat de inbreker moet oppassen; de volgende tik past het toe.
const uitkijkPost = new Map();
export function inbraakUitkijkOntvang(seed, a, nu = 0) { if (uitkijkPost.size > 8) uitkijkPost.clear(); uitkijkPost.set(seed >>> 0, { a, t: nu }); }

// Samen spelen: een gast meldt aan de host (coopnet.js zet w.coopInbraakStuur); de host en een alleenspeler zetten het in de eigen wereld.
function deel(w, a, seed, plek) {
  if (a === 'open') { zetInbraak(w, seed, I_OPEN); if (!isGast(w)) noteInbreker(w, 0, seed, w.time, hoofdspeler(w)); } else if (a === 'neer') zetInbraak(w, seed, I_NEER);
  if (isGast(w) && typeof w.coopInbraakStuur === 'function') { try { w.coopInbraakStuur(a, seed, plek); } catch (e) { devWarn('inbraak', e); /* het net mag de inbraak niet breken */ } }
}
function gezocht(w, ls) {
  if (isGast(w)) deel(w, 'politie', ls.plan.seed); // de host zet het niveau van deze gast (coopgezocht.js)
  else { const was = w.wanted || 0; w.wanted = Math.max(w.wanted || 0, GEZOCHT_BIJ_BELLEN); w.wantedDecayTimer = 0; if (w.wanted > was) recordStarSafe(w); const fr = ls.plan.frame; w.policeTip = politieTipOpAdres({ x: fr.ox, y: fr.oy }, w.time) || w.policeTip; }
}
function meld(w, tekst, s = 3.4) { if (w.addMessage) w.addMessage(tekst, s, { kind: 'tip' }); }
function geluid(w, naam, x, y) { try { sfxEvent(w, naam, x, y); } catch (e) { devWarn('inbraak', e); /* geluid is bijzaak */ } }

// De deurregel voor doorPrompt (interiors.js): alleen bij een woning op slot, dichtbij, te voet, voor wie het mag.
export function inbraakPrompt(w, ls, dd, inside) {
  if (!ls || ls.plan.kind !== 'woning' || inside || dd > 7 || inbraakOpen(ls.b)) return null;
  const h = huizen.get(ls.b);
  const p = hoofdspeler(w);
  const weapon = !!(p && w.inbraakGun);
  const t = deurPrompt({ heeftWapen: weapon, pick: h && h.pick, gebroken: !!(h && h.pickGebroken) });
  // #1677: de deur vertelt (eenmaal per woning, bij het naderen): licht, geluid of stilte, met een kans dat het niet klopt
  if (h && !h.signaalGemeld && dd < 6 && h.bewoner) {
    h.signaalGemeld = true;
    const sig = deurSignaal(ls.plan.seed, ((w.clock % 24) + 24) % 24, h.bewoner);
    if (sig) meld(w, sig.tekst, 4);
  }
  const fr = ls.plan.frame;
  return { id: 'interieur-inbraak', x: fr.ox, y: fr.oy, h: 2.5, key: 'E', label: t.label, sub: t.sub, ring: false };
}

// Het geluid van de actie: de bewoner hoort het (de slaapmeter loopt op), de buren soms ook (overlast, een ster alleen met een getuige in de buurt).
function lawaai(w, ls, h, soort, x, y, methode) {
  h.lawaai = Math.max(h.lawaai, LAWAAI[soort]);
  if (isLawaaiKlap(soort)) h.luid = true; // #1625: na een klap is de klus niet meer schoon
  if (methode && burenHoren(methode, hash01(ls.plan.seed, 500 + h.pogingen))) { try { reportCrime(w, 'inbraakLawaai', { seen: false }); } catch (e) { devWarn('inbraak', e); /* de misdaadmeter mag de inbraak niet breken */ } }
}

function openMaken(w, ls, h, hoe) {
  h.open = true; h.pick = null;
  const fr = ls.plan.frame;
  const tekst = hoe === 'schot' ? INBRAAK_TEKST.schotOpen : hoe === 'schop' ? INBRAAK_TEKST.schopOpen : INBRAAK_TEKST.slotOpen;
  meld(w, tekst);
  if (opHoede(w, ls.plan.seed)) { Object.assign(h.bewoner, { thuis: true, slaapt: false, fase: 'wakker', slaap: 1 }); meld(w, TAS_TEKST.hoede); } // #1677: naklank
  geluid(w, hoe === 'schot' ? 'door_wood_close' : 'key_lock_turn', fr.ox, fr.oy);
  w.stats = w.stats || {}; w.stats.inbraken = (w.stats.inbraken || 0) + 1;
  deel(w, 'open', ls.plan.seed);
}

// Wie is de bewoner nu: een echte voetganger op een vrije plek, met de fase uit de regels (slapend, wakker, weg).
function zetBewoner(w, ls, h, grid, reach) {
  if (h.ped || h.bewoner.fase === 'weg' || !grid) return;
  const plek = vrijePlekken(grid, reach, 1, () => hash01(ls.plan.seed, 600 + (h.pogingen % 7)), 0.5)[0];
  if (!plek) return;
  const [x, y] = toWorld(ls.plan.frame, plek.u, plek.v);
  const ped = new Pedestrian(x, y, 0);
  ped.state = 'guard'; ped.guard = { x, y, angle: 0 }; ped.jobPed = true; ped.inbraakBewoner = true; ped.gz = ls.ground; ped.z = 0;
  ped.health = 30; h.hp0 = ped.health;
  w.pedestrians.push(ped);
  h.ped = ped;
  if (h.bewoner.fase === 'neer') legNeer(w, ped); // een andere speler sloeg hem al neer: ook de figuur ligt
}

// De bewoner ligt neer, ook bij een speler die hem niet zelf sloeg (gedeelde wereldtoestand): dezelfde stand als pedestrians.js killPed.
export function legNeer(w, ped) {
  if (!ped || ped.state === 'dead') return;
  setPedPose(ped, null); ped.state = 'dead'; ped.health = 0; ped._hp = 0; ped.speed = 0; ped.deadUntil = (w.time || 0) + DEAD_DURATION; // scene3d.js leidt de valtijd af van deadUntil - DEAD_DURATION: elke andere duur geeft een negatieve val (figuur onder de grond)
}

function draaiNaar(ped, x, y) {
  const a = Math.atan2(y - ped.y, x - ped.x);
  ped.angle = a;
  if (ped.guard) ped.guard.angle = a;
}

const gunActief = (w, combat) => { try { return !!(combat && combat.isGunWeapon(w.weapon) && combat.hasAmmo(w, w.weapon)); } catch (e) { return false; } };

// Elke tik voor een woning die live is. ctx: { onFoot, dd (m tot de deur), inside, uur, ready, grid(), combat }.
export function inbraakTik(w, ls, dt, ctx) {
  if (!w.coopUitkijkOntvang) w.coopUitkijkOntvang = (seed, a) => inbraakUitkijkOntvang(seed, a, Number(w.time) || 0); // een uitkijk van een medespeler (inbraakuitkijklive.js)
  if (ls.plan.kind !== 'woning' || !ctx) return;
  const p = hoofdspeler(w);
  const fr = ls.plan.frame;
  const h = huisVan(w, ls, ctx.uur);
  w.inbraakGun = gunActief(w, ctx.combat);
  // wat een andere speler al deed: de open woning en de neergeslagen bewoner (host: de eigen lijst; gast: het EXTRA-bericht van de host)
  if (isGast(w)) { const l = standInbraak(w.coopExtra, w.time || 0); if (l) for (const [s, t] of l) zetInbraak(w, s, t); }
  if (isGast(w)) { const bl = standInbraakBuit(w.coopExtra, w.time || 0); if (bl) for (const [s, mask] of bl) voegBuitSamen(w, s, mask); } // wat de ander al pakte is ook hier weg
  const gedeeld = inbraakMap(w).get(ls.plan.seed >>> 0) || 0;
  if (gedeeld >= I_OPEN && !h.open) { h.open = true; h.pick = null; }
  if (gedeeld >= I_NEER && h.bewoner.fase !== 'neer') { bewonerNeer(h.bewoner); legNeer(w, h.ped); }
  const bijDeur = ctx.onFoot && !ctx.inside && ctx.dd < REIKWIJDTE && !h.open && ctx.ready;
  // ---- de deur openmaken --------------------------------------------------------------------------------------------------------
  if (!h.open) {
    // een schot op het slot: met een vuurwapen in de hand, dichtbij, richting de deur
    if (ctx.onFoot && ctx.dd < SCHOT_R && w.inbraakGun && Array.isArray(w.bullets)) {
      for (const b of w.bullets) {
        if (b.owner !== 'player' || h.bullets.has(b)) continue;
        h.bullets.add(b);
        const naarDeur = Math.atan2(fr.oy - p.y, fr.ox - p.x), verschil = Math.abs(Math.atan2(Math.sin((p.angle || 0) - naarDeur), Math.cos((p.angle || 0) - naarDeur)));
        if (verschil < 0.7) { lawaai(w, ls, h, 'schot', fr.ox, fr.oy, 'schiet'); h.pogingen++; openMaken(w, ls, h, 'schot'); break; }
      }
    }
    if (bijDeur && w.input) {
      if (h.pick) {
        pickTik(h.pick, dt);
        if (ctx.dd > REIKWIJDTE + 0.8) h.pick = null; // weglopen stopt het spel
        else if (w.input.wasPressed('e')) {
          w.input.consume('e');
          const r = pickDruk(h.pick);
          geluid(w, r === 'raak' ? 'key_lock_turn' : 'door_wood_close', fr.ox, fr.oy);
          lawaai(w, ls, h, 'lockpick', fr.ox, fr.oy, null);
          if (h.pick.klaar) openMaken(w, ls, h, 'lockpick');
          else if (h.pick.kapot) meld(w, INBRAAK_TEKST.pickKapot);
        }
      } else if (w.input.wasPressed('e') && !(h.pickGebroken)) {
        w.input.consume('e'); h.pick = maakPick(ls.plan.seed + h.pogingen);
      }
      if (w.input.wasPressed('f') && S_nu(w) - h.kickT > 0.9) {
        w.input.consume('f'); h.kickT = S_nu(w);
        const n = h.pogingen++;
        lawaai(w, ls, h, 'schop', fr.ox, fr.oy, 'schop');
        geluid(w, 'door_wood_close', fr.ox, fr.oy);
        if (schopSlaagt(n, hash01(ls.plan.seed, 300 + n))) openMaken(w, ls, h, 'schop'); else meld(w, INBRAAK_TEKST.schopMis, 1.6);
      }
    } else if (h.pick && !bijDeur) h.pick = null;
    if (h.pick && h.pick.kapot) { h.pickGebroken = true; if (S_nu(w) - (h.pick.kapotT || (h.pick.kapotT = S_nu(w))) > 2) h.pick = null; }
  }
  toonPick(h.pick && bijDeur ? pickModel(ls) : null);
  toonMeter(h.open && ctx.inside ? meterModel(ls) : null); // #1677: gezien-meter, belklok en slaapbalk, alleen zolang je in de open woning bent
  // de bewoner hoort ook wat er buiten gebeurt; zodra de deur open is komt hij als echte voetganger in beeld
  let impuls = h.lawaai; h.lawaai = 0;
  if (h.open && ctx.inside) {
    if (!h.ped) { const g = ctx.grid(); if (g) zetBewoner(w, ls, h, g.grid, g.reach); }
  }
  const ped = h.ped;
  if (ped && !w.pedestrians.includes(ped) && ped.state !== 'dead') h.ped = null;
  const b = h.bewoner;
  if (ped) {
    // geraakt? een bewoner die op de grond ligt of dood is, belt niet meer
    if (ped.state === 'dead' || ped.ragdoll || ped.health < (h.hp0 || 30) - 10) {
      if (bewonerNeer(b) && !h.gemeld) { h.gemeld = true; meld(w, INBRAAK_TEKST.neer); deel(w, 'neer', ls.plan.seed); }
    }
    // wat een klap of schot binnen betekent aan lawaai
    if (ped.health < (h.hp0 || 30) && !h.geraaktT) { h.geraaktT = 1; impuls = Math.max(impuls, LAWAAI.slaan); }
  }
  // de geweldloze uitweg (#1401): G terwijl hij belt = je praat je eruit en betaalt leges, per speler (eigen geld, eigen naam)
  if (ctx.inside && kanPraten(b) && w.input && w.input.wasPressed(GESPREK_TOETS)) {
    w.input.consume(GESPREK_TOETS);
    const r = praatJeEruit(b, w.money || 0, ls.plan.seed, h.genomenWaarde || 0);
    if (r.tekst) meld(w, r.tekst, 4.2);
    if (r.ok) {
      try { noteMoney('Leges inbraak'); } catch (e) { devWarn('inbraak', e); /* kasboek is bijzaak */ }
      w.money = Math.max(0, (w.money || 0) - r.kosten);
      w.stats = w.stats || {}; w.stats.inbraakGesprek = (w.stats.inbraakGesprek || 0) + 1;
      try { if (r.rep) changeReputation(Number.isFinite(r.rep) ? r.rep : REPUTATIE_GESPREK, w); } catch (e) { devWarn('inbraak', e); /* een fout in de naam mag het gesprek niet breken */ }
      if (ped) setPedPose(ped, null);
    }
  }
  const post = uitkijkPost.get(ls.plan.seed >>> 0);
  if (post) { uitkijkPost.delete(ls.plan.seed >>> 0); if (S_nu(w) - post.t < 12) { const t = uitkijkEffect(b, post.a); if (t) meld(w, t, 3.4); } }
  const afgeleid = bewonerAfgeleid(b, dt);
  if (b.fase !== 'weg' && b.fase !== 'neer' && b.fase !== 'gebeld' && b.fase !== 'gesust') {
    const dx = ped ? p.x - ped.x : p.x - fr.ox, dy = ped ? p.y - ped.y : p.y - fr.oy;
    const afstand = Math.hypot(dx, dy);
    const zicht = !afgeleid && !!ped && ctx.inside && afstand < 14;
    const ev = bewonerTik(b, { lawaai: impuls, afstand: ped ? afstand : 99, zicht, beweegt: Math.hypot(p.vx || 0, p.vy || 0) > 0.3, sluipt: !!p.crouching }, dt);
    if (ped) {
      setPedPose(ped, b.fase === 'belt' ? 'call' : null);
      if (b.fase !== 'slaap') draaiNaar(ped, p.x, p.y);
    }
    for (const e of ev) {
      if (e === 'wakker') meld(w, INBRAAK_TEKST.wakker);
      else if (e === 'ziet') meld(w, INBRAAK_TEKST.ziet);
      else if (e === 'belt') meld(w, INBRAAK_TEKST.belt + ' ' + GESPREK_TEKST.aanbod(boeteVoor(ls.plan.seed, h.genomenWaarde || 0)), 3.8);
      else if (e === 'politie') {
        meld(w, INBRAAK_TEKST.politie, 4);
        gezocht(w, ls);
        noteWantedWhy(w, 'inbraakBewoner');
        burenHerkennen(w, ls);
      }
    }
  }
}

const S_nu = (w) => w.time || 0;

// De buren van deze buurt hebben de politie zien komen: hoe vaker in dezelfde buurt, hoe dieper de deuk in je eigen naam.
function burenHerkennen(w, ls) {
  const fr = ls.plan.frame, r = noteOntdekt(w, fr.ox, fr.oy, ls.plan.seed, S_nu(w));
  if (r.tekst) meld(w, r.tekst, 4);
  try { if (r.rep) changeReputation(r.rep, w); } catch (e) { devWarn('inbraak', e); /* een fout in de naam mag de inbraak niet breken */ }
}

// ---- het lockpickbalkje (DOM) ---------------------------------------------------------------------------------------------------
let balk = null, cssGeladen = false;
export function toonPick(m) {
  if (typeof document === 'undefined' || !document.body || !document.createElement) return;
  if (!m) { if (balk) balk.hidden = true; return; }
  if (!cssGeladen) { cssGeladen = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./inbraak.css', import.meta.url).href; document.head.appendChild(l); }
  if (!balk) {
    balk = document.createElement('section'); balk.id = 'inbraak-pick'; balk.className = 'ib-pick'; balk.setAttribute('role', 'status');
    balk.innerHTML = '<div class="ib-kop">Slot openmaken</div><div class="ib-baan"><i class="ib-zone"></i><i class="ib-tikker"></i></div><div class="ib-pennen"></div><div class="ib-tekst"></div>';
    document.body.appendChild(balk);
  }
  balk.hidden = false;
  balk.querySelector('.ib-zone').style.cssText = 'left:' + (m.zone[0] * 100).toFixed(1) + '%;width:' + ((m.zone[1] - m.zone[0]) * 100).toFixed(1) + '%';
  balk.querySelector('.ib-tikker').style.left = (m.pos * 100).toFixed(1) + '%';
  balk.querySelector('.ib-pennen').textContent = 'Pennen ' + m.pen + ' van ' + m.pennen + ' · missers ' + m.missers;
  balk.querySelector('.ib-tekst').textContent = m.tekst;
}

// De buit: spots in de woning (alleen als er ingebroken is), op vrije vloer. interiors.js voegt ze toe aan layout.use.
export function inbraakBuitSpots(w, ls, grid, reach) {
  const h = huisVanLs(ls);
  if (!h || !h.open || !grid) return [];
  if (h.planRef !== ls.plan) { h.planRef = ls.plan; h.spotsGezet = false; } // een ververst plan heeft de buitplekken niet meer (audit 13-12, bevinding 16)
  if (h.spotsGezet) return [];
  h.spotsGezet = true;
  const plekken = vrijePlekken(grid, reach, h.buit.length, () => hash01(ls.plan.seed, 700 + (h.spotsN = (h.spotsN || 0) + 1)), 0.5);
  return plekken.map((q, i) => ({ id: 'buit', u: q.u, v: q.v, r: 1.0, k: i })).filter((sp) => !h.genomen.has(sp.k));
}

export function inbraakBuitNeem(w, ls, spot) {
  const h = huisVanLs(ls);
  if (!h || spot.k == null || h.genomen.has(spot.k)) { meld(w, INBRAAK_TEKST.leeg, 2.4); if (spot) spot.leeg = true; return true; } // al weg (ook door een medespeler): de plek is leeg
  const item = h.buit[spot.k];
  if (!item) { meld(w, INBRAAK_TEKST.leeg, 2.4); return true; }
  if (afgesproken(h.bewoner)) { meld(w, GESPREK_TEKST.afspraak, 3); return true; } // je kocht je los: de buit blijft liggen
  if (!quotumNeem('inbraakbuit', BUIT_PER_DAG)) { meld(w, INBRAAK_TEKST.opHoede, 3); return true; } // #1648: dagquotum per speler; de buit blijft liggen
  const schoon = isSchoneKlus({ luid: h.luid, fase: h.bewoner.fase, gezien: h.gezien }); // #1625: netjes werken betaalt de helft meer, per speler
  const fr = ls.plan.frame;
  const zak = tasNeem(w, item, schoon, { seed: ls.plan.seed, x: fr.ox, y: fr.oy }, h.gezien, h.luid); // #1677: eerst in de tas
  if (!zak.ok) { meld(w, TAS_TEKST.vol, 3); return true; }
  h.genomen.add(spot.k);
  deel(w, 'buit', ls.plan.seed, spot.k); // de ander ziet deze plek nu leeg (host: via het EXTRA-bericht)
  const waarde = buitWaarde(item.waarde, schoon);
  h.genomenWaarde = (h.genomenWaarde || 0) + waarde; // #1677: het geld komt pas als je met de tas veilig weg bent (inbraaktas.js)
  meld(w, (schoon ? INBRAAK_TEKST.schoon : INBRAAK_TEKST.buit)(item.naam, waarde), 3.6);
  // de zak met buit is weg uit de woning: de plek is leeg
  spot.leeg = true;
  return true;
}

// Een spot die al is leeggehaald, telt niet meer als gebruiksplek (interiors.js nearSpot slaat hem over).
export const inbraakSpotLeeg = (spot) => !!(spot && spot.id === 'buit' && spot.leeg);

// De bewoner en zijn staat voor de beeldtests en de tester (alleen lezen).
function inbraakStand(b) {
  const h = huizen.get(b);
  return h ? { open: h.open, fase: h.bewoner.fase, pogingen: h.pogingen, genomen: h.genomen.size, buit: h.buit.length, pick: h.pick ? { pen: h.pick.pen, missers: h.pick.missers } : null, ped: !!h.ped } : null;
}

// De hand van de beeldrun en de tester: open een woning zonder spel (alleen bij GDE_DEV, nooit in het gewone spel).
export function inbraakForceer(w, ls, hoe = 'lockpick') {
  const h = huisVan(w, ls, ((w.clock % 24) + 24) % 24);
  if (hoe === 'bewoner') { Object.assign(h.bewoner, { thuis: true, slaapt: false, fase: 'wakker', slaap: 1 }); return true; } // altijd een wakkere bewoner thuis
  if (hoe === 'neer') { bewonerNeer(h.bewoner); legNeer(w, h.ped); deel(w, 'neer', ls.plan.seed); return true; }
  if (!METHODES.includes(hoe)) return false;
  openMaken(w, ls, h, hoe === 'schiet' ? 'schot' : hoe); return true;
}

// De meter van de bewoner voor de strook (#1677): gezien, belklok en slaapbalk; null als er niets te meten valt. De tekening is beeldwerk (inbraak.css).
export function meterModel(ls) {
  const h = ls && huisVanLs(ls);
  return h ? inbraakMeter(h.bewoner) : null;
}

// Het lockpickbalkje (DOM, tekening in inbraak.css): de tikker, de groene zone en de pennen. null zolang er niet gepickt wordt.
function pickModel(ls) {
  const h = ls && huisVanLs(ls);
  if (!h || !h.pick) return null;
  const z = pickZone(h.pick);
  return { pos: h.pick.pos, zone: [z.midden - z.breed / 2, z.midden + z.breed / 2], pen: h.pick.pen, pennen: PICK.pennen, missers: h.pick.missers, kapot: h.pick.kapot, tekst: h.pick.melding || 'Druk {E} als de tikker in het groen staat' };
}
