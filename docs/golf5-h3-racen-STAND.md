# golf5-h3-racen: stand (Racen en tuning, pakket 1 "De auto telt")

## GEDAAN
1. Herkansing met één toets (ringrace solo, Hogelandrit). `cinematics.js` (showBanner `onOpnieuw`), `herkansing.js` (pure regels), `ringrace.js`, `streekuitdaginglive.js`. Test: `scripts/herkansing_test.mjs`. Commit: zie git log.
2. Rollenbank: `game/js/vehicle/rollenbank.js` (pure), bedrading in `tuningworkshopui.js` (`renderBank`), stijl `tuningui.css`, beeldscene `h3-rollenbank`. Test: `scripts/rollenbank_test.mjs`.

## BEZIG
-

## VOLGENDE STAPPEN
3. Sterren op je auto met drempelbeloningen uit flashiness.
4. Flitsrecord per flitspaal (boete blijft).
5. Slotje wijst naar de grote garage.
6. FOV doortrekken boven 130 km/u.

## BESLUITEN EN VALKUILEN
- Drift: geen herkansing gebouwd. Driftzone gebruikt geen showBanner (alleen een kaart `showCard`) en een nieuwe run begint vanzelf zodra je weer driftet in de zone; een Enter-herkansing voegt niets toe. Rapportbevinding klopte niet.
- Hostrecht ringrace (golf3-p26): in integratie-0.73 gecontroleerd, `tickBaan` laat alleen een deelnemer stoppen via `wedHostStopRegel`; niets aan gedaan.
- Herkansing werkt ook na een medaille (pass): `showBanner` krijgt een eigen `onOpnieuw`; de gedeelde missiehaak blijft alleen voor `kind: 'fail'`.
- Hogelandrit-herkansing zet de auto terug via `verplaatsStil` (cheats.js); hij wacht hoogstens 6 s op de tegels. Niet in beeld gezien, niet gemeten.
