# Changelog-concept 0.72.0

Regels per werkstroom, nog niet in `CHANGELOG.md`. De coördinator zet ze bij de release onder `## [0.72.0]`.

## Snellere releasegate (ADR 0071)

- Releases en tooling, niet voor spelers zichtbaar: de releasegate gebruikt een groene CI-run op dezelfde commit als bewijs voor de statische fase en draait lokaal alleen de wereldtests en de audits die CI niet dekt (voorheen 54 minuten achter elkaar); de statische fase en de wereldfase draaien tegelijk, terwijl perf, beeld en de verhaaltest exclusief blijven. Nieuw is `release_gate.mjs --stage=ci` voor op `ci/integratie`: het bewijs per commit bewaren en de review van alleen die merge klaarzetten. Bewijs geldt voor precies één commit en zonder bewijs valt de gate terug op de volledige lokale suite. De verplichte AI-review op de releasecommit blijft. Zie docs/RELEASEGATE.md.

## Releasegate: bewijs van eerdere commits, stille perf-meting en hervatten (v072-s03-releasesnelheid, ADR 0072)

- Releases en tooling, niet voor spelers zichtbaar: de releasegate neemt world, perf en elke beeldeenheid over uit een eerdere groene meting als het verschil met die commit de fase niet raakt (een menu, geluid, docs of een scene draait geen wereld en perf opnieuw en van het beeld alleen de basisset en de geraakte groep); `--verify` rekent dat na en keurt het rapport rood als een geraakt bestand het bewijs ongeldig maakt. Bestanden die de data niet kent raken alles.
- De perf-meting weigert met de PID's als er een Electron van het spel, een zwaar node-script of een bouwer draait, of als de CPU boven 15% zit (`--perf-wacht=<min>` wacht); geen nooduitgang, de norm is niet versoepeld. Perf-bewijs hergebruikt de gate alleen van een meting op een stille machine.
- `--stage=auto` toont vooraf wat draait en wat overgeslagen wordt, met reden en een tijdschatting; `--resume` hervat een onderbroken run en slaat groene fasen over; het reviewpakket start naast static en world zodat de reviewers kunnen beginnen terwijl perf en beeld meten.

## Bezit en voetbal (v072-bezit-voetbal)

- Bezit: een pand van een medespeler krijgt in de wereld nu ook een paal met een bord "Van <naam>" in zijn kleur, net als een perceel van een medespeler (#1100).
- Samen spelen: de palen komen uit de claims van de sessie; elke speler ziet de panden van de anderen en zijn eigen panden als "Van jou". Het is per speler, niets is alleen van de host; wie wegvalt of later aansluit krijgt de panden via de bestaande overdracht bij het aansluiten, en een pand dat je zelf bezit blijft altijd "Van jou". Test: bezitmarker_test en bezitcoop_test.

## Levende stad en kwaliteitsmachine (branch v072-leven)

- Verkeer: een auto die je snijdt, tegemoet komt of rakelings passeert reageert nu bij elke ontmoeting op dezelfde manier, voor iedere speler. De opmerking in de tekstballon hoort ook een medespeler die dichtbij rijdt, ook als de speler die het spel opende ver weg is (#1315). Samen spelen: het verkeer blijft van de wereld van wie het spel opende; de reactie hangt nu af van de bestuurder en het moment, dus een hostwissel verandert niets. Het boze gebaar van de bestuurder is voor een gast nog niet te zien (de bestuurdersfiguur wordt per apparaat getekend); niet in beeld bekeken.
- Kwaliteit: een branch die iets raakt wat de speler ziet, wordt bij de merge afgekeurd zonder bewijs dat het beeld is bekeken (regel "Beelden:" in een commit, een beeld in de diff, of "Geen visuele wijzigingen:" met reden). `node scripts/ci/branch_beelden_check.mjs --from=<basis>`, test `scripts/branch_beelden_test.mjs` (#1304). Samen spelen: niet van toepassing, dit is een ontwikkelregel.

## Ontwerp en beeld (v072-ontwerp)

- Prestaties: de framebudgetten per systeem staan nu ook als leesbaar document (`docs/PERF-BUDGETS.md`), gemaakt uit dezelfde data als de waakhond, met het doel van 60 beelden per seconde naast wat nu is toegestaan. Een test faalt als document en data uit elkaar lopen. Het document zegt eerlijk dat 60 beelden per seconde nog niet is aangetoond (#1321). Samen spelen: de budgetten gelden voor iedere speler lokaal; er verandert niets in berichten of voortgang.
- Regie: de twintig belangrijkste scènes (opening, eerste missie, de begindelen van de akten, de finale) staan vast in een lijst met een beeldscène per scène voor de beeldronde. Een test bewaakt dat elke scène shots, een regienoot en geen blokkerende regievondst heeft, en dat geen scène boven de 90 seconden zonder regienoot blijft of nog langer wordt (#1325). Samen spelen: scènes zijn voor iedereen gelijk en het spel dat opende bepaalt de wereld; dit raakt geen spelgedrag. Niet in beeld bekeken en niet door de eigenaar goedgekeurd.

## S02 Techniek zonder beeld

- Opslaan: het spel kijkt nu in kleine stukjes of er iets te bewaren valt, zodat dat geen haperingen in het beeld meer geeft. Je ziet er niets van; bewaren gaat even snel en even vaak als eerst. Dit doet iedereen in zijn eigen spel, ook bij Samen spelen.
- Samen spelen: wie het wachtwoord van een sessie probeert te raden, wordt na vijf foute pogingen in een minuut dertig seconden buitengesloten, ook met het goede woord. Dit geldt voor de hele sessie en alleen de gastheer houdt het bij; er komt geen nieuw recht voor de gastheer bij.
- De vluchtboot van de museumroof krijgt na de openingsscène altijd een vrije koers, ook als je de missie net daarvoor stopt.
- Releases: de gate overslaan kan alleen nog met een vastgelegd akkoord van de eigenaar; zonder dat weigert het releasescript.
- Gezocht blijft na laden bewust op nul, en je loopbaanprofiel hoort bij jou en niet bij een opslagplek. Beide staan nu vast in de regels en in een test.

## Samen spelen: niets alleen voor wie het spel opende (branch v072-s04-samen)

- Verhaal: de korte overgangsscènes tussen twee missies (Tammo en Tessa in de auto, thuis of aan de telefoon) spelen nu ook tijdens Samen spelen, bij iedere medespeler in zijn eigen verhaal en op een rustig moment (#1559). Samen spelen: de scène is ondertitelpraat zonder bewegen, zonder klok en zonder bericht over het net, dus niemand wordt vastgezet of gestopt; wie in een gezamenlijke missie of film zit krijgt hem pas daarna. Test: `scripts/storybridge_test.mjs` en `scripts/coop/gast_verhaal_test.mjs`. Niet met twee vensters bekeken.
- Samen spelen: Iedereen stoppen werkt voor iedereen hetzelfde (#1603). Met medespelers in een lopend spel is het een voorstel aan de groep waar iedereen ja op moet zeggen; wie het voorstelt telt als ja, en stelt een medespeler het voor, dan stemt ook wie het spel opende mee. In de wachtkamer of zonder medespelers stopt het meteen. Samen spelen: de stemming is van de groep, er verandert niets aan geld of voortgang, en wie wegvalt telt niet meer mee. Test: `scripts/coop/stopstem_test.mjs`. Niet met twee vensters bekeken.
- Samen spelen: bij het overdragen van het spel schakelt de nieuwe gastheer pas om als de oude gastheer dat zelf heeft bevestigd, en geeft hij het even snel op als de oude gastheer (15 seconden); een afgebroken overdracht maakt dus geen tweede gastheer meer (#1603). Samen spelen: wie het spel overdraagt blijft gastheer tot de bevestiging er is, niemand verliest geld of voortgang; de overige spelers sluiten pas aan na dezelfde bevestiging. Test: `scripts/coophostwissel_test.mjs`. Niet met twee vensters bekeken.
- Wedstrijden: bij een gelijkspel delen de spelers de plek en krijgt ieder de volle prijs van die plek (#1701). Samen spelen: de prijs gaat per speler naar de eigen portemonnee, de volgende plek schuift door. Test: `scripts/coop/gelijkspel_beloning_test.mjs`.
- Bijbanen: een medespeler die een avond bij een ander werkt bouwt zijn eigen naam op, naast zijn niveau, rondes en verdiensten (#1609). Samen spelen: de naam staat in de eigen opslag van die speler, niets gaat naar een ander. Test: `scripts/coop/gast_reputatie_test.mjs`.

## Sport, water en lucht (branch v072-s06-sport)

- Voetbal: de scheidsrechter geeft voordeel (#1688). Wordt de dribbelaar in de aanvalshelft neergehaald terwijl zijn team de bal houdt, dan klinkt er geen fluit en loopt de wedstrijd door; na twee seconden is het voordeel gespeeld, verliest zijn team de bal eerder, dan volgt de overtreding alsnog met een vrije bal op de plek waar hij viel. Een kaart, een strafschop of een blessure wordt altijd direct gefloten, en in de eigen helft ook. Samen spelen: de regel zit in de wedstrijd zelf en komt via de gewone gebeurtenissen bij iedereen in beeld, zonder nieuwe invoer; wie het spel opende heeft er geen voorrang in. Test: `scripts/voetbalvoordeel_test.mjs`.
- Duiken: onder water staat een ademmeter met de resterende seconden en de diepte in het kaartje onderin (#1689). De meter kleurt niet alleen maar zegt het ook in woorden (adem ruim, adem raakt op, adem bijna op) en verdwijnt aan de oppervlakte. Samen spelen: de adem is van jezelf; een medespeler ziet jouw meter niet en jij de zijne niet. Test: `scripts/duikstatus_test.mjs`.
- Zeilen: het zeil klappert hoorbaar zodra je te dicht tegen de wind in stuurt of de schoot te los laat staan, en het is stil als de schoot goed staat (#1636). Samen spelen: het geluid hoort bij de boot en klinkt bij iedereen in de buurt van die boot; de boot blijft van degene die erin zit. Test: `scripts/zeilbeeld_test.mjs`.

## Voertuigen en openbaar vervoer

- Wrakken (#1696): een wrak dat in open water ligt, zakt weg en verdwijnt, zoals een auto die het kanaal in rijdt. Wat van jou is (je eigen auto, een missieauto, een auto in de garage) blijft. Samen spelen: de wereld draait bij wie het spel opende en geldt voor iedereen gelijk; een wrak naast een meespeler zakt dus ook.
- Treinreis (#1696): het landschap in de reisscène springt niet meer terug of vooruit als de camera van het perron naar het raam en naar de aankomst gaat. Samen spelen: de reisscène is voor ieder lokaal.
- Spookrijder (#1686): bij de ringrace en de Hogelandrit rijdt je beste rit als doorzichtige spookauto mee, en een snellere rit vervangt hem. Samen spelen: het spook is van jezelf, in je eigen opslag; een meespeler die via jou meedoet rijdt geen spook, en een wedstrijd tegen elkaar houdt zijn eigen uitslag.
- Vrachtwagen (#1687): een lange rit meldt het als je een etappe hebt gehaald en wijst dan naar een pauze, en bij het lossen krijg je een cijfer voor het achteruit insteken (1 tot 10, zonder gevolgen voor je loon). Samen spelen: per speler, van de chauffeur die de opdracht nam.
- Lijndienst (#1631): na een rit staat de uitslag op de kaart, met je medaille, het aantal gehaalde halten, je gemiddelde halte-oordeel en de gemiste halten. Samen spelen: de uitslag is van de chauffeur; het hulpje en de meerijders houden hun eigen loon.

## HUD, besturing, toegankelijkheid en taal (branch v072-s14-hud)

- Radio: de zender Tokkie Beats heet nu Bonkbeats, met dezelfde DJ Bonkie en dezelfde muziek (#1617). Samen spelen: de zender is voor iedereen hetzelfde; ieder luistert naar de eigen keuze. De ingesproken regels volgen in de TTS-ronde.
- Taal: een ronde binnen een bijbaan heet overal ronde; klus staat alleen nog bij het Klusjesbord en bij Bezit. Prestaties, de boerderijkaart, de hulp voor een bijrijder en het meubelperk zeggen het nu zo, en de woordcontrole keurt het af als het terugkomt (#1657, #1674). Samen spelen: geen verschil, het is tekst.
- Taal: de instelling heet overal Minder beweging; de woordcontrole keurt de oude naam af in speltekst (#1657). Samen spelen: lokaal per speler.
- Uitleg: wie voor het eerst een wapen in de hand heeft, krijgt één kaart over richten, aanvallen en wisselen, en dat berovingen alleen een deel van je geld kosten (#1615). Samen spelen: elke speler krijgt de kaart voor zichzelf en één keer per apparaat, ook als je meespeelt.
- Politie: het waarom van een ster staat klaar als icoon met een korte naam (voetganger, getuige, schade, schieten, verkeer, inbraak, politie, dronken) en de sterren raken zichtbaar vol; het tekenen volgt (#1675). Samen spelen: ieder ziet het waarom van de eigen laatste ster.
- Start: het plan voor hoogstens twee keuzeschermen bij een nieuw spel (eerst Alleen of Samen, dan moeilijkheid, toegankelijkheid en besturing met elk een standaard) staat klaar als gegevens; het aansluiten volgt na een beeldronde (#1595, #1615). Samen spelen: de keuze is lokaal; de Samen-stappen na het kiezen van Samen blijven zoals ze zijn.

## Economie, Bezit en kleding (v072-s15-economie)

- Samen spelen: de groepsbonus is voortaan hoogstens anderhalf keer je eigen loon. Met twee spelers krijgt iedereen 50% meer; een derde of vierde speler maakt het per persoon niet meer, zodat het eindspel niet te snel leeg is. Twee spelers samen verdienen nog steeds drie keer zoveel als één speler (#1648).
- Samen spelen: iedereen verdient zijn eigen norm en bewaart het geld, de kast en de voortgang in zijn eigen spel; niets hangt af van wie het spel opende. Test: groepsbonus_norm_test.
- Kleding: Tammo en Tessa houden elk hun eigen kast, en een medespeler die je kleding ziet, krijgt er niets van in zijn eigen kast. Test: kast_per_speler_test (#1639).
- Boerderij: een werkcruise houdt de trekker op de werksnelheid van de taak, zodat je kunt sturen en kijken. Remmen, achteruit of het veld verlaten zet hem uit. Hij is van de speler zelf, ook als gast; hij is nog niet aan een knop gekoppeld (#1633).
- Wijken: het klussenbord kan de klussen per wijk tonen, met de wijk waar je staat bovenaan. Het is van jou alleen en wordt niet gedeeld (#1671).
- Zomerprogramma: records van medespelers staan naast je eigen record, alleen met de spelnaam, en een sprong kan een afstandsrecord geven. Nog niet op een scherm (#1672).

## Bijbanen, politie, straat en telefoon (branch v072-s16-bijbanen)

- Politie: een tweede getuige van een schot of een ontploffing laat de politie je van één naar twee sterren brengen, nooit hoger en nooit bij diefstal of schade; met een pauze van twintig seconden (#1680, #1684). Samen spelen: het niveau en de pauze horen bij de speler die schoot, een medespeler houdt zijn eigen niveau. Test: `scripts/getuigesterren_test.mjs`. Niet in beeld bekeken.
- Politie: de kegels waarin de politie je ziet, een boete aan het raam bij kleine overtredingen en de snelheidslimiet met een woord erbij staan als regels klaar, het tekenen volgt (#1684). Samen spelen: de kegels en de boete horen bij de gejaagde speler en zijn eigen geld. Test: `scripts/zichtkegel_test.mjs`. Niet in beeld bekeken.
- Taxi: de volgende klant staat vaker dichtbij, de fooi die je klant nu zou geven staat tijdens de rit op de strook, een teller telt je foutloze ritten achter elkaar en er zijn vier nieuwe klanten (#1676). Samen spelen: iedereen rijdt zijn eigen dienst met zijn eigen teller en fooi. Test: `scripts/taxiklanten_test.mjs`. Niet in beeld bekeken.
- Inbreken: de bewoner heeft een meter voor gezien worden, een klok voor het telefoontje en een balk voor zijn slaap, en bij de deur hoor of zie je een hint of er iemand thuis is (een op de zes hints klopt niet) (#1677). Samen spelen: de bewoner en zijn meter horen bij de speler die inbreekt, niemand deelt een klus. Test: `scripts/inbraakmeter_test.mjs`. De meter is nog niet getekend.
- Een dag in Grunn: na elke nacht die een dag toevoegt toont het bed wat je die dag deed, en een safehouse dat je nog niet hebt kan je spaardoel in Te doen zijn (#1683). Samen spelen: elke speler heeft zijn eigen ochtendmeting en zijn eigen spaardoel; de dag is gezamenlijk, het overzicht niet. Test: `scripts/dagstaatbed_test.mjs`. Niet in beeld bekeken.
- Straat: in een veroverde buurt groeten voorbijgangers je soms als burgemeester, en wat je op straat doet (iemand helpen, op het voetpad rijden, claxonneren naar een passant) beweegt je naam met een plafond per dag (#1679). Samen spelen: of een buurt veroverd is hangt van je eigen voortgang af, en de dagtelling staat op je eigen spel. Test: `scripts/buurtgroet_test.mjs`. Niet beluisterd; alleen tekst.
- Telefoon en foto: auto, boot, heli en taxi laten komen (met een plek, een prijs naar afstand en een reden als het niet kan), een herkenningspunt dat in beeld staat telt als gekiekt, het kader krijgt de plaatsnaam en omstanders filmen je (#1685, #1678). Samen spelen: de telefoon werkt in het eigen spel en betaalt van het eigen geld; foto's en lijstjes zijn per speler. Test: `scripts/fotodoel_test.mjs`. De contacten en de camerakoppeling zijn nog niet gebouwd.

## Verhaal: Westerkwartier en Gorecht (#1384)

- Drie nieuwe optionele verhaalstappen in het Westerkwartier, na de scheve toren van Bedum: een rotonde bij Leek waar twee dorpen al veertig jaar ruzie over hebben (Jikke Mulderij van de heemkundekring), een pannenkoekenschip aan het Leekstermeer dat nooit vaart (Hielke Wijbenga) en een bankje langs een houtwal bij Niekerk (dorpsdichter Hennie Zwiers). Alle namen en De Stroopkist zijn verzonnen; de dorpen en het meer zijn echt.
- De stappen zijn een kans om even rustig rond te kijken: het verhaal gaat zonder door, ze staan open onder Te doen en tellen mee als je ze speelt. Een bestaande save raakt niets kwijt: wie al voorbij het midden van het verhaal is, krijgt ze als gedaan.
- De nieuwe regels hebben nog geen stem; ze staan als ondertitel in beeld tot ze zijn ingesproken.
- Samen spelen: de stappen zijn van wie ze zelf speelt (eigen voortgang per speler). De wereld blijft van wie het spel opende; een gast doet mee als hij zelf bij de plek komt en leest dezelfde tekst. Wie wegvalt of later aansluit speelt de stap alsnog in zijn eigen verhaal. Er gaat niets over het net.

## Verhaal: cutscene-regie (#1146)

- De laatste belangrijke vondsten van de cutscene-controle zijn weggewerkt of met een reden uitgezonderd; waar de regie nog bekeken moet worden in beeld, staat dat in het issue.

## Vrachtwagenchauffeur (mini-sim)

- Vrachtwagen (#1572, #1573): in Instellingen > Spel staat nu de schakelaar Vrachtwagen realistischer. Aan: je rijdt twee keer zo lang door voor een pauze verplicht is en de rijdag is twee keer zo lang, dichter bij de echte rij- en rusttijden; uit blijft de snelle spelversie. De keuze geldt bij het begin van elke rit, ook voor een tachograafstand uit je bewaarde spel. Samen spelen: de schakelaar is van jezelf en geldt alleen voor jouw rijtijden en pauzes; een meespeler in dezelfde wagen houdt zijn eigen tachograaf, en wie wegvalt of later aansluit verliest of wint er niets mee.

## Radio: DJ's met meer te zeggen (#1650)

- Elke zender met een eigen DJ heeft nu twaalf eigen zinnen: Nachtjazz Radio, Wierde Radio, Tokkie Beats, Ruisradio, Radio Noordkust, Veenvuur FM en Stadion FM. Je hoort dezelfde zin dus veel later terug.
- De zinnen en de korte zenderintro's zijn klaar om in te spreken. Tot dat gebeurd is staan ze als ondertitel in beeld, met een zacht gemurmel erbij, net als eerder.
- Samen spelen: de radio is van iedere speler zelf; je hoort alleen de DJ van de zender die jij hebt gekozen. Er gaat niets over het net.

Regels per squad; de coördinator voegt ze samen onder `[Unreleased]` in `CHANGELOG.md`.

## S05 Samen spelen: gelijken, voorspelling en echte vensters

- Samen spelen: je eigen poppetje reageert nu direct op je toetsen, ook als de verbinding traag is. Het spel rekent je lopen vooruit en trekt je zacht terug als de ander iets anders ziet (muur, teleport). In een voertuig, onder water of in een scène blijft alles zoals het was. (#1697)
- Samen spelen: aan het einde van de sessie zie je een overzicht van jullie avond: hoe lang, wat jullie deden, wie het vaakst won en wat jullie samen besloten (slapen, reizen, een filmpje overslaan). Het blijft op je eigen scherm en wordt niet bewaard. (#1690)
- Samen spelen: met Z zeg je Moi tegen de anderen. Het volgt dezelfde keuze als de andere snelle zinnen (aan te zetten in Instellingen) en je kunt een speler dempen of blokkeren. (#1690)
- Samen spelen: je kunt naar een andere speler reizen; je landt naast hem, het kost niets en de tijd van de dag springt niet. (#1690, de keuze op de kaart vraagt nog beeld)
- Samen spelen: Kijk daar (9) wijst op je kaartdoel of een voertuig vlak voor je, in plaats van altijd een stuk vooruit. (#1690)
- De straat: voetgangers die schrikken rennen nu in plaats van te joggen en kiezen de stoep boven het asfalt, zodat ze minder onder het verkeer door vluchten. Geldt voor het gevaar van elke speler. (#1627)

## Samen spelen: gelijken, ronde 2 (v072-s05b-gelijken)

- Samen spelen: als de speler die het spel draait wegvalt of het overdraagt, blijft het landwerk zoals het was: welk werktuig aan welke trekker hing, of de aftakas aanstond, de stand van de hef en de lading op de aanhanger. Wie de boerderij zelf heeft krijgt het terug; van een ander komt niets mee, want elke speler heeft zijn eigen boerderij. (#1474, #1476)
- Samen spelen: reizen naar een andere speler werkt voor iedereen gelijk. Je kiest uit wie er te voet staat (wie neer ligt of nog laadt staat er niet bij), je landt naast hem, het kost niets en de tijd van de dag springt niet. Een korte wachttijd voorkomt dat je heen en weer springt. (#1690, de keuze op de kaart vraagt nog beeld)
- Samen spelen: het overzicht aan het einde van de avond is nu ook als kaart beschikbaar met vaste vakken (kop, wie meededen, wat jullie deden, wie won, wat jullie besloten). Het blijft op je eigen scherm. (#1690, het scherm vraagt nog beeld)
- Samen spelen: een gast die zelf een auto, bus of vrachtwagen bestuurt, kan zijn eigen voertuig direct voelen sturen; de host houdt het laatste woord bij een botsing of sprong. Nog niet aangesloten op het beeld. (#1697)
- Samen op de boerderij: een gezelschap op het erf deelt de teambonus van elke levering, naar wie het erf bewerkte. Een oogstwedstrijd tegen elkaar rangschikt op kilo's en geeft prijsgeld per plek als nieuw geld; niemand legt iets in en niemand verliest iets. De wedstrijddag van een voetbalclub volgt zodra de sportkant erop aansluit. (#1380)

## Gebouwen en interieurs (v072-s08-gebouwen)

- Woningbord: een woning met één kamer staat nu als "1 kamer" op het bord en bij de keuzekaart (was "1 kamers"), en de oppervlakte staat als m². Samen spelen: het aanbod is voor iedereen gelijk en komt uit de pand-id; alleen de weergave verandert. Op het bord in beeld gezien: de oppervlaktes lopen nu uiteen (48 tot 173 m²) in plaats van allemaal 260 m² (#1705).

## Gebouwen en interieurs, vervolg (v072-s08b-gebouwen)

- De hal achter de voordeur van jullie flat heeft nu twee liften met stalen deuren, een belpaneel met verdiepingsdisplay en een trappenhuis met een trap en leuning, in plaats van één stalen blok (#1408, #1402). De maten staan in game/js/flathal.js en worden door scripts/flathal_test.mjs bewaakt; alles blijft op heuphoogte zodat de volgcamera de speler niet kwijtraakt. In beeld gezien (hoog zicht op de gang), niet vanaf de speler en niet bij nacht.
- Samen spelen (S08b): het liftportaal is vaste wereldvorm van jullie flat (wie het spel opende bouwt zijn eigen flat, een gast bouwt zijn eigen thuis); er is geen toestand om te delen, dus geen bericht en geen voortgang. Wie de lift neemt, doet dat lokaal zoals voorheen.
- Beeldscenes zitten en inbraak bijgewerkt: zitten op een bankje, in een kerkbank en op een bank binnen is in beeld gelukt (de scène schoof de speler 3 m weg, en zitplekken van een pand worden pas binnen 40 m van de deur aangeboden). De inbraakbewoner staat in beeld in zijn woning; de speler dekte hem zelf af (#1400, #1702). Spelgedrag is ongewijzigd.
- Niet gedaan: de donkere ramen (#1076): bij 6 m zijn de ramen van de beige gevel nog steeds egaal donker. Een blinde winst op het daglicht van de nepkamer (x2,2) liet het beeld ongewijzigd, dus de oorzaak zit elders in de shader of de belichting; teruggedraaid.

## Designsysteem en menuschermen (v072-s13-menus)

- Loopbanen: de wissel Tour of Vakken stond tegen de rand van het paneel en werd daar afgesneden; hij krijgt dezelfde zijmarge als de lijst eronder (#999, #997). Samen spelen: lokaal beeld, geen verschil tussen spelers.
- Foutkaart: bij een onderdeel zonder eigen naam stond er "Een onderdeel (een onderdeel van het spel) is gestopt"; nu staat er "Een onderdeel van het spel is gestopt" (P28). Samen spelen: lokaal, geen bericht.
- Beeldscenes voor de UI-controle bijgewerkt: de Samen-spelen-scenes (wachtkamer, spelerslijst, sessie) hadden een nepsessie zonder `tick` en `removing`, waardoor er een foutkaart over het beeld kwam; de hub-scenes (Hosten en Meedoen) geven eerst naam en akkoord, de telefoonscenes wachten tot de kaart er echt staat, en er is een nieuwe scene voor Spullen > Wapens (#1001, #998, #1174).
- Beeldronde S13 in Electron (1280x720 en 1280x800): pauzemenu, kaart, Verhaal, Activiteiten, Loopbanen, Spullen, Land en bedrijf, Besturing, Instellingen (Toegankelijkheid met Rustig drukwerk), Samen spelen (Spelers), telefoonkaart, minigamebord, stopvenster en winkel zijn bekeken op de agent-kant; zie docs/BESLUITEN-0.72.md voor wat open blijft. Niet door de eigenaar gekeurd.

## Cutscenes, regie en opening (branch v072-s10-cutscenes)

- Scènes krijgen meer adem: de controle meldt nu een ondertitel die als blok van drie of meer regels in beeld komt, een scène van acht of meer beurten zonder één stilte, en een einde dat een harde stop is vlak na het laatste woord (#1658). Het spel zelf had de adempauze aan het einde al; de voorvertoning en de controle rekenden nog met 0,4 s en nu met dezelfde 0,8 s.
- De controle op de regie heeft geen belangrijke vondsten meer: Geesje staat in het openingskader van het slot van de klomp-scène, Tammo komt precies op het begin van zijn slotregel in beeld, en de ondertitel ligt niet meer over Tjeerd en Tammo (#1146).
- Bij de scène op de radio in Haren stond de camera nog te lang stil op de laatste regel; dat is in de voorvertoning rechtgezet (#1658).
- Samen spelen: scènes zijn data en spelen lokaal bij wie meedoet; dit raakt geen spelgedrag. Per rol van de twintig sleutelscènes staat nu vast wie wat ziet en krijgt, wat bij wegvallen en bij later aansluiten gebeurt (scripts/regie/sleutelscenes_20.json, bewaakt door scripts/regie_twintig_test.mjs).
- Niet in beeld bekeken en niet door de eigenaar goedgekeurd: de vier aangepaste camerastanden, de nieuwe ritmeregels (alleen structuur, geen smaak).

## Designsysteem en menuschermen, vervolg (v072-s13b-menus)

- Beeldscenes voor de UI-controle: de wizard Hosten en Meedoen (Wie ben jij en Kamercode) staan nu in beeld, de telefoonkaarten (bericht, nieuws, geld en het inkomende gesprek) worden netjes getoond. Samen spelen: lokaal beeld, geen verschil tussen spelers; de lijst met openbare sessies is bewust niet in beeld gezet (geen netwerk in een beeldrun). (#1001, #998)
- HUD-proef met elf beelden (binnenstad en Hogeland, dag, schemer, Rustig drukwerk, 1280x800, 1920x1080 en 4K, plus Samen spelen met spelerslijst); de galerij in beide standen (normaal en Rustig drukwerk). Niet door de eigenaar gekeurd. (#993, #992)

## S09 Wereld levend, aankleding en stijl (branch v072-s09-wereld)

- Samen spelen: een gast die over een prullenbak, fiets of ander licht ding rent schopt dat nu ook om in de wereld van wie het spel opende; voorheen telde alleen het eigen lichaam van de host (#1661). Wie het spel opende rekent de schop, de andere gasten zien hem via het gewone breekbericht; een gast telt de andere spelers niet zelf mee, dus niets wordt dubbel geschopt. Een schop door een gast verhoogt het opsporingsniveau niet. Test: scripts/breakables_spelers_test.mjs. Niet in beeld bekeken.

## Bugsquad A (v072-bugsa)

- Bijbanen: een save laden ruimt het leenvoertuig van de afgelopen dienst op; het bleef eerder zonder baan in de wereld staan. Samen spelen: het geldt voor het leenvoertuig van de host en van elke gast (elke speler loopt zijn eigen dienst); een eigen truck van een speler blijft staan. Een lading doet iedereen lokaal in zijn eigen spel. Test: scripts/sidejobcontext_test.mjs. (#1605)

## Bugsquad B (v072-bugsb)

- Inbreken: een neergeslagen bewoner ligt weer op de vloer in plaats van onder de grond of onzichtbaar in de woning (#1702). Samen spelen: de bewoner is wereldtoestand; een gast die later aansluit of een medespeler die hem niet zelf sloeg ziet hem nu ook correct liggen (zelfde legNeer-pad); de test is een pure Node-test (scripts/inbraak_legneer_test.mjs), niet met twee vensters bekeken.
