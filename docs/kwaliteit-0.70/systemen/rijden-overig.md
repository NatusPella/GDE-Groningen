# Systeemaudit 0.70: rijden-overig

Kwaliteitsronde 0.70 (#1460). Pakket: fiets, step en fatbike; scooter en motor; bus besturen; aanhangers en opleggers; tanken; radio en
radiowiel. Gekeken als game designer en speler: doel, lus, feedback, beloning, samenhang en Samen spelen. De referentie (alleen intern) is
rijden en radio in een grote open-wereld-actiegame, en voor aanhangers een boerderijsimulator.

Niet dubbel gedaan: rijgevoel, de chase cam, instappen met Y, schade, AI-verkeer, LOD en pop-in staan in de voertuigen-scorekaart
(`kw-voertuigen-09-12`, `docs/kwaliteit-0.70/voertuigen.md`); luidheid, glitches, radio-overgangen en de inhoud van de zenders staan in de
audio-scorekaart (`kw-audio-09-12`, `docs/kwaliteit-0.70/audio.md`).

Branch `au-rijden-overig-09-12` (vanaf origin/main 5caaeda3f).

**Bewijs: alleen code en node-tests.** Er is in deze ronde geen Electron-slot gebruikt; elk systeem hieronder is **nog niet bekeken in het
echte spel (alleen code/test)**. Waar de voertuigen- of audiokaart iets wel in beeld zag, staat dat erbij.

## Cijfers

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen spelen | Oordeel |
|---|---|---|---|---|---|---|---|
| Fiets, step, fatbike | 4 | 4 | 3 | 3 | 4 | 4 | **POLISH** |
| Scooter en motor | 3 | 4 | 3 | 3 | 3 | 4 | **POLISH** |
| Bus besturen (stadsbus lijn 3 en streekbus) | 4 | 3 | 3 | 3 | 4 | 3 | **POLISH** |
| Aanhangers en opleggers | 3 | 2 | 3 | 3 | 3 | 3 | **HALF** |
| Tanken (trekker, ballon; auto's niet) | 3 | 3 | 4 | 3 | 3 | 3 | **POLISH** |
| Radio en radiowiel | 4 | 5 | 4 | 3 | 4 | 4 | **POLISH** |

Telling: 0 AF, 5 POLISH, 1 HALF, 0 KAPOT (de ballon met een lege tank was een doodlopende weg; die is in deze branch gefixt).

## Per systeem

### Fiets, step en fatbike (POLISH)

- **Doel:** duidelijk en eigen aan Grunn. Te koop bij Trap & Toeter (`shopdata.js`: omafiets €75, stadsfiets €110, studentenbarrel €35,
  transportfiets, bakfiets €450, fatbike €350, e-steps €450 en €600), te pakken uit fietsenrekken, en gebruikt in missies (fatbike-missie,
  `fatbikeplanner.js`, `fatbikedodge.js`), bijbanen (fietsdepot, vismarktkoerier, krantenwijk) en de marktfiets.
- **Lus:** instappen, trappen, wheelie en sprongetje (`bewegingrules.js`, `vehicle/twowheeler.js`), schade (`fietsschade`), in de garage
  "rechtzetten en plakken". Geen doodlopende weg gevonden.
- **Feedback:** leunen in de bocht, studentenfietsen met scheef spatbord, geen licht en een rammel (`studentenfiets.js`). Het fietsgeluid is
  synth en niet beluisterd (audiokaart).
- **Beloning:** een fiets zelf levert niets op; geen fietsprestaties of fietsloopbaan buiten de bijbanen. Prima voor een vervoermiddel, maar
  een "fietsstad"-spel kan meer met de fiets doen (zie taken).
- **Samen spelen:** fiets en step WERKT (`coopfiets_test` 14, `coopfietsrek_test` 4/4); fietsdepot en vismarktkoerier staan op NEE.

Taken:
1. Vismarktkoerier en fietsdepot samen laten doen (tweede koerier of handhaver met een E-hulp, zoals de andere 22-11-banen in
   `coopbijbaan.js` `BIJBAAN_REGELS`). M, nieuw (raakt #683).
2. Een kleine fietsdoelenlaag: prestaties voor afstand per fiets, het hele rondje over de singels, een tijdrit over de Ebbingebrug-route;
   zonder nieuw systeem, via `achievements.js` en de bestaande checkpoint-stap. S tot M, nieuw.
3. Fiets- en stepgeluid beluisteren (audiokaart, luisterlijst punt 2). S.

### Scooter en motor (POLISH)

- **Doel:** te koop bij Trap & Toeter (snorscooter €900, brommer met versnellingen €1100, motoren €2300 tot €4200), wheelies en stoppies
  met Shift (`vehicle/twowheeler.js`), motorpolitie (`motorpolice.js`), opvoeren in de garage. Wat ontbreekt is een plek waar de motor
  echt de beste keuze is: geen motor-wedstrijd of motorbijbaan.
- **Lus:** kopen, laten afleveren, rijden, schade en wrak opknappen bij Henk. Geen doodlopende weg in code.
- **Feedback:** camerasprongen tot 6,5 m op de motor bij 130 km/u en synth-motorgeluid (beide uit de voertuigenkaart).
- **Samen spelen:** motor en scooter WERKT met twee stoelen (`cooproles.js`); `coopmissie_motor_test` bestaat.

Taken:
1. De motor een eigen inhoud geven binnen bestaande systemen: de ringrace en dijkrace toestaan op de motor (eigen klasse) of een
   wheelie-afstand in de stuntavond. M, nieuw.
2. Camerasprongen op de motor (voertuigenkaart, kleinere punten). S, voertuigenkaart.

### Bus besturen (POLISH)

- **Doel:** loopbaan Bus (`loopbaan.js` vak bus) met twee banen: de stadsbus lijn 3 (`sidejob_bus.js`, vaste route met zes haltes) en de
  streekbus (`sidejob_lijn.js`, een echte lijn uit `busroutes.js`, ook over te nemen vanuit een bus waar je in zit of vanaf een halte).
- **Lus:** helder, met dienstregeling, te vroeg/te laat, comfort, tevredenheid en de halteknop van een reiziger (`busbestuur.js`). Maar
  **de twee banen hebben verschillende deuren**: op de streekbus bedien je de deuren zelf (O, K voor knielen, `busbestuurhud.js`), op lijn 3
  gaan ze vanzelf open en dicht (3 s). Lijn 3 zei toch "sluit de deuren met {O}" (doeltekst en HUD-strook): O opende dan juist de deuren
  van `busbestuurhud.js`, de deuren bleven na de halte open en bij wegrijden kwam "niet rijden met open deuren!". **Gefixt** (tekst).
- **Beloning:** lijn 3 ongeveer €96 per rondje van zes haltes (`11 × haltes + 5 × op tijd + 30`); de streekbus €30 plus het ritbedrag. In
  verhouding met taxi en vracht, niet nagerekend tegen `scripts/lib/playtime_money.mjs`.
- **Samen spelen:** het register stond **omgekeerd**: de streekbus ('lijn') stond op NEE en werd op de kaart uitgegrijsd terwijl
  `coopbus.js` hem samen laat rijden (chauffeur plus hulpje voor deuren en kaartjes, betaling per halte, de bus remt af als de chauffeur
  wegvalt, #444); lijn 3 ('bus') stond op WERKT, maar heeft geen coöp-rol (een gast rijdt alleen mee als reiziger, zonder loon).
  **Gefixt** in `coopstatus.js`: lijn WERKT, bus DEELS met toelichting.

Taken:
1. Lijn 3 dezelfde handbediende deuren en dezelfde coöp-rol geven als de streekbus (`makeBediening`, `busCoopStart`/`busCoopTik`/
   `busCoopBetaal` in `sidejob_bus.js`), daarna bus weer op WERKT. M, nieuw.
2. In beeld nagaan dat de streekbus op de kaart niet meer grijs is en het hulpje met O en E werkt (live sessie met een gast). S.
3. `.specs-fire/standards/mechanica.md` en `docs/COOP-GAST.md` bijwerken: twee busbanen, welke samen werkt. S.

### Aanhangers en opleggers (HALF)

Er zijn drie soorten, elk los van de andere:
- **Oplegger (vracht, `semitrailer.js`, `sidejob_vracht.js`):** nette kinematica (scharnier om de kingpin, inklappen boven 1,4 rad), een
  koppelhulp met tips ("Zet de wagen recht", "Stop: hij klikt vast"), ladingschade, laad- en lostijd. Maar de oplegger wordt **8 m recht
  achter de trekker, op dezelfde koers** neergezet (`gap = 8`), dus koppelen is altijd "rechtdoor achteruit"; lossen is stilstaan in een
  straal, zonder achteruit tegen een laadperron. In de code is geen botsvorm voor de oplegger te vinden (alleen een mesh via `c.addMesh`):
  nagaan of hij door gevels en verkeer gaat. De oplegger bestaat alleen tijdens de baan: geen eigen oplegger, geen losse opleggers op een
  terrein om zelf op te halen. Tegenover de referentie is dit de kern van het spel, en hier is het een korte stap.
- **Gelede bus (`vehicle/trailer.js`):** volgt de trekker over afstand; `bus_aanhanger_test` en `bus_aanhanger_botsing_test` 6/6 groen. Af.
- **Pinautomaat-aanhanger (`towtrailer.js`, missie "Even pinnen"):** alleen beeld, de host stuurt de stand naar gasten. Af voor zijn doel.
- De aanhanger van de trekker (`werktuigen.js` `aanhanger`, 8000 kg) hoort bij landbouw en is daar beoordeeld.

Taken:
1. De oplegger op een echte plek zetten: bij een laadterrein of distributiecentrum, schuin of tussen andere opleggers, zodat koppelen een
   achteruitmanoeuvre is (`sidejob_vracht.js` `start`, de plek uit `vrachtmarkt.js` of de wereld). M, nieuw.
2. Lossen achteruit tegen een losplek (een vak met een richting; de `koppelHulp`-tips hergebruiken als "dockhulp"). M, nieuw.
3. Nagaan of de oplegger botst; zo niet, een eenvoudige botsdoos zoals bij de gelede bus. S tot M, eerst in beeld (nog niet bekeken).
4. `mechanica.md` (Vracht) zegt "Host-only: een gast kan de baan niet starten", terwijl `coopstatus.js` vracht op WERKT heeft met een
   bijrijder (E bij laden en lossen). Spec gelijktrekken. S.

### Tanken (POLISH)

- **Trekker en werkmachines:** volledig: diesel loopt leeg bij werk en rijden (`machines.js`), R tankt bij het eigen dieselvat (goedkoper) of
  een pomp, een prompt met de prijs van een volle tank, meldingen bij 15% en leeg, slijtage verhoogt verbruik, te voet kun je ook de
  machine van een gast tanken (`boerderijwereld.js` 931-942). Goed.
- **Ballon:** brandstof per seconde branden (`balloonflight.js`), HUD met percentage en een waarschuwing. Maar `tankOp` werd **nergens
  aangeroepen**: een mand die met een lege tank landde, bleef leeg; opnieuw instappen gaf "Stijg op: {SPACE} brandt" en de brander deed niets,
  tot je meer dan 1100 m wegliep en de mand verdween. **Gefixt:** wie op de grond instapt krijgt een volle tank van de grondploeg, met een
  melding; test in `balloonride_test` (74 controles).
- **Vrachtwagen:** brandstof is een post in de ritkosten (`vrachtkosten.js`), geen meter. Past bij een bijbaan.
- **Auto's: geen brandstof.** Is dat een gat? **Een bewuste keuze die nergens staat.** Er is geen issue, ADR of spec die het zegt; wel
  noemt `.specs-fire/intents/.../wi-492-vracht-markt.md` "geen brandstof" als afbakening. De referentie heeft voor auto's ook geen brandstof,
  en voor een open-wereldkomedie is tanken een klusje zonder spel. Advies: zo laten, en het vastleggen. Wat wél fout was: de pomp in de
  stad beloofde "Tanken en een sponsje over de ruit" terwijl je er alleen werkplaats en tuning koopt. **Gefixt** (winkelregel).

Taken:
1. ADR "auto's hebben geen brandstof; trekker, ballon en vracht wel" met de afgewezen alternatieven (brandstof voor alles, alleen
   cosmetisch tanken). S, nieuw (reviewer-panel; geen canonvraag).
2. Een gast in de ballon: een gastpiloot bestaat niet (de host brandt); prima, maar de passagier ziet de brandstof alleen als de HUD meegaat;
   in beeld nagaan. S.
3. Ballon op het water met een lege tank: alleen de noodknop helpt (`stopBalloonRide` met force, test 5). Nagaan of de speler die knop kent
   en wat er met hem gebeurt (zwemmen naar de kant). S, nog niet bekeken.

### Radio en radiowiel (POLISH)

- **Doel en lus:** zeven zenders met eigen DJ, programmablokken, nieuws dat reageert op het spel (gezocht worden, missies, kermis), reclame,
  verkeer en weer, een geheime zender (Ruisradio, te vinden via een hint), radio op de fiets via de bikespeaker. Het radiowiel (N vasthouden,
  LB op de controller) met Uit, frequentie en wat er draait. Uit de audiokaart: het wiel is in beeld af en zenderwissel werkt.
- **Feedback:** DJ-ident als ondertitel; de hint "Houd N vast: radiowiel" ligt soms over een ondertitel (audiokaart, punt 5).
- **Samenhang:** de radio volgt het voertuig en onthoudt de keuze per voertuig (`radiovehicle.js`), ook te voet met oortjes.
- **Samen spelen:** de bestuurder kiest de zender, passagiers horen hem (`radiogroup.js`, `radiocontrol.js` `radioPassenger`); tests groen.
- **Diepte tegenover de referentie:** de inhoud is het gat (68 nummers over 7 zenders, kleine zenders herhalen binnen het halfuur; audiokaart
  punt 1). Er is geen eigen afspeellijst of favorietenknop; dat hoeft niet voor 0.70.

Taken:
1. Inhoud: kleine zenders aanvullen of samenvoegen (audiokaart punt 1). L, al in de audiokaart.
2. Docs gelijktrekken: `.specs-fire/standards/mechanica.md` (Geluid en muziek) zegt "één radiozender" en de kop van `game/js/radio.js` zegt
   "one station, G-Music"; het zijn er zeven met een geheime erbij. S.
3. Radiohint niet over een ondertitel (audiokaart punt 5). S.

## Wat gefixt is (in deze branch)

| Commit | Wat | Tests |
|---|---|---|
| 8f9dd2333 | Ballon: volle tank bij instappen op de grond (de lege mand was een doodlopende weg) | `balloonride_test` 74, `ballonrit_test` 53 |
| e2d21fe01 | Stadsbus lijn 3: geen "{O} sluit de deuren" meer bij automatische deuren | `bushud_test`, `busui_test`, `hudbus_test` 83, `simhud_layout_test`, `sidejobcontext_test`, `sidejobfeel_test` |
| 7d593ae2f | Samen spelen-register: streekbus WERKT (was NEE en grijs op de kaart), lijn 3 DEELS met toelichting | `coopstatus_test` 13 groepen, `samenplan`, `startkaart`, `verfijn_samen_22_11`, `coop/all_systems`, `coop/bijbaanrollen`, `activiteitencatalogus`, `endgame_economie`, `sidejobpack` |
| 3660a7f88 | Pomp: winkelregel belooft geen tanken meer | `garage_naam_test`, `garage_schade_test` |

Samen spelen bij de fixes: de ballontank is van de piloot (wie het spel opende), een gast zit als passagier mee; de bus- en pomptekst is de
eigen HUD; het register verandert alleen spelertekst en de grijze kaart, geen netwerkgedrag.

## Tests (deze ronde, alle groen)

`semitrailer`, `vrachtmarkt` 249, `vrachtkosten` 220, `vrachtruimte`, `busbestuur`, `busride`, `busservice`, `bushud`, `busui`,
`bus_aanhanger`, `bus_aanhanger_botsing` 6/6, `bus_handling`, `busdienst`, `ritbus` 666 (zonder wereld), `coopfiets` 14, `coopfietsrek` 4/4,
`fietsschade` 3/3, `studentenfiets` 32, `bikerider` 8/8, `motorbike`, `balloonflight` 34, `balloonride` 74, `ballonrit` 53, `radiowiel` 92,
`radiochannels`, `radiocontrol` 177, `radio_uit` 84, `radioswitch` 6961, `radiovehicle` 423, `radiogroup`, `fatbikeplanner` 13 (zonder echte
stad), `fatbikedodge` 8/8, `skatefiets` 9, `coopmeerijden`, `coopvoertuigen`, `boerderijwereld` 11/11, `boerderijgast` 5/5, `machines`,
`country_trailer` 8. Overgeslagen zonder wereld: `marktfiets_test`, `garage_kopen_test`.
`coop_coverage_audit` faalt op `game/js/appcount.js` (nieuwe module op main, niet van deze ronde).

## Nog niet bekeken (alleen code/test)

Alles in het echte spel: de fiets uit een rek, de fatbike-missie, de motor en de scooter, beide busbanen (en of de streekbus nu niet meer
grijs is), koppelen en lossen van de oplegger (en of hij botst), tanken met de trekker, de ballon na de fix, het radiowiel. Geen live sessie
met een gast. Geen geluid beluisterd.
