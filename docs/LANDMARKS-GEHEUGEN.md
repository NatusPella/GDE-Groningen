# Hero-landmarks: het geheugen (bouwcache en harde grens)

Besluit: [ADR 0077](../.specs-fire/standards/adr/0077-hero-landmarks-lod-met-meer-polygonen.md) (aanvulling "Geheugen") en ADR 0079 (zwakke pc: 40 MB). Toets: `node scripts/hero_geheugen_test.mjs`; de modellen: `scripts/landmarks_hero_test.mjs`. Code: `game/js/landmarks/herolod.js` (de regels, puur) en `herolayer3d.js` (de bouwcache).

## De regel

De ruwe som van alle modellen is geen budget: hij groeit met elk model (honderden heroes in stad, steden, provincie, erfgoed en stations). Wat telt is wat er tegelijk **resident** is, en daar geldt **één harde grens van 40 MB** (`RESIDENT_BYTES`), geen aparte grens per groep of cluster. Een eerdere versie van stad 3 haalde 96 MB; dat is teruggezet: elk model gebruikt dezelfde cache.

| Wat | Regel | Waar |
|---|---|---|
| Niveau 0 (hero) | hooguit 3 getoond (`MAX_HERO0`), hooguit 4 resident (`evictHero0`); gebouwd binnen 1,5 x de heroafstand, losgelaten voorbij 2,2 x | `herolod.js`, `herolayer3d.js` |
| Niveau 1 (massa) | gebouwd binnen 1,5 x `LOD1_DIST`, losgelaten voorbij 1,1 x `LOD2_DIST` | `herolayer3d.js` |
| Bytes per niveau | niveau 0 binnen 16 MB (`L0_BYTES`), massa binnen 12 MB (`L1_BYTES`): de verste gaat eerst (`evictByBytes`), nooit wat binnen zijn eigen bereik staat | `herolod.js` |
| Alles samen | na de niveaus een derde ronde over alles wat resident is: binnen `RESIDENT_BYTES` (40 MB), de verste eerst | `herolayer3d.js` |
| Driehoekenbudget | `allowHero0` telt het massaniveau van heroes buiten beeld (voorbij `LOD1_DIST`) niet mee: met honderden geladen heroes mogen de verre die van dichtbij niet verdringen | `herolod.js` |
| Delen | geometrie is gedeeld per model en maat; wat niemand meer vasthoudt gaat na 3 s weg (`sweepGeo`) | `herolayer3d.js` |

## Toets

`hero_geheugen_test.mjs`: de regel van `evictByBytes` (verste eerst, bereik blijft), een simulatie van 700 modellen met een dichte kern en een rit van 6 km (de resident-set blijft onder 40 MB; gemeten 23,5 MB) en de driehoekenregel van `allowHero0`. Niet in Electron gemeten: `residentMB` op de Grote Markt, bij het stadion en bij het station (Hoog en Ultra) en de GPU-kant; dat staat nog als "nog niet bekeken".
