# golf13-inbreken: stand (#1401)

## GEDAAN
1. Buit eerlijk delen (stap 2 van golf10): twee inbrekers in dezelfde woning pakken niets dubbel. De genomen plekken zijn wereldtoestand: `genomenVan` (host), event `inbraak` met `a: 'buit'` en plek `i` van een gast (eigen emmer, alleen in een open woning), stukje `MISC_INBRAAKBUIT` (24) in het EXTRA-bericht, `voegBuitSamen` bij de gast. Wie pakt houdt de waarde (#429). Test: `scripts/coop/inbraakbuit_test.mjs`.
2. Buren herkennen je (stap 4 van golf10): `game/js/inbraakburen.js`, per buurt van 120 m; elke ontdekte inbraak (bewoner belt) geeft een diepere deuk in de eigen reputatie (-1 tot -4, buurtapp +1 extra), verloopt na 2400 s speltijd. Per speler, in het eigen spel, niet over het net. De winkelkorting volgt de reputatiescore. Test: `scripts/inbraakburen_test.mjs`.
3. Uitkijk binnen een interieur gecontroleerd: het interieur is dezelfde plek in de wereld (geen aparte ruimte), dus de figuurpositie klopt; wel kon een inbreker tot 18 m diep in het pand buiten de 25 m reik vallen. Nu onthoudt de host de deurplek van wie opende (`noteInbreker(..., plek)`) en `kiesInbrekers` telt de afstand tot de deur mee. Test: `scripts/coop/inbraakuitkijk_test.mjs`.

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Uitkijk: een beloning (deel van de buit) en een bewonersmelding naar de uitkijk. Kan nu, de gedeelde buit staat er.
2. Sterren per buurt: bewust niet gedaan als extra ster voor wie vaker wordt betrapt, want het gezocht-niveau van een gast zet de host en een verschil tussen host en gast zou een hostrecht lijken. Als het toch moet: via `politie`-event een niveau meesturen.
3. Flats (stap 5): wacht op #1402/#1185, niet aangeraakt.
4. Buurtgeheugen bewaren in een save (nu alleen per sessie): eigenaar-/saveontwerp nodig.
5. Gesproken regels: geen; `scripts/tts_jobs_golf13-inbreken.json` ontbreekt daarom.
6. Beeldscene voor de buurtmelding en het uitkijkseintje (prefix `inbr-`).

## BESLUITEN EN VALKUILEN
- Een oude host kent `buit` en MISC_INBRAAKBUIT niet: dan geldt het oude gedrag (elke speler pakt zelf alles). Een gast met een nieuwe host krijgt de lijst vanzelf.
- `buit`-berichten hebben een eigen emmer (`'b' + slot`), zodat een gast die vijf plekken snel pakt het openen van woningen niet blokkeert.
- `wisInbraak` wist nu ook `inbraakBuren`.
- De bronscantest in `inbraakuitkijk_test.mjs` zoekt de exacte tekst `noteInbreker(w, 0, seed, w.time, hoofdspeler(w))`: hernoem je dat, pas de test aan.

## NIET IN BEELD GEZIEN
Alles: alleen pure-, netwerk- (memtransport) en bronscantests; geen Electron. De meldingen van de buren en de leeggehaalde buitplek bij een medespeler zijn niet in beeld bekeken. Of de buitplek bij de ander ook visueel verdwijnt (de plek die al in zijn interieur stond) is alleen via `spot.leeg` bij de volgende grep geregeld.
