# Kwaliteitsronde 0.70: Reizen (#1460)

Pakket: meerijden met de bus en live bussen, treinreizen, reisscènes, boot varen en zeilen (met sluizen en beweegbare bruggen), helikopter, vliegtuig en luchtverkeersleiding, luchtballon, kaart/GPS/route, snelreizen.
Branch `au-reizen-09-12` (vanaf origin/main `5caaeda3f`), 09-12.

**Hoe bekeken.**
- **Code:** per systeem gelezen, met bewijs per bestand:regel.
- **Pure tests:** ongeveer 90 tests gedraaid, allemaal groen. Een paar tests slaan zichzelf over, want zonder provinciewereld hebben ze geen data: `treinrit_stations`, `reisaudit`, `safehuisplek`, `route_markt_start`, `road_route`, `route_quality` en `route_gebouw_audit`.
- **Echt spel (Electron):**
  - Opzet: eigen stage van deze branch (`desktop/build/stage2`) met de wereld van `doorspeel-28-11`. Die wereld heeft index 22-11; een nieuwere wereld was op dat moment niet heel. Verder een eigen slot, een wegwerpprofiel en `--stil`.
  - Meetscript: het nieuwe `scripts/qa/tester_reizen.page.js` (via `node scripts/qa/tester_bugs.mjs --check=reizen`). Het meet de boot aan de jachthaven en M19 na de rit.
  - Alleen de boot en M19 zijn in het spel gezien. Alle andere systemen zijn **nog niet bekeken (alleen code/test)**.

De cijfers lopen van 1 (slecht) tot 5 (af) en gelden ná de fixes in deze branch.

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|
| Meerijden met de bus, live bussen (`busride`, `busboard`, `livebussen`, `bushalte`) | 2 | 3 | 3 | 2 | 2 | 3 | POLISH |
| Treinreizen (`stationtravel`, `trainride`, `trainservice`) | 4 | 4 | 3 | 3 | 3 | 3 | POLISH |
| Reisscènes (`reiskeuze`, `reisrit`, `reisrit3d`, `meerijden`) | 4 | 4 | 3 | 3 | 3 | 2 | POLISH |
| Boot varen (`vehicle.js` drivePlayerBoat, `vehicle_boat`, `marinas`, `activities` vaardienst) | 3 | 2 | 3 | 3 | 4 | 4 | POLISH |
| Zeilen (`zeilvaren`, `zeilrules`, `windmini`, regatta) | 3 | 3 | 3 | 2 | 3 | 3 | POLISH |
| Sluizen en beweegbare bruggen (`sluizen`, `movablebridges`) | 3 | 4 | 4 | 1 | 4 | 3 | AF |
| Helikopter (`heliflight`, `helictl`, helirun) | 4 | 4 | 4 | 3 | 4 | 2 | POLISH |
| Vliegtuig en luchtverkeersleiding (`planeflight`, `planecontrol`, `arcadeplane`, `atc`) | 3 | 3 | 4 | 3 | 3 | 2 | POLISH |
| Luchtballon (`balloonflight`, `balloonride`, `vehicle_balloon`) | 2 | 3 | 2 | 2 | 3 | 1 | HALF |
| Kaart, GPS en route (`mapview`, `routing`, `hudgps`, `routeribbon`) | 4 | 4 | 3 | 4 | 5 | 3 | POLISH |
| Snelreizen (`kaartteleport`, `safehuizen` anker) | 2 | 4 | 3 | 1 | 3 | 4 | HALF |

**Telling:** AF 1, POLISH 8, HALF 2, KAPOT 0.

**Het grote beeld.** Reizen is breed, en de techniek is goed en getest:
- de taxi en de bus rijden als echte 3D-rit;
- er zijn sluizen met een volledige cyclus en bruggen die opengaan;
- er is een torenverkeersleiding met verzonnen stemmen;
- de route is per vervoermiddel.

Het voelt nog niet af, om drie redenen:
- **Snelreizen ondermijnt de rest.** Shift-klik op de kaart teleporteert gratis en overal heen (`settings.js:53`, `mapShiftTeleport: true` standaard). Daarmee zijn kaartjes, taxi en bus zinloos als keuze.
- **Twee vervoersvormen zijn nog half.** Het treinkaartje bij de automaat is nog steeds een geknipte film en geen rit (#926). De ballon is een goed model met te weinig spel eromheen.
- **Kleine botsingen in de bediening.** E is tegelijk instappen en "rondvaart starten" aan elke jachthaven. In het vliegtuig is E zowel roer als uitstappen.

## De twee mogelijke softlocks uit de scorekaarten

### M19 eindigt met de speler in de treincabine: gerepareerd

Oorzaak:
- Werd de rit-stap van M19 anders afgerond dan door zelf uit te stappen, dan bleef `world.trainDriving` staan. De speler zat dan verstopt in de cabine.
- Anders afronden kan op vier manieren: het vangnet (`objective`/gedwongen afronding), een mislukte rit ("de trein reed door het perron"), een afbreken, of een sprong naar een andere stap.
- `syncRider` zet de speler elk beeld terug in de cabine, en daarom deden de teleport en de sprong van de bot niets.

Fix (commits `15188b491`, `011297f6d`):
- `stagerit.js leaveRit`: de speler stapt uit naast de kop (`quitTrainDrive(world, true)`). Dat gebeurt bij een geslaagde of mislukte rit en bij `complete()` van een rit-stap (`missions.js`).
- `endInFailure` doet hetzelfde voor elke afgebroken of mislukte rit.
- `storyjump.js` heeft een nieuwe stap `quitTrain`, zodat een sprong uit een treinrit die rit stopt.

Bewijs:
- In het spel (`r4`): in de cabine van de museumtrein gestapt en de stap afgerond. Daarna gold `trainDriving: false`, stond de speler 4,5 m van de kop en kwam "Stoom geklaard! +€800" (beeld `03`).
- Tests: `storyjump_test` 49/49 (nieuw: `quitTrain`), `akte4_test` 196/196, `akte34_beats`, `bigmoment` en `akte45_aaa` groen.

### De speedboot in de ligplaats "komt niet weg en laat je niet uitstappen": geen softlock, wel een echte bug

Het spel (`r1`):
- **Instappen met E start de rondvaart.** Wie naast een eigen boot bij een jachthaven E drukt, stapt in en start daarmee de Rondvaart. De HUD toont "RONDVAART · halte op het water" (beeld `01`).
- **Oorzaak:** `activities.js` VAARDIENST geldt voor *elke* boot (`inVoertuig: v.isBoat`, regel 374) binnen 200 m van een jachthaven. `tryActivityInteract` vangt E af vóór het gewone in- en uitstappen (`activities.js:275-290`, de volgorde in `main.js`).
- **In de boot werkt E net zo.** De eerste E start de rondvaart in plaats van uit te stappen. De volgende E stapt uit en stopt de dienst ("Dienst gestopt").
- Bij de scorekaart voertuigen zat de speler daarom na één Y nog in de boot.
- **Lage snelheid:** de 3,5 m/s na 4 s gas is de smalle haven (`openWater` 0). Met kade-stuiters van `keepBoatOffShore` (`util.js:166`) houdt de dienst de snelheid laag.
- **Uitstappen:** varend, of ver van de kant, kom je in het water. Er is "Eruit klimmen" met Spatie (beeld `02`), dus er is een uitweg.

Niet gerepareerd: wat E aan een jachthaven moet doen is een ontwerpkeuze, zie taak B1.

## Gerepareerd in deze branch (klein)

- **M19:** de speler blijft niet in de cabine na de rit; een mislukte rit of een sprong laat de speler ook los (zie boven).
- **Zeilboot uit de winkel** (`boattypes.js`, `zeil: true`):
  - Hij speelde motorgeluid bij in- en uitstappen en een motorbrom. Oorzaak: `player.js:1309` en `audio/water.js:23` keken alleen naar `sail`, de vlag van het skûtsje.
  - Hij kreeg motor-upgrades in de werf (`shops.js:187`).
  - Nu tellen beide vlaggen. Test erbij in `audio_water_test` (22/22).
- **Luchtverkeersleiding:** de hoogte van de ballon werd twee keer met de grond verrekend. De toren dacht daardoor dat je op hoge grond lager vloog (`atccontext.js:41`). `atc_test` 11577/11577.
- **Heli-status:** een heli op gewone grond die nog schuift, toonde "Geland op een dak". Nu toont hij de echte reden ("Eerst stilstaan") (`heliflight.js:618`).
- **Vliegtuig:** E is in de lucht het roer (`planecontrol.js:36`). Elke roertik gaf de melding "Eerst landen op de baan". Die melding is weg; uitstappen blijft geblokkeerd tot je stilstaat (`player.js:908`).
- **`scripts/qa/taxirit_beeld.page.js`:** het script sloeg de intro-montage nu echt over (`skipCinematic`). Daarvoor viel het terug op de oude scène, en zo mat het #926 niet.
- **Nieuw meetscript `scripts/qa/tester_reizen.page.js`** voor de boot aan de jachthaven en M19 na de rit.

## Taken per systeem (POLISH en HALF)

### Meerijden met de bus, live bussen (POLISH)
- B-bus1: aan een halte kun je niet "meerijden met de volgende bus". Je kunt alleen een dienst rijden (`bushalte.js:182-190`). De tekst "Pak een bus die hier niet komt" (`bushalte.js:180`) belooft iets dat er niet is. Voeg meerijden aan de halte toe, of pas de tekst aan. S tot M, nieuw.
- B-bus2: geen deurgeluid bij haltes. `regie.deurPlek` wordt nergens gezet, dus `reisrit3d.js:400` loopt nooit. S, nieuw.
- B-bus3: "C of Y" staat hard in de HUD-tekst (`reisrit3d.js:308`) en hoort een toetsteken te zijn. S.

### Treinreizen (POLISH)
- T1: #926, deels opgelost. In het spel gezien (`taxirit_beeld`, run `tr1`): de taxi naar Winsum en de trein naar Delfzijl via "Reis erheen" op de kaart. Beide zijn een **echte 3D-rit**, niet de oude scène: 35 s, cabinebeeld, vertrekbord op het aankomstperron (beelden `04`, `05`). De aankomst lag 401 m van het doel, want je stapt uit op het station. Beeldtijd gemiddeld 57 tot 62 ms, maar er draaiden andere Electrons tegelijk, dus dit is geen fps-meting. Het treinkaartje bij de automaat (`stationtravel.js startTrip`, regels 697-842) is een film van 7,8 s met drie sneden en zwarte overgangen, en geen rit. De kaartoptie "Reis erheen" en de bus rijden al als echte rit (`reisrit3d.js`). Zet ook de automaat op dat ritsysteem. M, #926.
  - Na de fix in `taxirit_beeld` kan de 3D-rit eindelijk in beeld getest worden; zie "Niet bekeken".
- T2: een treinreis via de kaart (`reisrit.js landNaRit`, 260-290) telt niet mee:
  - geen `trainTrips`, `trainStations` of `loopbaanTel`, dus geen Forens-prestatie en geen loopbaanpunten;
  - geen loopbaankorting (`ovopties.js:172` tegen `stationtravel.js:640`);
  - geen `noteMoney('Reizen')`.
  
  Zo kost dezelfde rit twee prijzen en telt hij maar half. S, nieuw.
- T3: "druk E" en "daarna G" als platte tekst in plaats van `{E}`/`{G}` (`stationtravel.js:610, 667, 672`, `mapview.js:2057`). S.

### Reisscènes (POLISH)
- R1: Samen spelen. `docs/COOP-GAST.md:111` zegt dat reizen voor jezelf zonder akkoord mag, maar `mapview.js:3023` blokkeert een gast met "Alleen eigen spel". Kies er één, en laat de code of de doc die keuze volgen. S, nieuw.
- R2: het overslaan werkt per pad anders. De oude scène en de 3D-rit slaan over op een druk, de films van de automaat op vasthouden. Kies één regel. S.

### Boot varen (POLISH)
- **B1 (belangrijkste):** E aan een jachthaven start de Rondvaart in elke boot, ook bij gewoon in- of uitstappen (`activities.js:374`, `interact` 275-290). Bewezen in het spel, beeld `01`. Voorstel:
  - start de Rondvaart met een eigen toets, zoals de trein met {G} "dienst rijden";
  - of alleen vanuit de rondvaartboot;
  - de prompttekst "Druk E om de rondvaart te starten" (`activities.js:380`) moet dan mee.
  
  S, nieuw (ontwerpkeuze, daarom niet zelf gedaan).
- B2: een draai op de plek tegen een kade telt als botsing. `keepBoatOffShore` geeft `false` voor een geslaagde draai (`util.js:166`), en daarna keert `drivePlayerBoat` de snelheid om (`vehicle.js:501-504`). Daardoor stuitert een boot langs een kade. S.
- B3: de vingersteigers van de jachthaven zijn alleen beeld (`marinas3d.js:34-50`). Je vaart erdoorheen en kunt er niet op stappen. M.
- B4: de detector voor vastzitten slaat boten over (`safety.js:290`). Een boot die klem ligt tegen een kade krijgt nooit de hint "Vastgelopen?". S.
- B5: `enterVehicle` ruimt een oude watervlag niet op. Daarna gaat E alleen naar het zwemmen (`player.js:162`, 1038). Een speler komt hier normaal niet, maar testscripts wel. S.
- B6: de Rondvaart als activiteit betaalt €0, de bijbaan wel. Geef een beloning, of verwijs naar de bijbaan. S.

### Zeilen (POLISH)
- Z1: "Vier het zeil (Z)" is een vaste toets (`zeilvaren.js:157`). Op een controller is dat LB. Gebruik `{Z}`. S.
- Z2: de statustekst herhaalt elke 7 s (`zeilvaren.js:163-166`). S.
- Z3: niets in het spel legt Q/Z (zeil trimmen) uit vóór je vaart. Geef een tip bij de eerste keer in een zeilboot. S.
- Z4: de beloning van de regatta (€15-40) is dun naast een boot van €1800. Balans, S.
- Z5: er staan twee speedboot-definities; die in `zeilrules.js:19` is ongebruikt en wijkt af van `shopdata.js:92`. Opruimen, S.

### Helikopter (POLISH)
- H1: een kapotte heli die op een plat dak neerkomt, "landt" daar. Opstijgen kan niet (motorstoring) en uitstappen ook niet ("je staat op een dak"). Je brandt dan tot hij ontploft (`heliflight.js:503-508`). Sta uitstappen toe of zet de speler omlaag bij `v.disabled && v.onGround`. S, nieuw.
- H2: "vlieg naar huis of een garage" (`heliflight.js:229`) belooft een reparatie die thuis niet bestaat. S.
- H3: de naam "Wieken Wubbo" botst met brugwachter Wubbo uit M17. S.

### Vliegtuig en luchtverkeersleiding (POLISH)
- V1: het vliegtuig botst nergens tegen in vrije vlucht. Alleen de vliegschool geeft `roofAt` mee (`arcadeplane.js:161`, `vliegschool.js:187`). De Kist vliegt dwars door de Martinitoren. M, nieuw.
- V2: het vliegtuig heeft geen kaartrand. De heli heeft er wel een (`heliflight.js:305-315`). S tot M.
- V3: op de grond en stilstaand is E nog steeds uitstappen én roer. Leg het roer op een eigen toets, of laat E alleen uitstappen als de motor stationair draait. S (ontwerp).
- V4: in rustige modus stuiter je oneindig als je naast de baan landt, zonder hint naar de baan (`arcadeplane.js:170-172`). S.
- V5: er zijn geen prestaties voor vrij vliegen, alleen voor de vliegschool. S.

### Luchtballon (HALF)
- L1: het doel is bijna onzichtbaar. Er is geen kaarticoon, geen Te-doen-regel en geen prestatie. Een mand verschijnt pas binnen 450 m van een startplek (`balloonride.js:21`). S tot M.
- L2: Samen spelen is in feite N, terwijl de doc een passagier belooft. `coopbestuur.js:185` zoekt ballonnen in `world.vehicles`, maar ze staan in `world.balloonCrafts`. `balloonPilotLeft` wordt nergens aangeroepen. M, nieuw.
- L3: water met een lege tank heeft alleen de noodknop als uitweg (`balloonride.js:202`). Laat uitstappen naar de oever toe. S.
- L4: de tank wordt nooit bijgevuld (`tankOp` wordt niet aangeroepen, `balloonride.js:123`). S.
- L5: feedback. Er is geen windrichting of windkracht per hoogte, terwijl dat de kern van het sturen is, en ik vond geen brandergeluid. M.
- L6: instappen kan met E of F, uitstappen alleen met E (`balloonride.js:240`). S.

### Kaart, GPS en route (POLISH)
- K1: een doel op land zonder route (een eiland, een afgesloten plek) geeft geen lijn en ook geen melding (`routing.js:907, 1015`). Een doel op water zegt het wel (`routing.js:884`). S.
- K2: een speld midden in een groot gebouw wist zichzelf mogelijk nooit. De lijn stopt bij de gevel, maar "Doel bereikt" wil 8 m van de speld (`goal.js:171`). S.
- K3: #1178. `clearLead` en `trimPathStart` staan in main. Wat over is: een weg die de wereldbouw zelf door een pand tekent, verder dan 40 m van de start (`pathlane.js:101`). Hier niet te meten zonder provinciewereld. M, #1178.
- K4: Samen spelen. Een gast ziet het routepunt van de ander niet (per speler, COOP-GAST §457). Deel het als optie. M.

### Snelreizen (HALF)
- S1: shift-klik teleport staat standaard aan, is gratis en werkt overal (`settings.js:53`, `mapview.js:2620`). Dat maakt elk kaartje en elke taxi zinloos. Mogelijke richtingen:
  - standaard uit (een cheat of toegankelijkheidsoptie);
  - alleen naar ontdekte plekken of het eigen safehuis, met een prijs of tijd.
  
  Ontwerpkeuze voor de eigenaar. S, nieuw.
- S2: "terugreizen naar het safehuis" zit achter een uitgegrijsd menu-item "Via Loopbaan" (`safehuizen.js:474`). Op de kaartkaart van je eigen safehuis staat geen "Reis hierheen". S.

## Samen spelen (samenvatting)
- **Bus, taxi en reisscènes:** meerijden werkt (`coopstatus.js` bijbaan bus WERKT). Reizen vanaf de kaart is voor een gast geblokkeerd, in strijd met de doc (R1).
- **Trein:** DEELS. Een gast rijdt mee, besturen doet hij niet. Terecht.
- **Boot:** WERKT (`coopboot.js`). Een gast kan het zeil niet trimmen (`zeilvaren.js:153`).
- **Heli en vliegtuig:**
  - Een gast rijdt alleen mee; de vluchtfysica draait bij wie het spel opende. Terecht.
  - Wel klopt `docs/COOP-GAST.md:67` niet: daar staat dat een gast sinds #525 zelf mag vliegen. Ook de comment in `coopstatus.js:28` klopt niet.
- **Ballon:** gat (L2).
- **Kaart:** de partner en de groepsdoelen zijn te zien, het eigen routepunt niet (K4).
- **Snelreizen:** teleport staat uit met meer spelers, het anker werkt. Consequent.

## Niet bekeken (alleen code/test)
- **In het spel:** wel gezien zijn de boot aan de jachthaven, M19 na de rit, en de taxi- en treinrit via de kaart (`taxirit_beeld`). Nog niet gezien: de bus als passagier, het treinkaartje bij de automaat (de film), "Als passagier meegaan" en de keuze in `reiskeuze`.
- **Systemen:** zeilen, sluizen, bruggen, heli, vliegtuig, ATC, ballon, kaart en route (#1178), snelreizen.
- **Zonder provinciewereld:** `treinrit_stations`, `reisaudit`, `safehuisplek`, `route_markt_start`, `road_route`, `route_quality` en `route_gebouw_audit` slaan zichzelf over.
- **Overig:** geluid (alles liep gedempt), Samen spelen met een echte gast, en fps (er draaiden andere Electrons tegelijk).
