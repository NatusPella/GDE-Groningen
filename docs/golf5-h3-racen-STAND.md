# golf5-h3-racen: stand (Racen en tuning, pakket 1 "De auto telt")

## GEDAAN
1. Herkansing met één toets (ringrace solo, Hogelandrit). `cinematics.js` (showBanner `onOpnieuw`), `herkansing.js` (pure regels), `ringrace.js`, `streekuitdaginglive.js`. Test: `scripts/herkansing_test.mjs`. Commit: zie git log.
2. Rollenbank: `game/js/vehicle/rollenbank.js` (pure), bedrading in `tuningworkshopui.js` (`renderBank`), stijl `tuningui.css`, beeldscene `h3-rollenbank`. Test: `scripts/rollenbank_test.mjs`.
3. Sterren: `game/js/sterren.js` (pure), bedrading in `tuningbind.js` (beloning via stat `tuneSterMax`) en `tuningworkshopui.js` (chip). Test: `scripts/sterren_test.mjs`. Bedragen 25/50/100/200 zijn een voorstel, niet gebalanceerd gemeten.
4. Flitsrecord: `game/js/flitsrecord.js` (pure), bedrading in `flitspaal.js` (`noteFlitsRecord`, na waarschuwing of boete). Test: `scripts/flitsrecord_test.mjs`. Record via `recordChallengeResult` onder sleutel `flitspaal-<x>_<y>`.
5. Slotje wijst de weg: `game/js/grotegarage.js` (pure, bron via `zetGaragesBron` om een importkring te vermijden), `garages.js` (1 regel), `tuningworkshopui.js` (`slotTekst`). Test: `scripts/grotegarage_test.mjs`. Het niveau op de kaartmarkering na een eerste bezoek is niet gedaan.

## BEZIG
-

## VOLGENDE STAPPEN
3. Sterren ook op de garagekaart en de Samen spelen-naamkaart (niet gedaan: gedeelde bestanden).
4. Flitsrecord voor een gast: `coopnet.js` 'flits'-bericht (regel ~449 en ~1929) een paalsleutel meegeven; niet gedaan omdat golf4-g1 diezelfde regels wijzigt. Ook `flitsVoortgang` (gehaald/totaal) tonen in een scherm.
6. FOV doortrekken boven 130 km/u.

## BESLUITEN EN VALKUILEN
- Drift: geen herkansing gebouwd. Driftzone gebruikt geen showBanner (alleen een kaart `showCard`) en een nieuwe run begint vanzelf zodra je weer driftet in de zone; een Enter-herkansing voegt niets toe. Rapportbevinding klopte niet.
- Hostrecht ringrace (golf3-p26): in integratie-0.73 gecontroleerd, `tickBaan` laat alleen een deelnemer stoppen via `wedHostStopRegel`; niets aan gedaan.
- Herkansing werkt ook na een medaille (pass): `showBanner` krijgt een eigen `onOpnieuw`; de gedeelde missiehaak blijft alleen voor `kind: 'fail'`.
- Hogelandrit-herkansing zet de auto terug via `verplaatsStil` (cheats.js); hij wacht hoogstens 6 s op de tegels. Niet in beeld gezien, niet gemeten.
