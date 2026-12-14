# golf14-voertuigen: stand

Branch `golf14-voertuigen` (vanaf `integratie-0.73`). Pure node-tests, geen Electron, niets in beeld gezien.

## Gedaan

- **#1664 B18**: de koppen over wat een gast met een voertuig mag liepen uit elkaar: de tabelrij "Zelf een voertuig nemen en ermee rijden" in `docs/COOP-GAST.md` noemde politie en bus nog als verboden, terwijl het register (`vehicleregister.js`, besluit 11) en `coopbestuur.js weigerReden` ze toestaan. Doc rechtgezet; test `scripts/coop_voertuigregel_koppen_test.mjs` (register, weigerReden en tabel gelijk).
- **#1507**: bewaker in `scripts/akte5_slot_test.mjs`: elke zittende figuur in F5 staat op een krat en de zithoogte (0,4 m) valt binnen 4 cm van de bovenkant van de doos (0,38 m, deksel 0,40 m). Data klopt dus; of de zit-clip in beeld goed staat is niet gezien.

## Al in integratie-0.73 (niets te bouwen)

- #1664: golf4-g1-voertuigen is gemerged (B1 tot B8, B14, B19 tot B22).
- #1578: vrij duiken (`dive.js`, `dive_test` 37 controles, `coopbestuur_proxy_pariteit_test` groen).
- #1558: `train_voertuig_wereld_test`, `train_overlap_audit`.
- #1514: ooghoogte, zichtlijn, wielen, garagelabel, flat en garage met één footprint.

## Open

- #1664: Y uit het vliegtuig (eigenaarskeuze 22-10, voorleggen); grootlicht bij andere gasten en snelheid vasthouden voor een gast (knoppen- en vlaggenbyte vol).
- #1578: bodem tegen de kademuur, wrakken als 3D, duikanimatie, doorzichtig water (#1580): alleen met een echte render.
- #1558: sluiten na beeldcontrole.
- #1514: balie van Wolthuis (geen binnenset), fietsers op het weggraf, verhuisauto door de muur, decorscenes: alleen in beeld te toetsen.
- #1507: beeldcontrole van de zit op de kratten.

Geen nieuwe gesproken tekst, dus geen `tts_jobs_golf14-voertuigen.json`.
