# Visuele fideliteit bij optimale performance (13-12, golf3-f4)

Plan: [PLAN-13-12-golf3-f4-visuals.md](PLAN-13-12-golf3-f4-visuals.md). Stand en volgende stappen: [golf3-f4-visuals-STAND.md](golf3-f4-visuals-STAND.md).

## Uitkomst
Drie goedkope effecten, allemaal alleen weergave en lokaal per speler (geen netwerkbericht, geen voortgang):
dampkring (hoogtenevel en zonnegloed in de mistchunks, niet op Laag), wolkenschaduw (Middel en Hoog) en wind in de bomen (alle niveaus).
Uitzetters voor metingen: `?perfoff=atmo`, `?perfoff=wolkschaduw`, `?perfoff=boomwind`.

## Beeldscenes
`f4-atmo-ochtendmist-hoog`, `f4-atmo-lage-zon-hoog`, `f4-atmo-lage-zon-laag`, `f4-wolkschaduw-hoog`, `f4-wolkschaduw-laag`, `f4-boomwind-hoog` in `scripts/beeld/scenes.json`.

## Metingen (nog niet gedaan)
Budget 0,5 ms samen. Gepaard meten met de uitzetters, exclusief Electron.

| Effect | Niveau | ms zonder | ms met | Verschil |
|---|---|---|---|---|
| Dampkring | Hoog | nog niet gemeten | nog niet gemeten | |
| Wolkenschaduw | Hoog | nog niet gemeten | nog niet gemeten | |
| Boomwind | Hoog | nog niet gemeten | nog niet gemeten | |

## Meetscript (19-12)
`node scripts/perf/effecten_meting.mjs --plan` geeft de drie `ab.mjs`-commando's (aan naast uit, tegelijk, route a7, High); `--tabel --atmo=<f> --wolkschaduw=<f> --boomwind=<f>` zet de uitvoer om in deze tabelregels en oordeelt tegen 0,5 ms (exit 3 zolang iets ontbreekt). `window.__gdeEffecten()` (atmosphere3d.js) laat in de meetpagina zien welke effecten echt aan staan. Getest met `scripts/effecten_meting_test.mjs`. De meting zelf is nog niet gedraaid (exclusief Electron).

## Niet bekeken
Geen van de effecten is in beeld gezien; alleen de pure regels zijn getest.
