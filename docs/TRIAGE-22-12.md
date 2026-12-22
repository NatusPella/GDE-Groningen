# Triage open issues 22-12

Stand van de 89 open issues tegen origin/main (ac0d6de15). Bron: de titels en de laatste stand-comments. Er is geen Electron gedraaid en er is geen code gewijzigd. Elk issue staat in één categorie: die van wat de volgende stap tegenhoudt. Een F-issue kan daarna nog beeld, meting of een besluit nodig hebben.

| Categorie | Aantal |
|---|---|
| A: klaar en bewezen, sluiten | 0 |
| B: alleen beeld | 17 |
| C: alleen gehoor of TTS | 0 |
| D: alleen meting of run op GPU/toestel | 16 |
| E: besluit van de eigenaar | 3 |
| F: nog bouwen | 53 |

Geen issue gesloten: bij geen enkel open issue is alles gebouwd en met tests bewezen zonder dat er nog beeld, gehoor, meting, besluit of bouwwerk openstaat. De verzamelissues #1763 (besluiten) en #1764 (luisteren) zijn al gesloten; gehoorpunten zitten als onderdeel in andere issues (onder meer #1641, #1179, #1043).

## Vragen aan de eigenaar

- #1597: Bouwen we de Bezit-ontgrendelingen en de herschikking van het eerste uur nu, of pas na een speelmeting?
- #1644: Mag de desktopinstaller Opus-geluid krijgen, en willen we een updater en code-ondertekening (met kosten)?
- #1685: Welke afstand bepaalt de afleverprijs van een voertuigkopie voor een gast bij de host?
- #1614: mogen constitution 4 en de privacytekst worden bijgewerkt voor de updatecontrole en downloadknoppen?
- #1602: akkoord met de aanpassingen van de constitutietekst uit auditpunten 14 en 22 tot 24?
- #1595: blijft de startkeuzekaart bij elke start verschijnen?

## B: alleen beeld

| Issue | Titel | Wat rest |
|---|---|---|
| #1761 | Verzamelissue: beeldcontrole 0.71.x (alles wat in code af is en nog be... | verzamelissue beeld |
| #1754 | Karaktermaker: uiterlijk van Tammo en Tessa, kast en pashokje, zichtba... | kast met Tessa, loopbeweging, controller en muis |
| #1731 | Echte data: drukte en volledige dienstregeling | drukte, bussen op rit, halteregel |
| #1726 | Echte data: straatbeeld (Mapillary): borden, meubilair en gevelkleuren | borden, meubilair en gevelkleuren in het spel; open punten van 19-12 daarbij nalopen |
| #1721 | Kleding: herkenbare outfits (supporter, politie, hulpdiensten, beroepe... | agent, supporter, brandweer en motoragent op de rigs |
| #1720 | Kaart: fog of war, zoomniveaus en onderscheid van activiteitstypen (pl... | rasterwegen provinciekaart, mistdonkerte, knop Kaart delen |
| #1716 | Wereldsfeer en detail: iconische plekken, nachtlicht, kramen en schepe... | nachtlook, neon, snoeren; kleine sfeerpunten uit docs/SFEER-ONTWERP.md (kielzog, railings) |
| #1686 | Racen: herstart, flitsrecord, rollenbank, sterren, spookrijder, balans... | balkregel Hogelandrit, flitsmedaille, spookauto, rollenbank |
| #1629 | Racen en uitdagingen: nog een keer (herstart op een knop, flitsrecord,... | zelfde beeldpunten als #1686 (eigenaarsvraag #443 is gesloten) |
| #1578 | Duiken kan maar op weinig plekken | duikscenes bevestigen |
| #1548 | Auto's laden hun gedetailleerde LOD pas heel laat (pop-in en mogelijk ... | scenes parkeer-straat en v-pickup haalden de tijdslimiet |
| #1438 | Landelijkheid op niet-gekochte percelen: kavels, gewassen, vee en AI-b... | kavels, vee, boeren; kale akkers op de echte wereld |
| #1400 | Zitten op stoelen, banken en bankjes (buiten en binnen) | zit-animatie, camera, opstaan |
| #1377 | Lucht: verhaalstuk heli en ballon | landen en opstijgen zonder pop-in, meevliegen met gast |
| #1301 | Automatische beeldregressie op vaste camerapunten | goedgekeurde referentiebeelden en een groene run in Actions |
| #1179 | Voetbal als uitzending: de hele wedstrijd voorop met tv-regie, comment... | uitzending in beeld en gehoor; commentaar via het panel |
| #1117 | Voetbalcarrière 11/12: voetbalvelden uit de kaart en lokale clubs (de ... | voetbalveld op een echt park |

## D: alleen meting of run

| Issue | Titel | Wat rest |
|---|---|---|
| #1762 | Verzamelissue: Samen-spelen-testbank (alles wat meerdere vensters nodi... | verzamelissue testbank met meerdere vensters |
| #1758 | Prestaties: snelle winst uit de frisse analyse (meetopzet ijken, telle... | metingen in het spel; kleine punten (fase-offsets) kunnen mee |
| #1728 | Doorloop-tooling: gasten lopen in modus samen tegen een muur en de ana... | echte doorloop in modus samen |
| #1722 | Slim renderen en streamen: culling, HLOD, voorspellend laden, adaptiev... | A/B per ?perfoff en regelaar ijken |
| #1713 | Stilstand van enkele seconden na onderdoor rijden onder een autobrug i... | hitch na brug in het spel meten |
| #1670 | Prestaties: kwaliteit Laag verlaagt ook de simulatie (verkeer, voetgan... | meting op een zwakke pc |
| #1613 | Prestaties: een stille basismeting van fps, haperingen, laadtijd en he... | basismeting volgens docs/PERF-BASISMETING.md |
| #1610 | Web en mobiel: je spel raakt niet kwijt (versiewissel, Safari, Android... | Android, Safari en versiewissel op toestellen |
| #1594 | Perf: v8CacheOptions bypassHeatCheck voor codecache vanaf de eerste st... | A/B laadtijd (loadcheck.sh) |
| #1591 | Perf: pets.js leest elke seconde localStorage en ontleedt JSON; dedupe... | overige allocaties in main.js meten |
| #1589 | Perf: wateroppervlakken niet gebatcht (een mesh per waterpolygoon) | draw calls en beeldvergelijking water |
| #1588 | Perf: streekplekken en waterplekken herbouwen hele cel bij elke nieuwe... | celbouw meten |
| #1534 | Enorme hangs van een paar seconden: beeld staat stil, muziek speelt do... | hitchlog uitlezen op een rit |
| #1320 | Impostors voor verre objecten (grotere draw distance) | shader op GPU, horizonscenes, fps |
| #1319 | Gebakken licht en AO per tegel | wereldbouw met bake, beeld, fps (+10 fps niet aangetoond) |
| #1043 | QoL-restpunten uit #985: besluiten en groter werk | fps en laadscherm; controller/vinger; radioregels beluisteren |

## E: besluit

| Issue | Titel | Wat rest |
|---|---|---|
| #1685 | Telefoondiensten en Kiekdoar: contacten, boot en heli brengen, foto al... | Welke afstand bepaalt de afleverprijs van een voertuigkopie voor een gast bij de host? |
| #1644 | Levering: kleiner binnen en bewezen op hardware (geluid op dieet, Linu... | Mag de desktopinstaller Opus-geluid krijgen, en willen we een updater en code-ondertekening (met kosten)? |
| #1597 | Fun-audit: rest van reisstap-handelingen, Bezit-ontgrendelingen en eer... | Bouwen we de Bezit-ontgrendelingen en de herschikking van het eerste uur nu, of pas na een speelmeting? |

## F: nog bouwen

Schatting: S tot een dagdeel, M enkele dagdelen, L groter.

| Issue | Grootte | Titel | Wat nog gebouwd moet |
|---|---|---|---|
| #1766 | - | Coördinatie: werkpakketten (blokken A–H) voor parallelle AI's | coördinatie; beeldronde en 7 wereldtests lopen |
| #1760 | L | Prestaties: structurele keuzes (workers, three.js bijwerken, geheugenb... | workers, three.js bijwerken, geheugenbudgetten |
| #1759 | L | Prestaties: middelgroot werk (vooraf bakken, beeldplanner, compacte te... | vooraf bakken, beeldplanner, compacte tegeldata, platte scenegraaf |
| #1756 | M | Animaties met voorwerpen: eten, drinken en vasthouden | snackautomaat en winkel, zittende NPCs, paraplu, hondenlijn |
| #1745 | S | Landhalte: de perronstrook ligt 40 tot 70 m langs het spoor van het ec... | botsing voertuig tussen wagens Bad Nieuweschans (8 fouten), vloer Haren |
| #1741 | M | Parkeren: alle plekken uit echte data, dynamische bezetting en Gemeent... | blauwe-zonebord, in-/uitparkeeranimatie, alarmlichten, wacht door muur |
| #1740 | M | Stations: alle treinstations en grote busstations als hero/hero-licht | vertrekborden perrons, interieurs, voetbruggen |
| #1739 | M | Auto's: doorzichtige ramen en interieur voor alle voertuigen | laadruimte-inrichting, donkere voorruit, overige voertuigen controleren |
| #1734 | M | Dedicated server als releaseartefact met handleiding | Linux/macOS, router/UPnP, QR-code, workflows |
| #1733 | M | Top 100 kunstwerken in de provincie | boekjesscherm, fotodoel, muurschilderingen, gaten in de lijst |
| #1730 | M | Echte data: stadsmeubilair, CBS-buurtprofielen en openingstijden | koppeling openingstijden met interieur, fonteinen en verkeerslichten, herextractie |
| #1723 | L | Voertuigen: eigen modellen per echte klasse en echte vlootverdeling | 12 m-streekbus, containerwagen, belettering, herenfiets |
| #1715 | M | Wereldsfeer en detail: levende vignetten, eten en drinken, concert en ... | reizigers met rolkoffer en marktbezoekers (draagprop); stand van v077-x-leven nalopen |
| #1714 | S | Verkeersborden volgens RVV 1990 | bushalte-L-bord, onderborden, rotondepaal; G13 mist kaartdata |
| #1712 | S | Wegen, markeringen, overwegen en bruggen volgens de echte wereld | wereld herbouwen; bridge_fixes_test (2) en bourtange_test (3) opnieuw |
| #1694 | M | Wereld afwerking vervolg: platteland uit de lucht, platte daken, boomk... | boomkroon, perceelkleur en nevel (scene3d.js is vol) |
| #1684 | S | Politie en zicht: kegels, voetpolitie, getuigen, boete ter plekke (ver... | door rood rijden, heli-zoekcirkel |
| #1682 | M | Verhaalstappen: doelzinnen, wachtstappen, bedragen, tips (vervolg #162... | meegroeiende bedragen (balans), missiefeedback, story_causality_test |
| #1681 | S | Straatscènes: handelingen, vervolg via echo en zijverhaal-start (vervo... | gast kan handeling met E niet doen; publiek blijft niet staan |
| #1677 | S | Inbreken vervolg: gezien-meter, belklok, slaapbalk, de deur vertelt (r... | streken en stemmen, rest van de uitkijk |
| #1668 | L | Eerlijke hertest: 366 hertest-issues en 330 niet-afgevinkte checklistp... | eerlijke hertest (docs/HERTEST-STAND-21-12.md) |
| #1659 | L | Cutscenes: slimmere dekking (camerarecepten, blocking, reactieshots, t... | camerarecepten, blocking, reactie- en totaalshots, gezichten |
| #1654 | M | Code: lichter en vindbaar (dode-code-poort, seededRandom, tests_voor, ... | 7 eigen euro-functies, een hoogtevraag, luie activiteiten |
| #1641 | S | Verkennen te voet: vinden voelt goed (lokgeluid, verzamelen verbetert ... | klimtoren zonder klok, uitkijkpunten op de kaart, #959 |
| #1635 | L | Vliegen: Eelde is een vliegveld en werk in de lucht (baan met lampen, ... | echte baan van Eelde in de tegels |
| #1631 | S | Bus: de nette chauffeur (lijndienst op de strook, voordeur bij de paal... | conducteursverkoop koppelen, drukte per uur |
| #1628 | S | Voertuigen: de straat reageert op hoe je rijdt en parkeert (slot en al... | gast koppelt aanhanger aan eigen voertuig |
| #1627 | S | De straat reageert op gevaar van elke speler: paniek over de stoep, ve... | dagdelen en ankergroepen |
| #1621 | M | Zijverhalen: omkering en hart, een ding als beloning, genummerde lijst... | G6, G7, bijfiguur als personeel, eerste zijklus, sjoelen |
| #1618 | M | Moi: voorbijgangers aanspreken met een knop, bewoners met naam en bezi... | briefje op de mat, telefooncontacten, lifter |
| #1617 | S | Leesbaarheid en toegankelijkheid: kaartlabels, ultrabreed en overscan,... | J060-lettertype (eerst op schone Windows bekijken) |
| #1615 | M | Eerste uur: kleine onboardingpunten die de stapvolgorde niet raken | kaart bij stil vak, unlock-tabel, toegankelijkheidskeuze, een kaart tegelijk |
| #1614 | M | Downloaden en bijwerken: de afleverketen dicht (directe downloadknoppe... | 0.70.0 repareren, punten 20/21; plus eigenaarsvraag |
| #1611 | M | Kleding: wat je koopt zie je op je lijf, en de winkel herkent zwart in... | vrouwelijke kapsels (haargeometrie), clippingaudit, gympen |
| #1602 | M | Overige auditbevindingen veiligheid 9 tot 25 nalopen (CSP afdwingen, t... | volledige CSP, punten 11 en 16-19; plus eigenaarsvraag |
| #1595 | M | Restpunten Fable-audits UI/UX en robuustheid (p28) | startschermen, B8, cameraOverride, B19/20/24, UI/UX 20/21; plus eigenaarsvraag |
| #1565 | M | Samen spelen: missie-stappen en voertuigrollen die alleen de host kan ... | trein van een ander besturen; regels sturen, eigen voertuig, bijbanen en minigames |
| #1558 | S | Treinen: auto rijdt door de trein heen, en meerdere treinen rijden doo... | duw neemt de buurwagen mee (train_voertuig_wereld_test) |
| #1556 | L | Flats en gebouwen met veel woningen: trappenhuizen, liften, appartemen... | woningkeuze bij opening, hotelkamers, bovenwinkels, cutaway, touchknop |
| #1533 | M | In- en uitstappen met volledige animaties per deur: lopen, deur open, ... | in-/uitstappen bus- en trein-NPCs, meerijdende gast |
| #1504 | L | Gebouwen realistischer: type en stijl uit BAG (gebruiksdoel, woningen,... | BAG-bouwlagen (wereldbouw met netwerk), gevelstand aanzetten na beeld |
| #1434 | S | Eerste halfuur superpolished (epic): beeld, geluid, tekst, tempo en pr... | voertuiguitleg en doelkaart voor de gast |
| #1428 | M | Webversie: eerste start is 16 MB in 1.800 verzoeken; 115 s tot het men... | bundel/pak-bouw meten, kleinere kaartdelen, luie activiteiten |
| #1401 | S | Inbreken in huizen (satire, zonder getoond geweld) | beloning uitkijk, test appartementdeur over het net, #1702 |
| #1372 | S | Thuis groeit mee: flat, opgeknapt, nieuw huis, museum | knop Naar huis volgt gekozen Thuis; bed en opslag hoeve/museum |
| #1353 | M | Kale straten in wijken en dorpen met procedurele gebouwen: meer detail... | gevel- en dakshader, boerenerf, duikers, straatnaamborden |
| #1299 | M | Fable-ronde 22-11: wat niet af is (restlijst bij fable-alles-22-11) | punten 1, 3, 4 (playtest) en 11, 12 (streaming) |
| #1298 | M | Tests die niets bewijzen: bronregex in plaats van gedrag (opslag, poli... | rest van ca. 45 bronregex-tests |
| #1221 | S | Bourtange als monument (historische sfeer) | wal op volle hoogte, Vismarkt; bourtange_test |
| #1184 | M | Deterministische plaatsing van winkels, garages en horeca (id uit posi... | garages, horeca en kits deterministisch; bakken per cluster; shopids_wereld_test |
| #1151 | M | Epic Kleding: losse kledingstukken, kast per personage, winkel, NPC-ou... | kinderissues zijn gesloten; veerketens, verborgen driehoeken en LOD van 19-12 nalopen |
| #955 | L | Missies mogen meer aankleding/AAA-niveau krijgen | aankleding per missietype |
| #917 | M | Z-fighting op gebouwen | z-fighting in landmarkkit.js en schoolramen |
