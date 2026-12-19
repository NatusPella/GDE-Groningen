# Studentenset en bejaardenset (bron: eigenaar-referentie)

De looks zijn gemaakt naar de referentiebeelden van de eigenaar (silhouetten, lagen, kleuren, stofstructuren en accessoires). Er staan geen gezichten, personen of foto's in de repo en geen rook- of alcoholrekwisieten. De trackjackets zijn een eigen parodievariant (een brede streep of twee dunne strepen langs de mouw, eigen logo, geen merk en geen drie gelijke strepen). Opmerking: de looks zijn opgesteld uit de beschrijving van de eigenaar bij de beelden; de beelden zelf zijn in die sessie niet opnieuw geopend (nog niet bekeken).

| look | foto (eigenaar-referentie) | kenmerken |
|---|---|---|
| stud_legging_bh | 12-13 | Studente: legging en sport-bh: Hoge-taille legging, racerback en slip-ons |
| stud_crop_short | 14 | Studente: roze crop en short: Roze crop longsleeve met sweatshort |
| stud_festival | 15 | Studente: festival: Cami, jeans en een gebloemde halter-top |
| stud_picknick | 16 | Student: picknick in het park: Linnen overhemd, linnen broek en een tote |
| stud_roeier | 17 | Student: roeitraining: Zwart shirt en legging, of oranje technisch shirt met sweatshort |
| stud_cafe | 18 | Student: terras in de stad: Trench, cargobroek, jasje en pet |
| stud_academie | 19 | Student: bij het Academiegebouw: Henley, gestreept shirt, rugzak |
| stud_straat | 20 | Student: straat: Oversized sweater, baggy jeans en sneakers |
| stud_hoodie | 21-24 | Student: hoodie en loafers: Hoodie, wijde broek en loafers |
| stud_quilt | 21-24 | Student: gewatteerd: Dunne gewatteerde jas, jeans en sneakers |
| stud_teddy | 21-24 | Student: teddy: Teddyjas met wijde jeans |
| stud_leer | 21-24 | Student: leren jack: Leren jack, zwart shirt en wijde broek |
| stud_linnen | 25 | Student: linnen op de bank: Linnen set op een stenen bank |
| stud_plooi | 26 | Studente: geplooid mini: Plooirokje, sweater en sneakers |
| stud_ruches | 27 | Studente: ruches: Ruches-rokje met crop en slides |
| stud_halterjurk | 28 | Studente: halter-minijurk: Kort en zwart, voor de avond |
| stud_zomerjurk | 29 | Studente: zomerjurkje: Gebloemd jurkje en sneakers |
| stud_cardigan | 30 | Studente: cardigan: Cardigan, wit shirt, legging en slip-ons |
| stud_gebreid | 31 | Studente: gebreid vest: Cropped vest, gescheurde baggy jeans, slippers en haarband |
| stud_trackjack | 32-33 | Student: retro trackjacket: Zwart met een brede streep en rechtopstaande kraag |
| stud_trackjack2 | 32-33 | Student: trackjacket, twee strepen: Marine met twee dunne strepen |
| stud_sportbh | - | Studente: sport-bh en short: Voor de sportschool en de plas |
| stud_tennis | - | Studente: tennis: Tennisrokje en polo |
| stud_boot | - | Student: bootschoenen: Breton, korte broek en bootschoenen |
| stud_slogan | - | Student: slogan-shirt: Een grappige tekst en een fiets |
| stud_denim | - | Student: denim op denim: Denim jasje met lichte baggy jeans |
| stud_olijf | - | Student: olijfgroen: Olijfgroen jasje, shirt en cargobroek |
| bad_zwembroek | - | Strand: zwembroek: Boardshort, handdoek en teenslippers |
| bad_bikini | - | Strand: bikini: Triangeltop, hoge taille en zonnehoed |
| bad_badpak | - | Strand: badpak: Voor baantjes, met zwembril |
| oud_heer_vest | 34-35 | Bejaarde heer: vest en platte pet: Vest, overhemd en nette broek, met een stok |
| oud_dame_blouse | 34-35 | Bejaarde dame: bloemenblouse: Bloemenblouse, lichte broek en witte instappers |
| oud_pullover | 34-35 | Bejaarde: pullover over overhemd: V-hals over een lichtblauw overhemd |
| oud_rollator | 34-35 | Bejaarde dame: rollator: Marinevest, lichte rok en een rollator |
| oud_ritsjas | 34-35 | Bejaarde heer: lichte ritsjas: Dun, met platte pet en een stok |
| sport_hardloop | - | Hardloper: Singlet, hardloopshort en een bidon |
| sport_yoga | - | Yogales: Sport-bh, 7/8-legging en yogamat |
| sport_compressie | - | Sportschool: Compressieshirt en sportlegging |

## Parodiemerken

- **Dollart** (petrol): "Wij houden het droog, bijna altijd"
- **Hunebed** (antraciet): "Sinds de steentijd op de been"
- **Wadloop** (zeeblauw): "Laag water, hoge pret"
- **Grunnlab** (groen): "Straatwerk uit Grunn"
- **Fietsbel** (oranje): "Ring ring, ik kom eraan"
- **Pekela** (bordeaux): "Doorlopen, het is nog maar een eindje"
- **Boerkool** (bos): "Stevig, groen en niet te stoppen"

Test: scripts/merkparodie_test.mjs (geen echte merknaam, geen echt logo-silhouet, 44 slogans).

## Ronde na de test van de eigenaar (poppetjesmaker)

- Rokken (foto 26, 27, 28, 29): de rok is een eigen schil; het been eronder is het gewone been (modularlooks.js: een rok of jurk gebruikt geen rokbeen van het pack meer). Test: scripts/kleding_rok_test.mjs.
- Unieke vormen: scripts/kleding_uniek_test.mjs rekent per stuk een vingerafdruk van de vorm en het detail en faalt bij twee gelijke stukken in hetzelfde slot.
- Ondergoed en badkleding (kledingvolume.js bikiniGarment, slip met p.cut): blote huid onder de bikini (hideSpec bareTop en bareLow).
- Trackjackets (foto 32, 33): sleeveStripe, een streep in de lengte van de mouw; het parodie-logo komt op de borst, nooit het klaverblad en nooit drie gelijke strepen.
- Scherpte: het detail is geometrie (geen textuur): logo's 48 x 48 vlakken, woorden 64 x 32; scripts/kleding_scherpte_test.mjs legt het budget vast.

