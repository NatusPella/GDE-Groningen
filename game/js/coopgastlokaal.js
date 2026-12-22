import { hoofdspeler } from './players.js';
// Samen spelen (#291): wat een gast zelf op zijn eigen scherm doet terwijl de wereld van de host via het net binnenkomt.
// updateGameplay (main.js) draait voor een gast de wereld niet; alleen deze interacties lopen lokaal, met zijn eigen geld
// en spullen (winkels voor spullen voor jezelf, de muurkroket, horeca) en een paar losse activiteiten (hengelen, boeren, pannenkoeken
// bakken, de beiaard; GAST_ACTIVITEITEN in coopgast.js, #429; docs/COOP-GAST.md). Wat hier niet door E wordt opgepakt, gaat als
// "gebruik" naar de host: in- of uitstappen als bijrijder.
import { tryShopInteract, PAINTS } from './shops.js';
import { guestPaintKey } from './guestpaint.js'; // #1560: de kleurkeuze van een gast in de werkplaats
import { tryMachineInteract } from './snackautomaat.js';
import { tryParkeerpaalInteract } from './parkeerpaal.js';
import { tryHorecaInteract } from './horeca.js';
import { gastGebruik, gastBus, gastTrein, gastZit, gastOppak, gastOverspuit, gastTreinToetsen } from './coopnet.js';
import { guestGarageAt, gastLoketE } from './garages.js';
import { guestDropNear } from './weapondrops.js';
import { pickupPlan } from './roadragerules.js';
import { gastZitKeuze } from './sitactions.js'; // zitten (#1400)
import { gastTreinTik } from './cooptrein.js';
import { gastCabineTik } from './gastcabine.js'; // het eigen cabine-HUD van een gast die zelf een trein bestuurt (#1584)
import { isShopOpen } from './shopui.js';
import { groepAkkoord } from './coopgroep.js';
import { gastKijkHoek, gastKijkHoogte, bezigEvent, paneelEvent, paneelToets, keuzePaneel } from './coopgast.js';
import { gastWapenTik } from './coopwapen.js';
import { updateContextHints } from './contexthints.js';
import { updateActivitiesGast, tryActivityInteractGast } from './activities.js';
import { getSettings } from './settings.js';
import { wedGastTik, wedGastE, wedGastBaanTik } from './multiplayerwedstrijd.js';
import { bijbaanGastE } from './coopbijbaan.js';
import { missieGastE } from './coopglue.js';
import { updateContextHints } from './contexthints.js';
import { updateExploration, tryViewpointInteract } from './explorationlive.js';
import { updateVerkenningGast } from './achievementtracker.js';
import { updatePhoneFeed } from './phonefeed.js';
import { updateSikkomFeed } from './sikkomfeed.js';
import { updateNieuws } from './regiolevenrt.js';
import { updateLivingWorld } from './livingworld.js';
import { makeStarWatch, starsRisen } from './gastnaam.js'; // golf4-g2: een ster raakt ook de naam van een gast
import { recordStarSafe } from './reputationlive.js';
import { tryUitkijk } from './inbraakuitkijklive.js'; // #1401: een gast als uitkijk bij een inbraak van een medespeler
import { gastPraatTerug, updatePraatTerugGast } from './praatteruglive.js'; // golf4-g2: een gast praat en groet lokaal met de voorbijgangers van de host
import { updateCityDressing } from './citydressing3d.js';
import { updateFaunaInstances } from './faunainstances3d.js'; // #1460: de echte fauna volgt de gedeelde speeltijd, geen bericht
import { tryAaien, updateAaien } from './aaien.js';
import { tryBeppeGardenInteract } from './beppe_garden.js';
import { tryControle } from './kaartjescontrole.js';
import { tryWrakduikInteract } from './wrakduikenlive.js';
import { gesprekActive } from './beppe_gesprek.js';
import { devWarn } from './devwarn.js';
import { gastRouteVoorWereld } from './gastinteractie.js'; // welke E-route in welke staat mag (uitstappen wint van elke scène-trigger)
import { tryPostgameInteract, postgameGastBezig } from './postgame.js'; // de duels van Jelle (fierljeppen, de koe, het skûtsje) doet een gast zelf (golf2 p22b, #1583, #1585)

// Een gast ziet aan het scènebericht van de gastheer dat er een keuze of timing op het paneel staat (#525):
// hij stuurt zijn toets als 'paneel'-bericht, en de gastheer leest hem als zijn eigen antwoord.
function gastPaneel(world, input) {
  const paneel = (world.coopScene && world.coopScene.paneel) || keuzePaneel(world.coopKeuze, Number(world.time) || 0); // G17: ook een stemming van een meerkeuzebaan
  const k = paneelToets(input, paneel);
  const ev = k && paneelEvent(k, paneel);
  const n = world.coopNet;
  if (!ev || !n || n.role !== 'client' || !n.session || !n.session.sendEvent) return false;
  try { n.session.sendEvent(ev); } catch (e) { return false; }
  if (input.consume) input.consume(k); // de toets is van het paneel: een cijfer wisselt geen wapen (#525)
  // #686: bij een keuze-stemming is dit je stem; je ziet meteen dat hij binnen is (de uitslag komt van de host)
  if (world.coopKeuze && /^[1-9]$/.test(k)) {
    world.coopKeuze.eigen = Number(k) - 1;
    if (world.addMessage) world.addMessage('Je stem is binnen.', 2);
  }
  return true;
}

const starWatch = makeStarWatch();

// meld de host (alleen bij een wisseling) dat deze gast een activiteit speelt: hij staat dan stil. Een host zonder dit bericht negeert het.
// Een drop bij je figuur (een wapen van een ruziemaker, het dienstpistool van een agent): eerst je eigen spel nakijken (heb je hem al, zit
// de voorraad vol, dan de melding en geen verzoek), anders het verzoek aan de host. Het wapen komt terug met het bericht 'wapenop'.
function gastDropE(world) {
  const d = guestDropNear(world);
  if (!d) return false;
  const plan = pickupPlan(d.key, (world.ammo && world.ammo[d.key]) || 0);
  if (!plan.ok) { if (world.addMessage && plan.msg) world.addMessage(plan.msg, 3); return true; }
  return gastOppak(world) !== false;
}

function meldBezig(world, id) {
  const nu = id || null;
  if ((world.coopBezig || null) === nu) return;
  world.coopBezig = nu;
  const n = world.coopNet;
  try { if (n && n.role === 'client' && n.session && n.session.sendEvent) n.session.sendEvent(bezigEvent(nu)); } catch (e) { /* de verbinding is er even niet */ }
}

// #1465: een nieuw spel zet bij de opening (story.js, stap M00) 'opening-wacht' op de body: de HUD blijft weg tot de film begint.
// Een gast die meedoet draait het eigen verhaal niet meer (updateGameplay stopt voor hem), dus niets haalde de klasse weg en de
// gast speelde de hele sessie zonder HUD. Een gast heeft geen eigen opening; de film van de gastheer verbergt de HUD zelf (cine-hide-hud).
// De toetsen van een gast die zelf een trein bestuurt (#1584): hendel, noodrem, waak, deuren, dienst en uitstappen gaan naar de
// host (die de trein en de dienst bijhoudt); alleen bij een wijziging, een aangetikte toets of elke 0,2 s, en de toetsen worden
// verbruikt zodat de rest van de gastlus ze niet nog eens leest. De camera (C) en het kijken blijven bij de gast zelf.
const RIJ_TOETSEN = ['w', 's', 'arrowup', 'arrowdown', ' ', 'k', 'o', 'g', 'h', 'e', 'backspace', '1', '2'];
export function gastRijToetsen(world, input, dt = 1 / 60) {
  const d = RIJ_TOETSEN.filter((k) => input.isDown(k));
  const p = RIJ_TOETSEN.filter((k) => input.wasPressed(k));
  const st = world.coopTreinRijStand || (world.coopTreinRijStand = { sleutel: '', t: 0 });
  st.t += dt;
  const sleutel = d.join(',');
  if (p.length || sleutel !== st.sleutel || st.t >= 0.2) { st.sleutel = sleutel; st.t = 0; gastTreinToetsen(world, d, p); }
  for (const k of p) input.consume(k);
  if (input.consume) { input.consume('f'); }
  return p.length > 0 || d.length > 0;
}

export function gastZonderOpeningWacht(doc = typeof document !== 'undefined' ? document : null) {
  const cl = doc && doc.body && doc.body.classList;
  if (!cl || !cl.contains('opening-wacht')) return false;
  cl.remove('opening-wacht');
  return true;
}

// #1473: de telefoon en Kiekdoar van een gast. updateGameplay draait voor hem niet, dus zijn eigen meldingen (bijbaan, loopbaan,
// eigen voortgang) bleven in world.phoneNotifications liggen. Een verhaalbericht hoort bij wie het spel opende (voortgang per speler,
// #429): dat valt eruit. Elk beeld, ook gepauzeerd: phonefeed.js zet dan zelf de klok van de kaart stil.
export function gastTelefoonMeldingen(world) {
  const l = world && world.phoneNotifications;
  if (!Array.isArray(l)) return 0;
  let weg = 0;
  for (let i = l.length - 1; i >= 0; i--) if (l[i] && l[i].story) { l.splice(i, 1); weg++; }
  return weg;
}

export function updateGastLokaal(world, dt = 1 / 60) {
  gastZonderOpeningWacht();
  gastTelefoonMeldingen(world);
  if (!world.pigeonMode && !world.heliRun && !world.balloonRide) { // zoals in updateGameplay
    try { updateSikkomFeed(dt, world); updatePhoneFeed(dt, world); } catch (e) { /* de telefoon is bijzaak: de gastlus loopt door */ devWarn('coopgastlokaal', e); }
  }
  try { updateNieuws(dt, world); } catch (e) { /* het nieuws is bijzaak */ } // S15 (#1474): de nieuwsticker ook bij een gast, met de wereld van wie het spel opende
  try { if (starsRisen(starWatch, world.wanted)) recordStarSafe(world); } catch (e) { devWarn('coopgastlokaal.naam', e); } // elke nieuwe ster kost deze gast zelf een stukje van zijn naam
  try { updatePraatTerugGast(world, dt); } catch (e) { devWarn('coopgastlokaal.praat', e); }
  try { updateLivingWorld(dt, world); } catch (e) { devWarn('coopgastlokaal.livingworld', e); } // G44: herkend worden naar je eigen verhaal, je eigen radionieuws
  try { updateFaunaInstances(dt, world); } catch (e) { devWarn('coopgastlokaal.fauna', e); }
  try { updateCityDressing(dt, world); } catch (e) { devWarn('coopgastlokaal.dressing', e); } // G46: de posters, borden en kramen van de stad van de gastheer
  const input = world.input;
  if (world.coopWedstrijd && wedGastTik(world, dt)) return true; // een race tegen de anderen op zijn eigen scherm (#443): de invoer is van de kart
  if (wedGastBaanTik(world, dt)) return true; // een baanwedstrijd: hij vaart zelf mee; Backspace stopt voor hem (#443)
  if (!input || world.paused || isShopOpen()) { world.coopAanvalKnop = false; world.coopZichtKnop = false; world.scoped = false; return false; } // geen aanval vanuit een menu of winkel
  try { updateContextHints(dt, world); } catch (e) { devWarn('coopgastlokaal.hints', e); } // #1615 (C028): de uitleg bij voertuig, wapen en minigame ook voor een gast
  updateExploration(dt, world); // #825: een gast ontdekt op zijn eigen scherm, in zijn eigen profiel
  try { updateAaien(dt, world); } catch (e) { /* aaien is bijzaak */ devWarn('coopgastlokaal', e); } // S15 (#1474): een aai bij een gast loopt op zijn eigen scherm
  try { updateVerkenningGast(dt, world); } catch (e) { /* verkennen is bijzaak: de rest van de gastlus moet doorlopen */ devWarn('coopgastlokaal', e); } // #1464: kaart, wijken, album
  const n0 = world.coopNet;
  gastWapenTik(world, dt, (ev) => { try { if (n0 && n0.role === 'client' && n0.session && n0.session.sendEvent) n0.session.sendEvent(ev); } catch (e) { /* de verbinding is er even niet */ } }); // je wapen en je aanvalsknop (#434)
  // de muis draait de camera (player.js doet dat niet voor een gast, #388); niet tijdens een filmpje met een eigen camera
  if (input.lookActive && input.lookActive() && !world.cameraOverride && input.mouse) {
    const scoped = world.scoped ? 0.3 : 1;
    world.camYaw = gastKijkHoek(world.camYaw ?? (hoofdspeler(world) && hoofdspeler(world).angle), input.mouse.dx, getSettings().mouseSensitivity * scoped);
    const omgekeerd = getSettings().invertY ? -1 : 1; // dezelfde richting als bij de gastheer (scene3d.js)
    gastKijkHoogte(world, input.mouse.dy, getSettings().mouseSensitivity * scoped * omgekeerd); // omhoog en omlaag kijken (#434)
  }
  if (input.wasPressed('o') && world.coopCutBezig != null) { input.consume('o'); if (!groepAkkoord(world, 'overslaan', null, () => {}, null)) world.addMessage('Voorstel niet verstuurd. Je kunt het filmpje zelf overslaan met {SPACE} vasthouden.', 4); } // #1565: een filmpje voor iedereen overslaan stel je voor, het is geen recht van wie het spel opende
  if (input.wasPressed('o') && world.coopHostMissie && world.coopHostMissie.actief) { input.consume('o'); if (!groepAkkoord(world, 'verhaalstap', null, () => {}, null)) world.addMessage('Het voorstel is niet aangekomen. Probeer het zo nog eens.', 4); } // besluit 11 (13-12): een verhaalstap overslaan is een voorstel van elke speler, geen recht van wie het spel opende
  if (input.wasPressed('o') && world.coopInVoertuig && !(world.coopHostMissie && world.coopHostMissie.actief)) { input.consume('o'); gastBus(world, 'deur'); } // de deuren van de bus: alleen het hulpje of de chauffeur (coopbus.js, #444)
  const inTrein = !!(world.coopTrein && world.coopTrein.aan); // je rijdt mee in de trein van de gastheer (#492)
  gastCabineTik(world);
  if (inTrein && world.coopTrein.rol === 'machinist') gastRijToetsen(world, input, dt); // je bestuurt zelf een trein (#1584): de host rijdt hem met jouw toetsen
  if (input.wasPressed('o') && inTrein && !(world.coopHostMissie && world.coopHostMissie.actief)) { input.consume('o'); gastTrein(world, 'deur'); } // de deuren: de conducteur (#492)
  if (input.wasPressed('k') && inTrein) { input.consume('k'); gastTrein(world, 'waak'); } // de waakzaamheidsknop: de conducteur (#492)
  if ((inTrein || world.trainWalk) && gastTreinTik(world, dt)) return true; // T: lopen door de trein, E: een kaartje controleren (#492)
  const bezig = updateActivitiesGast(dt, world) || postgameGastBezig(world); // hengelen, pannenkoeken bakken, de beiaard (#429) en een duel van Jelle: op je eigen scherm
  meldBezig(world, bezig);
  try { updateContextHints(dt, world); } catch (e) { devWarn('coopgastlokaal.hints', e); } // #1615: de eerste-keer-uitleg bij een wapen of minigame ook voor een gast (zijn eigen scherm en gezien-lijst)
  if (bezig) return true;
  if (gesprekActive()) return true; // F4j: een gesprek met Beppe loopt (E, Enter, 1-3: beppe_gesprek.js tickGesprek, uit Beppe's tik); de E hoort bij het gesprek, niet bij instappen
  if (tryUitkijk(world)) return true; // #1401: H bij een inbraak van een medespeler: de bewoner afleiden (Shift: waarschuwen)
  if (gastPraatTerug(world)) return true; // golf4-g2: toets 0, iemand groeten of aanspreken; het antwoord is een los ballonnetje op je eigen scherm
  const e = input.wasPressed('e') || input.wasPressed('f');
  // meedrukken op de keuze of timing van de gastheer (#525): vóór E, want bij een timing is E een van de
  // paneeltoetsen en dan hoort hij bij het paneel, niet bij instappen
  const mag = (id, uitz = false) => gastRouteVoorWereld(world, id, uitz); // de tabel van gastinteractie.js: een gast in een voertuig van de gastheer neemt geen startroute (p.inVehicle is bij een gast nooit gezet)
  if (mag('paneel') && gastPaneel(world, input)) { input.consume('e'); input.consume('f'); input.consume(' '); return true; }
  if (input.wasPressed('r') && guestGarageAt(world)) { // G45: overspuiten in de werkplaats van een garage; #1560: Shift+R kiest de kleur, R spuit hem (guestpaint.js)
    input.consume('r');
    const k = guestPaintKey(world, PAINTS, !!(input.isDown && input.isDown('shift')));
    if (k.tekst && world.addMessage) world.addMessage(k.tekst, 3);
    if (k.spray) gastOverspuit(world, k.kleur);
    return true;
  }
  if (!e) { tryShopInteract(world); return false; } // R: lak en tuning (een melding)
  if (mag('opstaan') && gastZitKeuze(world, true)) { input.consume('e'); input.consume('f'); return gastZit(world, 'op'); } // wie zit, staat op met E: de gastheer laat hem opstaan (#1400)
  // in een voertuig van de gastheer is E uitstappen: geen winkel, horeca, activiteit, uitkijkpunt of bankje bij de stoeprand waar het voertuig
  // stilstaat (F3b, testbank rijden8: de gast drukte E bij stilstand en bleef zonder melding zitten). Wedstrijd, bijbaan en opdracht blijven voorgaan.
  const zitIn = !!world.coopInVoertuig;
  if (mag('winkel') && tryShopInteract(world)) return true;
  if (mag('automaat') && tryMachineInteract(world)) return true;
  if (mag('horeca') && tryHorecaInteract(world)) return true;
  if (mag('loket') && gastLoketE(world)) return true; // #1563: een gast reist zelf vanaf een halte of standplaats (eigen scherm, eigen geld, de klok springt niet)
  if (mag('beppetuin') && tryBeppeGardenInteract(world)) return true;
  if (mag('controle') && tryControle(world)) return true; // G17 (#1460): de perronronde van een gast loopt op zijn eigen scherm, met zijn eigen loopbaan en geld (kaartjescontrole.js) // F4j: Beppe's deur, kamer en bankjes: lokaal, uit het eigen verhaal en profiel; de gastheer zet alleen het lichaam door de deur
  if (mag('postgame') && tryPostgameInteract(world)) return true; // een duel van Jelle starten bij zijn plek: eigen start, eigen voertuig, eigen score en beloning (golf2 p22b)
  if (mag('parkeerpaal') && tryParkeerpaalInteract(world)) return true; // #1460: parkeertijd kopen: de host beoordeelt het voertuig van de gast en antwoordt, het geld is van de gast
  if (mag('wrakduik') && tryWrakduikInteract(world)) return true; // G17 (#1460): wrakduiken op je eigen scherm, ook vanuit de boot van een ander; de vondst is van jou
  if (mag('wedstrijd', true) && wedGastE(world)) { input.consume('e'); input.consume('f'); return true; } // een wedstrijd starten bij het startpunt: een verzoek aan wie het spel opende (#452)
  if (mag('bijbaan', true) && bijbaanGastE(world)) { input.consume('e'); input.consume('f'); return true; } // een bijbaan samen: een baan starten bij een startpunt of een krant gooien (#452)
  if (mag('missie') && missieGastE(world)) { input.consume('e'); input.consume('f'); return true; } // je eigen verhaalopdracht starten bij zijn startpunt: een verzoek aan wie het spel opende (#452)
  if (mag('drop') && gastDropE(world)) { input.consume('e'); input.consume('f'); return true; } // een drop van de host oppakken (policedrop.js, eigenaar 11-12)
  if (zitIn && mag('uitstappen')) { input.consume('e'); input.consume('f'); return gastGebruik(world); }
  if (mag('activiteit') && tryActivityInteractGast(world)) { input.consume('e'); input.consume('f'); return true; } // een lokale activiteit start; de andere geven een melding
  if (mag('aaien') && tryAaien(world)) return true; // S15 (#1474): een kat of hond van wie het spel opende aaien; lokaal, het dier daar verandert niet
  if (mag('uitkijkpunt') && tryViewpointInteract(world)) { input.consume('e'); input.consume('f'); return true; } // #825: een uitkijkpunt onthult de streek
  const zit = mag('zitplek') ? gastZitKeuze(world) : null; // een vrije zitplek dichtbij: de gastheer zet hem erop, als niemand er al zit (#1400)
  if (zit) { input.consume('e'); input.consume('f'); return gastZit(world, zit); }
  input.consume('e');
  input.consume('f');
  if (!mag('instappen')) return false; // het laatste anker: instappen of meerijden via de gastheer (in een voertuig was uitstappen hierboven al aan de beurt)
  return gastGebruik(world);
}

