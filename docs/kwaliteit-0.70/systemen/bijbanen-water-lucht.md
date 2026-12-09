# Kwaliteitsronde 0.70: bijbanen op het water en in de lucht

Audit voor #1460, branch `au-bijbanen-water-lucht-09-12`. Gekeken als speler en game designer: is elke baan een spel met een doel, een lus en een beloning die klopt met de rest van de economie? Referentie (intern): de bijbanen en voertuigactiviteiten van een grote open-wereldgame van nu. Daar heeft elke dienst een eigen plek op de kaart, een opbouw binnen een dienst, figuranten die reageren en een loon dat past bij de rest.

**Bewijs:** code, de bestaande tests en eigen simulaties van de pure regels (een ideale schipper met de echte versnelling, remkracht en draaisnelheid van het schip; de vaarroutes van de binnenvaart gemeten met `hull_route_audit.mjs --kind=spits` op de provinciewereld). **Niets uit dit pakket is in het echte spel bekeken** (geen Electron-slot gebruikt); elk systeem is dus "nog niet bekeken (alleen code/test)".

## Scorekaart

Cijfers 1-5: doel, lus, feedback, beloning, samenhang, samen spelen.

| Systeem | Bestanden | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel |
|---|---|---|---|---|---|---|---|---|
| Rondvaartgids | `sidejob_rondvaart.js`, `rondvaartstatus.js` | 4 | 4 (was 2) | 4 | 4 | 4 | 3 (J, passagier) | POLISH |
| Ontspannen rondvaart | `sidejob_rondvaarttour.js`, `rondvaartchase.js`, `rondvaartlines.js` | 3 | 4 | 4 | 2 | 4 | 3 (J, passagier) | POLISH |
| Veerdienst | `sidejob_veer.js`, `bijbaanregels.js` | 3 | 3 (was 1) | 2 | 3 (was 1) | 2 | 3 (J, passagier) | HALF |
| Zeeschip Lauwersoog en Eemshaven | `sidejob_zeeschip.js`, `zeeschipvaart.js` | 3 | 3 (was 2) | 3 | 4 | 3 | 1 (N) | POLISH |
| Binnenvaart De Drie Zusters | `sidejob_binnenvaart.js`, `binnenvaartrules.js`, `vaarvracht.js` | 4 | 4 (was 2) | 3 | 3 | 4 | 4 (J, bemanning) | POLISH |
| Vluchtdienst | `activities.js`, `arcadeplane.js`, `luchtverkeer.js` | 3 | 4 | 4 | 1 | 3 | 2 (deels) | HALF |
| Vaardienst ("Rondvaart vanaf de kade") | `activities.js`, `zeilvaren.js`, `simdienst.js` | 2 | 3 | 3 | 1 | 2 | 2 (deels, was niet geregistreerd) | HALF |

**Telling:** AF 0, POLISH 4, HALF 3, KAPOT 0. Drie systemen waren in de praktijk kapot (veerdienst: geld zonder varen; zeeschip, binnenvaart en rondvaart: rondes die vanaf een bepaald niveau of reeks zelfs foutloos niet te halen waren). Die zijn gefixt in deze branch.

## Loon per uur (de vraag uit #1468)

Het probleem van de paneelbanen in de stad (#1468: rondes zonder reistijd, €40.000-110.000 per uur) speelt hier bij één baan, en die is gefixt:

| Baan | Ronde (goed gespeeld) | Loon per ronde (niveau 1, reeks 0 tot 10) | Ongeveer per uur |
|---|---|---|---|
| **Veerdienst, vóór de fix** | 1,6 s (de boot ligt al aan de steiger) | €150-300 | **~€300.000-650.000** |
| Veerdienst, na de fix | ~2 min (pendelen Oosterhaven ↔ Poelestraat) | €110-260 | ~€4.000-7.000 |
| Rondvaartgids | 2-4 min per tocht | €120-230 | ~€3.000-4.500 |
| Zeeschip | ~3,5 min | €160-330 | ~€3.500-5.500 |
| Binnenvaart | 7-17 min (contract) | €200-400 | ~€1.500-2.500 |
| Ontspannen rondvaart | ~10-12 min (3,8 km) | €70-110 | ~€450 |
| Vluchtdienst | 5-10 min | €18-40 (vast) | ~€250-450 |
| Vaardienst | 5-10 min | **€0** | €0 |

Ter vergelijking (`scripts/lib/economiesim.mjs`): bijbaantjes ~€3.150 per uur, verhaalmissies ~€2.030 per uur. Na de fix zit het water op of iets boven die lijn; de lucht en de vaardienst zitten er ver onder.

## Gefixt in deze branch

1. **Veerdienst pendelt** (`sidejob_veer.js`, `bijbaanregels.js` `veerOverkant`): het doel was vast de steiger Poelestraat. Na de eerste overtocht lag de boot daar stil binnen de marge, dus elke volgende ronde betaalde 1,6 s later meteen, eindeloos (ook voor een meevarende gast, die het volle loon krijgt). Nu gaat elke ronde naar de verste van de twee steigers. Test in `bijbaanregels_test.mjs`.
2. **Zeeschip te halen op elk niveau** (`zeeschipvaart.js` `perNiveau` 25 → 10 s): de route ligt bijna helemaal binnen de havenlimiet van 3 m/s; een ideale kapitein heeft ~196 s nodig, niveau 4 en 5 gaven 185 en 160 s. Een dienst op niveau 4 (na 25 rondes) mislukte dus altijd, en "Legende" was onhaalbaar. Test in `zeeschipvaart_test.mjs`.
3. **Binnenvaart te halen op elk niveau** (`binnenvaartrules.js` `perNiveau` 0,06 → 0,02): zelfde patroon; op de gemeten vaarroutes (1.948, 2.966 en 4.915 m) faalden niveau 4 en 5 altijd. Test met de gemeten routes in `binnenvaart_test.mjs`.
4. **Rondvaartgids te halen in een reeks** (`rondvaartstatus.js` `tochtBudget`): het budget rekende met 5,5 m/s (de boot haalt 4,6) en met 21 m per lijnpunt, en werd 3% krapper per tocht in de reeks. Vanaf vier tochten op rij was een tocht zelfs foutloos niet te halen, en een gemiste tijd stopt de hele dienst. Nu: de echte lengte van de vaarlijn op 90% van de topsnelheid, 2% per stap. Test in `rondvaarthud_test.mjs`.
5. **Vaardienst in het Samen-register** (`coopstatus.js`): de dienst stond er niet in, omdat `coopstatus_test.mjs` alleen activiteiten uit eigen bestanden vond. Nu `deels` (host-only, een gast vaart mee als passagier), met een `DEELS_KEUZE` en een toelichting; de test vindt de diensten in `activities.js` zelf.

## Taken per systeem

### Rondvaartgids (POLISH)
- De tocht wordt gekozen uit `c.streak` (`legBounds`), niet uit waar de boot ligt. Halveert een aanrijding de reeks (`forgiveAccident`), dan springt het volgende stuk naar een andere steiger. Kies het stuk vanaf de steiger waar de boot ligt. `sidejob_rondvaart.js` `round`, S, nieuw.
- Een gemiste tijd stopt de hele dienst; bij de andere banen ook, maar hier ligt de boot dan midden op het water. Overweeg `skipRound` (de ronde zonder loon, de dienst loopt door). `sidejob_rondvaart.js` `timeout`, S, ontwerpkeuze.

### Ontspannen rondvaart (POLISH)
- Loon ~€450 per uur, ver onder de rest; als "uitje" verdedigbaar, maar hij staat als bijbaan in de lijst. Of de fooi omhoog (€40-60 bij een kalm rondje), of in de lijst duidelijk als uitje tonen. `sidejob_rondvaarttour.js` `complete`, S.
- Geen test (`rondvaartlines.js`, de baan zelf). Een pure test van betaling en aanleggen ontbreekt. S, nieuw.

### Veerdienst (HALF)
- **Naam klopt niet met de plek:** "Veerdienst Lauwers / Veerdienst Lauwerszee", regio `wadden`, kapitein Lauwers, maar de boot vaart op de Diepenring in de stad tussen Oosterhaven en Poelestraat. Of een stadse veernaam, of de baan naar Lauwersoog/de Wadden verplaatsen. `bijbaanregels.js` `veerboot`, `sidejob_veer.js`, S (tekst) of M (plek), nieuw.
- **Stoten tellen nooit:** `bump: 0` vast in `sidejob_veer.js`, dus de fooi van €20 is altijd binnen. Gebruik dezelfde stootdetectie als de rondvaart (snelheidssprong). S.
- **Geen eigen HUD:** alleen een regel "nog N s"; de rondvaart heeft een strook, lichtkolom en uitleg. Hergebruik `simhud`/`simkolom3d`. M.
- Weinig diepte: twee steigers, geen passagiers in beeld, geen dienstregeling. Ten opzichte van de referentie mist een echte opbouw (drukke spits, wachtende passagiers op de kade). M.

### Zeeschip (POLISH)
- **Samen spelen N.** Nodig: een regel in `BIJBAAN_REGELS` (`coopbijbaan.js`) met een helperrol, en `helperActie` in `sidejob_zeeschip.js` zoals bij de binnenvaart: bijvoorbeeld een **bootsman** die met E aan de kade de trossen losgooit en vastlegt (korter aanleggen), en een **uitkijk** die bij de boei met E "boei vrij" meldt (fooi voor iedereen). Het voor-anker-patroon (`zetAnker`) van de binnenvaart kan mee. Daarna `zeeschipwad`/`zeeschipeems: WERKT` in `coopstatus.js` en een regel in `docs/COOP-GAST.md`. M, nieuw.
- De ronde is altijd dezelfde uit-en-terug naar één boei; na een paar rondes is er niets nieuws. Variatie: een tweede boei of een binnenkomend schip dat je moet laten passeren. M.
- Stoten (`bump`) worden ook hier niet doorgegeven; de fooi hangt alleen aan de snelheid. S.

### Binnenvaart (POLISH)
- **Voor anker is niet "niets mislukt":** de kern (`sidejobs.js` `checkVehicle`) stopt de dienst na 60 s weg van het schip of op meer dan 70 m (`ABANDON_TIME`, `ABANDON_DIST`), en telt `c.timeLeft` door terwijl `stapOvertocht` stilstaat. De belofte in de code en de melding ("de overtocht wacht op je") houdt dus maar een minuut. Of `needsVehicle` laten wijken bij een schip voor anker, of de melding eerlijk maken. `sidejob_binnenvaart.js`, S.
- Stoten worden niet doorgegeven (geen `bump`). S.

### Vluchtdienst (HALF)
- **Beloning te laag:** €18-40 per vlucht (`luchtverkeer.js` `VLUCHT_LOON`), ~€250-450 per uur, voor het spectaculairste voertuig van het spel. De keuze "onder de vliegschool" maakt het de slechtst betaalde dienst. Voorstel: loon naar afstand tussen de velden (zoals de binnenvaart per km), ~€150-300 per vlucht. `luchtverkeer.js`, `activities.js` `beloning`, S, ontwerpkeuze.
- **Samen spelen deels:** de rondvlucht is van wie het spel opende; een gast mag als passagier mee. Nodig om samen te doen: de kandidaat in `DEELS_KEUZE` is "wedstrijd" (een eigen Kist per speler, dezelfde route, wie het eerst zacht landt); kleiner is een copilootrol (E voor de checklist of de kleppen, extra punten). M.

### Vaardienst, "Rondvaart vanaf de kade" (HALF)
- **Betaalt niets:** geen `beloning` in `activities.js`; de startkaart belooft alleen "je medaille op het bord". Geef hem een loon zoals de vluchtdienst (vak water). S.
- **Onvindbaar:** `spots()` geeft alleen een plek als de speler al binnen 120 m van een jachthaven is (`havenBij`), dus op de kaart staat er van ver niets. Toon elke jachthaven uit `marinas.json` als plek. S.
- **Naam botst:** "Rondvaart" naast de bijbaan "Rondvaartgids" en het uitje "Ontspannen rondvaart"; drie dingen heten rondvaart. Hernoem (bijvoorbeeld "Kadedienst" of "Veerroute") in `activities.js` en `startkaart.js`. S.
- Samen spelen: nu `deels` (host-only, passagier). Nodig om samen te doen: een eigen dienst per speler met een eigen boot en bord (route "lokaal"), zoals hengelen. M.

## Samen spelen per N

| Onderdeel | Status | Wat er nodig is om het samen te doen |
|---|---|---|
| Zeeschip Lauwersoog/Eemshaven | N | Helperrol in `BIJBAAN_REGELS` (bootsman/uitkijk) en `helperActie` in `sidejob_zeeschip.js`, naar het voorbeeld van de binnenvaart (M). |
| Vluchtdienst | deels | Wedstrijd met een eigen Kist per speler, of een copilootrol (M). |
| Vaardienst | deels (was ongeregistreerd) | Een eigen dienst per speler met eigen boot en bord (M). |

De vier banen met J (rondvaart, ontspannen rondvaart, veerdienst, binnenvaart) zijn alleen in code en tests gezien, niet met een echte gast.

## Niet bekeken

Nog niet bekeken (alleen code/test): alle zeven systemen. Niet in het spel gezien: de steigers en de boot van de veerdienst, het aanleggen van de kustvaarder (ligt `kadePunt` echt aan het water?), de lichtkolom en de strook van de rondvaart, het bord van de vlucht- en de vaardienst, en de rollen van een gast aan boord.
