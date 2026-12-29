# 0116 - De modelbouwers van herkenningspunten en regio-kits worden in C# herschreven

- **Status:** geaccepteerd (eigenaar, 28-12)
- **Datum:** 2026-12-28
- **Spec:** `godot/tools/Gde.Baker/Models`, `godot/tools/Gde.Baker/hero_export.mjs`
- **Gerelateerd:** vervangt de afwijzing "alle modelbouwers in C# overdoen" uit [0118](0118-herkenningspunten-bevroren.md)

## Context

[0118](0118-herkenningspunten-bevroren.md) bevroor de modellen als gegevens. Zonder `game/js` kan een model dan niet
meer veranderen. De eigenaar heeft besloten dat de bouwers in C# herschreven worden.

## Besluit

- De bouwers staan in `Gde.Baker/Models`, op een eigen port van de primitieven (`GeoBuilder`, `HeroBuilder`, de
  three.js-vormen) met de wiskunde van V8 (`Jm`, fdlibm).
- Overgang per sleutel: `hero_export.mjs --inputs` legt per model vast wat de bouwer kreeg
  (`godot/data-src/landmarks/inputs.json.gz`). Heeft een sleutel een C#-bouwer, dan bouwt de bake het model uit die
  invoer; anders komt het uit `landmarks.bin`.
- Een sleutel wordt alleen geregistreerd als `Gde.Baker models` voor al zijn modellen dezelfde driehoeken geeft als het
  bevroren bestand (volgorde gelijk, posities binnen 0,1 mm, kleuren gelijk).
- Plaatsingen, vervangen panden en de lijst van vijfduizend blijven gegevens uit `landmarks.bin`.

## Afgewezen

- Bevroren houden (0118): door de eigenaar afgewezen.
- Alles in een keer omschakelen: de bake zou pas na de laatste bouwer weer werken.
- Vergelijken op beeld in plaats van op driehoeken: niet automatisch te bewijzen.

## Gevolgen

- `landmarks.bin` blijft tot de laatste sleutel over is; `inputs.json.gz` blijft daarna als invoer van de bouwers.
- Zolang `game/js` de bron is, moet een wijziging aan een geporteerd model in beide talen.
- De indeling in pakketten staat in [docs/GODOT-MODELLEN-CSHARP.md](../../../docs/GODOT-MODELLEN-CSHARP.md).
