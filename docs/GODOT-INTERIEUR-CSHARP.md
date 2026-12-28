# De interieurexport van JavaScript naar C#

Onderdeel van [GODOT-BAKE-ZONDER-JS.md](GODOT-BAKE-ZONDER-JS.md) (besluit eigenaar, 28-12: vóór 0.75.0 draait de
Godot-bake geen JavaScript uit `game/js` meer; [ADR 0112](../.specs-fire/standards/adr/0112-bake-zonder-javascript.md)).
`game/js` blijft staan.

## Wat er nu draait

`godot/scripts/bake_interiors.sh` start `Gde.Baker interiors <de ene wereld> <uit>` (`Interiors/InteriorBake.cs`);
Node is daarvoor niet meer nodig. Uitvoer in `data/wereld/interiors`:

| Bestand | Inhoud | Lezer |
|---|---|---|
| `<tegel>.gin` | per pand: soort, deur, ramen, alle verdiepingen met kamers, meubels en mensen (gzip) | `Gde.Simulation/Interiors/Baked.cs` |
| `shapes.bin` | elk meubel als dozen | idem |
| `halls.bin` | handgemaakte hallen (Forum, kerken, Groninger Museum) als driehoeken, plus de flat van Tammo en Tessa en het huis van Beppe | `Halls.cs` |

## Meting

De statische importgraaf vanaf de ingangen is 1.933 modules en 402.000 regels. Gemeten met V8-dekking (tellers
gewist na het importeren) op 67 tegels (3 uit de kern, elke 48e van de provincie) plus de hallen, draait er veel
minder: ongeveer 4.900 regels code voor de tegels en 3.300 voor de hallen, waarvan een groot deel alleen de wereld
inleest om de plek van Beppe te zoeken. Zeldzame soorten komen niet in de steekproef voor: wie een bestand overzet,
zet het hele pad van dat bestand over, niet alleen de regels die hier liepen.

Regels in de tabel: uitgevoerd / code in het bestand.

## Controle

De C#-kant wordt per onderdeel tegen Node gehouden, zonder de hele bake:

```bash
export GDE_VENDOR_CACHE=<desktop/vendor-cache>
node godot/tools/interior-bake/trace.mjs --world=<samengevoegde wereld> --tiles=<tegel,...> --out=.scr/trace.jsonl
dotnet run --project godot/tools/Gde.Baker -- interior-check .scr/trace.jsonl
```

`trace.jsonl` heeft per pand de invoer (rij, voordeur, plek), het complete plan van de JavaScript-planner en het
record (base64), en aan het eind alle meubelvormen. Daardoor kan elk pakket los: neem de uitvoer van de vorige stap uit de trace als invoer, vergelijk
de eigen uitvoer in `Interiors/Check.cs`. Gelijk betekent bitgelijk, geen marge (de vormen op de centimeter, zoals
in `shapes.bin`).

Gemeten op 28-12, 33 tegels met 2.946 panden (1.887 betreedbaar): alles gelijk voor de rekenkunde, deur en hal, het
plan tot aan de indeling, de hoge ramen van hallen, het kleine spul (drie detailniveaus), 37.616 vorm-id's van
begane grond en etage en 7.530 vormen. Ook gelijk voor alle 2.946 panden: de plek van het pand, en het winkeltype en punt
dat de gevel opvraagt. De indeling zelf komt daarbij nog uit de trace.

Regels voor wie overzet (`godot/tools/Gde.Baker/Interiors/`):

- `Math.sin`, `cos`, `atan`, `atan2`: `Fdlibm` (de C-bibliotheek wijkt in de laatste bit af, en `hash2` maakt daar
  een andere kamer van). `Math.round` en `hypot`: `Js`. `exp`, `log`, `pow` met een gebroken macht staan nog niet in
  `Fdlibm`; voeg ze daar toe als een pakket ze nodig heeft.
- `mulberry32`: `Mulberry32`. De volgorde van trekkingen is deel van de uitvoer, ook in takken die niets plaatsen.
- Getallen in een sleutel of naam: `Js.Num`.
- `Array.sort` is stabiel: gebruik `OrderBy`, nooit `List.Sort`. `for...of` over een `Map` of object is de volgorde
  van invoegen.
- `||` op getallen ziet 0 en NaN als leeg, `??` alleen `null` en `undefined`.

## Pakketten

| Nr | Pakket | Bron (regels) | Hangt af van | Stand |
|---|---|---|---|---|
| P0 | Fundament: rekenkunde, generator, invoertypen, recordschrijver, trace en controle | `rng.js`, `format.mjs` | - | gedaan |
| P1 | Hal en deurframe, gemaakte voordeur | `interiorframe.js` (107/133) | P0 | gedaan: `Hall.cs` |
| P2 | Soort, naam, teksten, seed, plafond, profiel, trap: het plan tot aan de indeling | `interiorkinds.js`, `interiorplaces.js`, `interiorprofile.js`, `interiorrules.js`, `makeStairs` uit `interiorupper.js` | P1 | gedaan: `Kinds.cs`, `Places.cs`, `Planner.cs` |
| P3 | Plekken: faciliteiten en winkels bij een pand | `facilities.js` (`initFacilities`, `initShopPlaces`), `shopspots.js`, `interiorspots.js`, `shopbind.js` | P2 | gedaan: `Spots.cs` (soort en plek; namen gebruikt de export niet), ook `shopTypeFor` en `placePointFor` voor P4 |
| P4 | Voordeur en ramen uit de gevel (`b.entrance`) | `models3d_buildings.js` (977/1555, alleen wat de deur en de ramen beslist), `facadefront.js`, `buildingprofile.js`, `roofwings.js`, `buildingcap.js`, `worldpalette.js`, `gevelextras.js`, `churchplan.js` (`churchEntrance`), `landmarks/heroregistry.js` (heeft het pand een eigen model) | P3 | gedaan (`FacadeDoor.cs`), op een na: of een pand een eigen model heeft (landmarks, hero-registers) is niet geport en komt als invoer binnen. De JavaScript-bake draait de gevelbouwer zonder kaart en zonder top 5000 (geen buurpanden, geen straatkant); de port doet hetzelfde |
| P5 | Indeling van de begane grond | `interiorlayout.js` (795/1142), `interiorgeom.js`, `interiorlook.js`, `winkelkit.js` (tabellen) | P2 | gedaan |
| P6 | Vrije zones en herstel | `interioraudit.js` (157/205) | P5 | gedaan |
| P7 | Kamers en grote hallen | `interiorrooms.js`, `interiorroomfill.js`, `interiorfill.js` | P5 | gedaan |
| P8 | Verdieping, flat, appartementen, hotelkamers | `interiorupper.js`, `interiorflat.js` | P5, P6, P7 | gedaan |
| P9 | Meubels als dozen en het kleine spul | `interiorbuild3d.js` (`DRAW`, `shade`), `interiordressing.js` | P0 (losse functies per meubeltype) | gedaan: `Dressing.cs`, `Shapes.cs`. De vormen van hogere verdiepingen en hallen vallen onder de controle van P10 |
| P10 | Record en tegellus: opdracht `Gde.Baker interiors <wereld> <uit>` | `building.mjs`, `bake.mjs`, `models3d_buildings.js` en de registers van `landmarks/` (heeft het pand een eigen model) | P3 tot P9 | gedaan: `InteriorBake.cs`, `Record.cs`, `OwnModel.cs` met `own_models.json`. Gelijk aan Node op alle tegels (zie hieronder) |
| P11 | Hallen en museum | `interieurplan.js`, `interieur3d.js`, `halldetail.mjs`, `museumplan.js`, `museum3d.js`, `GeoBuilder` uit `pixelart3d.js`, `halls.mjs` | P0 (verder los) | gedaan: `Halls/`. Controle: `halls.bin` van Node, byte voor byte |
| P12 | De flat van Tammo en Tessa | `home.js` (`getHome`), `home3d.js` (`buildHomeExterior3D`), `places.mjs` | P11 (meshschrijver) | gedaan: `Halls/Home.cs`; gelijk aan Node |
| P13 | Het huis van Beppe | `beppe_garden.js` (`ensureSite` en de vier bouwers), dat de tegels, hoogte en het wegennet leest | P11 | gedaan: `Halls/Beppe*.cs`, `Ground.cs`, `Regions.cs`; `halls.bin` is in zijn geheel byte voor byte gelijk |

De hele bake is op 28-12 tegen `bake.mjs` gehouden op de provinciewereld: alle 3018 tegels (297.237 records) zijn
uitgepakt byte voor byte gelijk, net als `shapes.bin` (784.844 vormen), `halls.bin` en de tellers in `counts.json`. De
C#-bake doet daar ongeveer anderhalve minuut over, Node met twee processen achtenhalve.

De tabellen van de herkenningspunten staan als `Interiors/own_models.json` in git. Na een wijziging in de registers van
`game/js/landmarks`: `GDE_VENDOR_CACHE=<vendor-cache> node godot/tools/interior-bake/own-models.mjs`. De regels zelf
(namen, winkelpleinen, bouwpakketten) staan in `OwnModel.cs`.

Nog niet gedaan: `bake.mjs`, `building.mjs`, `format.mjs`, `halls.mjs`, `halldetail.mjs`, `places.mjs`, `halls-ref.mjs`
en `trace.mjs` met `interior-check` staan er nog, om tegen Node te kunnen vergelijken. Ze gaan weg zodra de C#-bake de
bron is en de JavaScript-kant niet meer hoeft te tellen.

## Opgemerkt

- `places.mjs` vangt een mislukte Beppe op en bakt door (`beppe not baked`); in C# is dat een fout.
- `halls.bin` op zichzelf: `dotnet run --project tools/Gde.Baker -- halls <de ene wereld> <uit> [halls.bin van Node]`; die laatste komt uit `tools/interior-bake/halls-ref.mjs` en het verschil geeft exitcode 1.
- De plek van Beppe (`Ground.cs`) leest alleen wat de keuze nodig heeft. Niet overgezet: de terugval op het wereldeinde, `dropNeedlessDeck`, `bridge_fixes.json`, de reparatie van strikken in sloten, dubbele meren en verkeerd geplaatste gebouwen. Met de huidige wereld is de uitkomst gelijk; wijkt ze na een nieuwe wereld af, dan hier zoeken.
- De JavaScript-bake is traag: 67 tegels duren met één proces ongeveer 100 seconden.
- **Fout in het spel, nog niet aangepast:** de interieurexport laat de gevelbouwer zonder kaart en zonder top 5000
  lopen (in JavaScript en in de port: geen mandelige muren, geen straatkant, geen typologie). De getekende gevel in
  Godot (`Facades.cs`) gebruikt die wel. De voordeur en de ramen van een interieur kunnen dus afwijken van de gevel die
  de speler ziet. Uit de code afgeleid, niet in beeld bekeken en niet geteld. De oplossing is de voordeur van de gevel
  aan de interieurbake te geven; dan is de uitvoer niet meer gelijk aan die van Node.
