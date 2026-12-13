# Loopbaan: een vak per soort werk, met niveaus en titels (#381)

> **Naslag.** De regels staan in de canonieke spec [`.specs-fire/standards/mechanica.md`](../.specs-fire/standards/mechanica.md); dit document is uitleg en geschiedenis. Bij verschil wint de spec (en bij twijfel `AGENTS.md`).

Voor wie aan `loopbaan.js`, `loopbaanlive.js`, `loopbaanui.js` of een vak werkt dat geld uitbetaalt. Tests: `scripts/loopbaan_test.mjs`,
`scripts/loopbaan_balans_test.mjs`, `scripts/loopbaan_coop_test.mjs`.

## Wat de speler ziet

Pauzemenu › **Loopbaan**: negentien vakken in drie groepen (vervoer, werk, sport en spel). Per vak een icoon, het niveau (1 tot 6), de
functietitel van dat niveau en een balk naar het volgende. Rechts staat wat je in het gekozen vak gedaan hebt (kilometers, ritten,
potjes, verschillende plekken), wat er nog nodig is voor de volgende titel en hoeveel meer het vak betaalt. Voor de vakken met
bijbanen staan alle bijbanen eronder, met een vinkje voor wat je al gedaan hebt. Een niveau omhoog komt als een kaartje: *"Kaartjesknipper: Spoor niveau 3, 10% meer loon"*.
Elk vak heeft een eigen sfeerpatroon in de lijst en boven zijn detail (`carrieresfeer.js`): cream en groen, nooit een tweede rood.
De sfeernamen zijn droog en satirisch ("Altijd vertraging", "Loket gesloten", "Weer een laars"), met de vaknaam als watermerk.
De boerenzakdoek bij Landbouw is daarom geblokt cream/groen met een gevouwen punt; rood blijft de gevarenkleur.

| Groep | Vakken (titel op niveau 1 → 6, bijvoorbeeld bij Spoor: Perronstaander → Spoorbaas van het Noorden) |
|---|---|
| Vervoer | Spoor (km), Bus (km), Taxi, Bezorging, Vrachtwagen, Water (km), Lucht |
| Werk | Handhaving, Kantoor, Podium, Horeca, Kermis, Landbouw (Bietenoogst, Balenrit, Eigen boerderij), Klussen |
| Sport en spel | Padel, Golf (disc en pitch and putt), Vissen (hengelen), Racen (kart, drift, regatta, bruggenrace), Buiten (skaten, waterskiën, klimmen, zwemmen, wandelen) |

Alle titels zijn verzonnen (geen echte bedrijven of beroepsorganisaties) en staan in `VAKKEN` in `loopbaan.js`.

## Hoe het telt

Elk vak heeft ervaringspunten (`xp`), een teller in zijn eigen eenheid (`n`: km, ritten, potjes, ...) en een lijst met verschillende
plekken (`uniek`: stations, padelbanen, bijbanen). Een nieuwe plek geeft eenmalig 8 punten extra, dus variatie loopt sneller dan
dezelfde baan herhalen.

| Niveau | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Punten vanaf | 0 | 50 | 140 | 300 | 560 | 950 |
| Loon ten opzichte van niveau 1 | basis | +5% | +10% | +16% | +22% | +30% |

Waar de punten vandaan komen (de haken zijn klein en staan bij de bestaande plek waar het geld of de teller al zat):

- **Bijbanen** (`sidejobs.js`, `completeRound`): elke ronde 8 punten (10 zonder fout) in het vak van de baan (`BAAN_VAK`; wat nergens
  in staat is een klus). Het loon van de ronde krijgt de loonfactor van het vak, bovenop de bestaande bijbaanniveaus.
- **Eigen boerderij** (`boerderijlive.js`): de oogst en de aflevering betalen via `loopbaanVerdien` in het vak Landbouw, met de
  opbrengst van het perceel (docs/BOERDERIJ.md).
- **Spoor**: kilometers van elke treinreis (`stationtravel.js`, 1,5 punt per km, plus het station als nieuwe plek), een dienst als machinist
  (`machinist.js`, loon met de factor), korting op het kaartje (`loopbaanPrijs`: de prijs gedeeld door de factor) en het perron:
  `kaartjescontrole.js` betaalt €45 voor een volle ronde van vijf reizigers (€20 extra op het perron waar je net je eigen trein
  stilzette), per station hooguit eens per 15 spelminuten (#437).
- **Bus en Water**: kilometers die je zelf in een bus of een boot rijdt (`achievementtracker.js`, 3 punten per km), naast de ronden van de bijbanen.
- **Lucht, vliegschool** (`vliegschool.js`): elke afgeronde les met een medaille betaalt `loopbaanVerdien(w, 'lucht', ...)`: 25, 40 en 60 euro voor de eerste keer dat je brons, zilver en goud haalt (nooit opnieuw voor dezelfde medaille, dus geen geld te kweken), 14 tot 28 punten voor een nieuwe medaille en 6 punten voor opnieuw doen; elke les is een nieuwe plek (8 punten extra, één keer). Een les zonder medaille geeft 2 punten.
- **Padel, Racen, Kermis, Golf, Buiten**: de plek die de prijs uitbetaalt roept `loopbaanVerdien` aan (`padel.js`, `driftzone.js`,
  `kermis.js`, `carbid.js`, `postgame.js`, `kartbaan.js`, `regatta.js`, `pg_bruggenrace.js`, `ringrace.js`, `pitchputt.js`,
  `discgolf.js`, `klimtoren.js`, `skatepark.js`). Een kartrace betaalt een kleine **premie** per plaats (tot €30, afnemend); de
  Elf Bruggenrace, de ringrace en een gedeelde ronde golf, klim of skatewedstrijd betalen de prijs van die ronde via het vak.
- **De rest** (discgolf, pitch and putt, hengelen, skaten, waterskiën, klimmen, helikopter, pannenkoekenschip, reuzenrad, zwemmen, wandelen):
  `STAT_VAK` in `loopbaan.js` hangt aan de bestaande prestatietellers (`recordStat`, via `setStatListener` in `achievements.js`), met een premie
  van €10 tot €20 waar het vak anders niets uitbetaalt.
- Een speler die al lang speelt begint niet bij nul: de eerste keer zaait het profiel uit wat de prestaties al telden (hooguit tot niveau 3,
  `zaaiUitPrestaties`). Bijbanen zaaien niet: die staan per spel in de savegame.
- Cheats: zolang de prestaties geblokkeerd zijn (`setAchievementGate`) tellen er ook geen punten. Het loon blijft de gewone factor.

## Balans

De loonfactor is begrensd op +30%, geldt alleen voor wat een vak zelf betaalt en raakt missies, winkels, vondsten en reparaties niet.
Bovenop de bijbaanniveaus (tot ×1,6, `economy.js`) komt dus hooguit ×1,3. De premies zijn klein ten opzichte van een bijbaanronde. Het tempo:
niveau 2 komt binnen een kwartier van het vak, niveau 6 kost uren echt spelen (zo'n 3 tot 8 uur per vak bij wie er alleen dat doet;
wie het hele spel speelt haalt niet alle vakken op het hoogste niveau). De test `loopbaan_balans_test.mjs` bewaakt de verhoudingen met de
tijden per gebeurtenis die in de test staan (geschat uit de speeltesten); een nieuwe haak die geld uitbetaalt moet bewust in de lijst
`haken` van die test komen.

## Opslag en Samen spelen

- De loopbaan is **van de speler** en leeft in zijn eigen opslag onder `gde-loopbaan-v1` (`storagekeys.js`, `KEYS.loopbaan`; geen
  `-nieuw`-achtervoegsel: ze hoort niet bij een verhaallijn). Ze staat nooit in een savegame, ook niet in die van wie het spel opende,
  en geldt voor elk opgeslagen spel op dit apparaat (zoals de prestaties). Een gast neemt zijn loopbaan dus mee naar elke wereld.
- Het profiel wordt na elke verandering met een korte vertraging geschreven (en bij `pagehide`); een tweede tabblad kan niets
  terugdraaien (`voegSamen` neemt per vak het grootste). Een leeg, oud of kapot profiel geeft een geldig leeg profiel (`normaliseer`);
  een volle of geblokkeerde opslag laat het spel gewoon doorlopen.
- **Samen spelen:** wie het spel opende verdient volgens zijn eigen niveau. Elke gast ook, op zijn eigen apparaat. De bestaande
  `beloning` van de gastheer (het volle bedrag, `deelMetGasten`, #452) krijgt er twee velden bij: `vak` en `xp` (de volle punten van de gastheer).
  De gast rekent daar zijn eigen loonfactor over (`loopbaanGast`, `coopnet.js`) en telt de punten bij zijn eigen profiel. De gastheer deelt het bedrag
  vóór zijn eigen factor, zodat een hoog niveau van de een niet de ander beloont of benadeelt (`loopbaanDeel`: `{ vak, basis, xp }`).
  Er is geen nieuw bericht en geen extra netwerkverkeer: de punten van een gast lopen alleen mee met geld dat de gastheer toch al deelt.
  Een gast draait `updateGameplay` niet, dus zijn tellers (kilometers, potjes) lopen niet; wat hij als meekijker verdient telt wel.
  Een beloning zonder `vak` (een missie) werkt zoals voor de loopbaan.
- Niet gedaan: de titel bij de naam van een speler (optioneel in het ontwerp) en punten voor kilometers die een gast als passagier maakt.

## Bietenoogst (#393)

Bijbaan "Bietenoogst" van het verzonnen Akkerbouw Zonnehoek (`sidejob_bieten.js`, regels in `bietenrules.js`, vak Landbouw): eerst vier rijen
bieten rooien met de trekker, recht door de rij en tussen 2 en 6 à 7 m/s (te hard rooit slordig, daarbuiten niets), daarna de oogst naar de
bietenhoop van Suikerhal Hoogkerk brengen zonder dat de kar leeg strooit. De adapter zoekt bij de fabriek een vrije, vlakke akker zonder water,
gebouwen of wegen (`vindAkker`), zet de rijen neer en laat de bieten verdwijnen terwijl je rooit. Altijd een zonnige dag. Het vak Vrachtwagen
bevat de vracht-bijbaan, de melkrit en Suikerbieten naar de fabriek. Ploegen en zaaien zijn bewust niet gemaakt: dat zijn voorjaar en herfst.

## Een haak toevoegen

1. Vak en eenheid staan in `VAKKEN`; een nieuwe bijbaan komt in `BAAN_VAK` (de test controleert dat elke bijbaan uit de bron er staat).
2. Geld uitbetalen: `loopbaanVerdien(w, vak, basisbedrag, { xp, n, uniek })` in plaats van `w.money += x; w.coopDeel(x)`. Het geeft het bedrag
   terug dat is uitbetaald (voor de banner). Geen geld, alleen punten: `loopbaanTel(w, vak, { xp, n, uniek })`.
3. Een prestatieteller zonder eigen haak: een regel in `STAT_VAK`.
4. Draai `node scripts/loopbaan_test.mjs`, `loopbaan_balans_test.mjs` en `loopbaan_coop_test.mjs`.

## Alle 19 loopbanen een keer beginnen (#846)

- Maatstaf is de **eerste klus echt gedaan** (`loopbaan.js` `eersteKlusGedaan`: xp of teller > 0; de knop "Loopbaan starten" in het scherm telt niet, een gezaaid profiel met eerdere voortgang wel).
- Het Loopbanen-scherm toont **"x van 19 eerste klussen"**; bij 19 komt de blijvende titel **De Duizendpoot** en eenmalig **€2.000** (lokaal, nooit gedeeld). In Prestaties staat daarnaast **Van alle markten thuis** (de bestaande prestatie "Duizendpoot" gaat over de zes bijbaantjes).
- Bij een verhaalstap die een loopbaan noemt (M10, M16, T1, T2, ...) verschijnt eenmalig een stil kaartje **"Loopbaan in zicht: ..."** met de eerste klus en de startplek (`loopbaankaarten.js`); per speler en per apparaat eenmalig.
- Te doen heeft een rij **Loopbanen** met de stand en een route naar de dichtstbijzijnde nog open eerste klus; die rij komt daardoor ook in Begin hier.
- Tests: `scripts/loopbaankaarten_test.mjs`, `loopbaan_test.mjs` en `loopbaan_balans_test.mjs`.

Niet door een mens in beeld bekeken: zie het changelog voor wat Claude in beeld heeft gezien.

## Hengelen overal in de provincie (#412)

Vak **Vissen** (id `hengelen`, groep sport en spel, eenheid vangsten, uniek: plekken): titels Dobbertjeskijker tot Visbaas van het Noorden. Het vak
hoort bij `hengelen.js`; de soorten en het geld staan in `visdata.js`, het water in `hengelplek.js`, het visboek in `visboek.js` (opslag
`gde-visboek-v1`, per speler, nooit in een savegame) en het scherm in `visboekui.js` (pauzemenu › Visboek). Test: `scripts/vis_test.mjs`.

- **Waar:** op elk water waar je aan de kant staat (binnen 3,2 m van de rand) of met een boot die bijna stilligt: **I** hengelt vrij, zonder klok. Aan
  het meer in Meerstad blijft de wedstrijd van negentig seconden (E bij de steiger), met dezelfde vissen als altijd.
- **Welke vis:** het watertype (stadsgracht, plas, meer, kanaal, rivier, sloot, Waddenzee en Dollard) volgt uit de naam en de soort van de
  waterpolygoon. Elk type heeft zijn eigen lijst van echte Nederlandse soorten (29 in totaal) met een gewicht; 's nachts en in de schemer bijten paling,
  snoekbaars en meerval beter, regen helpt brasem en zeeforel. Het is altijd zomer: er is geen seizoen.
- **Geld:** een vangst is `(0,2 + 0,2 per kg)` euro keer de zeldzaamheid (1 tot 8) keer een groei van `1 + 0,03 per ontdekte soort + 0,02 per plek` (hooguit 1,8).
  De kas loopt in hele euro's naar de portemonnee via `loopbaanVerdien` (dus met de loonfactor van het niveau, hooguit +30%) en wordt bij het stoppen
  afgerond. Zonder niveaus: 70 tot 160 euro per uur, met alles ontdekt tot ongeveer 240; `visdata.js` `PRIJS_SCHAAL` (0,6) houdt dat in de orde van de bijbanen (#680), en `vis_test.mjs` en `loopbaan_balans_test.mjs` bewaken de verhouding met de bijbanen. De gasten bij samen spelen krijgen er niets van (`deel: false`): ze hengelen op hun eigen apparaat in hun eigen boek.
- **Punten:** een vangst geeft 1 tot 15 punten naar zeldzaamheid, een nieuwe soort 6 extra en een nieuw water 8.
- **Prestaties:** tien, twintig en alle soorten, vijf en vijftien wateren, honderd vissen, per watertype alle soorten, en de meerval.

## Een zichtbaar hoogste niveau (#674)

Op het hoogste niveau van een vak is de titel niet meer alleen in het Loopbanen-scherm te zien:

- **Op de kaart**, naast je eigen plek (`mapview.js`: "Je staat hier · Meesterklusser"). Alleen je eigen scherm: een gast leest zijn eigen titel uit zijn eigen profiel, de opener neemt die niet over.
- **Eén concreet voordeel per groep** op niveau 6 in minstens één vak (`loopbaan.js` `GROEP_VOORDELEN`): vervoer geeft 20% korting op een garage-reparatie (via de haak `economy.js` `zetGarageKorting`, zodat `garages.js` de loopbaan niet importeert), werk maakt een ritje in de botsauto's gratis, en spel zet de titel ook bij wedstrijden. De loonfactor blijft zoals hij is (max 1,30); dit is een extra teken en gemak, geen economie-explosie. Tests: `scripts/loopbaan_teken_test.mjs` en `loopbaan_balans_test.mjs`.

## Vervoer: de Dienstkaart en de rangmomenten (#1375)

`game/js/vervoer.js` (puur) beschrijft de kernlus van bus, taxi en trein bij Noorderspoor, de rol per rang (invaller, vaste invaller, nachtdienst, dienstleider, eigen dienst, baas van de lijn), de terugblik voor wie de verhaalstappen D1 tot en met D3 niet speelde (de verhaalvlag `vervoer` die D2 zet) en een verhaalmoment per rang 2 tot en met 6 via de rang-haak (docs/RANKMOMENTS.md). De Dienstkaart staat onderaan het detail van bus, taxi en trein in het Loopbanen-scherm. Geld en punten blijven die van de loopbaan (per speler); er is geen wagenpark of aparte dienstopbrengst: een eigen wagenpark en een eigen lijn met tarieven zijn nog niet gebouwd (de rang "eigen dienst" is nu een verhaalmoment en een rol, geen aparte economie). De lijn die langs Winsum rijdt heet Lijn van Dries (`markeerLijnVanDries`, aangeroepen waar main.js de buslijnen laadt).

## Lucht: de ballon, de Dienstkaart en de rangmomenten (#1377)

`game/js/airstory.js` (puur) beschrijft de kernlus van Lucht (heli, vliegtuig en nu ook de ballon), de rol per rang (meekijker, hulp bij de heli, leerling in de cockpit, eigen toestel, je kiest de route, baas van het luchtruim), de terugblik van Gerlof Hamminga voor wie de verhaalstappen L1 en L2 niet speelde (de verhaalvlag `ballon` die L1 zet) en een verhaalmoment per rang 2 tot en met 6 via de rang-haak (docs/RANKMOMENTS.md). De Dienstkaart staat onderaan het detail van Lucht in het Loopbanen-scherm. De ballon zelf is speelbaar: E bij een mand (`game/js/balloonride.js`, de regels in `vehicle_balloon.js` en het vliegmodel `balloonflight.js`); een zachte vlucht van minstens 45 s, 60 m hoog en 120 m ver betaalt € 40 en 24 punten in Lucht, één keer per vlucht en met de plek als unieke bron.
## Water: twee sporen, de Vaarkaart en de rangmomenten (#1376)

`game/js/boatcareer.js` (puur) beschrijft het vak Water als één loopbaan met twee sporen: het stadsspoor (rang 1 tot en met 3, Dekhulp tot Schipper: de rondvaartboot van Wiebe Hazenberg op de Diepenring) en het provinciespoor (rang 4 tot en met 6, Kapitein tot Zeebaas van de Waddenzee: De Drie Zusters van Noorderspoor Water door de provincie, later zeeschepen bij Lauwersoog en de Eemshaven). Het bestand heeft de kernlus per spoor en de rol per rang (de Vaarkaart in het Loopbanen-scherm, `loopbaanui.js`), een verhaalmoment bij rang 2 tot en met 6 via de rang-haak (`docs/RANKMOMENTS.md`, rang 4 in twee vormen: met een terugblik van Lammert voor wie stap Z2 niet speelde) en de terugblik van Noor voor wie stap Z1 niet speelde (de verhaalvlag `water` die Z1 zet; Z2 zet `binnenvaart`). De baan zelf is `sidejob_binnenvaart.js` (`binnenvaart` staat in `BAAN_VAK` bij water; `VAARDIGHEDEN.water` zegt bij Kapitein wat er bij komt). De contracten met lading, kade van en naar, tarief per kilometer, laad- en lostijd, brandstof en kadegeld staan in `vaarvracht.js` (puur, deterministisch per seed, goederen uit `deliveries.js`); de regels van een overtocht en de bemanning (dekhulp, gids, voor anker) in `binnenvaartrules.js`. Tests: `scripts/boatcareer_test.mjs`, `scripts/vaarvracht_test.mjs`, `scripts/binnenvaart_test.mjs`, `scripts/coop/binnenvaartcrew_test.mjs`. Samen spelen: zie `docs/COOP-GAST.md` (regel "Water: een schipper valt weg").

### Vrachtwagenchauffeur (mini-sim, #1570)

`game/js/truckcareer.js` (puur) beschrijft het vak Vrachtwagen als één loopbaan met drie sporen: ritjes (rang 1 en 2), regionaal (rang 3 en 4) en landelijk (rang 5 en 6), met de rol per rang, de Dienstkaart (`loopbaanui.js`), rangmomenten van rang 2 tot en met 6 en een eerste-dagintro bij Planner Reinder van Hunze Vrachtvervoer. De opdrachten staan in `vrachtbeurs.js` (bord per rang, deterministisch per seed, prijs, deadline en uitslag met te laat, schade en bonus) op de plaatsen van `vrachtplaatsen.js` (echte plaatsen, verzonnen truckstops); het gedrag van de lading in `vrachtgedrag.js` (massa, hellingen, remweg, achteruithulp); de rij- en rusttijden, diesel, boetes en schade in `vrachtrijden.js`; de routevolging en de tolvrije keuze in `vrachtnav.js`; het eigen wagenpark in `vrachtbedrijf.js`; het konvooi en de overdracht van een oplegger in `vrachtkonvooi.js`; de lijm tussen die modules en de baan in `vrachtrit.js` (aangeroepen door `sidejob_vracht.js`). Tests: `scripts/vrachtbeurs_test.mjs`, `vrachtgedrag_test.mjs`, `vrachtrijden_test.mjs`, `vrachtnav_test.mjs`, `vrachtbedrijf_test.mjs`, `vrachtrit_test.mjs`, `truckcareer_test.mjs` en `scripts/coop/vrachtkonvooi_test.mjs`. Samen spelen: elke speler eigen rang, opdrachten, tachograaf en geld; een konvooi leidt wie hem begon en gaat door als die weggaat; een betaling telt één keer (sleutel `opdracht:etappe`). Spraak: `node scripts/vrachtloopbaan_lijst.mjs --jobs` (23 zinnen, ca. $0,02, de coordinator neemt op).
