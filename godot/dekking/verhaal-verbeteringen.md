# Verhaal: generieke verbeteringen

Basis: `godot/integratie-21` (3604a648b). Ontwerp, nog niets gebouwd. Dit is geen roadmap: wat ervan gebouwd of
besloten wordt, hoort als issue op het bord (constitution 7).

## Uitgangspunt

Wat in het eerste kwartier zwak is (wachten, onduidelijk doel, lang reizen, stilstaande gesprekken, steeds dezelfde
missievorm, magere beloning, dunne enscenering) zit in het hele verhaal. Daarom regels en systemen die elke stap in een
keer optillen, niet per missie handwerk.

De cijfers komen uit een analyse van de verhaaldata en de code. Ze zijn niet gespeeld en niet in beeld gezien;
afstanden zijn hemelsbreed. De uitkomsten van het onderzoek naar het eerste kwartier waren bij het schrijven nog niet
binnen.

| Wat | Gemeten |
| --- | --- |
| Hoofdlijn die precies "ga ergens heen en kijk een gesprek" is | 115 van 177 stappen, reeksen tot 9 |
| Aankomstcirkel van 40 m of meer voor een gesprek | 173 van 186 (tot 400 m) |
| Verplaatsingen op de hoofdlijn | ongeveer 1.430 km; 47 boven 10 km |
| Bijbaanstappen zonder baken, route of afstand | 79 (15 op de hoofdlijn) |
| Stappen die met dezelfde kaart "Missie geslaagd" eindigen | alle 337, waarvan 268 geen missie zijn |
| Stappen zonder slotscene, outro of done-zin | 33 |
| Zijverhalen in akte 8 zonder film | 39 van 39 |
| Films zonder muziek | 299 van 303 |

## Wat er al is (niet opnieuw bouwen)

Checkpoints en opnieuw beginnen na mislukken, overslaan na mislukken of lang stilstaan, betaald snelreizen met een rit
van hooguit ongeveer 18 s, gesprekken in de auto (`Gde.Simulation/Story/Talk/Banter.cs`), "Wacht tot vanavond" in het
menu, missietips na twee mislukkingen.

## Ranglijst: nu te bouwen (geen besluit nodig)

Geen nieuwe stemregels, geen wijziging van wat er in het verhaal gebeurt. Impact op de speler eerst, dan omvang (S, M, L)
en risico.

| # | Verbetering | Impact | Omvang | Risico |
| --- | --- | --- | --- | --- |
| V1 | Elk doel een baken: bijbaanstartpunt, dichtstbijzijnde zoekplek; de gevraagde baan licht op de kaart op | hoog | S | laag |
| V2 | "Reis erheen" bij de doelbalk boven 1,5 km, met het bestaande reisvenster en de bestaande prijs | hoog | S | laag |
| V3 | Gesprek begint bij de persoon: heeft een goto een scene als vervolg, dan is de cirkel klein | hoog | S | middel: midden moet bereikbaar zijn |
| V4 | Doelbalk zegt ook waarom: bij een nieuwe stap kort titel en eerste zin van de bestaande lead | hoog | S | laag |
| V5 | Resultaatkaart op maat: klus is geen missie, titel, done-zin, wat je kreeg, tijd en verwondingen, volgende doel met afstand | hoog | M | laag |
| V6 | Startkaart: titel, doel, inzet en beloning als een beeld (missie groot met korte blik op het doel, klus klein) | hoog | M | laag |
| V7 | Vangnet meet voortgang in plaats van stilstand; herinnering noemt richting en afstand; verhaalbaken blijft naast een eigen waypoint | middel | S | laag |
| V8 | Keuze komt terug: "Jij koos ..." op de resultaatkaart en een reactiegebaar | middel | S | laag |
| V9 | Elke stap een afronding in beeld: gezelschap of opdrachtgever zwaait, lacht of steekt een duim op | middel | S | laag |
| V10 | Een terugblik na laden in plaats van kaart plus blad | laag | S | laag |
| V11 | Lijst met zijwerk: gedaan weg, op afstand gesorteerd, afstand en beloning erbij | middel | S | laag |
| V12 | Wachten korter: knop "Wacht tot vanavond" bij het doel; een vasthoudring loopt sneller bij meedoen (tikken) | middel | S/M | middel: vasthoudstappen met aanvallers of tijd |
| V13 | Gids: te voet loopt Tammo of Tessa voor over de route, wacht en kijkt om | hoog | M | middel: padvolgen, filmen en instappen |
| V14 | Gesprekken zonder film krijgen regie (opstelling, camerawissel per spreker, gebaren); dekt akte 8 | hoog | M | middel |
| V15 | Onderweg praten ook echt op lange verhaalritten (bestaande uitwisselingen, kortere afkoeling boven 3 km) | middel | S | laag: herhaling |
| V16 | Zachte score onder films die nu stil zijn, met de bestaande ducking | middel | S/M | middel: mix niet op gehoor beoordeeld |
| V17 | Filmregels op afspeeltijd: niet meer dan drie over-de-schouder achter elkaar, een reactieshot, een handeling in lange films | middel | M/L | middel: elke film verandert |
| V18 | Bewaking: datatest met plafonds (doel zonder baken, cirkel, stap zonder afronding, sprongen boven 10 km, reeksen goto>scene) | indirect | S | laag |

Toelichting:

- **V3**: in code (`StorySystem.Arrive`), niet in de data: te voet hooguit 25 m, in een voertuig 45 m; `GoalReach` blijft
  gelden. De grote straal blijft voor wie iets aankondigt. Test tegen de echte wereld dat elk midden bereikbaar is.
- **V16**: de JavaScript-game zet bij veel spraak de muziek bewust uit (`game/js/sfx/cutmix.js`). V16 wijkt daar zacht van
  af (niveau "laag" of lager). Niet op gehoor beoordeeld; de eigenaar kan het terugdraaien.
- **V17** raakt ook de openingsfilms; die worden op id uitgesloten tot het pakket van het eerste kwartier binnen is.

## Wacht op de eigenaar

| Voorstel | Waarom een besluit |
| --- | --- |
| Ritme-regel: hooguit twee keer "heen en praten", daarna dragen, volgen, rijden met passagier, foto of keuze | verandert wat er gebeurt (canon) |
| Dunne gespreksstappen samenvoegen of als telefoontje of ritgesprek brengen | canon |
| Stappen per streek herschikken; latere flatgesprekken per telefoon; zichtbare voortgang in de flat | canon |
| Gratis of vanzelf reizen voor verhaaldoelen | balans en opzet |
| Verplichte bijbaanrondes terug naar 1 of 2, met een eigen draai per ronde | balans en verhaal |
| Optionele doelen op de kaart met bonusgeld (op tijd, zonder deuk, ongezien) | balans |
| Lager startgeld en een zichtbaar spaardoel | balans en verhaal |
| Vier of vijf zijmissie-sjablonen in akte 8 in plaats van een tijdbalk | verandert de zijverhalen |
| Gevolgen van keuzes die het verhaal veranderen | canon |
| Nieuwe gesproken regels (gids, onderweg, reacties, afronding) | stembudget is bijna vol |
| Tijdslimieten en opbouw van moeilijkheid bijstellen | balans, eerst meten met de spelbot |

## Samen spelen

- V1 t/m V7, V10, V11, V14, V16, V17: lokaal per speler. V1 voedt ook de gast (`Main.Lan.cs` heeft een eigen doel).
- V2: ieder reist zelf.
- V3: iedere deelnemer die aankomt telt, zoals nu.
- V8, V9: de keuze is van de run; kaart en gebaar ziet ieder voor zichzelf.
- V12: de ring is van de run; wie mag werken, mag versnellen. "Wacht tot vanavond" blijft een voorstel aan de groep.
- V13, V15: ieder ziet en hoort het eigen gezelschap.

## Afwegingen

- V1 t/m V4 pakken samen "onduidelijk doel" en "lang reizen" aan met weinig code; die eerst.
- V13 en V14 zijn het grootst in beeld, maar vragen beeldcontrole.
- Zonder de voorstellen onder "Wacht op de eigenaar" blijft de vorm van het verhaal gelijk: het wordt duidelijker,
  vlotter en levendiger, niet afwisselender. Voor afwisseling is de ritme-regel de belangrijkste keuze.
