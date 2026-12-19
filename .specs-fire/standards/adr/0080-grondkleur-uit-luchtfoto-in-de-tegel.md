# 0080 - Grondkleur uit de luchtfoto als gemiddelden in de tegel, verharding uit de BGT

- **Status:** voorgesteld
- **Datum:** 2026-12-19
- **Spec:** `.specs-fire/standards/wereld.md` (grond); `docs/GROND-REALISME.md`, `docs/DATA-BRONNEN.md`
- **Issue:** #1168, #1460

## Context

De eigenaar vroeg of de wereld meer op de echte kaart en 3D-data kan steunen. De grond had een procedurele kleur (klinkers in de stad,
`countryAlbedo` op het land, een vaste groentint op grasvlakken) en het wegdek werd per weg met een hash van de plek gekozen. De open
luchtfoto van PDOK (Beeldmateriaal Nederland, CC BY 4.0) en de BGT (CC0) kennen de echte kleur van een veld en de echte verharding van
een weg. Eis: geen extra texturen of draw calls, de tegel compact, geen foto in het spel (personen, kentekens), deterministisch voor
Samen spelen, en de eerste start van de webversie mag niet groeien.

## Besluit

- De luchtfoto is ontwikkelingsdata: `scripts/world/aerialphoto.mjs` haalt laag `2025_ortho25` (vaste jaargang) op 1 m per pixel per
  tegel op, buiten git. Het spel haalt niets op.
- Per tegel 125 x 125 cellen van 8 m: het gefilterde gemiddelde van de grond (zonder gebouwen, wegen, water, boomkruinen, schaduw en
  wolken), een landbedekkingsklasse (OSM-landbedekking, anders de kleur), een zomercorrectie, dan een palet van hooguit 32 kleuren
  met één byte per cel: BLOB `gk1` (`game/js/groundcolor.js`), ~5 kB per tegel na de compressie van het pakket.
- In het spel gaat de kleur in de bestaande texture van het gebakken licht (`bakedao.js`, `RGBAFormat`: r licht, g, b, a kleur) en
  mengt de terreinshader en de grasvlakshader hem over hun procedurele kleur (`gcApply`, 72%); fijne variatie blijft erboven.
- De verharding per weg komt uit de BGT-wegdelen (`fysiek_voorkomen`, en `plus-fysiekVoorkomen` voor rode of grijze klinkers) onder
  de as, als veld `srf` in de wegrij. De BGT komt in bulk per blok van 5 km uit de downloaddienst van PDOK (`bgt_bulk.mjs`); hij
  bepaalt ook de klasse van de grondkleur (boven OSM) en levert hekken als gemapte FURNITURE-rijen.
- Een stap na de tegelbouw (`groundcolor_bake.mjs`, in de stage), met een cache. Standaard alleen de provincietegels (die streamen);
  de gepinde stadstegels alleen met `GDE_GROUNDCOLOR_CITY=1`.

## Afgewezen

- **De luchtfoto als textuur over de grond.** Herkenbare auto's en mensen, megabytes per tegel, een extra texture en mipmaps; tegen
  constitutie 4 en de eis van compacte tegels.
- **RGB565 per cel zonder palet.** 31 kB ruw per tegel en slechter te comprimeren dan palet plus index (gemeten: 48 kleuren 8,5 kB,
  32 kleuren met egalisatie 6,2 kB, 16 kleuren 5,8 kB per tegel); 32 is de afweging tussen getrouwheid en grootte.
- **Een eigen texture voor de grondkleur.** Een extra sampler en upload; het venster van het gebakken licht heeft dezelfde maat en
  dezelfde levenscyclus per tegel.
- **De verharding uit de luchtfoto.** Gemeten op de 58 stadstegels: asfalt en klinkers hebben op 1 m dezelfde helderheid (p50 147),
  rode fietspaden zijn nauwelijks rood (r - g ~ -2). Een fotoregel zou meer fout dan goed doen.
- **De BGT per tegel uit de OGC-API.** ~24 s per 1000 wegdelen; de provincie zou dagen kosten. De downloaddienst doet een blok van
  25 km² in ~1 min.
- **De stadstegels standaard mee.** ~0,4 MB extra bij de eerste start (ook web); de eigenaar stond groei toe, maar alleen streamend.

## Gevolgen

- De wereld groeit met ~15 MB (~22%) als de hele provincie een foto heeft; het venster in het geheugen van 262 kB naar 1 MB, en bij
  elke tegelwissel gaat 1 MB naar de GPU in plaats van 262 kB.
- Constitutie 4: alleen gemiddelden per 64 m² en een klasse; vermelding in de aftiteling (`credits.js`).
- Samen spelen: dezelfde tegel geeft elke speler dezelfde grond; geen netwerkverkeer.
