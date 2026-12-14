# Stand golf12-vaarbugs (#1699 elfbruggenrace, #1700 woonboot)

Branch `golf12-vaarbugs` vanaf integratie-0.73. Meting op de gebouwde wereld van _basis-r3 (GAME_WORLD), pure node, geen Electron.

## Oorzaken (gemeten)
- #1699, start: `rondvaartBerth` is gemeten met de 14 m lange rondvaartboot en valt bij het smalle stuk terug op vaste coordinaten. Daar staat de racesloep (4,4 x 1,7 m) met alle 9 romppunten in de oeverband (vrije ruimte 0,6 m, nodig 1,0 m): `keepBoatOffShore` weigert dan elke stap vooruit en de boot komt niet van zijn plek. Het grid voor boot 2 tot 4 klemde op s=0 (negatieve routepositie).
- #1699/#1700, glijden: een schuine stap tegen een wal of woonboot werd geweigerd (hoger oeverdiepte), de gedeeltelijke stappen kostten elke stap 8% snelheid. De boot kroop of stond stil.
- #1699, vastlopen: er was geen hulp als de boot toch klem zit (bv. de bocht bij (470, -35) naar het smalle kanaal).

## Gemeten haalbaarheid (gesloten-lus pure-pursuit op de echte tegelwereld, racesloep, topsnelheid 10,8)
Zie scripts/bruggenrace_haalbaar_test.mjs.
