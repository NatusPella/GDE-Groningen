# F4m: overgang naar een binnenset doorgespeeld, en stabiele beelden

Squad F4m, branch `fase4-doorspeel`, onder #1460. Vervolg op F4c (fade, set klaar achter het zwart, kamercamera, houdplek), dat alleen met een losse probe was gezien.

## Taak 1: drie binnensets echt doorgespeeld met de spelbot

Gereedschap: `scripts/qa/binnenset_doorspeel.mjs` (driver, met `--only`, `--skip-stages`, `--regen`) en `scripts/qa/binnenset_doorspeel.page.js` (meetlaag voor de bot). Per set meet het: dekking van het zwart als de set verschijnt, duur van het zwart, grootste camerasprong, traagste beeld, of de kamercamera loopt, of de speler op de houdplek blijft, of de set in een echt gebouw staat (`tileplace.buildingAt`), en of de stap afloopt. Keuring in `keurSets` (grenzen in `GRENS`).

Gespeeld: M03 (Loket in de stadshal), M18 (serverkamer) en M20 (kruitkelder, Bourtange).

| run | wat | uitkomst |
|---|---|---|
| ds1 | vóór de fixes | loket-1 verscheen bij 0 % zwart (koude hal, 1,9 s hapering); regen viel binnen in kruitkelder en hal; fierljeppaneel bleef over de kruitkelder staan; Loket-camera stond achter een tussenmuur; serverkamer zonder kamercamera |
| ds2 | fade, regen, tikspel | loket-1 nu bij 100 % zwart; paneel weg; droog weer, regen niet te zien |
| ds3 | met `--regen` (werkte nog niet) | M20 tweede deur: set 135 m van het doel, 342 s vast tot de doel-cheat (softlock) |
| ds4 | alle fixes, `--regen` aan | **5 van 5 sets goed**: neer bij 100 % zwart, zwart 188-554 ms, sprong ≤ 0,71, houdplek 0 m, kamercamera aan, geen regen binnen, M20-deuren lopen af zonder cheat |

Gerepareerd (met test):
- Fade wacht op echt zwart, ook als het eerste beeld na de duik lang hapert (`stagesets.js`, `setFadeStep`; `binnenset_overgang_test`).
- Regen valt niet meer binnen een kamer (`weather.js`, `applyInteriorCut` op het regenmateriaal).
- Een overgeslagen tikspel sluit zijn paneel voor de volgende stap (`missions.js`, `nextStage`).
- Hallcamera schuift naar de houdplek als er een tussenmuur tussen zit (`realsets.js`, `hallCameraPose`; `realsets_test`).
- Wachtstap in een kamer loopt altijd af: ligt de houdplek buiten de straal van het doel, dan is de kamer het doel (`binnenset.js`, `kamerDoel`; `binnenset_doorspeel_test`).

Beelden: `voor-*.jpg` (ds1), `na-*.jpg` (ds3/ds4), `open-serverkamer-volgcamera.jpg`.

Open (nog niet gerepareerd):
- Serverkamer (M18) heeft geen kamercamera (`hold: null`, bewust); de volgcamera kijkt door de rekken. 5 van 66 voetpuntjes van die zelfgemaakte set vallen in het echte gebouw; zelfgemaakte sets hebben geen gebouwcheck.
- Koude stadshal: vóór de duik nog een hapering van ca. 1,9 s, omdat `prepareStageSet` de kit voorbereidt en niet de echte hal. Het zwart dekt het nu wel af.
- Loket: de hallcamera kijkt door een deuropening in de tussenmuur; de straal naar de speler raakt soms een wachtende of het interieur (loket-2 op 1,1 m). Speelbaar, niet mooi.
- Kruitkelder-5 in ds3: de speler dreef laat in de stap ca. 3 m van de houdplek; in ds4 niet meer gezien, oorzaak niet vastgesteld.
- In de duik liep de speler in ds4 nog 0,95-1,81 m (melding, geen fout).

## Taak 2: beeldregressie akker en kaart

Squad F4f (branch `fase4-camerapunten`, commits 929f28c26 en 32b5f9132 plus een niet-gecommitte strenge drempel voor de akker) had dezelfde bestanden al aangepast: de kaart met een vast verhaaldoel (`verhaalTot` M01) en de akker die wacht tot het 3D-veld er is, streng op 0,95 / 5 %. Hun twee runs na elkaar (cp12 en cp16): akker SSIM 1,0 en 0,9968, kaart 0,9984 en 0,9983, beide binnen de strenge drempel. F4m heeft dit niet nog eens gebouwd om een conflict te voorkomen; de coördinator moet F4f mergen (en hun strenge akkerdrempel laten committen).

## Samen spelen

De overgang, de kamercamera en `kamerDoel` zijn lokaal bij wie de missie speelt; een gast ziet de set niet (zoals in F4c). Voorgestelde regel voor docs/COOP-GAST.md: "Binnenset-houdstap: de kamer is het doel als de houdplek buiten de straal ligt (kamerDoel); lokaal bij wie de missie speelt."

## Tests

`binnenset_doorspeel_test` (28), `binnenset_overgang_test` (57), `realsets_test` (211), `stagesets_test` (63), `binnenset_test` (148), `binnenmissies_test` (95), `binnensets_cine_test` (134), `interior_isolation_test` (83), plus import-cycli, akte-, binnenwanden-, coopmissie-, stagetiming-, qte- en weertests.
