# golf5-h3-racen: stand (Racen en tuning, pakket 1 "De auto telt")

## GEDAAN
1. Herkansing met één toets (ringrace solo, Hogelandrit). `cinematics.js` (showBanner `onOpnieuw`), `herkansing.js` (pure regels), `ringrace.js`, `streekuitdaginglive.js`. Test: `scripts/herkansing_test.mjs`. Commit: zie git log.
2. Rollenbank: `game/js/vehicle/rollenbank.js` (pure), bedrading in `tuningworkshopui.js` (`renderBank`), stijl `tuningui.css`, beeldscene `h3-rollenbank`. Test: `scripts/rollenbank_test.mjs`.
3. Sterren: `game/js/sterren.js` (pure), bedrading in `tuningbind.js` (beloning via stat `tuneSterMax`) en `tuningworkshopui.js` (chip). Test: `scripts/sterren_test.mjs`. Bedragen 25/50/100/200 zijn een voorstel, niet gebalanceerd gemeten.
4. Flitsrecord: `game/js/flitsrecord.js` (pure), bedrading in `flitspaal.js` (`noteFlitsRecord`, na waarschuwing of boete). Test: `scripts/flitsrecord_test.mjs`. Record via `recordChallengeResult` onder sleutel `flitspaal-<x>_<y>`.
5. Slotje wijst de weg: `game/js/grotegarage.js` (pure, bron via `zetGaragesBron` om een importkring te vermijden), `garages.js` (1 regel), `tuningworkshopui.js` (`slotTekst`). Test: `scripts/grotegarage_test.mjs`. Het niveau op de kaartmarkering na een eerste bezoek is niet gedaan.
6. FOV doortrekken: `game/js/gamefeel.js` (`fovTarget`, `FOV_EXTRA_BONUS` 3 graden tot 60 m/s), test `scripts/gamefeel_test.mjs` (bestaande assertie op 120 m/s aangepast). Vliegtuigen en helikopters boven 60 m/s krijgen ook die 3 graden; niet bekeken.

## BEZIG
-

## VOLGENDE STAPPEN
0. Pakket 1 is af. Hieronder wat nog kan.
3. Sterren ook op de garagekaart en de Samen spelen-naamkaart (niet gedaan: gedeelde bestanden).
4. Flitsrecord voor een gast: `coopnet.js` 'flits'-bericht (regel ~449 en ~1929) een paalsleutel meegeven; niet gedaan omdat golf4-g1 diezelfde regels wijzigt. Ook `flitsVoortgang` (gehaald/totaal) tonen in een scherm.

## BESLUITEN EN VALKUILEN
- Drift: geen herkansing gebouwd. Driftzone gebruikt geen showBanner (alleen een kaart `showCard`) en een nieuwe run begint vanzelf zodra je weer driftet in de zone; een Enter-herkansing voegt niets toe. Rapportbevinding klopte niet.
- Hostrecht ringrace (golf3-p26): in integratie-0.73 gecontroleerd, `tickBaan` laat alleen een deelnemer stoppen via `wedHostStopRegel`; niets aan gedaan.
- Herkansing werkt ook na een medaille (pass): `showBanner` krijgt een eigen `onOpnieuw`; de gedeelde missiehaak blijft alleen voor `kind: 'fail'`.
- Hogelandrit-herkansing zet de auto terug via `verplaatsStil` (cheats.js); hij wacht hoogstens 6 s op de tegels. Niet in beeld gezien, niet gemeten.
- Hostrecht ringrace (golf3-p26): gecontroleerd in integratie-0.73, `tickBaan` laat wie meedoet stoppen via `wedHostStopRegel` ('allen' of 'zelf'); niets aangepast.
- Niet getest: de Enter-herkansing zelf in beeld (kaart, toets, teleport naar Warffum), de rollenbankcijfers naast het echte rijgedrag (de formule volgt `Vehicle.applyControls` voor een auto zonder versnellingsbak en droog wegdek; een handbak of nat wegdek wijkt af), alle UI-wijzigingen. Alles staat als "nog niet bekeken". Geen Electron gedraaid, geen fps gemeten.
- Verzonnen cijfers die om een besluit vragen: sterbeloningen 25/50/100/200 en 0,5 ster-stappen.

## BALANSVOORSTEL (niet doorgevoerd, geen prijzen aangepast)
Alles opvoeren kost 4.755 euro (`shops.js:233`); goud in een driftzone betaalt eenmalig 120, de ringrace 250 (`ringbaan.js:54`), de Hogelandrit 200 (`economy.js:121`). Tuning wordt dus betaald uit bijbanen, niet uit racen. Voorstel, pas door te voeren met een balanstest (`economy`-testbank) en akkoord van de coordinator:
1. Prijzen van onderdelen en opvoer-upgrades laten staan; het gat dichten met de beloning: Hogelandrit en ringrace per medaille een kleine bijslag, en prijzengeld per trede in de geplande Zomeravondreeks (pakket 2) in plaats van de eenmalige bedragen te verhogen.
2. Een herhaalbare race (herkansing) mag geen geldpomp worden: de bestaande regel `uniek` in `loopbaanVerdien` (een medaille betaalt de eerste keer) blijft; de nieuwe Enter-herkansing verandert dat niet.
3. De sterbeloningen (totaal 375 euro, eenmalig) zijn klein genoeg om geen invloed op de balans te hebben.
