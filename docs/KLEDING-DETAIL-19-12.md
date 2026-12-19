# Kleding met meer detail en herkenbare outfits (19-12)

Issue: zie het issue "Kleding: herkenbare outfits (supporter, politie, hulpdiensten, beroepen) en meer detail"; epic #1151 en #1460. Spec: [.specs-fire/standards/wereld.md](../.specs-fire/standards/wereld.md). Galerij voor de beeldcontrole: [kleding-galerij.html](kleding-galerij.html) (gegenereerd met `node scripts/kleding_galerij.mjs`).
**Niets hiervan is in Electron of in het echte spel bekeken.** Alleen pure tests, de modulaire bouw in node en een platte patroonkaart.

| Module | Rol |
|---|---|
| `outfitatlas.js` | De patroonatlas: 8 x 8 vakken van 32 x 16 texels met kleurkanalen (a tot d) en reflectie; strepen, ruit, blokken, banden, zak, knopen, kraag, schort, das, wapen van De Stadjers, algemene ster, kruis, bandprints en het woord POLITIE. |
| `outfitdefs.js` | De nieuwe stukken (24, achteraan de catalogus), de looks en de rolpools met vaste kleuren. Zonder imports. |
| `outfitdetail.js` | Per stuk de onderdelen (decal uit de atlas, doos, hoofdring, armring), de vlakken op de romp, de begroting, de patroonkaart, de histogrammen en de herkenbaarheidsdefinitie van de 19 outfits. |
| `modularwear.js` | Kledingdeel `outfitdetail` op de modulaire mens: de vlakken zitten in de geometrie van het ene lijf-mesh (nul extra drawcalls, nul extra materialen). |
| `models3d_outfitdetail.js` | Alleen voor het eigen model op verzoek (`opts.detail`): hoogstens vier meshes met één gedeeld materiaal. |
| `outfitrol.js` | `outfitVoorRol(rol, seed)` en `supportersVoorWedstrijd(seed, n)`: de kledingkeuze voor NPC's en de wedstrijddag. |
| `torsoshape.js` | De vorm van de romp als pure ringen, gedeeld met het eigen model. |

Prestatie: figuurbudget 900 driehoeken dichtbij en 420 op afstand (gemeten 30 tot 350), niveau 0 voor de menigte (`a.vary`), niveau 1 voor de speler en verhaalfiguren. Geen merken of echte clubs: De Stadjers is verzonnen, het politie-uiterlijk is algemeen.
Wedstrijddag: `pedRole(seed, { matchday: 0..1 })` voegt supporters toe; de scène die wedstrijddagen bouwt (branch v077-x-leven) kan `supportersVoorWedstrijd` of `outfitVoorRol('supporter', zaad)` aanroepen.
Nog open: beeldcontrole van maat en plaats op de modulaire rigs (de hoogte van het eigen model is lineair naar de rig geschaald), een motor- en fietsagent in de wereld, Gronings-vrije teksten en de bandnamen (de prints hebben geen naam, alleen een symbool).
