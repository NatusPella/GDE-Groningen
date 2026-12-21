# Renderkant voor stabiel 60 fps (21-12, #1759)

Squad C van de 60-fps-ronde (ADR 0095, [PERF-ANALYSE-21-12.md](PERF-ANALYSE-21-12.md)): wat de GPU- en renderkant versoberd is, en wat bewust niet. Spec:
[mechanica.md](../.specs-fire/standards/mechanica.md) ("Prestaties en kwaliteitsstanden"). Er zijn geen nieuwe metingen gedraaid; de winsten zijn schattingen uit het kostenmodel van Muse (#1759) en staan onder "nog niet bekeken" als beeldcheck.

## Gebouwd

### Verre gebouwen: Lambert op Midden en Laag

`game/js/farmaterial.js` (puur) legt per kwaliteit vast welk lichtmodel de verre gebouwen (`farlod.js`) gebruiken:

| Kwaliteit | Stand | Verre gebouwen |
| --- | --- | --- |
| `hoog` | Hoog en Ultra (de standaard) | MeshStandardMaterial, zoals altijd: beeldgelijk |
| `middel` | Midden, Steam Deck-profiel | MeshLambertMaterial, dezelfde gevelpatch |
| `laag` | Laag, profiel ingebouwde videokaart | MeshLambertMaterial, dezelfde gevelpatch |

- De gevelshader (plint, hooglichten, kroonlijst, ramen, nachtgloed, dither-overgang) is dezelfde patch; alleen het lichtmodel eronder wisselt.
- Lambert krijgt het omgevingslicht van de lucht (`scene.environment`) niet; `FAR_LAMBERT_LIFT` (1,12) tilt de kleur op als schatting daarvoor. De waarde is niet in beeld bepaald.
- De keuze wordt bij het bouwen van een tegel gemaakt (`t.cheap`). Wisselt de kwaliteit, dan bouwt `farlod.update` de tegels opnieuw binnen het gewone verre-budget. Het is dus geen governor-stap (een materiaalwissel hercompileert het programma).
- De verre grond (groen, pad, weg, water) was al Lambert; de verre laag heeft geen bomen.
- Test: `scripts/farmaterial_test.mjs` (keuze per stand, apparaatprofielen, gevelpatch, herbouw bij wissel).
- Verwachte winst: RTX overdag 0,05 tot 0,2 ms; Deck of iGPU 0,4 tot 1,8 ms, 's nachts meer (Muse, #1759).

### Post-keten: geen verandering nodig

Bloom is al standaard uit (instelling `bloom`, #1758) en bestaat alleen op niveau `hoog`. Op `laag` is de keten één MSAA-scenepass met uitvoer; op `middel` scenepass plus gradepass. Samenvoegen of weglaten van de gradepass op Midden zou korrel, vignet en kleurlook raken en is zonder beeldcheck niet beeldveilig; bloom op halve resolutie zou het Hoog-beeld veranderen zodra bloom aan staat. Beide blijven staan tot een beeldcheck.

## Bewust niet gebouwd (wacht op beeldcheck of meting)

- **Discard-vrije varianten van de verre grond** (`uLodInnerR`-discard): het effect schaalt met bedekte fragmenten maal shaderkost (Muse, #1759), de verre grond is al Lambert, en de discard is nodig zolang de detailgrond erboven ligt. Pas na een meting (W1).
- **Sky-dome met `depthTest` uit:** raakt de horizon (impostors, gaten achter de horizon); risico: zichtbare randen bij lage camera. Beeldcheck nodig.
- **Water-LOD:** een goedkopere watershader op afstand; risico: zichtbare naad waar `STREAM_WATER_R` en het vlakke water elkaar raken en andere reflectie. Beeldcheck nodig.
- **R11F_G11F_B10F voor de HDR-targets:** halveert het geheugen van de post-targets, maar vraagt een extensiecheck (`EXT_color_buffer_float`/`R11F`) en geeft banding in donkere verlopen, geen alfakanaal. Beeldcheck op banding nodig.
- **Schaduwcadans/cascades:** de governor heeft al `shadowStep` als knop (D); extra statische schaduwen of een tweede cascade zijn niet beeldneutraal en horen bij de governor-ronde.
- **Bundelen:** de verre laag, wegen en gebouwen lopen al via de multidraw-pool (`multidraw3d.js`, `sortObjects=false`); er ligt geen nieuwe data klaar die nog niet gebundeld is.

## Nog niet bekeken (beeldcheck)

1. Verre gebouwen op Midden en Laag: helderheid (`FAR_LAMBERT_LIFT`) tegen de detailgebouwen bij de dither-overgang op de detailring, overdag, schemering en nacht (nachtgloed van de ramen, `uNightGlow`).
2. Hetzelfde op Hoog: moet pixelgelijk zijn met vóór deze wijziging.
3. Wissel van kwaliteit tijdens het spelen: de verre tegels bouwen opnieuw; let op kort leeg beeld in de verte.
