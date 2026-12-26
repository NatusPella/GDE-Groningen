# Merkenregister: namen in en rond GDE Groningen (#62)

Stand: 18 oktober 2026. Dit register hoort bij de constitution in
[AGENTS.md](../AGENTS.md) (punt 2: geen echte merken, bedrijven of personen in
speltekst of beeld). Het is een werkdocument en **geen juridisch advies**. De
check of de eigen naam vrij is in de merkenregisters (EUIPO, TMview, BOIP) staat
apart, en staat nog open: zie [MERKENCHECK.md](MERKENCHECK.md).

## 1. De naam van het spel

| Naam | Wat | Status |
|---|---|---|
| **GDE Groningen – Zomer vol misdaad** | volledige titel (venster, menu, store, credits) | alle rechten voorbehouden ([LICENSE-CONTENT.md](../LICENSE-CONTENT.md#naam-en-logo)); forks gebruiken een eigen naam |
| **GDE** | de reeksnaam; staat voor *Grootste Diefstal Ever* | idem; registercheck open (MERKENCHECK.md) |
| *Grootste Diefstal Ever* | uitgeschreven betekenis van GDE | beschrijvende zin, weinig onderscheidend |
| *vroegere werktitel* | parodie op een bestaande gamereeks | hernoemd; de oude naam wordt niet meer gebruikt en staat ook niet meer in de disclaimer (zie 4) |

De disclaimer (NOTICE.md, README, `game/js/credits.js`) zegt dat GDE een
gratis fanparodie is en niet gelieerd aan of goedgekeurd door een uitgever.

## 2. Verzonnen namen in het spel (selectie)

Alles hieronder is verzonnen. Ze staan niet allemaal in het spel op dezelfde
plek, maar mogen nergens samenvallen met een bestaand merk; het ontbreken van
een treffer in een merkenregister is niet nagegaan (MERKENCHECK.md).

| Groep | Namen |
|---|---|
| Hoofdpersonen en bijrollen | Tammo, Tessa, Jelle Terpstra, Mem Terpstra, Durk & Douwe, Berend Bos, Rikus, Oma Trijntje, Kapitein Klaas, Dokter Dijkstra, Rotor Roelf, Schipper Wiebe, Duivenmelker Bert, Aaltje & Grietje (koeien); volledige lijst: [personages.md](personages.md) |
| Bedrijven | **Dorpshuis Noord** (verzonnen stichting van de bijbaan Herstelploeg), **Wiebelwerk** (het Wiebelwerk-universum), **snackwagen** (Tessa's frietwagen), **Harm Occasions**, **Poen Express** (waardetransport), **Pakkie Nou** (pakketdienst), **Noord-Nieuws** (verslaggeversbus), **Us Mem Vet** |
| Media | **Kiekdoar** (nieuwssite), **Radio Proat** (radio), **G-Music** (muziekzender), **Pompeblêd** (blad) |
| Automerken en modellen | verzonnen merken naar Groninger streekwoorden: Dollard, Eemsmond, Hunze, Lauwers, Wadden, Reitdiep, Oldambt, Eemshaven, Ommelander, Wierde, Terpstra, Tweetakt, Eigen Maaksel (de gebouwde Knutselwagen); held-auto *Fjord Escapade* (zie `game/js/vehiclenames.js`) |
| Winkels en horeca | echte ketens uit OpenStreetMap worden herkend (`CHAINS` in `game/js/shopbind.js`, ruim gekozen) en krijgen een verzonnen naam; echte caféeigenaars krijgen een verzonnen café (`CAFE_NAMES` in `game/js/horeca.js`, zie [LICENTIES.md](LICENTIES.md)) |
| Grappen met een knipoog | *Albert Hijgt* (woordspeling, geen merk), *Henk van Garage*, *Sjoerd van de KEI-commissie* (staan op de allowlist van de audit, met reden) |

## 3. Echte merken die bewust niet voorkomen

De audit (`scripts/text_audit.mjs`, zie 5) zoekt woordgrenzen-vast naar deze
categorieën en laat het op `exit 1` vallen bij een treffer buiten de allowlist:

- **auto**: Volkswagen, Mercedes, BMW, Audi, Toyota, Tesla, Ford, Fiat, Honda, Porsche, Ferrari, Volvo en andere;
- **tech en media**: Google, Apple, Microsoft, Facebook, Instagram, Netflix, Spotify, YouTube, WhatsApp, TikTok, Amazon, Bol.com, Marktplaats, Thuisbezorgd, PlayStation, Xbox, Nintendo, Steam en andere;
- **eten, winkels, kleding**: Coca-Cola, Heineken, Grolsch, McDonald's, Burger King, KFC, Starbucks, Albert Heijn, Jumbo, Lidl, Aldi, Ikea, Hema, Kruidvat, Nike, Adidas en andere;
- **banken en betalen**: Rabobank, ABN AMRO, ING, PayPal, iDEAL, Tikkie, Visa, Mastercard en andere;
- **vervoer, energie, bedrijven**: NS, ProRail, Arriva, PostNL, DHL, Shell, Gasunie, Eneco, Philips, KLM, Rijkswaterstaat en andere;
- **spelreeksen en media**: bekende gamefranchises (zoals Minecraft, Pokémon, Disney, Star Wars en Lego) en regionale en landelijke kranten en omroepen;
- **personen**: bekende politici, sporters, artiesten en leden van het koningshuis (lijst `PEOPLE` in het script), plus eerste-naam-met-achternaam-patronen die op een echt persoon kunnen wijzen.

De lijsten zijn een vangnet, geen uitputtende opsomming van wat er bestaat.

## 4. Echte namen die er wel in staan (bewust)

- **Plaatsen en gebouwen** mogen: straten, bruggen, de Martinitoren, de
  Diepenring, dorpen, stations, de UMCG-gebouwen en andere herkenbare plekken
  uit OpenStreetMap. Voorbeeld op de allowlist: *Gerrit Krolbrug* (een brug,
  geen persoon).
- **Winkelnamen uit OSM** staan alleen in de bronbestanden in `data/`
  (ODbL). In het spel zelf worden ketens vervangen (zie 2).
- **Credits en licenties** noemen derden feitelijk: OpenStreetMap, 3DBAG
  (TU Delft/3DGI), three.js, Bebas Neue, Big Shoulders Display, Electron,
  Google Gemini, OpenRouter en Claude Design. Dat is bronvermelding, geen
  speltekst.
- **De disclaimer** noemt geen andere game of uitgever: hij zegt generiek dat
  er *geen* verband is. De naam van het spel staat onder 1.
- **Platformnamen** (Windows, Mac) staan in de eindkaart van de trailer en in de
  README om te zeggen waar het spel draait.
- Het festival **Noorderzon** (een echt evenement in Groningen, in de kalender) is een aandachtspunt: het personage dat erbij hoorde (Femke) is uit het verhaal geschrapt (#150). De eigenaar beslist of de festivalnaam blijft of een verzonnen naam wordt.
  eigenaar: laat het zo, of vervang door een verzonnen festivalnaam.

## 5. Audit

```bash
node scripts/text_audit.mjs          # bevindingen buiten de allowlist (exit 1 bij een treffer)
node scripts/text_audit.mjs --all    # ook de toegestane, met reden
node scripts/text_audit_test.mjs
node scripts/merkenregister_check.mjs   # sectie 6 klopt met de code (namen, winkelketens, automerken)
```

De audit leest alle stringliteralen in `game/js` (commentaar en console-meldingen
niet), tekst en attributen in `game/index.html`, alle strings in
`game/storydata/script.json` en het `[Unreleased]`-deel van het CHANGELOG, en
controleert op echte merken, echte personen, Engels, winter en "de Grunn".

Stand 20 oktober 2026 (ronde 2, #150): de lijsten zijn uitgebreid met ruim 200 extra merken
(telecom, winkels, kleding, drank, merken van elektronica, jeugdreeksen en tv-programma's),
sporters, politici, artiesten en festivals, extra winterwoorden (dooi, gladheid, gevroren, sleeën),
meer Engelse leenwoorden (respawn, achievements, tutorial, quest) en een nieuwe regel voor
**persoonsgegevens en webadressen** (e-mail, telefoonnummer, IBAN, `http(s)://`, `www.`), ook
in teksten die geen proza zijn. **0 bevindingen**, 105 toegestane gevallen met reden.

Oudere stand 18 oktober 2026: 0 bevindingen, 57 toegestane gevallen, elk met een
reden in `scripts/text_audit_allow.json`. Dertien eerdere bevindingen waren
detectielijsten (de lijst met merken die het script zelf zoekt, `CHAINS` en
`BRANDS` in de code), de platformnaam in de trailerkaart en een kermiskraam
"Oliebol"; ze staan nu op de allowlist met reden.

**Wat de audit niet dekt:** ingesproken audio (de tekst erachter staat wel in de
scripts, de opname zelf is niet gecontroleerd op wat er gezegd wordt), beeld
(logo's op texturen worden in de code gemaakt en zijn niet geaudit), namen in
`data/` en in de OSM-kaarttegels (echte plaatsnamen, bedoeld), en de
registercheck van de eigen naam (MERKENCHECK.md).

## 6. Register met bron en beoordeling

Een rij per verzonnen of op een echte naam lijkende naam die de speler kan zien.
Kolom *Bron* is het bestand waar de naam in staat; `node scripts/merkenregister_check.mjs`
controleert dat elke naam daar nog staat en dat elke winkelketen en elk automerk uit de
code in dit register voorkomt. Kolom *Lijkt op* noemt een echt merk alleen als klank of
woordspeling dat doet. Beoordeling: **ok** (geen gelijkenis), **let op** (klankgelijkenis
met een echt merk; bewuste parodie, op de allowlist, de eigenaar kan kiezen te hernoemen),
**besluit** (echt evenement of echte plek in de speltekst; eigenaarsbesluit, zie 4).

| Naam | Soort | Bron | Lijkt op | Beoordeling |
|---|---|---|---|---|
| Pang & Zo | winkelketen, wapens | `game/js/shopdata.js` | niets | ok |
| Pand & Poen | winkelketen, pandjeshuis | `game/js/shopdata.js` | niets | ok |
| Stoer & Stads | winkelketen, kleding | `game/js/shopdata.js` | niets | ok |
| Knip & Kuif | winkelketen, kapper | `game/js/shopdata.js` | niets | ok |
| Rook & Geluk | winkelketen, tabak en loterij | `game/js/shopdata.js` | niets | ok |
| Nait Duur | winkelketen, avondwinkel | `game/js/shopdata.js` | niets | ok |
| Frituur Vet & Lekker | winkelketen, snackbar | `game/js/shopdata.js` | niets | ok |
| Trap & Toeter | winkelketen, fietsen | `game/js/shopdata.js` | niets | ok |
| Spaak & Band | winkelketen, fietsenmaker | `game/js/shopdata.js` | niets | ok |
| Ome Harm Occasions | autodealer | `game/js/shopdata.js` | niets | ok |
| Knal & Kolder Tuning | tuningwinkel | `game/js/shopdata.js` | niets | ok |
| Bootje Huren | botenverhuur | `game/js/shopdata.js` | niets | ok |
| Spuit & Klaar | spuiterij | `game/js/shopdata.js` | niets | ok |
| Bouwpakhuis | woonwarenhuis (was EIKEA, hernoemd in de kwaliteitsronde 0.70, #1483) | `game/js/shopdata.js` | niets | ok |
| Rotor Roelf | helikopterdealer | `game/js/shops.js` | niets | ok |
| Poen Express | waardetransport (kluiswagen) | `game/js/cashvan.js` | niets | ok |
| Eigen Maaksel | automerk van de gebouwde Knutselwagen | `game/js/vehiclenames.js` | niets | ok |
| Afvalhap | verzonnen afvaldienst, de vuilniswagen (#1460, 19-12) | `game/js/vehiclenames.js` | niets | ok |
| Pakkie Nou | pakketdienst | `game/js/vehiclenames.js` | pakketbezorgers in het algemeen | ok |
| Stapelkist | verzonnen merk van de containerwagen (#1723) | `game/js/vehiclenames.js` | niets | ok |
| Ommelandlijn | verzonnen vervoerder op de 12 m-streekbus (#1723) | `game/js/vehiclenames.js`, belettering op de bus | niets | ok |
| Terpvracht | verzonnen vervoerder op de oplegger (#1723) | `game/js/vehiclenames.js`, belettering op de oplegger | niets | ok |
| Sjouwman Verhuizingen | verzonnen verhuisbedrijf op de verhuiswagen (#1887) | belettering in `game/js/vehicle_truck_variants.js` | niets | nog niet online nagezocht |
| Vrieshoeve | verzonnen koeltransporteur op de koeloplegger (#1887) | belettering in `game/js/vehicle_oplegger.js` | niets | nog niet online nagezocht |
| Waddenwagen | verzonnen vervoerder op de huifoplegger (#1887) | belettering in `game/js/vehicle_oplegger.js` | niets | nog niet online nagezocht |
| Dijktrekker | verzonnen naam van de trekker met oplegger (#1723) | `game/js/vehiclenames.js` | niets | ok |
| Herenfiets | gewone soortnaam (ook Stangfiets), geen merk (#1723) | `game/js/vehiclenames.js` | niets | ok |
| Noord-Nieuws | verslaggeversbus | `game/js/vehiclenames.js` | niets | ok |
| snackwagen | frietwagen van Tessa (komt pas laat in het verhaal) | `game/js/characterdossiers_leads.js` | niets | ok |
| Escapade | held-auto "Fjord Escapade" (Tammo) | `game/js/vehiclenames.js`; de naam staat bewust ook in de tekst van `game/js/missionrequirements.js`, `game/js/missions_akte4.js`, `game/js/prompts.js`, `game/js/spullen.js` en de personagedossiers (`game/js/characterdossiers_leads.js`, `game/js/characterdossiers_story.js`, `game/js/characterdossiers_minor.js`, `game/js/characterdossiers_relations.js`) | klank van "Fjord"/"Escapade" lijkt op een bekend automerk en model | let op |
| Dollard | automerk | `game/js/vehiclenames.js` | de Dollard (baai); geen merk | ok |
| Eemsmond | automerk | `game/js/vehiclenames.js` | gebied; geen merk | ok |
| Hunze | automerk | `game/js/vehiclenames.js` | rivier; geen merk | ok |
| Lauwers | automerk (pick-up Laadbak, toermotor Landloper) | `game/js/vehiclenames.js` | de Lauwers (rivier) en het Lauwersmeer; geen voertuigmerk | ok |
| Wadden | automerk | `game/js/vehiclenames.js` | gebied; geen merk | ok |
| Reitdiep | automerk | `game/js/vehiclenames.js` | rivier; geen merk | ok |
| Oldambt | automerk | `game/js/vehiclenames.js` | gebied; geen merk | ok |
| Lauwers | automerk | `game/js/vehiclenames.js` | gebied (Lauwersmeer); geen merk | ok |
| Kardinge | automerk van de voertuigcatalogus (#1460, 19-12) | `game/js/vehicle_catalog.js` | het park en de wijk Kardinge in Groningen; geen automerk | ok |
| Fivel | automerk van de voertuigcatalogus (#1460, 19-12) | `game/js/vehicle_catalog.js` | de Fivel, een oude rivier in het Hogeland; geen automerk | ok |
| Hogeland | automerk van de voertuigcatalogus (#1460, 19-12) | `game/js/vehicle_catalog.js` | het Hogeland, streek in het noorden; geen automerk | ok |
| Gorecht | automerk van de voertuigcatalogus (#1460, 19-12) | `game/js/vehicle_catalog.js` | het Gorecht, streek ten zuiden van de stad; geen automerk | ok |
| Humsterland | automerk van de voertuigcatalogus (#1460, 19-12) | `game/js/vehicle_catalog.js` | het Humsterland, streek bij Zoutkamp; geen automerk | ok |
| Vierverlaten | automerk van de voertuigcatalogus (#1460, 19-12) | `game/js/vehicle_catalog.js` | dorp en wijk ten noordwesten van de stad; geen automerk | ok |
| Ommelander | automerk van de voertuigcatalogus (#1460, 19-12) | `game/js/vehicle_catalog.js` | de Ommelanden rond de stad (ook de trekker); geen automerk | ok |
| Wierde | automerk van de voertuigcatalogus (#1460, 19-12) | `game/js/vehicle_catalog.js` | een wierde, de woonheuvel; geen automerk | ok |
| Traumaheli Noord | verzonnen dienst, werkgever van Dokter Dijkstra (canonbesluit 13, 13-12; was "het UMCG") | `game/js/characters.js` | niets; het helidek van het UMCG blijft decor | ok |
| Loodsdienst Wadden | verzonnen dienst, de loodsen bij Lauwersoog en de Eems (canonbesluit 13; was "Loodswezen") | `game/js/characterdossiers_bible.js` | niets | ok |
| De oude tabaksfabriek | verzonnen gebouwnaam, de AI-kamer van de bijbaan Robotkok (canonbesluit 13; was "Niemeyer-gebouw") | `game/js/keuzewerk.js` | niets | ok |
| Robotkok Pannenkoek 3000 | bijbaan | `game/js/keuzewerk.js` | niets | ok |
| Eemshaven | automerk | `game/js/vehiclenames.js` | haven; geen merk | ok |
| Tweetakt | brommermerk | `game/js/vehiclenames.js` | beschrijvend woord | ok |
| Albert Hijgt | supermarktbord in Paddepoel | `game/js/paddepoel3d.js` | sterke klankgelijkenis met de grootste supermarktketen van het land | let op |
| Stadsloterij | lot bij Rook & Geluk | `game/js/shops.js` | de landelijke loterij (klank) | let op |
| Grunneger Gokje | kraskaart | `game/js/shops.js` | niets | ok |
| Duivenkraslot | kraskaart | `game/js/shops.js` | niets | ok |
| Zomerzoet | ijssalon | `game/js/vrachtmarkt.js` | niets | ok |
| De Noorderlichters | verzonnen stadsclub in de Euroborg; fans dragen een groen-wit gestreepte sjaal (stadskleuren, geen embleem) | `game/js/fansjaal.js` | geen echte clubnaam, logo of wapen; de echte stadsclub wordt nergens genoemd | ok |
| Dorpshuis Noord | verzonnen stichting (Herstelploeg, bijbaan) | `game/js/stadmissies.js` | geen echte instantie; geen gaswinning meer (eigenaar-besluit 21-11) | ok |
| Wiebelwerk | het Wiebelwerk-universum | `game/js/interieurplan.js` | niets | ok |
| Us Mem Vet | bedrijf/winkel | `game/js/missions_defs.js` | niets | ok |
| Kiekdoar | nieuwssite | `game/js/attention.js` | niets | ok |
| Radio Proat | radio | `game/js/radio.js` | niets | ok |
| G-Music | muziekzender | `game/js/radio.js` | generieke naam; registercheck in MERKENCHECK.md | ok |
| Pompeblêd | blad | `game/js/missionstory.js` | Fries woord voor waterleliebladeren | ok |
| Lichtje Tjoek | lamp bij het Bouwpakhuis | `game/js/furniture.js` | niets | ok |
| Noorderzon | festival en jas (Tessa, kalender, uitrusting) | `game/js/calendar.js` | het echte festival in Groningen | besluit |
| Kiezelweek | verzonnen introductieweek in de kalender (verving de echte KEI-week, #489) | `game/js/calendar.js` | de echte introductieweek | ok |
| Gerrit Krolbrug | brug | `game/js/flavour.js` | echte brug (plaats), vernoemd naar een persoon; staat op de allowlist | besluit |
| Qbuzz | alleen in een codecommentaar bij de stadsbuskleur, nooit in beeld | `game/js/vehicle.js` | echte busmaatschappij | ok (commentaar) |

Vaste namen van huisstijl en personages staan in [personages.md](personages.md). Cafénamen
(`CAFE_NAMES` in `game/js/horeca.js`) en horecanamen (`HORECA_NAMES` in `game/js/shopbind.js`)
zijn losse woorden en zinnetjes ("De Lallende Koe", "de Dorstige Wierde") zonder merk;
de tekstaudit toetst ze mee.

### Echte openbare gebouwen en instellingen (toegestaan als decor, #698)

| Naam | Waar | Waarom toegestaan |
|---|---|---|
| UMCG | `game/js/facilities.js`, `achievements.js` (heli-landing), `storyarc_depth_city_air.js` (het helidek als vertrekplek) | openbaar ziekenhuis, echte plek als decor; geen werkgever meer (canonbesluit 13: de dienst heet Traumaheli Noord); geen merkuiting, geen aanbeveling |
| Euroborg | `game/js/storyarc_nieuw.js`, `storyarc_depth_city_air.js` (de wedstrijden) | openbaar stadion, echte plek als decor; de eigen stand heet "de stand bij het stadion" (canonbesluit 13) |
| House of Groningen | `game/js/home.js`, `intromontage.js`, `ownedvehicles.js`, `banterlines.js` | openbare woontoren in Paddepoel, de woning van de personages; decor, geen bedrijf |
