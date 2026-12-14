# Stand golf12-vaarbugs (#1699 elfbruggenrace, #1700 woonboot)

Branch `golf12-vaarbugs` vanaf integratie-0.73. Meting op de gebouwde wereld van _basis-r3 (GAME_WORLD), pure node, geen Electron.

## Oorzaken (gemeten)
- #1699, start: `rondvaartBerth` is gemeten met de 14 m lange rondvaartboot en valt bij het smalle stuk terug op vaste coordinaten. Daar staat de racesloep (4,4 x 1,7 m) met alle 9 romppunten in de oeverband (vrije ruimte 0,6 m, nodig 1,0 m): `keepBoatOffShore` weigert dan elke stap vooruit en de boot komt niet van zijn plek. Het grid voor boot 2 tot 4 klemde op s=0 (negatieve routepositie).
- #1699/#1700, glijden: een schuine stap tegen een wal of woonboot werd geweigerd (hoger oeverdiepte), de gedeeltelijke stappen kostten elke stap 8% snelheid. De boot kroop of stond stil.
- #1699, vastlopen: er was geen hulp als de boot toch klem zit (bv. de bocht bij (470, -35) naar het smalle kanaal).

## Gemeten haalbaarheid (gesloten-lus pure-pursuit op de echte tegelwereld, racesloep, topsnelheid 10,8)
Zie scripts/bruggenrace_haalbaar_test.mjs.
Racesloep 4,4 x 1,7 m, topsnelheid 10,8, route 3801 m (12 controleposten), start op s=52 (bruggenraceStart):
- stuurman op de lijn (kijk 16 m): 348 s, 0 botsingen; goud 422 s, Jelle 452 s, limiet 720 s (2,07 keer).
- slordig (slinger 14 graden, kijk 16 m): 390 s; (slinger 11 graden, kijk 30 m): 402 s; (slinger 23 graden, kijk 10 m): haalt alles met 3 keer terugzetten.
- zonder de glijregel: dezelfde slordige runs hebben 5 tot 10 keer terugzetten nodig; zonder herstel blijven ze op (470, -35) of (270, -255) hangen.
- de vaarlijn zelf: 0 droge romppunten, geen woonboot, scherpste bocht 0,72 rad per 10 m.

## Gedaan
- bruggenraceStart (rondvaartchase.js), maakBoot op de lijn (pg_bruggenrace.js).
- keepBoatOffShore glijdt (util.js, helling van de oeverdiepte, neus draait zacht mee), vaar_glijden_test.
- herstelVastgelopen per deelnemer, gidsDoel (pijl en baken langs het water), tests in bruggenrace_test en bruggenrace_haalbaar_test.
- changelog en COOP-GAST.md (geen hostrecht, per speler).

## Nog niet bekeken / open
- Niets in beeld gezien en niets in Electron gedraaid; de meting is op de tegelwereld van _basis-r3, niet op de wereld van deze branch (GAME_WORLD).
- Bewegende bruggen, sluisdeuren en ander verkeer zitten niet in de simulatie.
- Samen spelen met echte gasten (herstel op de host-kant voor een gast-boot) alleen als pure test.
- #1700: het glijden is gemeten op een nepkaart met een woonboot (vaar_glijden_test) en op de Diepenring; een eigen woonbootvaartest in de Hortus-/Spilsluizen-kanalen is niet gedaan. De vaarroutes door woonboten (vaarroute_woonboot_test, vaarnet_houseboat_test) zijn nog groen.
