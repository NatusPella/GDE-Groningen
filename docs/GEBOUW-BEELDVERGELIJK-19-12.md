# Goedkope beeldvergelijking van custom gebouwen (19-12)

Opdracht (eigenaar, 19-12): voor elk custom gebouw een goedkope beeldvergelijking met een foto van internet of met straatbeelddata. Dit is een **ontwikkeltool**: het spel haalt niets op (constitution 4, ADR 0039 en 0041). Alles draait in node, zonder GPU, op lage resolutie (256 px breed).

## Gebruik

```
node scripts/world/gebouw_beeldvergelijk.mjs --gebouw=alle [--bron=mapillary|commons|beide] [--max=4] [--uit=<map>] [--alleen-nieuw] [--droog] [--kijk]
```

- `--gebouw`: een slug (`martinitoren`), een naam, `alle`, of een soort: `heroes`, `kerken` (steekproef van 27), `kits` (100 andere provinciekits).
- `--alleen-nieuw`: sla gebouwen over waarvan het model (hash van de driehoeken) niet veranderd is en die al een score hebben. **De merge-agent draait na de merge: `node scripts/world/gebouw_beeldvergelijk.mjs --gebouw=alle --alleen-nieuw`.** Nieuwe heroes van andere agents komen vanzelf mee zodra ze in `HERO_FOOTPRINTS` en het register staan (`scripts/lib/gebouw_bronnen.mjs`).
- `--droog`: zonder netwerk, met een synthetische referentie (het model zelf); voor de test. `--kijk`: per beeld een PNG (foto | render) naar `--uit`, buiten git.
- Uitvoer: `data/cache/gebouwvergelijk/score.json` (buiten git), `docs/gebouw-beeldvergelijk.html` (zonder foto's: score per metriek, kleurblokjes foto tegen model, SVG van het ritme en de bovenrand, bron en aantal beelden, status ok / verdacht / geen beeld gevonden, feedbackknoppen met een knop "Kopieer mijn feedback") en `docs/gebouw-beeldvergelijk-samenvatting.json`.

## Stappen en metrieken

1. **Referentiebeelden** (`scripts/lib/beeld_bronnen.mjs`): Mapillary (kleine bbox, alleen beelden die naar het gebouw kijken, per kant het beste, hooguit 4, `thumb_1024_url`; token uitsluitend via `scripts/lib/mapillary_token.mjs`) en Wikimedia Commons (categorie van het gebouw, of geotag-zoekopdracht; alleen CC0, CC BY, CC BY-SA; uploader-handle en licentie in het logboek buiten git, nooit een echte naam). Cache onder `data/cache/gebouwvergelijk/<gebouw>/`: een herhaalde run haalt niets opnieuw op. Rustige aanroepen (hooguit 2 per seconde, backoff bij 429).
2. **Modelbeeld** (`scripts/lib/model_render.mjs`): softwarerenderer met z-buffer en vlakke belichting, camera op de plek en in de kijkrichting van het Mapillary-beeld (65 graden, ooghoogte 2 m); voor Commons-foto's de beste van acht hoofdkanten. De JPEG's worden met een eigen decoder gelezen (`scripts/lib/jpeg_decode.mjs`, baseline en progressief).
3. **Metrieken** (`scripts/lib/beeld_metrics.mjs`, zuiver en deterministisch): kleurpalet (k-means in Lab, Delta-E), ritme (kolomprofiel, autocorrelatie: aantal traveeen, kruiscorrelatie met schuif), bovenrand (luchtmasker met uitgroeien vanaf de bovenrand, profiel met schuif), dak tegen gevel. Gewichten palet 0,30, ritme 0,20, rand 0,35, dak 0,15; verdacht bij totaal onder 0,45 of twee categorieen onder hun drempel.
4. **Budget**: ca. 4 tot 12 s per gebouw inclusief netwerk, alles op 256 px.

## Wat de score wel en niet zegt

Een lage score is een reden om het gebouw zelf te bekijken, geen oordeel. De drempels zijn niet gekalibreerd op een grote set: de kleurverschillen door zon en schaduw, de afwijking van 10 tot 20 graden in de kijkrichting van Mapillary, bomen, mensen en auto's voor de gevel en de ontbrekende textuur in de render geven veel ruis. In de eerste runs lagen bijna alle scores tussen 0,4 en 0,65; de handmatige beoordeling (docs/HERO-VERGELIJK-19-12.md) vond de echte fouten (kleur, kroon, aantal zuilen) vooral via de Commons-foto's en niet via de score. Voor de kerken in dorpen is het bruikbare beeld zeldzaam (ca. de helft toont de kerk niet).

## Test

`node scripts/gebouw_beeldvergelijk_test.mjs`: paletten, ritme-detectie op een gegenereerde gevel (6, 8 en 12 traveeen), bovenrandprofiel met schuif, scoreberekening, de renderer (richting, hoek, afsnijden), de keuze van Mapillary-beelden, de licentiefilter, determinisme; zonder netwerk en zonder foto's.

## Eerste volledige run (19-12, 146 gebouwen: 19 heroes, 27 kerken, 100 kits)

Status: 43 ok, 72 verdacht, 20 geen beeld gevonden (zie de log hierboven voor de eerste runs; per gebouw in docs/gebouw-beeldvergelijk.html). Alleen de heroes en de kerken van de steekproef zijn daarna door mij bekeken en hersteld (docs/HERO-VERGELIJK-19-12.md, docs/KERKEN-VERGELIJK.md); de verdachte kits (molens, borgen, boerderijen, torens) zijn **niet** visueel beoordeeld: dat is de volgende ronde.
