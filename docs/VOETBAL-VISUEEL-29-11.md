# Voetbal visueel (29-11)

Eigenaarswens: "Voetbal mag wel visueel veel beter" en "Ik zie Tammo en Tessa ook niet spelen". Dit document zegt wat er stond, wat er nu staat, welke caps gelden
en wat nog niet bekeken is. De regels van de sim zijn niet veranderd; alles hier is beeld.

## Oude staat

- Veld: een vlakke plane met acht horizontale banen, lijnen als dunne dozen, geen doelgebied, geen strafschopbogen, doelen met een vlak net, geen hoekvlaggen.
- Bal: een gladde witte bol, draaide niet, geen spoor.
- Spelers: alleen de eigen speler was Tammo of Tessa; de partner speelde als naamloze
  teamgenoot of stond bij de poort. Rugnummers konden botsen (het nummer van de speler kwam ook als `2 + i` voor). Geen scheidsrechter, geen reservebank.
- Houdingen: lopen, een kantelende keeper en een zwaai bij het juichen; een tackle maakte de speler 18 procent platter.
- Effecten: een witte flits en een banner "GOAL!".

## Nieuwe staat

| Onderdeel | Module | Wat |
|---|---|---|
| Opstelling | `footballroster.js` | Tammo en Tessa staan altijd in team 0: de mens speelt zijn eigen personage, de ander speelt als computerteamgenoot (in een carrière de speler met die naam, anders de eerste veldspeler, aanvaller eerst). Unieke rugnummers per team, kapselvariatie, kleurplan voor teams, keepers en scheidsrechter (minimaal 90 kleurafstand), scheidsrechter die de bal volgt |
| Houdingen | `footballpose.js`, `footballpose3d.js` | 16 toestanden (staan, joggen, sprinten, dribbelen, pass, schot, kopbal, tackle, glijden, vallen, keeperhouding, keeperduik, jubel, jubel van de maker, omhelzing, teleurstelling) met de loopclips van de rig als basis (de cyclus loopt synchroon met de afgelegde weg: geen voetglijden) en bijsturing van botten, kanteling en sprong erbovenop |
| Bal | `footballball.js`, `footballball3d.js` | Bal met twaalf donkere vijfhoeken (320 driehoeken, één draw call), rolt zonder te slippen, tikt bij een dribbel om en om voor de voeten, spoor bij een harde bal (boven 13 m/s) |
| Veld | `footballpitch.js`, `footballpitch3d.js` | Echte verhoudingen (11 tegen 11: doel 7,32 x 2,44, middencirkel 9,15, stip 11 m, doelgebied 18,32 x 5,5), één mesh voor alle lijnen met bogen en stippen, maaipatroon (banen of ruit), slijtage bij de doelen op dorpsvelden, kunstgras met vezels voor het Euroborgveld, doelen met veerend net en trillende palen, hoekvlaggen, twee reservebanken met zittende invallers, camerastandaarden, reclameborden met verzonnen namen als er geen sponsor is |
| Effecten | `footballfx.js`, `footballfx3d.js` | Stof bij een sprint, gras bij een tackle of harde trap, confetti bij je eigen doelpunt; één InstancedMesh, vaste pool |
| Aanwijzingen | `footballmarks3d.js` | Pictogrammen boven een speler (buitenspel, overtreding, gele en rode kaart), bij een vrije trap dichtbij het doel de muur en een boog over de muur naar het doel |
| Overlay | `footballhud.js` | De banner "Doelpunt!" (of "Tegendoelpunt") met maker, minuut en stand, en een rij doelpuntenmakers per team; alleen tokens uit het ontwerpsysteem (`ds-voetbal.css`) |
| Koppeling | `footballscene.js` | `createVisuals` in `voetbal.js`: spelers, scheidsrechter, assistenten, houdingen per frame, effecten |

## Caps per kwaliteitsstand (`footballquality.js`)

| | laag | middel | hoog |
|---|---|---|---|
| deeltjes totaal (stof + gras + confetti) | 40 (14 + 8 + 30) | 96 (32 + 20 + 70) | 180 (56 + 36 + 120) |
| nieuwe deeltjes per frame | 6 | 6 | 6 |
| balspoor (punten) | geen | 8 | 12 |
| scheidsrechter en assistenten | 1 | 3 | 3 |
| invallers op de bank, camerastandaarden | 0, 0 | 2, 1 | 4, 2 |
| pictogrammen tegelijk | 2 | 3 | 4 |
| detail per speler (elk frame tot, om de tweede tot, daarna om de vierde) | 14 m, 30 m | 20 m, 40 m | 28 m, 56 m |

Verminderde beweging zet alle deeltjes en het spoor uit. Er zijn geen extra PointLights: de belichting is die van de scène (zonnetijd), het gras krijgt alleen kleur.
Een speler die ver van de camera staat krijgt zijn animatie minder vaak bijgewerkt en geen bijsturing van de botten meer (niveau 2); zijn plek en draaiing blijven elk frame bijgewerkt.

## Samen spelen

De opstelling volgt uit `sim.mensen` (slot, char, team) en de volgorde van de spelers, dus de host en elke gast zien dezelfde teams, tenues en nummers. Een gast speelt zijn eigen
personage; spelen er twee mensen met dezelfde figuur, dan speelt de andere hoofdpersoon als computerteamgenoot mee. Houdingen volgen de vlaggen uit de momentopname
(snelheid, tackle, val, duik, jubel); wat een gast niet krijgt (de schoptijd) wordt uit het loslaten van de bal afgeleid. Alle effecten en overlays zijn lokaal beeld.

## Tests

`scripts/footballroster_test.mjs` (Tammo en Tessa in de opstelling bij beide formaten en voor beide figuren, unieke nummers, kleurcontrast voor alle clubs, scheidsrechter),
`scripts/footballpose_test.mjs` (geldige toestand en clip per speler op het eerste frame en in een hele wedstrijd, metingen op de echte rig: schot, jubel, glijden, vallen),
`scripts/footballball_test.mjs` (rollen zonder slippen, dribbel, spoor, veren), `scripts/footballpitch_test.mjs` (echte afmetingen, bogen, caps, niveaus van detail, vrije trap),
`scripts/footballvisuals3d_test.mjs` (veld, net, bal, deeltjes, pictogrammen, overlay met de echte three.js).

## Niet bekeken

Alleen in een proefpagina in headless Chrome (aanzicht van het veld, Tammo en Tessa, omhelzing, jubel, glijden en vallen). Niet gezien: een echte wedstrijd in het spel, het
tenue van de carrière op de figuren (de proefpagina draait zonder kledingsysteem), schot, kopbal en tackle van dichtbij, het net in beweging, het balspoor, de confetti, de
muur en de boog bij een vrije trap, de pictogrammen, de banner in het spel, de prestaties (fps) en een Samen spelen-wedstrijd met een gast.
