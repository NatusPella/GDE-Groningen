# Hero-landmarks: erfgoed in de provincie (v077-x)

Spec: [wereld](../.specs-fire/standards/wereld.md). Besluit en afgewezen alternatieven: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md). Basis: [LANDMARKS-HERO.md](LANDMARKS-HERO.md) (de 17 stadsgebouwen) en [LANDMARKS-PROVINCIE.md](LANDMARKS-PROVINCIE.md) (de kits die de terugval blijven). Issue: #1744, epic #1460. Galerij met plattegronden, 3D en feedbackknoppen: [hero-erfgoed.html](hero-erfgoed.html).

## Doel en afbakening

De eigenaar wil het maximale aantal hero-gebouwen (eigen model op de echte contour en hoogte, 15.000 tot 60.000 driehoeken op niveau 0, daarna massa, silhouet en ver) voor de herkenbare gebouwen. Deze ronde: **erfgoed in de hele provincie, ook de stad**: kerken en kapellen, borgen, kastelen en landhuizen, gasthuizen, molens, de poorten van de vesting Bourtange, boerderijen, een watertoren. De bestaande 17 hero's zijn niet aangeraakt; kantoren, onderwijs, zorg, cultuur, sport, stations en steden buiten Groningen doen andere agents.

Nu **402 gebouwen**: 131 kerken en kapellen, 43 borgen, kastelen, landhuizen en gasthuizen, 13 molens, 210 boerderijen, 2 poorten, 3 torens en gemaal. Niveau 0 heeft 1652 tot 39852 driehoeken (gemiddeld 13913), niveau 1 gemiddeld 1053. De 15.000 is niet overal gehaald: kleine gebouwen (molens, poorten, een kleine dorpskerk) hebben van nature minder detail; de bodem per soort staat in `heroerfgoed_index.js`.

## Bronnen en werkwijze

- **Omtrek en naam:** OpenStreetMap (ODbL, Geofabrik-extract; de gebouwomtrek komt uit de BAG). `scripts/hero_erfgoed_inventaris.mjs` rangschikt de gebouwen op herkenbaarheid (naam, jaar, `historic`, `heritage`, `wikidata`; de tegelcache heeft de wikidata-tags niet meer, dus naam en jaar wegen mee). `scripts/hero_erfgoed_data.mjs` haalt per gekozen gebouw (lijst: `game/js/landmarks/heroerfgoed_list.js`) de echte omtrek en schrijft `heroerfgoed_data.js`: de omtrek in het lokale vlak (x langs de lange as), een opdeling in rechthoeken (de volumes van het model), de OSM-way en het BAG-pand.
- **Plek van de toren:** `scripts/hero_erfgoed_towers.mjs` zet per gebouw de hoogste plek (OSM-torenpunt of het hoogste punt van het AHN-hoogtemodel binnen de omtrek) in het lokale vlak; de kerkbouwer zet de toren daar.
- **Hoogte:** 3D BAG (CC BY 4.0), de hoogste punt min het maaiveld (`hmax - hg`), afgerond op een halve meter. Waar de 3D BAG niets heeft (de poorten van Bourtange, twee boerderijen) is de hoogte **geschat** en dat staat in de tabel.
- **Uiterlijk:** de bouwers (`heroerfgoed_<groep>.js`) kennen per soort een vaste opzet; per gebouw bepaalt een kleine spec de stijl (romaans, gotisch, zaal), de steen en het dak, de toren en de kap. Waar het een gebouw betreft dat ik in beeld kon vinden, zijn de kleuren en kenmerken uit **Mapillary-straatbeeld** (CC BY-SA 4.0, bijdragers van Mapillary) als beschrijving in de spec gezet (`waarneming`): Nieuwe Kerk (rode baksteen met gele zandstenen lisenen, rondboogportaal, groene deuren), Marktpleinkerk Winschoten (warme oranjebruine baksteen, spitse ramen in paren tussen lisenen, rondboogfries, leien dak), de toren van Eenrum (oranjerode baksteen met lichte hoekblokken, smalle rondboogramen), de torenkappen van Loppersum (steil zadeldak), Midwolde (lage tentkap, rode toren bij een licht schip), Ezinge (steil zadeldak op een wierde) en Termunten (lage kap, rondboogramen in paren), het donkere geteerde lichaam van Molen Edens en de rode pannendaken in Bourtange. Bij de meeste andere gebouwen (borgen achter een gracht, kerken achter bomen) gaf Mapillary geen bruikbaar beeld; daar volgen de kleuren uit het bouwjaar en een hash van de plek (deterministisch). Er staan **geen beelden** in de repo, de docs of de galerij; de beeld-id's staan in een log buiten git (`data/cache/mapillary-hero/`).
- **Kleuren zonder merken:** geen bordteksten, geen namen van bedrijven. Het zijn gebouwen, geen reclame.

## Bouwers

| Bestand | Wat |
|---|---|
| `heroerfgoed_lib.js` | rechthoeken uit de omtrek, volumes met raamwanden, glasroeden, hoekblokken, daken, torens met kappen (spits, zadeldak, tent, lantaarn, plat), platte vloeren (zodat de voetafdruk een dicht vlak is) |
| `heroerfgoed_churches.js` | kerken en synagogen: schip, lagere zijvolumes, toren op een eigen rechthoek of ingebouwd aan het brede einde, steunberen, lisenen, rondboogfries, kroonlijst, portaal, kruisen |
| `heroerfgoed_manors.js` | borgen, landhuizen, gasthuizen: schilddak of zadeldak met pannenlijnen, luiken, dakkapellen, schoorstenen, hoektorens, trapgevels, zijtoren, belvedère |
| `heroerfgoed_mills.js` | stelling- en grondzeilers: onderbouw op de omtrek, stelling met hekwerk, achtkant lichaam, kap, staart, vier roeden met hekwerk |
| `heroerfgoed_farms.js` | kop-hals-romp: steile romp met grote deuren en luchtspleten, woonhuis met luiken |
| `heroerfgoed_misc.js` | poortgebouwen met doorgang, watertoren; het Gotisch Huis en het stoomgemaal gebruiken de borgenbouwer |
| `heroerfgoed_index.js` | het register: koppelt de rijen uit de data aan hun bouwer en geeft de driehoeksgrenzen per soort; `heroregistry.js` neemt het over (de enige regel in het gedeelde register) |

Het register zoekt een gebouw op naam (`b.name`) én op de plek (binnen 60 m van de voetafdruk) en op grootte (het oppervlak binnen 35%): een tweede "Petruskerk" in een ander dorp is een ander gebouw (Leens en Pieterburen hebben elk hun eigen hero), en een bijgebouw met dezelfde naam ook. **219 monumentale boerderijen en kerken hebben in de kaartdata geen naam** (`historic=farm`, kerken voor 1926 en grote langgerekte boerderijen van minstens 900 m2 met een rijksmonument binnen de omtrek (RCE via PDOK, CC BY 4.0), lijst: `heroerfgoed_list_unnamed.js`, gemaakt door `scripts/hero_erfgoed_zondernaam.mjs`): die vindt het spel op plek (4 m van het gemiddelde van de hoekpunten) en oppervlak (10%); daarvoor is in `landmarks3d.js` de voorwaarde `(b.landmark || b.name)` van `isHeroBuilding` vervallen (de registratie vraagt het nu zelf, het antwoord wordt per gebouw onthouden). Schakelaar: `?perfoff=herolandmarks` zet ook deze hero's uit; de kits uit `landmarkkit.js` en `provincekits.js` blijven dan de terugval, en voor wat geen hero krijgt blijven ze het gewone model.

## Inventaris en cijfers

Per soort in de volgorde van de lijst (herkenbaarheid). Driehoeken zijn gemeten in node met `node scripts/hero_erfgoed_test.mjs --tabel`; niveau 3 (ver) is een blok met een torenspits van minder dan 200 driehoeken, niveau 2 is er niet (de oude landmarks hadden die voor deze gebouwen niet): niveau 1 staat ervoor in.

### Kerken en kapellen

| Gebouw | Plaats | Jaar | Voetafdruk (m) | Hoogte (m) | Driehoeken 0 / 1 / 3 | Jaccard, dekking | OSM way, BAG-pand |
|---|---|---|---|---|---|---|---|
| Nieuwe Kerk (`nieuwekerk`) | Ebbingekwartier | 1665 | 35.3 x 35.2 | 42.5 (3D BAG) | 38128 / 2788 / 140 | 0.98, 100% | 47468749, 0014100010921060 |
| Lutherse Kerk (`lutherskerk`) | Groningen | 1696 | 35.4 x 18.5 | 15 (3D BAG) | 15048 / 1328 / 80 | 0.97, 100% | 81258552, 0014100010909231 |
| Pelstergasthuiskerk (`pelstergasthuis`) | Groningen | 1267 | 28.4 x 13.5 | 17.5 (3D BAG) | 11488 / 444 / 60 | 0.96, 100% | 270166783, 0014100010948912 |
| Walfriduskerk (`walfridusbedum`) | Bedum | 1070 | 39 x 27.1 | 35.5 (3D BAG) | 15924 / 1488 / 80 | 0.96, 100% | 270477605, 0005100000001562 |
| Petrus en Pauluskerk (`loppersum`) | Loppersum | 1300 | 56.3 x 28.6 | 40 (3D BAG) | 34088 / 2664 / 140 | 0.98, 100% | 50985624, 0024100000145981 |
| Jacobskerk (`zeerijp`) | Zeerijp | 1360 | 45.9 x 19.1 | 21.5 (3D BAG) | 24444 / 1828 / 120 | 0.97, 100% | 50985959, 0024100000148672 |
| Petruskerk (`leens`) | Leens | 1100 | 39.8 x 23.5 | 38 (3D BAG) | 20544 / 1968 / 140 | 0.97, 100% | 51859631, 1663100000003037 |
| Petruskerk (`pieterburen`) | Pieterburen | 1425 | 31.5 x 15.2 | 26 (3D BAG) | 16780 / 1488 / 80 | 0.96, 100% | 273206352, 1663100000002000 |
| Jacobikerk (`uithuizen`) | Uithuizen | 1290 | 48.8 x 20.2 | 27.5 (3D BAG) | 26532 / 2680 / 140 | 0.96, 100% | 278294033, 1651100000010395 |
| Mariakerk (`uithuizermeeden`) | Uithuizermeeden | 1250 | 36.9 x 22.4 | 41 (3D BAG) | 19312 / 1620 / 120 | 0.97, 100% | 49881593, 1651100000010360 |
| Kerk van Garmerwolde (`garmerwolde`) | Garmerwolde | 1300 | 30.4 x 20.9 | 17 (3D BAG) | 16556 / 1308 / 60 | 0.97, 100% | 270304856, 0009100007677186 |
| Nicolaaskerk (`onstwedde`) | Onstwedde | 1300 | 43.1 x 22.1 | 28.5 (3D BAG) | 31996 / 3224 / 140 | 0.95, 100% | 286381271, 0037100000013689 |
| Abdijkerk (`aduard`) | Aduard | 1800 | 39.8 x 13.7 | 18 (3D BAG) | 13688 / 520 / 60 | 0.96, 100% | 278844608, 0056100000006709 |
| Kerk van Holwierde (`holwierde`) | Holwierde | 1100 | 40.6 x 18.9 | 26 (3D BAG) | 19152 / 1632 / 120 | 0.96, 100% | 278822123, 0010100000017534 |
| Marktpleinkerk (`winschoten`) | Winschoten | 1270 | 43.2 x 12.1 | 20 (3D BAG) | 24556 / 1612 / 40 | 0.97, 100% | 49819440, 1895100000007017 |
| Fabianus en Sebastianuskerk (`eenrum`) | Eenrum | 1275 | 45 x 11.6 | 40.5 (3D BAG) | 22780 / 1356 / 40 | 0.96, 100% | 51861780, 1663100000005850 |
| Bartholomeuskerk (`stedum`) | Stedum | 1250 | 55 x 30 | 39 (3D BAG) | 34772 / 2868 / 140 | 0.95, 100% | 278502650, 0024100000145896 |
| Kloosterkerk (`tenboer`) | Ten Boer | 1400 | 34.1 x 22 | 24.5 (3D BAG) | 18704 / 1560 / 40 | 0.96, 100% | 270328588, 0009100007678505 |
| Ursuskerk (`termunten`) | Termunten | 1200 | 26.3 x 14.4 | 26 (3D BAG) | 10764 / 1124 / 80 | 0.94, 100% | 48357517, 0010100000008262 |
| Koepelkerk (`koepelkerk`) | Sappemeer | 1653 | 19.8 x 19.8 | 28 (3D BAG) | 17824 / 1652 / 140 | 0.98, 100% | 295910155, 0018100000110505 |
| Damkerk (`damkerk`) | Hoogezand | 1728 | 38.1 x 32 | 14.5 (3D BAG) | 21616 / 1616 / 100 | 0.97, 100% | 295910891, 0018100000010787 |
| Petrus en Pauluskerk (`usquert`) | Usquert | 1644 | 38.7 x 9.9 | 25 (3D BAG) | 15676 / 1284 / 60 | 0.93, 98% | 49879269, 1651100000011350 |
| Andreaskerk (`westeremden`) | Westeremden | 1200 | 28.7 x 11.1 | 17.5 (3D BAG) | 11652 / 1212 / 40 | 0.95, 100% | 50984620, 0024100000148019 |
| Kerk Midwolde (`midwolde`) | Midwolde | 1290 | 29.1 x 10.1 | 32.5 (3D BAG) | 11016 / 1116 / 40 | 0.96, 100% | 278617531, 0022100000010650 |
| Kerk van Ezinge (`ezinge`) | Ezinge | 1600 | 26.1 x 8.9 | 11.5 (3D BAG) | 10812 / 1080 / 80 | 0.96, 100% | 51879851, 0053100000008906 |
| Catharinakerk (`ulrum`) | Ulrum | 1225 | 29.5 x 10.3 | 17.5 (3D BAG) | 11700 / 1028 / 40 | 0.96, 100% | 47348681, 1663100000007201 |
| Protestantse Gemeente Haren - Onnen - Dorpskerk (`haren`) | Haren | 1220 | 45.7 x 10.8 | 19.5 (3D BAG) | 16256 / 1376 / 80 | 0.97, 100% | 53613420, 0017100000005271 |
| Middeleeuwse kerk (`zuidwolde`) | Zuidwolde | 1200 | 34.6 x 10.8 | 29 (3D BAG) | 12656 / 1340 / 60 | 0.98, 100% | 52784624, 0005100000003685 |
| Walfriduskerk (`hellum`) | Hellum | 1100 | 32.5 x 10 | 21.5 (3D BAG) | 11248 / 1016 / 60 | 0.97, 100% | 52819317, 0040100000014587 |
| Laurentiuskerk (`baflo`) | Baflo | 1400 | 32.6 x 11 | 15.5 (3D BAG) | 13396 / 1132 / 40 | 0.95, 100% | 51883382, 0053100000006584 |
| Zuiderkerk (`zuiderkerk`) | Stationsgebied | 1901 | 37.2 x 23.2 | 28 (3D BAG) | 25768 / 2284 / 140 | 0.97, 100% | 47470519, 0014100010917975 |
| Synagoge (`synagoge`) | Stationsgebied | 1906 | 40.4 x 23.5 | 19.5 (3D BAG) | 23204 / 1204 / 140 | 0.98, 100% | 270166076, 0014100010937344 |
| Sint Vituskerk (`sintvitus`) | Centrum | 1880 | 33 x 16.5 | 20.5 (3D BAG) | 16204 / 1624 / 120 | 0.96, 100% | 49819287, 1895100000008458 |
| Dorpskerk Grijpskerk (`grijpskerk`) | Grijpskerk | 1612 | 37.4 x 9 | 14 (3D BAG) | 12796 / 1204 / 40 | 0.97, 100% | 278956252, 0056100000000508 |
| Janskerk (`huizinge`) | Huizinge | 1250 | 41.6 x 10.5 | 23.5 (3D BAG) | 16076 / 1368 / 80 | 0.92, 100% | 50983946, 0024100000148157 |
| Antoniuskerk (`kantens`) | Kantens | 1150 | 32.2 x 10.8 | 26 (3D BAG) | 12984 / 1344 / 60 | 0.97, 100% | 49878600, 1651100000012616 |
| Ludgeruskerk (`oldehove`) | Oldehove | 1225 | 36.6 x 10.6 | 29.5 (3D BAG) | 14720 / 1236 / 60 | 0.92, 100% | 278874779, 0056100000002126 |
| Sebastiaankerk (`bierum`) | Bierum | 1200 | 27.2 x 9.8 | 26.5 (3D BAG) | 11752 / 940 / 60 | 0.97, 100% | 48356676, 0010100000018046 |
| Mariakerk (`krewerd`) | Krewerd | 1280 | 25.9 x 9.4 | 22.5 (3D BAG) | 9724 / 980 / 40 | 0.96, 98% | 278822634, 0010100000015250 |
| Hervormde Kerk (`noordhorn`) | Noordhorn | 1800 | 33.1 x 9.9 | 29 (3D BAG) | 11052 / 1212 / 40 | 0.97, 100% | 278912666, 0056100000001024 |
| Magnuskerk (`bellingwolde`) | Bellingwolde | 1660 | 36.7 x 15 | 17 (3D BAG) | 14272 / 1520 / 80 | 0.93, 100% | 286105012, 0007100000002920 |
| Dorpskerk (`midwolda`) | Midwolda | 1708 | 32.6 x 21.3 | 27 (3D BAG) | 13924 / 1388 / 60 | 0.98, 100% | 49817425, 1895100000015495 |
| Kerk Scheemda (`scheemda`) | Scheemda | 1515 | 29.2 x 11.5 | 18.5 (3D BAG) | 12148 / 1324 / 80 | 0.97, 100% | 49816674, 1895100000015214 |
| Bartholomeüskerk (`noordlaren`) | Noordlaren | 1200 | 24.7 x 11.8 | 23.5 (3D BAG) | 9884 / 892 / 60 | 0.97, 100% | 276793514, 0017100000007055 |
| Kerk Slochteren (`slochteren`) | Slochteren | 1200 | 22.6 x 13.3 | 15.5 (3D BAG) | 10572 / 916 / 40 | 0.95, 100% | 280191047, 0040100000008621 |
| Hervormde Kerk (`oudepekela`) | Oude Pekela | 1685 | 36.3 x 11.1 | 21.5 (3D BAG) | 13128 / 1380 / 60 | 0.95, 100% | 285636792, 0765100000006826 |
| Kerk van Meeden (`meeden`) | Meeden | 1710 | 26.9 x 13.4 | 16 (3D BAG) | 11996 / 1156 / 60 | 0.95, 100% | 44146925, 1987100000001687 |
| Kerk van Tolbert (`tolbert`) | Tolbert | 1400 | 32.8 x 9.3 | 31.5 (3D BAG) | 12244 / 1324 / 40 | 0.93, 100% | 278638971, 0022100000004604 |
| Sint Nicolaaskerk (`appingedam`) | Appingedam | 1760 | 28.5 x 15.3 | 21.5 (3D BAG) | 14832 / 1664 / 140 | 0.97, 100% | 114656637, 0003100000119902 |
| Liudgerkerk (`niekerk`) | Niekerk | 1200 | 31.6 x 12.6 | 21.5 (3D BAG) | 12476 / 1044 / 80 | 0.96, 100% | 278979568, 0015100000000857 |
| R.K. Willibrorduskerk (`kloosterburen`) | Kloosterburen | 1869 | 46.6 x 23.8 | 28 (3D BAG) | 26012 / 2664 / 140 | 0.97, 100% | 352161729, 1663100000000360 |
| St-Hippolytuskerk (`middelstum`) | Middelstum | 1870 | 50 x 24.6 | 40 (3D BAG) | 23888 / 1824 / 120 | 0.97, 100% | 50983337, 0024100000148756 |
| Maria ten Hemelopnemingkerk (`veendam`) | Veendam | 1845 | 40.8 x 30.9 | 17.5 (3D BAG) | 20456 / 2068 / 140 | 0.98, 100% | 281079015, 0047100000265410 |
| Torenkerk (`winsumtoren`) | Winsum | 1800 | 28.5 x 10.6 | 23.5 (3D BAG) | 10764 / 1220 / 80 | 0.95, 100% | 51882177, 0053100000004638 |
| Graaf Adolf Kapel (`grafadolf`) | Heiligerlee | 1873 | 35.2 x 12.9 | 13.5 (3D BAG) | 14376 / 1536 / 100 | 0.97, 100% | 188809510, 1895100000015374 |
| Kluizenarij OLV van de Besloten Tuin (`kluizenarij`) | Warfhuizen | 1858 | 26.3 x 9.3 | 15.5 (3D BAG) | 8808 / 896 / 60 | 0.96, 100% | 276680152, 1663100000004566 |
| Pepergasthuiskerk (`pepergasthuiskerk`) | Schuitenschuiverskwartier | 1800 | 25.4 x 9 | 13.5 (3D BAG) | 8996 / 812 / 40 | 0.96, 100% | 97631594, 0014100010956007 |
| Hervormde kerk van Obergum (`obergum`) | Winsum | 1250 | 31.3 x 9.3 | 19.5 (3D BAG) | 11304 / 916 / 60 | 0.95, 100% | 51881952, 0053100000006263 |
| Kerk van Wirdum (`wirdum`) | Wirdum | 1250 | 24.1 x 10.9 | 18 (3D BAG) | 10180 / 980 / 40 | 0.97, 100% | 50986439, 0024100000147013 |
| Pancratiuskerk (`godlinze`) | Godlinze | 1886 | 41 x 13.5 | 29.5 (3D BAG) | 15296 / 1584 / 120 | 0.92, 100% | 48350806, 0010100000014339 |
| Kerk van Zuurdijk (`zuurdijk`) | Zuurdijk | 1300 | 18.8 x 11.5 | 16.5 (3D BAG) | 7020 / 372 / 40 | 0.94, 100% | 276408512, 1663100000003552 |
| Kerk van Saaxumhuizen (`saaxum`) | Saaxumhuizen | 1300 | 26.2 x 11.5 | 17.5 (3D BAG) | 9484 / 868 / 40 | 0.97, 100% | 271394567, 0053100000008019 |
| Kerk Woltersum (`woltersumkerkwoltersum`) | Woltersum | 1838 | 21.8 x 12.9 | 24.5 (3D BAG) | 8364 / 420 / 40 | 0.95, 100% | 270329474, 0009100007679769 |
| kerk Leegkerk (`leegkerkkerkleegkerk`) | Leegkerk | 1345 | 26.8 x 10.2 | 15 (3D BAG) | 10576 / 1084 / 80 | 0.95, 100% | 47456056, 0014100010910948 |
| Stefanuskerk (`noorddijkstefanuskerk`) | Noorddijk | 1735 | 27.5 x 9.5 | 25 (3D BAG) | 10728 / 1108 / 60 | 0.96, 100% | 47488507, 0014100010958192 |
| Jacobuskerk (`feerwerdjacobuskerk`) | Feerwerd | 1859 | 22.7 x 9.8 | 15.5 (3D BAG) | 7996 / 788 / 40 | 0.95, 100% | 51879910, 0053100000008268 |
| Sint Willibrordus (`kleinemeersintwillibrordus`) | Kleinemeer | 1872 | 68.1 x 34 | 28 (3D BAG) | 39684 / 4268 / 140 | 0.96, 100% | 295918906, 0018100000124263 |
| Semsstraatkerk (`eerstedwarsdiepsemsstraatkerk`) | Eerste Dwarsdiep | 1830 | 41.3 x 38.5 | 23 (3D BAG) | 23568 / 2060 / 140 | 0.98, 100% | 286548998, 0037100000013413 |
| Immanuelkerk (`bafloimmanuelkerk`) | Baflo | 1890 | 33.7 x 29.6 | 15.5 (3D BAG) | 20764 / 2132 / 140 | 0.97, 100% | 271249136, 0053100000006907 |
| Irenekerk (`bierumirenekerk`) | Bierum | 1890 | 33.2 x 29.8 | 15.5 (3D BAG) | 16492 / 1744 / 120 | 0.98, 100% | 278809559, 0010100000018048 |
| Hervormde Kerk (`vlagtweddehervormdekerk`) | Vlagtwedde | 1884 | 36.8 x 23.9 | 18.5 (3D BAG) | 13732 / 1536 / 120 | 0.98, 100% | 286747563, 0048100000004433 |
| Margaretha Hardenbergkerk (`wildervankmargarethahardenberg`) | Wildervank | 1659 | 33.8 x 25.4 | 24 (3D BAG) | 19756 / 1892 / 140 | 0.97, 100% | 280527204, 0047100000268724 |
| Jacobus de Meerderekerk (`uithuizenjacobusdemeerderekerk`) | Uithuizen | 1850 | 38.7 x 21.4 | 22 (3D BAG) | 20416 / 2276 / 140 | 0.96, 100% | 278289643, 1651100000004057 |
| Maria ten Hemelopneming (`bedummariatenhemelopneming`) | Bedum | 1880 | 41.2 x 18.8 | 23 (3D BAG) | 17804 / 1744 / 140 | 0.97, 100% | 270481823, 0005100000001253 |
| Remonstrantse Kerk (`stationsgebiedremonstrantseker`) | Stationsgebied | 1887 | 28.6 x 25.6 | 23 (3D BAG) | 16592 / 1420 / 80 | 0.97, 100% | 47470553, 0014100010920625 |
| Kerk Hervormde Gemeente Ommelanderwijk - Zuidwending (`ommelanderwijkkerkhervormdegem`) | Ommelanderwijk | 1845 | 35.3 x 19.1 | 15.5 (3D BAG) | 14764 / 1628 / 80 | 0.96, 100% | 280427948, 0047100000272098 |
| Sebastiaan/Fabius (`zuidhornsebastiaanfabius`) | Zuidhorn | 1500 | 38.8 x 16.3 | 24 (3D BAG) | 17168 / 1516 / 100 | 0.94, 100% | 278924542, 0056100000000635 |
| Wierdekerk PKN (`sauwerdwierdekerkpkn`) | Sauwerd | 1898 | 28.4 x 22 | 10.5 (3D BAG) | 12824 / 1644 / 140 | 0.95, 100% | 206355335, 0053100000001339 |
| 't Nijkerkje (`oosteindetnijkerkje`) | Oosteinde | 1846 | 24.6 x 23 | 14 (3D BAG) | 13060 / 1284 / 80 | 0.98, 100% | 49883101, 1651100000005639 |
| Sebastianuskerk (`noordwoldesebastianuskerk`) | Noordwolde | 1639 | 37.2 x 12.9 | 28 (3D BAG) | 13384 / 1300 / 60 | 0.96, 100% | 52784955, 0005100000003518 |
| Kerk van Harkstede (`harkstedekerkvanharkstede`) | Harkstede | 1700 | 22.5 x 21 | 22 (3D BAG) | 15004 / 2240 / 140 | 0.93, 100% | 279695289, 0040100000011121 |
| Bartholemeus kerk (`beertabartholemeuskerk`) | Beerta | 1880 | 36.4 x 12.5 | 18.5 (3D BAG) | 12572 / 1260 / 40 | 0.99, 100% | 49822048, 1895100000026468 |
| Helperkerk (`coendersborghelperkerk`) | Coendersborg | 1885 | 28.4 x 14.2 | 20 (3D BAG) | 11320 / 1204 / 100 | 0.97, 100% | 47480249, 0014100010907537 |
| Johanneskerk (`losdorpjohanneskerk`) | Losdorp | 1776 | 24.9 x 16 | 20.5 (3D BAG) | 12588 / 1320 / 120 | 0.96, 100% | 278809558, 0010100000017065 |
| Hervormde Kerk (`blijhamhervormdekerk`) | Blijham | 1872 | 31.9 x 11.8 | 26 (3D BAG) | 10996 / 1052 / 40 | 0.97, 100% | 53775707, 0007100000002827 |
| Waterstaatskerk (`nieuwbeertawaterstaatskerk`) | Nieuw-Beerta | 1856 | 28.7 x 12.3 | 20.5 (3D BAG) | 13520 / 1156 / 40 | 0.96, 100% | 185636680, 1895100000026482 |
| Johannes de Doper (`zandeweerjohannesdedoper`) | Zandeweer | 1300 | 28.9 x 11.8 | 15 (3D BAG) | 13164 / 1356 / 80 | 0.97, 100% | 49881076, 1651100000009258 |
| Kerk van Hornhuizen (`hornhuizenkerkvanhornhuizen`) | Hornhuizen | 1850 | 31.8 x 10.5 | 25 (3D BAG) | 14552 / 1520 / 140 | 0.96, 100% | 47347939, 1663100000000914 |
| Kerk Kropswolde (`kropswoldekerkkropswolde`) | Kropswolde | 1773 | 29.7 x 10.7 | 16.5 (3D BAG) | 11060 / 1108 / 100 | 0.97, 100% | 295743329, 0018100000070109 |
| Protestantse gemeente Hoogkerk (`hoogkerkprotestantsegemeenteho`) | Hoogkerk | 1250 | 28.1 x 11.2 | 18 (3D BAG) | 12336 / 1100 / 80 | 0.96, 100% | 47455703, 0014100010911095 |
| Hervormde Kerk (`visvliethervormdekerk`) | Visvliet | 1650 | 31.7 x 9.6 | 14 (3D BAG) | 11212 / 1000 / 60 | 0.93, 100% | 278953523, 0056100000001881 |
| Kerk van Nieuw Scheemda (`nieuwscheemdakerkvannieuwschee`) | Nieuw-Scheemda | 1661 | 23.9 x 12.5 | 20.5 (3D BAG) | 11744 / 1188 / 60 | 0.93, 100% | 49816158, 1895100000016867 |
| Sint-Ludgerkerk (`garnwerdsintludgerkerk`) | Garnwerd | 1859 | 27.5 x 10.8 | 27 (3D BAG) | 10948 / 1192 / 80 | 0.96, 100% | 51879335, 0053100000007921 |
| Dorpskerk (`overschilddorpskerk`) | Overschild | 1880 | 27.8 x 10.1 | 15.5 (3D BAG) | 10620 / 1108 / 40 | 0.95, 100% | 279544300, 0040100000007849 |
| St. Joriskerk (`westerleestjoriskerk`) | Westerlee | 1776 | 26.1 x 10.6 | 22.5 (3D BAG) | 9708 / 836 / 40 | 0.97, 100% | 184612936, 1895100000014333 |
| Torenkerk Gereformeerde Kerk (`lutjegasttorenkerkgereformeerd`) | Lutjegast | 1877 | 19.4 x 13.7 | 15.5 (3D BAG) | 7080 / 496 / 80 | 0.96, 100% | 278972033, 0015100000005725 |
| De Protestantse gemeente Marum - Noordwijk (`marumdeprotestantsegemeentemar`) | Marum | 1200 | 23.1 x 11.4 | 17 (3D BAG) | 9012 / 992 / 80 | 0.97, 100% | 279039703, 0025100000007244 |
| Hervormde Kerk (`kolhamhervormdekerk`) | Kolham | 1642 | 21.9 x 11.1 | 14 (3D BAG) | 8304 / 420 / 60 | 0.96, 100% | 279565157, 0040100000009741 |
| Kerk van Oosterwijtwerd (`oosterwijtwerdkerkvanoosterwij`) | Oosterwijtwerd | 1666 | 24.3 x 9.9 | 11.5 (3D BAG) | 11340 / 1296 / 80 | 0.94, 100% | 50986984, 0024100000147929 |
| Kloosterkerk (`thesingekloosterkerk`) | Thesinge | 1786 | 20.7 x 11.1 | 19.5 (3D BAG) | 8036 / 396 / 40 | 0.96, 100% | 270303669, 0009100007678907 |
| Onze Lieve Vrouwe Kerk (`tinallingeonzelievevrouwekerk`) | Tinallinge | 1280 | 22.5 x 10.2 | 20 (3D BAG) | 9940 / 980 / 40 | 0.95, 100% | 51883759, 0053100000001247 |
| Kerk van Eenum (`eenumkerkvaneenum`) | Eenum | 1200 | 21.8 x 10.2 | 18.5 (3D BAG) | 7732 / 372 / 40 | 0.96, 100% | 50986721, 0024100000147916 |
| Kerk van Onderdendam (`onderdendamkerkvanonderdendam`) | Onderdendam | 1840 | 20.7 x 10.7 | 17 (3D BAG) | 7480 / 452 / 80 | 0.97, 100% | 52785558, 0005100000002319 |
| 't Marnehoes (`wehedenhoorntmarnehoes`) | Wehe-den Hoorn | 1335 | 24 x 9.2 | 21.5 (3D BAG) | 9412 / 868 / 40 | 0.95, 100% | 51860169, 1663100000004646 |
| Petruskerk (`woldendorppetruskerk`) | Woldendorp | 1200 | 21.4 x 10.2 | 22.5 (3D BAG) | 6868 / 352 / 60 | 0.96, 100% | 278834870, 0010100000007020 |
| Kerk van Opwierde (`opwierdekerkvanopwierde`) | Opwierde | 1250 | 20.9 x 10.4 | 19 (3D BAG) | 6936 / 268 / 40 | 0.95, 100% | 279345867, 0003100000118486 |
| Hervormde Kerk (`adorphervormdekerk`) | Adorp | 1667 | 22.3 x 9.3 | 19.5 (3D BAG) | 9580 / 868 / 40 | 0.95, 100% | 51880392, 0053100000000965 |
| Nicolaaskerk (`oldenzijlnicolaaskerk`) | Oldenzijl | 1200 | 22.9 x 8.9 | 16 (3D BAG) | 9632 / 892 / 60 | 0.97, 100% | 278156592, 1651100000011753 |
| Hervormde Kerk Opende (`opendeoosthervormdekerkopende`) | Opende-Oost | 1748 | 19.8 x 9.8 | 11 (3D BAG) | 6712 / 484 / 80 | 0.97, 100% | 278999992, 0015100000007990 |
| Kerkje van Heveskes (`weiwerdkerkjevanheveskes`) | Weiwerd | 1778 | 21.7 x 8.9 | 17.5 (3D BAG) | 6360 / 268 / 40 | 0.93, 100% | 48355683, 0010100000005654 |
| Kerk van Den Ham (`denhamkerkvandenham`) | Den Ham | 1729 | 21.3 x 8.7 | 17.5 (3D BAG) | 6704 / 376 / 60 | 0.94, 100% | 278908639, 0056100000002008 |
| Zonder naam (kerk, 1866) (`kerk1293268642`) | Uithuizen | 1866 | 59.8 x 24.3 | 16 (3D BAG) | 27296 / 2420 / 140 | 0.97, 100% | 1293268642, 1651100000010780 |
| Zonder naam (kerk, 1863) (`kerk270331544`) | Wittewierum | 1863 | 25.8 x 10.4 | 16.5 (3D BAG) | 10356 / 1028 / 40 | 0.95, 100% | 270331544, 0009100007679623 |
| Zonder naam (kerk, 1840) (`kerk271714493`) | Muntendam | 1840 | 25.6 x 15.6 | 13.5 (3D BAG) | 11376 / 1124 / 60 | 0.98, 100% | 271714493, 1987100000000959 |
| Zonder naam (kerk, 1709) (`kerk272606731`) | Zuidbroek | 1709 | 36.8 x 23 | 23 (3D BAG) | 18612 / 1588 / 60 | 0.97, 100% | 272606731, 1987100000002225 |
| Zonder naam (kerk, 1875) (`kerk272631753`) | Ezinge | 1875 | 20.8 x 10.6 | 15 (3D BAG) | 6736 / 292 / 40 | 0.96, 100% | 272631753, 0053100000008601 |
| Zonder naam (kerk, 1450) (`kerk276375197`) | Vierhuizen | 1450 | 21.3 x 10.1 | 14.5 (3D BAG) | 7264 / 316 / 40 | 0.95, 100% | 276375197, 1663100000006751 |
| Zonder naam (kerk, 1873) (`kerk276564400`) | Den Hoorn | 1873 | 34.8 x 16.3 | 10.5 (3D BAG) | 13536 / 1416 / 60 | 0.96, 100% | 276564400, 1663100000003976 |
| Zonder naam (kerk, 1250) (`kerk278845000`) | Fransum | 1250 | 21.2 x 9.5 | 14.5 (3D BAG) | 7068 / 348 / 60 | 0.94, 100% | 278845000, 0056100000002209 |
| Zonder naam (kerk, 1819) (`kerk278908673`) | Niehove | 1819 | 29.8 x 9.3 | 12 (3D BAG) | 10624 / 940 / 40 | 0.95, 100% | 278908673, 0056100000002047 |
| Zonder naam (kerk, 1830) (`kerk279049987`) | Nuis | 1830 | 22 x 9.5 | 11.5 (3D BAG) | 8964 / 916 / 60 | 0.94, 100% | 279049987, 0025100000001998 |
| Zonder naam (kerk, 1289) (`kerk280202159`) | Schildwolde | 1289 | 26.7 x 9.5 | 15 (3D BAG) | 11036 / 1024 / 80 | 0.96, 100% | 280202159, 0040100000007543 |
| Zonder naam (kerk, 1680) (`kerk280527149`) | Wildervank | 1680 | 20.9 x 19.7 | 10.5 (3D BAG) | 10564 / 732 / 100 | 0.96, 100% | 280527149, 0047100000278403 |
| Zonder naam (kerk, 1841) (`kerk286138332`) | Vriescheloo | 1841 | 23.6 x 9.6 | 14.5 (3D BAG) | 8116 / 788 / 40 | 0.98, 100% | 286138332, 0007100000000953 |
| Zonder naam (kerk, 1856) (`kerk48353755`) | Farmsum | 1856 | 41 x 20.9 | 40 (3D BAG) | 22264 / 1852 / 120 | 0.98, 100% | 48353755, 0010100000011107 |
| Zonder naam (kerk, 1718) (`kerk49818264`) | Nieuwolda | 1718 | 41.5 x 11.8 | 28 (3D BAG) | 13872 / 1616 / 120 | 0.98, 100% | 49818264, 1895100000013284 |
| Zonder naam (kerk, 1275) (`kerk49822828`) | Modderland | 1275 | 27.5 x 12.7 | 18 (3D BAG) | 13500 / 1384 / 100 | 0.97, 100% | 49822828, 1895100000026477 |
| Zonder naam (kerk, 1100) (`kerk50986832`) | Leermens | 1100 | 29.6 x 15.9 | 16.5 (3D BAG) | 14260 / 1092 / 60 | 0.95, 100% | 50986832, 0024100000151355 |
| Zonder naam (kerk, 1843) (`kerk51860524`) | Kloosterburen | 1843 | 26.6 x 10.3 | 23.5 (3D BAG) | 10224 / 1012 / 60 | 0.96, 100% | 51860524, 1663100000000130 |
| Zonder naam (kerk, 1240) (`kerk52884370`) | Noordbroek | 1240 | 44.8 x 26 | 24 (3D BAG) | 24772 / 3088 / 140 | 0.96, 99% | 52884370, 1987100000003251 |
| Zonder naam (kerk, 1815) (`kerk94774416`) | Bisschopskwartier | 1815 | 32.2 x 19.9 | 17 (3D BAG) | 15348 / 1748 / 140 | 0.97, 100% | 94774416, 0014100010932668 |

### Borgen, kastelen, landhuizen en gasthuizen

| Gebouw | Plaats | Jaar | Voetafdruk (m) | Hoogte (m) | Driehoeken 0 / 1 / 3 | Jaccard, dekking | OSM way, BAG-pand |
|---|---|---|---|---|---|---|---|
| Menkemaborg (`menkemaborg`) | Uithuizen | 1841 | 24.4 x 20.1 | 15 (3D BAG) | 19220 / 1404 / 20 | 0.96, 100% | 278296097, 1651100000010982 |
| Fraeylemaborg (`fraeylemaborg`) | Slochteren | 1600 | 30.7 x 22.9 | 21.5 (3D BAG) | 15976 / 1288 / 100 | 0.96, 100% | 52817990, 0040100000001537 |
| Borg Verhildersum (`verhildersum`) | 't Stort | 1450 | 29.7 x 9.7 | 12 (3D BAG) | 14696 / 1148 / 20 | 0.97, 100% | 51860115, 1663100000003355 |
| Allersmaborg (`allersmaborg`) | Allersma | 1800 | 43.4 x 16.1 | 12.5 (3D BAG) | 17576 / 1572 / 80 | 0.96, 100% | 51879903, 0053100000008356 |
| Piloersemaborg (`piloersemaborg`) | Den Ham | 1633 | 55.7 x 40.9 | 14.5 (3D BAG) | 26308 / 2192 / 120 | 0.96, 100% | 49067013, 0056100000010598 |
| Ekenstein (`ekenstein`) | Eekwerderdraai | 1648 | 51.9 x 33.2 | 12 (3D BAG) | 38940 / 5340 / 120 | 0.95, 100% | 52769802, 0003100000117579 |
| Coendersborg (`coendersborg`) | Coendersborg | 1800 | 34.1 x 24.6 | 9 (3D BAG) | 15524 / 980 / 20 | 0.97, 100% | 47509452, 0014100010917193 |
| Ennemaborg (`ennemaborg`) | Midwolda | 1620 | 14.9 x 13.6 | 16 (3D BAG) | 11468 / 880 / 20 | 0.94, 100% | 49817208, 1895100000012589 |
| Burcht Wedde (`wedde`) | Wedde | 1658 | 19.2 x 15.1 | 14.5 (3D BAG) | 14524 / 1312 / 60 | 0.95, 100% | 53778128, 0007100000000304 |
| Borg Ewsum (`ewsum`) | Middelstum | 1472 | 12 x 11.8 | 7 (3D BAG) | 6272 / 860 / 100 | 0.98, 100% | 278492523, 0024100000145118 |
| Huis te Glimmen (`huisteglimmen`) | Glimmen | 1900 | 24.8 x 18.9 | 13 (3D BAG) | 13624 / 1064 / 60 | 0.95, 100% | 53618161, 0017100000000006 |
| Pepergasthuis (`pepergasthuis`) | Schuitenschuiverskwartier | 1405 | 59.3 x 57.9 | 16.5 (3D BAG) | 39852 / 6184 / 120 | 0.94, 100% | 270166074, 0014100010951589 |
| Mepschengasthuis (`mepschen`) | A-kwartier | 1479 | 24 x 18.6 | 15 (3D BAG) | 17572 / 1400 / 100 | 0.95, 100% | 270164704, 0014100010947908 |
| Latteringe Gasthuis (`latteringe`) | A-kwartier | 1736 | 24.7 x 11 | 10.5 (3D BAG) | 12628 / 880 / 40 | 0.96, 100% | 270166162, 0014100010956502 |
| Zeylsgasthuis (`zeylsgasthuis`) | A-kwartier | 1751 | 16.7 x 12 | 9.5 (3D BAG) | 8312 / 500 / 20 | 0.93, 100% | 270164757, 0014100010921052 |
| Aduardergasthuis (`aduardergasthuis`) | Westerhaven | 1775 | 28 x 9.3 | 10 (3D BAG) | 12152 / 716 / 20 | 0.93, 100% | 270164749, 0014100010925011 |
| Juffer Tette Alberdagasthuis (`juffertette`) | Ebbingekwartier | 1658 | 20.9 x 13 | 9 (3D BAG) | 12060 / 948 / 60 | 0.94, 100% | 270143852, 0014100010907113 |
| Middengasthuis (`middengasthuis`) | Sledemennerbuurt | 1895 | 53.3 x 42.8 | 10 (3D BAG) | 34780 / 3088 / 120 | 0.95, 100% | 270144220, 0014100010949426 |
| Corneliagasthuis (`corneliagasthuis`) | Bisschopskwartier | 1850 | 18.1 x 10.7 | 10 (3D BAG) | 11220 / 780 / 60 | 0.98, 100% | 270164357, 0014100010934581 |
| Poortershoes (`poortershoes`) | Zuiderpark | 1881 | 31 x 15.6 | 14 (3D BAG) | 17296 / 1220 / 40 | 0.96, 100% | 47480350, 0014100010924536 |
| Het Kasteel (`hetkasteel`) | Sledemennerbuurt | 1898 | 38.9 x 28.1 | 29.5 (3D BAG) | 26668 / 2000 / 100 | 0.99, 100% | 47468371, 0014100010910769 |
| Gemaal De Waterwolf (`waterwolf`) | Electra | 1920 | 52.9 x 17 | 16.5 (3D BAG) | 24952 / 1640 / 40 | 0.97, 100% | 278879378, 0056100000002073 |
| Grovestins (`grovestins`) | Kommerzijl | 1880 | 48.9 x 22.4 | 13 (3D BAG) | 19320 / 1480 / 80 | 0.97, 100% | 278892506, 0056100000001951 |
| Landhuis & Parktuin Oosterhouw (`oosterhouw`) | De Houw | 1868 | 27.2 x 21.8 | 9.5 (3D BAG) | 14004 / 1428 / 100 | 0.94, 100% | 276408342, 1663100000003505 |
| Drostenborg (`drostenborg`) | Uiterburen | 1875 | 29.1 x 14.1 | 7.5 (3D BAG) | 7160 / 752 / 80 | 0.96, 100% | 272604731, 1987100000003096 |
| Sluiskantoor (`sluiskantoor`) | Badstratenbuurt | 1864 | 15.4 x 9.2 | 9 (3D BAG) | 7016 / 572 / 40 | 0.92, 100% | 269645959, 0014100010921426 |
| Regulateurshuis voormalige gasfabriek (`regulateurshuis`) | Ebbingekwartier | 1892 | 16.9 x 9.8 | 11 (3D BAG) | 10428 / 1044 / 120 | 0.96, 100% | 47469440, 0014100010919055 |
| Dorpshuis "De Fakkel" (`fakkel`) | Uithuizen | 1905 | 40.4 x 11.4 | 10.5 (3D BAG) | 14920 / 1216 / 80 | 0.93, 100% | 278289141, 1651100000010301 |
| Villa Sonnevanck (`sonnevanck`) | Villabuurt | 1913 | 26.2 x 22.9 | 16.5 (3D BAG) | 18864 / 1552 / 80 | 0.97, 100% | 47508719, 0014100010907483 |
| Villa Hilghestede (`hilghestede`) | Villabuurt | 1895 | 20.2 x 20.1 | 15 (3D BAG) | 15496 / 1280 / 80 | 0.97, 100% | 268699122, 0014100010914477 |
| Villa Heymans (`heymans`) | Stationsgebied | 1894 | 16.6 x 14.4 | 14.5 (3D BAG) | 12620 / 996 / 60 | 0.95, 100% | 270164590, 0014100010934635 |
| Welgelegen (`welgelegen`) | Nieuw Woelwijck | 1655 | 28.9 x 15.1 | 12 (3D BAG) | 11836 / 856 / 40 | 0.95, 100% | 295859689, 0018100000085916 |
| Rusthoven (`rusthoven`) | Eekwerderdraai | 1686 | 15.2 x 13.7 | 14.5 (3D BAG) | 9532 / 860 / 60 | 0.95, 100% | 50986622, 0024100000146719 |
| Vliethoven (`vliethoven`) | Amsweer | 1700 | 22 x 10.5 | 14 (3D BAG) | 13312 / 940 / 40 | 0.91, 100% | 48352970, 0010100000008323 |
| Langwyck (`langwyck`) | Westerbroek | 1850 | 19 x 13.8 | 10.5 (3D BAG) | 9280 / 664 / 40 | 0.93, 100% | 295709487, 0018100000057494 |
| Vaartwijk (`vaartwijk`) | Westerbroek | 1725 | 16.8 x 12.1 | 12 (3D BAG) | 9608 / 548 / 20 | 0.93, 100% | 295709382, 0018100000118308 |
| Groenestein (`groenestein`) | Coendersborg | 1685 | 17.2 x 17 | 14 (3D BAG) | 13624 / 944 / 40 | 0.97, 100% | 47510178, 0014100010903857 |
| De Groninger Punt (`groningerpunt`) | Glimmen | 1726 | 39.1 x 28.8 | 10 (3D BAG) | 16552 / 1480 / 60 | 0.97, 100% | 276800373, 0017100000000017 |
| 't Waarhuis (`waarhuis`) | Aduarderzijl | 1706 | 24.3 x 14.1 | 9 (3D BAG) | 10908 / 1020 / 60 | 0.97, 100% | 272630173, 0053100000008184 |
| Berlagehuis (`berlagehuis`) | Usquert | 1929 | 19.1 x 17.9 | 19.5 (3D BAG) | 17072 / 1380 / 120 | 0.96, 100% | 49879243, 1651100000011233 |
| Zonder naam (gebouw, 1846) (`bouw195135162`) | Winschoten | 1846 | 28.8 x 15.4 | 13.5 (3D BAG) | 13316 / 1068 / 60 | 0.98, 100% | 195135162, 1895100000004055 |
| Zonder naam (gebouw, 1915) (`bouw270060218`) | Damsterdiep | 1915 | 22.1 x 13.2 | 32.5 (3D BAG) | 14524 / 1004 / 60 | 0.94, 100% | 270060218, 0014100010962453 |
| Zonder naam (gebouw, 1912) (`bouw47468805`) | Oranjebuurt | 1912 | 17.9 x 17.9 | 57 (3D BAG) | 17100 / 1180 / 100 | 0.98, 100% | 47468805, 0014100010913807 |

### Molens

| Gebouw | Plaats | Jaar | Voetafdruk (m) | Hoogte (m) | Driehoeken 0 / 1 / 3 | Jaccard, dekking | OSM way, BAG-pand |
|---|---|---|---|---|---|---|---|
| Molen Berg (`molenberg`) | Bomenbuurt | 1854 | 20.4 x 14.6 | 23.5 (3D BAG) | 15460 / 1352 / 60 | 0.97, 100% | 49814468, 1895100000004297 |
| Molen Dijkstra (`molendijkstra`) | Zeeheldenbuurt | 1920 | 15.3 x 13.6 | 25.5 (3D BAG) | 15044 / 1188 / 60 | 0.96, 100% | 49814547, 1895100000000570 |
| Molen Edens (`molenedens`) | Centrum | 1763 | 10.7 x 10.5 | 26.5 (3D BAG) | 10452 / 1012 / 60 | 0.97, 100% | 195008778, 1895100000002360 |
| Korenmolen Hunsingo (`hunsingo`) | Onderdendam | 1855 | 15.5 x 9.5 | 21.5 (3D BAG) | 11336 / 1248 / 60 | 0.95, 100% | 52785562, 0005100000002356 |
| Westerse Molen (`westersemolen`) | Noordbroeksterhamrik | 1862 | 8 x 7.9 | 13.5 (3D BAG) | 2240 / 420 / 60 | 0.94, 100% | 118792281, 1895100000030220 |
| De Noordermolen (`noordermolen`) | Noordbroeksterhamrik | 1805 | 8.4 x 8.1 | 13.5 (3D BAG) | 3976 / 584 / 60 | 0.93, 100% | 272616218, 1987100000003467 |
| Westerhornermolen (`westerhornermolen`) | Gaarkeuken | 1829 | 7.9 x 7.7 | 15 (3D BAG) | 2096 / 420 / 60 | 0.92, 100% | 278958932, 0056100000006655 |
| Udema's molen (`udemamolen`) | Ganzedijk | 1868 | 8.7 x 8.6 | 18 (3D BAG) | 2216 / 420 / 60 | 0.92, 100% | 191158149, 1895100000026499 |
| Noordermolen (`garmerwoldenoordermolen`) | Garmerwolde | 1915 | 6.5 x 6.4 | 11.5 (3D BAG) | 2072 / 420 / 60 | 0.94, 100% | 269069419, 0014100010925235 |
| Kloostermolen (`kloostermolen`) | Garrelsweer | 1960 | 7.8 x 7.8 | 12.5 (3D BAG) | 2072 / 420 / 60 | 0.92, 98% | 278526934, 0024100000145825 |
| Olinger Koloniemolen (`olingermolen`) | Laskwerd | 1900 | 7.7 x 7.6 | 14 (3D BAG) | 2120 / 420 / 60 | 0.92, 100% | 279312293, 0003100000117506 |
| De Witte Molen (`wittemolen`) | Harendermolen | 1850 | 9.5 x 9.5 | 20 (geschat) | 2360 / 420 / 60 | 0.92, 100% | 273077171, 0017100000007282 |
| De Korenbloem (`korenbloem`) | Wedderheide | 1916 | 9.4 x 9.3 | 21 (3D BAG) | 9132 / 988 / 60 | 0.95, 100% | 286138390, 0007100000003843 |

### Boerderijen

| Gebouw | Plaats | Jaar | Voetafdruk (m) | Hoogte (m) | Driehoeken 0 / 1 / 3 | Jaccard, dekking | OSM way, BAG-pand |
|---|---|---|---|---|---|---|---|
| De Turfschuur (`turfschuur`) | Bourtange | 1988 | 29.3 x 6.7 | 8.5 (3D BAG) | 4776 / 116 / 20 | 0.96, 100% | 53966273, 0048100000001983 |
| Wester-Houw (`westerhouw`) | De Houw | 1908 | 78.5 x 25 | 11 (geschat) | 17392 / 1260 / 100 | 0.95, 100% | 276392434, 1663100000003352 |
| Boikemaheerd (`boikemaheerd`) | Ezinge | 1799 | 51.3 x 35.5 | 12 (3D BAG) | 15584 / 1320 / 100 | 0.97, 100% | 272631589, 0053100000008724 |
| Hunzeroord (`hunzeroord`) | Dorkwerd | 1835 | 26.5 x 14.7 | 10 (3D BAG) | 6372 / 580 / 80 | 0.96, 100% | 268469926, 0014100010957611 |
| Tres Jolie (`tresjolie`) | Noordlaren | 1900 | 29.9 x 21.6 | 8.5 (3D BAG) | 8304 / 784 / 100 | 0.98, 100% | 276793558, 0017100000004271 |
| Huis (`huisnoordlaren`) | Noordlaren | 1650 | 25.5 x 12.4 | 9.5 (3D BAG) | 5580 / 412 / 60 | 0.97, 100% | 276793973, 0017100000007025 |
| Almaheert (`almaheert`) | Lutje Marne | 1850 | 52.4 x 35.1 | 13 (geschat) | 11240 / 568 / 60 | 0.99, 100% | 51883794, 0053100000005965 |
| Dinghweer (`dinghweer`) | Hemert | 1609 | 46.6 x 36.7 | 12.5 (geschat) | 9932 / 592 / 80 | 0.99, 100% | 270329353, 0009100007677311 |
| De Rollen (`derollen`) | Ruischerbrug | 1798 | 46.2 x 28.7 | 10 (3D BAG) | 15280 / 908 / 100 | 0.98, 100% | 269062900, 0014100010904095 |
| Maarlandhoeve (`maarlandhoeve`) | Doodstil | 1839 | 38.4 x 21.2 | 10.5 (3D BAG) | 8796 / 388 / 40 | 0.97, 100% | 278294735, 1651100000011605 |
| Hammelandhoeve (`hammelandhoeve`) | Lutje Marne | 1898 | 44.9 x 32.7 | 11.5 (3D BAG) | 9068 / 604 / 80 | 0.99, 100% | 51883954, 0053100000000963 |
| 't Vinkhuys (`vinkhuys`) | Gesteentenkwartier | 1850 | 38.8 x 19.3 | 12 (3D BAG) | 7788 / 328 / 40 | 0.98, 100% | 268554423, 0014100010909710 |
| Lindenhoeve (`lindenhoeve`) | Noorddijk | 1915 | 40.6 x 17.4 | 10 (3D BAG) | 8784 / 448 / 60 | 0.95, 100% | 269062914, 0014100010958191 |
| Tijumhoeve (`tijumhoeve`) | Winsum | 1993 | 68.3 x 65.5 | 12 (3D BAG) | 31776 / 1676 / 100 | 0.98, 100% | 271235492, 0053100000003780 |
| Zonder naam (boerderij, 1450) (`hoeve1392760267`) | Bisschopskwartier | 1450 | 56.5 x 19.2 | 17.5 (3D BAG) | 16984 / 1476 / 100 | 0.96, 100% | 1392760267, 0014100010916147 |
| Zonder naam (boerderij, 1910) (`hoeve184592533`) | Westerlee | 1910 | 61 x 24.9 | 11 (geschat) | 14616 / 940 / 100 | 0.99, 100% | 184592533, 1895100000015973 |
| Zonder naam (boerderij, 1865) (`hoeve185200400`) | Scheemda | 1865 | 46.4 x 22.4 | 12 (3D BAG) | 12668 / 792 / 100 | 0.98, 100% | 185200400, 1895100000015212 |
| Zonder naam (boerderij, 1910) (`hoeve185628770`) | Beersterhogen | 1910 | 74.1 x 25.2 | 11.5 (3D BAG) | 15740 / 984 / 100 | 0.98, 100% | 185628770, 1895100000026397 |
| Zonder naam (boerderij, 1874) (`hoeve185636658`) | Nieuw-Beerta | 1874 | 59.1 x 26.5 | 12.5 (3D BAG) | 14324 / 1020 / 100 | 0.99, 100% | 185636658, 1895100000025295 |
| Zonder naam (boerderij, 1900) (`hoeve185861997`) | Nieuw-Beerta | 1900 | 54.3 x 23.1 | 11 (3D BAG) | 12000 / 760 / 100 | 0.98, 100% | 185861997, 1895100000026402 |
| Zonder naam (boerderij, 1850) (`hoeve186579662`) | Hamdijk | 1850 | 68.3 x 34.3 | 13 (3D BAG) | 15452 / 1020 / 100 | 0.98, 100% | 186579662, 1895100000024375 |
| Zonder naam (boerderij, 1887) (`hoeve186579670`) | Hamdijk | 1887 | 60.7 x 24 | 11 (geschat) | 13436 / 1020 / 100 | 0.98, 100% | 186579670, 1895100000024374 |
| Zonder naam (boerderij, 1850) (`hoeve186579674`) | Klein-Ulsda | 1850 | 58.3 x 27.3 | 18 (3D BAG) | 14828 / 1104 / 100 | 0.99, 100% | 186579674, 1895100000026643 |
| Zonder naam (boerderij, 1864) (`hoeve188517541`) | 't Waar | 1864 | 60.4 x 23.9 | 12.5 (3D BAG) | 12908 / 624 / 80 | 0.99, 100% | 188517541, 1895100000012844 |
| Zonder naam (boerderij, 1904) (`hoeve188664422`) | Nieuw-Scheemda | 1904 | 59.8 x 23.7 | 11 (geschat) | 13424 / 996 / 100 | 0.98, 100% | 188664422, 1895100000015557 |
| Zonder naam (boerderij, 1838) (`hoeve188664465`) | Nieuw-Scheemda | 1838 | 59.7 x 23.2 | 11 (geschat) | 13384 / 776 / 100 | 0.98, 100% | 188664465, 1895100000015556 |
| Zonder naam (boerderij, 1890) (`hoeve189070713`) | Oostwolderhamrik | 1890 | 67.6 x 28.1 | 12 (3D BAG) | 19004 / 924 / 100 | 0.97, 100% | 189070713, 1895100000014361 |
| Zonder naam (boerderij, 1876) (`hoeve189087252`) | Nieuwolda | 1876 | 63.2 x 25 | 11 (geschat) | 22624 / 1064 / 100 | 0.99, 100% | 189087252, 1895100000023249 |
| Zonder naam (boerderij, 1717) (`hoeve189603384`) | 't Waar | 1717 | 48.1 x 23.3 | 12 (3D BAG) | 10944 / 568 / 60 | 0.99, 100% | 189603384, 1895100000016902 |
| Zonder naam (boerderij, 1750) (`hoeve189603387`) | 't Waar | 1750 | 58.1 x 32.7 | 12.5 (3D BAG) | 16424 / 1092 / 100 | 0.99, 100% | 189603387, 1895100000017806 |
| Zonder naam (boerderij, 1805) (`hoeve189603389`) | Westeind | 1805 | 60.2 x 24 | 11.5 (3D BAG) | 11520 / 556 / 60 | 0.98, 100% | 189603389, 1895100000016907 |
| Zonder naam (boerderij, 1860) (`hoeve189824625`) | Oostwold | 1860 | 52.5 x 22.7 | 11.5 (3D BAG) | 11780 / 840 / 100 | 0.98, 100% | 189824625, 1895100000013119 |
| Zonder naam (boerderij, 1890) (`hoeve189824629`) | Oostwold | 1890 | 59.5 x 23.1 | 11 (geschat) | 11628 / 628 / 80 | 0.98, 100% | 189824629, 1895100000013118 |
| Zonder naam (boerderij, 1890) (`hoeve189824653`) | Oostwold | 1890 | 60.8 x 39.5 | 12.5 (3D BAG) | 16580 / 1020 / 100 | 0.98, 100% | 189824653, 1895100000013117 |
| Zonder naam (boerderij, 1882) (`hoeve189836089`) | Oostwold | 1882 | 62 x 37.3 | 14.5 (3D BAG) | 14300 / 792 / 100 | 0.98, 100% | 189836089, 1895100000016290 |
| Zonder naam (boerderij, 1894) (`hoeve190106536`) | Oostwold | 1894 | 71.8 x 55.2 | 11 (geschat) | 18184 / 948 / 80 | 0.98, 100% | 190106536, 1895100000013123 |
| Zonder naam (boerderij, 1876) (`hoeve190329860`) | Beersterhogen | 1876 | 69.4 x 21.5 | 11 (geschat) | 14852 / 900 / 100 | 0.98, 100% | 190329860, 1895100000023452 |
| Zonder naam (boerderij, 1930) (`hoeve190658356`) | Beerta | 1930 | 52.4 x 24.5 | 11 (geschat) | 13156 / 788 / 100 | 0.98, 100% | 190658356, 1895100000029385 |
| Zonder naam (boerderij, 1870) (`hoeve190658409`) | Beerta | 1870 | 55.5 x 23.8 | 12 (3D BAG) | 12872 / 864 / 100 | 0.99, 100% | 190658409, 1895100000024917 |
| Zonder naam (boerderij, 1879) (`hoeve190818628`) | Beerta | 1879 | 61.7 x 22.7 | 11.5 (3D BAG) | 12460 / 620 / 100 | 0.97, 100% | 190818628, 1895100000024024 |
| Zonder naam (boerderij, 1857) (`hoeve190818634`) | Beerta | 1857 | 61.4 x 33.4 | 11 (geschat) | 15820 / 1076 / 100 | 0.99, 100% | 190818634, 1895100000024033 |
| Zonder naam (boerderij, 1857) (`hoeve191117175`) | Goldhoorn | 1857 | 77.2 x 26.5 | 13 (3D BAG) | 16856 / 816 / 80 | 0.98, 100% | 191117175, 1895100000026456 |
| Zonder naam (boerderij, 1912) (`hoeve191470665`) | Scheemdermeer | 1912 | 72.6 x 22.7 | 11 (geschat) | 16124 / 1080 / 100 | 0.98, 100% | 191470665, 1895100000013261 |
| Zonder naam (boerderij, 1851) (`hoeve192125054`) | Scheemda | 1851 | 79.8 x 28.2 | 12.5 (3D BAG) | 16464 / 1044 / 100 | 0.97, 100% | 192125054, 1895100000014982 |
| Zonder naam (boerderij, 1894) (`hoeve192125061`) | Scheemda | 1894 | 63.6 x 22.6 | 11 (geschat) | 14264 / 1068 / 100 | 0.99, 100% | 192125061, 1895100000015957 |
| Zonder naam (boerderij, 1910) (`hoeve192125062`) | Scheemda | 1910 | 56.9 x 22.9 | 11 (geschat) | 12168 / 832 / 100 | 0.99, 100% | 192125062, 1895100000018676 |
| Zonder naam (boerderij, 1859) (`hoeve194944048`) | Winschoten | 1859 | 38.5 x 26.8 | 19.5 (3D BAG) | 14172 / 1056 / 100 | 0.98, 100% | 194944048, 1895100000007767 |
| Zonder naam (boerderij, 1761) (`hoeve268461096`) | Dorkwerd | 1761 | 55.3 x 31.8 | 13 (3D BAG) | 14240 / 924 / 100 | 0.97, 100% | 268461096, 0014100010922836 |
| Zonder naam (boerderij, 1830) (`hoeve268469829`) | Het Witte Lam | 1830 | 41.3 x 18 | 11.5 (3D BAG) | 11072 / 708 / 80 | 0.97, 100% | 268469829, 0014100010925062 |
| Zonder naam (boerderij, 1867) (`hoeve268475974`) | Leegkerk | 1867 | 35.5 x 29.8 | 11.5 (3D BAG) | 13092 / 844 / 100 | 0.97, 100% | 268475974, 0014100010943513 |
| Zonder naam (boerderij, 1878) (`hoeve270055957`) | Damsterbuurt | 1878 | 45.5 x 20 | 11 (3D BAG) | 12888 / 1212 / 100 | 0.97, 100% | 270055957, 0014100010958104 |
| Zonder naam (boerderij, 1905) (`hoeve270164663`) | A-kwartier | 1905 | 43.5 x 24.9 | 20.5 (3D BAG) | 13544 / 800 / 100 | 0.98, 100% | 270164663, 0014100010910134 |
| Zonder naam (boerderij, 1890) (`hoeve270164665`) | A-kwartier | 1890 | 50.8 x 32.6 | 15 (3D BAG) | 20720 / 1932 / 100 | 0.96, 100% | 270164665, 0014100010949392 |
| Zonder naam (boerderij, 1850) (`hoeve270164690`) | Westerhaven | 1850 | 46.8 x 20.3 | 15.5 (3D BAG) | 10392 / 696 / 100 | 0.96, 100% | 270164690, 0014100010934718 |
| Zonder naam (boerderij, 1730) (`hoeve270164713`) | Groningen | 1730 | 61.7 x 21.5 | 22 (3D BAG) | 19204 / 1636 / 100 | 0.96, 100% | 270164713, 0014100010913536 |
| Zonder naam (boerderij, 1880) (`hoeve270303797`) | Bovenrijge | 1880 | 39.5 x 28.3 | 10 (3D BAG) | 10024 / 492 / 60 | 0.98, 100% | 270303797, 0009100007678961 |
| Zonder naam (boerderij, 1870) (`hoeve270304150`) | Bovenrijge | 1870 | 47.3 x 36.8 | 13.5 (3D BAG) | 13596 / 812 / 100 | 0.98, 100% | 270304150, 0009100007678805 |
| Zonder naam (boerderij, 1740) (`hoeve270304236`) | Bovenrijge | 1740 | 50 x 34.6 | 11 (3D BAG) | 12680 / 708 / 80 | 0.96, 100% | 270304236, 0009100007679180 |
| Zonder naam (boerderij, 1900) (`hoeve270305113`) | Sint Annen | 1900 | 31.4 x 15.6 | 10 (3D BAG) | 6720 / 340 / 40 | 0.97, 100% | 270305113, 0009100007678465 |
| Zonder naam (boerderij, 1880) (`hoeve270329229`) | Ten Boer | 1880 | 47.9 x 33.1 | 12.5 (3D BAG) | 17224 / 972 / 100 | 0.98, 100% | 270329229, 0009100007677529 |
| Zonder naam (boerderij, 1687) (`hoeve270329763`) | Lellens | 1687 | 21.8 x 16.2 | 11 (3D BAG) | 3960 / 116 / 20 | 0.98, 100% | 270329763, 0009100007679151 |
| Zonder naam (boerderij, 1890) (`hoeve270477010`) | Bedum | 1890 | 46 x 29.1 | 12.5 (3D BAG) | 12320 / 756 / 80 | 0.98, 100% | 270477010, 0005100000003455 |
| Zonder naam (boerderij, 1903) (`hoeve271240489`) | Ernstheem | 1903 | 54 x 43.3 | 11 (geschat) | 11584 / 468 / 60 | 0.99, 100% | 271240489, 0053100000008103 |
| Zonder naam (boerderij, 1626) (`hoeve271240490`) | Ernstheem | 1626 | 67.5 x 31.4 | 13 (3D BAG) | 15236 / 912 / 100 | 0.98, 100% | 271240490, 0053100000008106 |
| Zonder naam (boerderij, 1854) (`hoeve271240493`) | Schilligeham | 1854 | 35 x 28.5 | 12 (3D BAG) | 12936 / 776 / 100 | 0.98, 100% | 271240493, 0053100000007959 |
| Zonder naam (boerderij, 1900) (`hoeve271248255`) | Tinallinge | 1900 | 41.3 x 29.7 | 11.5 (3D BAG) | 11024 / 720 / 80 | 0.97, 100% | 271248255, 0053100000000911 |
| Zonder naam (boerderij, 1911) (`hoeve271249134`) | Dingen | 1911 | 51.2 x 31.3 | 11 (geschat) | 12640 / 1076 / 100 | 0.98, 100% | 271249134, 0053100000007585 |
| Zonder naam (boerderij, 1830) (`hoeve271394517`) | Rasquert | 1830 | 55 x 35.8 | 14 (3D BAG) | 15224 / 504 / 60 | 0.97, 100% | 271394517, 0053100000005850 |
| Zonder naam (boerderij, 1925) (`hoeve271394559`) | Rasquert | 1925 | 53.9 x 37.9 | 13 (3D BAG) | 18616 / 944 / 100 | 0.98, 100% | 271394559, 0053100000005305 |
| Zonder naam (boerderij, 1820) (`hoeve271396314`) | Westernieland | 1820 | 69.3 x 33.7 | 14 (3D BAG) | 21204 / 1324 / 100 | 0.99, 100% | 271396314, 0053100000007303 |
| Zonder naam (boerderij, 1890) (`hoeve271686499`) | Bovenstreek | 1890 | 56.8 x 22.3 | 11 (3D BAG) | 15996 / 892 / 100 | 0.98, 100% | 271686499, 1987100000001051 |
| Zonder naam (boerderij, 1835) (`hoeve271686529`) | Meeden | 1835 | 68.6 x 23.8 | 11 (geschat) | 14204 / 828 / 100 | 0.98, 100% | 271686529, 1987100000001626 |
| Zonder naam (boerderij, 1872) (`hoeve271686530`) | Meeden | 1872 | 60.5 x 21.7 | 11 (geschat) | 17112 / 892 / 100 | 0.98, 100% | 271686530, 1987100000001494 |
| Zonder naam (boerderij, 1856) (`hoeve271686552`) | Meeden | 1856 | 58.6 x 22.7 | 11.5 (3D BAG) | 16844 / 972 / 100 | 0.98, 100% | 271686552, 1987100000001497 |
| Zonder naam (boerderij, 1872) (`hoeve271686564`) | Meeden | 1872 | 57.6 x 24 | 11 (geschat) | 14104 / 932 / 100 | 0.98, 100% | 271686564, 1987100000001122 |
| Zonder naam (boerderij, 1926) (`hoeve272604394`) | Uiterburen | 1926 | 59.4 x 23 | 13 (3D BAG) | 11952 / 568 / 60 | 0.99, 100% | 272604394, 1987100000003081 |
| Zonder naam (boerderij, 1850) (`hoeve272604541`) | Uiterburen | 1850 | 58.1 x 22.6 | 12 (3D BAG) | 15728 / 672 / 80 | 0.98, 100% | 272604541, 1987100000005216 |
| Zonder naam (boerderij, 1850) (`hoeve272614795`) | Korengarst | 1850 | 46.6 x 25.5 | 12 (3D BAG) | 11012 / 660 / 80 | 0.99, 100% | 272614795, 1987100000003456 |
| Zonder naam (boerderij, 1874) (`hoeve272614841`) | Noordbroek | 1874 | 57.6 x 23.1 | 13 (3D BAG) | 16796 / 852 / 80 | 0.99, 100% | 272614841, 1987100000002809 |
| Zonder naam (boerderij, 1900) (`hoeve272614898`) | Noordbroek | 1900 | 59.2 x 22.2 | 10.5 (3D BAG) | 16848 / 892 / 100 | 0.99, 100% | 272614898, 1987100000003398 |
| Zonder naam (boerderij, 1863) (`hoeve272614934`) | Noordbroek | 1863 | 61.2 x 24.4 | 13.5 (3D BAG) | 14032 / 884 / 100 | 0.98, 100% | 272614934, 1987100000002828 |
| Zonder naam (boerderij, 1576) (`hoeve272614952`) | Noordbroek | 1576 | 46.9 x 25 | 11 (3D BAG) | 11720 / 828 / 100 | 0.97, 100% | 272614952, 1987100000003420 |
| Zonder naam (boerderij, 1868) (`hoeve272614960`) | Noordbroek | 1868 | 68.6 x 33 | 12 (3D BAG) | 18072 / 1096 / 100 | 0.98, 100% | 272614960, 1987100000002827 |
| Zonder naam (boerderij, 1912) (`hoeve272614978`) | Noordbroek | 1912 | 72.2 x 23.4 | 11 (geschat) | 23296 / 1328 / 100 | 0.98, 100% | 272614978, 1987100000003226 |
| Zonder naam (boerderij, 1805) (`hoeve272623374`) | Oostum | 1805 | 46.1 x 27.8 | 11 (3D BAG) | 10280 / 504 / 60 | 0.96, 100% | 272623374, 0053100000007612 |
| Zonder naam (boerderij, 1600) (`hoeve272630270`) | Beswerd | 1600 | 52.2 x 28.6 | 12 (3D BAG) | 13840 / 704 / 80 | 0.98, 100% | 272630270, 0053100000008331 |
| Zonder naam (boerderij, 1900) (`hoeve273016748`) | Hoornsedijk | 1900 | 23.1 x 12.8 | 8 (3D BAG) | 6956 / 540 / 80 | 0.98, 100% | 273016748, 0017100000004763 |
| Zonder naam (boerderij, 1801) (`hoeve273205962`) | Oudedijk | 1801 | 46.1 x 35.7 | 12.5 (3D BAG) | 12124 / 708 / 100 | 0.98, 100% | 273205962, 1663100000001301 |
| Zonder naam (boerderij, 1925) (`hoeve273206015`) | Oudedijk | 1925 | 64.4 x 25.7 | 11 (geschat) | 13624 / 660 / 80 | 0.97, 100% | 273206015, 1663100000001877 |
| Zonder naam (boerderij, 1830) (`hoeve273206018`) | Pieterburen | 1830 | 43.8 x 33.5 | 12.5 (3D BAG) | 13144 / 848 / 100 | 0.98, 100% | 273206018, 1663100000001904 |
| Zonder naam (boerderij, 1600) (`hoeve273207456`) | Kloosterburen | 1600 | 59 x 21.5 | 13.5 (3D BAG) | 12624 / 868 / 100 | 0.97, 100% | 273207456, 1663100000000879 |
| Zonder naam (boerderij, 1858) (`hoeve273207565`) | Bokum | 1858 | 69 x 32 | 11 (geschat) | 17928 / 1000 / 100 | 0.99, 100% | 273207565, 1663100000000425 |
| Zonder naam (boerderij, 1863) (`hoeve273594191`) | Klei | 1863 | 74.7 x 37.1 | 11 (geschat) | 19848 / 1168 / 100 | 0.98, 100% | 273594191, 1663100000000011 |
| Zonder naam (boerderij, 1906) (`hoeve273594247`) | Klei | 1906 | 59.7 x 48.6 | 14 (3D BAG) | 23600 / 1636 / 100 | 0.96, 100% | 273594247, 1663100000000945 |
| Zonder naam (boerderij, 1862) (`hoeve276375061`) | Vierhuizen | 1862 | 60.4 x 45.7 | 13 (3D BAG) | 22640 / 1464 / 100 | 0.98, 100% | 276375061, 1663100000010928 |
| Zonder naam (boerderij, 1850) (`hoeve276375110`) | Ulrum | 1850 | 68.9 x 25 | 11 (geschat) | 21032 / 1104 / 100 | 0.98, 100% | 276375110, 1663100000000955 |
| Zonder naam (boerderij, 1853) (`hoeve276391999`) | Niekerk | 1853 | 45.4 x 31.4 | 13 (3D BAG) | 15152 / 1056 / 100 | 0.98, 100% | 276391999, 1663100000008383 |
| Zonder naam (boerderij, 1856) (`hoeve276408391`) | Grijssloot | 1856 | 55.4 x 20.9 | 11 (geschat) | 10668 / 580 / 80 | 0.97, 100% | 276408391, 1663100000003334 |
| Zonder naam (boerderij, 1929) (`hoeve276408426`) | Ewer | 1929 | 60.7 x 32 | 11 (geschat) | 12516 / 596 / 80 | 0.97, 100% | 276408426, 1663100000008313 |
| Zonder naam (boerderij, 1924) (`hoeve276408566`) | Ewer | 1924 | 57.5 x 44.1 | 11 (geschat) | 17228 / 880 / 100 | 0.99, 100% | 276408566, 1663100000008299 |
| Zonder naam (boerderij, 1861) (`hoeve276408595`) | 2e Nijhoezen | 1861 | 77.4 x 37.2 | 13.5 (3D BAG) | 22192 / 1568 / 100 | 0.98, 100% | 276408595, 1663100000003521 |
| Zonder naam (boerderij, 1783) (`hoeve276680236`) | Warfhuizen | 1783 | 51.4 x 26.5 | 11.5 (3D BAG) | 14536 / 824 / 100 | 0.98, 100% | 276680236, 1663100000004743 |
| Zonder naam (boerderij, 1855) (`hoeve276680750`) | Groot Maarslag | 1855 | 69.4 x 36.9 | 11 (geschat) | 16148 / 600 / 60 | 0.99, 100% | 276680750, 1663100000005196 |
| Zonder naam (boerderij, 1900) (`hoeve276688677`) | Villabuurt | 1900 | 43.2 x 19.9 | 11.5 (3D BAG) | 8892 / 412 / 60 | 0.97, 100% | 276688677, 0017100000004810 |
| Zonder naam (boerderij, 1916) (`hoeve276788797`) | Onnen | 1916 | 26.4 x 20.8 | 8 (3D BAG) | 8788 / 596 / 80 | 0.96, 100% | 276788797, 0017100000006876 |
| Zonder naam (boerderij, 1900) (`hoeve276789036`) | Onnen | 1900 | 18.9 x 10.7 | 7.5 (3D BAG) | 3744 / 248 / 40 | 0.96, 100% | 276789036, 0017100000006688 |
| Zonder naam (boerderij, 1900) (`hoeve276789066`) | Onnen | 1900 | 19.9 x 12.9 | 9 (3D BAG) | 4428 / 256 / 40 | 0.97, 100% | 276789066, 0017100000006862 |
| Zonder naam (boerderij, 1856) (`hoeve276789178`) | Harendermolen | 1856 | 19.5 x 13.8 | 8.5 (3D BAG) | 5256 / 316 / 40 | 0.97, 100% | 276789178, 0017100000006672 |
| Zonder naam (boerderij, 1903) (`hoeve276789204`) | Onnen | 1903 | 49.1 x 21.1 | 12.5 (3D BAG) | 9420 / 436 / 60 | 0.98, 100% | 276789204, 0017100000006783 |
| Zonder naam (boerderij, 1850) (`hoeve276793483`) | Noordlaren | 1850 | 32.1 x 18.1 | 10 (3D BAG) | 6864 / 412 / 60 | 0.96, 100% | 276793483, 0017100000007052 |
| Zonder naam (boerderij, 1890) (`hoeve276793488`) | Noordlaren | 1890 | 25.8 x 17 | 8 (3D BAG) | 8260 / 444 / 60 | 0.96, 100% | 276793488, 0017100000006968 |
| Zonder naam (boerderij, 1900) (`hoeve276793515`) | Noordlaren | 1900 | 23.9 x 12.4 | 9 (3D BAG) | 6272 / 496 / 80 | 0.93, 100% | 276793515, 0017100000007024 |
| Zonder naam (boerderij, 1900) (`hoeve276793921`) | Noordlaren | 1900 | 40.4 x 18.1 | 12 (3D BAG) | 8100 / 328 / 40 | 0.98, 100% | 276793921, 0017100000007070 |
| Zonder naam (boerderij, 1876) (`hoeve276793931`) | Noordlaren | 1876 | 34.5 x 17.9 | 12 (3D BAG) | 6336 / 308 / 40 | 0.98, 100% | 276793931, 0017100000007010 |
| Zonder naam (boerderij, 1868) (`hoeve276798052`) | Harendermolen | 1868 | 24.4 x 16.1 | 9 (3D BAG) | 7160 / 576 / 80 | 0.96, 100% | 276798052, 0017100000005852 |
| Zonder naam (boerderij, 1900) (`hoeve276798058`) | Harendermolen | 1900 | 26.1 x 13.1 | 8 (3D BAG) | 6608 / 400 / 60 | 0.97, 100% | 276798058, 0017100000006053 |
| Zonder naam (boerderij, 1903) (`hoeve276798503`) | Harendermolen | 1903 | 16.2 x 12.3 | 7.5 (3D BAG) | 5108 / 280 / 40 | 0.96, 100% | 276798503, 0017100000005935 |
| Zonder naam (boerderij, 1930) (`hoeve276798517`) | Harendermolen | 1930 | 36.6 x 26.6 | 7.5 (3D BAG) | 8948 / 328 / 40 | 0.99, 100% | 276798517, 0017100000006209 |
| Zonder naam (boerderij, 1900) (`hoeve276800520`) | Glimmen | 1900 | 28.7 x 20.5 | 8.5 (3D BAG) | 6668 / 508 / 80 | 0.97, 100% | 276800520, 0017100000000045 |
| Zonder naam (boerderij, 1885) (`hoeve276801542`) | Glimmen | 1885 | 24.2 x 16.8 | 9.5 (3D BAG) | 5924 / 400 / 60 | 0.98, 100% | 276801542, 0017100000000007 |
| Zonder naam (boerderij, 1700) (`hoeve276801544`) | Glimmen | 1700 | 34.5 x 16.8 | 10.5 (3D BAG) | 7068 / 388 / 60 | 0.98, 100% | 276801544, 0017100000000008 |
| Zonder naam (boerderij, 1850) (`hoeve276801601`) | Glimmen | 1850 | 15.1 x 14 | 6.5 (3D BAG) | 4688 / 400 / 60 | 0.96, 100% | 276801601, 0017100000000018 |
| Zonder naam (boerderij, 1880) (`hoeve278037093`) | Warffum | 1880 | 37.9 x 25 | 10.5 (3D BAG) | 12436 / 756 / 100 | 0.97, 100% | 278037093, 1651100000012011 |
| Zonder naam (boerderij, 1909) (`hoeve278037126`) | Oostervalge | 1909 | 46.9 x 32.8 | 13 (3D BAG) | 10652 / 676 / 80 | 0.98, 100% | 278037126, 1651100000009532 |
| Zonder naam (boerderij, 1856) (`hoeve278037143`) | Warffum | 1856 | 61.6 x 49.6 | 11 (geschat) | 13544 / 940 / 100 | 0.99, 100% | 278037143, 1651100000009935 |
| Zonder naam (boerderij, 1914) (`hoeve278037184`) | Breede | 1914 | 66.3 x 48.9 | 11 (geschat) | 15060 / 932 / 100 | 0.98, 100% | 278037184, 1651100000011781 |
| Zonder naam (boerderij, 1817) (`hoeve278037231`) | Oostervalge | 1817 | 59.6 x 42 | 13.5 (3D BAG) | 23320 / 1772 / 100 | 0.99, 100% | 278037231, 1651100000011619 |
| Zonder naam (boerderij, 1920) (`hoeve278037235`) | Warffum | 1920 | 53.7 x 26.6 | 12 (3D BAG) | 19136 / 1828 / 100 | 0.96, 100% | 278037235, 1651100000013481 |
| Zonder naam (boerderij, 1875) (`hoeve278109931`) | Wadwerd | 1875 | 60.5 x 38.4 | 13 (3D BAG) | 12428 / 588 / 80 | 0.99, 100% | 278109931, 1651100000011430 |
| Zonder naam (boerderij, 1851) (`hoeve278110062`) | Westerhorn | 1851 | 56.5 x 40.4 | 11 (geschat) | 17236 / 1092 / 100 | 0.98, 100% | 278110062, 1651100000012002 |
| Zonder naam (boerderij, 1856) (`hoeve278289189`) | 't Lage van de Weg | 1856 | 54.3 x 40.8 | 11 (geschat) | 12664 / 852 / 100 | 0.99, 100% | 278289189, 1651100000003212 |
| Zonder naam (boerderij, 1885) (`hoeve278480792`) | Westeremden | 1885 | 50.3 x 19.2 | 12.5 (3D BAG) | 9756 / 604 / 80 | 0.96, 100% | 278480792, 0024100000148403 |
| Zonder naam (boerderij, 1929) (`hoeve278480841`) | Honderd | 1929 | 57 x 36.9 | 11 (geschat) | 12824 / 948 / 100 | 0.98, 100% | 278480841, 0024100000150157 |
| Zonder naam (boerderij, 1762) (`hoeve278481613`) | Huizinge | 1762 | 53.7 x 33.5 | 14.5 (3D BAG) | 15276 / 764 / 80 | 0.99, 100% | 278481613, 0024100000148727 |
| Zonder naam (boerderij, 1900) (`hoeve278481637`) | Huizinge | 1900 | 67.4 x 42.2 | 14.5 (3D BAG) | 21576 / 1408 / 100 | 0.99, 100% | 278481637, 0024100000145484 |
| Zonder naam (boerderij, 1804) (`hoeve278492537`) | Toornwerd | 1804 | 48.9 x 23.3 | 12.5 (3D BAG) | 11972 / 852 / 100 | 0.97, 100% | 278492537, 0024100000149765 |
| Zonder naam (boerderij, 1930) (`hoeve278502687`) | Stedum | 1930 | 44.5 x 28.8 | 11 (3D BAG) | 12508 / 720 / 80 | 0.98, 100% | 278502687, 0024100000146849 |
| Zonder naam (boerderij, 1851) (`hoeve278502694`) | Stedum | 1851 | 62.4 x 22 | 11 (geschat) | 11832 / 604 / 80 | 0.98, 100% | 278502694, 0024100000146728 |
| Zonder naam (boerderij, 1844) (`hoeve278502732`) | Stedum | 1844 | 62.1 x 22.1 | 13.5 (3D BAG) | 11436 / 388 / 40 | 0.98, 100% | 278502732, 0024100000145935 |
| Zonder naam (boerderij, 1915) (`hoeve278502740`) | Stedum | 1915 | 56 x 35.5 | 13 (3D BAG) | 17316 / 1064 / 100 | 0.98, 100% | 278502740, 0024100000147287 |
| Zonder naam (boerderij, 1880) (`hoeve278502773`) | Stedum | 1880 | 48.5 x 39.6 | 12 (3D BAG) | 17036 / 1140 / 100 | 0.98, 100% | 278502773, 0024100000147187 |
| Zonder naam (boerderij, 1807) (`hoeve278524041`) | Merum | 1807 | 41.4 x 27 | 12 (3D BAG) | 9308 / 444 / 60 | 0.98, 100% | 278524041, 0024100000147048 |
| Zonder naam (boerderij, 1880) (`hoeve278524533`) | Wirdumerdraai | 1880 | 53.5 x 37.5 | 13.5 (3D BAG) | 15876 / 848 / 100 | 0.98, 100% | 278524533, 0024100000146681 |
| Zonder naam (boerderij, 1883) (`hoeve278524820`) | Enzelens | 1883 | 67.3 x 39.6 | 13 (3D BAG) | 17216 / 1164 / 100 | 0.98, 100% | 278524820, 0024100000145537 |
| Zonder naam (boerderij, 1882) (`hoeve278524838`) | Wirdumerdraai | 1882 | 51.9 x 36.9 | 11.5 (3D BAG) | 16660 / 1376 / 100 | 0.97, 100% | 278524838, 0024100000146617 |
| Zonder naam (boerderij, 1915) (`hoeve278586637`) | Stork | 1915 | 66.6 x 50.9 | 11 (geschat) | 19012 / 1392 / 100 | 0.97, 100% | 278586637, 0024100000145690 |
| Zonder naam (boerderij, 1730) (`hoeve278605997`) | Leermens | 1730 | 43.4 x 29.1 | 11 (3D BAG) | 12116 / 816 / 100 | 0.97, 100% | 278605997, 0024100000149166 |
| Zonder naam (boerderij, 1890) (`hoeve278606060`) | Eenum | 1890 | 56.6 x 21.2 | 11 (geschat) | 11924 / 720 / 100 | 0.98, 100% | 278606060, 0024100000147746 |
| Zonder naam (boerderij, 1874) (`hoeve278617524`) | Midwolde | 1874 | 44.1 x 28.4 | 12 (3D BAG) | 14612 / 864 / 100 | 0.98, 100% | 278617524, 0022100000007550 |
| Zonder naam (boerderij, 1928) (`hoeve278623017`) | 't Zandt | 1928 | 50.7 x 24.3 | 12.5 (3D BAG) | 11336 / 672 / 80 | 0.97, 100% | 278623017, 0024100000150032 |
| Zonder naam (boerderij, 1763) (`hoeve278623139`) | 't Zandt | 1763 | 59.9 x 47.4 | 12.5 (3D BAG) | 18288 / 1204 / 100 | 0.97, 100% | 278623139, 0024100000149777 |
| Zonder naam (boerderij, 1930) (`hoeve278623238`) | 't Zandstervoorwerk | 1930 | 81 x 41.9 | 11 (geschat) | 21280 / 1644 / 100 | 0.98, 100% | 278623238, 0024100000150165 |
| Zonder naam (boerderij, 1759) (`hoeve278711949`) | Den Horn | 1759 | 52.5 x 22.4 | 12 (3D BAG) | 10044 / 484 / 60 | 0.98, 100% | 278711949, 0056100000000680 |
| Zonder naam (boerderij, 1860) (`hoeve278712129`) | Den Horn | 1860 | 48.9 x 32.4 | 13 (3D BAG) | 14428 / 848 / 100 | 0.98, 100% | 278712129, 0056100000004355 |
| Zonder naam (boerderij, 1910) (`hoeve278798803`) | Dekkershuizen | 1910 | 69.7 x 50 | 11 (geschat) | 19028 / 1500 / 100 | 0.99, 100% | 278798803, 0010100000018934 |
| Zonder naam (boerderij, 1883) (`hoeve278809548`) | Losdorp | 1883 | 47.8 x 31.8 | 11 (geschat) | 13700 / 996 / 100 | 0.99, 100% | 278809548, 0010100000017063 |
| Zonder naam (boerderij, 1680) (`hoeve278822984`) | Nansum | 1680 | 49.5 x 29.3 | 11.5 (3D BAG) | 12056 / 552 / 60 | 0.98, 100% | 278822984, 0010100000015742 |
| Zonder naam (boerderij, 1920) (`hoeve278826391`) | Borgsweer | 1920 | 63 x 22.6 | 11 (geschat) | 14356 / 872 / 100 | 0.99, 100% | 278826391, 0010100000008407 |
| Zonder naam (boerderij, 1900) (`hoeve278826420`) | Lalleweer | 1900 | 48.4 x 25.5 | 10.5 (3D BAG) | 16524 / 1156 / 100 | 0.98, 100% | 278826420, 0010100000008116 |
| Zonder naam (boerderij, 1680) (`hoeve278834992`) | Oostwolderhamrik | 1680 | 60.7 x 24.1 | 11 (geschat) | 15260 / 1104 / 100 | 0.98, 100% | 278834992, 0010100000007637 |
| Zonder naam (boerderij, 1920) (`hoeve278835026`) | Woldendorp | 1920 | 63.4 x 32.9 | 11 (geschat) | 14640 / 644 / 80 | 0.99, 100% | 278835026, 0010100000007058 |
| Zonder naam (boerderij, 1816) (`hoeve278845021`) | Fransum | 1816 | 49.8 x 28.9 | 11.5 (3D BAG) | 13744 / 728 / 80 | 0.98, 100% | 278845021, 0056100000002383 |
| Zonder naam (boerderij, 1860) (`hoeve278851015`) | Saaksum | 1860 | 52.5 x 37.2 | 12.5 (3D BAG) | 13840 / 744 / 80 | 0.98, 100% | 278851015, 0056100000002195 |
| Zonder naam (boerderij, 1869) (`hoeve278852191`) | Biessum | 1869 | 58.3 x 34.9 | 12.5 (3D BAG) | 17692 / 888 / 80 | 0.98, 100% | 278852191, 0010100000009646 |
| Zonder naam (boerderij, 1874) (`hoeve278873793`) | Lammerburen | 1874 | 63.3 x 34.2 | 11 (geschat) | 15824 / 912 / 100 | 0.99, 100% | 278873793, 0056100000002402 |
| Zonder naam (boerderij, 1795) (`hoeve278878744`) | Ruigezand | 1795 | 52.3 x 34.8 | 11 (geschat) | 18588 / 1096 / 100 | 0.98, 100% | 278878744, 0056100000001987 |
| Zonder naam (boerderij, 1803) (`hoeve278878769`) | Ruigezand | 1803 | 66.8 x 37.1 | 11 (geschat) | 27828 / 2604 / 100 | 0.97, 100% | 278878769, 0056100000002269 |
| Zonder naam (boerderij, 1908) (`hoeve278883031`) | Grijpskerk | 1908 | 40.4 x 32.7 | 14.5 (3D BAG) | 10760 / 564 / 80 | 0.99, 100% | 278883031, 0056100000000476 |
| Zonder naam (boerderij, 1840) (`hoeve278892438`) | Kommerzijl | 1840 | 42.6 x 23.9 | 9.5 (3D BAG) | 10364 / 624 / 80 | 0.98, 100% | 278892438, 0056100000002268 |
| Zonder naam (boerderij, 1862) (`hoeve278892452`) | Heereburen | 1862 | 43.2 x 27.1 | 12.5 (3D BAG) | 11276 / 636 / 80 | 0.97, 100% | 278892452, 0056100000002030 |
| Zonder naam (boerderij, 1874) (`hoeve278892560`) | Gaaikemaweer | 1874 | 53.1 x 31 | 12.5 (3D BAG) | 16296 / 868 / 100 | 0.97, 100% | 278892560, 0056100000002395 |
| Zonder naam (boerderij, 1900) (`hoeve278935612`) | Opwierde | 1900 | 50 x 21 | 12.5 (3D BAG) | 10884 / 568 / 60 | 0.98, 100% | 278935612, 0010100000009895 |
| Zonder naam (boerderij, 1800) (`hoeve278936494`) | Enumatil | 1800 | 44 x 22.7 | 12.5 (3D BAG) | 9180 / 604 / 80 | 0.97, 100% | 278936494, 0056100000008232 |
| Zonder naam (boerderij, 1850) (`hoeve278937944`) | Opwierde | 1850 | 47.2 x 38.8 | 11 (3D BAG) | 10848 / 784 / 100 | 0.99, 100% | 278937944, 0010100000010186 |
| Zonder naam (boerderij, 1930) (`hoeve278939321`) | Delfzijl | 1930 | 44.5 x 21.6 | 17 (3D BAG) | 12464 / 960 / 100 | 0.95, 100% | 278939321, 0010100000014099 |
| Zonder naam (boerderij, 1595) (`hoeve278954262`) | Grijpskerk | 1595 | 44.3 x 28.8 | 11.5 (3D BAG) | 13816 / 968 / 100 | 0.98, 100% | 278954262, 0056100000000071 |
| Zonder naam (boerderij, 1905) (`hoeve278972381`) | Lutjegast | 1905 | 46.3 x 33.1 | 12 (3D BAG) | 12284 / 696 / 80 | 0.97, 100% | 278972381, 0015100000005071 |
| Zonder naam (boerderij, 1900) (`hoeve279310076`) | Eekwerderdraai | 1900 | 53.7 x 38.1 | 12 (3D BAG) | 23932 / 1968 / 100 | 0.96, 100% | 279310076, 0003100000119339 |
| Zonder naam (boerderij, 1862) (`hoeve279343527`) | Tjamsweer | 1862 | 48.4 x 30.2 | 10.5 (3D BAG) | 11864 / 792 / 100 | 0.98, 100% | 279343527, 0003100000117634 |
| Zonder naam (boerderij, 1909) (`hoeve280187541`) | Slochteren | 1909 | 50.3 x 21.5 | 12 (3D BAG) | 10412 / 564 / 80 | 0.98, 100% | 280187541, 0040100000008326 |
| Zonder naam (boerderij, 1659) (`hoeve280199679`) | Schildwolde | 1659 | 51.2 x 23 | 11.5 (3D BAG) | 11644 / 632 / 80 | 0.94, 99% | 280199679, 0040100000002455 |
| Zonder naam (boerderij, 1890) (`hoeve280199785`) | Schildwolde | 1890 | 46.5 x 21.2 | 11.5 (3D BAG) | 14192 / 864 / 100 | 0.97, 100% | 280199785, 0040100000007412 |
| Zonder naam (boerderij, 1902) (`hoeve280199862`) | Hellum | 1902 | 64.3 x 19.4 | 11 (geschat) | 14816 / 1020 / 100 | 0.98, 100% | 280199862, 0040100000000036 |
| Zonder naam (boerderij, 1869) (`hoeve280199910`) | Schildwolde | 1869 | 52.6 x 36.8 | 12.5 (3D BAG) | 16660 / 1208 / 100 | 0.98, 100% | 280199910, 0040100000007568 |
| Zonder naam (boerderij, 1853) (`hoeve280199918`) | Schildwolde | 1853 | 64.4 x 37.5 | 11 (3D BAG) | 15236 / 876 / 100 | 0.98, 100% | 280199918, 0040100000004027 |
| Zonder naam (boerderij, 1848) (`hoeve280199955`) | Schildwolde | 1848 | 83.2 x 46 | 11 (geschat) | 26620 / 1784 / 100 | 0.97, 100% | 280199955, 0040100000003413 |
| Zonder naam (boerderij, 1896) (`hoeve280213016`) | Siddeburen | 1896 | 48.3 x 26.8 | 11.5 (3D BAG) | 14388 / 1228 / 100 | 0.98, 100% | 280213016, 0040100000013927 |
| Zonder naam (boerderij, 1864) (`hoeve280274396`) | Borgercompagnie | 1864 | 47.6 x 19.7 | 11.5 (3D BAG) | 9984 / 532 / 60 | 0.98, 100% | 280274396, 0047100000271245 |
| Zonder naam (boerderij, 1924) (`hoeve280274418`) | Borgercompagnie | 1924 | 50.6 x 20 | 13 (3D BAG) | 12788 / 1032 / 100 | 0.98, 100% | 280274418, 0047100000277184 |
| Zonder naam (boerderij, 1875) (`hoeve280312392`) | Veendam | 1875 | 44.2 x 21.7 | 11 (geschat) | 9312 / 520 / 60 | 0.98, 100% | 280312392, 0047100000273617 |
| Zonder naam (boerderij, 1911) (`hoeve280316964`) | Veendam | 1911 | 48.8 x 38.2 | 18.5 (3D BAG) | 24848 / 1692 / 100 | 0.98, 100% | 280316964, 0047100000265522 |
| Zonder naam (boerderij, 1910) (`hoeve280526504`) | Wildervank | 1910 | 64.1 x 25 | 8 (3D BAG) | 16668 / 1012 / 100 | 0.93, 100% | 280526504, 0047100000272614 |
| Zonder naam (boerderij, 1875) (`hoeve280527104`) | Wildervank | 1875 | 68.3 x 43.8 | 12 (3D BAG) | 21372 / 1288 / 100 | 0.98, 100% | 280527104, 0047100000278081 |
| Zonder naam (boerderij, 1920) (`hoeve285659933`) | Nieuwe Pekela | 1920 | 60.2 x 28.3 | 12.5 (3D BAG) | 16308 / 1072 / 100 | 0.98, 100% | 285659933, 0765100000001250 |
| Zonder naam (boerderij, 1777) (`hoeve285687430`) | Oudeschans | 1777 | 71.8 x 23.9 | 11 (geschat) | 14936 / 780 / 100 | 0.97, 100% | 285687430, 0007100000003591 |
| Zonder naam (boerderij, 1905) (`hoeve285700749`) | Lutjeloo | 1905 | 47.6 x 26.9 | 11 (3D BAG) | 10800 / 676 / 80 | 0.98, 100% | 285700749, 0007100000001587 |
| Zonder naam (boerderij, 1915) (`hoeve285701214`) | Blijham | 1915 | 78.8 x 54.5 | 12.5 (3D BAG) | 25416 / 1780 / 100 | 0.99, 100% | 285701214, 0007100000003350 |
| Zonder naam (boerderij, 1880) (`hoeve286103668`) | Bellingwolde | 1880 | 61.2 x 23 | 11 (geschat) | 17340 / 856 / 100 | 0.98, 100% | 286103668, 0007100000002017 |
| Zonder naam (boerderij, 1878) (`hoeve286103764`) | Bellingwolde | 1878 | 51.8 x 22.3 | 11 (3D BAG) | 14152 / 740 / 100 | 0.98, 100% | 286103764, 0007100000002489 |
| Zonder naam (boerderij, 1916) (`hoeve286103852`) | Rhederbrug | 1916 | 64.8 x 22.4 | 11.5 (3D BAG) | 14452 / 860 / 100 | 0.98, 100% | 286103852, 0007100000001960 |
| Zonder naam (boerderij, 1926) (`hoeve286103881`) | Den Ham | 1926 | 42.5 x 22.9 | 10.5 (3D BAG) | 13088 / 912 / 100 | 0.97, 100% | 286103881, 0007100000003406 |
| Zonder naam (boerderij, 1906) (`hoeve286103894`) | Bellingwolde | 1906 | 61.1 x 24.1 | 11 (geschat) | 14604 / 1192 / 100 | 0.99, 100% | 286103894, 0007100000003356 |
| Zonder naam (boerderij, 1856) (`hoeve286375631`) | Veenhuizen | 1856 | 44.7 x 23.3 | 11 (3D BAG) | 9528 / 556 / 60 | 0.97, 100% | 286375631, 0037100000016001 |
| Zonder naam (boerderij, 1857) (`hoeve286381470`) | Wessinghuizen | 1857 | 41.1 x 23.2 | 10.5 (3D BAG) | 11216 / 552 / 60 | 0.98, 100% | 286381470, 0037100000016888 |
| Zonder naam (boerderij, 1850) (`hoeve286382245`) | Ter Wupping | 1850 | 45.3 x 23.8 | 10.5 (3D BAG) | 8460 / 352 / 40 | 0.96, 100% | 286382245, 0037100000016901 |
| Zonder naam (boerderij, 1881) (`hoeve286569770`) | Eerste Dwarsdiep | 1881 | 48.4 x 20.2 | 12 (3D BAG) | 14836 / 672 / 80 | 0.98, 100% | 286569770, 0037100000013860 |
| Zonder naam (boerderij, 1910) (`hoeve286756694`) | Weende | 1910 | 42.7 x 21.2 | 10.5 (3D BAG) | 8172 / 304 / 40 | 0.96, 100% | 286756694, 0048100000002072 |
| Zonder naam (boerderij, 1858) (`hoeve49816259`) | Midwolda | 1858 | 65.1 x 23.8 | 12 (3D BAG) | 14748 / 904 / 80 | 0.99, 100% | 49816259, 1895100000012597 |
| Zonder naam (boerderij, 1850) (`hoeve49817138`) | Midwolda | 1850 | 48.4 x 22.8 | 11.5 (3D BAG) | 11872 / 776 / 100 | 0.98, 100% | 49817138, 1895100000015366 |
| Zonder naam (boerderij, 1700) (`hoeve49881763`) | Uithuizermeeden | 1700 | 36.6 x 27.2 | 10 (3D BAG) | 11848 / 816 / 100 | 0.97, 100% | 49881763, 1651100000001886 |

### Poorten, torens en gemaal

| Gebouw | Plaats | Jaar | Voetafdruk (m) | Hoogte (m) | Driehoeken 0 / 1 / 3 | Jaccard, dekking | OSM way, BAG-pand |
|---|---|---|---|---|---|---|---|
| Friesche Poort (`friesepoort`) | Bourtange |  | 11.2 x 4.9 | 6.5 (geschat) | 1844 / 56 / 20 | 0.96, 100% | 242719486 |
| Munsterse Poort (`munsterseepoort`) | Bourtange |  | 9.2 x 4.8 | 6.5 (geschat) | 1652 / 56 / 20 | 0.99, 100% | 103147887 |
| Watertoren Noord (`watertoren`) | Kop Indische buurt | 1908 | 17.3 x 16.7 | 43 (3D BAG) | 5932 / 460 / 80 | 0.94, 100% | 47469345, 0014100022186464 |
| Gotisch Huis (`gotischhuis`) | A-kwartier | 1500 | 26.6 x 9.3 | 18 (3D BAG) | 27436 / 1600 / 40 | 0.96, 100% | 270164680, 0014100010920608 |
| Museum Stoomgemaal Winschoten (`stoomgemaal`) | Oostereinde | 1878 | 29.7 x 17.5 | 8.5 (3D BAG) | 13048 / 860 / 100 | 0.96, 100% | 49820515, 1895100000006308 |

## Controle per gebouw (`scripts/hero_erfgoed_test.mjs`)

Alles zonder beeld, per gebouw en per niveau (0 hero, 1 massa):

- driehoeken binnen de grenzen van de soort; hoogte binnen 5% van de echte hoogte;
- omhullende binnen de voetafdruk + 3 m (molens: + de lengte van de wieken);
- **voetafdruk tegenover de echte omtrek (Jaccard >= 0,9):** de grondvlakken van alle massieven (elke volume heeft een vloer) geraster op 20 cm tegenover de BAG-omtrek;
- **omtrekdekking van de muren >= 97%:** punten op de echte omtrek (elke 0,5 m) met een muur op 1,5 m hoogte binnen 1,25 m. De eigenaar vroeg 99%; de ronde delen en schuine hoeken van een apsis laten zich met rechthoeken niet beter dekken, daarom 97% en de werkelijke waarde in de test;
- alle massieven gesloten (elke rand precies eenmaal per richting), geen NaN, geen z-fight-paren (elk <= 2 m2, samen <= 40 m2), langste bouwstap <= 8 ms (de plakplanner van `herobuild.js`), deterministisch (Samen spelen);
- het register: elke hero op zijn plek, dezelfde naam 2,5 km verderop niet, een bijgebouw met dezelfde naam niet; de bestaande 17 blijven werken; de gebouwenbouw (`buildBuildingMesh`) en de laag met een nepcamera op echte omtrekken; `?perfoff=herolandmarks`;
- **tegen de echte kaartdata** (`node scripts/hero_erfgoed_kaart_test.mjs`, alleen lezen in de OSM-tegels): elk gebouw uit de lijst wordt gevonden zoals het spel het aanlevert (naam en omtrek in kaartmeters) en **geen enkel ander gebouw** van de provincie (ruim 435.000) krijgt een erfgoed-model;
- geheugen: alle geometrie samen (bovengrens, als alles tegelijk resident was) <= 150 MB; in het spel staat hooguit vier keer niveau 0 tegelijk in het geheugen (`herolayer3d.js`), de dichtstbijzijnde drie krijgen niveau 0 (`MAX_HERO0`).

Niet getest zonder Electron: het beeld zelf. Een softwarematige weergave (`scripts/hero_erfgoed_render.mjs`: z-buffer, vlakke belichting, geen textuur) laat de vorm zien; de galerij toont dezelfde geometrie in three.js.

## Nog niet gedaan (eerlijk)

- **Nienoord en Rensumaborg:** het hoofdgebouw heeft in de kaartdata geen eigen naam (alleen bijgebouwen als "Nienoord Remise"); zonder naam of vaste plek is er geen pand om op te plaatsen. Aanpak: de pandrijen van de BAG op positie in de lijst zetten.
- **Kerken met een losse klokkenstoel:** de klokkenstoelen zijn kleine, naamloze bouwwerken in de kaartdata; ze krijgen hun vorm van de kit (`provincekits.js`, type klokkenstoel).
- **Gevangenpoort en de overige stadspoorten van Groningen, historische bruggen en sluizen:** poorten en bruggen zijn geen gebouwen in de kaartdata (de sluiskantoren wel: het Sluiskantoor is gedaan). Bruggen horen bij de bruggenlaag, niet bij deze laag.
- **Bourtange, de rest van de vesting:** de poorten zijn gedaan; de kruithuizen, de synagoge en de woningen in de wal zijn naamloze of nieuwere panden die de kit al neerzet.
- **Raadhuizen en waaggebouwen in de dorpen:** de panden dragen in de kaartdata geen naam die ze herkenbaar maakt (alleen "Raadhuis" voor een nieuwbouwkantoor in Haren); gewone huizen met een kleine toren krijgen het gebouwdetail van de wereld.
- **Het uiterlijk uit foto’s:** Mapillary gaf bij de meeste borgen (gracht, bomen, geen openbare weg) en kerken (bomen, geparkeerde auto’s) geen bruikbaar beeld; daar volgt de vorm de omtrek en de hoogte en komen kleur en kap uit het bouwjaar. Dat is de grootste kans op "dit is niet hoe het eruitziet" bij de beoordeling in Electron.
- **Kaartpunt en ontdekking:** niet toegevoegd. `stad.json` `meta.landmarks` is een vaste lijst van 18 bezienswaardigheden die kaartmarkeringen, snelreizen, prestaties (alle landmarks bezocht) en gesprekken voeden; 236 gebouwen erbij zou die tellingen en de prestatie veranderen. Een besluit voor de eigenaar: welke van deze gebouwen verdienen een kaartpunt (Menkemaborg, Fraeylemaborg, de Nieuwe Kerk lijken de eerste kandidaten).
- **Gebouwen buiten deze categorie:** kantoren, onderwijs, zorg, cultuur, sport, stations en steden buiten Groningen met een hoge herkenbaarheidsscore in de inventaris (Noorderpoort, Kentalis, Tasmantoren) zijn van de andere agents.
- **Interieurs:** komen later in een aparte opdracht (het model heeft een vloer en gesloten muren, geen kamers).

## Samen spelen

Regel (voor `docs/COOP-GAST.md`): de erfgoed-hero's zijn **statisch en deterministisch**, van wie het spel opende noch van een gast; elke speler bouwt ze lokaal uit dezelfde data (de omtrek en de hoogte staan in de repo, de variatie komt uit een hash van het id). Geen snapshot, geen EXTRA-bericht, geen beloning, geen voortgang; een gast die laat aansluit bouwt gewoon zelf; wie wegvalt laat niets achter. Gedekt door de test (twee bouwen geven dezelfde geometrie). `scripts/coop_coverage.json` rekent `landmarks/*` bij "Beeld, performance, build en tooling zonder spelregel".

## Wat in Electron beoordeeld moet worden

1. Het beeld: of de gebouwen herkenbaar zijn (toren op de goede plek en van de goede soort, kleur van de steen, dakkleur, hoogte), 's nachts de ramen die branden, de molenwieken (staan ze goed ten opzichte van de wind en het gebouw), de poorten van Bourtange in de wal.
2. **De plek van de torens:** de toren staat waar de data hem zet: een OSM-torenpunt, anders de hoogste cel van het AHN-hoogtemodel binnen de omtrek (`heroerfgoed_towers.js`; op 11 van de 11 kerken met een OSM-torenpunt valt de AHN-piek aan dezelfde kant). Alleen waar beide ontbreken (229 gebouwen) volgt de toren de breedste kant van de omtrek; bij een toren aan de verkeerde kant zet je `tower.end` in de spec.
3. Frametijd bij het naderen van een kerk of borg (bouw in plakken, `__scene3d.census().hero.maxSliceMs`), en met meerdere hero's in beeld (de Grote Markt plus de Nieuwe Kerk).
4. Of de borgen met een gracht (Menkemaborg, Fraeylemaborg) goed op hun terrein staan: de gracht, de tuin en de brug zijn van de wereld, niet van dit model.
5. Popping tussen niveau 0, 1 en 3 en het geheugen (`census().hero.residentMB`).

## Licenties en bronvermelding

OpenStreetMap-bijdragers (ODbL); BAG en 3D BAG (CC BY 4.0); Mapillary-bijdragers (CC BY-SA 4.0) voor de beschrijving van het uiterlijk van enkele gebouwen. Namen van gebouwen zijn plaatsnamen en monumenten; er staan geen bedrijfsnamen of logo's in beeld.
