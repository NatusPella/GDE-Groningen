# Perf-meting 20-12: haperingen (v077-p-hitches)

Doel (eigenaar, 19-12): als 30 fps niet haalbaar is, dan geen freezes (geen beeld > 100 ms) en geen dips onder 20 fps.
Meting: `node scripts/perf/norm30.mjs --regelaar --profielen=referentie --zonder-popin` (stand vlot, CPU 1,5x gethrottled, 1 run per route,
uitvoer van integratie-0.75 met de wereld van die worktree).

## Eerlijk over de meting

- De machine was **niet stil**: een Electron van een andere agent draaide mee (CPU 20 tot 90% voor de run). `--stil=20` gaf na 20 minuten
  op; daarna is zonder `--stil` gemeten. De absolute cijfers (p50 100 tot 230 ms) liggen dus slechter dan in de ronde van 20-12 (p50 83 tot 100).
  Voor en na zijn onder dezelfde omstandigheden gemeten (zelfde dag, zelfde machine), maar het zijn enkele runs: lees verschillen onder
  ca. 20% niet als effect. Aantal frames per route verschilt (de route loopt 45 s).
- Geen pop-in-meting (`--zonder-popin`), geen zwak profiel. Niets gezien in beeld: wat de speler ziet is "nog niet bekeken".
- De hapering-log houdt 40 vermeldingen per route; de bronlijsten hieronder zijn dus steekproeven.

## Voor en na (referentieprofiel)

p50 / p99 / p99.9 / max (ms), frames > 50 ms en > 100 ms, renders per beeld, laatste regelaarniveau.

| route | voor (basis 51ca553f6) | na (8cc9f42f3) |
|---|---|---|
| ring | 133 / 1067 / 1517 / 1517, 251 / 165, 15,4 renders, niveau 17 | 100 / 383 / 917 / 917, 334 / 168, 3,1 renders, niveau 12 |
| a7 | 133 / 1617 / 2533 / 2533, 232 / 156, 15,4 renders, niveau 18 | 183 / 1033 / 5600 / 5600, 249 / 189, 2,9 renders, niveau 12 |
| foot (info) | 150 / 850 / 1067 / 1067, 225 / 170, 15,5 renders, niveau 17 | 100 / 283 / 517 / 517, 421 / 147, 3,4 renders, niveau 18 |
| spoor | 133 / 917 / 1217 / 1217, 249 / 181, 15,3 renders, niveau 18 | 233 / 1217 / 1250 / 1250, 149 / 142, 3,1 renders, niveau 12 |

Gemiddelde ms per beeld van het systeem "streaming" (framebudget, ring): 73 voor, 34 na.

De norm (geen beeld > 100 ms, geen dip < 20 fps) is **niet gehaald**: op alle routes blijven 140 tot 190 beelden boven 100 ms. Dat is nu geen
reeks losse haperingen meer maar een te zware gewone beeldtijd (hoofdthread 100 tot 270 ms per beeld op deze belaste machine). De uitschieters
van de ring en foot zijn wel sterk teruggebracht; a7 en spoor lopen op deze machine nog uit door de punten onder "Niet gehaald".

## Wat is gefixt

1. **Straatmeubilair, de grootste hapering** (`3d:roads:meubilair`, 83 haperingen tot 475 ms). De oorzaak zat niet in de tegelbouw maar in
   `updateRoadSigns3D`: de plaatsing van alle verkeersborden van de hele kaart (`roadSignsForMap`) draaide synchroon en kostte 400 tot 800 ms
   (een keer 1,1 s) elke keer dat een gestreamde tegel de kruispunten veranderde. Nu is het een generator
   (`roadSignsForMapSteps`, `junctionIndexSteps`, `yieldArmsSteps`) die per beeld 2 ms krijgt (`signs3d.js`). De uitvoer is gelijk (de
   synchrone `roadSignsForMap` draait dezelfde generator uit; `roadsigns_placement_test` 22/22). Na de fix staat meubilair niet meer in de
   topbronnen van ring en foot (voor: 19 tot 21 haperingen, samen 9,7 tot 11,5 s).
2. Meubilairtegel: de plaatsnaamborden (`placeSignItemsSteps`) en de wegenlus slicen nu op tijd (2 ms) in plaats van per 6 wegen; ook de
   vangraillus yieldt. Een stap van 100 tot 166 ms (stapnummer 21 tot 33 in de log) is zo verdeeld. Herbouw van de instances na een klaar
   geworden tegel hoogstens elke 150 ms (geen nieuwe pop-in: de tegel zelf komt even snel klaar, alleen de tekenlijst volgt tot 150 ms later).
3. Voetgangersplanning: `findWalkPath` (via `walkPathHook`) bouwt een bestaande routegraaf niet meer in een beeld opnieuw (~350 ms);
   `updateRouting` doet dat per portie. Missies en heist roepen de oude, strikte variant aan.
4. Renders per beeld: 15,4 naar 3,1 (zie hieronder).

## Renders per beeld (stap 3)

De 14,6 renders bestonden voor ongeveer twaalf uit de bloom-pass (`UnrealBloomPass`: helderheidsfilter plus vijf mips met twee blurpassen
plus samenstelling) van de stand "hoog". De regelaar heeft nu als **eerste noodtrede** (stap 15, `bloom`, alleen bij EMA > 40 ms of staart
> 50 ms) bloom uit: `postfx.setBloom(false)` zet de pass uit en de `uBloomOn`-uniform van de graadpass op 0, zonder herbouw van de
nabewerking. Kijk- en LOD-afstanden blijven ongemoeid. Bij een gewone, niet overbelaste machine blijft bloom aan. In de meting kwam de regelaar
daardoor op 3,1 renders per beeld; de GPU-winst zelf is niet apart gemeten (de machine was niet stil).
Niet gedaan: schaduwcascades, minimap en reflecties adaptief maken (geen aparte meting van hun aandeel; zie "Niet gehaald").

## Regelaar (stap 4)

`qualitygovernor_test` blijft groen. De regelaar bereikte in elke run zijn laatste stap binnen de eerste seconden (niveau 12 tot 18, met
3 stappen tegelijk bij nood). Losse haperingen (een beeld tussen twee snelle beelden) tellen bewust niet mee in de staart
(`min(beeld, vorig beeld)`), omdat kwaliteit verlagen daar niet helpt; dat blijft zo. De tail < 50 ms is daarom alleen te halen door de
haperingsbronnen zelf weg te nemen (zie boven), niet door de regelaar.

## Niet gehaald, volgende kandidaten (uit de hapering-log van de na-run)

- `3d:vehicles` (10 tot 16 haperingen per route, 60 tot 460 ms per hapering) is nu de grootste bron, gevolgd door `3d:roads:reliëf`
  (`ReliefPatches.sync`, 100 tot 250 ms) en `3d:peds` (50 tot 100 ms).
- `tegelwerk add:x,y` van de tilestore: een enkel stuk van 25 tot 760 ms (a7: `tegelwerk add:1,0` 760 ms in een beeld).
- `gras: splitsing` telt cumulatief tot 5,9 s (51.969 knopen), verspreid over beelden in porties van 800 knopen (de vermelding is het totaal,
  geen enkel beeld); de a7-run had een los beeld van 5,6 s dat niet in de 40 vermeldingen van de log staat: oorzaak onbekend.
- `populate-pre` en `grassync` kwamen in deze runs niet als hapering boven (populate-pre 3 tot 55 ms in de top van enkele beelden); ze zijn
  niet aangeraakt.
- De gewone beeldtijd (hoofdthread 100 tot 270 ms per beeld in de na-run) is de kern: 982.000 driehoeken en de GPU (44 ms) liggen buiten
  dit werk. Een schone meting op een stille machine blijft nodig (`--stil=20`).
