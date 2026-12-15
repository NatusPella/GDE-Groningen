# Brughellingen en het correctiebestand voor bruggen (29-11)

Branch `wiebelwerk-brug-29-11`. Aanleiding: de hefbrug van de Van Ketwich Verschuurlaan bij Wiebelwerk ([WIEBELWERK-29-11.md](WIEBELWERK-29-11.md) sectie 3) had een te steil dek en
fiets- en voetdekken op straatniveau naast een autodek dat tot 2,37 m opliep.

## Hoe de profielen ontstaan

De hoogteprofielen van de wegen (`z` per punt) worden bij het bouwen van de wereld opgelost (`scripts/world/profile.mjs`, voor de provincie `province_profile.mjs`) en staan in de
HEIGHTS-sectie van de tegels. `province_profile.mjs` laat een beweegbare brug op straatniveau; het stadsprofiel deed dat bij deze brug niet en tilde het dek op met opritten van
2 tot 6 m (33 % op het land, tot 16 % op de splitsing). `movablebridges.js ridesOnSpan` eist juist een fiets- of voetdek zonder profiel (het rijdt mee met de span), dus een profiel
voor die dekken is geen oplossing: de brug zelf hoort op straatniveau.

## Het correctiebestand

`game/bridge_fixes.json` (naast `vaarnet_fixes.json`): één regel per OSM-weg-id met `reden`, `bron` en `n` (het aantal punten waarop de regel is gemeten; een weg die sindsdien is
veranderd, blijft zoals hij is). `profiel: "straat"` legt de weg op straatniveau; `z: [...]` geeft een eigen profiel. `game/js/bridgefixes.js` leest het (web en Electron: `fetch`;
node: `setBridgeFixes`) en `tileworld.js attachProfiles` past het toe als de weg met zijn tegel binnenkomt (ook voor een weg zonder rij in de HEIGHTS-sectie). De wereld wordt niet
herbouwd, saves bewaren geen hoogtes. In `?terrain`-modus (de AHN-profielen, uit in het spel) wordt het bestand niet toegepast.

Let op (15-12): de gid's zijn volgnummers van de wereldbouw en schuiven mee als de bouw meer of minder wegen levert; bij de wereld van 15-12 zijn alle twaalf +809 verschoven (het hefbrugdek is nu 20027246). Na een nieuwe wereldbouw: draai `node scripts/bridge_fixes_test.mjs` en schuif de gid's op als er "0 of 12" staat. De getallen hieronder zijn die van 29-11.

Nu erin (12 wegen): het dek van de hefbrug (20026437), de twee splitsstukken (20026692, 20026693), de vier fiets- en voetdekken (20026469, 20026694, 20026843, 20026860) en de
aanlopen die de oude oprit droegen (20026434, 20026695, 20026697 oost; 20026650, 20026656 west). Alles ligt op straatniveau, op elke knoop is de hoogte gelijk.

## Audit en test

`node scripts/world/bridge_grade_audit.mjs [--raw]` meet alle 594 bruggen van de wereld: autodekken steiler dan de klassegrens (+ 0,006), korte splitsstukken en fiets-/voetdekken
zonder profiel naast een verhoogd autodek. `scripts/bridge_fixes_test.mjs` bewaakt het: synthetisch (kleine brug, geen wereld) en op de echte tegels (alle 12 regels vinden hun weg, de
hefbrug is niet meer steil, de lijst wordt alleen kleiner, geen sprong op een knoop).

Zonder correcties: 2 te steil, 2 splitsstukken, 10 dekken zonder profiel. Met: 1 te steil, 0 splitsstukken, 6 dekken.

## Wat open blijft (alleen in de lijst)

- **Middelberterweg 20035220** (tertiair, 30 m, `(4569, -805)`): 29 % op het eerste stuk. Een viaduct dat tot 5,3 m stijgt met de buurwegen op 2,8 en 3,68 m; een goede helling vraagt
  zo'n 55 m aanloop en die past niet in 30 m zonder de buurwegen te verleggen. Hoort bij een herbouw van de profielen.
- **Fiets-/voetdekken naast een verhoogd autodek** (6): Muntinghbrug 5205 en Bornholmstraat 9942 (beweegbaar, dus bewust op straatniveau), Langszij 9000 (beweegbaar), Langszij 7395,
  7493 en 8999 (vast; twee punten over 46 tot 62 m, naast een Beneluxweg-aansluiting op 1,2 tot 5,7 m). Zonder beeld is niet te zeggen of ze een eigen kruising zijn of naast het autodek horen; een
  profiel vraagt extra punten in de weg (een wereldwijziging).
- Niet in beeld bekeken: de brug zelf in het spel. Alleen op de data gemeten.

## Samen spelen

Wereldstaat: een pure functie van de weg (gid) en het bestand, dus voor host en gast gelijk. Geen beloning, geen voortgang, niets per speler; wie wegvalt of later aansluit ziet dezelfde brug.
