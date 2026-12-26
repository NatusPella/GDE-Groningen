// Samen spelen (#95): koppelt de netwerksessie (net/hub.js, net/session.js) aan de
// wereld, in de stijl van Watch Dogs 2, voor N spelers (minimaal 4, tot 8). Je kunt
// op elk moment iemand uitnodigen (host) of aansluiten (gast). De host (Tammo)
// simuleert en bewaart zijn eigen spel zoals altijd; elke gast is een eigen figuur
// (plek 1 en hoger, #502) en de computermetgezel (Tessa) blijft bij de host. Iedere gast
// houdt zijn EIGEN voortgang: zijn geld, spullen en prestaties blijven van hem,
// de sessie schrijft zijn save niet en bij vertrek komt hij terug op zijn eigen
// plek. NIET in een echt spel gezien: het verhaal, de missies en de voertuigen
// van de host zijn er voor gasten nog niet bij.

import { ClientSession, PROTO } from './net/session.js';
import { worldTiles } from './net/protocol.js';
import { interpDelayVoorPvp } from './net/interp.js';
import { HostHub } from './net/hub.js';
import { VERSION } from './version.js';
import { setFixedCharacters, applyHostState, makeClientInput, ensureFigure, removeFigure, figures, applyOwnFigure, ownSlot } from './coopclient.js';
import { figureWish, figureBlock, figureName, joinNotice, cleanFigure, figureOf, holderOf, takenReason, OWN_FIGURE } from './multiplayerfigure.js';
import { bindCoop } from './coopglue.js';
import { ververs } from './spelersregister.js';
import { partnersInfo, createPings, addPing, tickPings, pingEvent, vergeetPings } from './partnerhud.js';
import { getDifficultyLevel } from './difficulty.js'; // #1169: het niveau van de wereld in het welkom
import { WORLD_OPTIONS, cleanWorldProposal, applyWorldProposal, describeWorldProposal } from './difficultyvote.js'; // #1169: een gast stelt de wereldmoeilijkheid voor
import { holdBeleid, vereistVoor, leesLijstEvent, leesOutfitsEvent, voegOutfitsSamen, leesWelkomstLijst, lijst, zetAvatar, zetFiguur } from './coopplayers.js';
import { cameraRelative, stepSlot2, sharedCamera } from './coop.js';
import { coopStep, missieGastVerzoek } from './coopglue.js';
import { gateOn, setGate, hekBericht, markeerStartSamen } from './coopgate.js'; import { maakLaadSync, geladenEvent } from './multiplayerloadsync.js'; // #1709, #1711: wie heeft zijn wereld geladen
import { WIEL_TEKST, WIEL_HOST_TEKST, WIEL_VERZOEK_S, kanUitstappen, paneelIndrukken, recenteDruk, onthoudDruk } from './coopgast.js';
import { nieuwCutVerzamelaar, cutGastSpeel, cutGastStop, cutDeelDoorgeven, cutGastDoorspelen, cutGastVervangen, cutGastBezet, cutGastWacht, cutGastWachtTik, leesCutTijd, cutSpoor } from './coopcut.js';
import { jnAntwoord, jnKlaar, activeCoopPrompt } from './jnvraag.js';
import { inbraakEvent, verwerkInbraak, wisInbraak } from './multiplayerinbraak.js';
import { uitkijkHost } from './inbraakuitkijk.js'; // #1401: een medespeler als uitkijk bij een inbraak
import { parkeerVraag, parkeerHost, parkeerAntwoord, wachtOntvang } from './multiplayerparkeren.js'; // #1460: een gast koopt parkeertijd bij een Parkeerpaal
import { getSettings as parkeerInstelling } from './settings.js';
import { sorryEvent, sorryHost, sorryAntwoord } from './multiplayersorry.js'; // #1692: een gast zegt sorry tegen een bellende getuige
import { verzamelExtra, codeerExtra, leesExtra, nieuwGeheugen, nieuweStand, pasExtraToe, doelenVan } from './coopextra.js';
import { maakGroepen, begin as groepBegin, zetStand as groepZet, beeindig as groepBeeindig, ruimOp as groepRuimOp, groepen as groepLijst, doelenVoor as groepDoelenVoor, groep as groepRecord, leiderVan as groepLeider, groepVan as groepVanSlot } from './coopmissie.js';
import { figuurPlekken } from './meerijhost.js'; export { figuurPlekken };
import { wapenCode, aanvalCode, volgendeStoel, stapSprong, BUK_TEMPO, KNOP_SPRING } from './coopspeler.js'; import { figureSit, stepSit, sitRecord } from './sitspots.js'; // zitten op stoelen, banken en bankjes (#1400)
import { getCombatEffect } from './combateffect.js';
import { wapenVan, wapenVerwerk, wapenWeg, wapenAllesWeg, wapenTick, gastWapenWeg } from './coopwapen.js';
import { voertuigId, verzamelEntiteiten, leesEntiteiten, missieBericht, leesMissieBericht, missieTekst, sceneBericht, leesSceneBericht, sceneLeeg, filmpjeTekst } from './coopworld.js';
import { verhaalRol, openerNaam, charInfo } from './coopplayers.js';
import { KLOK_EVERY, klokEvent, leesKlokEvent, KlokVolger } from './net/speelklok.js';
import { HASH_EVERY, viewOf, hashEvent, leesHashEvent, DesyncMonitor } from './net/desync.js';
import { MOI_TOETS, MOI_ZIN, MOI_UITLEG, moiActie, contextPlek } from './multiplayergelijken.js'; // #1690
import { PING_TOETSEN, PING_TEKST, pingPlek, pingMarkers, pingRegel, afzender as pingSender } from './coopping.js';
import { nieuweAvond, noteStemming, toonAvond } from './avondoverzicht.js'; // #1690
import { receivePhrase, readPhrase, phraseEvent, createPhraseState, allowPhrase as zinNeemOp, mayReceive as zinMag, toggleMuteState as zinWisselStand, muteStateOf as zinStandVan, forgetSender, PHRASE_TTL, emoteGebaar, EMOTE_DUUR } from './multiplayerphrases.js';
import { readTune, tuneEvent, tuneRecipients, createRadioGroup, tunePace, receiveTune, groupLeave, groupChannel, groupFootReset, tuneAfterBoarding } from './radiogroup.js';
import { goalEvent, readGoal, receiveGoal, answerGoal, openGoal, createGoalState, recipients as doelOntvangers, defaultReach, roleInVehicle, occupancyOf, goalPace } from './multiplayergoal.js';
import { spelersRijen, groepenVoor, wegMelding } from './coopspelers.js'; import { stapGastZwem, GAST_ZWEMTEMPO } from './coopzwem.js'; // een gast zwemt en duikt (#1579)
import { maakMeedoen, opdrachtSleutel, standVan, begin as meedoenBegin, einde as meedoenEinde, antwoord as meedoenAntwoord, tik as meedoenTik, loopVrij, krijgtDeel, maakUitnodiging, uitnodigingTekst, toeschouwerTekst, LATE_GRENS, laat as meedoenLaat, bevestig as meedoenBevestig, teLaat as meedoenTeLaat, tweedeKans as meedoenTweedeKans, meespelers, vergeetSlot as meedoenVergeet } from './coopmeedoen.js';
import { stapVanMissie, geldigeStap, uitslagTekst } from './coopverhaal.js';
import { gastVerhaalStatus, gastVerhaalSchrijf, gastVerhaalHerlaad, gastBoekIds } from './savehook.js';
import { zetBezig, bezigVanEvent, leesBezigVan, bezigId, BEZIG_NAAM } from './coopbezig.js';
import { duelLokaal, wisLokaalDuel, eigenWagen, wisEigenWagen, brugVraagEvent, leesBrugVraag, brugVraagMag, kiesBrug } from './coopduel.js'; // de duels van Jelle bij een gast (golf2 p22b)
import { getMovableBridges, requestOpening } from './movablebridges.js';
import { leesHuizen, zetHuizen, lijstEvent, leesLijst, spelerWeg as huizenSpelerWeg, resetHuizenTik } from './coophuizen.js'; // op bezoek bij het huis van een medespeler (#1561)
import { duelPoseHost, duelVolgerWeg, duelVolgersOpruim, zonderEigenVolger } from './coopduelvoertuig.js'; // het skûtsje of de brommer van een gast voor de anderen (golf2 p22b)
import { WEER_EVERY, weerEvent, leesWeerEvent, pasWeerToe } from './coopweer.js';
import { loopbaanGast } from './loopbaanlive.js';
import { farmWageHook } from './latehooks.js'; // het open loon van een gast op de akker van de gastheer (G11, boerderijwereld.js)
import { maakRegister, zetPlek, leegRegister, bouwFoci, losBesluit, FOCI_MAX } from './coopfoci.js';
import { tileIndexOf, tileKey } from './gdt.js';
import { wisselEvent, wisselTik, zetCoopNet, wisselVangtWeg, hostWeggestemd, erfGezocht, handoverRunning } from './coophostwisselnet.js'; // het spel overdragen (#439); die module importeert dit bestand terug, maar gebruikt het pas bij een aanroep
import { runReset } from './lifecycle.js';
import { isAfwezig, stemAfwezig, leesStemVerzoek, stemVerzoekEvent, zachtAlleen, stemBegin, stemAntwoord, stemVerval, stemTik, stemEvent, stemUitslagEvent, stemAntwoordEvent, leesStemEvent, leesStemAntwoord, leesStemUitslag, stemVraagTekst, stemUitslagTekst, STEM_HOST, STEM_TEKST, stemKeuzeBegin, keuzeStemSec, schoneHelptijd, stemKeuzeAntwoord, stemKeuzeTik, stemKeuzeVerval, KEUZE_TEKST, eigenNaam } from './coopgroep.js';
import { zichtbaarWanted, GEZOCHT_TEKST, hudWanted, wantedVan, zetWantedVan } from './coopgezocht.js'; import { guestPickupAtHost, leesWapenOp, applyPickup, POLICE_PICKUP_WHY } from './policedrop.js'; import { noteWantedWhy } from './wantedwhy.js'; // een drop oppakken als gast (besluit eigenaar 11-12; op één regel: de spec wijst naar regelnummers verderop)
import { reisHost, reisOk, maakReisPlekHaak } from './multiplayerreis.js'; // een gast reist via de kaart (G4, 10-12)
import { onKaartdeel } from './fogshare.js'; // playtest 19-12: een speler deelt zijn ontdekte kaart met de groep
import { gastNeerTik, gastNeerHost, ligtNeerGast, gastSchade, gastOpgestaan, gastNeerTerugval, gastGepaktBoete, missieGroep } from './coopgastneer.js'; // een gast kan neergaan en staat op bij de groep (S13)
import { noteMoney } from './finance.js';
import { earnMoney, chargeMoney } from './wallet.js'; // #1653: de schrijfpoort van world.money
import { bekendFactor } from './gepaktinzet.js';
import { hostOutfitShake, hostPaint, guestPaintAnswer, readPressure, setGuestPressure, guestPressureTick, WANTED_GUEST_TEXT } from './multiplayerwanted.js'; import { policeSees } from './crime.js'; import { heatFactorNow } from './reputationlive.js'; // G45: kleren, lak en politiedruk van een gast
import { EVENT_KINDS } from './streetevents.js'; import { recordUnique } from './achievements.js'; import { noteKnal } from './knal.js'; import { noteFlitsRecord } from './flitsrecordlive.js'; import { gastFlitsBoete, FLITS_TEKST } from './flitspaalrules.js'; import { omverGastGeld, OMVER_GAST_TEKST } from './omverrules.js'; import { beleidBoetekorting } from './beleidswinkel.js'; // flitspaal en omverrijden per speler (G14, #429)
import { gebeurtenisId, maakBoekhouding } from './coopbeloning.js'; // beloningen per gebeurtenis, één keer toegekend (#448)
import { bonusDelen, GROEPSBONUS_UITLEG } from './groepsbonus.js'; // #685: de groepsbonus zichtbaar splitsen in de beloning
import { samenWaarschuwing } from './coopstatus.js'; // wat nog niet samen werkt: een melding voor de gast
import { teamDown } from './cooproles.js'; // een opdracht faalt pas als alle meespelers neer zijn (#452)
import { verrekenBeloning, verrekenEinde } from './coopdeel.js'; // verrekening per gebeurtenis en bij het einde (#448)
import { saveGame as bewaarNu } from './savehook.js';
import { coopVanModel } from './vehicleregister.js'; // de stoelen en passagiers per voertuigmodel (#452)
import { assistFactors } from './assist.js';
import { getSettings } from './settings.js';
import { zetLijstBezig } from './lijstbezig.js';
import { driveButtons, driveExtra, resetDriveButtons } from './multiplayerdrivebuttons.js';
import { OFFENCE_KINDS, gastVerkeersboete } from './offences.js';
import { gastPlafond } from './coopplafond.js';
import { ontvangStraatKans, hostStraatDeed } from './streetactionnet.js';
import { playerBusy } from './busy.js';
import { profielNaam, profielKleur } from './lobby.js';
import { gastResetAlles } from './gastreset.js';
import { wedHostTik, wedHandleGast, wedHandleHost, wedGastReset, zetWedHaken } from './multiplayerwedstrijd.js';
import { wedKaartTik } from './coopwedstrijd3d.js';
import { bijbaanStart, bijbaanBeloning, bijbaanEind, bijbaanHelpers, bijbaanStemmers, bijbaanHostTik, bijbaanGastTik, bijbaanGastReset, bijbaanGastStop, bijbaanHandleGast, bijbaanHandleHost, bijbaanVoorNieuwe, bijbaanWeg, bijbaanHostMee, bijbaanAantal, zetBijbaanHaken } from './coopbijbaan.js';
import { maakPvp, wisselPassief, zetPassiefStand, verwijderSpeler, passiefEvent, passiefVanEvent, leesPassief, leesPassiefVan, pvpSchadeEvent, isPassief, pvpAanDeGang, PVP_TEKST } from './cooppvp.js'; // passieve stand en spelers tegen elkaar (#447)
import { arenaLoopt, ARENA_TEKST } from './pvparena.js';
import { pvpGastRaak, pvpDoodVerwerk, pvpArenaGastBericht, pvpArenaGastMelding, pvpArenaGastTik, pvpArenaAntwoord, pvpArenaReset } from './multiplayerpvpwereld.js';
import { busCoopActie, busCoopValideerE } from './coopbus.js';
import { zetBestuurHaken, bestuurWissel, bestuurGebruik, bestuurTick, bestuurLos, bestuurAllesLos, bestuurt, trekGast, gastLichamen, stuurGebaar } from './coopbestuur.js';
import { ballonFiguur } from './multiplayerballon.js'; // een gast in de ballonmand van de gastheer (G19)
import { gastStartDienst, gastToetsen, ruimRijderOp, ruimAlleRijdersOp, tikRijders, zetDeurWaak } from './treinrijders.js'; // een gast die zelf een trein bestuurt (#1584)
import { treinGebruik, treinUit, treinTick, treinStop, treinVan, treinVanSlot, gastTreinWeg, treinLoopPlek, treinLoopWeg, TREIN_TEKST } from './cooptrein.js'; // een gast als conducteur of passagier in de trein van de gastheer (#492)
import { may as treinMay } from './treincoop.js'; // de conducteur bedient de deuren en de waakzaamheid (#492)
import { nieuweDeelStaat, bezorgVraag, bezorgHost, bezorgWeg, bezorgAllesWeg, bezorgIntrek, bezorgIntrekHost } from './coopbezit.js'; // eigen voertuigen meenemen en delen (#449)
import { convoyEvent, convoyPlayerLeft, convoyReset, convoyTick } from './vrachtkonvooinet.js'; // het konvooi en de overdracht van een oplegger van de vrachtloopbaan (#1576): een gebeurtenis met k 'vk'; een oude client negeert hem
import { farmEvent, farmTik, farmReset, farmLeave, openFarmMultiplayer } from './farmmultiplayer.js'; // samen boeren: maatschap, een veld per vak, machines delen (k 'farm')
import { wedEvent, wedTik, wedReset } from './wedstrijdnet.js'; // de oogstwedstrijd tegen elkaar (#1380): een gebeurtenis met k 'wed'
import { handelEvent, handelLeave, handelReset, handelTik } from './loopbaanhandelnet.js'; // handel tussen spelers (#1380): een gebeurtenis met k 'handel', net als 'crew'
import { crewEvent, crewLeave, crewReset, crewTik } from './loopbaansamennet.js'; // samen in een club of op een erf (#1380): een gebeurtenis met k 'crew'; een oude client negeert hem
import { clubEvent, clubLeave, clubStop } from './voetbalclubnet.js'; // de clubberichten tussen spelers (#1374, voetbalclubnet.js): voorstellen, antwoorden, overdrachten; een oudere client negeert ze
import { bezitEvent, bezitLeave, openBezitNet, stopBezitNet } from './bezitnet.js'; // de claims van Bezit (epic #1095, #1104): een gebeurtenis met k 'bezit'; een oude client negeert hem
import { KICK_VERBOD_MS, KICK_TEKST, kickBegin, kickAntwoord, kickAfwezig, kickVerval, kickTik, kickMag, kickNoteer, maakKickStaat, maakVerbod, kickUitslagTekst } from './multiplayerkick.js'; // kicken is een stemming van de anderen (#1569, ADR 0069)
import { lichaamVan, startPlek, isKoploos } from './net/koploos.js'; // een gastheer zonder lokale speler (#450)
import { heistRolGebruik, heistGastTik, isRolstap, rolDeelnemers } from './heistrollen.js'; // de rolstap van de inbraak in Samen spelen (#438)
import { activeStage, getMissionDefs } from './missionquery.js'; // de lopende stap van de opdracht (#438)
import { hoofdspeler } from './players.js'; // de speler van dit apparaat (#500)
import { impactAudience, blastStrength, klapBody, blastBody, klapFromNet, klapDue, rijbonusFromNet, rijbonusDue, makeGuestDriveFeel, guestDriveFeelTick, uitslagMoment } from './multiplayerfeel.js'; // game feel per speler: klap, landing, rakelings en sprong van een gast (13-12)
import { nearText, jumpText } from './rakelings.js';
import { vehicleContacts, feelImpact } from './vehicleimpact.js';
import { chipPopup } from './stunthud.js';
import { showBigMoment, momentVanBanner } from './bigmoment.js'; // de uitslag van een gezamenlijke opdracht als moment bij elke meespeler
import { hapticEvent } from './haptics.js';
import { recordStat, setStatMax } from './achievements.js';
import { hitNetBody, hitFromNet, hitNetDue, makeHitMark, markHit } from './combatfeel.js'; // raakbevestiging voor de kogel van een gast (#1290)
import { isMeerijtip, trekMeerijtipIn, MEERIJTIP_KEY } from './multiplayermeerijcam.js';
import { localOutfitCode, cleanOutfitCode, onLocalOutfitChange } from './clothing.js'; import { zetGroepWarpHaken } from './groepwarp.js'; // een warp of de vluchtboot neemt de gasten mee (audit speelbaarheid 23-11)
import { localUiterlijkCode, cleanUiterlijkCode } from './uiterlijk.js'; // karaktermaker: huid, lengte en ogen gaan als korte code mee
import { devWarn } from './devwarn.js';
import { hostTick as groepenHostTick, hostMessage as groepenHostMessage, readEvent as groepenLees, hostNet, uitnodigingTik as groepenUitnodigingTik, meldAntwoord as groepenMeldAntwoord } from './storygroupsnet.js'; // parallelle verhalen (#1708)
import { recipientsFor as groepOntvangers, sendTo as groepStuur, allTogether as groepAllesSamen } from './groupscene.js'; // een filmpje of dialoog is van de groep (#1710)
import { wisVoertuigVoorspelling, voertuigParamsBericht, zetVoertuigParams, VPARAM_ELKE_S } from './multiplayervoorspel.js';
import { euro as geldEuro } from './geldtekst.js';

// (#684) De positieve "samen kan"-kaart naast de eerste "Meedoen?" is HUD-werk (samenplan.js →
// hudcards.js) en dat laadt niet in elke Node-test. main.js zet de haak, net als bij de bestuurhaken;
// zonder haak (tests, koploze host) gebeurt er niets.
let samenKanHaak = null;
export function zetSamenKanHaak(fn) { samenKanHaak = typeof fn === 'function' ? fn : null; }

export const CAPS = ['scene', 'spelers', 'snaptijd', 'pvp']; // wat dit spel kent; uitbreidbaar (net/session.js negotiate). snaptijd: de tijd van een snapshot (ms van de klok van de host) staat in de kop, #434
export const REMOVE_DELAY = 0.5; // s tussen "je bent verwijderd" en het verbreken
export const MAX_REWARD = 1000000;
export const FIGUUR_INSTAP_AFSTAND = 9; // m: de 3e en 4e speler stappen in als het voertuig van de gastheer zo dichtbij is (#372)
export const CAMERA_DELEN = false; // Tammo en Tessa delen geen camera meer: elke speler heeft zijn eigen scherm en muis; het midden tussen beiden zette de camera verder weg en scheef (#388)
export const VAST_TERUG_S = 4;  // s vast in water of een muur voor de gastheer de figuur op een droge plek bij hemzelf zet
export const TREK_WACHT_S = 0.35; // s tussen twee trekpogingen van dezelfde gast: een begrensd bericht (#459)
export const WACHTWOORD_MAX = 32; // tekens: een wachtwoord per sessie (#450), alleen in het geheugen van de gastheer
export const VERBODEN_MAX = 64;   // verbannen tokens die de gastheer onthoudt (tot hij opnieuw start): geen namen of adressen

// De tegelhash komt van de aanroeper (manifest van de wereld); story = verhaalboog.
// De online-avatar (#455) reist mee: de naam en kleur uit de instellingen van dit
// apparaat, zodat de host ze in de spelerslijst kan zetten en de anderen ze zien.
// Zonder naam gaat er niets mee (dan geldt de naam van de figuur).
export function handshakeInfo({ tiles, story }) {
  // ('-': the loaded world's identity instead, tileworld.js worldTilesId: another world build, with or without the relief, is refused)
  const info = { game: 'gde', proto: PROTO, version: String(VERSION), tiles: String(tiles === '-' ? worldTiles() : tiles), story: String(story) };
  const p = onlineProfiel();
  // de kleding van dit apparaat (clothing.js): een korte code, optioneel; een oudere client negeert het veld
  const outfit = localOutfitCode();
  const ui = localUiterlijkCode(); // alleen als de speler zijn uiterlijk koos: anders blijft het bericht gelijk aan dat van een oude client
  if (p.naam || outfit) info.avatar = { ...(p.naam ? { naam: p.naam, kleur: p.kleur } : {}), outfit, ...(ui ? { ui } : {}) };
  return info;
}
function onlineProfiel() {
  try {
    const s = getSettings();
    const r = profielNaam(s.onlineNaam);
    return { naam: r.ok ? r.naam : '', kleur: profielKleur(s.onlineKleur) };
  } catch (e) { return { naam: '', kleur: profielKleur('') }; }
}

// Draait deze wereld als gastheer zonder lokale speler (een dedicated server, #450)?
export const isKoploosHost = (world) => isKoploos(world && world.coopNet);

// Kan deze speler nu aansluiten? De gast verlaat zijn wereld, dus niet midden in iets.
export function canJoin(world) {
  const p = hoofdspeler(world);
  if (!p) return { ok: false, reason: 'Het spel is nog niet klaar.' };
  if (p.inVehicle) return { ok: false, reason: 'Stap eerst uit je voertuig.' };
  if (world.pigeonMode) return { ok: false, reason: 'Stop eerst met de duif-modus.' };
  if (world.cameraOverride || world.pendingRespawn || p.ragdoll) return { ok: false, reason: 'Wacht tot het filmpje of het herstel klaar is.', filmpje: !!world.cameraOverride && !world.pendingRespawn && !p.ragdoll }; // filmpje: je eigen opening of scène, die je kunt overslaan (samenpanel.js)
  return { ok: true };
}

// Een passagier (de metgezel in het voertuig van de host, of een gast als figuur in `inVeh`) behoudt zijn eigen x en y
// van vóór het instappen; zijn plek is die van het voertuig. Sinds #502 geldt dat voor elke gast, niet alleen plek 1.
const posOf = (b) => (b && b.inVehicle && Number.isFinite(b.inVehicle.x) && Number.isFinite(b.inVehicle.y) ? b.inVehicle
  : b && b.inVeh && Number.isFinite(b.inVeh.x) && Number.isFinite(b.inVeh.y) ? b.inVeh : b);

// De springknop van de gast: ingedrukt, of net aangetikt (een tik korter dan een invoerpakket van 1/30 s gaat anders verloren)
function springKnop(n, inp, dt) {
  if (inp && inp.wasPressed && inp.wasPressed(' ')) n.springTik = 0.1;
  else if (n.springTik > 0) n.springTik -= dt;
  return !!(inp && inp.isDown && inp.isDown(' ')) || n.springTik > 0;
}

// Een extra speler in het voertuig van de gastheer krijgt een eigen stoel (2 en hoger; 0 is de bestuurder, 1 de bijrijder voorin, #434).
const vrijeStoel = (world, fig, v) => volgendeStoel(Object.values(figures(world)).filter((f) => f !== fig && f.inVeh === v).map((f) => f.stoel));

// Ligt dit lichaam achterover (een ragdoll die niet dood is)? De gasten zien hem dan als neergeslagen (#369);
// een oude val ruimt de ragdoll zelf op (ragdoll.js isKnockedDown), hier telt alleen de stand.
export function ligtNeer(b) { const rd = b && b.ragdoll; return !!rd && !rd.dead; }
// De echte gezondheid van een lichaam, begrensd zoals de codec hem kan dragen; zonder waarde 100.
const gezondheidVan = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(255, Math.round(v))) : 100);

// De record van één speler in het snapshot: plek, hoogte (springen), bukken, het voertuig met stoel, en wapen en aanval van de gastheer (#434).
// alive = dood of gepakt; down = achterover (een ragdoll) maar niet dood (#369).
export function spelerRecord(world, b, slot) {
  if (!b) return b;
  const q = posOf(b), veh = b.inVehicle || b.inVeh;
  const vo = veh && typeof veh === 'object' ? veh : null, inV = !!veh;
  const r = { slot, x: q.x, y: q.y, z: b.z || 0, angle: q.angle || 0, alive: slot === 0 ? !world.pendingRespawn : true, inVeh: inV, driver: (slot === 0 && !!b.inVehicle) || bestuurt(b), run: false, health: gezondheidVan(slot === 0 ? world.health : b.health), down: ligtNeer(b) || !!b.coopDown,
    vehicle: vo && !vo.isBalloon ? voertuigId(vo, 0) : null, crouch: !inV && !!b.crouching, seat: bestuurt(b) || (slot === 0 && !b.inVeh) ? 0 : (b.stoel | 0) || (slot === 1 ? 1 : 2), weapon: 0, attack: 0, ub: 0, ...sitRecord(b) }; // sit/sitH: wie op een bankje of stoel zit (#1400)
  if (!inV && (b.interiorRoom | 0) > 0) r.room = b.interiorRoom & 0xffff; // 19-12 (#1556): de verdieping/het appartement (multiplayerroom.js), gaat mee als kamercode
  if (slot === 0 && !inV && !r.sit && !(b.swimming || b.vault)) r.ub = (b.coopUpper | 0) & 0x7f;   // bovenlijfactie van de gastheer (zwaaien, dragen, ...), zie net/codec.js; wie zit heeft er geen
  if (slot === 0 && !inV && !(b.swimming || b.vault)) { // wat de gastheer in de hand heeft en zijn laatste aanval: de gast tekent het op de figuur van de gastheer
    r.weapon = wapenCode(world.weapon);
    const fx = getCombatEffect(), a = world.coopAanval || (world.coopAanval = { start: null, teller: 0 });
    if (fx && fx.start !== undefined && fx.start !== a.start) { a.start = fx.start; a.teller++; }
    r.attack = aanvalCode(fx, world.time || 0, a.teller);
  } else if (slot >= 1 && !inV) { // een gast met een wapen: wat hij in de hand heeft en zijn laatste aanval (coopwapen.js, #434)
    const wv = wapenVan(world, slot);
    if (wv) { r.weapon = wapenCode(wv.w); r.attack = aanvalCode(wv.fx, world.time || 0, wv.teller); }
  }
  return r;
}

// De treinen voor de gasten (#428): de gewone dienstregeling, maar ook een trein die een speler zelf bestuurt of net
// neergezet heeft (state 'player'/'parked'), want dat is juist de trein waar iedereen bij is: zonder hem zag een gast de
// trein niet waar de gastheer in zat (#436). Alleen een opdrachttrein blijft van het verhaal (die tekent de gast zelf).
// railway.js trekt three.js mee: main.js geeft de spoorwegen door (setCoopTreinen), zodat dit bestand in Node testbaar blijft.
let rails = null;
export function setCoopTreinen(r) { rails = r; }
function hostTreinen() {
  if (!rails) return [];
  const { getTrains, getRoutes, routePoint } = rails;
  const routes = getRoutes(), uit = [];
  for (const t of getTrains()) {
    const i = routes.indexOf(t.route);
    if (i < 0 || t.state === 'mission' || t.ambient) continue;   // een ambient trein rekent elke speler zelf uit de gezamenlijke klok
    const p = routePoint(t.route, t.c);
    // bit 32 in het id: een trein van het rooster die een speler overgenomen heeft (de gast rekent de andere uit de gezamenlijke klok, #1085)
    uit.push({ id: i + (t.pool && t.stolen && i < 32 ? 32 : 0), x: p[0], y: p[1], v: t.v * (t.dir || 1), halfLen: t.halfLen });
  }
  return uit;
}

// De trein van de gastheer als route-index, zodat een gast hem in zijn eigen spoorwegen kan terugvinden (#492).
function treinIdVan(world, trein = null) {
  const t = trein || (world && world.trainDriving);
  if (!rails || !t || !t.route) return null;
  const i = (rails.getRoutes ? rails.getRoutes() : []).indexOf(t.route);
  return i >= 0 ? i : null;
}

// sim-adapter voor de host: plek 0 = world.player, elke gast (plek 1 en hoger) = een eigen figuur (#502). De metgezel is
// alleen nog de computermetgezel (companion.js) en hoort niet bij een plek. Koploos (#450) heeft geen speler: dan slaat de
// snapshot plek 0 over en is plek 1 de eerste gast.
export function hostSim(world, roster, opt = {}) {
  const koploos = !!opt.koploos;
  const geheugens = new Map(); // per gast wat de extra wereld (coopextra.js) hem al vertelde
  const lichamen = () => {
    const l = [];
    if (!koploos) { const p = world.player; if (p) l.push(posOf(p)); }
    for (const s of roster().spelers) if (s.slot >= 1) { const f = lichaamVan(world, s.slot, true); if (f) l.push(posOf(f)); } // true: ook plek 1 is een figuur
    return l.filter((q) => q && Number.isFinite(q.x) && Number.isFinite(q.y));
  };
  return {
    // voetgangers (uiterlijk, lopen), dieren, verkeerslichten en kapotte objecten van de host (#428), per gast op maat
    extra(slot) {
      const bij = lichamen(); if (!bij.length) return null;
      const f = lichaamVan(world, slot, slot >= 1 ? true : koploos); // (#516) ook plek 1 is een figuur
      const oorsprong = f && Number.isFinite(f.x) && Number.isFinite(f.y) ? f : bij[0];
      let g = geheugens.get(slot); if (!g) geheugens.set(slot, g = nieuwGeheugen());
      const d = world.coopExtraDeps || {};
      // De doelen van de opdracht: per gast de groep waar hij bij hoort (#452). Zonder (nog) een groep de gewone bron (coopbronnen.js),
      // zodat de doelen bij de start van een opdracht niet één bericht lang leeg zijn.
      const groepenNu = world.coopGroepen ? groepLijst(world.coopGroepen) : [];
      // alle bronnen uit main.js gaan door, ook de duif (#525), de aanhanger (#1342) en de rekwisieten; een ontbrekende liet het stukje bij de gast stil
      const deps = { controllers: d.controllers ? d.controllers() : [], gebroken: d.gebroken, misc: d.misc, wereld: d.wereld, sprekers: d.sprekers, duif: d.duif, aanhanger: d.aanhanger, rekwisieten: d.rekwisieten, ...(groepenNu.length ? { doelen: () => groepDoelenVoor(world.coopGroepen, slot) } : null) };
      const extra = verzamelExtra(world, bij, g, deps), bytes = codeerExtra(extra, oorsprong);
      if (extra.overgeslagen && g.misc) for (const tag of extra.overgeslagen) g.misc.delete(tag); // paste niet in dit bericht: volgende ronde opnieuw proberen, niet pas na MISC_EVERY (audit 13-12)
      return bytes;
    },
    applyInput(slot, input) {
      if (!world.coop || slot < 1) return;
      // Elke gast is een eigen figuur die de gastheer simuleert; ook plek 1 (#502). De metgezel krijgt geen invoer meer.
      const f = ensureFigure(world, slot, null); f.input = input;
    },
    snapshot() {
      const p = world.player;
      const body = (b, slot) => spelerRecord(world, b, slot);
      const players = koploos || !p ? [] : [body(p, 0)];
      for (const s of roster().spelers) if (s.slot >= 1) { const f = lichaamVan(world, s.slot, true); const r = f && body(f, s.slot); if (r) players.push(r); }
      duelVolgersOpruim(world, now(world)); // een gast die niet meer vaart of rijdt laat zijn volger niet achter
      const ents = verzamelEntiteiten(world, players.filter(Boolean), { treinen: hostTreinen() });
      return {
        players: players.filter(Boolean),
        shared: { money: world.money || 0, wanted: zichtbaarWanted(world), clock: Number(world.time) || 0 },
        mission: { stage: (world.mission && world.mission.index) | 0, state: world.mission && world.mission.phase === 'active' ? 'run' : 'none', present: 3 },
        // voertuigen dicht bij een speler en het doel van de opdracht: de gasten zien de wereld van de host
        entities: ents,
        looks: ents.looks, // het uiterlijk van een paar voertuigen (roulerend, #428)
      };
    },
    fullState() { return { wanted: zichtbaarWanted(world) }; }, // het geld van de host is van de host
    vergeet(slot) { geheugens.delete(slot); }, // een plek komt vrij: de volgende speler krijgt alles opnieuw te horen
    stats() { let looks = 0; for (const g of geheugens.values()) looks += g.looks.size; return { geheugens: geheugens.size, looks }; }, // voor de duurtest
  };
}

function prepareCoop(world) {
  if (!world.coop) bindCoop(world, world.input);
  world.coopPings = world.coopPings || createPings();
  world.coopFigures = world.coopFigures || {}; // ook een gastheer zonder gasten heeft een lege figurenlijst (#554)
}
// #523: de missieketen hoort bij de sessie. De kleinste stabiele sleutel die er is, is de vaste id van de hub
// (`hub.id`, #450): één per sessie, dezelfde voor de gastheer en elke gast, en hij wisselt niet als spelers
// uit elkaar lopen (dat doen de interessegebieden wel) of als het spel wordt overgedragen (de kamer blijft).
// Zonder missies (een koploze testwereld) is er geen haak en blijft de keten waar hij was.
function zetKetenSleutel(world, key) {
  if (typeof world.coopKetenZet === 'function') world.coopKetenZet(key);
}
function endCoop(world) {
  bestuurAllesLos(world); wapenAllesWeg(world); gastWapenWeg(world); world.coopWapens = null; world.coopSchade = null; world.coopBoot = null; world.coopZit = null; // (#434) // een gast die stuurde laat het voertuig stil achter (#434)
  if (world.coop) { world.coop.remote = false; world.coop.remoteInput = null; world.coop.fixedChars = false; if (world.coop.prevLocal !== undefined) { world.coop.local = world.coop.prevLocal; world.coop.prevLocal = undefined; } }
  world.players = null; world.coopPartner = null; world.coopPartners = []; world.coopRoster = null; world.coopFigures = {}; world.coopHost = null; world.coopExtra = null; world.coopHostMissie = null; world.coopCam = null; world.coopScene = null;
  world.coopGroep = null; world.coopMissie = null; world.coopMissieAnder = null; world.coopGroepen = null; world.verhaalGroepen = null; world.verhaalNodig = null; world.vgRenummer = null; // de opdrachtstand per groep (#452); de parallelle verhalen (#1708)
  world.coopVrijLopen = false; world.coopUitnodiging = null; world.coopMeedoenNee = false; world.coopMeedoenJa = null; // (#429)
  world.coopFoci = null; world.coopFociInfo = null; // spelers uit elkaar (#429)
  world.coopPvp = null; world.coopPvpSchade = null; world.coopPvpMeld = null; // (#447)
  if (arenaLoopt(world) && world.addMessage) world.addMessage(ARENA_TEKST.gestopt, 6); // (#1474) niet stil: zeg dat de ronde stopt
  pvpArenaReset(world); // de PvP-minigame stopt met de sessie: geen bord en geen ronde meer (#454)
  world.coopBezigVan = {}; world.coopHudWanted = 0; // wie bezig is en de sterren in het scherm van de host (#429, #434)
  world.coopInbraakStuur = null; world.coopSchotKnal = null; world.coopErbij = null; world.coopStraatKans = null; world.coopStraatDeed = null; world.coopSorryStuur = null; world.coopParkeerStuur = null; world.coopWachtStuur = null; world.parkeerwachtenVer = null; world.coopUitkijkStuur = null; world.coopUitkijkOntvang = null; world.coopSorryPraat = null; world.coopWanted = null; world.coopHeat = null; world.coopDoelwit = 0; world.coopWantedMeld = null; world.coopGepakt = null; world.coopStil = false; // (#434)
  world.coopVermom = null; world.coopPolitiedruk = null; world.coopDisguiseAt = null; world.coopDrukStand = null; // G45: kleren, lak en politiedruk van een gast (multiplayerwanted.js)
  if (world.companion) world.companion.coopWacht = false;
  world.coopOpdrachtDoor = null; world.coopMeespelers = null; // (#452)
  world.coopMeld = null; world.coopReisPlek = null; world.coopVliegNaar = null; world.coopVliegVraag = null; world.coopDienstNaar = null; world.coopDienstVraag = null; world.coopFlits = null; world.coopVerkeersboete = null; world.coopOmver = null; world.coopKlap = null; world.coopKnal = null; world.coopLandKlap = null; world.coopRaak = null; world.coopDeel = null; world.coopOpenLoon = null; world.coopBoerOpen = null; world.coopBijbaanStart = null; world.coopBijbaanBeloning = null; world.coopBijbaanEind = null; world.coopBijbaanHostMee = null; world.coopHelpers = null; world.coopBijbaanHelpers = null; world.coopSideJobs = null; world.coopBijbaanStop = null; world.coopUitslag = null; world.coopPingMarks = []; world.coopSpelers = []; world.coopGebruik = false; world.coopWielSlot = null; world.coopWielVraag = null; world.coopWiel = false; world.coopInVoertuig = false; world.coopBestuurder = false; world.coopRadioGroep = null; world.coopBijbaanStemmers = null; // (#291, #434)
  world.coopTreinMeld = null; world.coopTreinHud = null; world.coopTreinHudView = null; world.coopTrein = null; world.coopTreinDeur = false; world.coopTreinWaak = false; world.coopTreinWalk = null; world.coopTreinWalkMeld = null; // de treinpassagier-haak, -stand, de deuren/waak en de looppositie van de conducteur horen bij de sessie (#492)
  world.coopVraag = null; world.coopStem = null; world.coopStemBeantwoord = null; world.coopKeuze = null; world.coopMoeilijkheidVoorstel = null; world.coopVerzoek = null; world.coopCheatsOk = false; // gezamenlijke keuzes (#452, #686, #1169)
  world.coopBezit = null; world.coopBezitVraag = null; // eigen voertuigen meenemen en delen (#449)
  world.coopWachtOp = null; world.coopGastVraag = null; world.coopStemSoort = null; world.coopStemDoel = null; // de kaart "Wachten op ..." en een open vraag horen bij de sessie (audit 13-12, nr. 28)
  runReset('sessionEnd', world); // wat modules zelf aanmelden voor het einde van de sessie (lifecycle.js)
  if (world.companion) { world.companion.coopUit = false; world.companion.coopBestuurt = false; world.companion.coopTrein = false; }
}
// Per meespeler (wie ja zei of verplicht meedoet, en verbonden is): staat hij nog? (slotNeer)
function meedoendeStatus(world, n, id = null) {
  const verbonden = new Set(n.hub.roster.spelers.filter((s) => s.slot !== 0 && s.verbinding !== 'lost').map((s) => s.slot));
  return meespelers(n.meedoen, id || undefined).filter((s) => verbonden.has(s)).map((s) => !slotNeer(world, s));
}
// Is deze speler neergeslagen? Tessa (plek 1) als ze dood is; een andere gast als zijn snapshot dat zegt (partner.status).
function slotNeer(world, s) {
  return (world.coopPartners || []).some((p) => p && p.slot === s && p.status === 'neer'); // elke gast is een figuur (#502)
}
// De plekken van de meespelers die nog staan (de gastheer niet meegeteld): de verhaalstappen kijken naar hen (spelersregister.js opdrachtSpelers, #452).
// id = de groep; zonder id de lopende opdracht. Een andere groep telt zijn eigen deelnemers, niet die van deze (#452).
function meedoendeStaan(world, n, id = null) {
  const verbonden = new Set(n.hub.roster.spelers.filter((s) => s.slot !== 0 && s.verbinding !== 'lost').map((s) => s.slot));
  return meespelers(n.meedoen, id || undefined).filter((s) => verbonden.has(s) && !slotNeer(world, s));
}
const now = (world) => (Number.isFinite(world.time) ? world.time : Date.now() / 1000);
// Een eigen id voor deze sessie, vanaf de start (#448): elk uitbetaald bedrag krijgt een id met deze sessie erin, zodat
// een id uit een eerdere sessie nooit dezelfde is (een gast die hem al kreeg zou anders stil niets krijgen).
const maakSessieId = () => Math.random().toString(36).slice(2, 8);
// Een wachtwoord van de gastheer (#450) is kort en gaat nooit verder dan de kennismaking: geen regelafbrekingen, geen
// oneindig lange tekst. Leeg betekent: de sessie is open (zoals altijd).
const schoonWachtwoord = (w) => String(w == null ? '' : w).replace(/[\r\n]/g, '').slice(0, WACHTWOORD_MAX);

// De gedeelde toestand zoals de host hem ziet en zoals een gast hem uit de snapshots opbouwt (net/desync.js)
export function hostView(world, info, roster) {
  const m = world.mission;
  // De plekken zijn precies de lichamen die het snapshot meestuurt (#502): plek 0 als er een speler is, en elke figuur
  // (ook plek 1). Zo kan een gast die net binnenkomt geen blijvende afwijking veroorzaken.
  const slots = [];
  if (world && hoofdspeler(world)) slots.push(0);
  for (const f of Object.values((world && world.coopFigures) || {})) if (f && f.slot >= 1) slots.push(f.slot);
  return viewOf({ story: info.story, tiles: info.tiles, stage: (m && m.index) | 0, state: m && m.phase === 'active' ? 'run' : 'none', wanted: zichtbaarWanted(world), slots });
}
export function guestView(sample, info) {
  const mi = sample.mission || {};
  return viewOf({ story: info.story, tiles: info.tiles, stage: mi.stage, state: mi.state, wanted: sample.shared ? sample.shared.wanted : 0, slots: sample.players.map((p) => p.slot) });
}

// ---------------------------------------------------------------- host
// opts: { seed, max (4 tot 8), onHold(rol, slot, reden), fade, route, onChange(roster), scene() -> { filmpje, regel, keuze } (wat de host op het scherm heeft, coopscene.js),
//         koploos: de wereld heeft geen lokale speler (een dedicated server, #450); de hub en de berichten blijven dezelfde,
//         wachtwoord: een sessie op slot (#450): zonder dat woord krijgt niemand een plek, ook een terugkerende gast niet }
// opts.voorHub: de wachtkamer-hub van voor het laden (#1709, multiplayerprelobby.js); seed en info moeten die van de wachtkamer zijn.
export function startHost(world, info, opts = {}) {
  // Een echte sessie over een solo-sessie heen (#554): ruim de solo-hub eerst op,
  // anders blijft world.coopSolo staan en negeert de UI de nieuwe sessie.
  if (world.coopSolo) { world.coopSolo = false; if (world.coopNet) { try { stopCoopNet(world); } catch (e) { devWarn('coopnet', e); } } }
  prepareCoop(world);
  world.coopGroepRest = (slot) => gebruikGast(world, slot); // een E die de opdracht van zijn groep niet las, is in- of uitstappen (missions.js, #1560)
  const koploos = !!opts.koploos;
  const solo = !!opts.solo; // Alleen spelen (#554): geen gasten, dus de verhaalpersonages blijven staan
  // In elke sessie sturen gasten de metgezel, niet het toetsenbord; zonder gast (ook in een sessie van één) neemt de
  // gewone volg-AI het over (#559). Het oude toetsenbordpad komt terug zodra de sessie stopt.
  world.coop.prevLocal = world.coop.local !== false;
  world.coop.local = false;
  const { onHold = null, fade = null, route = null, onChange = null, scene = null, wachtwoord = '' } = opts;
  let hub;
  const hubCfg = {
    info, seed: opts.seed ?? 1, max: opts.max, caps: CAPS, rand: opts.rand, koploos, // het aantal in de lijst telt geen lege plek 0 (#450)
    wachtwoord: schoonWachtwoord(wachtwoord), verboden: maakVerbod(), // tijdelijk (KICK_VERBOD_MS) of voor de sessie (de serverbeheerder); de beheerder van deze sessie (#450)
    niveau: () => getDifficultyLevel(), // #1169: het niveau van de wereld gaat optioneel mee in het welkom
    sim: hostSim(world, () => hub.roster, { koploos }),
    onJoin: (slot, char, avatar = null) => {
      if (world.coopNet) { const nn = world.coopNet; (nn.sindsTijd || (nn.sindsTijd = {}))[slot] = nn.hubTijd || 0; } // sinds wanneer zit deze speler erin (kickMag)
      if (world.coopOverdracht && world.coopNet && world.coopNet.hub) { const r = lijst(world.coopNet.hub.roster).find((x) => x.slot === slot); if (r) erfGezocht(world, slot, r.naam); } // het niveau van een speler die al meespeelde (hostwissel)
      if (world.coopNet && world.coopNet.missie) {
        const nn = world.coopNet, leider = nn.groepId ? groepLeider(nn.groepen, nn.groepId) : null; // wie de groep leidt (#492)
        hub.announce(missieBericht(null, world.mission, leider, rolMee(world)).event || { k: 'missie', actief: false }, slot);
      }
      nodigLaatUit(world, slot); // een opdracht loopt al: ook jij mag kiezen (#429)
      bijbaanVoorNieuwe(world, slot); // een bijbaan loopt al: geen late instap, je kijkt mee (#452)
      if (world.coopNet) { bezigVoorNieuwe(world, world.coopNet, slot); passiefVoorNieuwe(world, world.coopNet, slot); }
      const we = weerEvent(world.weatherState); if (we) hub.announce(we, slot); // het weer van de gastheer (#364)
      hub.announce({ k: 'hek', aan: gateOn() }, slot); // is het spel nog niet begonnen? dan wacht de nieuwe speler in de wachtkamer
      if (world.coopNet && world.coopNet.sceneNu && !sceneLeeg(world.coopNet.sceneNu) && (!world.verhaalGroepen || !world.verhaalGroepen.of || world.verhaalGroepen.of[slot] == null || world.verhaalGroepen.of[slot] === world.verhaalGroepen.of[0])) hub.announce({ k: 'scene', ...world.coopNet.sceneNu }, slot); // wie midden in een filmpje aansluit, hoort het meteen
      if (slot >= 1) { // elke gast is een eigen figuur, ook plek 1 (#502); zonder speler geeft de server de startplek (#450)
        const f = ensureFigure(world, slot, char, avatar);
        if (koploos) { const p = startPlek(world, slot); f.x = p.x; f.y = p.y; }
        else { // geen vaste offset: een droge, vrije plek naast de gastheer, of mee in de boot (#366)
          const p = hoofdspeler(world), plek = drogePlekBij(world, p.x, p.y, (slot * 1.7) % (Math.PI * 2));
          if (plek) { f.x = plek.x; f.y = plek.y; }
          else if (!zetInBoot(world, f)) { f.x = p.x + 1.5 * (slot - 1); f.y = p.y + 1.5; } // nergens droog en geen boot: de oude regel
        }
      }
      if (fade) fade('in'); // de gast komt met een korte fade naast je staan
      // Zeg het ook: een nieuwe speler stond er anders ineens, zonder dat iemand het wist (#QoL).
      // Een gast die zelf weggaat meldt zich via onLeave; dit is de kennismaking.
      // In de wachtkamer staat de nieuwe speler al als chip in de lijst; een toast viel daar over de knoppenbalk (#1001).
      if (slot >= 1 && world.addMessage && !gateOn()) world.addMessage(`${gastNaam(world, slot)} doet mee.`, 3.5);
    },
    onLeave: (slot, why, naam = '') => {
      // een gast die zelf "Spel verlaten" kiest, verdween stil uit de wereld; de host zegt het nu.
      // De naam komt van de hub: die is al uit de lijst weg als dit draait.
      if (slot >= 1 && world.addMessage) world.addMessage(`${naam || gastNaam(world, slot)} heeft het spel verlaten.`, 3.5);
      bestuurLos(world, slot); treinUit(world, slot); huizenSpelerWeg(world, slot); ruimRijderOp(world, slot); duelVolgerWeg(world, slot); bezigWeg(world, slot); wapenWeg(world, slot); passiefWeg(world, slot); bijbaanWeg(world, slot);
      tuneLeft(world, slot); // zijn radiostem en keuze gaan mee; het voertuig houdt zijn zender
      if (slot >= 1 && world.coopNet) { const nn = world.coopNet; if (nn.meedoen) meedoenVergeet(nn.meedoen, slot); if (nn.phraseRelay) forgetSender(nn.phraseRelay, slot); if (nn.pingRelay) vergeetPings(nn.pingRelay, slot); } // de volgende gast op deze plek erft zijn Meedoen-antwoord niet (hij werd anders niet gevraagd)
      try { clubLeave(world, slot); } catch (e) { devWarn('coopnet', e); } // zijn open clubvoorstellen vervallen
      try { farmLeave(world, slot); } catch (e) { devWarn('coopnet', e); } // zijn claims en leningen vervallen; wat hij verdiende boekt hij zelf
      try { bezitLeave(world, slot); } catch (e) { devWarn('coopnet', e); } // zijn claims verdwijnen
      try { convoyPlayerLeft(world, slot); } catch (e) { devWarn('coopnet', e); } // hij rijdt niet meer mee in een konvooi; een aanbod van hem vervalt (#1576)
      try { handelLeave(world, slot); } catch (e) { devWarn('coopnet', e); } // een handel met wie wegvalt wordt teruggedraaid, niemand verliest geld of goederen (#1380)
      try { crewLeave(world, slot); } catch (e) { devWarn('coopnet', e); } // een lid telt niet meer mee; valt de eigenaar weg, dan eindigt het gezelschap (#1380)
      try { farmWageHook.forget(slot); } catch (e) { devWarn('coopnet', e); } // zijn halve strook boekt hij zelf (stopCoopNet); de volgende op deze plek erft hem niet (G11)
      bezorgWeg(world, slot, (s) => bestuurLos(world, s)); // zijn eigen voertuig gaat mee terug (#449)
      if (world.coopPolitiedruk) delete world.coopPolitiedruk[slot]; if (world.coopDisguiseAt) delete world.coopDisguiseAt[slot]; // G45: de volgende op deze plek erft niets
      if (world.coopWanted) delete world.coopWanted[slot]; // een gast die weggaat neemt zijn sterren mee (#434) // het voertuig van een gast die weggaat staat stil en de stoel is vrij (#434)
      if (slot >= 1) removeFigure(world, slot); // elke gast is een figuur (#502): ook plek 1 verdwijnt uit de wereld
    },
    onLost: (slot) => {
      tuneLeft(world, slot);
      bestuurLos(world, slot); treinUit(world, slot); ruimRijderOp(world, slot); duelVolgerWeg(world, slot); bezigWeg(world, slot); bijbaanWeg(world, slot); // ruimRijderOp: de trein van een weggevallen machinist rijdt niet door zonder bestuurder (audit 13-12)
      const f = slot >= 1 ? lichaamVan(world, slot, true) : null; if (f) f.input = null;
      // pauze per speler (#452): de rest speelt door; alleen als de lopende opdracht deze speler echt nodig heeft pauzeert het spel
      const nn = world.coopNet, regel = world.coopStapRegel ? world.coopStapRegel() : null;
      const beleid = holdBeleid(slot, { vereist: vereistVoor(!!(nn && nn.meedoen && nn.meedoen.opdracht), regel, world.coopVereist || []) });
      if (beleid.pauze && onHold) { onHold('host', slot, beleid.reden); try { for (const s of verbondenGasten(nn)) if (s !== slot) nn.hub.announce({ k: 'wacht', slot, naam: gastNaam(world, slot), aan: true }, s); } catch (e) { devWarn('coopnet', e); } }
      else if (world.addMessage) world.addMessage(`${gastNaam(world, slot)} is weggevallen. ${beleid.reden}`, 5);
    },
    onEvent: (slot, body) => {
      handleEvent(world, body, slot);
      if (body && body.k === 'ping') relayPing(world, hub, slot, body); // iedereen ziet elke ping
      if (body && body.k === 'zin' && readPhrase(body) && world.coopNet && zinNeemOp(world.coopNet.phraseRelay || (world.coopNet.phraseRelay = createPhraseState()), slot, now(world))) {
        for (const s of hub.roster.spelers) if (s.slot !== 0 && s.slot !== slot) hub.announce({ k: 'zin', z: body.z, van: slot }, s.slot); // elke ontvanger kiest zelf (opt-in, dempen, blokkeren)
      }
    },
  };
  // #1709: een wachtkamer die al voor het laden bestond (multiplayerprelobby.js) wordt overgenomen in plaats van een nieuwe hub: dezelfde sessie, code en plekken
  if (opts.voorHub) { hub = opts.voorHub; hub.neemOver(hubCfg); } else hub = new HostHub(hubCfg);
  hub.onchange = (roster) => { world.coopRoster = lijst(roster); figuurToepassen(world); if (onChange) onChange(roster); };
  zetKetenSleutel(world, hub.id); // #523: de missieketen van de gastheer hangt vanaf nu aan deze sessie
  // je eigen online-avatar in de lijst voor de anderen (#455), met je figuur (G48): de instelling, anders wie je nu speelt
  zetAvatar(hub.roster, 0, { ...((info && info.avatar) || {}), fig: figureWish({ setting: huidigeFiguur(world) || figuurInstelling(), character: hoofdspeler(world) && hoofdspeler(world).character }) });
  if (!solo) setFixedCharacters(world, 0);
  world.coopRole = 'host';
  world.coopRoster = lijst(hub.roster);
  world.coopUitslag = (ok, label, reden, loon, gestopt, id) => uitslagMelden(world, ok, label, reden, loon, gestopt, id || (world.mission && world.mission.id) || null); // gelukt, mislukt of gestopt, per groep (#371, #390, #452)
  world.coopHuizenStuur = (ev) => { try { return !!hub.announce(ev); } catch (e) { return false; } }; // de huizen van de spelers voor iedereen (coophuizen.js, #1561)
  world.coopDeel = (bedrag, info) => deelMetGasten(world, bedrag, info); // missies, bijbanen en prijzen: elke meespelende gast krijgt het volle bedrag (#365, #452)
  world.coopVerkeersboete = (slot, kind) => hub.announce({ k: 'verkeersboete', s: OFFENCE_KINDS.indexOf(kind) }, slot); // golf4-g1 (B2): een agent zag een gast door rood, tegen het verkeer in of te hard rijden (offences.js guestOffences); hij betaalt zelf
  world.coopErbij = (slot, id) => hub.announce({ k: 'erbij', id }, slot); // #1681: deze gast stond erbij
  let straatGestuurd = -9; world.coopStraatKans = (kans) => { if (kans && (world.time - straatGestuurd >= 1.5 || world.time < straatGestuurd)) { straatGestuurd = world.time; hub.announce({ k: 'straatkans', ...kans }); } }; // #1681: herhaald, dus ook wie laat aansluit ziet hem
  world.coopSchotKnal = (x, y) => hub.announce({ k: 'knal', x: Math.round(x), y: Math.round(y) }); // #1627: het publiek van elke gast kijkt op
  world.coopFlits = (slot, ev) => hub.announce({ k: 'flits', w: ev && ev.soort === 'waarschuwing' ? 1 : 0, kmh: ev.kmh | 0, lim: ev.lim | 0, x: ev.x | 0, y: ev.y | 0 }, slot); // G14: de flitspaal zag een gast (flitspaalrules.js flitsGastenTik); hij betaalt zelf
  world.coopDienstNaar = (slot, body) => hub.announce({ k: 'dienstvan', ...body }, slot); // #1568: de dienst van een gast (vluchtdienst, kadedienst) meldt hem bord, doel en uitslag
  world.coopVliegNaar = (slot, body) => hub.announce({ k: 'vliegvan', ...body }, slot); // #1568: de vliegschool van de gastheer meldt een gast het bord, de baan en de uitslag van zijn les
  // Game feel per speler (13-12, multiplayerfeel.js): de klap van een voertuig gaat naar wie erin zit (schudden, hit-stop en trilling op
  // zijn eigen scherm); het antwoord zegt of de speler van dit apparaat hem ook voelt. Een ontploffing voelt elke gast op zijn eigen afstand.
  const klapLaatst = new Map(), klapWie = { host: false, slots: [] };
  const klapNaar = (slot, body, sterkte) => { if (!body || !klapDue(klapLaatst.get(slot), world.time, sterkte)) return; klapLaatst.set(slot, { t: world.time, s: sterkte }); hub.announce(body, slot); };
  world.coopKlap = (sterkte, a, b) => { const ik = hoofdspeler(world); const wie = impactAudience(a, b, ik && ik.inVehicle, gastLichamen(world), klapWie); for (const slot of wie.slots) klapNaar(slot, klapBody(sterkte), sterkte); return wie.host; };
  world.coopKnal = (x, y) => { for (const [slot, l] of gastLichamen(world)) { const s = blastStrength(Math.hypot(x - l.x, y - l.y)); if (s > 0) klapNaar(slot, blastBody(s), s); } };
  world.coopOmver = (slot, geld) => hub.announce({ k: 'omver', geld: geld | 0 }, slot); // G14: een gast reed straatmeubilair om (omverrijden.js): zijn geld
  world.coopOpenLoon = (slot, geld, xp) => meldOpenLoon(world, slot, geld, xp); // wat een gast op de akker reed en nog niet kreeg (G11): bij wegvallen van de host boekt hij het zelf
  world.coopBijbaanStart = (id, label, starter, owner) => bijbaanStart(world, id, label, starter, owner); // een bijbaan met samen-regels: uitnodiging, doel en volledige beloning voor elke meespeler (#452, coopbijbaan.js); owner = de speler van wie de baan is (#492)
  world.coopBijbaanBeloning = (id, basis, vak, xp, ronde, owner, slots, stand) => bijbaanBeloning(world, id, basis, vak, xp, ronde, owner, slots, stand); // slots: wie aan boord zat (bus, lijn; S4b)
  world.coopBijbaanEind = (kind, owner) => bijbaanEind(world, kind, owner);
  world.coopBijbaanHostMee = (owner) => bijbaanHostMee(world, owner); // doet de host mee met deze baan? Zo niet, geen loon voor hem (#452)
  world.coopBijbaanAantal = (owner) => bijbaanAantal(world, owner); // met hoeveel spelers loopt de baan? Voor de groepsbonus (#492)
  world.coopHelpers = () => bijbaanHelpers(world); // waar de meespelers staan, voor ophalen en afgeven te voet
  world.coopBijbaanHelpers = (owner) => bijbaanHelpers(world, owner); // hetzelfde voor de eigen baan van een gast (#492)
  world.coopBijbaanStemmers = (owner) => bijbaanStemmers(world, owner); // G17: wie bij een meerkeuzebaan meestemt (J gezegd, verbonden)
  world.coopHostBezig = (id) => hostBezig(world, id); // de host speelt zelf een duel van Jelle: de gasten zien hem bezig (postgame.js, golf2 p22b)
  world.coopVraag = (soort, tekst, naAkkoord, naNee) => stemStart(world, soort, tekst, naAkkoord, naNee); // een tijdsprong vraagt akkoord van alle anderen (#452)
  // #686: een verhaal-keuze is van de groep: de host opent de stemming en de gasten stemmen met hun cijfertoets
  // (paneel-bericht); de keuze van de meerderheid wint, gelijkspel beslist de stem van de opener.
  // G17 (#1460): een bijbaan met meerkeuze laat alleen wie J zei meestemmen (opts.slots) en geeft meer tijd (opts.sec).
  world.coopKeuzeBegin = (opties, tekst, fallback = -1, opts = null) => keuzeStemStart(world, opties, tekst, fallback, opts);
  world.coopKeuzeAntwoord = (index) => { const n0 = world.coopNet; return !!(n0 && n0.keuzeStem && stemKeuzeAntwoord(n0.keuzeStem, 0, index)); };
  world.coopKeuzeTik = (dt) => keuzeStemTikHost(world, dt);
  world.coopKeuzeStop = () => { const n0 = world.coopNet; if (n0) n0.keuzeStem = null; return true; };
  world.coopSchade = (slot, schade, soort = null) => hub.announce({ k: 'schade', n: Math.round(Number(schade) || 0), ...(soort === 'trein' || soort === 'verkeer' ? { z: soort } : {}) }, slot); // een kogel van de politie of een trein raakt een gast (#434)
  // De gastheer gaat neer of wordt opgepakt: loopt de opdracht dan door? Ja zolang een meespeler (die ja zei, verbonden en niet neer) nog staat (#452).
  world.coopOpdrachtDoor = () => { const n = world.coopNet; if (!n || n.role !== 'host') return false; return !teamDown(meedoendeStatus(world, n)); };
  world.coopMeespelers = (id) => { const n = world.coopNet; return n && n.role === 'host' && n.meedoen ? meedoendeStaan(world, n, id) : null; }; // wie de verhaalstappen meetellen, per groep (#452)
  // Iedereen die bij deze groep hoort (ook wie even neer is), voor de opdrachtstand en de doelen per groep (#452).
  world.coopGroepDeelnemers = (id) => { const n = world.coopNet; if (!n || n.role !== 'host') return []; return [0, ...meespelers(n.meedoen, id || undefined)]; };
  world.coopMeld = (slot, tekst) => hub.announce({ k: 'melding', tekst: String(tekst).slice(0, 90) }, slot); // een korte melding voor een gast (#291)
  world.coopReisPlek = maakReisPlekHaak(world); // reizen naar een gekozen speler voor wie het spel draait (#1690, gelijk aan het reisverzoek van een gast)
  const raakLaatst = new Map(); // #1290: per gast de tijd van de laatste raakbevestiging (hooguit eens per HIT_NET_GAP s)
  world.coopRaak = (slot, x, y, z, soort) => { const body = hitNetBody(x, y, z, soort); if (!body || !(slot >= 1) || !hitNetDue(raakLaatst.get(slot), world.time)) return; raakLaatst.set(slot, world.time); hub.announce(body, slot); };
  world.coopTreinMeld = (slot, aan, rol, t) => hub.announce({ k: 'trein', aan: !!aan, rol: rol || null, id: aan ? treinIdVan(world, t) : null }, slot); // een gast rijdt als passagier mee in de trein van de gastheer (#492)
  world.coopTreinHud = (slot, v) => hub.announce({ k: 'treinhud', v: v || null }, slot); // het cabine-HUD van een gast die zelf rijdt (#1584): hij tekent het op zijn eigen scherm
  world.coopPvp = maakPvp(); // iedereen begint op passief (#447)
  world.coopBezit = nieuweDeelStaat(); // eigen voertuigen die gasten meenemen en delen (#449)
  world.coopPvpSchade = (slot, schade, door) => hub.announce(pvpSchadeEvent(schade, door), slot); // schade van een medespeler aan een gast (#447)
  world.coopPvpMeld = (tekst, behalve) => { for (const s of hub.roster.spelers) if (s.slot !== 0 && s.slot !== behalve && s.verbinding !== 'lost') hub.announce({ k: 'melding', tekst: String(tekst).slice(0, 90) }, s.slot); };
  world.coopWanted = {}; world.coopHeat = {}; world.coopDoelwit = 0; // een gezocht-niveau per gast (#434, coopgezocht.js)
  world.coopWantedMeld = (slot, na, voor) => gezochtMelden(world, slot, na, voor);
  world.coopGepakt = (slot, level) => gastGepakt(world, slot, level);
  world.coopNet = { role: 'host', hub, fade, route, removing: {}, info, koploos, solo, sessieId: maakSessieId(), tKlok: 0, tHash: 0, tWeer: 0, tSpelers: 1, hashN: 0, scene, tScene: 0, filmpjeT: 0, sceneNu: null, laadSync: opts.laadSync || maakLaadSync(), meedoen: maakMeedoen(), foci: maakRegister(), groepen: maakGroepen(), groepId: null };
  if (!world.coopAvond) world.coopAvond = nieuweAvond(Number(world.time) || 0); // de avond begint met de sessie en blijft bij een hostwissel (#1690)
  koppelOutfit(world); // wie later andere kleding aandoet, meldt het aan de rest
  figuurToepassen(world, { stil: true }); // G48: je lichaam is de figuur die je koos
  try { openFarmMultiplayer(world); } catch (e) { devWarn('coopnet', e); } // samen boeren: mijn lid-id en mijn maatschappen gaan naar de anderen
  try { openBezitNet(world); } catch (e) { devWarn('coopnet', e); } // de claimlaag staat er vanaf het begin, met de eigen percelen (review 22-11, B5)
  world.coopGroepen = world.coopNet.groepen; // de opdrachtstand per groep (#452), ook voor de tests en de kaart
  // Een groep kan ook buiten de missie bestaan: iedereen mag een activiteit starten en is dan de leider van die groep.
  // De host blijft de wereld simuleren; dit is alleen de groepsboekhouding en de per-slot doelen (#492).
  world.coopGroepStart = (g = {}) => {
    if (!g || typeof g.id !== 'string' || !g.id) return null;
    if (typeof g.activiteit !== 'string' || !g.activiteit.trim()) return null; // zonder activiteit bestaat er geen groep
    if (!Array.isArray(g.deelnemers) || !g.deelnemers.length) return null;     // en zonder deelnemer ook niet
    return groepBegin(world.coopNet.groepen, {
      id: g.id, label: g.label, index: g.index, stap: g.stap, doelen: g.doelen,
      deelnemers: g.deelnemers, lateInstap: g.lateInstap, leider: g.leider, activiteit: g.activiteit,
    }, now(world));
  };
  world.coopGroepZet = (id, g = {}) => groepZet(world.coopNet.groepen, id, {
    index: g.index, stap: g.stap, doelen: g.doelen, lateInstap: g.lateInstap,
  }, now(world));
  world.coopGroepEind = (id) => {
    // een groep waarvan de activiteit nog loopt, eindigt niet: anders maakt de volgende tick hem opnieuw, met de host als leider
    if (id === world.coopNet.groepId && world.mission && world.mission.phase === 'active') return false;
    const ok = groepBeeindig(world.coopNet.groepen, id);
    if (ok && world.coopNet.groepId === id) world.coopNet.groepId = null;
    return ok;
  };
  if (opts.voorHub) hub.meldBestaandeGasten(); // de gasten die al in de wachtkamer zaten, krijgen nu hun figuur in de wereld
  return hub;
}

// Een gast kreeg een ster erbij of is de politie kwijt: hij en de host horen het (#434)
function gezochtMelden(world, slot, na, voor) {
  if (world.coopStil || na === voor) return;
  if (na > voor) { if (world.coopMeld) world.coopMeld(slot, GEZOCHT_TEKST.gast(na)); if (world.addMessage) world.addMessage(GEZOCHT_TEKST.host(gastNaam(world, slot), na), 4); }
  else if (na === 0 && world.coopMeld) world.coopMeld(slot, GEZOCHT_TEKST.kwijt);
}
const drukNu = () => { try { return heatFactorNow(); } catch (e) { return 1; } }; // zonder reputatie (een kapotte opslag): geen extra druk
// Doet deze gast mee in een lopende missie (een missiegroep, coopmissie.js)? Dan kost neergaan of opgepakt worden niets (G41).
function gastInMissie(world, slot) {
  return missieGroep(world.coopGroepen ? groepVanSlot(world.coopGroepen, slot) : null);
}
// De politie pakt een gast (police.js updateBust met het gast als doelwit): zijn voertuig blijft stil achter, zijn niveau is weg, hij betaalt zijn boete in zijn eigen spel.
function gastGepakt(world, slot, level) {
  const n = world.coopNet; if (!n || n.role !== 'host') return false;
  bestuurLos(world, slot);
  world.wanted = 0; world.coopStil = true; // het niveau van het doelwit (politieMetDoelwit zet het terug op zijn plek)
  n.hub.announce({ k: 'gepakt', wanted: level | 0, ...(gastInMissie(world, slot) ? { m: 1 } : null) }, slot); // G41: tijdens een missie geen boete
  n.hub.announce({ k: 'melding', tekst: GEZOCHT_TEKST.gepakt(gastNaam(world, slot)) });
  return true;
}

// Een nieuwe gast op een geopend transport (kamercode of IP-adres).
export function addGuest(world, transport) {
  const n = world.coopNet; if (!n || n.role !== 'host') throw new Error('Er is geen uitnodiging open.');
  return n.hub.accept(transport);
}

// ---------------------------------------------------------------- gast
// opts: { onHold, fade, route, wens (gewenste figuur voor plek 2 en hoger), wachtwoord (de sessie op slot, #450) }
export function startClient(world, transport, info, opts = {}) {
  if (world.coopSolo) { world.coopSolo = false; if (world.coopNet) { try { stopCoopNet(world); } catch (e) { devWarn('coopnet', e); } } }
  const ok = canJoin(world);
  if (!ok.ok) throw new Error(ok.reason);
  // Checkpoint bij binnenkomst (#448): eerst het eigen spel van deze speler veiligstellen, dan pas meespelen. Wat hij
  // hierna in de wereld van de ander doet, kan zijn eigen save niet meer raken; valt de sessie weg, dan staat zijn
  // eigen stand er in ieder geval. (Heeft hij nog geen save, dan maakt samenpanel.js er eerst een.)
  try { bewaarNu(world, { toast: false }); } catch (e) { devWarn('coopnet', e); }
  const { onHold = null, fade = null, route = null, wens = null, code = '', wachtwoord = '' } = opts;
  const ww = schoonWachtwoord(wachtwoord);
  // G48: de figuur die deze speler wil (de lobby, de instelling of wie hij nu speelt); de gastheer geeft een vrije als die bezet is
  const figWens = figureWish({ lobbyWish: wens, setting: huidigeFiguur(world) || figuurInstelling(), character: hoofdspeler(world) && hoofdspeler(world).character });
  const charWens = wens && !cleanFigure(wens) ? wens : undefined; // Tammo of Tessa is geen figuur uit de vaste lijst van plekken
  // #1709: opts.voorSessie is de sessie uit de wachtkamer vóór het laden (multiplayerprelobby.js): dezelfde verbinding, hetzelfde token, dezelfde plek, zonder nieuwe kennismaking
  const session = opts.voorSessie || new ClientSession(transport, { ...(opts.voorToken ? { token: String(opts.voorToken) } : null), info: { ...info, char: charWens, avatar: { ...(info.avatar || {}), fig: figWens }, ...(ww ? { wachtwoord: ww } : null) }, caps: CAPS });
  prepareCoop(world);
  world.coopInbraakStuur = (a, s, i) => gastInbraak(world, a, s, i); // #1401
  world.coopStraatDeed = (id) => { const nt = world.coopNet; return !!nt && nt.role === 'client' && !!nt.joined && nt.session.sendEvent({ k: 'straatdeed', id }) !== false; }; // #1681
  world.coopSorryStuur = (geld, kennis) => gastSorry(world, geld, kennis); // #1692
  world.coopParkeerStuur = (geld) => { const nt = world.coopNet; return !!nt && nt.role === 'client' && !!nt.joined && nt.session.sendEvent(parkeerVraag(geld)) !== false; }; // #1460: een gast koopt parkeertijd; de host beoordeelt
  world.coopWachtStuur = (body) => { const nt = world.coopNet; return !!nt && nt.role === 'host' && !!nt.hub && nt.hub.announce(body); }; // #1741: de gasten zien de parkeerwacht
  world.coopUitkijkStuur = (a) => { const n = world.coopNet; return !!n && n.role === 'client' && !!n.joined && n.session.sendEvent({ k: 'uitkijk', a: a === 'af' ? 'af' : 'waar' }) !== false; }; // #1401
  const p = hoofdspeler(world);
  // eigen toestand bewaren: bij vertrek komt de gast hier weer terug
  const stash = { x: p.x, y: p.y, angle: p.angle, wanted: world.wanted | 0, character: p.character, coopChar: p.coopChar, companion: world.companion ? { x: world.companion.x, y: world.companion.y, character: world.companion.character } : null, prevLocal: world.coop.local !== false };
  world.coop.local = false;
  session.onlost = () => { if (onHold) onHold('client', session.slot, `Verbinding met ${openerNaam(world.coopRoster)} is weg.`); };
  world.coopPvp = maakPvp(); // (#447)
  session.onevent = (b) => { if (world.coopNet && world.coopNet.session !== session) return; handleEvent(world, b, 0); }; // een late gebeurtenis van een oude sessie (na een hostwissel) mag de nieuwe sessie niet stoppen
  session.onextra = (lading) => { const m = leesExtra(lading); if (m) { world.coopExtra = pasExtraToe(world.coopExtra || nieuweStand(), m, now(world)); world.coopExtraBytes = (world.coopExtraBytes || 0) + lading.length; } }; // de rest van de wereld van de host (#428, coopextra3d.js)
  // de host is de baas: bij een desync (net/desync.js) zet de gast zijn wanted weer gelijk aan dat van de host
  session.onresync = (st) => { if (st && Number.isFinite(st.wanted)) world.wanted = st.wanted | 0; };
  world.coopRole = 'client';
  world.coopBezit = nieuweDeelStaat(); // de rechten van je eigen voertuigen in deze sessie (#449)
  world.coopNet = { role: 'client', wens, figWens, code, session, stash, fade, joined: false, fixed: false, route, info, klok: new KlokVolger(), desync: new DesyncMonitor(), lokaal: 0, tSpelers: 1 };
  if (!world.coopAvond) world.coopAvond = nieuweAvond(Number(world.time) || 0); // de avond begint met de sessie en blijft bij een hostwissel (#1690)
  koppelOutfit(world); // wie later andere kleding aandoet, meldt het aan de rest
  world.coopBijbaanStop = () => bijbaanGastStop(world); // Stoppen in het pausemenu stopt je eigen baan bij de host (#492)
  world.coopDienstVraag = (body) => { const n0 = world.coopNet; return !!(n0 && n0.role === 'client' && n0.joined && n0.session.sendEvent({ k: 'dienst', ...body })); }; // #1568: een gast start of stopt zijn dienst, of meldt zijn moeilijkheidsstand
  world.coopVliegVraag = (body) => { const n0 = world.coopNet; return !!(n0 && n0.role === 'client' && n0.joined && n0.session.sendEvent({ k: 'vlieg', ...body })); }; // #1568: een gast vraagt een vliegles aan of stopt hem
  world.coopVermom = (stars) => { const n0 = world.coopNet; return !!(n0 && n0.role === 'client' && n0.joined && n0.session.sendEvent({ k: 'vermom', s: Math.max(1, Math.min(5, stars | 0)) })); }; // G45: andere kleren halen sterren van je eigen niveau bij de host
  world.coopMoeilijkheidVoorstel = (opties) => vraagMoeilijkheid(world, opties); // #1169: politie en verkeer van de wereld voorstellen (difficultyvote.js)
  world.coopStemVerzoek = (soort, naAkkoord, naNee, params) => stemVerzoek(world, soort, naAkkoord, naNee, params); // een gast stelt zelf voor (24-11)
  world.coopWachtVerder = () => vraagWachtVerder(world); // een gast zegt: nu zonder de weggevallen speler verder (24-11)
  // de looppositie van de conducteur gaat met het bestaande trein-bericht naar de gastheer (#492): geen nieuw bericht
  world.coopTreinWalkMeld = (w, walk) => {
    try {
      if (!walk) return session.sendEvent({ k: 'trein', a: 'walk', weg: 1 });
      return session.sendEvent({
        k: 'trein', a: 'walk', car: walk.car | 0,
        lx: Math.round(walk.lx * 100) / 100, lz: Math.round(walk.lz * 100) / 100, yaw: Math.round(walk.yaw * 1000) / 1000,
      });
    } catch (e) { return false; }
  };
  // de beloningen die al in zijn eigen save staan (#429): een bericht dat nog eens langskomt geeft nooit twee keer geld
  world.coopBoek = maakBoekhouding([...(world.coopBoek ? world.coopBoek.ids() : []), ...gastBoekIds()]);
  world.coopHuizenStuur = (ev) => { try { return !!session.sendEvent(ev); } catch (e) { return false; } }; // je eigen huizen naar de host (coophuizen.js, #1561)
  world.coopBezitIntrek = (id) => bezorgIntrek(world, id); // een verkocht voertuig uit de sessie halen (#1560)
  world.coopDuelPose = (ev) => { try { return !!session.sendEvent(ev); } catch (e) { return false; } }; // de pose van zijn eigen skûtsje of brommer naar de host (coopduelvoertuig.js)
  world.coopBrugVraag = (brug) => gastBrugVraag(world, brug); // een gast in zijn eigen skûtsje vraagt de brug open (pg_skutsje.js, coopduel.js)
  world.coopBezitVraag = (g) => bezorgVraag(world, g); // je eigen voertuig bij de gastheer laten bezorgen (#449, ownedvehicles.js)
  return session;
}

// De eigen voertuigen van een gast (zijn auto, boten, geparkeerd verkeer van zijn eigen wereld) gaan bij het aansluiten opzij: hij speelt in de wereld van de host, waar
// het verkeer van de host de lijst vult, en zijn eigen voertuigen zouden daar bevroren (en dubbel) staan, in beeld, in het geluid en in de camera. Bij het verlaten van de sessie
// (stopCoopNet, ook bij een host-overdracht) komt precies dezelfde lijst terug: niemand raakt een eigen voertuig kwijt. Zelfde array, want andere modules houden hem vast.
export function zetEigenVoertuigenOpzij(world, n = world.coopNet) {
  if (!n || n.eigenVoertuigen || !Array.isArray(world.vehicles)) return 0;
  n.eigenVoertuigen = world.vehicles.splice(0);
  return n.eigenVoertuigen.length;
}
export function zetEigenVoertuigenTerug(world, n) {
  if (!n || !n.eigenVoertuigen) return 0;
  const eigen = n.eigenVoertuigen; n.eigenVoertuigen = null;
  if (!Array.isArray(world.vehicles)) world.vehicles = [];
  world.vehicles.length = 0; // wat er in de sessie bij kwam (verkeer van de host) hoort niet bij het eigen spel
  for (const v of eigen) world.vehicles.push(v);
  return eigen.length;
}

// ---------------------------------------------------------------- elke frame
// De figuren van plek 2 en hoger stappen hier: invoer → stepSlot2 → moveFigure. Apart gezet zodat de test
// (scripts/coopfiguur_test.mjs) dezelfde koppeling kan draaien als het spel.
// #1697: de afstelling van de speler (vehicle/tuning.js playerTune) komt via main.js binnen: tuning.js laadt three.js en hoort niet in de
// zuivere netlaag. Zonder bron gaan de waarden van het model mee.
let tuneBron = null;
export const zetTuneBron = (f) => { tuneBron = typeof f === 'function' ? f : null; };
// Elke gast die stuurt (zijn eigen voertuig of het stuur van een ander) krijgt de rijwaarden van dat voertuig: bij een wijziging meteen, anders elke
// VPARAM_ELKE_S opnieuw (een verloren bericht of een gast die later instapt). Alleen het eigen voertuig van die gast; niemand krijgt meer dan een ander.
function voertuigParamsTik(world, n, dt) {
  n.tVparam = (n.tVparam || 0) + dt;
  const opnieuw = n.tVparam >= VPARAM_ELKE_S; if (opnieuw) n.tVparam = 0;
  const gestuurd = n.vparamGestuurd || (n.vparamGestuurd = {});
  const doel = {};
  for (const [s, r] of Object.entries(world.coopRijders || {})) if (r && r.v && Number(s) >= 1) doel[s] = r.v;
  const ik = hoofdspeler(world);
  if (world.coopWielSlot != null && ik && ik.inVehicle) doel[world.coopWielSlot] = ik.inVehicle;
  for (const s of Object.keys(gestuurd)) if (!doel[s]) delete gestuurd[s];
  for (const [s, v] of Object.entries(doel)) {
    let tune = null;
    if (tuneBron && v.driver === 'player') { try { tune = tuneBron(v); } catch (e) { devWarn('coopnet', e); } }
    const ev = voertuigParamsBericht(voertuigId(v, 0), v, tune);
    if (!ev) continue;
    const sig = `${ev.id}|${ev.top}|${ev.accel}|${ev.brake}|${ev.turn}`;
    if (sig === gestuurd[s] && !opnieuw) continue;
    gestuurd[s] = sig;
    try { n.hub.announce(ev, Number(s)); } catch (e) { devWarn('coopnet', e); }
  }
}

export function stepFigures(world, dt) {
  const f = figures(world);
  for (const slot of Object.keys(f)) {
    const fig = f[slot];
    if (fig.coopBestuurt) continue; // een gast die zelf een voertuig bestuurt: bestuurTick (coopbestuur.js)
    if (ligtNeerGast(fig)) { fig.vx = 0; fig.vy = 0; continue; } // hij ging neer en ligt tot hij bij de groep opstaat (coopgastneer.js, S13)
    if (fig.inVeh && fig.inVeh.isBalloon) { // G19 (#1460): in de ballonmand (world.balloonCrafts); de gastheer bestuurt hem vanuit updateBalloonRide, niet als inVehicle
      if (ballonFiguur(world, fig, (t) => { if (world.coopMeld) world.coopMeld(fig.slot, t); })) continue;
    } else if (fig.inVeh) { // een extra speler zit mee in het voertuig van de gastheer (#372)
      const v = fig.inVeh;
      if (!meerijdVoertuigen(world, fig.slot).includes(v) || v.wrecked || v.sinking) figUit(world, fig); // de gastheer zit er niet meer in en geen gast bestuurt het (#1560)
      else { fig.x = v.x; fig.y = v.y; fig.angle = v.angle || 0; fig.vx = 0; fig.vy = 0; continue; }
    }
    if (fig.coopWedstrijd) { fig.vx = 0; fig.vy = 0; continue; } // hij rijdt een race tegen de anderen: zijn lichaam staat stil bij zijn kart (multiplayerwedstrijd.js, #443)
    if (world.coopHold) { fig.vx = 0; fig.vy = 0; continue; } // een wachtscherm bij wegvallen pauzeert voor iedereen (#388); sinds #516 geldt dat ook voor plek 1
    if (fig.wacht) { fig.vx = 0; fig.vy = 0; continue; } // de wereld rond hem wordt nog geladen (wachtFiguren, #429)
    if (fig.zit && stapZit(world, fig, dt)) continue; // hij zit op een bankje of stoel (#1400): vast op zijn plek tot hij beweegt of springt
    if (!fig.input) { fig.vx *= Math.max(0, 1 - 10 * dt); fig.vy *= Math.max(0, 1 - 10 * dt); continue; }
    const m = fig.input;
    const len = Math.hypot(m.mx, m.my), sx = len > 1 ? 1 / len : 1;
    const sp = stapSprong(fig.sprong || (fig.sprong = {}), m.buttons, dt); // springen en bukken (#434)
    fig.zwemt = true; // een gast zwemt en duikt net als de gastheer (coopzwem.js, #1579): Ctrl zakt, Spatie stijgt
    const zwemt = stapGastZwem(fig, world.map, world.time, m.buttons, Math.hypot(fig.vx || 0, fig.vy || 0), dt);
    if (!zwemt) fig.z = sp.z; fig.crouching = sp.bukt && !zwemt;
    const tempo = zwemt ? GAST_ZWEMTEMPO : 1;
    const dir = cameraRelative({ x: m.mx * sx * (sp.bukt ? BUK_TEMPO : 1) * tempo, y: m.my * sx * (sp.bukt ? BUK_TEMPO : 1) * tempo, run: !!((m.buttons || 0) & 1) && !sp.bukt && !zwemt, active: !!(m.mx || m.my) }, m.yaw || 0);
    stepSlot2(fig, dir, dt, null);
    if (world.coopMove) world.coopMove(fig, dt, world); // botsingen met gebouwen: companion.js zet deze haak
    else { fig.x += fig.vx * dt; fig.y += fig.vy * dt; }
  }
  wachtFiguren(world, dt);
  wachtMetgezel(world, dt);
}

// Een gast die zit (#1400): zijn invoer laat hem opstaan zodra hij beweegt of springt; verder rust hij uit. Dezelfde regels als voor de gastheer (sitspots.js stepSit).
function stapZit(world, fig, dt) {
  const m = fig.input || {};
  const vrij = (x, y) => (typeof world.zitVrij === 'function' ? world.zitVrij(x, y, fig) : true);
  const heal = (n) => { if (Number.isFinite(fig.health) && fig.health < 100) fig.health = Math.min(100, fig.health + n); };
  return stepSit(world, fig, dt, { ax: m.mx || 0, ay: m.my || 0, jump: !!((m.buttons | 0) & KNOP_SPRING), stand: false, health: Number.isFinite(fig.health) ? fig.health : null }, { gast: true, isFree: vrij, heal });
}

// Pauzeert de gastheer (pauzemenu, kaart, winkel), dan stond de wereld stil en de speler van Tessa met hem: updateGameplay stapt haar niet.
// De anderen blijven lopen (stepFigures draait altijd); Tessa nu ook. Een wachtscherm bij wegvallen (coopHold) pauzeert wel voor iedereen (#388).
export function stapMetgezelInPauze(world, dt) {
  const c = world.companion, p = hoofdspeler(world);
  if (!world.paused || world.coopHold || !c || !p || !world.coop || !world.coop.remote || world.coopDoorloopNu) return false; // loopt de wereld door achter het menu (#434), dan stapt updateGameplay haar al
  if (c.inVehicle || c.water || c.state === 'dead' || world.companionHold || (p.inVehicle && !c.coopUit)) return false;
  return coopStep(c, dt, world, world.coopMove || ((q, d) => { q.x += q.vx * d; q.y += q.vy * d; }));
}

// #1560: waar een extra speler in mee kan rijden: het voertuig van de gastheer en elk voertuig dat een gast bestuurt (coopbestuur.js,
// world.coopRijders). Vroeger kende het meerijden alleen het voertuig van de gastheer, dus een tweede gast kon niet bij een gast in de auto
// en stepFigures zette hem meteen weer buiten. De bestuurder zelf telt niet als meerijder (hij heeft stoel 0).
export function meerijdVoertuigen(world, behalveSlot = null) {
  const uit = [], hp = hoofdspeler(world);
  if (hp && hp.inVehicle) uit.push(hp.inVehicle);
  for (const r of Object.values((world && world.coopRijders) || {})) if (r && r.v && r.slot !== behalveSlot && !uit.includes(r.v)) uit.push(r.v);
  return uit;
}
const meerijders = (world, v) => Object.values(figures(world)).filter((f) => f && f.inVeh === v && !f.coopBestuurt).length + (hoofdspeler(world)?.inVeh === v ? 1 : 0); // ook de opener als passagier (#1565, meerijhost.js)
// Het dichtstbijzijnde voertuig waar deze figuur in kan stappen, op afstand van de romp (of null).
function meerijdDoel(world, fig, maxRomp) {
  let best = null, bestD = Infinity;
  for (const v of meerijdVoertuigen(world, fig.slot)) {
    if (!v || v.wrecked || v.sinking || !figuurPlekken(v) || !Number.isFinite(v.x) || !Number.isFinite(v.y)) continue;
    const d = Math.hypot(fig.x - v.x, fig.y - v.y) - Math.max(v.halfWid || 1, Math.min(v.halfLen || 2.4, Math.abs((fig.x - v.x) * Math.cos(v.angle || 0) + (fig.y - v.y) * Math.sin(v.angle || 0))));
    if (d <= maxRomp && d < bestD) { best = v; bestD = d; }
  }
  return best;
}
// Een extra speler stapt uit: naast het voertuig, aan de kant van zijn plek. Staat daar water of een muur, dan zoekt hij
// een droge, vrije plek rond het voertuig (#366); vindt hij niets, dan blijft hij bij het voertuig en zet de band hem in de boot.
function figUit(world, fig) {
  const v = fig.inVeh; fig.inVeh = null; fig.coopVoertuig = false;
  if (!v) return;
  const zijde = fig.slot % 2 ? 1 : -1, a = (v.angle || 0) + zijde * Math.PI / 2, d = (v.halfWid || 1) + 1.4 + 0.5 * Math.floor(fig.slot / 2);
  const x = v.x + Math.cos(a) * d, y = v.y + Math.sin(a) * d;
  const plek = (!world.coopVrij || world.coopVrij(x, y, world)) ? { x, y } : drogePlekBij(world, v.x, v.y, a);
  fig.x = plek ? plek.x : v.x; fig.y = plek ? plek.y : v.y;
  fig.vx = 0; fig.vy = 0;
}
// E van de 3e of 4e speler: instappen als de gastheer in een voertuig zit met een vrije plek dichtbij, of uitstappen als het bijna stilstaat
// #1401: een gast meldt zijn inbraak aan de host: 'open' (slot open), 'neer' (bewoner neergeslagen), 'politie' (de bewoner belde: zijn eigen gezocht-niveau).
export function gastInbraak(world, a, seed, plek) {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.joined) return false;
  return n.session.sendEvent(inbraakEvent(a, seed, plek));
}
// #1401: een seintje van een uitkijk (plek 0 is de host zelf): de host zoekt de inbrekers in de buurt en stuurt het door; een gast dient het in via het event 'uitkijk'.
export function uitkijkVerwerk(world, van, body) {
  const n = world.coopNet; if (!n || n.role !== 'host') return -1;
  const pos = (s) => (s === 0 ? hoofdspeler(world) : figures(world)[s] || null);
  return uitkijkHost(world, van, body, {
    pos,
    stuur: (s, b) => { try { n.hub.announce(b, s); } catch (e) { devWarn('coopnet', e); /* gast weg */ } },
    lokaal: (seed, a) => { if (typeof world.coopUitkijkOntvang === 'function') world.coopUitkijkOntvang(seed, a); },
    meld: (s, t) => { if (s === 0) { if (world.addMessage) world.addMessage(t, 3, { kind: 'tip' }); } else if (world.coopMeld) world.coopMeld(s, t); },
  });
}
// #1692: een gast vraagt de host de bellende getuige te sussen ('sorry' met zijn eigen geld); het antwoord 'sorryant' laat hem betalen of gewoon praten.
export function gastSorry(world, geld, kennis) {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.joined) return false;
  return n.session.sendEvent(sorryEvent(geld, kennis)) !== false;
}
// De gast vraagt de gastheer om te gaan zitten ('zit') of op te staan ('op'): sitplay.js gastZitKeuze kiest wat E nu betekent (#1400).
export function gastZit(world, a) {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.joined) return false;
  return n.session.sendEvent({ k: 'zit', a: a === 'op' ? 'op' : 'zit' });
}
// F3i (#1474, testbank rijden): staat een gast naast het voertuig van de gastheer (binnen de instapzone van de romp) en is er plek, dan
// stapt hij daar in, niet in een vrije auto die toevallig ook in bereik staat. Zo kwam de gast niet terug in de auto van de gastheer
// nadat die een eind achteruit was gereden en naast een geparkeerde auto stilstond: bestuurGebruik nam de geparkeerde auto eerst.
export const MEERIJ_VOORRANG = 2.3 + 0.7; // m van de romp: de instapzone (vehicle/enter.js ENTER_REACH) en een halve pas
export function meerijdenVoorgaat(world, slot) {
  const fig = figures(world)[slot];
  if (!fig || fig.inVeh || fig.inVehicle) return false;
  const v = meerijdDoel(world, fig, MEERIJ_VOORRANG); // het voertuig van de gastheer of van een gast die zelf stuurt (#1560)
  return !!v && meerijders(world, v) < figuurPlekken(v);
}
// F3u (#1460, testbank samenbaan): een gast drukt E, ziet zijn instap door de vertraging nog niet en drukt nog eens. Die tweede E
// kwam bij de gastheer aan als hij al zat en zette hem meteen weer buiten; sprong het voertuig daarna weg (de taxi naar de klant),
// dan bleef hij achter en kreeg hij geen loon. F3w: andersom ook (uitstappen, en de tweede E zette hem er weer in). Een E binnen de
// dempingstijd na zijn vorige in- of uitstap (plus de rondgang van zijn verbinding) is dezelfde druk: de helper staat in coopgast.js.
export { INSTAP_DEMPING_S } from './coopgast.js';
export function figGebruik(world, slot) {
  const fig = figures(world)[slot]; if (!fig) return false;
  const meld = (t) => { if (world.coopMeld) world.coopMeld(slot, t); };
  if (recenteDruk(world, slot)) return true; // de herhaalde E van de vorige in- of uitstap: niets terugdraaien
  if (fig.inVeh) {
    if (!kanUitstappen(fig.inVeh)) { meld('Stap uit als het voertuig bijna stilstaat.'); return false; }
    figUit(world, fig); onthoudDruk(world, slot); return true;
  }
  const kandidaten = meerijdVoertuigen(world, slot);
  if (!kandidaten.length) return false;
  const v = meerijdDoel(world, fig, FIGUUR_INSTAP_AFSTAND) || kandidaten[0]; // de dichtstbijzijnde (#1560); geen enkele in bereik: de melding gaat over het voertuig van de gastheer
  const plekken = figuurPlekken(v);
  if (!plekken) { meld('Hier kun je niet meerijden.'); return false; }
  if (Math.hypot(fig.x - v.x, fig.y - v.y) > FIGUUR_INSTAP_AFSTAND) { meld('Loop naar het voertuig om in te stappen.'); return false; }
  if (meerijders(world, v) >= plekken) { meld('Er is geen plek meer in dit voertuig.'); return false; }
  fig.inVeh = v; fig.coopVoertuig = true; fig.vx = 0; fig.vy = 0; fig.stoel = vrijeStoel(world, fig, v);
  onthoudDruk(world, slot);
  return true;
}

// De lijst voor de spelerslijst (Tab en het pauzemenu): ook de gast kent alleen zijn eigen ping; die van de anderen kent alleen de gastheer (#377)
function bouwSpelers(world, n) {
  const host = n.role === 'host', p = hoofdspeler(world);
  const mijnSlot = host ? 0 : (n.session && n.session.slot) || 0;
  const rtt = (slot) => { if (host) { const s = n.hub.sessions.get(slot); return s && Number.isFinite(s.rtt) ? s.rtt * 1000 : null; } return slot === mijnSlot && n.session && Number.isFinite(n.session.rtt) ? n.session.rtt * 1000 : null; };
  const eigen = host ? world.mission : (world.coopMissie || world.coopHostMissie); // jouw eigen opdracht, niet die van een andere groep (#452)
  const opdracht = eigen && (host ? eigen.phase === 'active' : eigen.actief) ? eigen.label || 'opdracht' : null;
  const groepen = groepenVoor(world, mijnSlot); // wie leidt welke groep: de host alle groepen, een gast alleen zijn eigen (#492)
  world.coopSpelers = spelersRijen({ mijnSlot, roster: world.coopRoster || [], partners: world.coopPartners || [], mijn: p ? { x: p.x, y: p.y, inVoertuig: host ? !!p.inVehicle : !!world.coopInVoertuig, rijdt: host ? !!p.inVehicle && world.coopWielSlot == null : !!world.coopWiel } : null, rtt, opdracht, pvp: world.coopPvp, groepen });
  if (host) zetLijstBezig(world, world.coopSpelers); // #1565: het woord voor de openbare lijst, alleen als de host dat aanzette
}

// De gastheer stapt in: elke gast die nog naast het voertuig staat leest hoe hij meerijdt (#388, #502).
export function meldVoertuig(world, n) {
  const eigen = hoofdspeler(world), hv = eigen && eigen.inVehicle || null;
  if (hv === (n.hostVoertuig || null)) return false;
  n.hostVoertuig = hv;
  if (!hv || hv.passenger || !figuurPlekken(hv)) return false; // een vliegtuig of helikopter leest zijn eigen regel
  let een = false;
  for (const s of n.hub.roster.spelers) {
    if (s.slot < 1 || s.verbinding === 'lost') continue;
    const f = figures(world)[s.slot];
    if (f && f.inVeh) continue; // wie al meerijdt, of zelf in een eigen voertuig zit, hoeft niets te lezen (F3b: de tip kwam midden in de eigen rit)
    n.hub.announce({ k: 'melding', tekst: `${openerNaam(world.coopRoster, true)} zit in een voertuig. Druk bij het voertuig op {E} om mee te rijden.` }, s.slot);
    een = true;
  }
  return een;
}

// Neergaan, arrestatie en opstaan van de gastheer en Tessa: de anderen horen het, de gast zelf ook (#369).
// Ook een ragdoll telt (achterover, nog niet dood): één regel per overgang, nooit elke tik.
export function meldNeer(world, n) {
  const pr = world.pendingRespawn ? (world.pendingRespawn.busted ? 'gepakt' : 'neer') : ligtNeer(hoofdspeler(world)) ? 'neer' : null;
  if (pr !== (n.hostNeer || null)) {
    n.hostNeer = pr;
    if (pr) n.hub.announce({ k: 'melding', tekst: `${openerNaam(world.coopRoster, true)} is ${pr === 'gepakt' ? 'door de politie gepakt' : 'neergeslagen'}.` });
  }
  // De metgezel is een computerfiguur (#502): haar toestand gaat via het snapshot naar de gasten, niet als "jij bent geraakt"
  // naar plek 1. Alleen de vlaggen van de oude berichten ruimen we op, zodat een late gast geen oude regel leest.
  n.tessaVast = false; n.tessaNeer = false;
}

// Spelers uit elkaar (#429, coopfoci.js): de gastheer laadt en simuleert de wereld ook rond elke losse groep spelers. Iedereen mag overal op de kaart zijn:
// er is geen band, geen waarschuwing en geen terugzetten. Is de wereld rond een speler nog niet geladen, dan staat hij even stil tot de tegels er zijn.
export function tegelGeladen(world, x, y) {
  const m = world.map; if (!m || !m.store || !m.resident || !m.store.index) return true; // zonder tegels (tests, een kleine wereld): alles is er
  const [i, j] = tileIndexOf(x, y);
  if (!m.store.index.tiles[tileKey(i, j)]) return true; // daar is niets te laden (zee, buiten de kaart)
  return m.resident.has(`${i},${j}`);
}
export const WACHT_TEKST = 'De wereld hier wordt nog geladen. Even wachten.';

// Is de wereld rond deze speler klaar? { ok, wacht }; zie coopfoci.js losBesluit. Een speler wordt hier nooit om zijn afstand geweigerd.
export function losVoor(world, slot, x, y) {
  const p = hoofdspeler(world), info = world.coopFociInfo, n = world.coopNet;
  if (!info || !p) return { ok: false, wacht: false }; // een sprong van de gastheer (snelreizen, herstel) haalt niemand meer bij: iedereen speelt vrij door de wereld
  const r = losBesluit({ aan: true, slot, bediend: info.bediend, geladen: tegelGeladen(world, x, y) });
  return { ok: r.ok, wacht: r.wacht };
}

zetBestuurHaken({ los: (w, slot, x, y) => losVoor(w, slot, x, y), droog: (w, lichaam, a) => zetDroogBij(w, lichaam, a) }); // voor coopbestuur.js

// Elke host-tick: de plekken van alle spelers in het register, de foci daaruit (world.coopFoci: alleen met meer dan een focus, zodat alles
// bij een groep precies zo blijft als voorheen) en wie er bediend wordt. Uit (standaard): geen foci.
export const SPRONG_M = 300, SPRONG_S = 0.8;
export function werkFoci(world, dt = 0) {
  const n = world.coopNet; if (!n || n.role !== 'host' || !n.foci) return null;
  const p = hoofdspeler(world);
  if (p && Number.isFinite(p.x)) n.hostLast = { x: p.x, y: p.y };
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) { world.coopFoci = null; world.coopFociInfo = null; return null; }
  leegRegister(n.foci);
  const weg = new Set(n.hub.roster.spelers.filter((s) => s.verbinding === 'lost').map((s) => s.slot));
  // Elke gast is een figuur (#502), dus de lus hieronder dekt ook plek 1. De computermetgezel hoort bij geen plek.
  for (const fig of Object.values(figures(world))) if ((!fig.inVeh || bestuurt(fig)) && !weg.has(fig.slot)) zetPlek(n.foci, fig.slot, fig.x, fig.y);
  const info = bouwFoci({ x: p.x, y: p.y }, n.foci, { max: FOCI_MAX });
  world.coopFociInfo = info;
  world.coopFoci = info.foci.length > 1 ? info.foci : null;
  return info;
}

// Een droge, vrije plek bij (x, y) voor een figuur die binnenkomt, uitstapt of bij de groep wordt gezet (#366): eerst een
// kring eromheen (de voorkeurshoek eerst), dan de dichtstbijzijnde open plek of straat. Zonder kaart of coopVrij is de
// gevraagde kring genoeg. Geeft null als er niets droog is.
const VRIJ_RINGEN = [2.2, 4.5, 8];
function drogePlekBij(world, x, y, a0 = 0) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const vrij = (qx, qy) => !world.coopVrij || world.coopVrij(qx, qy, world);
  for (const r of VRIJ_RINGEN) {
    for (let i = 0; i < 8; i++) {
      const a = a0 + i * Math.PI / 4, qx = x + Math.cos(a) * r, qy = y + Math.sin(a) * r;
      if (vrij(qx, qy)) return { x: qx, y: qy };
    }
  }
  const map = world.map;
  const kandidaten = [
    map && typeof map.findOpenSpawn === 'function' ? map.findOpenSpawn(x, y, 60) : null,
    map && typeof map.nearestRoadPoint === 'function' ? map.nearestRoadPoint(x, y, 120) : null,
  ];
  for (const q of kandidaten) if (q && Number.isFinite(q.x) && Number.isFinite(q.y) && vrij(q.x, q.y)) return { x: q.x, y: q.y };
  return null;
}

// Een speler zet de band terug naast de gastheer (de eerste droge plek rond hem, anders de dichtstbijzijnde droge plek).
// Vindt hij niets, dan blijft het lichaam waar het is: de band probeert daarna de boot (#366).
function zetBijGroep(world, lichaam, a0) {
  const p = hoofdspeler(world);
  const plek = drogePlekBij(world, p.x, p.y, a0);
  if (plek) { lichaam.x = plek.x; lichaam.y = plek.y; }
  lichaam.gz = p.gz || 0; lichaam.vx = 0; lichaam.vy = 0;
  return !!plek;
}
// Zit de gastheer op het water in een boot en is er rond hem geen droge plek, dan zet de band een speler in de boot (een plek, anders naast de boot in het water)
// in plaats van in zee; een boot ligt niet aan de kant. Geeft true als de speler in de boot zit (#434).
export function zetInBoot(world, lichaam) {
  const hp = hoofdspeler(world), v = hp && hp.inVehicle;
  if (!v || !v.isBoat || v.sinking || v.wrecked || !figuurPlekken(v)) return false;
  if (lichaam === world.companion) {
    if (v.passenger) return false;
    lichaam.inVehicle = v; v.passenger = 'companion'; lichaam.coopUit = false; lichaam.vx = 0; lichaam.vy = 0;
    return true;
  }
  if (Object.values(figures(world)).filter((f) => f.inVeh === v).length >= figuurPlekken(v)) return false;
  // dezelfde stoelen als bij de band (vrijeStoel: 2 en hoger); stoel 0 is de bestuurder, dus daar zat de gast in de gastheer (samen-qa 24-11, M06)
  lichaam.inVeh = v; lichaam.coopVoertuig = true; lichaam.stoel = vrijeStoel(world, lichaam, v); lichaam.x = v.x; lichaam.y = v.y; lichaam.vx = 0; lichaam.vy = 0;
  return true;
}
const BOOT_MELD = 'Je zit weer in de boot.'; zetGroepWarpHaken({ inBoot: zetInBoot }); // groepwarp.js: de vluchtboot van M06 neemt de gasten mee

// Een droge plek voor een lichaam dat vastzit of uit een voertuig stapt: eerst rond de plek waar het zelf staat, nooit bij de gastheer.
function zetDroogBij(world, lichaam, a0) {
  const plek = drogePlekBij(world, lichaam.x, lichaam.y, a0);
  if (plek) { lichaam.x = plek.x; lichaam.y = plek.y; }
  lichaam.vx = 0; lichaam.vy = 0;
  return !!plek;
}

// Elke extra speler (plek 2 en hoger) mag overal lopen (#429, docs/COOP-GAST.md): geen waarschuwing, geen band, geen terugzetten. De gastheer laadt de wereld
// rond elke speler (coopfoci.js). Wat hier nog gebeurt: staat de wereld rond hem nog niet klaar, dan staat hij even stil, en zit hij vast in water of een muur,
// dan zet de gastheer hem op de dichtstbijzijnde droge plek bij hemzelf.
export function wachtFiguren(world, dt) {
  const p = hoofdspeler(world); if (!p || !Number.isFinite(p.x)) return;
  for (const fig of Object.values(figures(world))) {
    if (fig.inVeh) { fig.wacht = false; continue; }
    const los = losVoor(world, fig.slot, fig.x, fig.y);
    if (los.wacht && !fig.wacht && world.coopMeld) world.coopMeld(fig.slot, WACHT_TEKST);
    fig.wacht = los.wacht;
    if (fig.wacht) { fig.vx = 0; fig.vy = 0; }
    fig.vastMeet = (fig.vastMeet || 0) + dt; // vast in water of een muur: vier keer per seconde meten, want er kunnen tot 16 spelers zijn
    if (fig.vastMeet >= 0.25) { fig.vastTijd = !fig.swimming && world.coopVrij && !world.coopVrij(fig.x, fig.y, world) ? (fig.vastTijd || 0) + fig.vastMeet : 0; fig.vastMeet = 0; }
    if (fig.vastTijd >= VAST_TERUG_S) {
      fig.vastTijd = 0; fig.wacht = false; fig.vx = 0; fig.vy = 0;
      if (!zetDroogBij(world, fig, (fig.slot * 1.7) % (Math.PI * 2))) {
        if (zetInBoot(world, fig)) { if (world.coopMeld) world.coopMeld(fig.slot, BOOT_MELD); continue; }
        continue; // nergens droog en geen boot: hij blijft staan en de volgende meting probeert het opnieuw (geen valse melding)
      }
      if (world.coopMeld) world.coopMeld(fig.slot, 'Je zat vast. Je staat weer op een droge plek.');
    }
  }
}

// De speler van Tessa (plek 1) mag net zo ver weg als elke andere speler (#388): alleen het laden van de wereld om haar heen laat haar even stilstaan.
export function wachtMetgezel(world, dt) {
  const c = world.companion, p = hoofdspeler(world);
  if (!c || !p || !world.coop || !world.coop.remote || c.inVehicle || c.state === 'dead' || !Number.isFinite(p.x) || !Number.isFinite(c.x)) { if (c) c.coopWacht = false; return false; }
  const los = losVoor(world, 1, c.x, c.y);
  if (los.wacht && !c.coopWacht && world.coopMeld) world.coopMeld(1, WACHT_TEKST);
  c.coopWacht = los.wacht;
  if (c.coopWacht) { c.vx = 0; c.vy = 0; }
  return c.coopWacht;
}

// B (gast): "Bij de groep komen": de gastheer zet je lichaam naast zich. Een gast die los loopt kan zo altijd terug (#429).
export const BIJ_GROEP_WACHT_S = 3;
export function bijGroepGebaar(world) {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.joined) return false;
  const nu = Date.now() / 1000;
  if (n.bijGroepT && nu - n.bijGroepT < BIJ_GROEP_WACHT_S) return false;
  n.bijGroepT = nu;
  return n.session.sendEvent({ k: 'bijgroep' });
}
// De host zet het lichaam van deze gast naast zich, tenzij hij in een voertuig zit of de gastheer zelf een voertuig neemt.
export function bijGroepHost(world, slot) {
  const n = world.coopNet; if (!n || n.role !== 'host' || slot < 1 || !hoofdspeler(world)) return false;
  const lichaam = lichaamVan(world, slot, true); // (#516) elke gast is een figuur, ook plek 1
  if (!lichaam || lichaam.inVehicle || lichaam.inVeh) return false; // elke gast is een figuur (#502): geen aparte dode-Tessa-regel meer
  const droog = zetBijGroep(world, lichaam, (slot * 1.7) % (Math.PI * 2));
  lichaam.wacht = false; lichaam.coopWacht = false; lichaam.ongeladen = 0;
  if (!droog && zetInBoot(world, lichaam)) { if (world.coopMeld) world.coopMeld(slot, BOOT_MELD); return true; }
  if (droog && world.coopMeld) world.coopMeld(slot, 'Je staat weer bij de groep.');
  return true;
}

// De opdracht van de gastheer is gelukt of mislukt: elke gast leest het (en bij gelukt wat zijn deel was), zodat niemand raadt (#371)
export function uitslagMelden(world, ok, label, reden = '', loon = 0, gestopt = false, id = null) {
  const n = world.coopNet; if (!n || n.role !== 'host') return false;
  const gid = id || (n.meedoen && n.meedoen.opdracht) || null; // de groep van deze opdracht (#452)
  const r = n.hub.announce({ k: 'uitslag', ok: !!ok, ...(gestopt ? { gestopt: true } : null), label: String(label || '').slice(0, 60), reden: String(reden || '').slice(0, 60), deel: ok ? deelBedrag(n, loon, gid) : 0, ...(gid ? { id: gid } : null) });
  // een gelukte verhaalopdracht telt ook in het eigen verhaal van wie hem meespeelde (#429): alleen wie ja zei, niet wie nee zei of niet werd gevraagd
  const stand = standVan(n.meedoen, gid || undefined);
  if (ok && !gestopt && stand && stand.stap) for (const slot of meespelers(n.meedoen, gid || undefined)) if (slot >= 1) n.hub.announce({ k: 'verhaalstap', stap: stand.stap, label: String(label || '').slice(0, 60) }, slot);
  return r;
}

// Bij een rolstap van de inbraak gaat mee wie er meedoet (#438), zodat elk scherm dezelfde rollen ziet als de host.
function rolMee(world) {
  const st = activeStage();
  return st && isRolstap(st.kind) && world.mission ? rolDeelnemers(world, world.mission.id || null) : null;
}

// De opdrachtstand per groep (#452): de lopende opdracht van deze wereld krijgt een eigen record met stap, doelen en deelnemers.
// #492: de leden (gastplekken) van een missiegroep, voor een bericht dat alleen die groep aangaat.
const groepLeden = (n, id) => {
  const g = n && n.groepen && groepRecord(n.groepen, id);
  return g && Array.isArray(g.deelnemers) ? g.deelnemers.filter((s) => Number.isInteger(s) && s >= 1) : [];
};

// Een nieuwe opdracht sluit de vorige groep af; een andere groep die nog loopt, blijft staan. Zo lopen twee opdrachten niet door
// elkaar: de stap van de een verandert niets aan de stand van de ander.
function werkGroepenBij(world, n, huidig) {
  const st = n.groepen || (n.groepen = maakGroepen());
  const id = huidig && huidig.id;
  if (!id) {
    if (n.groepId) { groepBeeindig(st, n.groepId); n.groepId = null; }
  } else {
    if (n.groepId && n.groepId !== id) groepBeeindig(st, n.groepId);
    n.groepId = id;
    const deelnemers = world.coopGroepDeelnemers ? world.coopGroepDeelnemers(id) : [0];
    // De leider blijft wie hij was: een gast die zijn eigen opdracht startte blijft de leider als de gastheer toekijkt (#492).
    const bestaand = groepRecord(st, id);
    groepBegin(st, { id, label: huidig.label || '', index: huidig.index, stap: huidig.stap || '', lateInstap: huidig.lateInstap !== false, deelnemers, doelen: doelenVan(world.mission), leider: bestaand ? bestaand.leider : null, activiteit: 'missie' }, now(world));
    // een missiegroep gaat voor: een eigen activiteit van dezelfde plek houdt op een groep te zijn
    for (const s of deelnemers) for (const g of groepLijst(st)) if (g.id.startsWith(`bezig|${s}|`)) groepBeeindig(st, g.id);
  }
  const open = [0, ...n.hub.roster.spelers.filter((s) => s.verbinding !== 'lost').map((s) => s.slot)];
  groepRuimOp(st, open);
  world.coopGroepen = st;
}

// Een nieuwe opdracht van de gastheer: elke gast krijgt "Meedoen?" (#429). Verplicht waar de stap de gast-hoofdrol nodig heeft
// (world.coopStapRegel: haak die de coöp-regel van de huidige verhaalstap geeft, cooproles.js coopRule; zonder haak is meedoen vrij).
function nodigUit(world, n, huidig) {
  if (!n || !n.meedoen) return; // (#1089) een host zonder Meedoen-stand (mock, half opgebouwd) nodigt niemand uit, geen fout
  const sl = opdrachtSleutel(huidig && { actief: true, ...huidig });
  if (sl && sl === n.meedoen.opdracht) { tweedeKans(world, n, huidig); return; }
  if (sl === (n.meedoen.opdracht || null)) return;
  if (!sl) { meedoenEinde(n.meedoen); return; }
  const regel = world.coopStapRegel ? world.coopStapRegel() : null;
  const slots = n.hub.roster.spelers.filter((s) => s.slot !== 0 && s.verbinding !== 'lost').map((s) => s.slot);
  const stap = stapVanMissie(huidig.index); // een verhaalopdracht: de gast ziet of hij hem al deed of dat zijn verhaal meespringt (#429)
  const sw = samenWaarschuwing(world, 'missie', null, world.mission ? world.mission.samen : null); // een opdracht die nog niet (helemaal) samen werkt: de gast hoort het ook, hij mag toch meedoen
  for (const u of meedoenBegin(n.meedoen, sl, slots, regel, stap, (slot) => rosterNaam(n, slot))) {
    if (u.hersteld) { meldHersteld(world, n, u, huidig.label); continue; } // koos al bij de vorige gastheer (#452)
    n.hub.announce({ k: 'meedoen', label: String(huidig.label || '').slice(0, 80), verplicht: u.verplicht, sec: u.sec, ...(stap ? { stap } : null), ...(sl ? { id: sl } : null) }, u.slot);
    if (sw && world.coopMeld) world.coopMeld(u.slot, sw.start);
  }
}
// Na een hostwissel (#452): de naam in de spelerslijst (de sleutel van de geërfde meedoen-stand) en de melding voor wie zijn keuze terugkrijgt.
const rosterNaam = (n, slot) => { const r = lijst(n.hub.roster).find((x) => x.slot === slot); return r ? r.naam : ''; };
function meldHersteld(world, n, u, label) {
  const id = n.meedoen && n.meedoen.opdracht, stap = n.meedoen && n.meedoen.stap;
  return n.hub.announce({ k: 'meedoenterug', ja: u.hersteld !== 'nee', label: String(label || '').slice(0, 80), ...(id ? { id } : null), ...(stap ? { stap } : null) }, u.slot);
}
// De tekst bij de gast die na een hostwissel zijn keuze terugkrijgt.
export const meedoenTerugTekst = (ja, label) => `${String(label || 'De opdracht').slice(0, 60)} loopt door bij de nieuwe speler. ${ja ? 'Je doet weer mee.' : 'Je kijkt mee, zoals je koos.'}`;
// De tweede kans (kwaliteitsronde 0.70): de opdracht gaat naar een volgende stap met late instap. Wie nog niets zei, ziet de vraag
// opnieuw; wie alleen te laat was voor een race- of kluisstap, wordt opnieuw uitgenodigd. Eén keer per stap (de stap staat in n.missie).
function tweedeKans(world, n, huidig) {
  const vorige = n.missie;
  if (!vorige || !huidig || vorige.stap === huidig.stap || huidig.lateInstap === false) return;
  for (const u of meedoenTweedeKans(n.meedoen)) {
    // tweede: dezelfde vraag nog een keer; een gast die intussen bij een andere groep hoort, laat hem liggen (#452)
    n.hub.announce({ k: 'meedoen', label: String(huidig.label || '').slice(0, 80), verplicht: false, sec: u.sec, tweede: true, ...(n.meedoen.stap ? { stap: n.meedoen.stap } : null), ...(n.meedoen.opdracht ? { id: n.meedoen.opdracht } : null) }, u.slot);
  }
}
// Een gast die laat aansluit terwijl een opdracht loopt krijgt dezelfde uitnodiging als wie erbij was, na de melding wat er speelt (#429).
function nodigLaatUit(world, slot) {
  const n = world.coopNet, m = n && n.missie; if (!m || !n.meedoen || !n.meedoen.opdracht) return false;
  const u = meedoenLaat(n.meedoen, slot, world.coopStapRegel ? world.coopStapRegel() : null, m.lateInstap !== false, m.id || undefined, rosterNaam(n, slot)); if (!u) return false;
  if (u.hersteld) return meldHersteld(world, n, u, m.label);
  if (u.toeschouwer) return n.hub.announce({ k: 'toeschouwer', label: String(m.label || '').slice(0, 80), ...(m.id ? { id: m.id } : null) }, slot); // een race, kluis of klok: je kijkt mee tot de volgende (#452)
  return n.hub.announce({ k: 'meedoen', label: String(m.label || '').slice(0, 80), verplicht: u.verplicht, sec: u.sec, ...(n.meedoen.stap ? { stap: n.meedoen.stap } : null), ...(m.id ? { id: m.id } : null) }, slot);
}
// Wie hengelt, pannenkoeken bakt of de beiaard speelt: bewaar het per plek en geef het door aan de andere gasten (#429).
function bezigMelden(world, n, slot, a) {
  const was = world.coopBezigVan && world.coopBezigVan[slot] ? world.coopBezigVan[slot].a : null;
  if (!zetBezig(world, slot, a)) return false;
  const nu = bezigId(a);
  const gid = (x) => `bezig|${slot}|${x}`;
  // Een eigen activiteit is een groep van één: ze bestaat zolang de gast bezig is en
  // verdwijnt bij de wisseling of het einde (#492). Een missiegroep gaat voor; dan geen
  // tweede groep voor dezelfde plek.
  if (was && was !== nu) { try { if (world.coopGroepEind) world.coopGroepEind(gid(was)); } catch (e) { devWarn('coopnet', e); } }
  if (nu) {
    const bestaand = world.coopGroepen ? groepVanSlot(world.coopGroepen, slot) : null;
    if (!bestaand || bestaand.id === gid(nu)) {
      try {
        if (world.coopGroepStart) world.coopGroepStart({ id: gid(nu), label: BEZIG_NAAM[nu] || nu, activiteit: nu, deelnemers: [slot], leider: slot, stap: 'Bezig' });
      } catch (e) { devWarn('coopnet', e); }
    }
  }
  for (const s of n.hub.roster.spelers) if (s.slot !== 0 && s.slot !== slot && s.verbinding !== 'lost') n.hub.announce(bezigVanEvent(slot, nu), s.slot);
  return true;
}
// Een gast die aansluit hoort wie er al bezig is; een gast die weggaat is niet meer bezig.
function bezigVoorNieuwe(world, n, slot) { for (const [s, e] of Object.entries(world.coopBezigVan || {})) if (+s !== slot) n.hub.announce(bezigVanEvent(+s, e.a), slot); }
// De passieve stand (#447): de gast vraagt, de host bewaart en geeft door; een gast die aansluit hoort de standen, een gast die weggaat is weer passief.
function passiefDoorgeven(world, n, slot) {
  const a = isPassief(world.coopPvp, slot);
  for (const s of n.hub.roster.spelers) if (s.slot !== 0 && s.verbinding !== 'lost') n.hub.announce(passiefVanEvent(slot, a), s.slot);
}
function passiefVoorNieuwe(world, n, slot) { for (const s of Object.keys((world.coopPvp || {}).actief || {})) if (+s !== slot) n.hub.announce(passiefVanEvent(+s, false), slot); }
function passiefWeg(world, slot) {
  const n = world.coopNet; if (!world.coopPvp) return;
  const was = !isPassief(world.coopPvp, slot); verwijderSpeler(world.coopPvp, slot);
  if (was && n && n.role === 'host') passiefDoorgeven(world, n, slot);
}
// De knop in het spelersoverzicht, voor host en gast. Geeft { ok, passief, rest }; bij een gast komt de echte stand terug als antwoord van de host (passiefvan).
export function zetPassiefGebaar(world, passief) {
  const n = world.coopNet, st = world.coopPvp; if (!n || !st) return { ok: false, passief: true, rest: 0 };
  if (n.role === 'host') {
    const r = wisselPassief(st, 0, passief, now(world));
    if (r.ok && !r.zelfde) { passiefDoorgeven(world, n, 0); if (world.addMessage) world.addMessage(r.passief ? PVP_TEKST.passiefAan : PVP_TEKST.passiefUit, 4); }
    else if (!r.ok && world.addMessage) world.addMessage(PVP_TEKST.wacht(r.rest), 3);
    return r;
  }
  const slot = (n.session && n.session.slot) || 1, ik = isPassief(st, slot);
  if (!n.session || !(n.session.caps || []).includes('pvp')) { if (world.addMessage) world.addMessage(PVP_TEKST.nietBeschikbaar, 3); return { ok: false, passief: ik, rest: 0 }; }
  if (ik === !!passief) return { ok: true, passief: ik, rest: 0, zelfde: true };
  try { n.session.sendEvent(passiefEvent(passief)); } catch (e) { return { ok: false, passief: ik, rest: 0 }; }
  return { ok: true, passief: ik, rest: 0, gevraagd: true };
}
export const kanPassiefKiezen = (world) => { const n = world.coopNet; return !!n && !!world.coopPvp && (n.role === 'host' || !!(n.session && (n.session.caps || []).includes('pvp'))); };
export const passiefStandVan = (world) => { const n = world.coopNet; return n && world.coopPvp ? isPassief(world.coopPvp, n.role === 'host' ? 0 : (n.session && n.session.slot) || 1) : true; };
function bezigWeg(world, slot) { const n = world.coopNet; if (n && n.role === 'host') bezigMelden(world, n, slot, null); }
// ---- gezamenlijke keuzes (#452, coopgroep.js): een tijdsprong (slapen, onderduiken) gebeurt pas als alle andere spelers J zeggen.
// Geen antwoord binnen STEM_SEC seconden is nee. Wie weggaat tijdens de stemming telt niet meer mee. Vraagt de host het zelf, dan stemt hij niet:
// wie het vraagt is akkoord. Een voorstel van een gast (`opts.vrager`, #1169) laat de host wel stemmen (`opts.metOpener`, J of N in zijn eigen scherm).
const verbondenGasten = (n) => n.hub.roster.spelers.filter((s) => s.slot !== 0 && s.verbinding !== 'lost').map((s) => s.slot);
// Wat de host doet als een voorstel is aangenomen (van een gast of van hemzelf): de klok, de sessie of de cheats zijn van de wereld.
export function stemActieHost(world, v) {
  return () => {
    if (v.soort === 'slapen' || v.soort === 'reizen') { world.clock = v.uur != null ? v.uur : 7.5; }
    else if (v.soort === 'onderduiken') { world.clock = (((world.clock + (v.uren != null ? v.uren : 6)) % 24) + 24) % 24; }
    else if (v.soort === 'cheats') world.coopCheatsOk = true;
    else if (v.soort === 'overslaan') import('./cinematics.js').then((c) => { if (c.isCinematicActive()) c.skipCinematic(); }).catch(() => {}); // #1565: het filmpje stopt voor iedereen, na akkoord
    else if (v.soort === 'verhaalstap') import('./story.js').then((s) => { s.skipCurrent({ confirmed: true }); }).catch(() => {}); // besluit 11 (13-12): de verhaalstap gaat voor iedereen over, na akkoord; geen hostrecht
    else if (v.soort === 'stoppen') stopCoopNet(world);
    else if (v.soort === 'laden' && world.coopNet) world.coopNet.stopOver = 1.5; // de uitslag gaat eerst naar de gasten; de voorsteller laadt daarna zelf zijn spel
  };
}
// a timed vote gets J/N before older offers that stay open (only the takeover question, priority 1, goes first)
const STEM_VOORRANG = 2;
function stemStart(world, soort, tekst, naAkkoord, naNee, opts = {}) {
  const n = world.coopNet; if (!n || n.role !== 'host') return false;
  if (n.stem || n.kick) { if (world.addMessage) world.addMessage(STEM_HOST.bezig, 3); return false; }
  const st = stemBegin((n.stemTeller = (n.stemTeller | 0) + 1), soort, tekst, verbondenGasten(n), undefined, opts);
  n.laatsteStemTijd = n.hubTijd || 0;
  if (st.uitslag) { // niemand meer te vragen, of 1-1 en dan wint de voorsteller (#1701): de uitslag staat meteen vast
    const ok = st.uitslag === 'ja', gasten = verbondenGasten(n), tekst = stemUitslagTekst(ok, st.reden, soort);
    if (Number.isInteger(opts.vrager) && opts.vrager >= 1 && gasten.includes(opts.vrager)) { n.hub.announce(stemEvent(st, true), opts.vrager); n.hub.announce(stemUitslagEvent(st.id, ok, st.reden), opts.vrager); } // de gast die voorstelde hoort de uitslag en voert zijn eigen deel uit
    if (gasten.length && world.addMessage) world.addMessage(tekst, 4);
    if (gasten.length && world.coopMeld) for (const slot of gasten) if (slot !== opts.vrager) world.coopMeld(slot, tekst);
    const f = ok ? naAkkoord : naNee;
    if (f) { try { f(); } catch (e) { console.error('stem', e); } }
    return true;
  }
  n.stem = { st, ok: naAkkoord || null, nee: naNee || null };
  for (const slot of Object.keys(st.keuze).map(Number)) if (slot >= 1 && st.keuze[slot] === 'wacht') n.hub.announce(stemEvent(st), slot);
  if (Number.isInteger(opts.vrager) && opts.vrager >= 1) n.hub.announce(stemEvent(st, true), opts.vrager); // de voorsteller telt als ja en hoort alleen de uitslag
  if (st.keuze[0] === 'wacht' && isAfwezig(world)) stemAfwezig(st, 0); // de host zit zelf in een scène of laadt: hij telt niet mee
  if (st.keuze[0] === 'wacht') { // de host stemt mee: dezelfde J/N-vraag als bij een gast (controls.js coopVraag leest world.coopStem)
    world.coopStem = { id: st.id, soort, tekst: st.tekst, rest: st.rest, host: true };
    if (world.addMessage) world.addMessage(stemVraagTekst(st.tekst), Math.min(30, st.rest));
  } else if (world.addMessage) world.addMessage(STEM_HOST.wacht, 4);
  return true;
}
// De host antwoordt zelf op een voorstel van een gast (J of N).
export function hostStem(world, ja) {
  const n = world.coopNet, q = world.coopStem;
  if (n && n.role === 'host' && n.kick && q && q.host && q.id === n.kick.st.id) { world.coopStem = null; jnKlaar(world, 'stem'); if (world.addMessage) world.addMessage(ja ? 'Je stemde ja.' : 'Je stemde nee.', 3); return kickAntwoord(n.kick.st, 0, ja); } // de kickstemming (#1569)
  if (!n || n.role !== 'host' || !n.stem || !q || !q.host || q.id !== n.stem.st.id) return false;
  world.coopStem = null; jnKlaar(world, 'stem');
  if (world.addMessage) world.addMessage(ja ? 'Je stemde ja.' : 'Je stemde nee.', 3);
  return stemAntwoord(n.stem.st, 0, ja);
}
function stemTikHost(world, n, dt, activePrompt = activeCoopPrompt(world)) {
  const s = n.stem, st = s.st, nu = new Set(verbondenGasten(n));
  for (const slot of Object.keys(st.keuze).map(Number)) if (slot >= 1 && !nu.has(slot)) stemVerval(st, slot);
  if (world.coopStem && world.coopStem.host && activePrompt === 'stem') { const a = jnAntwoord(world, 'stem', Date.now(), STEM_VOORRANG); if (a) hostStem(world, a === 'j'); }
  stemTik(st, dt);
  if (!st.uitslag) return;
  n.stem = null; n.laatsteStemTijd = n.hubTijd || 0;
  if (world.coopStem && world.coopStem.host) world.coopStem = null;
  const ok = st.uitslag === 'ja';
  for (const slot of nu) n.hub.announce(stemUitslagEvent(st.id, ok, st.reden), slot);
  if (world.addMessage) world.addMessage(stemUitslagTekst(ok, st.reden, st.soort), 4);
  noteStemming(world, st.soort, ok); // het avondoverzicht (#1690)
  const f = ok ? s.ok : s.nee;
  if (f) { try { f(); } catch (e) { console.error('stem', e); } }
}
// ---- kicken als stemming (#1569, ADR 0069): geen hostrecht. Elke speler kan een voorstel doen; de andere spelers (zonder het doel) stemmen J of N
// (multiplayerkick.js), een meerderheid beslist, bij gelijk wint de voorsteller (#1701), en de voorsteller telt als ja. Wie de sessie draait voert de uitslag alleen uit (removeGuest).
// De kiezers: de speler op plek 0 (als er een speler is; niet op een dedicated server) en alle verbonden gasten.
const tokenVan = (n, slot) => { const s = n.hub && n.hub.sessions.get(slot), t = s && s.guest && s.guest.token; return t ? String(t) : ''; };
// Een token telt hooguit één keer als kiezer: wie meerdere verbindingen met hetzelfde token opent, heeft nog steeds één stem (audit 13-12).
const kickKiezers = (n) => {
  const gezien = new Set(), uit = [];
  for (const s of [...(n.koploos ? [] : [0]), ...verbondenGasten(n)]) { const t = s >= 1 ? tokenVan(n, s) : ''; if (t) { if (gezien.has(t)) continue; gezien.add(t); } uit.push(s); }
  return uit;
};
function kickSleutel(n, slot) { // de afkoeling hoort bij het token én bij de plek: wie opnieuw aansluit met een nieuw token begint niet schoon (audit 13-12)
  if (slot === 0) return ['h0'];
  const t = tokenVan(n, slot);
  return [...(t ? ['t' + t] : []), 's' + slot];
}
// seconden dat elke speler in de sessie zit (de klok loopt op de host; plek 0 vanaf het begin)
const stemSindsLaatste = (n) => (n.hubTijd || 0) - (n.laatsteStemTijd || 0); // seconden sinds de laatste stem (een sessie telt vanaf het begin; #1701)
export function kickVoorstelHost(world, voorsteller, doel) {
  const n = world.coopNet; if (!n || n.role !== 'host' || !n.hub) return { ok: false, tekst: KICK_TEKST.alleen };
  if (handoverRunning(world)) return { ok: false, reden: 'overdracht', tekst: KICK_TEKST.overdracht }; // geen afkoeling: het voorstel is niet gedaan
  if (!n.kickStaat) n.kickStaat = maakKickStaat();
  const kiezers = kickKiezers(n), sleutel = kickSleutel(n, voorsteller);
  const mag = kickMag({ staat: n.kickStaat, sleutel, voorsteller, doel, spelers: kiezers, bezig: !!(n.stem || n.kick), stemSinds: stemSindsLaatste(n) });
  if (!mag.ok) return mag;
  kickNoteer(n.kickStaat, sleutel); // ook een voorstel dat niet slaagt telt voor de cooldown
  n.laatsteStemTijd = n.hubTijd || 0;
  if (kiezers.length < 3 && doel !== voorsteller) { const dm = KICK_TEKST.doelTwee(gastNaam(world, voorsteller)); if (doel >= 1) { if (world.coopMeld) world.coopMeld(doel, dm); } else if (world.addMessage) world.addMessage(dm, 8); } // twee spelers: de te kicken speler hoort het meteen (#1701)
  const naam = gastNaam(world, doel), vNaam = gastNaam(world, voorsteller);
  const st = kickBegin({ id: (n.stemTeller = (n.stemTeller | 0) + 1), doel, voorsteller, kiezers, naam });
  n.kick = { st, naam, vNaam };
  for (const slot of kiezers) if (slot >= 1 && slot !== doel && st.keuze[slot] === 'wacht') n.hub.announce(stemEvent(st), slot);
  if (voorsteller >= 1) n.hub.announce(stemEvent(st, true), voorsteller); // de voorsteller telt als ja en hoort alleen de uitslag
  if (voorsteller !== 0) { if (world.addMessage) world.addMessage(KICK_TEKST.voorstel(vNaam, naam), 5); }
  if (st.keuze[0] === 'wacht' && isAfwezig(world)) kickAfwezig(st, 0);
  if (st.keuze[0] === 'wacht') {
    world.coopStem = { id: st.id, soort: 'kick', tekst: st.tekst, rest: st.rest, host: true };
    if (world.addMessage) world.addMessage(stemVraagTekst(st.tekst), Math.min(30, st.rest));
  }
  if (st.uitslag) kickKlaar(world, n);
  return { ok: true };
}
// een race, wedstrijd, score of arenaronde loopt bij wie de sessie draait en gaat niet mee in een overname (zelfde regel als bij overdragen)
function wedstrijdBezig(world, n) { const W = n.wed; return !!((W && (W.r || W.sc || W.lv)) || arenaLoopt(world)); }
function kickMeldUitslag(world, n, id, doel, ok, reden, naam) {
  for (const slot of kickKiezers(n)) if (slot >= 1 && slot !== doel) n.hub.announce(stemUitslagEvent(id, ok, reden), slot);
  if (world.addMessage) world.addMessage(kickUitslagTekst(ok, reden, naam), 5);
}
function kickKlaar(world, n) {
  const k = n.kick; if (!k) return;
  n.laatsteStemTijd = n.hubTijd || 0;
  const st = k.st, ok = st.uitslag === 'ja';
  n.kick = null;
  if (world.coopStem && world.coopStem.host && world.coopStem.id === st.id) world.coopStem = null;
  const reden = st.uitslag === 'vervallen' ? 'vervallen' : st.reden === 'geen antwoord' ? 'geen antwoord' : '';
  if (ok && st.doel === 0 && wedstrijdBezig(world, n)) { n.hostWegWacht = { id: st.id, naam: k.naam }; if (world.addMessage) world.addMessage(KICK_TEKST.wegHostWacht, 8); return; } // een wedstrijd draagt een overname niet mee: de uitslag gaat pas naar de gasten als hij voorbij is, zodat de deelnemers niets verliezen (#1607)
  kickMeldUitslag(world, n, st.id, st.doel, ok, reden, k.naam);
  if (ok && st.doel === 0) { // de host zelf is weggestemd: de gasten starten de overname (hostWeggestemd), daarna stopt zijn hub en speelt hij weer solo in zijn eigen spel (geld en voortgang blijven)
    if (world.addMessage) world.addMessage(KICK_TEKST.wegHost, 8);
    n.stopOver = 1.5; // de uitslag gaat eerst naar de gasten (zoals bij laden)
    return;
  }
  if (ok) removeGuest(world, st.doel, { reden: 'stemming', duur: KICK_VERBOD_MS }); // uitvoering, geen recht: de uitslag is voor iedereen gelijk
}
function kickTikHost(world, n, dt, activePrompt = activeCoopPrompt(world)) {
  const k = n.kick, st = k.st, nu = new Set(kickKiezers(n));
  for (const slot of [st.doel, ...Object.keys(st.keuze).map(Number)]) if (!st.uitslag && !nu.has(slot)) kickVerval(st, slot); // wie wegvalt telt niet meer mee
  if (world.coopStem && world.coopStem.host && world.coopStem.id === st.id && activePrompt === 'stem') { const a = jnAntwoord(world, 'stem', Date.now(), STEM_VOORRANG); if (a) hostStem(world, a === 'j'); }
  kickTik(st, dt);
  if (st.uitslag) kickKlaar(world, n);
}
// Een speler stelt voor iemand te verwijderen: de host rekent het zelf uit, een gast vraagt het de host (stemverzoek met soort 'kick').
export function kickVoorstel(world, doel) {
  const n = world && world.coopNet; if (!n || !Number.isInteger(doel)) return false;
  if (n.role === 'host') {
    const r = kickVoorstelHost(world, 0, doel);
    if (!r.ok && world.addMessage) world.addMessage(r.tekst, 5);
    return !!r.ok;
  }
  return stemVerzoek(world, 'kick', null, null, { doel });
}
// ---- een verhaal-keuze van de groep (#686): de host telt de stemmen van alle spelers; de meerderheid wint en
// bij een gelijkspel beslist de stem van de opener (plek 0). Wie niet antwoordt telt niet mee; zonder stemmen
// valt de keuze terug op de standaardkeuze van de ronde (stagechoice.js).
function keuzeStemStart(world, opties, tekst, fallback = -1, opts = null) {
  const n = world.coopNet; if (!n || n.role !== 'host' || !n.hub) return null;
  if (n.keuzeStem) return null;
  const alleen = opts && Array.isArray(opts.slots) ? new Set(opts.slots) : null; // G17: alleen de deelnemers van een bijbaan
  const gasten = verbondenGasten(n).filter((s) => !alleen || alleen.has(s));
  if (!gasten.length) return null; // alleen: de keuze is gewoon van de opener, stagechoice kiest direct
  const sec = keuzeStemSec(opts && opts.sec, getSettings(), gasten.map((g) => (n.helptijd && n.helptijd[g]) || 1)); // P28: standaard 14 s, opgerekt door Meer tijd van de host en van elke gast
  const st = stemKeuzeBegin((n.keuzeTeller = (n.keuzeTeller | 0) + 1), opties, [0, ...gasten], { fallback, tekst, ...(sec ? { sec } : {}) });
  if (!st.opties.length) return null;
  n.keuzeStem = st;
  n.keuzeStemSinds = Number(world.time) || 0;
  for (const slot of gasten) n.hub.announce(stemEvent(st), slot);
  if (world.addMessage) world.addMessage(KEUZE_TEKST.stem(eigenNaam(world), st.opties), 4);
  return st;
}
function keuzeStemTikHost(world, dt) {
  const n = world.coopNet; if (!n || n.role !== 'host' || !n.keuzeStem) return null;
  const st = n.keuzeStem, nu = new Set(verbondenGasten(n));
  for (const slot of Object.keys(st.keuze).map(Number)) if (slot && !nu.has(slot)) stemKeuzeVerval(st, slot);
  stemKeuzeTik(st, dt);
  if (st.uitslag == null) return null;
  n.keuzeStem = null;
  for (const slot of nu) n.hub.announce(stemUitslagEvent(st.id, true, '', st.uitslag), slot);
  return st.uitslag;
}
// De gast antwoordt op de tijdstemming (J of N).
export function gastStem(world, ja) {
  const n = world.coopNet, q = world.coopStem; if (!n || n.role !== 'client' || !n.joined || !q) return false;
  world.coopStem = null; world.coopStemBeantwoord = q.id; world.coopStemSoort = q.soort; jnKlaar(world, 'stem');
  if (world.addMessage) world.addMessage(ja ? 'Je stemde ja.' : 'Je stemde nee.', 3);
  return n.session.sendEvent(stemAntwoordEvent(q.id, ja));
}
// De gast antwoordt op de uitnodiging (J of N): een bericht naar de gastheer.
export function gastMeedoen(world, ja) {
  const n = world.coopNet, u = world.coopUitnodiging; if (!n || n.role !== 'client' || !n.joined || !u || u.verplicht) return false;
  if (world.coopGroep) world.coopGroep.deelnemer = !!ja; // de keuze hoort bij deze opdracht, niet bij een andere groep (#452)
  world.coopUitnodiging = null; world.coopMeedoenNee = !ja; world.coopMeedoenJa = ja && u.stap ? u.stap : null; jnKlaar(world, 'meedoen');
  if (world.addMessage) world.addMessage(ja ? 'Je doet mee.' : 'Je doet niet mee: je loopt vrij rond. Beloning en voortgang van deze opdracht zijn niet voor jou.', 4);
  const id = world.coopGroep && world.coopGroep.id;
  return n.session.sendEvent({ k: 'meedoenantwoord', ja: !!ja, ...(id ? { id } : null) });
}

// Wie krijgt de beloning van deze opdracht: alle verbonden gasten die aan deze groep meespelen (wie nee zei, niet antwoordde of
// wegviel niet). id = de groep; zonder id de lopende opdracht. Zo telt de keuze bij de ene opdracht niet voor de andere (#452).
const deelSlots = (n, id = null) => {
  if (id && !standVan(n.meedoen, id)) return []; // een groep die niet (meer) loopt, betaalt niemand uit
  return n.hub.roster.spelers.filter((s) => s.slot !== 0 && s.verbinding !== 'lost' && krijgtDeel(n.meedoen, s.slot, id || undefined)).map((s) => s.slot);
};
// Wat elke meespeler krijgt: het volle bedrag, zonder verdeling of bonus (#452). Met niemand die meespeelt: 0.
const deelBedrag = (n, bedrag, id = null) => (deelSlots(n, id).length ? Math.max(0, Math.floor(Number(bedrag) || 0)) : 0);

// Missies, bijbanen en prijzen van de gastheer: elke meespelende gast krijgt het VOLLE bedrag in zijn eigen portemonnee (#452, #365);
// de gastheer kreeg het al. Geen verdeling en geen samenwerkingsbonus. Het geld komt met een gebeurtenis-id, dus één keer (#448).
// info (loopbaan, #381): { vak, basis, xp }. basis is het bedrag voor de loonfactor van de gastheer; de gast verdient daar op zijn eigen
// apparaat zijn eigen factor over en krijgt de volle loopbaanpunten.
export function deelMetGasten(world, bedrag, info = null) {
  const n = world.coopNet; if (!n || n.role !== 'host') return 0;
  const basis = Math.floor(info && Number(info.basis) > 0 ? Number(info.basis) : Number(bedrag));
  if (!(basis >= 1)) return 0;
  const geld = Math.min(basis, MAX_REWARD);
  verrekenBeloning(world, geld); // de gastheer zet zijn eigen save meteen klaar: een crash kost hem zijn beloning niet (#448)
  const extra = info && typeof info.vak === 'string' && info.vak ? { vak: info.vak.slice(0, 20), xp: Math.max(0, Math.round(Number(info.xp) || 0)) } : null;
  // #685: de groepssplitsing mee, zodat de gast dezelfde basis en factor ziet als de gastheer
  const groep = info && Number(info.groepsbasis) > 0 ? { basis: Math.floor(Number(info.groepsbasis)), n: Math.max(2, Math.round(Number(info.groepsn) || 2)) } : null;
  const door = extra || groep ? { ...(extra || {}), ...(groep || {}) } : null;
  const gid = info && typeof info.opdracht === 'string' && info.opdracht ? info.opdracht : null; // de groep die dit uitbetaalt (#452)
  // Beloning alleen voor wie meedoet (besluit coördinator 09-12, #1460): zonder groep (geen lopende opdracht en geen id) en zonder
  // info.slots deed niemand mee. Voorheen kreeg dan elke verbonden gast het volle bedrag, ook wie elders rondliep (een oogst, de
  // carbid- of botsautoprijs, een uitdaging van de gastheer alleen).
  const expliciet = !!(info && Array.isArray(info.slots));
  if (!expliciet && !gid && !standVan(n.meedoen)) return 0;
  const slots = deelSlots(n, gid).filter((s) => !expliciet || info.slots.includes(s)); if (!slots.length) return 0; // info.slots: alleen wie aan de dienst meedoet (bus, #444)
  let k = 0;
  const id = gebeurtenisId(n.sessieId || (n.sessieId = maakSessieId()), 'b', n.beloningTeller = (n.beloningTeller || 0) + 1); // één id per gebeurtenis, voor alle gasten (#448)
  for (const slot of slots) if (payGuest(world, geld, slot, door, id)) k++;
  return k;
}

// ---------------------------------------------------------------- de rolstap van de inbraak (#438)
// De lopende stap van de groep van deze gast, uit de eigen verhaaldefs (dezelfde data als de gastheer).
function heistStapGast(world) {
  const m = world.coopMissie;
  if (!m || !m.actief || !m.stap) return null;
  const def = (getMissionDefs() || [])[m.index];
  if (!def || !def.heist || !Array.isArray(def.stages)) return null;
  return def.stages.find((q) => q && typeof q.label === 'string' && q.label && m.stap.startsWith(q.label)) || null;
}

// #806: zodra twee spelers niet-passief zijn (echt PvP), interpoleert een gast
// met 60 ms in plaats van 120 ms, zodat reacties sneller in beeld staan.
export function zetPvpVertraging(world) {
  const n = world.coopNet;
  if (!n || n.role !== 'client' || !n.session) return;
  const delay = interpDelayVoorPvp(pvpAanDeGang(world.coopPvp));
  if (n.session.interpDelay !== delay) n.session.interpDelay = delay;
}

export function tickCoopNet(world, dt) {
  if (world.coopWissel) wisselTik(world, dt); // het spel overdragen (#439): ook als de sessie even weg is
  const n = world.coopNet; if (!n) return;
  const activePrompt = activeCoopPrompt(world);
  zetPvpVertraging(world);
  if (world.verhaalNodig && !world.paused) groepenUitnodigingTik(world, dt, activePrompt === 'nodig' ? (id) => jnAntwoord(world, id) : null); // Samen met ...: J of N, geen antwoord is nee (#1708)
  if (world.coopPings) {
    tickPings(world.coopPings, now(world));
    // Een baken is voor de anderen (#367): in een sessie van één zonder gasten is er niemand om het te zien,
    // dus 7/8/9 blijven stil in plaats van een zuil en een HUD-regel voor jezelf te zetten (#567).
    const iemandOmTeZien = n.role !== 'host' || n.hub.roster.spelers.some((x) => x.slot >= 1);
    if (!world.paused && !world.uiPaused && !world.coopHold && iemandOmTeZien && world.input && world.input.wasPressed && (n.role === 'host' || n.joined)) for (const k of PING_TOETSEN) if (world.input.wasPressed(k.toets)) pingGebaar(world, k.soort); // 7, 8, 9 (#367)
    if (!world.paused && !world.uiPaused && !world.coopHold && world.input && world.input.wasPressed && world.input.wasPressed(MOI_TOETS)) moiGebaar(world); // Z: Moi (#1690)
    world.coopPingMarks = pingMarkers(world.coopPings, world.coopRoster, n.role === 'client' && n.session ? n.session.slot : 0, now(world));
  }
  // een gedeeld doel (multiplayergoal.js): J = volgen op je eigen kaart, N = negeren; een andere vraag (stemming, uitnodiging, overname) gaat voor
  const dv = goalProposal(world), andereVraag = !!(activePrompt || world.coopGastVraag || (world.coopWisselUi && world.coopWisselUi.vraag));
  world.coopDoelVraag = !!dv && !andereVraag;
  const doelA = world.coopDoelVraag && !world.paused && !world.uiPaused ? jnAntwoord(world, 'doel') : null;
  if (doelA) {
    const r = answerSharedGoal(world, doelA === 'j');
    if (r && r.actie === 'volg') world.coopDoelVolg = r; // multiplayerphrasesradial.js zet het op de kaart (routing.js)
    world.coopDoelVraag = false;
  }
  outfitLijstTik(world);
  convoyTick(world, dt); // een vraag om mee te rijden verloopt als nee, J of N antwoordt; de konvooiklok loopt op de plekken van de spelers (#1576)
  wedTik(world);
  try { farmTik(world); } catch (e) { devWarn('coopnet', e); } // wat ik op een gedeeld veld verdiende en afgerekend is, boek ik zelf
  handelTik(world, dt); // een aanbod verloopt als nee, J of N antwoordt; onbevestigde betalingen worden herhaald (#1380)
  crewTik(world, dt); // een vraag "Meedoen in mijn club?" verloopt als nee, J of N antwoordt (#1380)
  if (n.role === 'host') { n.tZender = (n.tZender || 0) + dt; if (n.tZender >= 1) { n.tZender = 0; tuneBoardTick(world, n); } }
  n.tSpelers += dt;
  if (n.tSpelers >= 0.25) { n.tSpelers = 0; bouwSpelers(world, n); }
  if (n.role === 'host' && n.hub) gastNeerTik(world, dt, figures(world), { // een gast die neerging staat op bij de groep; het verkeer rijdt hem niet meer door (S13)
    schade: (slot, d, z) => world.coopSchade && world.coopSchade(slot, d, z),
    opstaan: (w, f) => zetBijGroep(w, f, (f.slot * 1.7) % (Math.PI * 2)),
    meld: (slot, body) => n.hub.announce(body, slot),
  });
  else if (n.role === 'client') {
    gastNeerTerugval(world);
    if (n.joined) guestPressureTick(world, dt, drukNu() * bekendFactor(world, world.time || 0), (ev) => n.session.sendEvent(ev)); // G45: de politiedruk van je eigen reputatie (alleen de factor) naar de host
  }
  if (n.role === 'host') { wedHostTik(world, dt); bijbaanHostTik(world, dt); } // een uitnodiging voor een race, minigame of bijbaan loopt af (#443, #452)
  else bijbaanGastTik(world, dt);
  if (n.role === 'client') cutGastWachtTik(world); // (#714) een scène die wachtte tot de gast vrij was, begint nu
  wedKaartTik(world, dt); // Meedoen? J of N en de uitslag met een rematch
  pvpArenaGastTik(world, dt); // de PvP-arena op het scherm van een gast: zijn eigen bord en de klok (#454)
  if (n.role === 'host' && world.pvpArenaUitn && world.pvpArenaUitn.keuze[0] === 'wacht' && !world.coopGastVraag && !(n.wed && n.wed.u) && !world.paused && !world.uiPaused) {
    // de host kreeg de vraag van een gast: ook hij kiest J of N (coopwedstrijd3d.js doet dat voor een wedstrijd, #454)
    const a = jnAntwoord(world, 'pvp');
    if (a) pvpArenaAntwoord(world, 0, a === 'j');
  }
  if (n.role === 'client') {
    const s = n.session;
    // afgewezen (sessie vol, andere versie) of de gastheer stopte (BYE): de gast speelt weer in zijn eigen spel. Zonder dit bleef hij 'gast' (zijn spel werd niet meer bewaard)
    // of stond zijn wereld stil op de laatste plek van de gastheer.
    if (s.status === 'geweigerd' || s.status === 'verbroken') {
      if (s.status === 'verbroken' && n.joined && world.addMessage) world.addMessage(`${openerNaam(world.coopRoster, true)} heeft het spel gestopt. Je speelt weer in je eigen spel.`, 5);
      if (s.status === 'geweigerd') world.coopWeigering = s.rejected || 'gesloten'; // wat de lobby al liet zien; ook voor tests
      stopCoopNet(world); return;
    }
    const inp = world.input;
    const m = makeClientInput(inp && inp.axis ? inp.axis() : [0, 0], !!(inp && inp.isDown && inp.isDown('shift')), world.camYaw, !!((world.coopWiel || world.coopBestuurder || world.coopWedstrijd) && inp && inp.isDown && inp.isDown(' ')), !world.coopInVoertuig && springKnop(n, inp, dt), !world.coopInVoertuig && !!(inp && inp.isDown && inp.isDown('control')), !world.coopInVoertuig && !!world.coopAanvalKnop, !world.coopInVoertuig && !!world.coopZichtKnop); // zicht: de kijker van het jachtgeweer; // springen en bukken te voet, de aanvalsknop met een wapen (#434)
    // voetbal (#981): tijdens de wedstrijd krijgen de bits van dezelfde byte de betekenis van de voetbalknoppen (voetbalrules.js KNOP); geen nieuw bericht, wel andere bits
    // golf4-g1 (B1): achter het stuur (zelf rijden of het stuur gekregen) dragen de vrije bits van dezelfde byte de toeter, de fietstruc,
    // de richtingaanwijzers en het schakelen (multiplayerdrivebuttons.js); geen nieuw bericht. Een bijrijder zonder stuur stuurt ze niet.
    if (world.coopInVoertuig && (world.coopWiel || world.coopBestuurder)) m.buttons = driveButtons(n.rijKnoppen || (n.rijKnoppen = {}), inp, dt, { manual: getSettings().shiftMode !== 'auto' });
    else if (n.rijKnoppen) resetDriveButtons(n.rijKnoppen);
    m.extra = world.coopInVoertuig && (world.coopWiel || world.coopBestuurder) ? driveExtra(n.rijKnoppen || (n.rijKnoppen = {}), inp) : 0;   // #1633: de tweede knoppenbyte (versie 1 van de uitbreiding)
    if (world.coopKnoppenHaak) { const kb = world.coopKnoppenHaak(inp); if (kb != null) m.buttons = kb & 0xff; }
    if (world.coopAxisHaak) { const ax = world.coopAxisHaak(inp); if (ax) { m.mx = ax[0]; m.my = ax[1]; } }   // voetbal: de stick draait mee met de camera van deze speler (footballcam.js)
    // de kluis draaien (#438): Spatie zet het cijfer vast, dus je springt of schiet niet en je blijft staan
    if (world.coopHeistDial) { m.mx = 0; m.my = 0; m.buttons = 0; }
    if (inp && inp.wasPressed && inp.wasPressed('y')) wielGebaar(world); // Y: om het stuur vragen (#291)
    if (inp && inp.wasPressed && inp.wasPressed('b') && !world.paused) bijGroepGebaar(world); // B: bij de groep komen (#429)
    if ((world.coopScene && world.coopScene.filmpje) || world.paused || world.coopHeistDial || duelLokaal(world)) s.setInput(0, 0, 0, m.yaw); /* een duel van Jelle op zijn eigen scherm: zijn stuur is voor zijn eigen boot of brommer, zijn lichaam bij de host staat stil (coopduel.js) */ // de gastheer kijkt een filmpje, de gast zit zelf in een menu, de kaart of een winkel, of draait de kluis (#373, #438)
    else s.setInput(m.mx, m.my, m.buttons, m.yaw, m.extra);
    // #1697: wat de host van ons te zien krijgt is ook wat onze eigen tekening vooruitrekent (multiplayervoorspel.js); stil bij een filmpje of pauze
    world.coopEigenInvoer = (world.coopScene && world.coopScene.filmpje) || world.paused || world.coopHeistDial || duelLokaal(world) ? { mx: 0, my: 0, buttons: 0, yaw: m.yaw } : { mx: m.mx, my: m.my, buttons: m.buttons, yaw: m.yaw };
    world.coopRttS = Number.isFinite(s.rtt) ? s.rtt : 0;
    s.tick(dt);
    n.lokaal += dt;
    const stem = world.coopStem; // een stemming over een tijdsprong gaat voor Meedoen (#452)
    if (stem) { stem.rest -= dt; if (stem.rest <= 0) { world.coopStem = null; jnKlaar(world, 'stem'); } else if (activePrompt === 'stem' && !(world.coopWisselUi && world.coopWisselUi.vraag)) { const a = jnAntwoord(world, 'stem', Date.now(), STEM_VOORRANG); if (a) gastStem(world, a === 'j'); } }
    const uit = activePrompt === 'meedoen' ? world.coopUitnodiging : null; // Meedoen met deze opdracht? J of N; zonder antwoord kijkt de gast mee (#429, #452)
    if (uit) { if (uit.status === 'vooruit') uit.rest -= dt; if (uit.status === 'vooruit' && uit.rest <= 0) gastMeedoen(world, false); /* een spoilerwaarschuwing zonder antwoord is nee; een gewone uitnodiging blijft staan: geen antwoord is nee (#452) */ else if (world.coopWisselUi && world.coopWisselUi.vraag) { world.coopUitnodiging = null; jnKlaar(world, 'meedoen'); } /* een vraag om het spel over te nemen gaat voor: J en N zijn van die vraag (je doet dan mee) */ else { const a = jnAntwoord(world, 'meedoen', Date.now(), 5, 0); if (a) gastMeedoen(world, a === 'j'); } }
    // de gedeelde speelklok: de tijd van de dag volgt de host (net/speelklok.js)
    if (n.klok.last && Number.isFinite(world.clock)) world.clock = n.klok.step(world.clock, dt, n.lokaal);
    if (s.joined && n.fixed && !n.geladenGemeld) { const pg = hoofdspeler(world); if (pg && tegelGeladen(world, pg.x, pg.y)) { n.geladenGemeld = true; try { s.sendEvent(geladenEvent()); } catch (e) { devWarn('coopnet', e); } } } // #1711: mijn wereld rond mij is geladen: de groep kan de scène samen starten
    if (s.joined && !n.fixed) { // eerst weten we welke plek en figuur we hebben
      n.fixed = true; setFixedCharacters(world, s.slot, s.welcome && s.welcome.char);
      // #523: de keten van een gast hangt aan de sessie waarin hij meespeelt (dezelfde sleutel als de gastheer,
      // uit het welkom). Zijn eigen opdracht blijft eronder staan en komt bij het einde terug.
      zetKetenSleutel(world, s.sessie && s.sessie.id ? s.sessie.id : null);
      const welkomst = leesWelkomstLijst(s.welcome); // #592: het welkomstbericht van de host is geen vertrouwd kanaal
      if (!n.rosterEvent && welkomst) world.coopRoster = welkomst; // een 'spelers'-bericht dat vóór het welkom aankwam is nieuwer
      figuurToepassen(world, { aansluiten: true }); // G48: de figuur die de gastheer je gaf (je wens, of een vrije)
    }
    if (n.fixed && (s.status === 'ok' || s.status === 'lag')) {
      const sample = s.world();
      if (n.joined) { const hf = assistFactors(getSettings()).time; if (hf !== n.helptijdGemeld) { n.helptijdGemeld = hf; try { n.session.sendEvent({ k: 'helptijd', f: hf }); } catch (e) { devWarn('coopnet', e); } } } // P28: de host rekent de keuzetijd op mijn Meer tijd
      if (sample && !n.joined) { n.joined = true; try { openFarmMultiplayer(world); } catch (e) { devWarn('coopnet', e); } try { openBezitNet(world); } catch (e) { devWarn('coopnet', e); } zetEigenVoertuigenOpzij(world, n); if (n.fade) n.fade('in'); }
      applyHostState(world, s.slot, sample, world.coopRoster, dt);
      const ik = sample && sample.players.find((q) => q.slot === s.slot);
      const zatAl = !!world.coopInVoertuig;
      world.coopInVoertuig = !!(ik && ik.inVeh);
      if (world.coopInVoertuig && !zatAl) trekMeerijtipIn(world); // F3e: ingestapt (meerijden of je eigen auto): de tip van vóór het instappen gaat weg
      world.coopZitId = ik && ik.inVeh ? (ik.vehicle != null ? ik.vehicle : 'gast') : null; // welk voertuig (radiogroup.js: elk voertuig houdt zijn eigen zender)
      world.coopBestuurder = !!(ik && ik.inVeh && ik.driver); // je zit zelf achter het stuur van een voertuig bij de host (#434): Spatie is de handrem
      if (!world.coopInVoertuig) world.coopWiel = false;
      world.coopHost = sample ? leesEntiteiten(sample.entities) : { voertuigen: [], doelen: [], voetgangers: [], treinen: [] };
      if (duelLokaal(world) || eigenWagen(world)) { const hp = hoofdspeler(world); world.coopHost.voertuigen = zonderEigenVolger(world.coopHost.voertuigen, eigenWagen(world) && world.coopEigenWagenVoertuig ? world.coopEigenWagenVoertuig : hp && hp.inVehicle); } // zijn eigen boot of brommer is geen tweede voertuig van de host
      const mijnVoertuig = ik && ik.inVeh && ik.vehicle != null ? world.coopHost.voertuigen.find((q) => q.id === ik.vehicle) : null; // het voertuig van de host waar de gast in zit
      world.coopZit = mijnVoertuig ? mijnVoertuig.soort : null; // de soort, voor het geluid in de cabine (sfx/ambience.js, #434)
      world.coopBoot = mijnVoertuig && mijnVoertuig.soort === 'boot' ? { x: mijnVoertuig.x, y: mijnVoertuig.y, speed: Math.abs(mijnVoertuig.snelheid || 0) } : null; // zit hij in een boot, dan kan hij vanaf het water hengelen (hengelen.js, #434)
      if (sample && rails) { if (rails.zetTreinenVanHost) rails.zetTreinenVanHost(world.coopHost.treinen); else for (const t of world.coopHost.treinen) rails.zetTreinVanHost(t.route, t.x, t.y, t.v); } // de gast speelt geen eigen dienstregeling: de treinen staan waar de host ze heeft
      world.coopPartners = partnersInfo(s.slot, sample ? sample.players : [], world.coopRoster || []); ververs(world, s.slot); // register world.players (#446)
      world.coopPartner = world.coopPartners[0] || null;
      world.coopCam = CAMERA_DELEN && s.slot === 1 ? sharedCamera(hoofdspeler(world), world.companion) : null; // alleen Tessa zou de camera delen met Tammo (uit, #388)
      // de rolstap van de inbraak (#438): je chip met je rol en, bij de kluis, de draaischijf op je eigen
      // scherm. Klaar met draaien = een gewoon E-bericht aan de gastheer, die de stap controleert.
      heistGastTik(world, dt, heistStapGast(world));
      if (world.coopHeistClaim) { world.coopHeistClaim = false; gastGebruik(world); }
    }
    return;
  }
  for (const [slot, t] of Object.entries(n.removing)) { n.removing[slot] = t - dt; if (n.removing[slot] <= 0) { delete n.removing[slot]; n.hub.release(+slot); } }
  n.hub.tick(dt);
  // De sessie van één (#554): zonder gasten is er niets te sturen en niets te melden.
  // Alleen de hub, de kloktellers en de eigen spelerslijst blijven bij; de rest van de
  // hostlus (foci, figuren, hostView, scene- en missieberichten) komt pas als er een
  // gast is. Zo kost Alleen spelen geen netwerk- of snapshotwerk per frame.
  if (n.hostWegWacht && !wedstrijdBezig(world, n)) { const hw = n.hostWegWacht; n.hostWegWacht = null; kickMeldUitslag(world, n, hw.id, 0, true, '', hw.naam); if (world.addMessage) world.addMessage(KICK_TEKST.wegHost, 8); n.stopOver = 1.5; } // de uitgestelde uitslag tegen de host, nu de wedstrijd voorbij is (#1607)
  if (n.stopOver > 0 && (n.stopOver -= dt) <= 0) { n.stopOver = 0; stopCoopNet(world); return; } // laden of een weggestemde host (#1569; ook als de gasten al weg zijn): de uitslag is eerst naar de gasten gegaan
  if (!n.hub.roster.spelers.some((x) => x.slot >= 1)) {
    // audit toestandsmachines 13-12, nr. 3: de laatste gast vertrok midden in een stemming. Zonder deze tik bleef de stemming voorgoed staan
    // (de host kon niet meer slapen of onderduiken); nu vervallen de stemmen van wie weg is en volgt de uitslag.
    if (n.stem) stemTikHost(world, n, dt, activePrompt);
    if (n.kick) kickTikHost(world, n, dt, activePrompt);
    n.tKlok += dt; n.tWeer += dt; n.tHash += dt; n.tScene += dt;
    if (n.tHash >= HASH_EVERY) n.tHash = 0;
    if (n.tScene >= 0.25) n.tScene = 0;
    world.coopVrijLopen = true; world.coopHudWanted = 0; world.coopCam = null;
    world.coopPartners = partnersInfo(0, [], world.coopRoster || []); ververs(world, 0); world.coopPartner = null;
    return;
  }
  if (world.input && world.input.wasPressed && world.input.wasPressed('y')) wielGebaar(world); // Y: het stuur geven of terugnemen (#291)
  const eigen = hoofdspeler(world);
  if (world.coopWielSlot != null && !(eigen && wereldStuur(world) && eigen.inVehicle && wereldStuur(world).inVeh === eigen.inVehicle)) wielLos(world);
  werkFoci(world, dt); // spelers uit elkaar: de foci van dit moment, voor de band, de tegels en de bevolking (#429)
  stepFigures(world, dt);
  bestuurTick(world, dt); // gasten die een voertuig besturen (#434)
  voertuigParamsTik(world, n, dt); // #1697: de echte rijwaarden van het voertuig dat elke gast stuurt, voor zijn eigen voorspelling
  guestDriveFeelTick(n.rijFeel || (n.rijFeel = makeGuestDriveFeel()), world.time, world.coopRijders, world.vehicles, vehicleContacts, (slot, body) => n.hub.announce(body, slot)); // rakelings, sprongbonus en de landing van een gast die rijdt (multiplayerfeel.js)
  tikRijders(world, dt); // een gast die zelf een trein bestuurt: zijn dienst, cabine en toetsen (#1584)
  treinTick(world); // een gast die als conducteur of passagier meerijdt hangt aan een wagen van de trein (#492)
  wapenTick(world, dt); // gasten met een wapen slaan en schieten (#434)
  stapMetgezelInPauze(world, dt);
  n.tKlok += dt; n.tHash += dt; n.tWeer += dt;
  if (n.tKlok >= KLOK_EVERY) { n.tKlok = 0; n.hub.announce(klokEvent(world)); }
  try { groepenHostTick(world, hostNet(world, (s) => gastNaam(world, s)), Number.isFinite(world.time) ? world.time : 0, groepLijst(n.groepen).map((g) => ({ id: g.id, label: g.label, index: g.index, deelnemers: g.deelnemers, leider: g.leider }))); } catch (e) { devWarn('coopnet', e); } // wie met wie speelt (storygroups.js): het knooppunt houdt een kopie en stuurt wijzigingen
  if (n.tWeer >= WEER_EVERY) { n.tWeer = 0; const we = weerEvent(world.weatherState); if (we) n.hub.announce(we); }
  if (n.tHash >= HASH_EVERY) { n.tHash = 0; n.hub.announce(hashEvent(++n.hashN, hostView(world, n.info, n.hub.roster))); }
  n.tScene += dt;
  // Een filmpje, een regel, een keuze: voor de gasten. Loopt er een timing met een balk op het paneel, dan tien
  // keer per seconde in plaats van vier: de gast moet kunnen mikken op een naald van ongeveer een seconde (#525).
  // Een bakronde verandert per ingrediënt, dus die gaat ook tien keer per seconde mee.
  if (n.scene && n.tScene >= (n.sceneNu && n.sceneNu.paneel && (n.sceneNu.paneel.meter || n.sceneNu.paneel.stap === 'bake') ? 0.1 : 0.25)) {
    const tScene = n.tScene; n.tScene = 0;
    let sc = null; try { sc = n.scene(); } catch (e) { sc = null; }
    n.filmpjeT = sc && sc.filmpje ? n.filmpjeT + tScene : 0;
    if (sc && sc.filmpje && n.filmpjeT < 0.7) sc = { ...sc, filmpje: false }; // een kort kaartje (zoals bij dood) is geen filmpje
    const r = sceneBericht(n.sceneNu, sc);
    // Alleen bijwerken als de gasten het echt hebben gekregen. `announce` geeft false als de
    // betrouwbare wachtrij vol zit (de gast reageert even niet, #589). Toch bijwerken liet de
    // gast voor altijd in de oude stand staan: stond er een filmpje aan, dan bleef zijn invoer
    // op nul (coopnet.js:1105) en kon hij niet meer lopen — precies wat de net-testbank liet
    // zien (filmpje 231 van 284 samples). Bij een mislukte zending proberen we het de volgende
    // ronde opnieuw, net als bij de andere betrouwbare berichten.
    const naarGroep = r.event ? groepOntvangers(world.verhaalGroepen, 0, [0, ...n.hub.roster.spelers.filter((p) => p.slot !== 0 && p.verbinding !== 'lost').map((p) => p.slot)]) : null; // het filmpje of paneel van de host: alleen zijn groep (#1710)
    if (!r.event || groepStuur((b, s) => n.hub.announce(b, s), r.event, naarGroep)) n.sceneNu = r.huidig;
  }
  meldVoertuig(world, n); // de gastheer stapt in: Tessa leest hoe ze meerijdt (#388)
  // Wat de host speelt, voor de gasten (#452). De leider van de groep gaat mee (#492), dus eerst werkt de groep bij: die stand is
  // dezelfde als wat het bericht verstuurt. Zonder leider geeft missieBericht(…, null) precies de eerste uitkomst (puur),
  // dus alleen met een leider is een tweede aanroep nodig.
  const mb0 = missieBericht(n.missie || null, world.mission);
  werkGroepenBij(world, n, mb0.huidig);
  const leider = n.groepId ? groepLeider(n.groepen, n.groepId) : null;
  const mee = rolMee(world);
  const mb = Number.isInteger(leider) || mee ? missieBericht(n.missie || null, world.mission, leider, mee) : mb0;
  if (mb.event) { n.hub.announce(mb.event); }
  nodigUit(world, n, mb.huidig); n.missie = mb.huidig;
  // #492: de eigen opdracht van een gastgroep gaat alleen naar die groep, met een eigen laatste stand per
  // groep; de eigen opdracht van de host is hierboven al gegaan. Stopt de groep, dan hoort zij dat ook.
  if (typeof world.coopGroepMissieIds === 'function' && n.hub) {
    const ids = world.coopGroepMissieIds().filter((id) => id && id !== n.groepId);
    const laatste = n.groepMissie || (n.groepMissie = {});
    for (const id of ids) {
      const vorige = laatste[id] || null;
      const gmb = missieBericht(vorige, world.coopGroepMissieVoor(id), null);
      if (gmb.event) for (const slot of groepLeden(n, id)) n.hub.announce(gmb.event, slot);
      laatste[id] = gmb.huidig;
    }
    for (const id of Object.keys(laatste)) {
      if (ids.includes(id)) continue;
      const vorige = laatste[id];
      if (vorige) { const gmb = missieBericht(vorige, null); if (gmb.event) for (const slot of groepLeden(n, id)) n.hub.announce(gmb.event, slot); }
      delete laatste[id];
    }
  }
  world.coopVrijLopen = loopVrij(n.meedoen, 1); // Tessa wordt niet vastgezet als haar speler niet meedoet (#429)
  world.coopHudWanted = world.coopWanted ? hudWanted(world) : 0; // de sterren van een gezochte gast in het scherm van de host (#434)
  meldNeer(world, n); // de gastheer of Tessa gaat neer of wordt gearresteerd (#369)
  for (const slot of meedoenTik(n.meedoen, dt)) world.coopMeld && world.coopMeld(slot, 'Je doet mee.');
  n.hubTijd = (n.hubTijd || 0) + dt; // de klok van deze sessie bij de host (verblijfstijd voor stemmen, audit 13-12)
  if (n.stem) stemTikHost(world, n, dt, activePrompt);
  if (n.kick) kickTikHost(world, n, dt, activePrompt);
  // de computermetgezel hoort bij geen plek (#502); alleen de gasten staan in de lijst
  const players = [];
  for (const f of Object.values(figures(world))) if (f && f.slot >= 1) players.push({ slot: f.slot, x: f.x, y: f.y, angle: f.angle, alive: true, down: ligtNeer(f) || !!f.coopDown, inVeh: !!f.inVeh, naam: f.naam });
  world.coopPartners = partnersInfo(0, players, world.coopRoster || []); ververs(world, 0); // register world.players (#446)
  world.coopPartner = world.coopPartners[0] || null;
  // gedeelde camera met Tessa (plek 1) zolang zij echt meespeelt; extra spelers hebben hun eigen camera
  const tessa = n.hub.roster.spelers.find((x) => x.slot === 1);
  world.coopCam = CAMERA_DELEN && tessa && tessa.verbinding === 'ok' && world.coop && world.coop.remote ? sharedCamera(hoofdspeler(world), world.companion) : null;
}

// ---------------------------------------------------------------- gebeurtenissen tussen de spelers
// van = plek van de afzender (0 = host). Alles wat binnenkomt wordt gecontroleerd; onbekende soorten worden genegeerd.
// #1653: de berichten van Samen spelen per soort (`k`) naar één handler: een tabel in plaats van een switch van 640 regels.
// Elke handler krijgt (world, body, van, n) met n = world.coopNet; wie mag sturen bewaakt de handler zelf (host, gast of beide,
// technische routering en geen recht: ADR 0069). scripts/coop/berichten_tabel.mjs leest deze tabel; berichten_tabel_test keurt hem.
const EVENT_HANDLERS = Object.freeze(Object.assign(Object.create(null), {
  'vk': (world, body, van, n) => { return convoyEvent(world, body, van); }, // konvooi en oplegger overdragen (vrachtkonvooinet.js): niemand is host-only, de host geeft alleen door met de echte afzender
  'handel': (world, body, van, n) => { return handelEvent(world, body, van); }, // een aanbod, levering of betaling tussen twee spelers (loopbaanhandelnet.js)
  'crew': (world, body, van, n) => { return crewEvent(world, body, van); }, // een club of erf met meer spelers: uitnodiging, antwoord, teambonus (loopbaansamennet.js)
  'club': (world, body, van, n) => { return clubEvent(world, body, van); }, // een clubbericht van een speler naar een andere (voetbalclubnet.js); de host geeft het alleen door
  'bezit': (world, body, van, n) => { return bezitEvent(world, body, van); }, // claims van Bezit (bezitnet.js)
  'wed': (world, body, van, n) => { return wedEvent(world, body, van) || wedHandleHost(world, body); }, // een wedstrijd tegen elkaar van de host: uitnodiging, start, stand, uitslag (#443, multiplayerwedstrijd.js)
  'bijbaan': (world, body, van, n) => { return bijbaanHandleHost(world, body); }, // een bijbaan van de host: uitnodiging, doel, einde (#452, coopbijbaan.js)
  'bijbaangast': (world, body, van, n) => { return bijbaanHandleGast(world, body, van); }, // een gast antwoordt, vraagt een bijbaan te starten of helpt (alleen de host luistert)
  'wedgast': (world, body, van, n) => { return pvpArenaGastBericht(world, body, van) || wedHandleGast(world, body, van); }, // het antwoord van een gast op die wedstrijd (alleen de host luistert); eerst de PvP-arena (#454)
  'dienstvan': (world, body, van, n) => { return !!n && n.role === 'client' && !!world.coopDienstBericht && world.coopDienstBericht(body); },
  'vlieg': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && !!world.coopVliegVerzoek && world.coopVliegVerzoek(van, body); }, // een gast vraagt een vliegles aan (vliegschool.js, #1568)
  'vliegvan': (world, body, van, n) => { return !!n && n.role === 'client' && !!world.coopVliegBericht && world.coopVliegBericht(body); }, // van de gastheer: bord, baan en uitslag van je les
  'missiegast': (world, body, van, n) => { return missieGastVerzoek(world, body, van); }, // een gast vraagt zijn eigen verhaalopdracht te starten (#452)
  'wapen': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && wapenVerwerk(world, van, body); }, // een gast kiest zijn wapen (zijn eigen patronen): de host rekent zijn aanval uit (#434)
  'passief': (world, body, van, n) => { // een gast wil omschakelen: de host beslist (afkoeling) en geeft de echte stand door aan iedereen (#447)
    const r = leesPassief(body); if (!r || !n || n.role !== 'host' || van < 1 || !world.coopPvp) return false;
    const w = wisselPassief(world.coopPvp, van, r.passief, now(world));
    if (world.coopMeld) { if (!w.ok) world.coopMeld(van, PVP_TEKST.wacht(w.rest)); else if (!w.zelfde) world.coopMeld(van, w.passief ? PVP_TEKST.passiefAan : PVP_TEKST.passiefUit); }
    passiefDoorgeven(world, n, van);
    return w.ok;
  },
  'farm': (world, body, van, n) => { return farmEvent(world, body, van); }, // maatschap, veld per vak en machines delen (farmsamennet.js); de host geeft het alleen door met de echte afzender
  'vparam': (world, body, van, n) => { return !!n && n.role === 'client' && zetVoertuigParams(world, body); }, // #1697: de rijwaarden van het voertuig dat je stuurt, voor je eigen voorspelling
  'vgvraag': (world, body, van, n) => { // #1708: "Samen met ..." of "Mijn eigen verhaal" van een speler; geen hostrecht, de host voert alleen uit
    if (!n || n.role !== 'host' || van < 1) return false;
    return groepenHostMessage(world, hostNet(world, (s) => gastNaam(world, s)), body, van, Number.isFinite(world.time) ? world.time : 0);
  },
  'vgroepen': (world, body, van, n) => { // het register van de verhaalgroepen van het knooppunt (storygroups.js); een oudere client kent dit bericht niet
    if (!n || n.role !== 'client') return false;
    return groepenLees(world, body);
  },
  'vgnodigklaar': (world, body, van, n) => { // je uitnodiging is beantwoord (of verlopen)
    if (!n || n.role !== 'client') return false;
    groepenMeldAntwoord(world, body); return true;
  },
  'vgnodig': (world, body, van, n) => { // iemand nodigt je uit om samen te spelen (J of N, geen antwoord is nee); de weergave haakt hier aan
    if (!n || n.role !== 'client' || !Number.isInteger(body.van)) return false;
    world.verhaalNodig = { van: body.van, naam: String(body.naam || '').slice(0, 40), sec: Math.max(1, Math.min(60, Number(body.sec) || 20)), t: Number.isFinite(world.time) ? world.time : 0 };
    return true;
  },
  'wereld': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && !!n.hub && n.hub.bevestigWereld(van); }, // #1719: een gast uit de wachtkamer staat nu in zijn wereld; een oudere host negeert het
  'geladen': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && !!n.laadSync && n.laadSync.ontvang(van, body); }, // #1711: een gast meldt dat zijn wereld geladen is (of hoe ver); een oudere host negeert het
  'laadvoortgang': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && !!n.laadSync && n.laadSync.ontvang(van, body); }, // idem: de voortgang van het laden
  'kaartdeel': (world, body, van, n) => { return !!n && onKaartdeel(world, van, body) >= 0; }, // een speler deelde zijn ontdekte kaart (fogshare.js, versie 1); een oude versie negeert het
  'passiefvan': (world, body, van, n) => { // van de host: de stand van een speler
    const r = leesPassiefVan(body); if (!r || !n || n.role !== 'client' || !world.coopPvp) return false;
    return zetPassiefStand(world.coopPvp, r.slot, r.passief);
  },
  'neer': (world, body, van, n) => { // een gast ging neer door de wereld (kogel, trein, verkeer): zijn lichaam ligt even en staat dan op bij de groep (S13)
    if (!n || n.role !== 'host' || !(van >= 1)) return false;
    return gastNeerHost(world, figures(world)[van], { losLaten: bestuurLos, inMissie: (s) => gastInMissie(world, s) });
  },
  'opgestaan': (world, body, van, n) => { return !!n && n.role === 'client' && (gastOpgestaan(world, body), true); }, // de host zette je weer op; bij sterren betaal je de boete (S13)
  'pvpdood': (world, body, van, n) => { return pvpDoodVerwerk(world, body, van); }, // een gast is door een medespeler neergegaan en staat weer op (#447)
  'schade': (world, body, van, n) => { // een kogel van de politie raakte jou in het spel van de host: de schade is van jou, je valt hierdoor niet om (#434)
    if (!n || n.role !== 'client' || !Number.isFinite(body.n)) return false;
    if (body.door !== undefined) return pvpGastRaak(world, body, (n.session && n.session.slot) || 1); // een medespeler raakte jou: wel neergaan, zonder kosten (#447)
    // een trein slaat harder dan een kogel: daar telt de hele klap (67 bij 12 m/s), een auto tot 60, bij een kogel hoogstens 30 per bericht
    const max = body.z === 'trein' ? 100 : body.z === 'verkeer' ? 60 : 30;
    // op 0 ga je neer: de host legt je neer en zet je bij de groep weer op, met de boete bij sterren (coopgastneer.js, S13)
    return gastSchade(world, Math.max(0, Math.min(max, body.n)), (b) => n.session && n.session.sendEvent && n.session.sendEvent(b));
  },
  'bezig': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && bezigMelden(world, n, van, body.a); }, // een gast hengelt, bakt of speelt de beiaard: de anderen zien het (#429)
  'huizen': (world, body, van, n) => { // een gast meldt zijn eigen huizen en of bezoek mag: de host zendt de lijst aan iedereen (#1561)
    const hz = leesHuizen(body);
    if (!n || n.role !== 'host' || van < 1 || !hz) return false;
    zetHuizen(world, van, hz.ids, hz.open); try { n.hub.announce(lijstEvent(world)); } catch (e) { devWarn('coopnet', e); }
    return true;
  },
  'huizenlijst': (world, body, van, n) => { return !!n && n.role === 'client' && leesLijst(world, body, (n.session && n.session.slot) || 0); },
  'dienst': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && !!world.coopDienstVerzoek && world.coopDienstVerzoek(van, body); }, // een gast start zijn dienst (activities.js, #1568)
  'duelpose': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && !!duelPoseHost(world, van, body, now(world)); }, // de pose van het eigen skûtsje of de brommer van een gast (coopduelvoertuig.js)
  'brug': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && brugHost(world, n, van, body); }, // een gast zeilt zijn eigen skûtsje en vraagt de brug open te gaan (coopduel.js)
  'bezigvan': (world, body, van, n) => { // van de host: een andere gast is bezig (of niet meer)
    const b = leesBezigVan(body); if (!n || n.role !== 'client' || !b) return false;
    zetBezig(world, b.slot, b.a); return true;
  },
  'ping': (world, body, van, n) => { // de host stuurt door met 'van'; een gast stuurt zonder
    const afz = n && n.role === 'client' && Number.isInteger(body.van) ? body.van : van;
    if (afz !== 'eigen' && !zinMag(phraseStateOf(world), pingSender(afz, world.coopRoster, n && n.role === 'client' && n.session ? n.session.slot : 0), 'ping')) return false; // een geblokkeerde speler (multiplayerphrases.js)
    const ok = !!(world.coopPings && addPing(world.coopPings, { x: body.x, y: body.y, soort: body.soort, van: afz }, now(world)));
    const hier = hoofdspeler(world);
    if (ok && afz !== 'eigen' && (world.audioEvents || (world.audioEvents = [])).length < 64) world.audioEvents.push({ kind: 'notify', x: hier ? hier.x : 0, y: hier ? hier.y : 0 }); // een bestaand geluidje: iemand roept (#367)
    if (ok && world.addMessage) world.addMessage(pingRegel(afz, typeof body.soort === 'string' && Object.hasOwn(PING_TEKST, body.soort) ? body.soort : 'hier', world.coopRoster, n && n.role === 'client' && n.session ? n.session.slot : 0), 3);
    return ok;
  },
  'zin': (world, body, van, n) => { // een snelle zin of emote (multiplayerphrases.js): alleen een bekend id, de tekst komt van de ontvanger
    if (!n || (n.role === 'client' && !n.joined)) return false;
    const afz = n.role === 'client' && Number.isInteger(body.van) ? body.van : van;
    const a = pingSender(afz, world.coopRoster, n.role === 'client' && n.session ? n.session.slot : 0);
    const r = receivePhrase(phraseStateOf(world), body, a, now(world), phrasesEnabled());
    if (!r.toon) return false;
    if (world.addMessage) world.addMessage(r.regel, PHRASE_TTL);
    const gebaar = emoteGebaar(r.zin.id); if (gebaar && Number.isInteger(afz)) (world.coopEmotes || (world.coopEmotes = {}))[afz] = { gebaar, tot: now(world) + EMOTE_DUUR }; // het gebaar op de figuur van de afzender (coopfigures3d.js)
    return true;
  },
  'doel': (world, body, van, n) => { // een gedeeld navigatiedoel (multiplayergoal.js): de host stuurt het naar de juiste spelers, de ontvanger kiest zelf (J of N)
    if (!n) return false;
    const d = readGoal(body); if (!d) return false;
    if (n.role === 'host') return van >= 1 ? routeGoal(world, n, van, d) : false;
    if (!n.joined || !Number.isInteger(body.van)) return false;
    return receiveGoalLocally(world, d, body.van, body.rol === 'bestuurder' || body.rol === 'navigator' ? body.rol : null);
  },
  'zender': (world, body, van, n) => { // de radiozender in een gedeeld voertuig (radiogroup.js): de bestuurder kiest, een passagier stemt; de host stuurt door
    if (!n) return false;
    const z = readTune(body); if (!z) return false;
    if (n.role === 'host') return van >= 1 ? routeTune(world, n, van, z) : false;
    if (!n.joined || !Number.isInteger(body.van)) return false;
    return receiveTuneLocally(world, z, body.van);
  },
  'missie': (world, body, van, n) => { // wat de host speelt; de gast ziet het als melding, extra spelers lopen mee in de open wereld
    if (!n || n.role !== 'client') return false;
    const m = leesMissieBericht(body); if (!m) return false;
    const slot = n.session ? n.session.slot : 1;
    // Een opdracht van een andere groep dan de jouwe (#452): onthoud hem apart, maar laat jouw stap en doelen staan. Zo lopen
    // twee opdrachten niet door elkaar. Een gast zonder eigen groep (toeschouwer of oude host) volgt gewoon wat er komt.
    const eigen = world.coopGroep;
    if (m.id && eigen && eigen.id && m.id !== eigen.id) {
      (world.coopMissieAnder || (world.coopMissieAnder = {}))[m.id] = m;
      return true;
    }
    const vorige = world.coopHostMissie;
    world.coopHostMissie = m;
    world.coopMissie = m; // de opdrachtstand van deze gast zelf
    if (!m.actief && (!eigen || !m.id || m.id === eigen.id)) world.coopGroep = null; // jouw opdracht is voorbij
    if (!m.actief) world.coopUitnodiging = null; // de opdracht is voorbij (#429); coopMeedoenNee blijft tot de uitslag of de volgende uitnodiging
    const nieuweOpdracht = !vorige || !vorige.actief || vorige.index !== m.index || vorige.label !== m.label;
    // alleen een andere leider of deelnemerslijst is geen nieuwe stap: geen overbodige "volgende stap"-regel
    const alleenLeider = !nieuweOpdracht && vorige && m.actief && vorige.stap === m.stap && vorige.id === m.id;
    // een nieuwe opdracht: wat de gastheer speelt; daarna alleen nog de volgende stap
    const tekst = alleenLeider ? '' : nieuweOpdracht ? missieTekst(m, verhaalRol(slot) === 'wereld' ? 'wereld' : 'hoofdrol', openerNaam(world.coopRoster, true)) : (m.actief && m.stap ? `${openerNaam(world.coopRoster, true)}, volgende stap: ${m.stap}` : '');
    if (tekst && world.addMessage) world.addMessage(tekst, 6);
    return true;
  },
  'meedoen': (world, body, van, n) => { // de gastheer begint een opdracht: wil je meedoen? (#429)
    if (!n || n.role !== 'client') return false;
    // De tweede kans bij een volgende stap (#1474) herhaalt een vraag die al eerder kwam. Hoort deze gast intussen bij een
    // andere groep, dan trekt die herhaling hem niet terug: zijn eigen stap en doelen blijven staan (#452).
    if (body.tweede && typeof body.id === 'string' && world.coopGroep && world.coopGroep.id && world.coopGroep.id !== body.id) return false;
    const u = maakUitnodiging(body, geldigeStap(body.stap) ? gastVerhaalStatus(world, body.stap) : null); if (!u) return false;
    // Deze opdracht is vanaf nu de groep van deze gast; een keuze bij een andere groep verandert daarmee niet (#452).
    if (typeof body.id === 'string' && body.id) {
      world.coopGroep = { id: body.id, label: u.label, deelnemer: u.verplicht ? true : null };
      // De stap kwam al binnen voordat de uitnodiging er was (hij hoorde nog bij een andere groep): haal hem nu op.
      const eerder = world.coopMissieAnder && world.coopMissieAnder[body.id];
      if (eerder) { world.coopMissie = eerder; world.coopHostMissie = eerder; delete world.coopMissieAnder[body.id]; }
    }
    world.coopUitnodiging = u.verplicht ? null : u; world.coopMeedoenNee = !u.verplicht; world.coopMeedoenJa = null; // geen antwoord is nee (#452)
    if (world.addMessage) world.addMessage(uitnodigingTekst(u, openerNaam(world.coopRoster, true)), u.verplicht ? 5 : Math.min(u.status === 'vooruit' ? 30 : 10, u.rest));
    if (samenKanHaak) samenKanHaak(world); // (#684) één keer naast de eerste "Meedoen?": wat kan samen
    if (u.status === 'vooruit' && !u.verplicht && n.session) n.session.sendEvent({ k: 'meedoenwacht' }); // geen standaard-ja bij een spoilerwaarschuwing
    return true;
  },
  'meedoenwacht': (world, body, van, n) => { // de gast moet een spoilerwaarschuwing bevestigen (alleen de host luistert)
    if (!n || n.role !== 'host' || van < 1) return false;
    return meedoenBevestig(n.meedoen, van);
  },
  'verhaalstap': (world, body, van, n) => { // de opdracht is gelukt en jij speelde mee: de verhaalstap komt in je eigen opgeslagen spel (#429)
    if (!n || n.role !== 'client' || world.coopMeedoenNee) return false;
    const stap = geldigeStap(body.stap); if (!stap) return false;
    const was = gastVerhaalStatus(world, stap);
    if (was === 'vooruit' && world.coopMeedoenJa !== stap) return false; // zonder je J springt je verhaal niet mee
    const r = was === 'gedaan' ? null : gastVerhaalSchrijf(world, stap);
    const label = typeof body.label === 'string' ? body.label.slice(0, 60) : stap;
    const tekst = r ? uitslagTekst(r.status, label, r.overgeslagen, r.bonus) : was === 'gedaan' ? uitslagTekst('gedaan', label) : '';
    if (tekst && world.addMessage) world.addMessage(tekst.slice(0, 200), 6);
    world.coopMeedoenJa = null;
    return !!r;
  },
  'stem': (world, body, van, n) => { // de host opent een stemming: akkoord op een tijdsprong (#452) of een keuze van de groep (#686)
    if (!n || n.role !== 'client') return false;
    const q = leesStemEvent(body); if (!q) return false;
    if (q.soort === 'keuze') { // #686: de gast ziet de opties en stemt met zijn cijfertoets
      world.coopKeuze = { id: q.id, opties: q.opties, tekst: q.tekst, rest: q.rest, eigen: null, uitslag: null, tot: (Number(world.time) || 0) + q.rest + 2 };
      world.coopStem = null; // Meedoen? (J/N) blijft in de wachtrij staan; de keuze gaat met cijfertoetsen
      // G17: buiten een scène (een meerkeuzebaan) staat de vraag nergens anders, dus komt hij voor de opties in de melding
      const vraag = !world.coopScene && q.tekst ? `${q.tekst} ` : '';
      if (world.addMessage) world.addMessage(vraag + KEUZE_TEKST.stem(openerNaam(world.coopRoster, true), q.opties), Math.min(vraag ? 12 : 8, q.rest));
      return true;
    }
    world.coopStemDoel = Number.isInteger(q.doel) ? q.doel : null; // een kickstemming tegen de host (doel 0) wordt bij ja een hostwissel (#1569)
    if (q.ik) { world.coopStem = null; world.coopStemBeantwoord = q.id; if (world.coopVerzoek) Object.assign(world.coopVerzoek, { gezien: true, id: q.id }); return true; } // mijn eigen voorstel: ik tel als ja
    if (isAfwezig(world)) { world.coopStemBeantwoord = q.id; world.coopStemSoort = q.soort; return !!n.session.sendEvent(stemAntwoordEvent(q.id, false, null, true)); } // ik laad of zit in een scène: ik tel niet mee, maar de uitslag geldt ook voor mij (audit 13-12, nr. 4: anders miste ik de overname na een weggestemde host)
    world.coopStem = q; // een openstaande Meedoen? wacht achter de stemming (jnvraag.js activeCoopPrompt)
    if (world.addMessage) world.addMessage(stemVraagTekst(q.tekst), Math.min(30, q.rest));
    return true;
  },
  'stemantwoord': (world, body, van, n) => { // de gast antwoordt (alleen de host luistert)
    const a = leesStemAntwoord(body); if (!a || !n || n.role !== 'host' || van < 1) return false;
    if (n.kick && n.kick.st.id === a.id) return a.afwezig ? kickAfwezig(n.kick.st, van) : kickAntwoord(n.kick.st, van, a.ja); // de kickstemming (#1569)
    if (!n.stem || n.stem.st.id !== a.id) return false;
    if (a.afwezig) return stemAfwezig(n.stem.st, van); // wie laadt of in een scène zit telt niet mee
    return stemAntwoord(n.stem.st, van, a.ja);
  },
  'kickafwijs': (world, body, van, n) => { // #1569: de host wees mijn kickvoorstel af (cooldown, bezig, ...)
    if (!n || n.role !== 'client' || typeof body.tekst !== 'string') return false;
    const v = world.coopVerzoek;
    if (v && !v.gezien) { world.coopVerzoek = null; if (v.nee) { try { v.nee(); } catch (e) { devWarn('coopnet', e); } } }
    if (world.addMessage) world.addMessage(body.tekst.slice(0, 160), 5);
    return true;
  },
  'stemuitslag': (world, body, van, n) => { // de stemming is klaar (van de host)
    const u = leesStemUitslag(body); if (!u || !n || n.role !== 'client') return false;
    // #686: een keuze-stemming noemt de gekozen optie; de gast ziet hem als uitslag en de keuze-stap loopt door.
    if (Number.isInteger(u.keuze) && world.coopKeuze && world.coopKeuze.id === u.id) {
      world.coopKeuze.uitslag = u.keuze;
      if (world.addMessage) world.addMessage(KEUZE_TEKST.uitslag(world.coopKeuze.opties[u.keuze] || ''), 3);
      return true;
    }
    if (!((world.coopStem && world.coopStem.id === u.id) || world.coopStemBeantwoord === u.id)) return false; // ook wie al antwoordde hoort de uitslag
    // alleen de uitslag van MIJN voorstel voert mijn deel uit; een andere stemming die nog liep doet dat niet
    const soort = (world.coopStem && world.coopStem.soort) || world.coopStemSoort, v = world.coopVerzoek && world.coopVerzoek.id === u.id ? world.coopVerzoek : null;
    const doel = world.coopStemDoel; world.coopStem = null; world.coopStemBeantwoord = null; world.coopStemSoort = null; world.coopStemDoel = null;
    const wat = soort || (v && v.soort) || '';
    noteStemming(world, wat, !!u.ok); // het avondoverzicht (#1690)
    if (u.ok && wat === 'kick' && doel === 0) { // de groep stemde de host weg: dezelfde overname als bij een host die wegvalt, zonder de stilte af te wachten (#1569, ADR 0069)
      if (v) world.coopVerzoek = null;
      if (!hostWeggestemd(world)) { if (world.addMessage) world.addMessage(KICK_TEKST.hostWeg + ' Er is geen opvolger bereikbaar: de sessie stopt en je speelt weer in je eigen spel.', 6); stopCoopNet(world); }
      return true;
    }
    if (u.ok && wat === 'cheats') world.coopCheatsOk = true; // de groep stemde ja (meerderheid, bij gelijk de voorsteller): cheats aan voor iedereen in deze sessie
    if (world.addMessage) world.addMessage(stemUitslagTekst(u.ok, u.reden, wat), 4);
    if (v) { world.coopVerzoek = null; const f = u.ok ? v.ok : v.nee; if (f) { try { f(); } catch (e) { console.error('stemverzoek', e); } } } // mijn voorstel: nu uitvoeren (of loslaten)
    return true;
  },
  'helptijd': (world, body, van, n) => { // P28: een gast meldt zijn Meer tijd-factor (alleen de host luistert); de keuzetijd volgt de langzaamste speler
    if (!n || n.role !== 'host' || van < 1) return false;
    (n.helptijd || (n.helptijd = {}))[van] = schoneHelptijd(Number(body.f));
    return true;
  },
  'meedoenantwoord': (world, body, van, n) => { // de gast kiest (alleen de host luistert)
    if (!n || n.role !== 'host' || van < 1) return false;
    // Het antwoord hoort bij de opdracht waar de gast bij uitgenodigd is; een andere groep die ernaast loopt, verandert niets (#452).
    const id = typeof body.id === 'string' && body.id ? body.id : null;
    const stand = id ? standVan(n.meedoen, id) : n.meedoen; if (!stand) return false;
    // een J op een opdracht zonder late instap, na het begin, is te laat: toeschouwer tot de volgende (#452)
    if (body.ja && n.missie && n.missie.lateInstap === false && (stand.sinds || 0) > LATE_GRENS && stand.keuze[van] === 'wacht') {
      meedoenTeLaat(n.meedoen, van, id || undefined); // toeschouwer, met een tweede kans bij de volgende open stap
      return n.hub.announce({ k: 'toeschouwer', label: String(n.missie.label || '').slice(0, 80), ...(id ? { id } : null) }, van);
    }
    return meedoenAntwoord(n.meedoen, van, !!body.ja, id || undefined);
  },
  'meedoenterug': (world, body, van, n) => { // na een hostwissel: je keuze bij de vorige gastheer geldt nog, er komt geen nieuwe vraag (#452)
    if (!n || n.role !== 'client' || typeof body.label !== 'string') return false;
    const ja = !!body.ja;
    if (typeof body.id === 'string' && body.id) world.coopGroep = { id: body.id, label: body.label.slice(0, 80), deelnemer: ja };
    world.coopUitnodiging = null; world.coopMeedoenNee = !ja; world.coopMeedoenJa = ja && geldigeStap(body.stap) ? body.stap : null;
    if (world.addMessage) world.addMessage(meedoenTerugTekst(ja, body.label), 5);
    return true;
  },
  'toeschouwer': (world, body, van, n) => { // de host laat je niet meer instappen: je kijkt mee en krijgt geen deel (#452)
    if (!n || n.role !== 'client' || typeof body.label !== 'string') return false;
    if (typeof body.id === 'string' && body.id) world.coopGroep = { id: body.id, label: body.label.slice(0, 80), deelnemer: false };
    world.coopUitnodiging = null; world.coopMeedoenNee = true; world.coopMeedoenJa = null;
    if (world.addMessage) world.addMessage(toeschouwerTekst(body.label), 6);
    return true;
  },
  'uitslag': (world, body, van, n) => { // gelukt, mislukt of gestopt, van de gastheer (#371, #390)
    if (!n || n.role !== 'client' || typeof body.label !== 'string') return false;
    // De uitslag van een andere groep gaat langs je heen: die opdracht deed je niet mee (#452).
    if (typeof body.id === 'string' && body.id && world.coopGroep && world.coopGroep.id && body.id !== world.coopGroep.id) return false;
    const naam = openerNaam(world.coopRoster, true);
    if (world.coopMeedoenNee) {
      world.coopMeedoenNee = false;
      // wie N zei deed niet mee, maar hoort een mislukking wél als mislukking, niet als "zonder jou gedaan" (#371)
      const nee = body.gestopt
        ? `${naam} heeft ${body.label} gestopt, voor iedereen.`
        : body.ok === false
          ? `${body.label} mislukt${body.reden ? ': ' + String(body.reden).slice(0, 60) : ''}. ${naam} deed het zonder jou.`
          : `${body.label}: ${naam} heeft het zonder jou gedaan.`;
      if (world.addMessage) world.addMessage(nee.slice(0, 160), 4);
      return true;
    } // je deed niet mee: geen deel (#429)
    const deel = Math.floor(Number(body.deel)) || 0;
    // gestopt (#390): de gastheer stopte de missie uit het pauzemenu, voor iedereen; het is geen mislukking
    const tekst = body.gestopt ? `${naam} heeft ${body.label} gestopt, voor iedereen. ${naam} kan hem opnieuw starten.` : body.ok ? `${body.label} gelukt! ${naam} en jij hebben het samen gedaan.${deel > 0 ? ` Jouw deel: ${geldEuro(deel)}.` : ''}` : `${body.label} mislukt${body.reden ? ': ' + String(body.reden).slice(0, 60) : ''}. ${naam} probeert het misschien opnieuw.`;
    if (world.addMessage) world.addMessage(tekst.slice(0, 160), 5);
    // 13-12: wie meedeed krijgt hetzelfde moment als wie het spel opende (het grote moment met zijn eigen deel als oplopende beloning
    // en de tik in de hand), niet alleen een regel tekst. Wie toekeek zonder antwoord deed niet mee en krijgt geen moment.
    const deedMee = !!(world.coopGroep && world.coopGroep.deelnemer === true) || deel > 0; // J gezegd (gastMeedoen), een verplichte opdracht, of een deel gekregen
    const um = uitslagMoment({ ok: body.ok, gestopt: !!body.gestopt, label: body.label, reden: body.reden, deel, meedoenNee: !deedMee });
    if (um) { try { hapticEvent(um.kind); showBigMoment({ ...momentVanBanner(um), gast: true, gezamenlijk: true, deelnemer: true }); } catch (e) { devWarn('coopnet.uitslagmoment', e); } }
    return true;
  },
  'scene': (world, body, van, n) => { // wat de host op het scherm heeft: filmpje, regel, keuze (alleen kijken)
    if (!n || n.role !== 'client') return false;
    const sc = leesSceneBericht(body); if (!sc) return false;
    const was = !!(world.coopScene && world.coopScene.filmpje);
    world.coopScene = sceneLeeg(sc) ? null : sc;
    if (sc.filmpje && !was && world.addMessage && world.coopCutBezig == null) world.addMessage(filmpjeTekst(openerNaam(world.coopRoster, true)), 4);
    return true;
  },
  'cutdeel': (world, body, van, n) => { // een gast start een scène (13-12): de host speelt hem ook en geeft hem door aan de andere gasten
    if (!n || n.role !== 'host' || van < 1) return false;
    const p = cutDeelDoorgeven(world, body, van);
    if (p && !cutGastBezet(world)) cutGastSpeel(world, p); else if (p) cutGastWacht(world, p);
    return true;
  },
  'cut': (world, body, van, n) => { // de scène van de gastheer (coopcut.js): in stukjes; compleet = meteen mee afspelen
    if (!n || n.role !== 'client') return false;
    const v = n.cutVerzamelaar || (n.cutVerzamelaar = nieuwCutVerzamelaar());
    if (body.van != null && body.van === (n.session && n.session.slot)) return true; // de eigen scène die de host doorgeeft: de afzender speelt hem al
    const p = v.voegToe(body); if (body.i === 0) cutSpoor(world, 'gast-stuk0', body.id, body.n); if (!p) return true;
    cutSpoor(world, 'gast-compleet', p.id);
    // (#714) zit de gast in zijn eigen menu, kaart, winkel, telefoon of minigame, dan wacht de kopie tot hij vrij is
    if (cutGastBezet(world)) cutGastWacht(world, p); else cutGastSpeel(world, p);
    return true;
  },
  'hek': (world, body, van, n) => { // het spel is nog niet begonnen (aan) of begint nu (uit): de wachtkamer
    if (!n || n.role !== 'client') return false;
    hekBericht(world, body.aan);
    return true;
  },
  'paneel': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && paneelGast(world, van, body.a, body); }, // een gast drukt mee op de keuze of timing van de gastheer (#525)
  'wissel': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && bestuurWissel(world, van).gedaan; }, // LT + Y van een gast: snel naar een ander eigen voertuig (padcombo.js, golf11); een oudere host negeert het bericht
  'trek': (world, body, van, n) => { // E van een gast (#459): eerst iemand uit een voertuig trekken, anders gewoon in- of uitstappen
    if (!n || n.role !== 'host' || van < 1) return false;
    // #492: speelt deze gast zijn eigen opdracht, dan is zijn E voor die opdracht (en niet voor het
    // lichaam van de gastheer).
    if (!zitInVoertuig(world, van) && typeof world.coopGroepToets === 'function' && world.coopGroepToets(van, 'e')) return true; // in een voertuig is E uitstappen, geen toets voor de opdracht (#1560)
    if (recenteDruk(world, van)) return true; // F3w: dezelfde E als zijn vorige wissel (vertraging): ook geen trekpoging
    const nu = now(world), at = n.trekAt || (n.trekAt = {});
    if (nu - (at[van] ?? -Infinity) >= TREK_WACHT_S) { // hetzelfde bericht vaker achter elkaar is begrensd
      at[van] = nu;
      if (trekGast(world, van)) return true;
    }
    return gebruikGast(world, van);
  },
  'gebruik': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && ((!zitInVoertuig(world, van) && typeof world.coopGroepToets === 'function' && world.coopGroepToets(van, 'e')) || gebruikGast(world, van)); }, // het oude bericht (docs/COOP-GAST.md): hetzelfde als 'trek' zonder de trekpoging
  'zit': (world, body, van, n) => { // E van een gast bij een bankje of stoel (#1400): de gastheer beslist, met zijn eigen register en bezetting; een nieuw bericht, een oude gastheer kent het niet en negeert het
    if (!n || n.role !== 'host' || van < 1) return false;
    const fig = figures(world)[van];
    return figureSit(world, fig, body.a === 'op' ? 'op' : 'zit', { isFree: (x, y) => (typeof world.zitVrij === 'function' ? world.zitVrij(x, y, fig) : true), meld: (t) => { if (world.coopMeld) world.coopMeld(van, t); } });
  },
  'inbraak': (world, body, van, n) => { return !!n && n.role === 'host' && verwerkInbraak(world, van, body, { zetWantedVan, wantedVan, pos: (s) => figures(world)[s] || null }); }, // #1401: een gast brak in; een nieuw bericht, een oude gastheer negeert het
  'sorry': (world, body, van, n) => { // #1692: een gast zegt sorry tegen de bellende getuige van de host; plek, geld en sterren zijn die van de gast, de host betaalt niets
    if (!n || n.role !== 'host' || van < 1) return false;
    return !!sorryHost(world, van, body, { lichaam: figures(world)[van], wantedVan: (w, s) => wantedVan(w, s), sust: typeof world.coopGetuigeSust === 'function' ? world.coopGetuigeSust : null, stuur: (s, b) => { try { n.hub.announce(b, s); } catch (e) { devWarn('coopnet', e); /* gast weg */ } } });
  },
  'straatkans': (world, body, van, n) => { return !!n && n.role === 'client' && (ontvangStraatKans(world, body), true); }, // #1681
  'straatdeed': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && hostStraatDeed(world, figures(world)[van], body.id); }, // #1681: de figuur antwoordt de gast
  'uitkijk': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && uitkijkVerwerk(world, van, body) >= 0; }, // #1401: een gast seint als uitkijk; een nieuw bericht, een oude gastheer negeert het
  'uitkijkant': (world, body, van, n) => { // #1401: de host stuurt het seintje van een uitkijk naar de inbreker
    if (!n || n.role !== 'client' || !Number.isFinite(body.s)) return false;
    if (typeof world.coopUitkijkOntvang === 'function') world.coopUitkijkOntvang(body.s, body.a === 'af' ? 'af' : 'waar');
    return true;
  },
  'parkeerbetaal': (world, body, van, n) => { // #1460: een gast koopt parkeertijd bij een Parkeerpaal voor zijn eigen voertuig (bij de host); nieuw bericht, een oude host negeert het
    if (!n || n.role !== 'host' || van < 1) return false;
    return !!parkeerHost(world, van, body, { lichaam: figures(world)[van], beleid: parkeerInstelling().parkeerbeleid !== false, stuur: (s, b) => { try { n.hub.announce(b, s); } catch (e) { devWarn('coopnet', e); /* gast weg */ } } });
  },
  'parkeerwacht': (world, body, van, n) => !!n && n.role === 'client' && wachtOntvang(world, body), // #1741: de parkeerwacht van de host, zichtbaar voor de gast
  'parkeerant': (world, body, van, n) => !!n && n.role === 'client' && parkeerAntwoord(world, body).gedaan, // #1460: de host antwoordde: betalen en melden
  'sorryant': (world, body, van, n) => { // #1692: de host antwoordde: betalen en melden, of (geen telefoontje) gewoon praten
    if (!n || n.role !== 'client') return false;
    const r = sorryAntwoord(world, body);
    if (r.praat && typeof world.coopSorryPraat === 'function') world.coopSorryPraat();
    return r.gedaan || r.praat;
  },
  'bus': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && (body.a === 'deur' || body.a === 'valideer') && busCoopActie(world, van, body.a); }, // O en E van een medespeler in de bus (#444)
  'beppe': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && (body.a === 'in' || body.a === 'uit') && typeof world.beppeDeurGast === 'function' && world.beppeDeurGast(figures(world)[van], body.a); }, // F4j: een gast gaat door de voordeur van Beppe; de kamer is lokaal bij hem, de gastheer zet alleen het lichaam (beppe_binnen.js); een nieuw bericht, een oude gastheer negeert het
  'bijgroep': (world, body, van, n) => { return bijGroepHost(world, van); }, // een gast die los loopt wil terug bij de groep (#429)
  'reis': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && reisHost(world, van, body).ok; }, // een gast reist via de kaart: de host zet zijn lichaam op de landingsplek (G4, multiplayerreis.js)
  'reisok': (world, body, van, n) => { return !!n && n.role === 'client' && (reisOk(world, body), true); }, // de host zette je neer: nu betaal je de rit
  'bezorgweg': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && bezorgIntrekHost(world, van, body.id, (s) => bestuurLos(world, s)); }, // een gast verkocht zijn voertuig (#1560)
  'bezorg': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && bezorgHost(world, van, body); }, // een gast brengt zijn eigen voertuig mee (#449)
  'startverzoek': (world, body, van, n) => { // #642: een gast wil de wachtkamer starten (alleen de host luistert)
    if (!n || n.role !== 'host' || van < 1) return false;
    if (!gateOn() || !genoegSpelers(world)) return false;
    openHek(world);
    return true;
  },
  'stemverzoek': (world, body, van, n) => { // 24-11: elke speler kan een gezamenlijke keuze voorstellen; de host legt het de groep voor en stemt zelf mee
    if (!n || n.role !== 'host' || van < 1) return false;
    const v = leesStemVerzoek(body); if (!v) return false;
    if (v.soort === 'kick') { // #1569: verwijderen is een stemming van de anderen; een afgewezen voorstel krijgt zijn reden
      const r = kickVoorstelHost(world, van, v.doel);
      if (!r.ok) n.hub.announce({ k: 'kickafwijs', tekst: String(r.tekst || '').slice(0, 160) }, van);
      return !!r.ok;
    }
    // er loopt al een stemming: zeg het de voorsteller meteen (hetzelfde bericht als bij kicken, een oudere client toont de tekst)
    if (n.stem || n.kick) { n.hub.announce({ k: 'kickafwijs', tekst: STEM_HOST.bezig }, van); return false; }
    const naam = gastNaam(world, van);
    return stemStart(world, v.soort, STEM_TEKST[v.soort](naam), stemActieHost(world, v), null, { metOpener: true, vrager: van });
  },
  'wachtverder': (world, body, van, n) => { // 24-11: elke speler kan zeggen: nu zonder de weggevallen speler verder. Geen verwijdering: hij houdt zijn plek.
    if (!n || n.role !== 'host' || van < 1 || !world.coopHold) return false;
    world.coopHoldVerder = true; // het wachtscherm van de host sluit; coophold.js zegt het de anderen
    if (world.addMessage) world.addMessage(gastNaam(world, van) + ' wil niet langer wachten: het spel gaat verder.', 5);
    return true;
  },
  'stopverzoek': (world, body, van, n) => { // #642: een gast wil het spel voor iedereen stoppen: de host legt het de groep voor en stemt zelf mee
    if (!n || n.role !== 'host' || van < 1) return false;
    const sp = (n.hub && n.hub.roster && n.hub.roster.spelers.find((s) => s.slot === van)) || null;
    return stemStart(world, 'stoppen', STEM_TEKST.stoppen((sp && sp.naam) || 'Een speler'), () => stopCoopNet(world), null, { metOpener: true, vrager: van }); // #1603 (27): de opener stemt mee, zoals bij elk voorstel van een gast (geen hostrecht)
  },
  'moeilijkheidverzoek': (world, body, van, n) => { // #1169: een gast stelt politie en verkeer van de wereld voor; de host legt het de groep voor en stemt zelf mee
    if (!n || n.role !== 'host' || van < 1) return false;
    const opties = cleanWorldProposal(body.opties);
    if (!opties) { if (world.coopMeld) world.coopMeld(van, 'De wereld staat al zo.'); return false; }
    const naam = gastNaam(world, van);
    if (world.addMessage) world.addMessage(`${naam} stelt voor: ${describeWorldProposal(opties)}.`, 6);
    return stemStart(world, 'moeilijkheid', STEM_TEKST.moeilijkheid(naam), () => applyWorldProposal(opties), null, { metOpener: true, vrager: van });
  },
  'wielvraag': (world, body, van, n) => { // de gast vraagt om het stuur; de bestuurder geeft het met Y (#291, elke gast sinds #502)
    if (!n || n.role !== 'host' || van < 1) return false;
    const vraag = figures(world)[van];
    if (body.terug) { if (wielLos(world) && world.addMessage) world.addMessage(WIEL_HOST_TEKST.terug(gastNaam(world, van)), 4); return true; } // de bijrijder geeft het stuur terug
    const onderling = stuurGebaar(world, van); // in het voertuig van een gast die rijdt: het stuur gaat tussen de spelers (#1565)
    if (onderling !== null) return onderling;
    const p = hoofdspeler(world);
    if (!(p && p.inVehicle && vraag && vraag.inVeh === p.inVehicle)) { if (world.coopMeld) world.coopMeld(van, WIEL_TEKST.geen); return false; }
    world.coopWielVraag = { slot: van, tot: (Number(world.time) || 0) + WIEL_VERZOEK_S };
    if (world.addMessage) world.addMessage(WIEL_HOST_TEKST.gevraagd(gastNaam(world, van)), 5);
    return true;
  },
  'wiel': (world, body, van, n) => { // de bestuurder geeft het stuur of neemt het terug
    if (!n || n.role !== 'client') return false;
    world.coopWiel = !!body.aan;
    if (world.addMessage) world.addMessage(body.aan ? WIEL_TEKST.gekregen(openerNaam(world.coopRoster, true)) : WIEL_TEKST.terug(openerNaam(world.coopRoster, true)), 4);
    return true;
  },
  'vermom': (world, body, van, n) => { // G45: een gast deed andere kleren aan in zijn eigen spel; de host haalt sterren van zijn niveau af, met de regels van de opener
    if (!n || n.role !== 'host' || !(van >= 1)) return false;
    const r = hostOutfitShake(world, van, body.s, policeSees);
    if (r.ok && world.coopMeld) world.coopMeld(van, WANTED_GUEST_TEXT.outfit(r.level));
    return r.ok;
  },
  'overspuit': (world, body, van, n) => { // G45: een gast laat zijn wagen overspuiten in de werkplaats van een garage; de host beslist en zegt wat het kost
    if (!n || n.role !== 'host' || !(van >= 1)) return false;
    const r = hostPaint(world, van, body);
    n.hub.announce({ k: 'overspoten', ok: r.ok, ...(r.price != null ? { prijs: r.price } : null), ...(r.reason ? { reden: r.reason } : null), ...(r.rest ? { rest: Math.ceil(r.rest) } : null) }, van);
    return r.ok;
  },
  'overspoten': (world, body, van, n) => { return !!n && n.role === 'client' && (guestPaintAnswer(world, body, noteMoney), true); }, // het antwoord: bij ja betaal je de lak uit je eigen geld
  'politiedruk': (world, body, van, n) => { const f = readPressure(body); return !!n && n.role === 'host' && f != null && setGuestPressure(world, van, f); }, // G45: de factor van de reputatie van een gast
  'gepakt': (world, body, van, n) => { // de politie pakte jou in het spel van de host: je betaalt een deel van je geld, in je eigen spel (#434); tijdens een missie niets (G41)
    if (!n || n.role !== 'client') return false;
    if (gastPlafond(world).boete(Date.now())) gastGepaktBoete(world, body); // #1602 punt 11
    return true;
  },
  'verkeersboete': (world, body, van, n) => { return !!n && n.role === 'client' && (gastPlafond(world).boete(Date.now()) && gastVerkeersboete(world, OFFENCE_KINDS[body.s | 0]), true); }, // golf4-g1 (B2): een boete uit je eigen geld, met je eigen boetebeleid
  'knal': (world, body, van, n) => { // #1627: een schot in het spel van de gastheer; de klok is die van de gast zelf
    if (!n || n.role !== 'client') return false;
    noteKnal(world, Number(body.x), Number(body.y), world.time || 0);
    return true;
  },
  'erbij': (world, body, van, n) => { // #1681: je stond bij een zeldzame straatscène; de telling is van jezelf
    if (!n || n.role !== 'client' || !Object.prototype.hasOwnProperty.call(EVENT_KINDS, body.id)) return false;
    recordUnique(world, 'straatscenes', body.id);
    return true;
  },
  'flits': (world, body, van, n) => { // G14 (#429): de flitspaal van de gastheer zag jou: een waarschuwing, of een boete uit je eigen geld
    if (!n || n.role !== 'client') return false;
    const uit = gastFlitsBoete({ soort: body.w === 1 ? 'waarschuwing' : 'boete', kmh: Number(body.kmh), lim: Number(body.lim), money: world.money || 0, korting: beleidBoetekorting() });
    if (!uit) return false;
    noteFlitsRecord(world, { x: Number(body.x), y: Number(body.y) }, Number(body.kmh)); // #1629: ook een gast houdt zijn flitsrecord bij
    if (uit.waarschuwing) { if (world.addMessage) world.addMessage(FLITS_TEKST.waarschuwing(body.kmh, body.lim), 4); return true; }
    if (!(uit.fine > 0)) return true; // geen geld: geen boete van €0 op het scherm (zoals bij de gastheer)
    chargeMoney(world, uit.fine, 'fine'); // #1653: de schrijfpoort (wallet.js)
    if (world.addMessage) world.addMessage(FLITS_TEKST.boete(`${geldEuro(uit.fine)}`, body.kmh, body.lim), 4);
    return true;
  },
  'omver': (world, body, van, n) => { // G14 (#429): je reed met je voertuig iets omver in het spel van de gastheer: een paar euro, in je eigen geld
    if (!n || n.role !== 'client') return false;
    const geld = omverGastGeld(body.geld);
    if (!geld) return false;
    earnMoney(world, geld, 'driving'); // #1653: ook in world.coopVerdiend, dat savegame.js in de eigen save van de gast zet
    if (world.addMessage) world.addMessage(OMVER_GAST_TEKST(geld), 2);
    return true;
  },
  'klap': (world, body, van, n) => { // 13-12: het voertuig waar je in zit botste of landde hard bij de gastheer (of er ontplofte iets bij je): schudden, hit-stop en trilling op je eigen scherm
    if (!n || n.role !== 'client') return false;
    const kl = klapFromNet(body); if (!kl) return false;
    const ik = hoofdspeler(world);
    if (kl.land > 0) world.coopLandKlap = kl; // fx3d.js guestLanding speelt elk nieuw object een keer
    else feelImpact(world, kl.strength, ik ? ik.x : 0, ik ? ik.y : 0, kl.blast);
    return true;
  },
  'rijbonus': (world, body, van, n) => { // 13-12: je reed rakelings langs het verkeer of maakte een sprong in het spel van de gastheer: je eigen teller, je eigen geld
    if (!n || n.role !== 'client') return false;
    const rb = rijbonusFromNet(body); if (!rb || !rijbonusDue(n.rijbonusT, world.time)) return false;
    n.rijbonusT = world.time;
    if (rb.kind === 'near') { for (let i = 0; i < rb.counted; i++) recordStat(world, 'nearMiss'); if (rb.geld > 0) setStatMax(world, 'nearMissReeks', rb.n); }
    if (!(rb.geld > 0)) return true;
    earnMoney(world, rb.geld, 'driving'); // #1653: ook in world.coopVerdiend, dat savegame.js in de eigen save van de gast zet
    const chip = rb.kind === 'near' ? nearText(rb.geld, rb.n) : jumpText(rb.geld, rb.dist);
    try { chipPopup(chip); } catch (e) { if (world.addMessage) world.addMessage(chip, 2); } // dezelfde chip als bij wie het spel opende; zonder HUD (een test) een regel
    return true;
  },
  'raak': (world, body, van, n) => { // #1290: jouw kogel raakte iets bij de gastheer: de streepjes op die plek, alleen op jouw scherm
    if (!n || n.role !== 'client') return false;
    const h = hitFromNet(body); if (!h) return false;
    markHit(world.hitMark || (world.hitMark = makeHitMark()), world.time, h.x, h.y, h.z, h.kind);
    return true;
  },
  'wacht': (world, body, van, n) => { // de host wacht op een weggevallen speler: elke speler ziet het en kan zeggen "nu zonder hem verder" (24-11)
    if (!n || n.role !== 'client') return false;
    world.coopWachtOp = body.aan === false ? null : { slot: Number.isInteger(body.slot) ? body.slot : -1, naam: typeof body.naam === 'string' ? body.naam.slice(0, 24) : 'de ander' };
    return true;
  },
  'beloningkaart': (world, body, van, n) => { // 24-11: de beloningskaart van een gast na een gezamenlijke activiteit: zijn eigen bedrag (al uitbetaald) en de plekken van de anderen
    if (!n || n.role !== 'client' || !world.coopToonBeloning) return false;
    const namen = (Array.isArray(body.namen) ? body.namen : []).slice(0, 8).filter((x) => x && Number.isInteger(x.slot)).map((x) => ({ slot: x.slot, naam: String(x.naam || '').slice(0, 24), kleur: x.kleur, vorm: x.vorm }));
    try { world.coopToonBeloning({ titel: String(body.titel || 'Klaar').slice(0, 60), basis: Number(body.basis) || 0, aantal: Math.max(1, namen.length), punten: Number(body.punten) || 0, mijnSlot: n.session ? n.session.slot : -1, uitslag: namen }); } catch (e) { return false; }
    return true;
  },
  'oppak': (world, body, van, n) => { // {E} van een gast bij een drop (policedrop.js): de host zoekt de drop bij zijn lichaam, haalt hem weg en geeft hem het wapen
    if (!n || n.role !== 'host' || van < 1) return false;
    const lichaam = (gastLichamen(world).find(([s]) => s === van) || [])[1];
    const uit = guestPickupAtHost(world, van, lichaam, { wantedVan, zetWantedVan });
    if (uit && n.hub) n.hub.announce(uit, van);
    return !!uit;
  },
  'wapenop': (world, body, van, n) => { // de host gaf je een opgepakt wapen: in je eigen spel, met je eigen patronen (een politiewapen: de ster zet de host)
    if (!n || n.role !== 'client') return false;
    const w = leesWapenOp(body); if (!w) return false;
    const plan = applyPickup(world, w.key);
    if (world.addMessage && plan.msg) world.addMessage(plan.msg, 4);
    if (plan.ok && w.police) noteWantedWhy(world, POLICE_PICKUP_WHY);
    return plan.ok;
  },
  'treinhud': (world, body, van, n) => { // #1584: de host stuurt het cabine-HUD van de trein die jij bestuurt; coopgastlokaal.js tekent het
    if (!n || n.role !== 'client') return false;
    world.coopTreinHudView = body.v && typeof body.v === 'object' ? body.v : null;
    return true;
  },
  'melding': (world, body, van, n) => { // een korte melding van de host, alleen voor jou
    if (!n || n.role !== 'client' || typeof body.tekst !== 'string') return false;
    if (isMeerijtip(body.tekst)) { // F3e: de meerijtip met een vaste sleutel (weg zodra je instapt), en niet meer als je al in een voertuig zit
      if (!world.coopInVoertuig && world.addMessage) world.addMessage(body.tekst.slice(0, 90), 3.5, { key: MEERIJTIP_KEY });
      return true;
    }
    if (world.addMessage) world.addMessage(body.tekst.slice(0, 90), 3.5);
    pvpArenaGastMelding(world, body.tekst); // de PvP-arena leest zijn eigen start, stand en uitslag uit de meldingen (#454)
    return true;
  },
  'trein': (world, body, van, n) => { // #492: een gast rijdt als passagier of conducteur mee in de trein van de gastheer; de conducteur bedient O en K
    if (!n) return false;
    if (n.role === 'host') { // O (deuren) en K (waakzaamheid) van een gast: de host verwerkt ze in machinist.js en traindrive.js
      if (body.a === 'dienst') return !!gastStartDienst(world, van, body.key).ok; // een gast start zelf een treindienst (#1584)
      if (body.a === 'rij') return gastToetsen(world, van, body); // de toetsen van een gast die zelf rijdt
      if (body.a === 'stop') return ruimRijderOp(world, van); // hij stopt zijn dienst (alleen zijn eigen)
      const treinVanGast = treinVanSlot(world, van) || treinVan(world); // zijn trein: die van de gastheer of van een gast die rijdt (#1584)
      const crew = (treinVanGast || {}).crew;
      if (!crew) return false;
      if (body.a === 'walk') { // de conducteur loopt door de wagen: zijn lichaam staat op de plek uit het bericht (#492)
        if (!treinMay(crew, van, 'rondlopen')) return false;
        if (body.weg) treinLoopWeg(world, van); else treinLoopPlek(world, van, body);
        return true;
      }
      if (van < 1 || (body.a !== 'deur' && body.a !== 'waak')) return false;
      if (!treinMay(crew, van, body.a === 'deur' ? 'deuren' : 'waak')) { if (world.coopMeld) world.coopMeld(van, TREIN_TEKST.geenRol); return true; } // een passagier mag het niet
      zetDeurWaak(world, treinVanGast, body.a === 'deur' ? 'deur' : 'waak');
      return true;
    }
    if (n.role !== 'client') return false;
    world.coopTrein = body.aan === true || body.aan === 1 ? { aan: true, rol: typeof body.rol === 'string' ? body.rol : 'passagier', treinId: Number.isInteger(body.id) ? body.id : null } : null;
    if (!world.coopTrein) gastTreinWeg(world); // uitgestapt, weggevallen of de sessie stopt: geen walkstand en geen treincamera meer (#492)
    else world.coopTreinTrein = null; // een nieuwe melding: de trein van de gastheer opnieuw opzoeken
    return true;
  },
  'cuttijd': (world, body, van, n) => { // de tijd van de gastheer in zijn scène: de gast loopt mee (coopcut.js cutGastTempo)
    if (!n || n.role !== 'client') return false;
    const k = leesCutTijd(body); if (!k) return false;
    world.coopCutHost = { id: k.id, t: k.t, stil: k.stil, at: Date.now() };
    return true;
  },
  'cutvervang': (world, body, van, n) => { // (#727) de gastheer verving zijn scène: de gast stopt zijn oude kopie stil, de nieuwe volgt
    if (!n || n.role !== 'client' || !Number.isInteger(body.id)) return false;
    cutGastVervangen(world, body.id);
    return true;
  },
  'cutend': (world, body, van, n) => { // de gastheer is klaar of slaat over
    if (!n || n.role !== 'client' || !Number.isInteger(body.id)) return false;
    if (n.cutVerzamelaar) n.cutVerzamelaar.reset();
    if (body.skip && cutGastDoorspelen(world, body.id)) return true; // overslaan is geen hostrecht (13-12): de gast speelt zijn scène uit, tenzij hij zelf overslaat
    cutGastStop(world, body.id, !!body.skip);
    return true;
  },
  'spelers': (world, body, van, n) => { // alleen de host stuurt de lijst
    if (!n || n.role !== 'client') return false;
    const l = leesLijstEvent(body); if (!l) return false;
    n.rosterEvent = true;
    world.coopRoster = l.spelers.map((s) => ({ ...s }));
    if (n.fixed) figuurToepassen(world); // G48: de gastheer zette je figuur (aansluiten of wisselen)
    return true;
  },
  'figuur': (world, body, van, n) => { // G48: een gast wil een andere figuur; de gastheer houdt de lijst en beslist (een oudere gastheer kent het bericht niet)
    if (!n || n.role !== 'host' || van < 1) return false;
    const want = cleanFigure(body.f); if (!want) return false;
    const inMissie = meespelers(n.meedoen).includes(van);
    const r = zetFiguur(n.hub.roster, van, want, { mission: inMissie });
    if (!r.ok) { try { const h = holderOf(n.hub.roster.spelers, want, van); n.hub.announce({ k: 'figuurNee', f: want, m: inMissie ? 1 : 0, ...(h ? { h: h.slot } : null) }, van); } catch (e) { devWarn('coopnet', e); } return false; }
    if (r.changed) n.hub._announceList();
    return true;
  },
  'figuurNee': (world, body, van, n) => { // G48: de gastheer weigerde; de reden komt uit de eigen lijst (geen tekst van het net in beeld)
    if (!n || n.role !== 'client') return false;
    const want = cleanFigure(body.f); if (!want) return false;
    const houder = Number.isInteger(body.h) ? (world.coopRoster || []).find((x) => x && x.slot === body.h) : null; // de lijst kan nog onderweg zijn: de naam komt van de plek
    const reden = body.m === 1 ? figureBlock([], ownSlot(world), want, { mission: true }) : houder ? takenReason(want, houder) : figureBlock(world.coopRoster || [], ownSlot(world), want) || `${figureName(want)} is nu niet vrij.`;
    if (world.addMessage) world.addMessage(reden, 3.5, { key: 'figuur' });
    return true;
  },
  'beloning': (world, body, van, n) => { // alleen de host mag de gast betalen; het geld is van de gast
    if (!n || n.role !== 'client') return false;
    const geld = Math.floor(Number(body.geld));
    if (!Number.isFinite(geld) || geld <= 0) return false;
    if (typeof body.id === 'string' && body.id) { // dezelfde gebeurtenis geeft nooit twee keer geld (#448)
      const boek = world.coopBoek || (world.coopBoek = maakBoekhouding());
      if (!boek.claim(body.id.slice(0, 48))) return false;
    }
    let betaald = gastPlafond(world).beloning(Math.min(geld, MAX_REWARD), Date.now()); // #1602 punt 11: ook per tijdvak begrensd
    if (betaald <= 0) return true;
    if (typeof body.vak === 'string' && body.vak) betaald = Math.min(MAX_REWARD, loopbaanGast(world, betaald, body.vak, Number(body.xp))); // eigen loonfactor en eigen punten (#381)
    earnMoney(world, betaald, 'reward', { guestSave: true }); // #1653: ook in world.coopVerdiend, dat savegame.js in de eigen save van de gast zet
    if (typeof body.job === 'string' && body.job && world.sideJobActions && world.sideJobActions.boekGastRonde) { try { world.sideJobActions.boekGastRonde(body.job.slice(0, 24), betaald, { reeks: Number(body.reeks), dienst: Number(body.dienst) }); } catch (e) { console.error(e); } } // baanniveau, rondes en naam komen in de eigen save van de gast (#1609)
    // #685: dezelfde basis en factor als de gastheer, met het eigen niveau er apart bij; de uitleg
    // van 1+1=3 staat één keer bij de eerste gedeelde beloning
    let bericht = `Beloning: ${geldEuro(betaald)}`;
    const gbasis = Math.floor(Number(body.basis)), gn = Math.max(2, Math.floor(Number(body.n) || 2));
    if (Number.isFinite(gbasis) && gbasis > 0) {
      const hostDeel = Math.min(Math.max(gbasis, geld), MAX_REWARD);
      const eigen = Math.max(0, betaald / Math.max(1, hostDeel) - 1);
      const uitleg = !world.groepsbonusUitleg ? (world.groepsbonusUitleg = true, '. ' + GROEPSBONUS_UITLEG) : '';
      bericht = `Beloning: ${bonusDelen(gbasis, gn, betaald, eigen).tekst}${uitleg}`;
    }
    if (world.addMessage) world.addMessage(bericht, 4);
    return true;
  },
  'boeropen': (world, body, van, n) => { // wat deze gast op de akker van de gastheer reed en nog niet kreeg (G11); alleen de host meldt het
    if (!n || n.role !== 'client') return false;
    const geld = Math.floor(Number(body.geld));
    if (!Number.isFinite(geld) || geld < 0) return false;
    world.coopBoerOpen = geld > 0 ? { geld: Math.min(geld, MAX_REWARD), xp: Math.max(0, Math.min(100, Math.round(Number(body.xp) || 0))) } : null;
    return true;
  },
  'weer': (world, body, van, n) => { // het weer van de host (coopweer.js): een gast stapt zijn eigen weermachine niet
    if (!n || n.role !== 'client') return false;
    const w = leesWeerEvent(body); if (!w) return false;
    world.weatherState = pasWeerToe(world.weatherState, w); return true;
  },
  'klok': (world, body, van, n) => { // de tijd van de dag van de host, met zijn kalenderdag (#452: evenementen)
    if (!n || n.role !== 'client') return false;
    const k = leesKlokEvent(body);
    if (!k || !n.klok.observe(k, n.lokaal)) return false;
    if (k.dag != null) world.coopDag = k.dag;
    return true;
  },
  'hash': (world, body, van, n) => { // de host controleert of de gast hetzelfde ziet; bij drie afwijkingen achter elkaar vraagt de gast zijn toestand opnieuw
    if (!n || n.role !== 'client') return false;
    const h = leesHashEvent(body); const sample = n.session && n.session.world();
    if (!h || !sample) return false;
    const r = n.desync.check(h, guestView(sample, n.info));
    if (!r.ok) {
      world.coopDesync = { n: n.desync.total, velden: r.velden };
      if (r.alarm && typeof console !== 'undefined') console.warn('[coop] desync met de host: ' + r.velden.join(', '));
    }
    if (r.alarm) n.session.requestResync();
    return true;
  },
  'outfit': (world, body, van, n) => { // een speler heeft andere kleding aangedaan (clothing.js): de host zet de code in de spelerslijst voor iedereen; een oudere host kent het bericht niet en negeert het
    const code = cleanOutfitCode(body.o), ui = cleanUiterlijkCode(body.u);
    if (!code || !n || n.role !== 'host' || van < 1) return false;
    const sp = n.hub.roster.spelers.find((x) => x.slot === van);
    if (!sp || (sp.avatar && sp.avatar.outfit === code && (sp.avatar.ui || null) === (ui || null))) return false;
    zetAvatar(n.hub.roster, van, { outfit: code, ...(ui ? { ui } : {}) });
    lijstAankondigen(world, n);
    return true;
  },
  'outfits': (world, body, van, n) => { // de outfits die niet in het lijstbericht pasten (coopplayers.js lijstBerichten): alleen de host stuurt ze, een oudere gast negeert het bericht
    if (!n || n.role !== 'client') return false;
    const o = leesOutfitsEvent(body); if (!o || !Array.isArray(world.coopRoster)) return false;
    world.coopRoster = voegOutfitsSamen(world.coopRoster, o);
    return true;
  },
  'weg': (world, body, van, n) => { // de host heeft deze speler verwijderd
    if (!n || n.role !== 'client') return false;
    if (wisselVangtWeg(world)) return true; // F3i: wie het spel overneemt hoort hier het einde van de oude sessie en wordt host (#439)
    // geen code mee: de host rouleert de kamer meteen bij het eruit zetten (removeGuest), dus de oude code is al ongeldig
    if (world.addMessage) world.addMessage(wegMelding(body.reden, openerNaam(world.coopRoster, body.reden === 'spel gestopt')), 6);
    stopCoopNet(world);
    return true;
  },
  'vgvraag': (world, body, van, n) => { // #1708: "Samen met ..." of "Mijn eigen verhaal" van een speler; geen hostrecht, de host voert alleen uit
    if (!n || n.role !== 'host' || van < 1) return false;
    return groepenHostMessage(world, hostNet(world, (s) => gastNaam(world, s)), body, van, Number.isFinite(world.time) ? world.time : 0);
  },
  'vgroepen': (world, body, van, n) => { // het register van de verhaalgroepen van het knooppunt (storygroups.js); een oudere client kent dit bericht niet
    if (!n || n.role !== 'client') return false;
    return groepenLees(world, body);
  },
  'vgnodigklaar': (world, body, van, n) => { // je uitnodiging is beantwoord (of verlopen)
    if (!n || n.role !== 'client') return false;
    groepenMeldAntwoord(world, body); return true;
  },
  'vgnodig': (world, body, van, n) => { // iemand nodigt je uit om samen te spelen (J of N, geen antwoord is nee); de weergave haakt hier aan
    if (!n || n.role !== 'client' || !Number.isInteger(body.van)) return false;
    world.verhaalNodig = { van: body.van, naam: String(body.naam || '').slice(0, 40), sec: Math.max(1, Math.min(60, Number(body.sec) || 20)), t: Number.isFinite(world.time) ? world.time : 0 };
    return true;
  },
  'geladen': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && !!n.laadSync && n.laadSync.ontvang(van, body); }, // #1711: een gast meldt dat zijn wereld geladen is (of hoe ver); een oudere host negeert het
  'laadvoortgang': (world, body, van, n) => { return !!n && n.role === 'host' && van >= 1 && !!n.laadSync && n.laadSync.ontvang(van, body); }, // #1711: idem, de voortgang
}));
export const eventKinds = () => Object.keys(EVENT_HANDLERS);
export function handleEvent(world, body, van = 0) {
  if (!body || typeof body !== 'object') return false;
  const h = typeof body.k === 'string' ? EVENT_HANDLERS[body.k] : undefined;
  if (h) return h(world, body, van, world.coopNet);
  return typeof body.k === 'string' && body.k.startsWith('hw-') ? wisselEvent(world, body, van) : false; // het spel overdragen (#439)
}
// Een roepje op een toets (7 = Kom hier, 8 = Help!, 9 = Kijk daar): op je plek, of voor 'Kijk daar' een stuk vooruit (#367)
export function pingGebaar(world, soort = 'hier') {
  let plek = pingPlek(hoofdspeler(world), soort); if (!plek) return false;
  if (soort === 'doel') { const c = contextPlek(hoofdspeler(world), contextKandidaten(world)); if (c) plek = { x: c.x, y: c.y }; } // #1690: 'Kijk daar' wijst op wat je ziet (je kaartdoel, een voertuig), anders 25 m vooruit
  const ok = sendPing(world, plek.x, plek.y, soort);
  if (ok && world.addMessage) world.addMessage(`Je riep: ${PING_TEKST[soort] || PING_TEKST.hier}`, 2);
  return ok;
}
// Wat je kunt aanwijzen met 'Kijk daar' (multiplayergelijken.js contextPlek): je kaartdoel en voertuigen van anderen. world.coopKaartDoel is de haak van het spel naar goal.js getUserWaypoint.
function contextKandidaten(world) {
  const uit = [], ik = hoofdspeler(world), doel = typeof world.coopKaartDoel === 'function' ? world.coopKaartDoel() : null;
  if (doel && Number.isFinite(doel.x) && Number.isFinite(doel.y)) uit.push({ x: doel.x, y: doel.y, gewicht: 3, soort: 'doel' });
  for (const v of world.vehicles || []) if (v && v !== (ik && ik.inVehicle) && !v.wrecked && !v.sinking && Number.isFinite(v.x) && Number.isFinite(v.y)) uit.push({ x: v.x, y: v.y, gewicht: 1, soort: 'voertuig' });
  return uit;
}
// De Moi-toets (#1690): één toets voor de vaste groet, dezelfde opt-in en hetzelfde dempen als de andere zinnen; zonder opt-in één keer een uitleg.
export function moiGebaar(world) {
  const n = world.coopNet; if (!n) return false;
  const a = moiActie({ aan: phrasesEnabled(), iemand: (n.role === 'host' || n.joined) && someoneToShareWith(n), uitgelegd: !!n.moiUitgelegd });
  if (a === 'uitleg') { n.moiUitgelegd = true; if (world.addMessage) world.addMessage(MOI_UITLEG, 4); return false; }
  return a === 'zeg' ? sayPhrase(world, MOI_ZIN) : false;
}
export function sendPing(world, x, y, soort = 'hier') {
  const n = world.coopNet; if (!n || !world.coopPings) return false;
  if (!addPing(world.coopPings, { x, y, soort, van: 'eigen' }, now(world))) return false;
  return n.role === 'host' ? n.hub.announce({ ...pingEvent(x, y, soort), van: 0 }) : n.session.sendEvent(pingEvent(x, y, soort));
}
// ---- snelle zinnen, emotes en een doel delen (#1159, multiplayerphrases.js en multiplayergoal.js; zonder opslag, alleen met opt-in)
// De opt-in: `samenZinnen` in de instellingen. Wie hem niet aanzet verstuurt en ziet geen zinnen, emotes of zenderstemmen.
// Een gedeeld doel valt erbuiten (kwaliteitsronde 0.70, #1474): het is een voorstel met J of N, net als Meedoen?, geen chat. Anders zag
// een vriend zonder de opt-in het doel nooit en wist de deler niet waarom. Dempen en blokkeren gelden wel (zinMag).
export const phrasesEnabled = () => getSettings().samenZinnen === true;
// De standen (dempen, blokkeren) staan op de wereld en blijven bij een hostwissel gelden: ze gaan op naam, niet op plek.
export const phraseStateOf = (world) => world.coopZinnen || (world.coopZinnen = createPhraseState());
const goalStateOf = (world) => world.coopDoel || (world.coopDoel = createGoalState());
const mijnSlot = (n) => (n && n.role === 'client' && n.session ? n.session.slot : 0);
const someoneToShareWith = (n) => n.role !== 'host' || n.hub.roster.spelers.some((x) => x.slot >= 1);
// Een zin of emote kiezen uit het wiel: de host maakt hem bekend bij iedereen, een gast stuurt hem naar de host.
export function sayPhrase(world, id) {
  const n = world.coopNet, z = readPhrase({ k: 'zin', z: id });
  if (!n || !z || !phrasesEnabled() || (n.role === 'client' && !n.joined) || !someoneToShareWith(n)) return false;
  if (!zinNeemOp(phraseStateOf(world), 'eigen', now(world))) return false;
  const ok = n.role === 'host' ? n.hub.announce({ ...phraseEvent(id), van: 0 }) : n.session.sendEvent(phraseEvent(id));
  if (ok !== false && world.addMessage) world.addMessage(z.soort === 'emote' ? `Je ${z.tekst}.` : `Je zegt: "${z.tekst}"`, 2);
  return ok !== false;
}
// Dempen of blokkeren van een speler (de knop in de spelerslijst); een tweede keer zet het weer terug. Geeft de nieuwe stand.
export function setPlayerMuteState(world, slot, stand) {
  const n = world.coopNet; if (!n) return null;
  return zinWisselStand(phraseStateOf(world), pingSender(slot, world.coopRoster, mijnSlot(n)), stand, slot === mijnSlot(n));
}
export function playerMuteState(world, slot) {
  const n = world.coopNet; if (!n) return 'gewoon';
  return zinStandVan(phraseStateOf(world), pingSender(slot, world.coopRoster, mijnSlot(n)));
}
// Het eigen doel delen. punt: { x, y } (het doel op je kaart, getUserWaypoint); aan: 'voertuig' | 'iedereen' (anders de standaardkeuze).
export function shareGoal(world, punt, aan = null) {
  const n = world.coopNet;
  if (!n || !punt || (n.role === 'client' && !n.joined)) return false;
  if (!readGoal({ k: 'doel', x: punt.x, y: punt.y })) return false;
  const bez = occupancyOf(world), ik = mijnSlot(n);
  const bereik = aan || (n.role === 'host' ? defaultReach(ik, bez) : (world.coopInVoertuig ? 'voertuig' : 'iedereen'));
  if (n.role === 'client') { const ok = n.session.sendEvent(goalEvent(punt.x, punt.y, bereik)); if (ok && world.addMessage) world.addMessage('Je deelt je doel.', 2); return !!ok; }
  const ok = routeGoal(world, n, 0, { x: punt.x, y: punt.y, aan: bereik });
  if (world.addMessage) world.addMessage(ok ? 'Je deelt je doel.' : 'Er is niemand om je doel mee te delen.', 3);
  return ok;
}
// Een ping op je doel (het kaartpunt dat je koos): dezelfde ster "Kijk daar" als de roepjes.
export function pingGoal(world, punt) {
  if (!punt || !Number.isFinite(punt.x) || !Number.isFinite(punt.y)) return false;
  const n = world.coopNet; if (!n || (n.role !== 'host' && !n.joined) || !someoneToShareWith(n)) return false;
  const ok = sendPing(world, punt.x, punt.y, 'doel');
  if (ok && world.addMessage) world.addMessage('Je wijst je doel aan.', 2);
  return ok;
}
// De host stuurt een gedeeld doel naar wie het volgens de bezetting hoort te krijgen (bestuurder en navigator, of iedereen).
function routeGoal(world, n, van, d) {
  if (!goalPace(n.goalRelay || (n.goalRelay = createGoalState()), van, now(world))) return false;
  const bez = occupancyOf(world), rol = roleInVehicle(van, bez);
  const slots = doelOntvangers(van, d.aan, bez, n.hub.roster.spelers.map((s) => s.slot));
  let gelukt = false;
  for (const s of slots) {
    if (s === 0) gelukt = receiveGoalLocally(world, d, van, rol) || gelukt;
    else if (n.hub.announce({ k: 'doel', x: d.x, y: d.y, aan: d.aan, van, ...(rol ? { rol } : {}) }, s) !== false) gelukt = true;
  }
  return gelukt;
}
function receiveGoalLocally(world, d, van, rol) {
  const n = world.coopNet;
  const a = pingSender(van, world.coopRoster, mijnSlot(n));
  const r = receiveGoal(goalStateOf(world), { k: 'doel', x: d.x, y: d.y, aan: d.aan }, a, now(world), { mag: zinMag(phraseStateOf(world), a, 'doel'), aan: true, rol }); // buiten de opt-in (#1474)
  if (!r.toon) return false;
  if (world.addMessage) world.addMessage(r.regel, 8);
  return true;
}
// De radiozender in een gedeeld voertuig (radiogroup.js, ADR 0046). De zender zelf blijft lokaal; alleen de keuze van de bestuurder gaat
// naar wie meerijdt, en een stem van een passagier naar de bestuurder. De host begrenst per afzender en stuurt door naar wie in
// hetzelfde voertuig zit; wie later instapt hoort de keuze bij de eerstvolgende tik (tuneBoardTick).
const radioGroupStateOf = (world) => world.coopRadioGroep || (world.coopRadioGroep = createRadioGroup());
function myOccupancy(world, n) {
  const ik = mijnSlot(n);
  if (n.role === 'host') return occupancyOf(world);
  const zit = !!world.coopInVoertuig;
  return [{ slot: ik, voertuig: zit ? (world.coopZitId != null ? world.coopZitId : 'gast') : null, bestuurder: zit && !!(world.coopBestuurder || world.coopWiel) }];
}
function routeTune(world, n, van, z) {
  const st = n.zenderRelay || (n.zenderRelay = { laatste: {}, keuze: {}, gemeld: {} });
  if (!tunePace(st, van, now(world))) return false;
  const bez = occupancyOf(world);
  if (!z.stem) st.keuze[van] = z.id;
  let gelukt = false;
  for (const s of tuneRecipients(van, z.stem, bez)) {
    if (!z.stem) { const p = bez.find((b) => b.slot === s); if (p) st.gemeld[s] = { van, id: z.id, voertuig: p.voertuig }; }
    if (s === 0) gelukt = receiveTuneLocally(world, z, van) || gelukt;
    else if (n.hub.announce({ k: 'zender', id: z.id, van, ...(z.stem ? { stem: true } : {}) }, s) !== false) gelukt = true;
  }
  return gelukt;
}
function receiveTuneLocally(world, z, van) {
  const n = world.coopNet;
  const a = pingSender(van, world.coopRoster, mijnSlot(n));
  const mij = myOccupancy(world, n).find((b) => b.slot === mijnSlot(n));
  const r = receiveTune(radioGroupStateOf(world), { k: 'zender', id: z.id, stem: z.stem }, a, now(world), { mag: zinMag(phraseStateOf(world), a, 'zender'), aan: phrasesEnabled(), voertuig: mij ? mij.voertuig : null });
  if (r.gevolgd) world.radioGroepNu = true; // F4j: radio.js kijkt bij de volgende tik (niet pas na zijn seconde)
  if (!r.toon) return !!r.gevolgd; // F4j: de zender van de bestuurder geldt ook zonder de opt-in van de zinnen; alleen de regel blijft weg
  if (world.addMessage) world.addMessage(r.regel, 3);
  return true;
}
// De bestuurder zet een zender op en deelt hem met wie meerijdt; een passagier kiest voor zichzelf (hij volgt de bestuurder niet meer)
// en stemt zo ook op die zender; te voet gaat er niets over het net. Geeft false als er niets is verstuurd.
export function shareTune(world, id) {
  const n = world.coopNet;
  if (!n || (n.role === 'client' && !n.joined) || !readTune({ k: 'zender', id })) return false;
  const ik = mijnSlot(n), mij = myOccupancy(world, n).find((b) => b.slot === ik);
  if (!mij || mij.voertuig == null) return false;
  const stem = !mij.bestuurder;
  if (stem) { const st = radioGroupStateOf(world); st.volgt = false; st.eigen = id; }
  if (n.role === 'client') return n.session.sendEvent(tuneEvent(id, stem)) !== false; // de host kiest de ontvangers
  return routeTune(world, n, 0, { id, stem });
}
// Wat de radio nu hoort te spelen (radio.js vraagt het): de zender van het voertuig voor een passagier, anders null.
export function groupTune(world, open) {
  const n = world.coopNet;
  if (!n || (n.role === 'client' && !n.joined) || !world.coopRadioGroep) return null;
  const ik = mijnSlot(n), bez = myOccupancy(world, n);
  groupFootReset(world.coopRadioGroep, ik, bez, now(world));
  return groupChannel(world.coopRadioGroep, ik, bez, open);
}
// Host: wie na de keuze van de bestuurder instapt, hoort hem alsnog.
function tuneBoardTick(world, n) {
  const st = n.zenderRelay; if (!st) return;
  for (const m of tuneAfterBoarding(occupancyOf(world), st.keuze, st.gemeld)) {
    const p = occupancyOf(world).find((b) => b.slot === m.naar);
    if (m.naar === 0) receiveTuneLocally(world, { id: m.id, stem: false }, m.van);
    else n.hub.announce({ k: 'zender', id: m.id, van: m.van }, m.naar);
    if (p) st.gemeld[m.naar] = { van: m.van, id: m.id, voertuig: p.voertuig };
  }
}
function tuneLeft(world, slot) {
  if (world.coopRadioGroep) groupLeave(world.coopRadioGroep, slot);
  const n = world.coopNet;
  if (n && n.zenderRelay) { delete n.zenderRelay.gemeld[slot]; delete n.zenderRelay.laatste[String(slot)]; }
}
// J of N op een gedeeld doel; bij "volg" geeft dit { actie: 'volg', x, y, naam } terug en zet de aanroeper het op zijn eigen kaart.
export function answerSharedGoal(world, volg) { return answerGoal(goalStateOf(world), volg, now(world)); }
export function goalProposal(world) { return openGoal(goalStateOf(world), now(world)); }

// ---- de gast doet iets bij de host (#291, docs/COOP-GAST.md)
const gastNaam = (world, slot) => { const p = (world.coopRoster || []).find((x) => x && x.slot === slot); return (p && ((p.avatar && p.avatar.naam) || p.naam || (charInfo(p.char) || {}).naam)) || 'De ander'; };

// Een gast drukt mee op het paneel van een verhaalstap (#525): zijn toets gaat als een ingedrukte toets van de
// gastheer naar binnen, zodat `choice` en `timing` hem lezen als een gewoon antwoord.
const paneelGast = (world, van, toets, balk) => {
  const n = world.coopNet;
  // #686: loopt er een keuze-stemming, dan is elke cijfertoets van een gast een stem op die optie.
  if (n && n.role === 'host' && n.keuzeStem && /^[1-9]$/.test(String(toets))) {
    return stemKeuzeAntwoord(n.keuzeStem, van, Number(toets) - 1);
  }
  return paneelIndrukken(world, van, toets, activeStage(), n && n.sceneNu, balk);
};
// E van een gast bij de host (na de eigen winkels, activiteiten en wedstrijden): zelf een vrij voertuig instappen of
// uitstappen (bestuurGebruik), anders als passagier mee in het voertuig van de gastheer (#372, #502). Elke gast is een
// figuur, dus ook plek 1 gaat hier langs; de oude tak naar de metgezel bestaat niet meer.
// #1560: zit deze gast in een voertuig (bestuurder of meerijder)? Dan is zijn E uitstappen: de toetsen van een eigen opdracht gaan hem niet voor.
const zitInVoertuig = (world, slot) => { const f = figures(world)[slot]; return !!(f && f.inVeh); };
function gebruikGast(world, van) {
  if (recenteDruk(world, van)) return true; // F3w: dezelfde E als zijn vorige wissel (vertraging): niets terugdraaien en geen volgende stap
  if (heistRolGebruik(world, van, activeStage())) return true; // je eigen rolstap van de inbraak (#438)
  if (busCoopValideerE(world, van)) return true; // het hulpje in de bus valideert een kaartje (#444)
  if (treinGebruik(world, van).gedaan) return true; // als passagier in- of uitstappen bij de trein van de gastheer (#492)
  if (typeof world.coopMachineGebruik === 'function' && world.coopMachineGebruik(van)) { onthoudDruk(world, van); return true; } // in een machine van de boerderij: laden, lossen, tanken of losmaken (boerderijwereld.js, #1476); een tweede E is dan geen uitstappen (F3w)
  if (meerijdenVoorgaat(world, van) && figGebruik(world, van)) return true; // F3i: naast het voertuig van de gastheer is E meerijden, ook als er een vrije auto vlakbij staat
  if (bestuurGebruik(world, van).gedaan) return true; // een vrij voertuig bij de gast: hij stapt in als bestuurder, of uit (#434)
  return figGebruik(world, van); // meerijden bij de gastheer, of uitstappen (#372)
}
// E van de gast die niet bij een winkel of automaat was: de host laat zijn lichaam eerst iemand
// uit een voertuig trekken (#459) en anders in- of uitstappen. Een gewoon bericht zonder
// gegevens: de host rekent met zijn eigen lichaam, niet met een plek van de gast.
export function gastGebruik(world) {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.joined) return false;
  return n.session.sendEvent({ k: 'trek' });
}
// E van de gast bij een drop die hij mag hebben (policedrop.js): een verzoek aan de host; een oudere host negeert het
// R van een gast die rijdt, in de werkplaats van een garage (G45): vraag de host om de wagen over te spuiten; je geld gaat mee om de prijs te toetsen
export function gastOverspuit(world, kleur = null) {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.joined) return false;
  return n.session.sendEvent({ k: 'overspuit', geld: Math.max(0, Math.floor(world.money || 0)), ...(typeof kleur === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(kleur) ? { kleur } : null) });
}
export function gastOppak(world) {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.joined) return false;
  return n.session.sendEvent({ k: 'oppak' });
}
// Een gast in zijn eigen skûtsje (de sprint van Jelle, coopduel.js) vraagt de brug voor zich open te gaan: de brugcyclus is van de wereld, dus de host draait hem.
// Per gast hoogstens eens per BRUG_MIN_S; alleen een brug vlak bij de gevraagde plek. Geeft true als er een brug werd gevraagd.
function brugHost(world, n, slot, body) {
  const q = leesBrugVraag(body); if (!q) return false;
  if (!brugVraagMag(n.brugAt || (n.brugAt = {}), slot, now(world))) return false;
  const b = kiesBrug(getMovableBridges(), q.x, q.y); if (!b) return false;
  requestOpening(b, null, true, false);
  return true;
}
export function gastBrugVraag(world, brug) {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.joined || !brug) return false;
  if (!brugVraagMag(n.brugVraagT || (n.brugVraagT = {}), 1, now(world))) return false; // ook bij de gast zelf niet elk beeld: hoogstens eens per BRUG_MIN_S
  try { return !!n.session.sendEvent(brugVraagEvent(brug.x, brug.y)); } catch (e) { return false; }
}
// De host meldt zijn eigen duel ook aan de gasten (gelijkwaardig: elke speler is voor de anderen zichtbaar bezig), zoals een gast dat bij de host doet.
export function hostBezig(world, id) {
  const n = world.coopNet; if (!n || n.role !== 'host' || !n.hub) return false;
  return bezigMelden(world, n, 0, id || null);
}
// O van de gast in een bus van de host: de deuren (als hulpje of chauffeur), #444
export function gastBus(world, a = 'deur') {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.joined) return false;
  return n.session.sendEvent({ k: 'bus', a });
}
// O (deuren) of K (waakzaamheid) van een gast die als conducteur meerijdt in de trein van de host (#492)
// De dienstaanvraag en de toetsen van een gast die zelf een trein bestuurt (#1584): de host rekent alles na.
export function gastTreinDienst(world, key) {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.joined) return false;
  return n.session.sendEvent({ k: 'trein', a: 'dienst', key: String(key).slice(0, 80) });
}
export function gastTreinToetsen(world, d, p) {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.joined) return false;
  return n.session.sendEvent({ k: 'trein', a: 'rij', d, p });
}
export function gastTrein(world, a = 'deur') {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.joined) return false;
  return n.session.sendEvent({ k: 'trein', a });
}
// Y: de host geeft het stuur aan zijn bijrijder (of neemt het terug), de gast vraagt erom
export function wielGebaar(world) {
  const n = world.coopNet; if (!n) return false;
  if (n.role === 'client') {
    if (!world.coopInVoertuig) { if (world.addMessage) world.addMessage(WIEL_TEKST.geen, 3); return false; }
    if (world.coopWiel) return n.session.sendEvent({ k: 'wielvraag', terug: true }); // je hebt het stuur: Y geeft het terug
    if (world.addMessage && !world.coopBestuurder) world.addMessage(WIEL_TEKST.gevraagd, 3); // wie zelf rijdt geeft het stuur door (#1565)
    return n.session.sendEvent({ k: 'wielvraag' });
  }
  const p = hoofdspeler(world);
  if (p && p.inVeh) return !!stuurGebaar(world, 0); // #1565: meerijder bij een gast: om het stuur vragen
  if (!(p && p.inVehicle && !p.inVehicle.isHeli && !p.inVehicle.isPlane)) return false;
  const inWagen = Object.values(figures(world)).filter((f) => f && f.inVeh === p.inVehicle && !f.coopBestuurt);
  const vraag = world.coopWielVraag && inWagen.find((f) => f.slot === world.coopWielVraag.slot);
  const doel = wereldStuur(world) || vraag || inWagen[0]; // wie het stuur nu heeft, wie erom vroeg, of de eerste gast naast hem (#502)
  if (!doel) return false;
  const naam = gastNaam(world, doel.slot);
  if (world.coopWielSlot === doel.slot) { wielLos(world); if (world.addMessage) world.addMessage(WIEL_HOST_TEKST.terug(naam), 4); return true; }
  world.coopWielSlot = doel.slot; world.coopWielVraag = null;
  n.hub.announce({ k: 'wiel', aan: true }, doel.slot);
  if (world.addMessage) world.addMessage(WIEL_HOST_TEKST.gegeven(naam), 4);
  return true;
}
// De gast die nu het stuur van de gastheer heeft (world.coopWielSlot), met zijn figuur.
export function wereldStuur(world) {
  const slot = world && world.coopWielSlot;
  return slot == null ? null : ((world.coopFigures || {})[slot] || null);
}
// het stuur is weer van de bestuurder
export function wielLos(world) {
  const vorige = world.coopWielSlot;
  const was = vorige != null;
  world.coopWielSlot = null;
  const n = world.coopNet;
  if (was && n && n.role === 'host') n.hub.announce({ k: 'wiel', aan: false }, vorige); // de gast die het stuur had hoort het (#502)
  return was;
}

// Host: beloning voor één gast (slot) of voor alle gasten; elk bewaart hem in zijn eigen save.
// G11 (#1460): het open loon op de akker. De host meldt het bij elke hele euro verschil (boerderijwereld.js meldOpen); een oudere gast kent 'boeropen'
// niet en slaat het over. Een gast die de sessie verlaat (de host viel weg, een overdracht, zelf stoppen) boekt het laatst gemelde bedrag in zijn
// eigen geld en loopbaan; stopte de host netjes, dan betaalde hij het al uit en meldde daarna 0. Eén keer: daarna is het leeg.
export function meldOpenLoon(world, slot, geld, xp) {
  const n = world.coopNet; if (!n || n.role !== 'host' || !(slot > 0)) return false;
  return n.hub.announce({ k: 'boeropen', geld: Math.max(0, Math.floor(Number(geld) || 0)), xp: Math.max(0, Math.round(Number(xp) || 0)) }, slot);
}
export const BOER_OPEN_TEKST = (euro) => `Je laatste stuk akkerwerk is uitbetaald: ${geldEuro(euro)}.`;
export function boerOpenZelf(world) {
  const o = world.coopBoerOpen; world.coopBoerOpen = null;
  if (!o || !(o.geld > 0)) return 0;
  const betaald = Math.min(MAX_REWARD, loopbaanGast(world, o.geld, 'landbouw', o.xp));
  if (!(betaald > 0)) return 0;
  earnMoney(world, betaald, 'farm', { guestSave: true }); // #1653
  if (world.addMessage) world.addMessage(BOER_OPEN_TEKST(betaald), 5);
  return betaald;
}
export function payGuest(world, geld, slot = null, extra = null, id = null) {
  const n = world.coopNet; if (!n || n.role !== 'host') return false;
  if (!(typeof id === 'string' && id)) id = gebeurtenisId(n.sessieId || (n.sessieId = maakSessieId()), 'p', n.beloningTeller = (n.beloningTeller || 0) + 1); // elke uitbetaling heeft een id: een herhaling na een hervatting telt nooit dubbel (#429)
  const ok = n.hub.announce({ k: 'beloning', geld: Math.max(0, Math.floor(geld)), ...(extra ? { vak: extra.vak, xp: extra.xp } : {}), ...(extra && typeof extra.job === 'string' && extra.job ? { job: extra.job.slice(0, 24) } : {}), ...(extra && Number(extra.reeks) > 0 ? { reeks: Math.min(9999, Math.floor(extra.reeks)) } : {}), ...(extra && Number(extra.dienst) > 0 ? { dienst: Math.min(1e7, Math.floor(extra.dienst)) } : {}), ...(extra && Number(extra.basis) > 0 ? { basis: Math.floor(extra.basis), n: Math.max(2, Math.floor(Number(extra.n) || 2)) } : {}), ...(typeof id === 'string' && id ? { id: id.slice(0, 48) } : {}) }, slot);
  if (ok) { // wat elke gast in deze sessie verdiende: het gaat mee in de momentopname van het overdragen (#439, gastGeld); het geld zelf staat in de save van de gast
    const b = n.betaald || (n.betaald = {}), g = Math.max(0, Math.floor(geld));
    for (const s of slot != null ? [slot] : n.hub.roster.spelers.filter((x) => x.slot !== 0).map((x) => x.slot)) b[s] = (b[s] || 0) + g;
    verrekenBeloning(world, g); // en de gastheer zet zijn eigen save meteen klaar (#448)
  }
  return ok;
}
zetBijbaanHaken({ betaalGast: (world, slot, geld, extra, id) => payGuest(world, geld, slot, extra, id) }); // de volledige beloning van een bijbaan, per ronde met een vaste id (#452)
zetWedHaken({ betaalGast: (world, slot, geld, extra) => payGuest(world, geld, slot, extra) }); // een race tegen elkaar betaalt per plek in de eigen portemonnee en loopbaan van elke gast (#443)
// Host: een speler verwijderen (eerst een bericht, dan verbreken). #589: eruit zetten is blijvend voor deze
// sessie: zijn token gaat op de verbodenlijst, een late HELLO op deze verbinding wordt genegeerd en de
// verbinding gaat na het afscheid dicht. #779: dat geldt per token, niet per persoon — wie Samen spelen
// opnieuw opent, krijgt van de host een nieuw token en zou dus in principe weer binnen kunnen. Daarom laat
// het lobbypaneel na een kick de kamercode rouleren (zoals bij "weer privé maken"), zodat de oude code de
// deur niet meer opent. De openbare-lijst-route blijft een gat: een gast die via de lijst een nieuwe
// eenmalige kamer vraagt, krijgt van de host een antwoord en komt met een nieuw token binnen; de
// tokenban ziet hem dan niet. Zonder accounts en zonder IP-opslag (constitutie 10) is dat niet te sluiten.
// Wat de host wel kan: de sessie na een kick privé maken en de kamercode laten rouleren (lobbyui.js);
// daarna is de rij uit de lijst weg. Zie docs/COOP-GAST.md ("Kicken en verbannen").
export function removeGuest(world, slot = 1, { reden = 'verwijderd', duur = KICK_VERBOD_MS } = {}) {
  const n = world.coopNet; if (!n || n.role !== 'host' || !n.hub) return false;
  const ses = n.hub.sessions.get(slot);
  if (!ses) return false;
  const token = ses.guest && ses.guest.token;
  if (token) {
    const lijst = n.hub.cfg.verboden || (n.hub.cfg.verboden = new Set());
    lijst.add(String(token), duur); // een stemming: KICK_VERBOD_MS; de serverbeheerder (verbiedGast): de rest van de sessie
    while (lijst.size > VERBODEN_MAX) lijst.delete(lijst.values().next().value);
  }
  if (!n.hub.kick(slot, reden)) return false;
  ses.gesloten = true; // geen tweede kennismaking op deze verbinding (#589); de hub sluit hem na REMOVE_DELAY
  n.removing[slot] = REMOVE_DELAY;
  // #779: de gekickte speler kent de kamercode nog; laat het lobbypaneel hem rouleren. Zonder paneel
  // (een koploze host) valt er niets te rouleren: daar geldt alleen het token-verbod hierboven.
  if (typeof n.hub.kamerRouleer === 'function') { try { n.hub.kamerRouleer(); } catch (e) { devWarn('coopnet', e); } }
  return true;
}
export function setMaxPlayers(world, max) {
  const n = world.coopNet; if (!n || n.role !== 'host') return null;
  return n.hub.setMax(max);
}
// Beheerder van een sessie (#450): een wachtwoord zetten of juist weghalen. Leeg betekent open. Geldt meteen voor elke
// nieuwe kennismaking; wie al meespeelt blijft gewoon zitten (het is geen reden om iemand eruit te gooien).
export function zetWachtwoord(world, wachtwoord = '') {
  const n = world.coopNet; if (!n || n.role !== 'host' || !n.hub) return null;
  const ww = schoonWachtwoord(wachtwoord);
  n.hub.cfg.wachtwoord = ww;
  return ww.length > 0;
}
// Beheerder van een sessie (#450): iemand verwijderen én de deur voor hem dichtdoen. Sinds #589 doet removeGuest dat
// al; deze naam blijft voor de bestaande aanroepers en tests.
export function verbiedGast(world, slot = 1) {
  return removeGuest(world, slot, { duur: Infinity });
}

// Verlaten. Gast: terug naar de eigen plek en eigen toestand, saven mag weer. Host: alleen verder; alle gasten gaan eruit.
// de gastheer start het spel: de wachtkamer is open, iedereen begint samen
export function openHek(world) {
  setGate(false);
  markeerStartSamen(); // de groep begint samen: de opening is van iedereen (openingstart.js)
  const n = world.coopNet;
  if (n && n.role === 'host' && n.hub) n.hub.announce({ k: 'hek', aan: false });
}
// #642: ook een gast mag de wachtkamer starten en "iedereen stoppen" voorstellen; hij vraagt het de
// gastheer, die respectievelijk het hek opent of de groep om akkoord vraagt (J/N, zoals bij de tijd).
export function vraagStart(world) {
  const n = world && world.coopNet;
  if (!n || n.role !== 'client' || !n.session) return false;
  try { return !!n.session.sendEvent({ k: 'startverzoek' }); } catch (e) { return false; }
}
// #1169: een gast stelt politie en verkeer van de wereld voor; alleen de wereldopties gaan mee, de host keurt ze (cleanWorldProposal).
export function vraagMoeilijkheid(world, opties) {
  const n = world && world.coopNet;
  if (!n || n.role !== 'client' || !n.session || !opties || typeof opties !== 'object') return false;
  const schoon = {};
  for (const k of WORLD_OPTIONS) if (Object.prototype.hasOwnProperty.call(opties, k) && Number.isFinite(opties[k])) schoon[k] = opties[k];
  if (!Object.keys(schoon).length) return false;
  try { return !!n.session.sendEvent({ k: 'moeilijkheidverzoek', opties: schoon }); } catch (e) { return false; }
}
// Een gast stelt een gezamenlijke keuze voor. De host legt het de groep voor; de gast voert zijn eigen deel uit als de uitslag ja is.
// Reageert de host niet binnen 4 seconden (een oudere versie kent het bericht niet), dan zegt het spel dat.
export function stemVerzoek(world, soort, naAkkoord, naNee, params = {}) {
  const nt = world.coopNet; if (!nt || nt.role !== 'client' || !nt.session || world.coopVerzoek) return false;
  let ok = false; try { ok = !!nt.session.sendEvent(stemVerzoekEvent(soort, params)); } catch (e) { ok = false; }
  if (!ok) return false;
  const v = world.coopVerzoek = { soort, ok: naAkkoord || null, nee: naNee || null, gezien: false };
  if (world.addMessage) world.addMessage(soort === 'kick' ? KICK_TEKST.gedaan : STEM_HOST.gast, 5);
  setTimeout(() => {
    if (world.coopVerzoek !== v || v.gezien) return;
    world.coopVerzoek = null;
    if (world.addMessage) world.addMessage(soort === 'kick' ? KICK_TEKST.geenReactie : STEM_HOST.geenReactie, 6);
    if (v.nee) { try { v.nee(); } catch (e) { devWarn('coopnet', e); } }
  }, 4000);
  return true;
}
// Een gast zegt: nu zonder de weggevallen speler verder (de host sluit het wachtscherm; niemand wordt verwijderd).
export function vraagWachtVerder(world) {
  const n = world.coopNet; if (!n || n.role !== 'client' || !n.session) return false;
  try { return !!n.session.sendEvent({ k: 'wachtverder' }); } catch (e) { return false; }
}
// Iedereen stoppen (#1603, 27): voor iedereen dezelfde regel. Wie het spel opende is geen uitzondering: met medespelers in een lopend spel is
// het een voorstel aan de groep (J of N, iedereen moet akkoord zijn; de voorsteller telt als ja), zonder medespelers stopt het meteen.
// Geeft 'gestopt', 'voorgesteld', 'bezig' (er loopt al een stemming) of 'mislukt'.
export function stopIedereenVoorstel(world) {
  const n = world && world.coopNet; if (!n) return 'mislukt';
  if (n.role === 'client') return vraagStop(world) ? 'voorgesteld' : 'mislukt';
  if (n.role !== 'host' || !n.hub) return 'mislukt';
  if (!verbondenGasten(n).length) { stopCoopNet(world); return 'gestopt'; }
  return stemStart(world, 'stoppen', STEM_TEKST.stoppen(eigenNaam(world)), () => stopCoopNet(world), null) ? 'voorgesteld' : 'bezig';
}
export function vraagStop(world) {
  const n = world && world.coopNet;
  if (!n || n.role !== 'client' || !n.session) return false;
  try { return !!n.session.sendEvent({ k: 'stopverzoek' }); } catch (e) { return false; }
}
// genoeg spelers om te starten (de gastheer plus minstens een verbonden gast)
export function genoegSpelers(world, min = 2) {
  const n = world.coopNet;
  return !!(n && n.role === 'host' && n.hub && n.hub.roster.spelers.filter((p) => p.verbinding !== 'lost').length >= min);
}

// Samen spelen: staat er minstens één gast in de sessie, dan loopt de wereld van wie het spel opende door achter het pauzemenu, de kaart en de winkel.
// Alleen de lokale invoer staat dan stil (main.js zet input.blocked); alleen de pauze door een menu telt, geen filmpje, wachtscherm of minigame-scherm (#434).
// Ook de schermen die de wereld alleen voor jou stilzetten lopen door (#452): de afspeel-vooruit-dialoog, een snelreis, het laadscherm, de fotomodus en
// het hulpaanbod (coopgroep.js zachtePauze). Een filmpje dat iedereen ziet (world.uiHard) en het wachtscherm pauzeren wel voor iedereen.
export function coopWereldDoorloop(world, menuOpen = true) {
  if (!world || !world.paused || world.coopHold || world.coopRole !== 'host' || !genoegSpelers(world, 2)) return false;
  if (world.uiPaused && groepPauzeLokaal(world)) return true; // #1710: het filmpje is van de groep van de host; de andere groepen spelen door
  return !!((menuOpen && !world.uiPaused) || zachtAlleen(world));
}
// Pauzeert de host door een filmpje of scherm van zijn eigen groep terwijl er spelers buiten die groep zijn? Dan loopt de wereld voor hen door (alleen de eigen invoer en weergave staan stil).
export function groepPauzeLokaal(world) {
  const reg = world && world.verhaalGroepen, n = world && world.coopNet;
  if (!reg || !n || n.role !== 'host' || !n.hub) return false;
  const verbonden = [0, ...n.hub.roster.spelers.filter((p) => p.slot !== 0 && p.verbinding !== 'lost').map((p) => p.slot)];
  return !groepAllesSamen(reg, verbonden);
}

// De host geeft een ping van een gast door aan de andere gasten, met alleen de bekende velden en niet sneller dan de ping-afkoeling per afzender (review 22-11, N2).
// De eigen ontvangst van de host (handleEvent) blijft apart: een gast die de host geblokkeerd heeft, wordt door de anderen nog gewoon gezien.
export function relayPing(world, hub, slot, body) {
  const n = world.coopNet || world;
  const rp = addPing(n.pingRelay || (n.pingRelay = createPings()), { x: body.x, y: body.y, soort: body.soort, van: slot }, now(world));
  if (!rp) return false;
  for (const s of hub.roster.spelers) if (s.slot !== 0 && s.slot !== slot) hub.announce({ k: 'ping', x: body.x, y: body.y, soort: rp.soort, van: slot }, s.slot);
  return true;
}

// De lijst na een nieuwe outfit: hoogstens één keer per OUTFIT_LIJST_S naar iedereen (een gast die steeds wisselt, vult anders de wachtrij van de anderen met 2 KB per keer, review 22-11, N2).
export function outfitLijstTik(world) { const n = world.coopNet; if (n && n.role === 'host' && n.outfitOpen && now(world) - (n.outfitLijstT ?? -1e9) >= OUTFIT_LIJST_S) lijstAankondigen(world, n); }
// Valt een wijziging binnen die tijd, dan blijft ze open staan en gaat de lijst mee zodra de tijd om is (tickCoopNet), dus de laatste kleding komt altijd aan.
export const OUTFIT_LIJST_S = 1;
function lijstAankondigen(world, n) {
  const nu = now(world);
  if (nu - (n.outfitLijstT ?? -1e9) >= OUTFIT_LIJST_S) { n.outfitLijstT = nu; n.outfitOpen = false; n.hub._announceList(); } else n.outfitOpen = true;
}

// Andere kleding midden in een sessie (clothing.js): een gast meldt de nieuwe outfit-code aan de host, de host zet hem zelf in de lijst.
// Zonder sessie of zonder veranderde code gebeurt er niets. Geeft true als er iets verstuurd of gezet is.
export function stuurOutfit(world) {
  const n = world && world.coopNet;
  if (!n) return false;
  const code = localOutfitCode(), ui = localUiterlijkCode();
  const sleutel = ui ? code + '|' + ui : code; // dedup: alleen bij een echte wijziging (kleding of uiterlijk), niet elke tik
  if (n.outfitVerstuurd === sleutel) return false;
  n.outfitVerstuurd = sleutel;
  if (n.role === 'host') {
    zetAvatar(n.hub.roster, 0, { outfit: code, ...(ui ? { ui } : {}) });
    lijstAankondigen(world, n);
    return true;
  }
  try { return !!n.session.sendEvent({ k: 'outfit', o: code, ...(ui ? { u: ui } : {}) }); } catch (e) { return false; }
}
// ---- G48: je eigen figuur (Tammo, Tessa of je eigen figuur, multiplayerfigure.js)
// De keuze van dit apparaat (Pauzemenu > Spelers), '' = wie je nu speelt.
// Wie al in een sessie speelde (hostwissel: opnieuw verbinden) houdt zijn figuur; anders kreeg wie 'eigen figuur' was bij de nieuwe host de verhaalrol van zijn save.
function huidigeFiguur(world) {
  const ik = hoofdspeler(world); if (!ik) return '';
  if (ik.coopFig) return cleanFigure(ik.coopFig) || '';
  const l = world.coopFigLaatst; // net uit een sessie (hostwissel: stoppen en meteen opnieuw verbinden): niet langer dan twee minuten geleden
  return l && Math.abs((world.time || 0) - l.t) < 120 ? cleanFigure(l.fig) || '' : '';
}
function figuurInstelling() {
  try { return getSettings().onlineFiguur || ''; } catch (e) { return ''; }
}
// Zet het eigen lichaam op de figuur uit de lijst en zeg het als hij veranderde; bij aansluiten ook als je wens bezet was.
function figuurToepassen(world, opts = {}) {
  const fig = applyOwnFigure(world);
  const n = world.coopNet;
  if (!fig || opts.stil || !world.addMessage) return fig;
  if (opts.aansluiten && n && n.figWens) {
    const regel = joinNotice(n.figWens, fig, world.coopRoster || [], ownSlot(world));
    if (regel) { world.addMessage(regel, 5, { key: 'figuur' }); return fig; }
    if (fig === n.figWens) return fig; // gekregen wat je vroeg: geen extra melding bij binnenkomst
  }
  world.addMessage(fig === OWN_FIGURE ? 'Je speelt nu als je eigen figuur.' : `Je speelt nu als ${figureName(fig)}.`, 3, { key: 'figuur' });
  if (n && n.fade && !opts.aansluiten) { try { n.fade('in'); } catch (e) { devWarn('coopnet', e); } } // een korte overgang, zoals een nieuwe speler binnenkomt
  return fig;
}
// Is de eigen speler bezig met een missie of iets anders? Een gast kijkt naar zijn Meedoen-antwoord (de missie is van de gastheer).
function figuurBezig(world) {
  const n = world.coopNet;
  if (n && n.role === 'client') return { mission: !!(world.coopGroep && world.coopGroep.deelnemer), busy: false }; // coopGroep valt weg als de opdracht voorbij is
  const b = playerBusy(world);
  return { mission: b.busy && (b.why === 'mission' || b.why === 'missionPhase'), busy: b.busy && b.why !== 'mission' && b.why !== 'missionPhase' };
}
// Wissel naar een andere figuur. Zonder sessie bewaart alleen de UI de instelling; in een sessie beslist de gastheer.
// Geeft { ok, reason?, pending? }: een gast krijgt het antwoord als nieuwe spelerslijst (of figuurNee).
export function requestFigure(world, want) {
  const f = cleanFigure(want);
  if (!f) return { ok: false, reason: 'Die figuur bestaat niet.' };
  const n = world && world.coopNet;
  if (!n || n.solo || world.coopSolo) return { ok: true, local: true };
  const slot = ownSlot(world);
  const eigen = (world.coopRoster || []).find((x) => x && x.slot === slot);
  if (eigen && figureOf(eigen) === f) return { ok: true };
  const reason = figureBlock(world.coopRoster || [], slot, f, figuurBezig(world));
  if (reason) { if (world.addMessage) world.addMessage(reason, 3.5, { key: 'figuur' }); return { ok: false, reason }; }
  if (n.role === 'host') {
    const r = zetFiguur(n.hub.roster, 0, f, figuurBezig(world));
    if (r.ok && r.changed) n.hub._announceList(); // de lijst gaat naar iedereen; hub.onchange zet je eigen lichaam
    return r;
  }
  try { return { ok: !!n.session.sendEvent({ k: 'figuur', f }), pending: true }; } catch (e) { return { ok: false, reason: 'De verbinding is weg.' }; }
}

let outfitKoppeling = null;
function koppelOutfit(world) {
  if (outfitKoppeling) outfitKoppeling();
  outfitKoppeling = onLocalOutfitChange(() => stuurOutfit(world));
}

export function stopCoopNet(world) {
  const n = world.coopNet; if (!n) return;
  if (n.stem) { const f = n.stem.nee; n.stem = null; if (f) { try { f(); } catch (e) { devWarn('coopnet', e); } } } // een lopende stemming over een tijdsprong vervalt (#452)
  // mijn eigen voorstel zonder uitslag vervalt ook: anders blijft wie erop wacht (slapen, de verhaalstap thuis) voorgoed wachten
  const verzoek = world.coopVerzoek;
  if (verzoek) { world.coopVerzoek = null; if (verzoek.nee) { try { verzoek.nee(); } catch (e) { devWarn('coopnet', e); } } }
  if (n.kick) n.kick = null; // een lopende kickstemming vervalt met de sessie (ook bij een hostwissel: de nieuwe host begint zonder)
  setGate(false); // zonder samen spelen is er geen wachtkamer meer
  if (n.role === 'host') {
    ruimAlleRijdersOp(world); resetHuizenTik(world); // gasten die zelf een trein bestuurden (#1584)
    treinStop(world); // de gasten in de trein van de gastheer (conducteur en passagiers) staan weer naast de wagen (#492)
    if (world.sideJobActions && world.sideJobActions.stopGasten) world.sideJobActions.stopGasten(); // de eigen banen van de gasten stoppen met de groep (#492)
  } else if (n.role === 'client') { world.coopTrein = null; gastTreinWeg(world); } // je rijdt niet meer mee in de trein van de gastheer (#492)
  // #569: een sessie van één (Alleen spelen, solo: true) bewaart niets extra's bij het einde; het spel bewaart op zijn
  // eigen momenten. Een echte sessie verrekent hier nog een laatste keer voor host en gast (#448).
  if (n.role === 'host') { try { farmWageHook.payOpen(world, null); } catch (e) { devWarn('coopnet', e); } } // de halve stroken van de gasten, vóór het afscheid (G11)
  else if (n.role === 'client') boerOpenZelf(world); // de gastheer viel weg of wij gaan: het open stuk akkerloon is van ons (G11)
  if (!isKoploos(n) && !n.solo) verrekenEinde(world);
  if (world.coopCutBezig != null) cutGastStop(world, null, true); // een scène van de gastheer stopt met het samen spelen
  if (n.role === 'host') bezorgAllesWeg(world, (s) => bestuurLos(world, s)); // de eigen voertuigen van de gasten gaan mee terug (#449)
  if (n.role === 'host') { try { n.hub.announce({ k: 'weg', reden: 'spel gestopt' }); n.hub.closeAll(); } catch (e) { devWarn('coopnet', e); } } else { try { if (n.session.status !== 'geweigerd' && n.session.status !== 'verbroken') n.session.leave(); } catch (e) { devWarn('coopnet', e); } }
  world.coopNet = null;
  const wissel = world.coopWissel; // een hostwissel stopt de oude sessie maar de groep speelt door: dan nog geen overzicht en de avond blijft staan
  if (!n.solo && !(wissel && (wissel.overname || wissel.nieuw || wissel.val || wissel.verbindt))) { try { toonAvond(world); } catch (e) { devWarn('coopnet', e); } } // het avondoverzicht van deze sessie (#1690); een sessie van één heeft er geen
  world.coopVoorspel = null; world.coopEigenInvoer = null; wisVoertuigVoorspelling(world); // #1697
  wisInbraak(world); // de open woningen van deze sessie vallen weg: een gast neemt ze niet mee naar zijn eigen spel (audit 13-12)
  convoyReset(world); // een konvooi bestaat alleen in een sessie; elke betaling is per sleutel geboekt, dus niets gaat verloren (#1576)
  wedReset(world);
  farmReset(world);
  handelReset(world); // wat nog gereserveerd was komt terug bij de verkoper (#1380)
  crewReset(world); // een gezelschap bestaat alleen in een sessie; alles is per gebeurtenis geboekt, dus niemand verliest iets (#1380)
  try { clubStop(world); } catch (e) { devWarn('coopnet', e); }
  try { stopBezitNet(world); } catch (e) { devWarn('coopnet', e); } // buiten een sessie is er geen claim: de palen van medespelers verdwijnen en alles is weer te koop (review 22-11, B4)
  if (outfitKoppeling) { outfitKoppeling(); outfitKoppeling = null; }
  if (n.role === 'client' && (duelLokaal(world) || eigenWagen(world))) { try { world.postgameActions && world.postgameActions.stop && world.postgameActions.stop(); } catch (e) { devWarn('coopnet', e); } wisLokaalDuel(world); wisEigenWagen(world); } // (de snackwagen van de Fjord stopt ook, #1564) een duel van Jelle op zijn eigen scherm stopt met de sessie: zijn boot of brommer weg, zijn lichaam terug (golf2 p22b)
  zetEigenVoertuigenTerug(world, n); // de eigen voertuigen van de gast komen terug (ook na een overdracht: de volgende startHost of startClient ziet de eigen lijst)
  if (n.role === 'client') gastResetAlles(world, (naam, e) => devWarn('coopnet', e)); // vliegles, vluchtdienst, kadedienst en Hogelandrit van de gast stoppen zonder host (audit B1)
  if (n.role === 'client') { wedGastReset(world); bijbaanGastReset(world); heistGastTik(world, 0, null); world.coopHeistRol = null; world.coopHeistGast = null; } // een race tegen elkaar op zijn scherm houdt op (#443); de rolstap van de inbraak ook (#438)
  if (n.role === 'client') gastVerhaalHerlaad(world); // een meegesprongen verhaal staat ook in het lopende spel, anders overschrijft de volgende save het (#429)
  if (n.role === 'client' && n.stash) {
    const s = n.stash, p = world.player;
    p.x = s.x; p.y = s.y; p.angle = s.angle; if (p.vx !== undefined) { p.vx = 0; p.vy = 0; }
    world.wanted = s.wanted;
    p.character = s.character; p.coopChar = s.coopChar;
    // het boek met zijn beloningen blijft (#429): het geld staat in zijn save, dus de ids die erbij horen blijven erbij
    // (een opnieuw gestuurd bericht na een herstart of een nieuwe verbinding geeft daardoor niets dubbel)
    world.coopVerdiend = 0; // het geld zit al in world.money en gaat met de gewone save mee; bleef dit staan, dan kwam het bij een volgende sessie nogmaals in de save
    if (world.companion && s.companion) { world.companion.x = s.companion.x; world.companion.y = s.companion.y; world.companion.character = s.companion.character; }
    if (world.coop) world.coop.prevLocal = s.prevLocal;
    if (n.fade && n.joined) n.fade('uit');
  }
  zetKetenSleutel(world, null); // #523: de keten gaat terug naar de eigen wereld; de volgende sessie erft niets
  { const ik = hoofdspeler(world); if (ik) { if (ik.coopFig) world.coopFigLaatst = { fig: ik.coopFig, t: world.time || 0 }; ik.coopFig = null; } } // G48: buiten een sessie is er geen figuurkeuze; het lichaam blijft de verhaalrol
  endCoop(world);
  world.coopRole = null; // eigen save mag weer (gast: met zijn eigen voortgang)
}

// de overdracht (coophostwisselnet.js) gebruikt deze functies zonder coopnet.js zelf te importeren
zetCoopNet({ addGuest, stopCoopNet, startHost, startClient, canJoin });






