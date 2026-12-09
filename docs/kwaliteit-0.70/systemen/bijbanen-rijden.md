# Kwaliteitsronde 0.70: bijbanen rijden (taxi, bezorgen, krant, vracht, bus, trein, de zes ritten)

Audit voor #1460, 09-12. Bekeken als spelontwerper en speler: werkt elke baan als spel, en kun je hem samen doen ("Farming Simulator met
vrienden")? Bewijs: code, de pakkettests (groen, zie onder) en een eigen botronde in het echte spel (`.scr/rijden.page.js`, zie "In het
spel"). Wat daar niet staat is "nog niet bekeken (alleen code/test)".

Cijfers 1-5: doel, lus, feedback, beloning, samenhang, samen spelen. De cijfers gelden voor de stand ná de fixes in deze branch.

| Systeem | Bestanden | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|---|
| Taxi (Grunn Taxi) | sidejob_taxi.js, taxistatus.js | 4 | 3 | 4 | 2 | 3 | 2 | POLISH |
| Maaltijdbezorger (Hap & Rap) | sidejob_bezorger.js, deliveryteam.js | 4 | 4 | 4 | 4 | 3 | 3 | POLISH |
| Krantenwijk | sidejob_krantenwijk.js, krantenrules.js | 4 | 4 | 4 | 3 | 3 | 3 | POLISH |
| Vracht (Hunze Vrachtvervoer) | sidejob_vracht.js, vrachtmarkt.js, vrachtkosten.js | 4 | 4 | 4 | 4 | 4 | 4 | AF |
| Stadsbus lijn 3 | sidejob_bus.js | 4 | 4 | 3 | 4 | 4 | 2 | POLISH |
| Lijndienst (streekbus) | sidejob_lijn.js, busride.js, buscoop.js, coopbus.js | 3 | 4 | 4 | 2 | 3 | 3 | POLISH |
| De rit naar Tjalke | sidejob_tjalke.js, drachtenrit.js | 4 | 4 | 4 | 3 | 3 | 3 | POLISH |
| Fietssoep | sidejob_bijbaan.js, bijbaanregels.js | 3 | 3 | 2 | 3 | 3 | 1 | HALF |
| Nachttaxi (taxinacht) | idem | 2 | 2 | 2 | 1 | 3 | 1 | HALF |
| Balenrit | idem | 3 | 3 | 2 | 3 | 4 | 1 | HALF |
| Berging | idem | 2 | 2 | 2 | 4 | 2 | 1 | HALF |
| Schoolrit | idem | 3 | 3 | 2 | 3 | 4 | 1 | HALF |
| Melkrit | idem | 3 | 3 | 2 | 3 | 4 | 1 | HALF (was KAPOT, gefixt) |
| Machinist | machinist.js, machinistrules.js, treincabine.js, traindrive.js | 3 | 4 | 4 | 4 | 4 | 2 | POLISH |
| Conducteur en kaartjes | treincontrole.js, kaartjescontrole.js, cooptrein.js | 3 | 3 | 3 | 3 | 4 | 3 | POLISH |

Telling: AF 1, POLISH 8, HALF 6, KAPOT 0. Wat in het spel gestart en (met een bot die het voertuig op het doel zet) afgerond is staat onder "In het spel" (de melkrit was KAPOT en is in deze branch gefixt).

## Wat in deze branch gefixt is

- **Melkrit was vanaf niveau 2 niet te rijden** (`bijbaanregels.js` melkrijder). De tank warmde 0,04 tot 0,07 graad per seconde op; met
  haltes van 220 tot 520 m vroeg niveau 1 al een gemiddelde van 16 m/s inclusief stoppen, en niveau 2 en hoger meer dan de topsnelheid van de
  tankwagen (24 m/s). De melkrit zit in het verhaal (`h4y-melk` 3 rondes, `h14y-melk` 2 rondes): dat was een bijna-softlock. Nu 0,018 tot
  0,022 graad per seconde (niveau 1 ongeveer 6 m/s, niveau 5 ongeveer 15 m/s); `bijbaanregels_test` rekent het per niveau na.
- **Bezorger**: de warmteklok werd met de reeks (0,67x) en regen (1,25x) krapper dan de fatbike kan (7,8 m/s): de dienst mislukte juist bij
  de beste spelers. Nu een vloer op 5,5 m/s over de weg. Een klap telde voor alle volgende rondes als niet-foutloos (`d.bumped` werd niet
  teruggezet). Een gast die alleen zijn eigen bezorgbaan doet telde als zijn eigen helper en kreeg twee adressen ("verdeel ze onderling");
  `sidejobs.js` gastWereld filtert hem eruit, met een test in `sidejobcontext_test`.
- **Streekbus samen** (`sidejob_lijn.js`, `buscoop.js`, `coopbus.js`): `busCoopStart` liep bij de start van de dienst, toen de verse bus nog
  leeg was, dus bij de eerste rit kon geen gast meedoen. Nu doet wie instapt vóór het vertrek van de eerste halte mee en hoort hij zijn rol
  (hulpje: deuren en kaartjes, of reiziger). De eindhalte heeft geen vertrek en werd nooit betaald; nu wel. Tests in `coop/buscoop_test`.
- **Register Samen spelen** (`coopstatus.js`): `bus: werkt` en `lijn: nee` stonden precies verkeerd om. De buscoöp hangt aan de streekbus
  (lijn), niet aan lijn 3 (bus): `sidejob_bus.js` roept coopbus.js nergens aan. Beide staan nu op deels met een toelichting; de test dwingt
  af dat de buscoöp in `sidejob_lijn.js` zit en niet in `sidejob_bus.js`. `de bus` staat daardoor niet meer in "Samen kan nu". Commit
  419bce3b1 (au-samen-spel) raakte deze regels niet; geen dubbel werk.
- **Trein samen**: na een dienst kon een gast nooit meer in die trein instappen (`machinist.js` zette `t.service` terug maar niet
  `t.crew.service`, en `cooptrein.js` neemt de oude waarde over). De conducteur kon de rust van 300 s omzeilen door naar een andere wagen te
  lopen (het zaadje was per wagen, `reset()` wiste `rustTot`); nu hoort de ronde bij de trein. Test in `cooptrein_test`.
- **Teksten**: "druk eerst G" en "druk O" worden `{G}` en `{O}` (`machinist.js`, `traindrive.js`); de krantenwijk-intro zegt `{E}` in plaats
  van "Druk E" en "Je gooit geen tien meter ver" klopte niet bij een bereik van 18 m; lijn 3 zei "sluit de deuren met {O}" terwijl de
  deuren daar vanzelf sluiten; de dronken taxistudent heette Jelle, net als het verhaalpersonage (nu Wybren).

## Samen spelen: elke N-baan en wat er nodig is

Het bestaande model is de vrachtrit: een regel in `coopbijbaan.js BIJBAAN_REGELS` (rol, hulptekst, `positie`, `actie`), een
`helperActie(c, h)` in de baan die de host vanaf de plek van de gast uitrekent, `help: true` in `view()` zodat E van de gast in het voertuig
naar de baan gaat, en de status in `coopstatus.js`. De gast krijgt "Meedoen?", het doel op zijn kaart en per ronde de volle beloning.

| Baan | Nu | Wat nodig is | Bestanden | Grootte |
|---|---|---|---|---|
| Balenrit | nee | Rol bijrijder: E bij stilstand zet de balen vast (de ronde verliest dan een bocht lang geen baal, `s.shift` terug naar 0) of een tweede trekker die zelf balen brengt (`positie: true`). Voor het boerendoel eerst. | sidejob_bijbaan.js (helperActie en help in view), bijbaanregels.js (invoer `vast`), bijbaanhulp.js (soort), coopbijbaan.js, coopstatus.js, tests | S (na de gedeelde haak) |
| Melkrit | nee | Rol bijrijder: E bij een boerderij koppelt de slang aan (de halte telt meteen, de tank koelt 0,5 graad). | idem | S |
| Schoolrit | nee | Rol begeleider: E bij een halte helpt de kinderen (wachttijd 1,5 s naar 0,75 s, extra fooi). | idem | S |
| Berging | nee | Rol bijrijder: E bij het wrak haakt aan (2 s naar 1 s); onderweg niets. | idem | S |
| Nachttaxi | nee | Rol passagier zoals de taxi (`actie: false`); eerst moet er een klant in beeld komen (zie HALF hieronder). | idem plus een klant | S (rol), M (klant) |
| Fietssoep | nee | Tweede koerier zoals de bezorger: `positie: true`, de drops tellen via `afstandNaast` in plaats van de afstand tot het voertuig van de host. | sidejob_bijbaan.js update, coopbijbaan.js, coopstatus.js | S |
| Gedeelde haak voor de zes | - | Eén `helperActie` en `help` in `maak()` die per baan een kleine regel uit bijbaanregels.js aanroept (`hulp(s)`), zodat de zes niet elk een eigen adapter krijgen. | sidejob_bijbaan.js, bijbaanregels.js, scripts/bijbaanregels_test.mjs, scripts/coop/bijbaanrollen_test.mjs | M (eenmalig) |
| Stadsbus lijn 3 | deels | Gast krijgt geen uitnodiging, geen doel en geen taak; wel het loon via de oude deelroute, ook als hij ver weg staat. Snelste weg: `bus` in BIJBAAN_REGELS als passagier (uitnodiging, doel, loon per ronde). Echte taak: lijn 3 op busride en coopbus zetten (deuren, hulpje). | coopbijbaan.js, sidejob_bus.js | S (passagier), L (hulpje) |
| Lijndienst | deels | Uitnodiging en doel voor de gast zonder dubbel loon: een regel in BIJBAAN_REGELS met een uitzondering in `bijbaanBeloning` voor banen die zelf per halte betalen (`coopSlots`). Een gast mag de dienst dan ook zelf starten. | coopbijbaan.js, sidejobs.js (completeRound), sidejob_lijn.js | M |
| Machinist | trein deels | Een gast doet niet mee met een dienst die vanaf het station start: `treindienststart.js` start de dienst bij het instappen en `treincoop.js board()` weigert dan elke gast. Instapvenster zoals de streekbus (tot het vertrek van de eerste halte), of de dienst pas starten met {G}. Gast als machinist: na 0.70. | treincoop.js, cooptrein.js, treindienststart.js | M |
| Kaartjes op het perron | host | Een gast kan zelf geen perronronde starten (open punt #437); de ronde is van de host en het loon gaat via coopDeel mee. | kaartjescontrole.js | M |

Overkoepelend (ontwerpvraag, niet gefixt): elke baan zonder regel in BIJBAAN_REGELS betaalt bij de host via `coopDeel` het volle loon aan
elke verbonden gast, waar hij ook is (`sidejobs.js` completeRound, `coopnet.js deelMetGasten`, sinds #365). Het register zegt bij die banen
"Dit kan alleen in je eigen spel". Dat spreekt elkaar tegen: of de tekst noemt dat je toch loon krijgt, of de oude deelroute geldt alleen
voor wie meedoet. Voorleggen aan de eigenaar (geld zonder iets te doen past niet bij "elke speler gelijkwaardig"). S zodra besloten.

## Taken per systeem

### Taxi: POLISH
- Een passagier krijgt het volle loon ook als hij nooit instapt (`coopbijbaan.js beloningBijbaan` kijkt niet naar de stoel). Alleen wie in de
  taxi zat betaalt mee, zoals `coopSlots` bij de bus. `sidejob_taxi.js` complete, `coopbijbaan.js`. M, nieuw (samen met lijn).
- Loon per minuut is ongeveer de helft van de bezorger terwijl de auto veel sneller is (12 + afstand/35, `sidejob_taxi.js:243`);
  `PAY_GUESS.taxi` in `sidejobs.js` ligt onder wat een lange rit oplevert. Meten met `scripts/lib/playtime_money.mjs`. S.
- Voorzichtige klanten (limiet 14 m/s) krijgen dezelfde krappe klok (11 m/s, 0,67x bij een lange reeks): netjes rijden en op tijd zijn
  kan dan niet tegelijk. `sidejob_taxi.js` ritfase, `sp` per klant. S.
- `complete` geeft geen `flawless` mee: kotsen of comfort 0 telt als foutloos. S.
- Bij een nog niet geladen tegel valt de bestemming op het midden van de plek terug (#1299); opnieuw bepalen zodra de tegel er is. S.
- Een gekochte taxi wordt niet gebruikt (de vracht doet dat wel via `eigenTruckHook`). M.
- Geen geluid bij een klap of bij het kotsen. S.

### Maaltijdbezorger: POLISH
- Zegt de host J op de bezorgbaan van een gast, dan telt zijn plek niet mee (plek 0 zit niet in de verbonden gasten, `bijbaanHelpers`),
  maar hij wordt wel betaald. M.
- Bij een teambestelling blijft de lichtkolom op het eerste adres staan als dat al bezorgd is (`view`, het doel van `d.team`). S.
- De eerste klus van het vak bezorg zegt "Bij de bezorgbus" en "pakjes" (`loopbaan.js`), de baan is maaltijden op een fatbike. S.

### Krantenwijk: POLISH
- Een gemiste brievenbus is niet opnieuw te proberen; de reserve van drie kranten heeft geen functie en `GEEN_STAPEL` wordt nergens gebruikt
  (`krantenrules.js`). M.
- De luie route (container) betaalt alleen op het aantal huizen: eerst raak gooien en dan dumpen levert hetzelfde op; een containerronde
  telt ook mee voor "Elke bus raak". S.
- De worp van een helper gaat altijd met snelheid 0 (`coopbijbaan.js` stuurt alleen x en y), dus een gast gooit op volle fietssnelheid even
  zuiver als stilstaand. S.

### Vracht: AF
- Diepte tegenover de referentie: de markt maakt drie contracten (`vrachtmarkt.js maakAanbod`) maar de rit kiest er zelf één
  (`markt[c.round % 3]`). Laat de speler kiezen (tarief, vracht, laadtijd); dat is de kern van contractwerk. M, wens.
- De leen-trekker staat in beeld als bakwagen met laadbak (model `truck`, `sidejob_vracht.js TRACTOR`): hij moet een oplegger koppelen. Een
  trekkermodel zonder bak. S tot M (asset).
- De bijrijder heeft onderweg niets te doen (alleen laden en lossen). Een kleine taak onderweg (spiegels, de koppelhulp) maakt het samen
  rijden levendiger. S, wens.

### Stadsbus lijn 3: POLISH
- Samen: zie de tabel hierboven (S passagier, L hulpje).
- Bij het Hoofdstation stapt bij de start niemand in; het eerste stuk voelt leeg. S.
- Eén vast rondje van zes haltes zonder opbouw; na een paar keer herhaling. Variatie (spits, omleiding) of opgaan in de lijndienst. M.

### Lijndienst: POLISH
- Loon is per minuut duidelijk lager dan lijn 3 terwijl er meer handwerk is (deuren, knielen, dienstregeling): ongeveer 80 tot 95 euro voor
  acht haltes (`sidejob_lijn.js` complete, `busservice.js`). Meten en rechttrekken. S.
- Een halte waar je te vroeg vertrekt wordt bij samen spelen niet betaald (`depart` komt dan niet); bewust of niet, het staat nergens. S.
- Geen prestatie voor de lijndienst (`sj_bus` geldt alleen voor lijn 3). S.

### De rit naar Tjalke: POLISH
- De bemanning (E) heeft geen controle aan de kant van de host: een gast die niet in de auto zit kan ook helpen (`helperActie` kijkt niet
  naar de plek). S.
- De hulp is drie keer E voor 10 euro elk, zonder moment of keuze; past bij een eenmalige zijmissie, maar is dun. S.

### Fietssoep, nachttaxi, balenrit, berging, schoolrit, melkrit: HALF
Alle zes zijn één generieke adapter (`sidejob_bijbaan.js maak`) op de pure regels: een voertuig en een reeks willekeurige straatpunten van 220
tot 520 m, verder niets in de wereld. De regels zelf zijn goed (soep morsen in bochten, balen verliezen bij zijkrachten, de melktank die
opwarmt), maar de speler ziet het alleen als tekst.
- **In beeld brengen** (M per baan): een wrak om aan te haken en mee te slepen (berging), balen op de wagen die er echt af vallen (balenrit),
  kinderen bij de haltes (schoolrit), boerderijen als melkhalte in plaats van een straatpunt en een fabriek als eindpunt (melkrit), een klant
  die instapt (nachttaxi), een soeppan en klanten aan de deur (fietssoep). Gebruik de bestaande rekwisieten uit het assetregister.
- **Nachttaxi**: loon 6 tot 8 euro basis per rit (`LOON_SCHATTING.taxinacht`), een rit van één straatpunt zonder klant; `tripLen` uit de
  regel wordt niet gebruikt. Loon en ritlengte rechttrekken. S.
- **Berging**: `bump` is altijd 0, dus schade komt alleen van snelheid; botsingen doorgeven zoals bij de vracht. S.
- **Samen**: zie de tabel (gedeelde haak M, daarna S per baan). Balenrit en melkrit eerst (boerendoel).
- Geen eigen geluid per baan (een baal die valt, de tank die klotst). S.

### Machinist: POLISH
- Samen: instapvenster bij een dienst vanaf het station (zie tabel). M.
- `treindienststart.js`: start de dienst niet, dan zit de speler al in de trein maar zegt de reis toch "De trein staat nu niet klaar". S.
- `stationtravel.js`: "druk E en daarna G" als letterlijke toetsen (buiten dit pakket, niet aangeraakt). S.
- Geen prestatie voor de machinist. S.

### Conducteur en kaartjes: POLISH
- Een gast kan zelf geen perronronde starten (#437). M.
- De ronde van de conducteur in de trein en die op het perron zijn twee aparte tellers met dezelfde naam en hetzelfde loon (45 euro voor vijf
  reizigers); een speler ziet niet dat het twee dingen zijn. Eén uitleg in het Loopbanen-scherm. S.

## In het spel

Botronde in Electron (`.scr/rijden.page.js`, slot, wegwerpprofiel): per baan starten, instappen, het voertuig op de markering zetten en
kijken of de baanmodule zelf een ronde afrondt. Uitslag: zie hieronder. De bot rijdt niet zelf; tijd, rijgevoel en beeld zijn dus niet
beoordeeld.

Build: eigen JS van deze branch, gestaged met de wereld van `au-vechten-misdaad` (09-12). De eerste poging startte niets: bij een nieuw spel
loopt de eerste opdracht en `updateContext` stopt elke dienst meteen ("er kwam een missie tussen"); de tweede ronde stopte die opdracht eerst.

| Baan | Gestart, in voertuig | Ronde klaar | Geld (incl. fooi en tempobonus) | Opmerking |
|---|---|---|---|---|
| fietssoep | ja | ja | 68 | drie drops |
| taxinacht | ja | ja | 22 | één punt, geen klant; laagste loon van alle banen |
| balenrit | ja | ja | 180 | een trekker zonder wagen en zonder balen (beeld start-balenrit.jpg) |
| berging | ja | ja | 158 | geen wrak; de baan stond op de terugvalplek bij het Martinikerkhof omdat het Hogeland nog niet geladen was (start-berging.jpg) |
| schoolrit | ja | ja | 102 | geen kinderen in beeld |
| melkrit | ja | ja | 111 | met de nieuwe opwarming "Ijskoud afgeleverd" |
| taxi | ja | ja | 141 | klant, praatje en afrekening kloppen (na-taxi.jpg) |
| bezorger | ja | ja | 93 | ophalen, adres, "Warm bezorgd!" |
| bus, lijn | ja | nee | 0 | de bot bedient geen deuren en wacht geen dienstregeling af (botgrens, geen bevinding) |
| vracht | ja | nee | -9 (ritkosten) | de bot koppelt niet; de leen-trekker is een bakwagen met laadbak die een oplegger moet koppelen (start-vracht.jpg) |
| krantenwijk | ja | nee | 0 | de bot gooit niet (botgrens) |

De bot zet het voertuig op de markering, dus tijden en "Bliksemsnel" zeggen niets over het echte tempo. Wel gezien en gefixt: de eerste
melding van de zes ritten noemde het bedrijf twee keer ("Taxi Noordoost: Taxi Noordoost: de meter loopt"). Nieuw als taak: het model van de
leen-truck van de vracht (een bakwagen met laadbak in plaats van een trekker) en het beeld van de zes ritten (zie HALF).

## Tests die groen zijn

coopstatus, coop/bijbaan, coop/bijbaanrollen, coop/bijbaanparallel, coop/buscoop (met het instapvenster), coop/treincoop, coop/deliveryteam,
cooptrein (met de wagenwissel), bijbaanregels (met de haalbaarheid van de melkrit), bijbaan_loonschatting, drachtenrit, kaartjescontrole,
krantenrules, krantenhud, machinistdienst, machinist_hud, treincabine, treincontrole, treinmissie_controls, gasttrein, vrachtkosten,
vrachtmarkt, busdienst, busride, busui, bushud, sidejobcontext (met de gast-als-eigen-helper), sidejobfeel, taxihud, taxi_zonderweg,
bezorghud, sidejobgate, sidejobprofiel, samenplan, startkaart, activiteitencatalogus, endgame_economie, akte6_aaa, voice_coverage.
`machinist_test` en `perron_trein_test` slaan over zonder provinciecache. `coop_coverage_audit_test` faalt op main al (appcount.js zonder
systeem) en `spec_check` op main al (publicatie.md 0.68.0); niet van deze branch.

## Nog niet bekeken

Met twee echte spelers is niets bekeken: de streekbus met een gast, de trein na een dienst en de bezorgbaan van een gast zijn alleen in
tests gedekt. Rijgevoel, tempo en beeld van alle banen zijn niet door een mens bekeken.
