import { hoofdspeler } from './players.js';
import { accentVan } from './sidejobprofiel.js';
import { devWarn } from './devwarn.js';
// Bijbaantje: Grunn Taxi. Klanten ophalen en heel (en een beetje op tijd)
// afzetten. Studenten na het stappen, toeristen, een Ommelander, een oma.

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { unlockAchievement } from './achievements.js';
import {
  pick, rand, nearestOnStreet, kerbSide, spawnJobVehicle, pointAlongRoad, decorateVehicle,
  spawnPed, pedAlive, holdPed, freePed, walkPed, say, removePed, vehicleSpeed,
} from './sidejobkit.js';
import { simHudTik, simHudPop, uitlegGezien, zetUitlegGezien } from './simhud.js';
import { taxiHudModel, ritPop, UITLEG_ID, afzettenKlaar, AFSTAP_M, ritTijd, ritFoutloos, opnieuwKiezen, eigenTaxiHook } from './taxistatus.js';
import { sfxEvent } from './sfx/haken.js';
import { maakSimKolom, zetSimKolom } from './simkolom3d.js';
import { reducedMotion } from './motion.js';
import { taxiAan, taxiUit, TAXIBORD } from './taxibord.js';
import { showroomOf, showroomTip, SHOWROOM_RESPECT, showroomLine } from './tuningpurpose.js'; // G38: een mooie eigen auto geeft meer fooi
import { recordShowroomRide } from './reputationlive.js';
import { nieuweRoute, routeStap, binnendoorBonus, binnendoorTekst } from './taximijlpalen.js'; // #1622: mijlpalen en de binnendoor-bonus
import { plannerAanbod, volgendeKeuze, aanbodTekst } from './taxiplanner.js'; // #1622: de centrale biedt drie klanten aan, X kiest een andere
import { kiesKlantDichtbij, fooiBereik, fooiWaarde, soepelTeller, soepelTekst, onthoudKlant, kiesTerugkeerder, terugkeerTekst } from './taxiklanten.js'; // #1676
import { bouwNpcInstap, stapNpcInstap, startUitstap, zetNpcDeur } from './npcinstap.js'; // #1533: de klant stapt zichtbaar in
import { zetKlantAanBoord, ruimKlantOp } from './taxipassagier3d.js'; // #1535: de klant zit zichtbaar achterin

const TAXI_MODEL = { name: 'sedan', len: 4.3, wid: 1.8, maxSpeed: 33, accel: 9, brake: 24, turnRate: 2.6, color: '#1b1c1f' };
const SHOW_R = 90;
const PICKUP_R = 8;
const STOP_SPEED = 1.5;

const PLACES = {
  poelestraat: { name: 'de Poelestraat', x: 369.86, y: 113.04 },
  station: { name: 'het Hoofdstation', x: -6.41, y: 886.27 },
  plantsoen: { name: 'het Noorderplantsoen', x: 120.59, y: -724.43 },
  oosterpoort: { name: 'De Oosterpoort', x: 704.13, y: 567.58 },
  vismarkt: { name: 'de Vismarkt', x: 16.36, y: 255.74 },
  oosterpark: { name: 'de Oosterparkwijk', x: 1269.7, y: -747.42 },
  forum: { name: 'het Forum', x: 356.93, y: 57.89 },
  martini: { name: 'de Martinitoren', x: 213.81, y: 9.9 },
  selwerd: { name: 'Selwerd', x: -931.21, y: -1686.78 },
  paddepoel: { name: 'Paddepoel', x: -1513.33, y: -998.93 },
  korreweg: { name: 'de Korrewegwijk', x: 356.03, y: -1338.33 },
  umcg: { name: 'het UMCG', x: 745.24, y: -281.71 },
  europapark: { name: 'station Europapark', x: 1417.4, y: 1623.81 },
  schilders: { name: 'de Schildersbuurt', x: -860.12, y: 292.14 },
  herewegbuurt: { name: 'de Herewegbuurt', x: 696.4, y: 1254.24 },
};

const FARES = [
  {
    who: 'Drie studenten na het stappen', from: 'poelestraat', to: ['selwerd', 'paddepoel', 'korreweg', 'schilders'], drunk: true,
    hail: 'Moi! Moi! Taxiiii!',
    board: 'Moi! Naar {to}. En rij niet te hard door de bochten, Thijs heeft net een kapsalon op.',
    done: 'Hou dij goud, chauffeur! Wij gaan slapen. Of nog één biertje.',
  },
  {
    who: 'Twee toeristen met een papieren kaart', from: 'station', to: ['martini'],
    hail: 'Hello? Taxi? Eh... hallo?',
    board: 'Martinitoren please! That very tall tower? Die grote toren?',
    done: 'Oh, it is really big! En zo scheef als het weer hier. Thank you!',
  },
  {
    who: 'Een festivalganger vol glitter', from: 'plantsoen', to: ['poelestraat', 'station'],
    hail: 'Joehoe! Taxi!',
    board: 'Noorderzon was magisch. Ik zag een man die twee uur lang een kool aaide. Naar {to} graag.',
    done: 'Moi! Tot volgend jaar in het Plantsoen!',
  },
  {
    who: 'Een muzikant met een gitaarkoffer', from: 'oosterpoort', to: ['station', 'forum'],
    hail: 'Taxi! Voorzichtig met de gitaar!',
    board: 'Ik speel op Eurosoniek! Nou ja, in het voorprogramma van het voorprogramma. Naar {to}.',
    done: 'Als ik beroemd word, noem ik mijn album naar jouw taxi.',
  },
  {
    who: 'Een Ommelander boer in zondagse jas', from: 'vismarkt', to: ['station', 'herewegbuurt'], careful: true,
    hail: 'Hé, joe doar! Taxi!',
    board: 'In Stad rieden ze as gekken. Doe toch nait, hè? Noar {to}.',
    done: 'Kiek, dat was nait slecht. Veur n Stadjer.',
  },
  {
    who: 'Oma Aaltje met rollator', from: 'oosterpark', to: ['umcg'], careful: true,
    hail: 'Mien jong! Hier! Taxi!',
    board: 'Rustig aan, hè. Ik heb n nije heup en die is nog nait inreden. Noar t UMCG.',
    done: 'Dank joe wel, mien jong. Hier, n pepermuntje. En wat veur de pot.',
  },
  {
    who: 'Een zakenreiziger met drie telefoons', from: 'forum', to: ['europapark'], rush: true,
    hail: 'Taxi! TAXI!',
    board: 'Station Europapark, snel! Mijn intercity gaat over vier minuten. Nee, drie.',
    done: 'Gehaald! Hou het wisselgeld maar. Moi!',
  },
  {
    who: 'Een verpleegkundige na de nachtdienst', from: 'umcg', to: ['paddepoel', 'schilders', 'korreweg'], careful: true,
    hail: 'Taxi! Alsjeblieft!',
    board: 'Naar {to}, graag. Ik heb twaalf uur op de been gestaan, schud me niet wakker.',
    done: 'Heerlijk rustig gereden. Nu slapen tot het weer donker is.',
  },
  {
    who: 'Een student met een verhuisdoos', from: 'station', to: ['paddepoel', 'schilders', 'selwerd'],
    hail: 'Hé, taxi! Eén doos en ik!',
    board: 'Mijn kamer in {to} is klaar. Alles wat ik heb zit in deze doos. En een cactus.',
    done: 'De cactus heeft het overleefd. Dat is meer dan ik van mijn tentamens kan zeggen.',
  },
  {
    who: 'Een bruidspaar dat te laat is', from: 'martini', to: ['oosterpoort', 'forum'], rush: true,
    hail: 'Taxi! We worden verwacht!',
    board: 'Naar {to}, en snel! De ambtenaar wacht niet, en de oma van de bruidegom nog minder.',
    done: 'Gehaald! Hou het wisselgeld maar. Kom gerust naar het feest.',
  },
  {
    who: 'Een visser met een koelbox', from: 'vismarkt', to: ['herewegbuurt', 'oosterpark', 'korreweg'],
    hail: 'Hé daar! Taxi!',
    board: 'Naar {to}. En ja, het ruikt naar vis. Het is een viskoelbox, wat dacht je dan.',
    done: 'Zet de ramen maar open. Dank je, hè. Neem een haring mee, zeg ik.',
  },
];

function roofSign() {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.17, 0.28), new THREE.MeshBasicMaterial({ color: 0xf0c020 }));
  m.position.set(TAXIBORD.voor, TAXIBORD.hoogte, 0);
  return m;
}

export function kerbFor(map, place) {
  const rp = map.nearestRoadPoint(place.x, place.y, 250, true);
  // no road within 250 m (a tile not streamed in yet): the place itself, not null; round() read d.to.road and threw (#1299)
  if (!rp || !rp.road || !rp.road.pts || rp.road.pts.length < 2) return { road: { x: place.x, y: place.y }, walk: { x: place.x, y: place.y }, fallback: true };
  const pts = rp.road.pts;
  let bi = 0, bd = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot((pts[i][0] + pts[i + 1][0]) / 2 - rp.x, (pts[i][1] + pts[i + 1][1]) / 2 - rp.y);
    if (d < bd) { bd = d; bi = i; }
  }
  const hit = { x: rp.x, y: rp.y, road: rp.road, dx: pts[bi + 1][0] - pts[bi][0], dy: pts[bi + 1][1] - pts[bi][1] };
  const side = kerbSide(map, hit, 1.2);
  return { road: { x: rp.x, y: rp.y }, walk: side };
}

// Zet een klant klaar voor de rit (#1622): de ophaalplek, de bestemming en de beginstand. Ook voor een andere keuze met X tijdens het aanrijden.
function zetRit(c, fare, terug, nieuw = true) {
  const d = c.data, map = c.world.map;
  d.lastFare = fare;
  const from = PLACES[fare.from];
  const toKey = pick(fare.to);
  const to = PLACES[toKey];
  d.fare = fare;
  d.from = { ...from, ...kerbFor(map, from) };
  d.to = { ...to, ...kerbFor(map, to) };
  d.phase = 'pickup';
  d.ped = null;
  d.comfort = 100;
  d.route = nieuweRoute(); d.routeT = 0;
  d.vomited = false;
  d.prevSpeed = null;
  d.hitAt = -Infinity;
  d.dist = Math.hypot(d.to.road.x - d.from.road.x, d.to.road.y - d.from.road.y);
  c.timeLeft = null;
  const keuze = d.aanbod && d.aanbod.length > 1 ? ' ' + aanbodTekst(d.aanbod, d.keuze || 0) : '';
  c.msg(terug ? `Centrale: ${terugkeerTekst(fare.who)} Ophalen bij ${from.name}.${keuze}` : nieuw && !keuze ? `Centrale: ${fare.who} bij ${from.name}. Wie pakt 'm? Jij dus.` : `Centrale: ${keuze.trim() || fare.who} Ophalen bij ${from.name}.`, 4.5);
}

export default {
  id: 'taxi',
  name: 'Grunn Taxi',
  color: accentVan('taxi'),
  glyph: 'taxi',
  boss: 'Centrale Grunn Taxi',
  boardFirst: true,
  vehicleWord: 'de taxi',
  blurb: 'Klanten door de stad rijden',
  tagline: 'Ophalen, heel afzetten, fooi incasseren.',
  intro: [
    'Centrale hier. Je taxi staat klaar voor het station, daklampje en al.',
    'Stop naast de klant, laat ze instappen en breng ze heel naar hun adres. Rustig rijden levert fooi op.',
    'En studenten na het stappen: bochten netjes. De vorige chauffeur rijdt nog steeds met de ramen open.',
  ],
  sikkom: (c) => `Taxichauffeur rijdt ${c.streak} klanten achter elkaar keurig naar huis. Centrale denkt aan een storing`,

  anchor(map) {
    const s = nearestOnStreet(map, 'Stationsweg', 53.56, 875.23);
    return s ? kerbSide(map, s, 1.6) : null;
  },

  start(c) {
    const map = c.world.map;
    const rp = map.nearestRoadPoint(c.spot.x, c.spot.y, 80, true);
    if (!rp) return 'Geen plek voor de taxi';
    const at = pointAlongRoad(rp.road, rp, 10);
    // own taxi (kwaliteitsronde 0.70): a bought taxi from the garage drives the shift, like the own truck of the freight job;
    // only for the own shift (a guest's shift on the host's machine must not borrow the host's car)
    let eigen = null;
    if (!c.owner) { try { eigen = eigenTaxiHook.haal(c.world, at.x, at.y, at.angle); } catch (e) { console.error(e); } }
    const v = eigen || spawnJobVehicle(c.world, at.x, at.y, { model: TAXI_MODEL });
    if (!v) return 'Geen taxi beschikbaar';
    taxiAan(c); // het dakbord ook bij de gasten van Samen spelen (taxibord.js, S4b)
    c.vehicle = v;
    c.ownVehicle = !!eigen;
    if (eigen) c.vehicleWord = 'je eigen taxi';
    c.data.lastFare = null;
    c.data.soepel = 0;
    c.data.stamgasten = [];
    return true;
  },

  round(c) {
    const d = c.data;
    // #1676: de volgende klant staat dichtbij (de taxi staat waar de vorige klant uitstapte), nooit twee keer dezelfde
    const v0 = c.vehicle || hoofdspeler(c.world);
    const afstandNaarKlant = (f) => (PLACES[f.from] && v0 && Number.isFinite(v0.x) ? Math.hypot(PLACES[f.from].x - v0.x, PLACES[f.from].y - v0.y) : null);
    const terugKey = kiesTerugkeerder(d.stamgasten, d.lastFare && d.lastFare.who);
    const terug = terugKey ? FARES.find((f) => f.who === terugKey) : null; // #1676: een stamgast belt weer
    // #1622 (planner): drie klanten, de dichtstbijzijnde (of de stamgast die terugbelt) eerst; met X kies je tijdens het aanrijden een andere
    d.aanbod = plannerAanbod(FARES, { afstandVan: afstandNaarKlant, stamgast: terug ? terug.who : null, laatste: d.lastFare });
    d.keuze = 0;
    const fare = (d.aanbod[0] && d.aanbod[0].fare) || kiesKlantDichtbij(FARES, afstandNaarKlant, Math.random, d.lastFare) || pick(FARES);
    zetRit(c, fare, !!terug);
  },

  needsVehicle: () => true,

  timeout(c) {
    return c.data.fare && c.data.fare.rush ? 'de trein is weg. De zakenreiziger belt de advocaat' : 'de klant stapt bij het stoplicht uit: "Ik loop wel"';
  },

  update(dt, c) {
    const { world } = c;
    const d = c.data, p = hoofdspeler(world), v = c.vehicle;
    if (!c.ownVehicle) decorateVehicle(v, 'sign', roofSign); // a bought taxi has its own roof sign; the job must not leave one on it
    const inTaxi = p.inVehicle === v;
    const speed = vehicleSpeed(v);
    herkiesEind(c);
    zetTaxiStrook(c, inTaxi, speed);
    zetKlantAanBoord(c, d.phase === 'ride' && !!d.fare); // #1535: alleen tijdens de rit zit er een klant achterin

    if (d.phase === 'pickup' && !d.ped && !c.owner && d.aanbod && d.aanbod.length > 1 && world.input && world.input.wasPressed && world.input.wasPressed('x')) {   // #1622: de planner, een andere klant uit het aanbod
      d.keuze = volgendeKeuze(d.keuze, d.aanbod.length);
      zetRit(c, d.aanbod[d.keuze].fare, d.aanbod[d.keuze].stamgast, false);
    }
    if (d.phase === 'pickup') {
      const kerb = d.from.walk;
      const dd = Math.hypot(kerb.x - p.x, kerb.y - p.y);
      if (!d.ped && dd < SHOW_R) {
        d.ped = c.track(spawnPed(world, kerb.x, kerb.y, 0));
        say(world, d.ped, d.fare.hail, 3);
      }
      const ped = d.ped && pedAlive(world, d.ped) ? d.ped : null;
      if (d.ped && !ped) {
        if (d.ped.state === 'dead') { c.skip('Je klant is… niet meer in staat om te betalen. Geen rit, geen reeks: de centrale zoekt een nieuwe.'); return; }
        d.ped = null;
        d.walking = false;
      }
      if (!ped) return;
      if (d.walking) {
        const door = { x: v.x - Math.sin(v.angle) * 1.3, y: v.y + Math.cos(v.angle) * 1.3 };
        // #1533: de klant loopt naar de deur, de deur gaat open, hij stapt in en de deur gaat dicht; de taxi wacht (npcinstap.js)
        if (d.inst) {
          const r = stapNpcInstap(d.inst, dt);
          const s = r.stand;
          ped.x = s.x; ped.y = s.y; ped.angle = s.hoek; ped.vx = 0; ped.vy = 0;
          zetNpcDeur(d.inst, r.einde ? 0 : s.deurOpen);
          if (!r.einde) return;
        }
        const there = d.inst ? true : walkPed(world, ped, door.x, door.y, 2.4, dt, 0.8);
        d.walkT += dt;
        if (there && !d.inst && d.walkT <= 4) { d.inst = bouwNpcInstap(v, ped, { rol: 'bijrijder', kant: 1 }); return; }
        if (there || d.walkT > 4) {
          d.inst = null;
          removePed(world, ped);
          d.ped = null;
          d.walking = false;
          d.phase = 'ride';
          c.timeLeft = ritTijd(d.fare, d.dist, c.streak, c.level); // a careful customer gets a slower clock (taxistatus.js)
          c.msg(`${d.fare.who}: "${d.fare.board.replace('{to}', d.to.name)}"`, 5);
        }
        return;
      }
      holdPed(ped, v.x, v.y);
      if (inTaxi && speed < STOP_SPEED && Math.hypot(v.x - ped.x, v.y - ped.y) < PICKUP_R) {
        d.walking = true;
        d.walkT = 0;
        if (!c.owner) zetUitlegGezien(UITLEG_ID); // alleen de eigen dienst: de baan van een gast raakt de strook van de eigenaar niet
      }
      return;
    }

    // ride
    if (inTaxi) {
      // #1622: elke halve seconde de weg onder de taxi: hoofdweg of rustige weg (binnendoor-bonus)
      d.routeT = (d.routeT || 0) + dt;
      if (d.routeT >= 0.5 && d.route) {
        const rp = c.world.map.nearestRoadPoint(v.x, v.y, 12, true);
        routeStap(d.route, Math.abs(speed) * d.routeT, !!(rp && rp.road && rp.road.cat === 'major'));
        d.routeT = 0;
      }
      if (d.prevSpeed != null && d.prevSpeed - v.speed > 4 && d.prevSpeed > 4 && world.time - d.hitAt > 1) {
        d.hitAt = world.time;
        const hit = d.fare.careful ? 25 : 14;
        d.comfort = Math.max(0, d.comfort - hit);
        c.msg(pick(['Au! "Rij je altijd zo, jongen?"', 'Boem. Achterin valt iets om.', '"Was dat een paaltje of een fietser?"']), 2.6);
        sfxEvent(world, 'npc_gasp', v.x, v.y); // the customer in the back gasps
      }
      d.prevSpeed = v.speed;
      const limit = d.fare.careful ? 14 : d.fare.rush ? 30 : 22;
      if (speed > limit) {
        d.comfort = Math.max(0, d.comfort - (d.fare.careful ? 10 : 6) * dt);
        if (world.time - (d.speedWarnAt || -99) > 7) { d.speedWarnAt = world.time; c.msg(d.fare.careful ? '"Rustig aan! Mijn heup!"' : '"Wow, zijn we op de ring?"', 2.4); }
      }
      if (d.fare.drunk && !d.vomited && d.comfort < 35) {
        d.vomited = true;
        c.msg('Oh nee. Thijs heeft de kapsalon teruggegeven. Op de achterbank. (-€25 schoonmaak)', 4);
        sfxEvent(world, 'npc_cough', v.x, v.y);
        unlockAchievement(world, 'sj_kots');
      }
    } else d.prevSpeed = null;

    if (afzettenKlaar({ inTaxi, naastTaxi: Math.hypot(p.x - v.x, p.y - v.y) < AFSTAP_M, snelheid: speed, afstand: Math.hypot(v.x - d.to.road.x, v.y - d.to.road.y) })) {
      const exit = { x: v.x - Math.sin(v.angle) * 1.6, y: v.y + Math.cos(v.angle) * 1.6 };
      const ped = spawnPed(world, exit.x, exit.y, v.angle);
      say(world, ped, d.fare.done, 3.5);
      if (!startUitstap(world, v, ped, { kant: 1, onEind: freePed })) freePed(ped);   // #1533: de klant stapt zichtbaar uit (npcinstap.js)
      // G38: een eigen auto met uitstraling (lak, velgen, spoiler) geeft meer fooi, en vanaf wat glans ook respect (de ene reputatie)
      const flash = showroomOf(v, !!c.ownVehicle);
      const fooi = fooiBereik(d.comfort);
      const binnen = d.comfort >= 40 ? binnendoorBonus(d.route) : 0; // #1622
      if (binnen > 0) c.msg(binnendoorTekst(), 3);
      const tip = showroomTip(fooi.max > 0 ? rand(fooi.min, fooi.max) : 0, d.comfort >= 40 ? flash : 0) + binnen;
      d.soepel = soepelTeller(d.soepel, ritFoutloos(d) ? 'foutloos' : 'gewoon'); // #1676
      d.stamgasten = onthoudKlant(d.stamgasten, d.fare.who, d.comfort); // #1676: tevreden klanten komen terug
      if (flash >= SHOWROOM_RESPECT && d.comfort >= 40) { if (!c.owner) { try { recordShowroomRide(world); } catch (e) { devWarn('g38', e); /* de fooi staat al */ } } say(world, ped, showroomLine(Math.random()), 3); }
      const base = 12 + d.dist / 35 + (d.fare.rush ? 10 : 0) - (d.vomited ? 25 : 0);
      if (!c.owner) { const pp = ritPop(tip); simHudPop(pp.tekst, pp.geluid); } // #985
      c.complete({ base: Math.max(5, base), tip, text: d.comfort >= 80 ? 'Tevreden klant!' : d.comfort < 40 ? 'Klant stapt bleek uit.' : 'Rit afgerond.', flawless: ritFoutloos(d) });
    }
  },

  view(c) {
    const d = c.data;
    if (!d.fare) return {};
    if (d.phase === 'pickup') {
      const k = d.ped || d.from.walk;
      return {
        marker: { x: k.x, y: k.y },
        progress: `Rit ${c.streak + 1} · ophalen`,
        goal: { label: `Ophalen bij ${d.from.name}`, desc: `${d.fare.who}. Stop naast de klant` },
      };
    }
    return {
      marker: { x: d.to.road.x, y: d.to.road.y },
      progress: `Rit ${c.streak + 1} · comfort ${Math.round(d.comfort)}%${soepelTekst(d.soepel) ? ' · ' + soepelTekst(d.soepel) : ''}`,
      goal: { label: `Naar ${d.to.name}`, desc: d.fare.careful ? 'Rustig rijden, geen klappen' : d.fare.rush ? 'Haast! Maar heel graag heel' : 'Stop bij de bestemming' },
    };
  },

  stop(c) {
    const d = c.data;
    taxiUit(c);
    ruimKlantOp(c);
    if (d.ped) freePed(d.ped);
    if (!c.owner) simHudTik(0, null);
    if (d.kolom) { c.removeMesh(d.kolom); d.kolom = null; }
  },
};

// #1299: an end of the ride on a tile that was not streamed in yet is the place itself (kerbFor fallback). Ask again
// until the road is there, so the customer waits at the kerb and the taxi stops on the road, not in the middle of a block.
// d.dist (and with it the clock and the fare) stays as it was picked.
export function herkiesEind(c) {
  const d = c.data, map = c.world && c.world.map;
  if (!d.fare || !map) return;
  const nu = c.world.time || 0;
  for (const k of d.phase === 'pickup' ? ['from', 'to'] : ['to']) {
    const eind = d[k];
    const at = 'herkies_' + k;
    if (!opnieuwKiezen(eind, nu, d[at])) continue;
    d[at] = nu;
    const kerb = kerbFor(map, eind);
    if (kerb.fallback) continue;
    d[k] = { name: eind.name, x: eind.x, y: eind.y, ...kerb };
    if (k === 'from' && d.ped && !d.walking) { removePed(c.world, d.ped); d.ped = null; } // the customer appears again at the real kerb
  }
}

function groundAt(map, x, y) {
  return map.elev && map.elev.has ? map.groundHeightAt(x, y, 0) : 0;
}

// De strook onderin en de lichtkolom boven het doel (#985): elke beeld de stand van de rit naar het pure model (taxistatus.js). Alleen voor de eigen dienst.
function zetTaxiStrook(c, inTaxi, speed) {
  const d = c.data, v = c.vehicle;
  if (c.owner) { if (d.kolom) d.kolom.visible = false; return; } // de baan van een gast raakt de strook van de eigenaar niet (ook niet om hem leeg te maken)
  if (!d.fare || !v || !d.from || !d.to) { simHudTik(0, null); if (d.kolom) d.kolom.visible = false; return; }
  const ophalen = d.phase === 'pickup';
  const doel = ophalen ? (d.ped && pedAlive(c.world, d.ped) ? d.ped : d.from.walk) : d.to.road;
  if (!d.kolom) d.kolom = c.addMesh(maakSimKolom('taxikolom'));
  zetSimKolom(d.kolom, { x: doel.x, y: doel.y }, groundAt(c.world.map, doel.x, doel.y), c.world.time || 0, reducedMotion());
  simHudTik(0, taxiHudModel({
    fase: ophalen ? 'ophalen' : 'meerijden', rit: c.streak + 1, klant: d.fare.who, naar: ophalen ? d.from.name : d.to.name, afstand: Math.hypot(doel.x - v.x, doel.y - v.y), snelheid: speed,
    limiet: ophalen ? null : (d.fare.careful ? 14 : d.fare.rush ? 30 : 22), comfort: d.comfort, fooi: d.phase === 'ride' ? fooiWaarde(d.comfort) : '', tijd: c.timeLeft, instap: !!d.walking, aanBoord: d.phase === 'ride', inTaxi, uitleg: !uitlegGezien(UITLEG_ID),
  }));
}


