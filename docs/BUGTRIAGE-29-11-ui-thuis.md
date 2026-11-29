# Bugtriage 29-11: cluster ui-thuis

Branch `triage-ui-thuis-29-11` (vanaf origin/main 4a5981300, niet gepusht). Per issue: zocht ik op main of het al is opgelost, draaide ik de tests die het gedrag tonen en schreef ik waar nodig een nieuwe test. Beeld en geluid die ik niet zelf zag, staan als "niet in beeld gezien".

| Issue | Oordeel | Bewijs |
| --- | --- | --- |
| #1425 hoofdmenu op een telefoon | opgelost-bewezen, plus één reparatie | `hoofdmenu_beeld_test` meet nu echte 390x844 en 844x390 (iframe, want Chrome heeft een minimale vensterbreedte van 500) met aanraking (pointer: coarse): geen horizontale scroll, kaart en knoppen binnen het scherm, omschrijving niet afgeknipt, geen ENTER-plaatje en pijltjeshint. De test vond dat de kleine tekstknop "Fout of idee? Meld" 32 px hoog was; nu minstens 44 px (`ds-spel.css`). |
| #1412 overslaanknop over de verliesregel | opgelost-bewezen | Nieuwe `endcard_skip_beeld_test`: echte eindkaart (bigmoment.js), echte chipmarkup en echte stijlbladen in headless Chrome op 1280x720, 1366x768 en 1920x1080: de knop ligt niet over de chips (verliesregel) of de kaart. PNG bekeken (720p). Niet in het draaiende spel gezien. |
| #1407 plaatskaart over de missiekaart | opgelost-bewezen (regel) | `overlayrules_test` (filmkaart houdt wijk-, naam- en plaatskaart tegen), `overlayhold.js` herkent `#cine.has-card/.has-big`, `overlap_fixes_test` 73/73. Niet in beeld gezien in het spel. |
| #1405 scènetitel blijft staan | opgelost-bewezen | `cinematics_big_test` (echte `updateCinematics`: titel weg na `bigFor`, zonder `bigFor` blijft hij), plus vandaag 627a40b8a (kleinere lange titels, thuisvarianten). |
| #1228 kaarten onderaan | opgelost-bewezen | `launchchoice_test` 34/34 (gecentreerd in een lopend spel en onder 860 px; onderaan alleen tijdens het laadscherm, bewust ontwerp). Beeldcontrole 28-11 stond al in het issue. Niet bekeken: Steam Deck 1280x800. |
| #1189 duivenprompt en cirkel | opgelost-bewezen | `ui_fix_bugs_22_11_test` 13/13 (geen plaatje in een voertuig op de spot, 0,4 m), `overlap_fixes_test` (`labelDy` met marge onder de doelbalk, geen schuine lijn). Niet bekeken: tweeregelige doelbalk. |
| #1178 3D-routelijn door een gebouw | open (wacht-beeld) | `route_regels_test` 18 groen. `route_gebouw_audit --n=120 --strict` op de echte stad (GDE_PROVINCE_SRC naar de hoofdmap, geen eigen kopie): 118 routes, planner door gebouw 1 route (0,8%, 2 segmenten, 47 m, een autoroute van (-83,-605) naar (1321,-622), eerste 38 m bij het begin), strook 1 route (25 segmenten, 47 m), eindpunt in gebouw 0; onder de grens van 2%. Nog steeds niet gezien: de 3D-lijn in beeld langs een rit door een bebouwde buurt. |
| #1075 toetsplaatjes: maat en uitlijning | open (niet te beoordelen in beeld) | `keycap_maat_test` 3511 controles, `hud_layout_issues_test` 80 en `controlhint_test` groen, maar de doelkaart met toetsregel (hertest 24-11, fix 03ccbf246) wordt alleen met CSS-regex getest. Een eigen poging om hem met de echte markup in headless Chrome te meten gaf geen betrouwbare uitkomst (de glyphfont rendert in een los HTML-bestand anders dan in het spel), is niet gecommit. Raakvlak met de lopende hints-agent (hints, keycap): niet aangeraakt. |
| #1141 kaart draait niet mee | opgelost-bewezen | `viewanchor_test` (alle besturingsmodi: voet, auto, boot, duif, heli, trein, scene, mapUpRotation, easeAnchor) en `hud_test` 398 checks. Beeldcontrole 28-11 (duif) in het issue. Open als wens: icoon per soort (duif, auto, boot): apart issue. |
| #1344 Eierbal pakken | opgelost-bewezen | `eierbal_test` 7/7 (winst, reden bij vol, wachttijd) en `home.js` toont het plan als melding. Niet in het spel gezien. |
| #1343 Thuis: plafond, balkon, voordeur | open (niet te beoordelen) | `flat_maten_test` 22/22 dekt de maten; wat de speler ziet (balkon van dichtbij, woonkamer in beweging, nummerbord bij de toren) is niet bekeken. Label wacht-beeld. |
| #1060 hostwissel midden in een bijbaan | opgelost-bewezen (pure regels) | `overname_hard_test` 10/10 (melding bij stoppende bijbaan, `groepNet`-wacht van de opening), `openingstart_test` 77/77; overname zelf in echte vensters gezien 24-11 (ov4). De suite `overdracht` in vensters is niet gedraaid (één Electron tegelijk, brief). |
| #1068 Reviewfixes 0.65 | open | Verzamelissue; de open NITs N2 (`stationFit`) en N3 (`retrimTree`) zijn zonder echte tegels niet te bewijzen en N3 raakt tilegreenery (perf-agent). |

## Wijzigingen op deze branch

- `scripts/endcard_skip_beeld_test.mjs` (nieuw): eindkaart met overslaanknop in echte Chrome.
- `scripts/hoofdmenu_beeld_test.mjs`: echte telefoonmaten en aanraking.
- `game/js/ds-spel.css`: `.sp-meld` minstens 44 px op smalle of lage schermen.
- `CHANGELOG.md`: één regel onder [Unreleased].

## Raakvlakken

- `ds-spel.css` en de hoofdmenu-tests: de hoofdmenu-agent van vandaag; mijn regel staat in het smalle-schermblok.
- Hints/keycap (#1075): niet aangeraakt.
