# Besluiten voor 0.72.0

Elke agent zet hier onder een eigen kopje wat hij zelf besloot (volgens de triage-voorstellen in docs/TRIAGE-0.72.0.md), met de reden en de afgewezen keuze. Het besluit staat ook als comment op het issue.

## Economie, Bezit en kleding (v072-s15-economie)

### #1648: geldnorm per speler, groepsbonus hoogstens x1,5

- **Besluit:** elke speler verdient zijn eigen norm (game/js/moneynorm.js, MONEY_NORM). De groepsbonus van Samen spelen (1+1=3) blijft, maar de factor per speler stopt op x1,5 (GROEPSBONUS_MAX, was 3). Twee spelers samen verdienen dus nog altijd 3 keer het bedrag van één speler (1+1=3); een derde, vierde of tiende speler tilt het bedrag per persoon niet verder, alleen het totaal groeit mee. normVoorGroep (de norm per speler bij een groep) volgt dezelfde factor, dus de herhaalbare bron en het passieve deel blijven verhoudingen van dezelfde norm.
- **Reden:** de groepsbonus is tempo (samen sneller klaar), geen extra geld. Met x3 kon een groep van vijf het eindspel 3 keer zo snel leegverdienen als de norm toelaat (loonstapel, kraslot, akker) en breken twee spelers de economie. Past bij ADR 0069 (voortgang per speler) en "geen host-only": de factor kent alleen het aantal spelers, geen plek.
- **Afgewezen:** (a) x3 laten staan en de norm per speler verlagen: dan voelt alleen spelen straf. (b) geen groepsbonus: Samen spelen verliest zijn beloning. (c) een tweede plafond per dag: extra regel zonder winst boven het plafond per persoon.
- **Test:** scripts/groepsbonus_norm_test.mjs en groepsbonus_test.mjs falen zonder de wijziging. Wat nog meting vraagt: de akker huren tegenover eigen machines en de 34 banen zonder normtest (spelmeting).

### #1639: per speler en per figuur een eigen kast

- **Besluit:** Tammo en Tessa hebben elk een eigen kast (clothing.js, W(ch)), en elke speler heeft zijn eigen kast in zijn eigen opslag. Wat Tammo koopt, heeft Tessa niet; wat een medespeler draagt komt nooit in jouw kast. Een figuur of medespeler kan een stuk lenen via de outfit-code (encodeOutfit, decodeOutfit, cleanOutfitCode): dat is alleen lezen en kopieert niets in een kast.
- **Reden:** dit is wat de code al deed; vastleggen voorkomt dat iemand een gedeelde kast gaat bouwen. Past bij ADR 0069 en "geen host-only".
- **Afgewezen:** één gedeelde kast voor beide figuren (een koop zou voor het andere personage verdwijnen en de winkel kan niet meer weten wat past); een kast die mee verhuist met de host.
- **Test:** scripts/kast_per_speler_test.mjs. Werkkleding per baan, vermomming als keuze en reacties blijven open (hangen aan beeld, #1611).

### #1647: slapen is geen tijdmachine, zonder harde grens op speluren

- **Besluit:** er komt geen harde grens op de speluren per echte minuut. Wel geldt de bestaande regel: wat de klok in één keer vooruit zet (slapen, trein, cheat) telt niet als speeltijd (speeltijd.js speelUren), dus de akker rijpt niet, het passieve inkomen tikt niet door en de dagquota verversen pas na 180 seconden speeltijd (quotumVandaag). Kalender, kasboek, meubels en voetbalagenda tellen een nacht op dezelfde drempel (dagwissel.js).
- **Reden:** een harde grens zou ook de kalender, de verhaaltijd en de reizen raken en maakt slapen tot een rem op het verhaal. "Geen inkomen tijdens een sprong" lost het misbruik (vier keer slapen in een minuut) op zonder dat. Bewezen in bezit_exploits_test (vier nachten in twaalf seconden is minder dan een half speluur).
- **Afgewezen:** een harde grens van speluren per minuut op de klok zelf; slapen alleen 's avonds toestaan.
- **Test:** speeltijd_test, dagwissel_test, bezit_exploits_test, finance_test (al aanwezig en groen). Nog niet gedaan: een proef met een echt perceel in het spel (vraagt Electron).
