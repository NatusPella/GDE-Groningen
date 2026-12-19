# Grond en kaartdetail uit echte kaart- en 3D-data (#1168, #1460)

Vraag van de eigenaar: "kunnen we ook meer baseren op de echte kaart / 3D-data?" Dit document is de naslag voor de grond: de kleur
uit de luchtfoto, het detail uit BGT/Top10NL en het AHN-reliëf. Bronnen en licenties: [DATA-BRONNEN.md](DATA-BRONNEN.md).

## 1. Luchtfoto als ontwikkelingsdata

- Script: `scripts/world/luchtfoto.mjs` (ophalen met `--fetch`, lezen met `luchtfotoPixels(bbox)` en `polygonMedianRgb(pts)`),
  JPEG-lezer `scripts/lib/jpeg_baseline.mjs` (de repo heeft geen beeldbibliotheek), test `scripts/luchtfoto_test.mjs`.
- Laag `2025_ortho25`, 1 m per pixel, één JPEG per spelegel van 1 km: `<dir>/2025_ortho25/1m/<sleutel>.jpg`,
  `<dir>` = `$GDE_LUCHTFOTO_DIR` of `data/cache/luchtfoto` (gitignored).
- De gebouwbouw (dakkleur per pand, branch v077-g-realisme) leest dezelfde cache; zet `GDE_LUCHTFOTO_DIR` op één gedeelde map
  zodat niemand twee keer downloadt.
