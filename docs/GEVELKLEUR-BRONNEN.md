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
| `game/data/gevelkleuren_overrides.json` | handmatig nagekeken correcties (zie "Controle door kijken") | 14 kB |
| `docs/GEVELKLEUR-FOTOLOG.md` | per fotokleur: de Commons-pagina, de licentie en de handle (gegenereerd) | |
| `docs/gevelkleur-galerij.html` | per gebouw een kleurvlak naast de bronbeschrijving, alleen links (gegenereerd) | |
| `game/js/facadecolour.js` | zoeken op plek (binnen 15 m van het midden van de voetafdruk), de DS3-fitToBand-stap, de buurtprior en de laders | |
| `scripts/world/top_gebouwen.mjs`, `gevel_fotos.mjs`, `gevel_kleur.mjs`, `gevel_tekst.mjs`, `gevel_bouw.mjs` | de keten (hieronder) | |
| `scripts/gevelkleur_test.mjs` | schema, bereiken, bronnen en licenties, dekking, DS3-band, "landmarkkleur is leidend" | |

Bronvlaggen: `foto` (hoofdafbeelding van het Wikidata-item op Commons), `foto-plaats` (een buitenopname van Commons rond de plek), `tekst` (materiaalbeschrijving
uit de Nederlandse Wikipedia of het Rijksmonumentenregister), `osm` (`building:colour` of `building:material`), `prior` (de buurt of het soort gebouw).
Betrouwbaarheid: 1 onzeker (weinig gevel in beeld, meerdere gebouwen, of alleen een prior), 2 bruikbaar, 3 duidelijk.

## Bronnen en licenties

| Bron | Gebruik | Licentie | Verzoeken |
|---|---|---|---|
| Wikimedia Commons (API, miniaturen van 500 px) | foto per gebouw | alleen CC0, CC BY, CC BY-SA en publiek domein; NC/ND wordt geweigerd | <= 1 per seconde per proces, `GDE-Groningen-dev/1.0` |
| Wikidata (SPARQL, `wbgetentities`) | kandidaten, bekendheid (aantal sitelinks), hoofdafbeelding (P18), rijksmonumentnummer (P359) | CC0 | idem |
| Nederlandse Wikipedia (extracten) | materiaaltekst | CC BY-SA 4.0 (alleen een trefwoordclassificatie, geen tekst overgenomen) | idem |
| Rijksmonumentenregister (RCE) | materiaaltekst bij het monumentnummer | CC0 (RCE-open data); alleen een trefwoordclassificatie | idem |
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

Contactbladen van 12 miniaturen met het berekende hoofd- en bijkleurvlak en de betrouwbaarheid, genummerd (`data/cache/gevelkleur/bladen`, niet in git). Alle bladen met betrouwbaarheid 1 zijn bekeken
(28 bladen, 329 foto's) plus een steekproef van de rest (4 van de bladen met betrouwbaarheid 2 en 3; 48 foto's), samen 32 van de 71 bladen met hoofdfoto's (45%), plus 12 van de 18 bladen met kandidaatfoto's uit de omgeving en 2 bladen met Wikipedia-afbeeldingen. Foutenquote:

| Groep | Bekeken | Fout of bijgesteld | Quote |
|---|---|---|---|
| Hoofdafbeelding, betrouwbaarheid 1 | 329 | 68 verkeerd onderwerp (binnenopname, landschap, ander gebouw), 96 kleur te grijs of te donker (handmatig gecorrigeerd), 53 bevestigd, 112 niet gemarkeerd | 50% fout of bijgesteld |
| Hoofdafbeelding, betrouwbaarheid 2 en 3 (steekproef) | 48 | 7 fout (verkeerd onderwerp of kleur) | 15% |
| Kandidaatfoto uit de omgeving, betrouwbaarheid 2 en 3 | 85 | 45 afgekeurd, 40 bevestigd | 53% fout; daarom wordt een kandidaat alleen gebruikt als hij bevestigd is |
| Wikipedia-afbeelding van het gebouw | 20 | 3 afgekeurd | 15% |

De foutenquote van wat in het bestand terechtkomt is daardoor lager dan die van de ruwe uitkomst: foto's met betrouwbaarheid 1 tellen niet mee als ze niet zijn bevestigd (alleen de hoofdafbeelding blijft als betrouwbaarheid 1 staan),
kandidaten alleen na bevestiging. De 15% bij betrouwbaarheid 2 en 3 is de verwachte restfout van de hoofdfoto's die niet zijn nagekeken (ongeveer 540 foto's).

Fouten zijn gecorrigeerd in `game/data/gevelkleuren_overrides.json`: `verwerp` (de foto is een binnenopname, een landschap of een ander onderwerp; dan beslist de tekst, OSM of de prior), een handmatige kleur
(`rgb`, `mat`; geschat door de miniatuur te bekijken, dus een schatting en geen meting; de bijkleur is 65% van de hoofdkleur) en `_bevestigd` (goed bevonden: betrouwbaarheid 1 wordt 2).
Een foto van de plek met betrouwbaarheid 1 die niet bevestigd is telt niet mee (meestal een ander onderwerp: een kop koffie, een zeehond, een parkeerbord).

## Resultaat

1000 gebouwen, 331 in de stad Groningen. Bronnenmix van de gekozen kleur (bestand `game/data/gevelkleuren_landmarks.json`, 48 kB):

| Bron | Gebouwen |
|---|---|
| Foto, hoofdafbeelding of afbeelding van het artikel van het gebouw | 641 |
| Foto van de plek (Commons rond het gebouw, alleen bevestigd) | 68 |
| Tekst (Wikipedia of Rijksmonumentenregister) | 36 |
| OSM-tag (`building:colour`, `building:material`) | 9 |
| Prior (buurt of soort gebouw) | 246 |

Van de 709 gebouwen met fotokleur zijn 99 met de hand bijgesteld of bevestigd (overrides). Betrouwbaarheid: 300 keer 1, 614 keer 2, 86 keer 3. **Dekking (betrouwbaarheid >= 2 of tekstbron): 72%, het doel van 85% is niet gehaald.**
Reden: 179 van de gekozen gebouwen zijn alleen in OSM bekend (benoemde kerken, molens, universiteits- en ziekenhuisgebouwen zonder Wikidata-item) en hebben geen eigen hoofdafbeelding;
een foto uit de omgeving gaf voor die gebouwen te vaak een ander onderwerp (53% fout bij kandidaten uit de omgeving), dus zij houden de prior. Wie meer dekking wil: Mapillary (zie onder),
of de lijst vervangen door gebouwen die wel een Wikidata-hoofdafbeelding hebben (dan stijgt de dekking, maar de lijst bevat dan minder benoemde kerken en molens).
Materialen: baksteen rood 287, bruin 224, donker 96, oranje 69, geel 68; natuursteen 95; beton 97; pleister 52; overig 12 (metaal, hout, glas). De bijkleur van een handmatig bijgestelde foto is 65% van de hoofdkleur.

## Gebruik in het spel

- `buildingprofile.js` zoekt per pand `facadeAt(cx, cy)` (binnen 15 m van het midden van de voetafdruk). Een treffer geeft `wallSrc: 'landmark'`, de gemeten tint na de fitToBand-stap
  (`wallHex`), de bijkleur (`wallHex2`), de betrouwbaarheid (`wallConf`) en het OSM-id (`landmarkId`). Dat gaat boven OSM-kleur en schatting. Zonder bestand verandert er niets.
- **Bijstel-stap (DS3):** de gemeten kleur wordt binnen de band gebracht die de wereldkleur aankan (verzadiging <= 0,55, helderheid 0,22 tot 0,90; zie [WERELDKLEUR-21-11.md](WERELDKLEUR-21-11.md)).
- **Buurtprior:** waar gemeten landmarkgevels in dezelfde cel van 400 m een materiaal laten zien, krijgt dat materiaal +0,3 kans in de gewogen gevelkeuze van oude woningen en winkelpanden
  (alleen stijl historisch en vooroorlogs). Dat vervangt de bandbreedtes niet, het schuift ze naar de buurt toe.
- De bestanden worden geladen in `loadTileWorld` (`tileworld.js`), naast de brugcorrecties; in Node zetten tests de data zelf (`setFacadeColours`).
- Let op bij het samenvoegen met `v077-g-realisme`: daar staat `buildingprofile.js` ook (hier is het bestand overgenomen en uitgebreid met `facadeAt` en `districtPrior`). `buildingprofile_test.mjs` van
  die branch eist dat gevelkleuren bestaande generatortinten zijn; een landmarkkleur is bewust een gemeten tint en hoort daar buiten de regel te vallen.
- **Samen spelen:** niet van wie het spel opende en geen toestand: elke speler leest dezelfde bestanden en zoekt op dezelfde plek, dus ziet dezelfde gevel; er wordt niets gestuurd, geen beloning, geen voortgang.

## Beperkingen (eerlijk)

- De kleur komt uit foto's met onbekend weer, tijdstip en camera; de belichtingscorrectie is grof en alleen mogelijk als er lucht (wolken) in beeld is.
- Veel Commons-foto's zijn uit de zon, in schaduw of met een rode of gele avondzon; baksteen komt dan donkerder en grijzer uit. Door de fitToBand-stap en het nakijken is dat gedempt, niet weg.
- Een foto van de plek (`foto-plaats`) kan een buurgebouw tonen. Daarom zakt die een niveau en telt een enkele kandidaat niet als betrouwbaar.
- De handmatige correcties zijn een schatting van de eigen beoordeling op een miniatuur van 168 pixels breed.
- Geen enkel gebouw is in beeld in het spel bekeken (geen Electron gedraaid); de test dekt data, zoekgedrag, fitToBand-stap en voorrang.

## Mapillary (straatbeeld): aanbeveling en werkplan

Een gevelkleur per pand uit straatbeeld kan, maar vraagt een eigenaar-actie en meer werk. Er is **geen** code gebouwd die van een token afhangt.

| Onderdeel | Inhoud |
|---|---|
| Bron | Mapillary (straatfoto's, v4-API `graph.mapillary.com`), foto's onder CC BY-SA 4.0 |
| Wat de eigenaar moet doen | een gratis ontwikkelaarsaccount aanmaken en een client-token maken; het token alleen als omgevingsvariabele (nooit in de repo, nooit in `.env` lezen of printen door agents) |
| Stappen | 1. per BAG-pand het midden van de voetafdruk; 2. de dichtstbijzijnde foto binnen 5 tot 30 m met een kijkrichting (`compass_angle`) naar het pand en een recente opnamedatum; 3. een gebouwsegmentatiemodel (bijvoorbeeld een open SegFormer/Mask2Former met ADE20K-klassen `building` en `wall`) levert het gevelmasker; 4. dezelfde maskers, belichtingscorrectie en k-means als `gevel_kleur.mjs` op de gevelpixels; 5. per pand opslaan als kleur (geen foto's bewaren); 6. rijtjeshuizen delen een gevelrij: eerst per straatzijde clusteren en uitschieters terugbrengen; 7. samenvoegen als extra bronvlag `straatbeeld` naast `foto`, met dezelfde fitToBand-stap |
| Kosten | geen geld voor API of model (gratis token, open gewichten); rekentijd: ca. 0,5 tot 2 s per foto op een CPU, enkele tientallen ms op een GPU. Voor de ca. 450.000 panden van de provincie ruim 60 tot 250 CPU-uren, of enkele uren op een GPU; de verzoeken lopen in grote batches per vlak van de kaart |
| Licentie | CC BY-SA 4.0 op de foto's; wij bewaren alleen afgeleide getallen (een kleur) en vermelden Mapillary en de licentie in de credits en in de bronnenlijst; de share-alike-plicht geldt voor bewerkingen van de foto, niet voor een gemeten kleur, maar leg dat vooraf vast in een ADR |
| Nauwkeurigheid | grof geschat +-15 tot 25 RGB-waarden per pand bij goede foto's; slechter bij schaduw, geparkeerde auto's, bomen en rijtjes met verschillende kleuren. Dekking is naar verwachting goed in Groningen-stad en langs hoofdwegen en wisselend in dorpen (niet gemeten) |
| Constitution | alleen tijdens de ontwikkeling; het spel haalt niets op; geen personen of kentekens in de opslag (Mapillary vervaagt gezichten en kentekens, wij bewaren geen beelden) |
| Tijd | ca. 3 tot 5 dagen werk: tokenaanvraag en API-hulp (0,5 dag), segmentatie en gevelmasker op een testbuurt met nakijken (1 tot 2 dagen), batchrun en hervatbaarheid (1 dag), integratie en test (1 dag) |
| Aanbeveling | eerst een proef op de binnenstad en twee wijken (ca. 5.000 panden) en de fout meten tegen de nagekeken landmarks; pas bij een foutenquote onder 15% de hele provincie |

## Verversen en uitbreiden

- Nieuwe landmarks: `top_gebouwen.mjs --n=<aantal>` en de keten opnieuw (hervatbaar; bestaande miniaturen worden niet opnieuw gehaald).
- Een fout gevonden in het spel: voeg het OSM-id toe aan `gevelkleuren_overrides.json` (met `rgb` en `mat`, of `verwerp`) en draai `gevel_bouw.mjs`.
- Alle verzoeken: maximaal 1 per seconde per proces, `GDE-Groningen-dev/1.0`, geen persoonsgegevens of e-mailadres in de aanvraag.
