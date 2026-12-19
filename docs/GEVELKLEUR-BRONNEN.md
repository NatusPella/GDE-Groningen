# Gevelkleur van herkenbare gebouwen: bronnen, methode en werkplan

Aanleiding (eigenaar, 19-12): de dakkleur komt al uit de luchtfoto (`dk`), maar de gevelkleur is een schatting uit bouwperiode, streek en gebruik,
behalve waar OSM `building:colour` of `building:material` staat. Een open bron met gevelkleur per pand bestaat landelijk niet. Daarom meten we de
gevel van de **top 1000 herkenbare gebouwen van de provincie** uit openbare foto's en teksten, en laten die meting boven de schatting gaan.
Het gebouwprofiel ([GEBOUWEN-REALISME.md](GEBOUWEN-REALISME.md), `game/js/buildingprofile.js`) gebruikt het; de rest van de gebouwen houdt de schatting,
met een optionele buurtprior uit dezelfde metingen. Alles gebeurt tijdens de ONTWIKKELING (constitution 4: openbare gegevens ophalen buiten het spel,
zonder spelergegevens, nooit door het spel zelf); het spel leest alleen twee kleine bestanden in de repo.

## Wat er in de repo staat

| Bestand | Inhoud | Grootte |
|---|---|---|
| `game/data/gevelkleuren_landmarks.json` | per gebouw: OSM-id, plek (wereldmeters), gevel- en bijkleur (RGB als getal), materiaal, betrouwbaarheid 1-3, bronvlag. Geen namen. | 48 kB |
| `game/data/gevelkleuren_buurten.json` | optionele buurtprior: cellen van 400 m met >= 3 gemeten gevels (mediane kleur, overheersend materiaal) | 1 kB |
| `game/data/gevelkleuren_overrides.json` | handmatig nagekeken correcties (zie "Controle door kijken") | 25 kB |
| `docs/GEVELKLEUR-FOTOLOG.md` | per fotokleur: de Commons-pagina, de licentie en de handle (gegenereerd) | |
| `docs/gevelkleur-galerij.html` | per gebouw een kleurvlak naast de bronbeschrijving, alleen links (gegenereerd) | |
| `game/js/facadecolour.js` | zoeken op plek (binnen 15 m van het midden van de voetafdruk), de DS3-fitToBand-stap, de buurtprior en de laders | |
| `scripts/world/top_gebouwen.mjs`, `gevel_fotos.mjs`, `gevel_kleur.mjs`, `gevel_tekst.mjs`, `gevel_bouw.mjs` | de keten (hieronder) | |
| `scripts/gevelkleur_test.mjs` | schema, bereiken, bronnen en licenties, dekking, DS3-band, "landmarkkleur is leidend" | |

Bronvlaggen: `foto` (hoofdafbeelding van het Wikidata-item op Commons), `foto-plaats` (een buitenopname van Commons rond de plek), `tekst` (materiaalbeschrijving
uit de Nederlandse Wikipedia of het Rijksmonumentenregister), `osm` (`building:colour` of `building:material`), `prior` (de buurt of het soort gebouw), `mapillary` (straatbeeld, bevestigd bij het nakijken).
Betrouwbaarheid: 1 onzeker (weinig gevel in beeld, meerdere gebouwen, of alleen een prior), 2 bruikbaar, 3 duidelijk.

## Bronnen en licenties

| Bron | Gebruik | Licentie | Verzoeken |
|---|---|---|---|
| Wikimedia Commons (API, miniaturen van 500 px) | foto per gebouw | alleen CC0, CC BY, CC BY-SA en publiek domein; NC/ND wordt geweigerd | <= 1 per seconde per proces, `GDE-Groningen-dev/1.0` |
| Wikidata (SPARQL, `wbgetentities`) | kandidaten, bekendheid (aantal sitelinks), hoofdafbeelding (P18), rijksmonumentnummer (P359) | CC0 | idem |
| Nederlandse Wikipedia (extracten) | materiaaltekst | CC BY-SA 4.0 (alleen een trefwoordclassificatie, geen tekst overgenomen) | idem |
| Rijksmonumentenregister (RCE) | materiaaltekst bij het monumentnummer | CC0 (RCE-open data); alleen een trefwoordclassificatie | idem |
| Mapillary (Graph API v4, beelden van 1024 px) | straatbeeld per gebouw (proef, 7 gebouwen in het bestand) | CC BY-SA 4.0 (bijdragers van Mapillary); alleen een afgeleide kleur bewaard | <= 2 per seconde, token alleen via `scripts/lib/mapillary_token.mjs` |
| OpenStreetMap (lokaal extract) | de panden, `building:colour`, `building:material`, `ref:bag` | ODbL | geen (lokaal) |

De foto's zelf komen **niet** in git: de miniatuur staat tijdens de meting in `data/cache/gevelkleur/img` (gitignored) en alleen de gemeten kleur gaat de repo in.
Naamsvermelding volgens de licentie: het fotolog noemt per foto de Commons-pagina, de licentie en de **handle** (de Commons-gebruikersnaam zoals de bron die toont;
geen echte namen opgezocht of toegevoegd, constitution 4). Het databestand bevat geen namen van gebouwen of bedrijven, alleen OSM-ids.

## De keten

```
OSM-tegels ─> top_gebouwen.mjs ─> top1000.json ─> gevel_fotos.mjs ─> miniaturen + bronlog ─> gevel_kleur.mjs ─> kleur_foto.json + contactbladen
Wikidata   ─┘                                       (Commons, 1/s)                            (maskers, k-means)       │
                                                                                                                      v
Wikipedia / Rijksmonumentenregister ─> gevel_tekst.mjs ─> tekst.json ───────────────────────────────────────> gevel_bouw.mjs ─> game/data/*.json
OSM-tags ──────────────────────────────────────────────────────────────────────────────────────────────────────┘     (+ overrides, fotolog, galerij)
```

Alle tussenbestanden staan in `data/cache/gevelkleur` (gitignored). Opnieuw maken: `node scripts/world/top_gebouwen.mjs --osm=<tegelmap> --fetch`, dan `gevel_fotos.mjs`
(hervatbaar), `gevel_kleur.mjs`, `gevel_tekst.mjs`, `gevel_fotos.mjs --alt --part=k/n` met `gevel_kleur.mjs --alt`, en `gevel_bouw.mjs`.

**1. Selectie (`top_gebouwen.mjs`).** Alle panden uit de OSM-tegels (438.000) worden gekoppeld aan Wikidata-items binnen het pand of binnen 15 m van het midden van de voetafdruk.
Score: soort (kerk, kathedraal, molen, kasteel, station, stadhuis, universiteit, ziekenhuis, theater, museum, stadion en meer, met gewicht), naam, `historic`, oppervlak, en
per Wikidata-item `2,5 x log2(1 + sitelinks)` voor bekendheid, +1,5 voor een rijksmonument en +2 voor een hoofdafbeelding. Verdeling: eerst de beste 250 binnen 4,5 km van
het centrum van Groningen (nu 331 in de lijst), daarna de rest op score over de hele provincie. De bij naam genoemde landmarks (Martinitoren, Martinikerk, Goudkantoor, Stadhuis, Provinciehuis, Hoofdstation, Euroborg, Groninger Museum, Academiegebouw, Der Aa-kerk, Forum, Prinsenhof, de borgen, Bourtange, Korenbeurs, Stadsschouwburg en meer) krijgen +12 en staan er altijd in als OSM een pand met die naam kent (Euroborg en de Der Aa-kerk staan niet als benoemd pand in de OSM-tegels). Windturbines zijn geen panden en vallen af. Elk gekozen pand heeft een
OSM-id (en waar bekend het BAG-pand-id via `ref:bag`), en de plek is het midden van de omhullende rechthoek van de voetafdruk, zoals het profiel hem gebruikt.

**2. Kleur uit foto's (`gevel_kleur.mjs`).** De Python-venv van de repo (`data/cache/venv`) heeft geen PIL of numpy en pip kon in de afgeschermde omgeving niet installeren
(geen tijdelijke map); daarom is de analyse in Node geschreven met de bestaande JPEG-lezer (`scripts/lib/jpeg_decode.mjs`). Per foto (verkleind tot 120 pixels breed):

1. **Maskers.** Lucht: vulling vanaf de bovenrand van blauwe of laagverzadigde lichte pixels (niet lager dan 62% van het beeld). Groen (tint 65-175 graden): bomen en gras.
   Grond: de onderste 12% en laagverzadigde donkere vlakken onderin. Ramen: donkere vlakken en donkerblauwe weerspiegelingen. Overbelicht: wit zonder tint.
2. **Belichting.** De grijswaardereferentie is het gemiddelde van de laagverzadigde lichte luchtpixels (wolken); de kleurzweem wordt daarmee rechtgezet met een begrensde winst (0,88 tot 1,12 per kanaal).
3. **Clusters.** k-means (k = 4, deterministisch begin op de helderheidskwantielen) op de gevelpixels in de middenzone. Een duidelijk warm cluster (baksteen, zandsteen; minstens 20% van de pixels,
   verzadiging >= 0,2) gaat voor het grootste, omdat dak, schaduw en straat het gemiddelde anders naar grijs trekken. De bijkleur is het grootste overige cluster (>= 12%).
4. **Materiaal** met eenvoudige regels op tint, verzadiging en helderheid: baksteen rood, oranje, bruin, donker (paars), geel; pleister wit en crème; natuursteen (zandsteen); beton; glas en staal; hout; metaal (zink).
5. **Betrouwbaarheid.** 1 bij minder dan 30% gevelpixels of een hoofdcluster onder 28%, zonder lucht in beeld (waarschijnlijk een binnenopname of detail), met een blauw hoofdcluster (water of lucht) of een titel
   met binnen-, detail- of kaartwoorden; 3 bij >= 45% gevel en een hoofdcluster >= 40%; anders 2. Een foto van de plek (niet de hoofdafbeelding) verliest een niveau.

**3. Foto's zoeken (`gevel_fotos.mjs`).** Eerst de hoofdafbeelding (P18) van het Wikidata-item, 40 titels per verzoek. Daarna per gebouw zonder zo'n foto de dichtstbijzijnde
Commons-opname rond de plek (straal 35-90 m, titels met interieur-, orgel-, kaart- en detailwoorden worden overgeslagen). **Tweede ronde (`--alt`)** voor gebouwen zonder zekere kleur: tot 5 kandidaten,
de beste op betrouwbaarheid; betrouwbaarheid 2 alleen bij een sterke gevel (3) of als twee kandidaten dezelfde kleur geven (binnen 45 RGB). Daarnaast `--alt --cat`: voor gebouwen met een Wikidata-item met een Commons-categorie (P373) tot 8 foto's uit die categorie, en `--wiki`: het Wikipedia-artikel binnen 120 m dat bij naam of soort past, met zijn artikelafbeelding en materiaaltekst. Zwart-wit foto's (gemiddelde verzadiging < 0,05) tellen niet; een beeld dat voor meer dan 60% uit lucht of wit vlak bestaat krijgt betrouwbaarheid 1. Een kandidaat wordt alleen gebruikt als hij bij het nakijken is bevestigd (`_altBevestigd`).

**4. Tekst (`gevel_tekst.mjs`).** Waar geen foto bruikbaar is: de nl-Wikipedia-inleiding van het Wikidata-item, daarna de omschrijving in het Rijksmonumentenregister (monumentnummer uit P359), geclassificeerd op
trefwoorden ("rode baksteen", "wit gepleisterd", "Bentheimer zandsteen", "gele baksteen" enzovoort). De tint komt dan uit de mediane gemeten kleur van dat materiaal in de foto's met betrouwbaarheid >= 2.
Een genoemd materiaal weegt zwaarder dan een onzekere fotokleur (betrouwbaarheid 1).

**5. Samenvoegen (`gevel_bouw.mjs`).** Per gebouw de beste kandidaat: override, foto, kandidaatfoto, tekst, OSM-kleur, OSM-materiaal; anders de prior (mediaan van de gemeten gevels binnen 500 m, minstens 3, anders de gebruikelijke gevel van
het soort gebouw). Daarna de buurttabel (cellen van 400 m met >= 3 metingen), het fotolog en de galerij.

## Controle door kijken

Contactbladen van 12 miniaturen met het berekende hoofd- en bijkleurvlak en de betrouwbaarheid, genummerd (`data/cache/gevelkleur/bladen`, niet in git). Alle bladen met betrouwbaarheid 1 zijn bekeken (28 bladen, 329 foto's), plus steekproeven van de rest:
drie rondes van 4, 8 en 3 bladen met betrouwbaarheid 2 en 3 (**180 gebouwen**, ruim boven de gevraagde 120), en daarna alle foto's die door de aangescherpte regels naar betrouwbaarheid 1 zakten (8 bladen, 92 foto's). Samen 43 van de 71 bladen met hoofdfoto's,
plus 12 van de 18 bladen met kandidaten uit de omgeving, 2 bladen met Wikipedia-afbeeldingen, 1 blad met naamzoekresultaten en 5 bladen met Mapillary-resultaten. Foutenquote:

| Groep | Bekeken | Fout of bijgesteld | Quote |
|---|---|---|---|
| Hoofdafbeelding, betrouwbaarheid 1 (eerste ronde) | 329 | 68 verkeerd onderwerp (binnenopname, landschap, ander gebouw), 96 kleur te grijs of te donker (met de hand gecorrigeerd), 53 bevestigd, 112 niet gemarkeerd | 50% fout of bijgesteld |
| Idem, na de aangescherpte regels (naar betrouwbaarheid 1 gezakt) | 92 | 20 verkeerd onderwerp, 72 goed onderwerp met een met de hand gezette kleur | 22% verkeerd onderwerp |
| Hoofdafbeelding, betrouwbaarheid 2 en 3 (steekproef, 3 rondes) | 180 | 42 fout (kleur olijf of grijs door groen en schaduw, donker pleister als baksteen, verkeerd onderwerp) | **23%** |
| Kandidaat uit de omgeving, betrouwbaarheid 2 en 3 | 85 | 45 afgekeurd, 40 bevestigd | 53%; daarom alleen na bevestiging gebruikt |
| Kandidaat uit de omgeving, betrouwbaarheid 1 | 60 (5 bladen) | 35 bruikbaar onderwerp (kleur met de hand gezet, meest molens en kerken), 25 afgekeurd | 42% |
| Wikipedia-afbeelding van het gebouw | 20 | 3 afgekeurd | 15% |
| Commons-naamzoekopdracht | 6 | 4 afgekeurd | 67% (maar 6 resultaten in totaal) |

**Systematische fouten die de steekproef liet zien, en wat er aan is gedaan** (de uitkomst na de aanpassing is niet opnieuw met een steekproef gemeten):

1. *Pleister en helder gevelwerk kwam donker en olijf uit*: het warme cluster (dakpannen, kozijnen) ging voor het grootste, lichte cluster. Nu geldt de warme voorkeur alleen voor een cluster met helderheid >= 0,38.
2. *Groen en olijf op de gevel*: tuinen, bomen en klimop lekten door het groenmasker (tint 65-175 graden). Het masker begint nu bij 55 graden met verzadiging > 0,12, en een beeld waarvan meer dan de helft groen is krijgt betrouwbaarheid 1.
3. *Gevels in de schaduw zijn te donker en te grijs*: `liftShade` tilt een meting met helderheid onder 0,42 met een factor tot 1,3 op (hoogstens tot 0,62); de wereldkleur is een albedo bij zonlicht.
4. *Zwart-wit foto's* (gemiddelde verzadiging < 0,05) tellen niet; *beelden die voor meer dan 60% uit lucht of wit vlak bestaan* (posters, tekeningen, beelden) krijgen betrouwbaarheid 1.
5. *Reclame, borden en andere onderwerpen*: niet algoritmisch op te lossen; daarvoor blijft het nakijken en de lijst `verwerp`.

Fouten zijn gecorrigeerd in `game/data/gevelkleuren_overrides.json` (206 gebouwen): `verwerp` (de foto is een binnenopname, een landschap of een ander onderwerp; dan beslist de tekst, OSM of de prior), een handmatige kleur (`rgb`, `mat`; geschat door de
miniatuur te bekijken, dus een schatting en geen meting; de bijkleur is 65% van de hoofdkleur) en `_bevestigd`, `_altBevestigd` en `_mapillaryBevestigd` (goed bevonden). Een foto van de plek met betrouwbaarheid 1 die niet bevestigd is telt niet mee
(meestal een ander onderwerp: een kop koffie, een zeehond, een parkeerbord). Ongeveer 480 hoofdfoto's met betrouwbaarheid 2 en 3 zijn niet nagekeken: daar mag je de 23% restfout van de steekproef verwachten, minus het effect van de aangescherpte regels.

## Resultaat

1000 gebouwen, 331 in de stad Groningen. Bronnenmix van de gekozen kleur (`game/data/gevelkleuren_landmarks.json`, 48 kB):

| Bron | Gebouwen |
|---|---|
| Foto, hoofdafbeelding of afbeelding van het artikel van het gebouw | 618 |
| Foto van de plek (Commons rond het gebouw, alleen bevestigd of nagekeken) | 98 |
| Straatbeeld (Mapillary, bevestigd) | 7 |
| Tekst (Wikipedia of Rijksmonumentenregister) | 30 |
| OSM-tag (`building:colour`, `building:material`) | 11 |
| Prior (buurt of soort gebouw) | 236 |

Van de 723 gebouwen met een foto- of straatbeeldkleur zijn er 206 met de hand bijgesteld of bevestigd. Betrouwbaarheid: 256 keer 1, 659 keer 2, 85 keer 3. **Dekking: 76% met betrouwbaarheid >= 2 of een tekstbron (74% met alleen betrouwbaarheid >= 2); het doel van 85% is niet gehaald.**
De betrouwbaarheid-1-gevallen zijn van 343 teruggebracht tot de 256 die er nu zijn, en de foto's die er nog tussen staan zijn allemaal nagekeken. Reden voor het gat: ongeveer 236 gebouwen zijn alleen in OSM bekend (benoemde kerken, molens, universiteits- en ziekenhuisgebouwen zonder Wikidata-item)
en hebben geen eigen foto die we aan het pand kunnen koppelen: Commons rond de plek (53% fout), het Wikipedia-artikel (maar 81 van de ongeveer 320 gebouwen hadden er een met een afbeelding), de naam als zoekopdracht (12 resultaten) en Mapillary (7 gebouwen) leverden samen te weinig.
Wie meer dekking wil: een segmentatiemodel voor Mapillary (zie onder), of de lijst vervangen door gebouwen met een Wikidata-hoofdafbeelding (dan stijgt de dekking, maar de lijst bevat minder benoemde kerken en molens).
Materialen en de verdeling per bron staan in de galerij.

## Gebruik in het spel

- `buildingprofile.js` zoekt per pand `facadeAt(cx, cy)` (binnen 15 m van het midden van de voetafdruk). Een treffer geeft `wallSrc: 'landmark'`, de gemeten tint na de fitToBand-stap
  (`wallHex`), de bijkleur (`wallHex2`), de betrouwbaarheid (`wallConf`) en het OSM-id (`landmarkId`). Dat gaat boven OSM-kleur en schatting. Zonder bestand verandert er niets.
- **Bijstel-stap (DS3):** de gemeten kleur wordt binnen de band gebracht die de wereldkleur aankan (verzadiging <= 0,55, helderheid 0,22 tot 0,90; zie [WERELDKLEUR-21-11.md](WERELDKLEUR-21-11.md)).
- **Buurtprior:** waar gemeten landmarkgevels in dezelfde cel van 400 m een materiaal laten zien, krijgt dat materiaal +0,3 kans in de gewogen gevelkeuze van oude woningen en winkelpanden
  (alleen stijl historisch en vooroorlogs). Dat vervangt de bandbreedtes niet, het schuift ze naar de buurt toe.
- De bestanden worden geladen in `loadTileWorld` (`tileworld.js`), naast de brugcorrecties; in Node zetten tests de data zelf (`setFacadeColours`).
- **Voor de merge-agent (dead_code):** `scripts/dead_code.mjs` meldt op deze branch 26 ongebruikte exports tegen een budget van 8. Daarvan zijn 18 de exports van `buildingprofile.js`: die worden pas gebruikt na de merge met `v077-g-realisme` (`models3d_buildings.js` importeert ze daar). `facadecolour.js` heeft geen ongebruikte exports.
- Let op bij het samenvoegen met `v077-g-realisme`: daar staat `buildingprofile.js` ook (hier is het bestand overgenomen en uitgebreid met `facadeAt` en `districtPrior`). `buildingprofile_test.mjs` van
  die branch eist dat gevelkleuren bestaande generatortinten zijn; een landmarkkleur is bewust een gemeten tint en hoort daar buiten de regel te vallen.
- **Samen spelen:** niet van wie het spel opende en geen toestand: elke speler leest dezelfde bestanden en zoekt op dezelfde plek, dus ziet dezelfde gevel; er wordt niets gestuurd, geen beloning, geen voortgang.

## Beperkingen (eerlijk)

- De kleur komt uit foto's met onbekend weer, tijdstip en camera; de belichtingscorrectie is grof en alleen mogelijk als er lucht (wolken) in beeld is.
- Veel Commons-foto's zijn uit de zon, in schaduw of met een rode of gele avondzon; baksteen komt dan donkerder en grijzer uit. Door de fitToBand-stap en het nakijken is dat gedempt, niet weg.
- Een foto van de plek (`foto-plaats`) kan een buurgebouw tonen. Daarom zakt die een niveau en telt een enkele kandidaat niet als betrouwbaar.
- De handmatige correcties zijn een schatting van de eigen beoordeling op een miniatuur van 168 pixels breed.
- Geen enkel gebouw is in beeld in het spel bekeken (geen Electron gedraaid); de test dekt data, zoekgedrag, fitToBand-stap en voorrang.

## Mapillary (straatbeeld): proef en wat er voor nodig is

De eigenaar heeft een token gezet. De proef (`scripts/world/gevel_mapillary.mjs`) gebruikt het UITSLUITEND via `scripts/lib/mapillary_token.mjs` (alleen MAPILLARY*-variabelen, de waarde gaat alleen als header naar
graph.mapillary.com, nooit in een URL, log of bestand; de test controleert dat er geen tokenvorm in de repo staat). Verzoeken: hoogstens 2 per seconde (de limieten van Mapillary liggen ver daarboven: Search 10.000 per minuut, Entities 60.000, vak < 0,01 vierkante graad, limit <= 5000).

**Werkwijze.** Per gebouw dat nog geen zekere kleur had (300 van de 1000): een vak rond het pand, de beelden met herberekende camerapositie en -rotatie (`computed_geometry`, `computed_rotation`, `camera_parameters`), de beste drie met kijkrichting naar een gevel
(5 tot 30 m recht ervoor; zonder resultaat tot 60 m; daarna schuin, tot 45 m en 58 graden), het gevelvlak van de voetafdruk met dat cameramodel in het beeld geprojecteerd (geometrie uit `v077-d-mapillary`), de pixels in dat vlak zonder lucht, groen, ramen en overbelichting,
k-means, de mediaan van de overeenstemmende beelden. Miniaturen (1024 px, progressieve JPEG, gelezen met ffmpeg) en antwoorden staan buiten git (`data/cache/gevelkleur/mapillary`); het log `mapillary_log.json` heeft alleen beeld-id's, opnamedatum en afstand,
geen bijdragers, kentekens of personen. Wat in de repo komt is alleen de gemeten kleur met de bronvlag `mapillary`.

**Uitkomst (eerlijk).** 208 van de 300 vakken hadden beelden, maar bij 246 gebouwen gaf geen beeld een bruikbaar gevelvlak: het straatbeeld van Mapillary in deze provincie is vooral dashcam langs de weg (kijkrichting voorwaarts), waardoor een gevel schuin
en klein in beeld komt, en de herberekende pose is te onnauwkeurig om een vlak van een paar meter te treffen (de omtrek lag in de contactbladen vaak op een dak, een boom of de lucht). Er bleven 54 gebouwen met een kleur; bij het nakijken van alle 54 zijn er **7 bevestigd**
(`_mapillaryBevestigd`, betrouwbaarheid 2; 3 bij drie overeenstemmende beelden binnen 15). De rest is afgekeurd en telt niet mee. Mapillary leverde dus 7 van de 300 gebouwen en het dekkingsdoel is er niet mee gehaald.

**Wat Mapillary wel zou kunnen.** Een betrouwbaar gevelmasker vraagt een segmentatiemodel (bijvoorbeeld een open SegFormer of Mask2Former met de klassen `building` en `wall`) in plaats van de projectie van de voetafdruk, en een selectie op beelden die de gevel vullen (breedte >= 35% van het beeld).
Rekentijd ca. 0,5 tot 2 s per beeld op een CPU. Kosten geen geld; ca. 2 tot 3 dagen werk voor een proef op de binnenstad (ca. 5.000 panden) met nakijken. Verwachte nauwkeurigheid +-15 tot 25 RGB-waarden bij goede beelden.
Aanbeveling: pas doen als er een segmentatiemodel beschikbaar is; zonder dat is de dekking per pand te laag (hier 2% van de gebouwen).

**Licentie en bronregel.** Mapillary-beelden zijn CC BY-SA 4.0 (bijdragers van Mapillary). Naamsvermelding: "Straatbeeld: Mapillary-bijdragers, CC BY-SA 4.0" in de bronnenlijst en de credits zodra een Mapillary-kleur in het spel staat (nu 7 gebouwen). Wij bewaren alleen een afgeleide kleur, geen beeld; of
de share-alike-plicht voor zo'n gemeten getal geldt is niet juridisch getoetst: leg dat vast in een ADR voor de proef op grote schaal.

## Verversen en uitbreiden

- Nieuwe landmarks: `top_gebouwen.mjs --n=<aantal>` en de keten opnieuw (hervatbaar; bestaande miniaturen worden niet opnieuw gehaald).
- Een fout gevonden in het spel: voeg het OSM-id toe aan `gevelkleuren_overrides.json` (met `rgb` en `mat`, of `verwerp`) en draai `gevel_bouw.mjs`.
- Alle verzoeken: maximaal 1 per seconde per proces, `GDE-Groningen-dev/1.0`, geen persoonsgegevens of e-mailadres in de aanvraag.
