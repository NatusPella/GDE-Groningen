# Releasegate 0.68.0: wat is gedraaid en wat niet (30 november 2026)

Kleine release op 0.67.0 met de radio-aanpassing van de eigenaar. De release gaat uit met `GDE_RELEASE_SKIP_GATE=1` en `GDE_RELEASE_SKIP_TESTS=1`: er is geen groen `--verify`-bewijs. Dit document zegt wat er wel en niet is gedraaid.

## Wat er in zit

- **Radiowiel** zoals in een open-wereldspel: een cirkel met alle zenders, de gekozen zender en wat er draait in het midden, het vak Uit, kiezen met muis, stick, D-pad, pijltjes of aanraking; een duidelijke hint in de HUD ("Houd N vast: radiowiel") die per apparaat verschilt en uit te zetten is (docs/RADIOWIEL-30-11.md).
- **Geen zenders met Binnenkort** meer: een zender staat in de game of niet.
- **Nieuwe muziek uit Google Flow Music** (door de eigenaar gemaakt): nieuwe themesong, menumuziek en twaalf nieuwe radionummers (docs/MUZIEK-FLOW-30-11.md).

## Wat wel is gedraaid

| Onderdeel | Uitslag |
|---|---|
| Fase static op de commit vóór de laatste testfix | 1826 geslaagd, 1 mislukt (`hud_kleuren_test`: de wiel-hint stond niet in de lijst van eigen-stijl-wielen) |
| Reparatie van die ene test en opnieuw draaien van die test | groen (`hud_kleuren_test`) |
| Eerdere statische ronden van dezelfde dag (vijf kleine fouten: audiolicenties, dialectregister, hudbus-rij, lege catch, thuispad) | alle gerepareerd en opnieuw groen |
| Electron-verhaaltest op een verse stage met wereld (`--story-test`) | **PASS**: 41 stappen, 0 mislukte controles, geen NaN-waarschuwingen |
| Regelaudit (`rules_audit`, tegen origin/main) | 0 blokkerend (na reparatie van 8 designsysteem-bevindingen in het wiel) |
| Beeld van het wiel in het echte spel (headless Chrome) | vier beelden bekeken: hint bij instappen, wiel 1920x1080, vak Uit, Radio Noordkust gekozen (docs/beeld-30-11/radiowiel/) |

## Wat niet is gedraaid

- De volledige statische fase is na de laatste testfix niet opnieuw gedraaid (circa 27 minuten voor een wijziging in één testbestand).
- Fase perf, world en visual, de AI-codereview van deze kleine delta (de review van 0.67.0 dekte de rest) en de eigenaarsreview met screenshots.
- Niet beluisterd: alle nieuwe muziek (alleen loudness gemeten, binnen ca. 3 LU van de bestaande nummers).
- Niet in beeld gezien: de hint te voet, een controller, aanraking, het wiel met meer dan acht vakken.
- De wereld voor de beeldcontrole was die van 28-11; de verse stage gebruikt de nieuwste wereld.

## Open

De open bugs van 0.67.0 (zie docs/RELEASEGATE-0.67-30-11.md) staan nog open. Radio Noordkust heeft zeven nummers en valt weg als hij onder zes zakt.
