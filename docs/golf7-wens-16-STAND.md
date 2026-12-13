# Stand golf7-wens-16 (wensenpakket 16)

Branch `golf7-wens-16`, afgetakt van `integratie-0.73`. Issues: #1590, #1591, #1592, #1593, #1595, #1596, #1597, #1617, #1627, #1628, #1631, #1632.
Geen Electron, geen beeld, geen meting: alles is met pure node-tests en bronscans gedekt. Alles wat een speler ziet staat als "nog niet bekeken" hieronder.
Let op: de branch `golf7-wens-16b` is van mijn vierde commit afgesplitst en bouwt #1632 (trein); daar heb ik niets aan gedaan.

| Issue | Status | Commit | Test | Niet gezien |
|---|---|---|---|---|
| #1590 parked3d idle-guard en hergebruikte Set | gebouwd | 5bc151e65 | `parkedsyncguard_test` | de frametijd (niet gemeten) |
| #1591 pets-opslag, dedupeVehicles | gedeeltelijk (bevinding 15 en 18; 19 "kleine allocaties in main.js" niet) | fcd8c4813 | `perf_kleine_lussen_test` (raster geeft precies de oude uitkomst op 40 willekeurige lijsten) | frametijd |
| #1592 snapshotromp, bufferedAmount, stringify per beeld | gebouwd | 124f19499 | `coop_snapshot_perf_test` | twee echte instanties, echte datakanalen |
| #1593 disposeObject en het label van de gastheer | gebouwd | 2586760a5 | `dispose_kaart_test` | GPU-geheugen |
| #1595 restpunten UI/UX en robuustheid | gedeeltelijk: ratchet tegen kale `cameraOverride =` (74 plekken blijven, baseline `scripts/camerahouder_baseline.json`) | 44bce7525 | `camerahouder_ratchet_test` | niets in beeld; B8, B19, B20, B24, UI/UX 13/20/21 niet gedaan |
| #1596 canonbesluiten doorvoeren | al gebouwd (golf3-p29 zit in integratie-0.73; open voor de eigenaar: #1645, #1646) | n.v.t. | zie `docs/golf3-p29-STAND.md` | n.v.t. |
| #1597 fun-audit rest | gedeeltelijk: een gepakte gast verliest zijn eigen buit en staat bekend | 758c241ea | `coop_gepakt_inzet_test` | reisstappen, Bezit-ontgrendelingen, eerste uur, pittig-punten niet gedaan. De losse-toetsen-fix (F5/F9/Spatie) is teruggedraaid omdat `golf5-h4-toegankelijk` hem al heeft |
| #1617 leesbaarheid en toegankelijkheid | gedeeltelijk: lettertypen Atkinson en Barlow in credits en NOTICE met OFL-tekst; kaartlabels op het canvas volgen de Tekstgrootte (minstens 12 px) | 0cd74ff01, dd92ab8a8 | `fonts_credits_test`, `canvaspx_test` | niets in beeld. Mono-geluid: al gebouwd in `golf5-h4-toegankelijk` (mijn versie teruggedraaid, 24faf1258 en de revert). Overscan en ultrabreed, namen van instellingen, Gronings-toets: niet gedaan; "Tokkie" wacht op de eigenaar |
| #1627 de straat reageert op gevaar | gedeeltelijk: dieren horen een knal van elke schutter (`knal.js`). De rest (paniek, verkeer, verre gast, menigte-gedrag) staat al in `golf5-h5-politie-gevaar` (nog niet gemerged) | fe5c48374 | `knal_test` | dieren niet in beeld; h5 noemt "dieren schrikken van schoten" als volgende stap: bij het mergen kiezen tussen `knal.js` en h5's `gevaarlijst.js` |
| #1628 voertuigen: slot, briefje, schadevrije kilometers | gedeeltelijk: preek van de politie bij een rokende auto (B17), schadevrije kilometers (B11). B9, B10 en B11 (afleverprijs) zaten al in golf4-g1 | d9cf51c9f, 8b072bd72 | `rookpreek_test`, `schadevrij_test` | geen beeld; B15, B16, B22 niet gedaan |
| #1631 bus | gedeeltelijk: oordeel per halte (G2) en drukte per tijdstip (G12). G3 (voordeur) zat al in golf4-g1; G1 en B12 (gast als meerijder, twee vensters) niet gedaan | 0731ea17b | `bus_oordeel_drukte_test` | meldingen niet in beeld; twee vensters |
| #1632 trein | niet gedaan door deze squad: `golf7-wens-16b` bouwt het (6d78451f9) | n.v.t. | n.v.t. | n.v.t. |

## Samen spelen (per onderdeel)
- Perf (#1590 tot #1593): lokale of host-interne optimalisaties; gasten krijgen dezelfde bytes (de snapshotromp is byte voor byte gelijk, met een eigen kop per gast).
- Gepakt (#1597): per speler, in zijn eigen wereldstand.
- Rookpreek (#1628) en schadevrij (#1628): per speler en per voertuig; een gast achter het stuur krijgt de melding via `coopMeld`.
- Knal (#1627): elke schutter telt, de dieren draaien bij wie het spel opende en komen bij de gast via de snapshot.
- Bus (#1631): het oordeel is van de chauffeur, het hulpje houdt deuren en kaartjes.

## Gedeelde bestanden
`CHANGELOG.md` (een regel per onderdeel), `scripts/coop_coverage.json` (drie vermeldingen: provinciedieren, wanted, nietCoopRelevant met drie nieuwe pure modules), `main.js` (twee regels), `combat.js` (twee regels), `scene3d.js` (twee regels, nog 4488 van 4500), `net/codec.js`, `net/session.js`, `net/rtcroom.js` (kleine toevoegingen), `wildlife.js`, `provinceanimals.js`.

## Open
Zie de rijen hierboven; niets gestopt halverwege, alle commits zijn heel. Geen nieuwe gesproken tekst, dus geen `tts_jobs_golf7-wens-16.json`.
