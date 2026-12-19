# Top 100 kunstwerken in de provincie (v077, #1460)

> Wens van de eigenaar (19-12): "doe het ook voor de top 100 kunstwerken in de provincie (de meest bekende)". Spec: `.specs-fire/standards/wereld.md`;
> prestatienorm: stabiel 30 fps op mediane Steam-hardware (ADR 0074/0075), alles via LOD, gedeelde geometrie en budgetten.

## Selectie (`scripts/world/top_kunstwerken.mjs`)

Bronnen, alleen tijdens de ontwikkeling en nooit door het spel zelf: het lokale OSM-extract (`tourism=artwork`, `amenity=fountain`, `historic=memorial|monument`, `memorial=*`) en Wikidata
(SPARQL met de generieke User-Agent `GDE-Groningen-dev/1.0`; klassen beeldhouwwerk, standbeeld, monument, fontein, kunst in de openbare ruimte, muurschildering, gedenkteken). Een kunstwerk
moet binnen de echte provinciegrens liggen (`game/grenzen.json`, punt-in-polygoon): de eerste versie met een rechthoek leverde beelden uit Drenthe en Friesland op. De plaats is de woonplaats uit
dezelfde grenzen. Bekendheid is een score: Wikipedia-sitelinks, een Commons-afbeelding, een naam, het formaat en een bonus voor de iconen (`ICONEN`). De stad Groningen krijgt er 45, de rest 55;
plafonds per soort houden de lijst gevarieerd (geen dertig oorlogsmonumenten). De uitvoer is de gegenereerde module `game/js/kunst/artworks.js` (geen `fetch`, geen JSON-bestand).

**Keuze over namen (constitution 2 en 4).** Een kunstwerk heet zoals zijn titel (Peerd van Ome Loeks, Wisent, Ultra). Een beeld of gedenkteken van een historisch persoon of van een genoemd paar krijgt
**geen** persoonsnaam in de speltekst: het heet "Standbeeld in het centrum van Groningen", "Borstbeeld in Oude Pekela" of "Gedenkteken in Groningen-Zuid" (`naamZonderPersoon`). De bronnaam staat nergens in
de repo; alleen het Wikidata-nummer verwijst naar de herkomst. Kunstenaars worden niet opgeslagen (de Commons-pagina noemt hen). Persoonsgedenkstenen uit OSM zonder Wikidata-item (stolpersteine en
dergelijke) worden nooit gekozen. De titel "Lente, Zomer, Herfst en Winter en Mercurius" heet in het spel "Beeldengroep van de vier jaargetijden" (altijd zomer). Gaswinning: één beeld, "Gasmolecule",
met een neutrale tekst, zonder grap.

## Foto-aanpak zoals bij de gebouwen (`scripts/world/kunst_fotos.mjs`)

Per kunstwerk met een Commons-afbeelding op Wikidata is één miniatuur (<= 640 px, vrije licentie: CC0, CC BY, CC BY-SA, publiek domein) opgehaald naar een map buiten git, met de Read-tool bekeken
(contactbladen) en omgezet in een correctie in `scripts/world/kunst_overrides.mjs`: soort, sub-soort, materiaal, hoofdkleur, hoogte en breedte, sokkelhoogte en opties (veulen, kleed, ram, wisent, ...).
Licentie en auteur-handle staan in `docs/KUNST-LICENTIES.md`; de foto's staan niet in git. 63 van de 100 hebben een foto bekeken; de overige 37 (en een paar zonder licentie) hebben een schatting
uit soort, naam en materiaal (`geschat: true`).

## Modellen (`game/js/kunst/kunstmodels.js`)

Eén parametrische bouwer per soort, geen mesh per beeld: staand (man, vrouw, kind, groep, met opties voor een lange rok of een zuil), zittend (zit, knielend, liggend), ruiter, dier (paard, koe en wisent,
schaap en ram, zeehond, vis, vogel, olifant), buste, zuil (obelisk, zuil), fontein, abstract (boog, ring, kubus, golf, spiraal, ruit, bollen), poort, stèle (stèle, plaat), muur (muurschildering als mozaïek van
kleurvlakken op een vrijstaand muurvlak; geen vlakken over elkaar, dus geen z-fighting) en kinetisch (de kubus draait: een apart deel). Een rij uit `artworks.js` is genoeg. Kleuren zijn vertexkleuren in het bestaande
`vcMaterial` (patina, brons, staal, corten, steen, marmer, beton, glas, kleurig, hout via `MATERIAAL_KLEUR`); geen nieuw materiaal of shader.

| Niveau | Inhoud | Driehoeken |
| --- | --- | --- |
| LOD0 | alle onderdelen | gewoon 12 tot 1.500; hero (de 15 hoogste scores, `HERO_AANTAL`) 2.000 tot 8.000 met meer zijden en een klinkerkring met paaltjes |
| LOD1 | grove vorm, minder zijden | gewoon <= 720; hero ongeveer 400 (hooguit 700) |
| LOD2 | proxy van een paar blokken | <= 80 |

Plaatsing (`kunstplan.js`): het echte punt, zo nodig tot 6 m opzij als er een gebouw, water of een rijbaan zit (`vrij` uit `ambienceplan.js`), op maaiveld (`groundHeightAt`), de voorkant naar de dichtstbijzijnde
weg of pad. Het Peerd van Ome Loeks staat al in de sfeerlaag (het Witte Paard, `ambience3d.js`): `EIGEN_MODEL` houdt hem uit deze laag, maar hij telt wel mee als ontdekking.

## Laag in de wereld (`kunst3d.js`)

Per zone (beelden binnen ~150 m van elkaar; nu 86 zones) drie samengevoegde meshes, één per niveau, plus een draaiend deel bij een kinetisch beeld: hooguit 6 draw calls per zone, nooit meer dan één niveau
zichtbaar. Bouwen gebeurt stap voor stap in rustige frames (LOD2, LOD1, LOD0) zodra de speler binnen `bouwM` (330 m) van het dichtstbijzijnde beeld komt; gegevens en modellen worden dan pas geladen (dynamische
import). Zicht: tot 250 m, kleine beelden (< 1,6 m) tot 120 m; niveau 1 vanaf 70 m en niveau 2 vanaf 160 m (klein: 40 en 90 m). Schakelaar `?perfoff=kunst`. Census: `kunstCensus()` en `window.__kunstCensus()`.
`scene3d.js` roept alleen `initKunst` en `updateKunst` aan (3 regels, 4494 regels totaal).

Budget: extra driehoeken per scherm <= 40.000 (gemeten slechtste scherm: ca. 9.000), geheugen per zone < 6 MB.

## Spelwaarde (`artwalk.js`)

Elk kunstwerk is een ontdekking. Binnen ca. 22 m (groter bij een groot beeld) komt er één korte, neutrale regel ("Je ziet een beeld van een paard in Groningen, van groen verweerd brons. (3 van de 100)") als kaart
in het HUD en het werk staat in het Kunstroute-boekje: de set `kunstwerken` van de prestaties (`recordUnique`, per speler, #429). Geen geld en geen XP. De prestaties Kunstkenner komen bij 25, 50 en 100
(`kunst_25`, `kunst_50`, `kunst_100`, ook in `steam/achievements.json`). `kunstKaartPins()` (kunst3d.js) geeft de kaartpictogrammen van alleen de ontdekte werken (fog of war); `mapview.js` tekent ze met het bestaande monument-icoon.

## Samen spelen

Het beeld is van de wereld: de plaatsing hangt alleen van de kaart af (deterministisch), dus elke speler bouwt dezelfde beelden, ook een gast en wie later aansluit; er gaat niets over het net en er is geen
hostrecht. Het boekje en de prestaties zijn per speler en lokaal (#429): niemand krijgt iets voor een ander en niemand verliest iets als iemand wegvalt. Regel in `docs/COOP-GAST.md` en `scripts/coop_coverage.json`
(systeem `kunstroute`).

## Tests

`scripts/kunst_test.mjs` (per soort en sub-soort: driehoeken per niveau, omhullende doos, voet op maaiveld, geen NaN, deterministisch, geen gelijkvlakse overlap, geheugen, heroes), `scripts/kunst_data_test.mjs`
(100 vermeldingen met positie binnen de provincie, bron, licentie, soort, materiaal en score; geen persoonsnamen; zones; draw calls, schermbudget, geheugen; Kunstroute; galerij actueel) en
`scripts/kunst_world_test.mjs` (plaatsing op de echte kaart en de laag in een scene; met `GAME_WORLD=<game/world>`, anders SKIP). Galerij: `docs/kunst-galerij.html` (`node scripts/world/kunst_galerij.mjs`).

## Niet gedaan en wat in Electron beoordeeld moet worden

- Niets in het spel in beeld bekeken (geen Electron gebruikt, zoals opgedragen). De modellen zijn wel met een eigen software-renderer vanuit twee hoeken bekeken; de echte look (licht, patina in het zonlicht, schaal naast
  mensen en gebouwen, sokkelhoogte, de klinkerkring) moet in Electron.
- Maten en kleuren van 37 beelden zonder foto zijn geschat; sommige beelden zijn een benadering (de liggende leeuw van Doezum is gebouwd met het zware-hoefdierlijf; Sint Maarten is een gemanteld staand beeld zonder foto).
- Het kaartpictogram (het bestaande monument-icoon, alleen na ontdekking, `kunstKaartPins()` in `mapview.js`) is niet in beeld bekeken; een scherm voor het boekje (alleen de lijst, `boekje(rijen)`) ontbreekt; de melding komt als HUD-kaart.
- Het foto-doel in de fotomodus (een ontdekking waar het past) is niet gebouwd.
- De muurschilderingen staan als vrijstaand muurvlak, niet op een bestaande gevel; de echte gevels vragen per schildering een gevelkeuze.
- Gaten in de lijst: Pieterburen (zeehonden), Bourtange, de Dollard, het Veenkoloniaal monument en andere iconen uit het verzoek hebben geen item in OSM of Wikidata gevonden met een naam die klopte (een zoekopdracht op
  naam gaf niets); ze staan niet in de lijst. De zeehondenkijkwand en het bezoekerscentrum bij de Dollard zijn geen kunstwerk.
- De bekendheid is een benadering: Wikipedia-sitelinks zijn voor beelden laag (hooguit 5); een bonus voor de iconen en de aanwezigheid van een Commons-foto vullen aan.
