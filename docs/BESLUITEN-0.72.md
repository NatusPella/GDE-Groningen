# Besluiten voor release 0.72.0

Een kort overzicht per kopje; elk besluit staat ook als comment op het issue. Regel: niets is alleen voor wie het spel opende, kicken is het enige hostrecht (ADR 0069, AGENTS.md).

## Samen spelen: gelijkwaardige medespeler (branch v072-s04-samen)

Genomen door de agent van pakket S04 volgens de voorstellen in `docs/TRIAGE-0.72.0.md`; de eigenaar kan elk besluit terugdraaien.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Een gast koopt met eigen geld | #1701 punt 1, #1560 | Jacht, garagebox, Pand & Poen en het overspuiten in een werkplaats staan open voor een medespeler, met zijn eigen geld en zijn eigen bezit. Terugdraaien is een regel in `WINKELS_GAST` (`coopgast.js`) en drie testregels. | Alleen voor wie het spel opende: strijdt met "geen host-only". |
| Gelijkspel deelt de plek | #1701 punt 2, #1609 | Gelijke tijden of totalen delen de plek en ieder krijgt de volle prijs van die plek, in zijn eigen portemonnee; de volgende plek schuift door. Vastgelegd met `scripts/coop/gelijkspel_beloning_test.mjs`. | Een winnaar die het alleen krijgt (oneerlijk), het geld in tweeën hakken (geeft minder dan de plek waard is). |
| Kickregel bij een afwezige gastheer | #1701 punt 3, #1607 | De bestaande stemming volstaat (ADR 0069, aanvulling 13-12): een gastheer in een scène of lading telt niet mee, de rest beslist met dezelfde regels (minstens drie spelers, of twee minuten verblijf bij twee spelers). Geen aparte regel. Het weggestemd worden van de gastheer tijdens een wedstrijd stopt die wedstrijd (een hostwissel draagt geen wedstrijd over): bekend, niet opgelost. | Een versnelde regel voor een afwezige gastheer (een hostrecht onder een andere naam); wachten tot de scene klaar is (laat een voorstel hangen). |
| Iedereen stoppen is voor iedereen een voorstel | #1603 punt 27 | Met medespelers in een lopend spel stelt ook wie het spel opende het voor aan de groep (iedereen moet ja zeggen, de voorsteller telt als ja). Stelt een gast het voor, dan stemt de opener mee (voorheen niet). In de wachtkamer of zonder medespelers stopt het meteen. Wie zelf weg wil verlaat het spel of draagt het over. | Stoppen door één speler zonder vraag (de opener had dat alleen: een hostrecht); een meerderheid in plaats van iedereen (laat een speler tegen zijn zin uit zijn spel gaan). |
| Overdragen: eerst het akkoord, dan omschakelen | #1603 punt 16 | De nieuwe gastheer schakelt pas om na `hw-over` van de oude (of als de oude weg is), geeft het na 15 seconden op (gelijk aan de oude) en wordt geen gastheer als de oude annuleert. | Omschakelen zodra de eigen wachtrij leeg is (gaf twee gastheren bij een time-out); een tweede vraag aan de rest. |
| Overgangsscènes spelen in een sessie | #1559 punt 4 | Elke speler ziet ze lokaal in zijn eigen verhaal; het is ondertitelpraat zonder bewegen of klok. | Blokkeren in een sessie (niemand ziet ze dan nog); een gezamenlijke scène (dwingt iedereen tot kijken). |
| De trein blijft een eigen dienst | #1565 | Iedereen start bij de kaartautomaat een eigen dienst; in een trein met een machinist rijd je mee omdat een trein fysiek één bestuurder heeft. Dat is een ontwerpkeuze, geen hostrecht. | Een gedeeld stuur voor de trein. |
| Fjord en foodtruck blijven lokaal | #1564 | De wagen met eigen omzet is van het eigen spel (`DEELS_KEUZE.fjord`, route lokaal). Dat een medespeler hem ook binnen een sessie start is open werk dat twee vensters vraagt. | Een gedeelde wagen (geen gedeelde pot, #675). |

### Wat niet is gebouwd en waarom

- Kleur kiezen bij het overspuiten door een medespeler (#1560): vraagt een keuzemenu en beeld.
- De rondvaartmissie met de toeristenshow, blast en stunt, de politieauto en de bootstap voor een gast (#1565): vragen voertuigfysica per speler en een echt venster.
- Een medespeler die de Fjord start binnen een sessie (#1564, zie hierboven).
- Niets hiervan is met meerdere echte vensters gespeeld; alle tests zijn pure Node-tests of sessies over een geheugentransport.
