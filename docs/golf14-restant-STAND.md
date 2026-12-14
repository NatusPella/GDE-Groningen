# golf14-restant: stand

Branch golf14-restant (vanaf integratie-0.73). Issues #1647 #1648 #1603 #1604 #1605 #1606 #1612 #1610.

## GEDAAN
- #1647: één drempel voor "een nacht gaat voorbij" (`dagwissel.js`): kalender, kasboek, meubels en voetbalagenda lezen dezelfde functie (was 4 uur en 12 uur terug door elkaar). Test: dagwissel_test. bezit_exploits_test heeft nu ook 'vier keer slapen'.
- #1648: loonstapel met één plafond (`loonstapel.js`, LOON_STAPEL_MAX = 3 keer de ruwe klus, groepsbonus erbuiten); inbraak-dagquotum (BUIT_PER_DAG = 12 stukken per speler per speldag, via het kasboekquotum); normdekkingstest voor de bijbanen (23 van 57 gedekt, ratel op de rest). Tests: loonstapel_test, inbraak_test, bijbaan_normdekking_test.
- #1604: 39 rest (banter, radio en stationtravel doen mee met de lading-reset) en 20 (bindSlot(n), laadBewaard bindt aan r.n). Test: laden_sessietoestand_test.
- #1606: 30 (heist onEnd op H = null). Test: heist_onend_test.
- #1610: `beginschermwenk.js` (pure beslissing voor de wenk om het spel op het beginscherm te zetten) met test; NIET bedraad in de webstart.

## BEZIG
- niets

## OPEN
- #1647: de boerderijklok en Bezit lopen al via speelUren; bezit_exploits dekt slapen nu. Rest: harde grens versus alleen geen inkomen tijdens slapen is een keuze van de eigenaar (geen besluit nodig volgens het issue, wel te proberen met een echte speelbeurt).
- #1648: plafondhoogte 3 is een voorstel (eigenaar). Groepsbonus boven x1,5 als punten: botst met besluit 11 (13-12, groepsbonus mag boven de norm), dus niet gebouwd. Akker huren tegenover eigen machines: gemeten 66 van 66 combinaties huur beter per actief uur; het herijken (huurbijbaan uitbetalen als aandeel, of eigen machines beter) raakt akker_balans_test en vraagt een besluit. Rondeduur per baan voor de 34 ongemeten banen ontbreekt; prestatiebeloningen en de vier auto's (11, 15) niet aangeraakt.
- #1603: 16 en 27 (hostwissel en Iedereen stoppen) raken coopnet en de regel geen host-only: eerst ontwerp.
- #1604: 12 en 19 (sterren na F5/F9, missie telt als gedaan) niet aangeraakt: 19 is mogelijk een ontwerpkeuze.
- #1605: 33 (animstate) niet aangeraakt.
- #1606: 31 en 32 (scenariotrack, verhaalplaat) vragen audio in een echte browser; 22 en 37 rest niet aangeraakt.
- #1612 en #1610: de rest (gast in softlockvangnet is al gedekt door softlock_coop_test, C074 bestaat niet meer in de code, versiewissel web, Samen spelen op Android uitgrijzen, volledig scherm) niet gedaan; wenk is niet bedraad.

## BESLUITEN EN VALKUILEN
- Eén drempel voor de dagwissel betekent dat het kasboek en de plant een sprong van 5 tot 12 uur terug nu ook als nacht tellen (voorheen alleen meer dan 12). Slapen zet de meting zelf op het ontwaakuur, dus een nacht telt niet dubbel.
- Het loonplafond remt in payFor (sidejobs.js); het bonnetje (loonOpbouw) toont dan een iets lagere vakfactor als de rem werkt.
- Backslashes in heredocs verdwijnen in deze harnas: gebruik includes() in plaats van regex-escapes en schrijf edits als .cjs-bestanden.

## Niet in beeld gezien
Alles: alleen pure tests en bronscans, geen Electron, geen beeld, geen toestel.
