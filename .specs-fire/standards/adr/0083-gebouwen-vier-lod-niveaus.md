# 0083 - Gebouwen vier LOD-niveaus in de verre laag, en minstens 3 niveaus per massale of zware modelsoort

- **Status:** voorgesteld (opdracht coördinator v0.77, #1460); de dither en de fps zijn nog niet in Electron bekeken
- **Datum:** 19-12-2026
- **Spec:** [mechanica.md](../mechanica.md), sectie "Prestaties en kwaliteitsstanden"; volgt [0079](0079-dertig-fps-op-de-mediane-steam-pc.md) (ondergrenzen) en [0081](0081-render-en-streamingbudget.md) (HLOD per blok, punt 7)
- **Code:** `game/js/workers/farmesh.js` (`buildingLevels`), `game/js/farlod.js`, `game/js/buildingfade.js` (`GLSL_FAR_LEVEL_*`, `farLevelShows`), `game/js/lodregistry.js` (`building`, `LOD_RULE`, `LOD_COVERAGE`, `LOD_EXCEPTIONS`), `game/js/lodkit3d.js`
- **Naslag:** [docs/LOD-GEBOUWEN.md](../../../docs/LOD-GEBOUWEN.md), [docs/LOD-DEKKING-19-12.md](../../../docs/LOD-DEKKING-19-12.md)
- **Nummer:** 0082 is bezet op een andere tak (terrein); de coördinator reserveert zo nodig opnieuw.

## Context

Een gebouw had twee niveaus: detail tot de detailring en één blok in de verre laag. De eigenaar vroeg waarom en wil 3 tot 4 niveaus
overal. De verre laag is per tegel van 320 m samengevoegd in één multidraw-pool; een tweede materiaal of programma per niveau zou de
draw calls verdubbelen.

## Besluit

1. **Vier niveaus**: N0 detail (ongewijzigd), N1 massa met dakvorm (zadel of schild over de kleinste doos), N2 blok, N3 HLOD per blok
   (gedeelde muren weg, een doos binnen 1 px, kleur half naar het blokgemiddelde). N1 en N3 alleen waar ze iets toevoegen.
2. **Alles in dezelfde buffers en hetzelfde materiaal**: elk hoekpunt draagt `lodLvl` = [eerste, laatste niveau]; de vertexshader
   klapt wat buiten zijn venster valt weg, de fragmentshader dithert in de band (Bayer 4x4, complementair, op het gebouwmiddelpunt).
   Een hoekpunt dat in N2 en N3 hetzelfde is, staat er één keer in.
3. **Grenzen in het register** (`LOD_KINDS.building`, `[170, 250, 600]`, band 20, meeschalend met `lodScale`, met `grensMin`); de eerste
   grens blijft de detailring van `viewdist.js` (ADR 0079).
4. **De werker bouwt N1 tot N3** (zelfde kernel `farTile`); `?perfoff=gebouwlod` geeft het oude pad.
5. **Regel**: elke massale soort en elk object boven ca. 300 driehoeken heeft minstens 3 niveaus; een klein object mag er één minder
   hebben als het met `weg` verdwijnt. Wat het niet haalt staat met S/M/L in `LOD_EXCEPTIONS`; die lijst mag alleen korter
   (`lod_audit_test`).
6. **Samen spelen:** alleen beeld, lokaal per speler; er gaat niets over het net.

## Afgewezen alternatieven

- **Een mesh per niveau met eigen materiaal** (`THREE.LOD` per tegel): drie keer de draw calls en programma's van de verre laag, en een
  harde wissel per tegel in plaats van per gebouw.
- **N1 met echte ramen en gevelreliëf**: de verre shader tekent al een raamraster op elke muur; geometrie voor ramen kost per gebouw
  meer dan het hele blok, voor iets wat voorbij 170 m onder een paar pixels valt.
- **Het dak van N0 hergebruiken voor N1**: N0 wordt op de hoofdthread gebouwd en alleen binnen de detailring; het dak los bouwen in de
  werker kost 6 driehoeken en geen hoofdthreadtijd.
- **N3 als convex omhulsel per blok**: zie ADR 0081 (vult straten en binnenplaatsen, te grote fout).
- **N3 als kopie van N2 zonder de gedeelde muren**: +49% geheugen werd dan +87%; de verborgen muren zijn nu quads van N2 die bij N2
  ophouden.
- **Een vierde niveau voor alle soorten verplicht**: voor kleine props wint een vierde niveau minder dan het kost; 3 is de regel, 4
  waar het telt (gebouwen, hero).

## Gevolgen

- Gemeten in node (`scripts/perf/gebouwlod_meet.mjs`): tot 600 m 0 tot 2% meer driehoeken (de daken), op 900 m 2 tot 7% minder; zelfde
  pools en draw calls; bouwtijd per tegel 2,4 -> 8,5 ms in de werker; buffers +49%.
- Nieuwe tests: `gebouwlod_test` (register, dither per pixel, HLOD, echte tegels, terugval), blok 5 van `lod_audit_test`;
  `shader_check` compileert de verre gebouwlaag.
- Nog open: Electron (fps, pop-in, zichtbaarheid van de dither, het geheugen in het spel); de uitzonderingen uit LOD-DEKKING afbouwen.
