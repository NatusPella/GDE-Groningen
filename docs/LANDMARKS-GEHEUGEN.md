# Hero-landmarks: het geheugen (bouwcache, regels en rekenmodel)

Besluit: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md) (met de aanvulling "Geheugen"). Toets: `node scripts/hero_geheugen_test.mjs`; de modellen van deze branch: `scripts/landmarks_hero_test.mjs` en `scripts/scenebudget_test.mjs`. Code: `game/js/landmarks/herolod.js` (de regels, puur) en `herolayer3d.js` (de bouwcache).

## Het getal dat telt

De ruwe som van alle modellen telt niet: hij groeit met elk model en gaat nooit tegelijk in het geheugen. Bij 26 modellen in deze branch is hij 55 MB, bij 709 modellen op hun zwaarst 3,5 GB. Wat telt is het **residente deel van de heroes**: de geometrie die op één moment in het geheugen staat. Budget: **40 MB** (zwakke pc's), ook met alle branches samen (17 + stad 2 + steden + provincie + stad 3 + erfgoed + stations = 709 modellen).
Een eerdere versie van dit besluit verhoogde de som naar 96 MB; dat is teruggedraaid: een som van modellen is geen budget.

## De bouwcache: regels

| Wat | Regel | Waar |
|---|---|---|
| Niveau 0 (hero) | hooguit 3 getoond (`MAX_HERO0`) en hooguit 4 resident (`MAX_RESIDENT0`, `evictHero0`); gebouwd binnen 1,5 x de heroafstand, losgelaten voorbij 2,2 x; het totaal getoonde driehoeken <= 250.000 (`allowHero0`) | `herolod.js` |
| Niveau 1 (massa) | de dichtstbijzijnde 20 binnen 1,5 km krijgen er een (`MAX_HERO1`, `nearestHero1`); een gebouwde blijft zolang de instantie tot de dichtstbijzijnde 24 hoort (`HERO1_KEEP`, hysterese), anders gaat hij los (`_drop(1)`); wie er geen heeft, toont het verre niveau | `herolod.js`, `herolayer3d.js` |
| Niveau 2 (silhouet) | de oude vorm (ca. 800 driehoeken, alleen waar die bestond: een tiental); wordt met het gebouw gemaakt; in het rekenmodel hooguit 64 (`MAX_SIL`) | `landmarks3d.js` |
| Niveau 3 (ver) | een blok met een spits, 12 tot 100 driehoeken per model, gedeeld per model en maat; wordt met het gebouw gemaakt | `herolayer3d.js` |
| Delen | geometrie is gedeeld per model en maat (twee Euroborg-maten voor vier tribunes) met een telling; wat niemand meer vasthoudt gaat na 3 s weg (`sweepGeo`) | `herolayer3d.js` |
| Bouwen | in plakken van 8 ms (`herobuild.js`), de nabijste eerst | `herobuild.js` |

Een nadeel dat bewust is: staan er meer dan 20 heroes binnen 1,5 km, dan tonen de verste daarvan het verre niveau (een blok onder 200 driehoeken) in plaats van de massa. De heroes die het dichtst bij zijn winnen.

### Een fout die het rekenmodel vond

`allowHero0` rekende het massaniveau van **alle** geladen heroes mee in het driehoekenbudget van 250.000, ook de heroes kilometers verderop. Met 709 modellen is dat 2,5 miljoen driehoeken: dan mag **geen enkele** hero op niveau 0. Nu telt alleen wat binnen het massaniveau (400 m + hysterese) in beeld is. Dit was met 17 modellen onzichtbaar en zou na de samenvoeging van alle branches elk heroniveau 0 hebben uitgezet.

## Rekenmodel (worst case)

`bytes = (som van de 4 grootste niveau-0 + som van de 20 grootste niveau-1 + silhouetten x 800 + modellen x 60) x 78`; 78 byte per driehoek (GeoBuilder: positie f32 x 3, uv f32 x 2, kleur u8 x 3, normaal i8 x 3, per hoekpunt).

| Scenario | Resident |
|---|---|
| Absolute bovengrens: 4 x 60.000 + 20 x 6.500 + 64 silhouetten + 709 verre niveaus | 34,5 MB |
| Simulatie, kwaliteit Midden (heroafstand 80 m x bereik), 709 modellen met willekeurige maten (niveau 0: 15.000 tot 60.000, niveau 1: 1.000 tot 6.500), een dichte kern van 1,2 km, een rit van 6 km | 25,3 MB (4 x niveau 0, 22 x niveau 1, 58 silhouetten) |
| Idem Hoog (160 m) | 27,1 MB |
| Idem Ultra (180 m) | 27,1 MB |
| De 26 modellen van deze branch (gemeten), alle op hun zwaarst | 21,4 MB; ruwe som 55 MB |

De simulatie gebruikt de echte functies (`allowHero0`, `evictHero0`, `nearestHero1`); de wereld is parametrisch.

## Wat de samenvoeg-agent moet meten

De groepen van de andere branches zijn een **schatting** (aantallen uit hun docs: stad 2 212, steden 224, provincie 90; erfgoed 100 en stations 60 zijn een aanname; maten: de grenzen van ADR 0077). Na de samenvoeging:
1. `HERO_ENTRIES` bevat alle modellen: draai `scripts/landmarks_hero_test.mjs` (het residente slechtste geval over alle gemeten modellen) en `scripts/hero_geheugen_test.mjs` met `GROUPS` op de echte aantallen.
2. Elke branch die zijn eigen laag naast `herolayer3d.js` heeft (stad 2 koppelt via `heroregistry.js`) moet dezelfde cache gebruiken: **een tweede cache naast deze verdubbelt het residente deel.** Controleer in `__scene3d.census().hero`: `residentMB` (budget 40) en `levels`.
3. Meet in Electron (niet hier gedaan): `residentMB` bij de Grote Markt (drie heroes op niveau 0), bij het stadion (Euroborg, Brander en Stoker) en bij het station, op Hoog en Ultra; en de GPU-kant (vertexbuffers zijn de geometrie hier; textuurgeheugen telt niet mee).
4. Zijn er meer dan 64 silhouetten (oude vormen) in een tegelstuk, dan moet `MAX_SIL` ook in de code afdwingen; nu is het een aanname van het model.
