# Bijbel-conformiteit 29-11: is alles gebouwd zoals de bijbel en de specs zeggen (buiten de verhaalscènes)?

Vraag van de eigenaar: "Hadden we alle voertuigen weer in de game? Zoals de wervelwind e.d." en "En is alles al conform de bijbel gebouwd?"
Dit is een audit uit code, data en tests (branch `bijbel-audit-29-11`, vanaf origin/main 8e7410701). **Er is niets gespeeld, niets in beeld gezien en niets in Chrome of Electron gedraaid;
`game/world` ontbreekt in de worktree, dus alles over plekken op de kaart komt uit de brondata (`game/*.json`) en de code, niet uit de gebouwde wereld.**
Verhaalscènes, personages en props staan in [VERHAAL-GATEN-29-11.md](<VERHAAL-GATEN-29-11.md>) en worden hier niet herhaald; voertuigdetail in
[VOERTUIGEN-AUDIT-29-11.md](<VOERTUIGEN-AUDIT-29-11.md>) (de tabel met alle 55 winkelvoertuigen staat daar en is door de test gehaald).

## Antwoord: zijn alle voertuigen er weer?

**Ja, wat ooit een voertuig was, is er nog.** Gecontroleerd op drie manieren:

1. **Winkelsleutels door de geschiedenis.** `VEHICLE_STOCK` (de bewaarbare voertuigen) heeft sinds de eerste versie (25-9, 8 sleutels) alleen sleutels erbij gekregen; geen enkele is ooit verwijderd.
   Op de tags v0.41.0, v0.50.0, v0.56.0, v0.60.0 en v0.66.0 is de sleutellijst identiek aan nu (55). De Wervelwind (`wervelwind`, model `sport`, €2.400 bij Ome Harm) en de Raket (`raket`, €3.200) staan er al sinds 20-10.
2. **Modellen.** De gebouwde modellen (`CAR_M`-namen: ambulance, bus, cashvan, foodtruck, hatch, midibus, police, quad, sedan, sport, suv, taxi, tractor, trekkerlimo, truck, van, wagon) zijn op tag 0.55.0 en nu dezelfde lijst. De rest (fiets, scooter, motor, boot, heli, vliegtuig, machines) staat in het register.
3. **De test.** `scripts/vehicles_complete_test.mjs` is groen (938 controles, 55 winkelvoertuigen, 30 families), en `save_migration_test` (1305 controles) en `compat_saves_test` (74) ook.

Wat de speler als "weg" ervaart zat dus niet in code, maar in de route ernaartoe (garage toont alleen ontdekte voertuigen, dealerbalie van een landdealer, trekker huren): zie VOERTUIGEN-AUDIT en VOERTUIGEN-KOOP-29-11.
Dat is gerepareerd door andere agents. Of die routes nu in beeld werken is **niet gezien**.

### Tabel: wat de bijbel en de oudere documenten noemen, tegenover de code

| Naam of soort | Bron | In code | In winkel of missie | Verdwenen sinds |
|---|---|---|---|---|
| Wadden Wervelwind (sportwagen) | VOERTUIGEN-AUDIT-29-11, shopdata | ja (`sport`) | ja, €2.400 bij Ome Harm | niet verdwenen |
| Eemshaven Raket | idem | ja (`sport`) | ja, €3.200 bij Ome Harm | niet verdwenen (alleen onzichtbaar in garage tot 29-11) |
| Alle 55 winkelsleutels (auto's, 2-wielers, 11 boten, heli) | shopdata | ja | ja (koop of vrijspelen) | geen |
| Snackwagen (Tam & Tes) | bijbel 01 en 02 (H15, F2) | ja (`fjordfrituur`, model `foodtruck`) | vrijspelen: M26 Het Ontzet | niet verdwenen; label was `snackwagen`, nu "Snackwagen Tam & Tes" (gerepareerd) |
| Terpstra Trekker-limo | M23 | ja | vrijspelen M23 | regel wees naar gepensioneerde missie (gerepareerd 29-11) |
| Trekker "Stuurse Henk" (kopen en huren) | VOERTUIGEN-KOOP-29-11 | ja | €1.500, huur €25 per speldag | nee |
| Maaidorser Korenwolf, Laadkabouter | bijbel 02 (boer, "twee machinemodellen") | ja (`machines.js`) | boerderij-menu, niet de voertuigwinkel | nee |
| Binnenvaartschepen spits en kempenaar, zeeschepen (vracht, container, tanker, nieuw) | bijbel 02 par. 4, audit vervoer-water-lucht | ja (`boattypes.js`) | banen en verkeer, **niet te koop** | nee |
| Rondvaartboot Stadjer, zeilboot, sloep, kano, kajak, waterfiets, politieboot | bijbel 02 (rondvaart), shopdata | ja | ja | nee |
| Helikopter Wieken Wubbo | bijbel (lucht), shopdata | ja | €5.500 bij Rotor Roelf | nee |
| Vliegtuig (Kist Kees) | bijbel (lucht), audit 28-11 | ja (`plane`, attractie) | rondvlucht, geen bezit | nee (ontwerpkeuze) |
| Ballon | bijbel 02 (lucht), audit vervoer-water-lucht | ja (`balloonride.js`, `vehicle_balloon.js`) | meevaren, **niet bestuurbaar, niet in het register** | nee; bestuurbare ballon is plan L3b |
| Trein (Noorderspoor), Streekbus Hunzedal, Stadsbus lijn 3 | bijbel 02 par. 3 | ja | openbaar vervoer en bijbanen | nee |
| Kart, politiepaard | register | ja | kartbaan, dier | nee |
| **Jetpack, raketvoertuig** | gevraagd door tester Maurits | **nee** | nee | nooit in de repo (geen commit met die naam); de bijbel noemt ze niet |
| Pickup, brandweerwagen, takelwagen, watertaxi, kleine sleepboot, visserskotter, kanaalpont, toermotor, enduro, bakbrommer, kiepwagen, hooiwagen, mesttank, oplegger voor boeren | upgradeplan VOERTUIGEN-AUDIT-28-11 (punten 6 tot 11) | **nee** | nee | nooit gebouwd: het zijn plannen, geen verdwenen voertuigen |
| Eigen schip, vloot, rederij (W7), eigen vervoersbedrijf met wagenpark (V4) | bijbel 02 par. 3 en 4, audit vervoer-water-lucht | nee | nee | plan, nog niet gebouwd |

**Eerlijk gezegd:** een kleine afwijking is dat een speler wel een binnenvaartschip of zeeschip als baan kan sturen maar niet kan bezitten, terwijl de bijbel (par. 4, "Eigen schip, vloot, rederij") dat als eindpunt van de waterlijn noemt. Dat is een bouwtaak, geen verdwijning.

## Wat gerepareerd is (klein en veilig)

| Wat | Bestand | Test |
|---|---|---|
| De snackwagen heette in de garage en winkel kleinletter "snackwagen"; de bijbel en de verhaalstappen noemen hem Tam & Tes (`c4ebd2f22`). Label nu "Snackwagen Tam & Tes". De sleutel `fjordfrituur` blijft staan (saves), alleen de weergegeven naam verandert. | `game/js/shopdata.js` | `vehicles_complete_test` 938/938, `save_migration_test` 1305/1305, `compat_saves_test` 74/74 |

Er is bewust niets anders aangepast: er bleek geen voertuig uit register of winkel verdwenen (zie boven), en wereldgegevens (markers) zijn zonder gebouwde wereld niet te toetsen of te repareren.

## (2) Wereld en plekken

Methode: elke plaats en elk bedrijf uit bijbel 03 (vier gebieden) en 01 tegen `game/*.json` (grenzen, borderplaces, facilities, stad, streekplekken, echteplekken, landmarkkits, shopplaces, vliegplekken, waterplekken) en de code.

| Plek of bedrijf | Stand | Ernst | Kosten | Aanpak |
|---|---|---|---|---|
| Kustplaatsen (Zoutkamp, Lauwersoog, Pieterburen, Warffum, Usquert, Eemshaven, Uithuizen, Termunten) | in grenzen-, facilities- en borderplaces-data en in code (20 tot 100 bestanden elk) | conform | | |
| Hogeland en Veenkoloniën (Winsum, Baflo, Bedum, Veendam, Stadskanaal, Musselkanaal, Winschoten, Ter Apel) | idem | conform | | |
| Westerkwartier (Leek, Zuidhorn, Grijpskerk, Marum, Niekerk, Roden, Peize, Glimmen, Noordlaren, Eelde, Kardinge) | in data en code | conform (alleen als data) | | |
| Stad (Euroborg, Martinitoren, Noorderplantsoen, Oosterhaven, Hoendiep, Ebbingekwartier, Zuiderdiep, Hoofdstation, Oosterparkwijk, Noorderhaven) | in `stad.json`, facilities en code | conform | | |
| Winkelketens (Ome Harm, Trap & Toeter, Bootje Huren, Rotor Roelf, Knal & Kolder, Spuit & Klaar, Pang & Zo, Pand & Poen, Stoer & Stads, Knip & Kuif, Rook & Geluk, Nait Duur, EIKEA) | in `shopdata.js` en `shopplaces.json` | conform | | |
| Wiebelwerk | kantoor, interieur, gevel, props en missies in 25 modules (o.a. `office3d.js`, `interiorkinds.js`, `storyfacades.js`) | conform | | |
| Zeldenrust | vast perceel (`percelen.js`), boerderijmodules, herkenningspunt; `landmarkkits.json` kent een echte molen Zeldenrust bij Warffum op ca. (5122, -12681) | conform; of de hoeve op die plek staat is op de kaart niet gezien | | `regie_plekken_test` met junction naar de wereld |
| De Hoekers (dorpsclub in Warffum) | `footballstory.js` en `voetbalparken.js` (`localClubName`) | conform in code; of het veld in `voetbalvelden.json` bij Warffum staat niet gecontroleerd | | idem |
| **Huize Waddenzicht** (verzorgingshuis in Warffum, Oom Hindrik) | alleen als tekst en dossiernotitie (`percelen.js`, `storysteps.js`, `characterdossiers_minor.js`, `voetbalplayers.js`); **geen plek, marker, gevel of interieur in de data** | speler merkt het zodra hij het bezoekt (de bijbel belooft "een kamer in het verzorgingshuis" na H4) | S | een herkenningspunt en een bezoekbare kamer als plekdata bij Warffum (zelfde route als `herkenningspunten.js`), in overleg met de agent van verhaal-wadden |
| **Delfstof Noord** | alleen in `stad.json` (als gezondheids- of bedrijfsnaam) en `footballscene.js`; geen eigen kantoor of gevel | cosmetisch | S | een gevelbord op een bestaand pand (gevelborden werken via `facilities.js`) |
| **Tam & Tes** | wagen draagt de naam (`vehicle_foodtruck.js`); standplaats alleen via bezit en verhaal | conform | | |
| **De Noorderlichters** | in code (`footballstory.js`, `fansjaal.js`) als verzonnen topclub zonder voorvoegsel; de bijbel en het eigenaarsbesluit van 28-11 (voetbalaudit) noemen "SC Noorderlicht". Dat staat nergens in de code (0 treffers) | afwijking van de bijbel, bewust door ADR 0043 | S | besluit vastleggen: bijbel bijwerken naar De Noorderlichters (ADR wint) |
| **Gieten, Zuidlaardermeer, Paterswolde** | alleen als plaatsnaam in 1 tot 2 databestanden; bijbel 03 geeft ze een rol (zwemplas, picknickterras, ballonstart) zonder inhoud in code | cosmetisch | M | bijbaan of herkenningspunt per plek (bijv. zwemplas); hoort bij gebiedswerk fase 4 |
| **Vogelkijkhut, tuincentrum van Leek ("het grote geheim"), reddingspost, visafslag** | vogelkijkhut 5 en tuincentrum 3 bestanden, zonder plek of interieur (tuincentrum alleen kleding en krant); reddingspost en visafslag bestaan in verhaaltekst en regie | cosmetisch | S tot M per plek | idem, alleen als de scène het vraagt |
| Pannenkoekenschip, Het Loket | in code en bijbanen (16 en 104 bestanden) | conform | | |

Niet gecontroleerd: of elk van deze plekken op de gebouwde kaart een marker heeft, dat de ingang open gaat en dat het interieur klopt. Dat vraagt `regie_plekken_test`, `regie_plekken_wereld.mjs` en een beeldrun met de wereld (zie ook gat 14 in VERHAAL-GATEN).

## (3) Loopbanen, bijbanen en economie

Bijbel 02: boer, voetbal, vervoer (taxi, bus, trein), water, snackwagen en horeca, lucht. In code: `loopbaan.js` heeft 19 vakken (Spoor, Bus, Taxi, Bezorging, Vrachtwagen, Water, Lucht, Handhaving, Kantoor, Podium, Horeca, Kermis, Landbouw, Klussen, Padel, Golf, Vissen, Racen, Buiten); voetbal heeft een eigen loopbaan (`footballstory.js`, `footballrank.js`, `voetbalclubs.js`, `voetbaltransfers.js`, `voetbalsamen.js`, `voetbalclub_bezit.js`).

| Onderdeel | Stand | Ernst | Kosten | Aanpak |
|---|---|---|---|---|
| Alle zes bijbelloopbanen bestaan als systeem | conform | | | |
| Rangmomenten (registers in `airstory.js`, `boatcareer.js`, `boerrang.js`, `farmrankscenes.js`, `footballrank.js`, `snackrankscenes.js`, `vervoer.js`) | acht vakken hebben ze (bus, taxi, trein, lucht, water, landbouw, horeca, voetbal); **12 van 19 vakken niet**: vracht, bezorg, handhaving, kantoor, podium, kermis, klus, padel, golf, hengelen, race, buiten | speler merkt het bij vracht, bezorging, handhaving, kantoor, podium (de bijbel plaatst die in de stad); de rest is bijbaan en mag | M per vak | vijf talk-momenten per vak met `registerRankMoment` en een teltest (zie VERHAAL-GATEN gat 10); bestanden van `loopbaan*`, `career_*` horen een andere agent |
| **Bedrijfsmomenten in de loopbaankeuze** (eerste bedrijf of boerderij openen of kopen biedt de keuzekaart "verder, dieper, later") | alleen als ontwerp in `LOOPBAAN-TRIGGER-RAPPORT-29-11.md`; een zoekopdracht op "bedrijfsmoment" geeft in de code 0 treffers | speler merkt het (de keuze komt niet bij bezit) | S tot M | een haak in `career_choice_data.js` bij `bezit`-gebeurtenissen; hoort bij agent loopbaan-keuze |
| Loopbaanstappen achter de keuze (70 stappen, ca. 22,7 uur) | bewust (docs/LOOPBAAN-KEUZE.md) | mogelijke oorzaak van "ik mis veel" | n.v.t. | niet aanraken |
| Eigen schip, vloot, rederij; vervoersbedrijf; zware machines (bijbel B6) | machines.js heeft twee modellen (maaidorser, laadmachine); schepen en wagenpark niet bezitbaar | voelbaar in de eindeloze modus | L | zie `audits/vervoer-water-lucht.md` W7, V4 en `boer-snackwagen.md` B6 |
| Bestuurbare ballon (L3b) | ballon is meevaren | voelbaar | M | niet in register: buiten de scope van deze audit (`vehicle_balloon.js` zegt zelf dat hij nog niet in `vehicle.js` hangt) |
| Geldcurve | `computeMoneyTimeline` bestaat; of de curve bij 40 uur klopt is niet gemeten | onbekend | S | `speelduur-ijking-29-11` is de agent daarvoor |
| Wapens, kleding, dieren, weer | weer: zes typen zonder sneeuw of ijs, dag van 24 minuten: spec en code gelijk (`weatherstate.js:18`, `daynight.js:14`); gewassen: vijf in code (spec noemt "Uien ontbreekt" in `docs/BOERDERIJ.md`, doc loopt achter, zie spec-open-punt #473); wapens en kleding alleen op bestaan getoetst | cosmetisch | S | docs bijwerken; niet in beeld bekeken |

## (4) Systemen uit de ontwerpspecs

Methode: elk beloofd systeem uit `multiplayer.md` en `mechanica.md` als bestand opgezocht.

| Systeem | Spec | Aanwezig | Opmerking |
|---|---|---|---|
| Samen spelen als standaard, sessie van één, bootorde | multiplayer.md | `coopsolo.js`, `sessionboot.js`, `sessiekeuze.js`, `lobby.js` | conform |
| Serverlijst opt-in, besloten standaard | multiplayer.md | `lobby.js`, `samenhub.js` | in code aanwezig; het gedrag op meerdere computers over internet is nog nooit bekeken (spec open punt 4) |
| Passive mode (iedereen begint passief, 10 s afkoel) | multiplayer.md | `cooppvp.js` (26 treffers), `coopnet.js` | conform in code |
| PvP en arena (2 tot 8 spelers, 2,5 minuut) | multiplayer.md | `pvparena.js`, `cooppvp.js`, `arenalive.js`, `multiplayerpvpwereld.js` | gastenkant van de arena staat als open in de spec |
| Overdracht en host-wissel (#439) | multiplayer.md | `coophostwissel*.js`, `simhandover.js` | opdrachtstand gaat nog niet mee bij overdracht (#452, spec open punt 2) |
| Spelers verwijderen (kicken) | multiplayer.md | `coopnet.js`, `coopscene.js`, `coopworld.js` | aanwezig |
| Snelle zinnen en doel delen, opt-in (#1159) | multiplayer.md | `multiplayerphrases.js`, `multiplayergoal.js`, `storymultiplayer.js` | conform; vrije tekst- en voicechat (#451) bestaan niet, zoals de spec zegt |
| Kentekens en autotuning | mechanica.md (epic #1155) | `vehiclelook.js`, `vehiclelook3d.js`, `vehiclelookstore.js`, `tuningworld.js`, `tuningtraffic.js`, `tuningdraft.js` | conform; geen echte kentekens (audit 28-11 punt 18) |
| Bezit en snackwagen (epic #1095) | mechanica.md | `bezit.js`, `bezitcoop.js`, `bezitnet.js`, `snackvan.js`, `rival.js`, `unlockgate.js` | conform in code |
| Bloed in PvP | multiplayer.md zegt "mag, maar nog niet getekend"; mechanica.md zegt dat het achter de instelling "Geweld en bloed tonen" staat (ADR 0057) | n.v.t. | **de twee specs spreken elkaar tegen**; S, bepaal welke geldt en pas de andere aan |

`node scripts/spec_check.mjs` keurt de verwijzingen en tellers in de standaarden en gaf: 76 verwijzingen en 24 tellers gecontroleerd, 0 fouten.

## (5) Stijl en taal

Gecontroleerd op wat mechanisch kon: het weer kent geen winter (constitutie 3), shopnamen en winkelketens zijn verzonnen (constitutie 2; "EIKEA", "Ome Harm", "Trap & Toeter"), er staan geen echte kentekens (`vehiclelook.js` heeft een verbodslijst). De regel- en designcontrole (`rules_audit`) draait op de diff. Niet gecontroleerd: DESIGN_SYSTEM in beeld, en de hele speltekst op Nederlands; daar zijn `text_audit` en `voice_coverage` voor, die de coordinator draait.

## Top 10 afwijkingen van de bijbel buiten het verhaal

| # | Afwijking | Ernst | Kosten |
|---|---|---|---|
| 1 | 12 van 19 vakken hebben geen rangmomenten (vooral vracht, bezorging, handhaving, kantoor, podium) | speler merkt het | M per vak |
| 2 | Bedrijfsmomenten zijn niet aan de loopbaankeuze gekoppeld | speler merkt het | S tot M |
| 3 | Eigen schip, vloot, rederij, vervoersbedrijf en zware machines zijn niet bezitbaar (de bijbel noemt ze eindpunt) | voelbaar | L |
| 4 | Huize Waddenzicht heeft geen plek, marker of kamer, terwijl H4 er een kamer belooft | voelbaar | S |
| 5 | Plekken met een rol in bijbel 03 maar zonder eigen inhoud: Gieten en het Zuidlaardermeer, Paterswolde, vogelkijkhut, tuincentrum Leek, Delfstof Noord als gevel | cosmetisch | M |
| 6 | Ballon alleen meevaren en niet in het voertuigregister; geen bestuurbare ballon | voelbaar | M |
| 7 | Upgradeplan voertuigen (pickup, brandweer, takelwagen, watertaxi, sleepboot, kotter, toermotor, enduro, bakbrommer, trailers) niet gebouwd | cosmetisch | L |
| 8 | De naam van de topclub: bijbel zegt SC Noorderlicht, code De Noorderlichters (ADR 0043) | cosmetisch | S (alleen besluit) |
| 9 | Specs tegenstrijdig over bloed in PvP (multiplayer.md tegenover mechanica.md) | cosmetisch | S |
| 10 | Dubbele vervoerdernaam: Noorderspoor (trein, ook bus) tegenover Streekbus Hunzedal (bus) en Stadsbus lijn 3 | cosmetisch | S |

Gerepareerd in deze ronde: de weergavenaam van de snackwagen (Tam & Tes).

## Raakvlakken met lopende agents

- `shopdata.js` en de register- en garagebestanden: geen van de worktrees triage-voertuigen, voertuigen-compleet, voertuig-kleur of fatbikes heeft ze in zijn diff of werkboom (gecontroleerd); wel zit de triage-voertuigen-agent in dezelfde keten (fietsclaim, #1018).
- Rangmomenten en bedrijfsmomenten: `loopbaan-keuze-29-11`, `loopbaan-trigger-29-11`, `loopbaan-ketens-29-11`, `u40-loopbanen-29-11`.
- Huize Waddenzicht en andere plekken: `verhaal-wadden-29-11`, `verhaal-hogeland-29-11`, `qa-wereld-29-11`.
- Niet aangeraakt: controller-menu, bijna-kus, wegen-dicht, wiebelwerk-brug, stemmeting, fietswielen, beeld-QA.

## Samen spelen

De snackwagennaam is alleen een weergavenaam: de sleutel `fjordfrituur`, de save en het gastbericht (modelnaam `foodtruck`) veranderen niet. Een gast ziet dezelfde naam in zijn eigen garage; niets gaat over het net.

## Wat niet is gezien of getest

Niets in beeld of gehoord. Geen gebouwde wereld (markers, interieurs en dealers op de kaart niet gecontroleerd). De tests die de wereld nodig hebben (`regie_plekken_test`, `garage_kopen_test`, `heli_spots_world_test`) zijn hier niet gedraaid. Lijsten van plekken komen uit tekstzoeken in de brondata: een plek die onder een andere schrijfwijze staat, kan ten onrechte "ontbreekt" krijgen. Rangmoment-aantallen komen uit VERHAAL-GATEN en uit zoeken op `registerRankMoment`, niet uit een run van het register.
