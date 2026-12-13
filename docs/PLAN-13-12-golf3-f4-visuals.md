# Plan 13-12: golf3-f4-visuals (visuele fideliteit bij optimale performance)

Branch `golf3-f4-visuals` vanaf `integratie-0.73`. Uitkomst en metingen: [VISUEEL-AAA-13-12.md](VISUEEL-AAA-13-12.md).

## Wat er al staat (niet herdoen)

Kleurgrading en tonemapping per zonnestand (`daynight.js`, `lightcurve.js`, `worldgrade.js`, `postfx3d.js`), bloom op Hoog,
MSAA op elk niveau, natte straten met plassen en IBL (`terrain3d.js`), water met fresnel en wolkenspiegeling (`water3d.js`),
wolkenlucht (`cloudsky.js`), gebakken AO op de grond (`bakedao.js`), contactverloop op gevels, horizon-impostors
(`horizonplan.js`), dither-fades voor LOD en randen (`edgefade3d.js`, `lodkit3d.js`, `parkedfade.js`), wuivend gras (`grass.js`).

## Wat ontbrak, in volgorde van impact per kosten

1. **Dampkring**: de mist was alleen een lineaire muur aan de rand van de tekenafstand. Daarvoor geen enkel luchtperspectief, mist
   als wand in plaats van laag, geen gloed richting de lage zon. Oplossing: hoogtenevel (gesloten integraal, geen pass) en
   zonnegloed in de mistchunks van three, één gedeelde uniform. Alle niveaus; gloed niet op Laag.
2. **Wolkenschaduwen**: de wolken trekken over een vlakke provincie, maar het licht op het land was overal gelijk. Oplossing:
   de zon dimt onder een patroon dat met de wolken van de hemel meedrijft (zelfde drift, dekking en omloop), in de lichtchunk.
   Middel en Hoog.
3. **Wind in de bomen**: het gras wuift al, de bomen stonden stil. Oplossing: kroon en stam wuiven in de vertexshader met
   dezelfde vlaaggolf als het gras. Alle niveaus.
4. **Beeldregressie**: eigen scenes `f4-*` in `scripts/beeld/scenes.json` met `quality` en `zicht` per scene.

## Bewust niet gedaan

- **Verscherping (CAS)**: er is geen TAA; MSAA houdt het beeld scherp. Vier extra lezingen per pixel zonder zichtbare winst.
- **SSAO, contactschaduwen en zonnestralen in schermruimte**: vragen een dieptetextuur naast het MSAA-doel (three 0.160 vult die
  niet bij multisampling), dus een extra dieptepass over de hele scène. Dat past niet binnen 0,5 ms.
- **TAA of SMAA**: MSAA 4x staat er al op elk niveau en low-poly heeft vooral geometrieranden; geen winst voor de kosten.

## Afstemming met golf3-f3-perf (de kwaliteitsladder)

De drie effecten lezen het niveau uit `postfx.level` en hebben elk een tabel per niveau (`ATMO_LEVELS` in `atmosphere.js`,
`CLOUD_SHADOW.levels` in `cloudshadow.js`). Komt er een trede bij (bijvoorbeeld ultra), dan volstaat een regel in die tabellen;
een onbekend niveau valt terug op middel. Uitzetters voor metingen: `?perfoff=atmo`, `?perfoff=wolkschaduw`, `?perfoff=boomwind`.

## Samen spelen

Alle drie zijn alleen weergave, lokaal per speler, zonder netwerkbericht en zonder voortgang. De nevel en de wolkenschaduwen
volgen de klok en het weer van de wereld, die al gedeeld worden; de drift van de wolken en de fase van de wind zijn lokaal
(de hemel was dat al), dus een gast kan een wolkenschaduw op een andere plek zien dan de host. Dat is cosmetisch.
