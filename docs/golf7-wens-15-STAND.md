# golf7-wens-15: stand per issue

Basis: integratie-0.73 (09f76c7c9). Gerichte node-tests, geen Electron, geen beeld, geen fps-meting.

| Issue | Status | Commit | Test | Niet gezien |
|---|---|---|---|---|
| #1588 | gedeeltelijk gebouwd: een cel wordt alleen opnieuw gebouwd als een gewijzigde tegel binnen 60 m ligt (geoLog, `cellNeedsRebuild` in tilecache.js). Open: de bouw als generator in klasse `ground` van de planner | zie git log (Refs #1588) | `node scripts/tilecache_test.mjs` (16 controles) | de winst in ms bij het rijden (meting) |
| #1587 | wacht op meting en een ontwerpkeuze | geen | geen | per sectie een versieteller raakt ongeveer vijftien bewaarmodules; `savegame_test` en `statecheck_test` lezen `stateSignature` als bronblok. Eerst meten wat de stringify kost (audit bevinding 8), dan kiezen tussen versietellers en een roulerende controle per sectie |
| #1571 | al gebouwd (26e991676, 37cc953d7) | in integratie-0.73 | `vrachtbeurs_test` 12 groen | beeld van de vrachtbeurs |
| #1574 | al gebouwd (7226a067f, 203e49cd0) | in integratie-0.73 | `vrachtnav_test` 15 groen | bord in beeld |
| #1575 | al gebouwd (816c11bcc, e5700b708) | in integratie-0.73 | `vrachtbedrijf_test` 8 groen | garage in beeld |
| #1576 | al gebouwd (8a82dc2fd, 203e49cd0) | in integratie-0.73 | `scripts/coop/vrachtkonvooi_test.mjs` 9 groen | konvooi met twee echte clients |
| #1556 | al gebouwd in integratie-0.73 (5a103078f, a6d711496; ontwerp docs/FLATS-ONTWERP.md) | in integratie-0.73 | zie commits | trappenhuis, lift en appartementen in beeld |
| #1555 | epic: onderdelen #1554, #1550, #1517, #1525 gebouwd in integratie-0.73; #1504 (BAG, ADR 0070) loopt apart | n.v.t. | n.v.t. | haalbaarheidsmeting BAG en beeld van de interieurs |
| #1543 | epic: logger en Hapering melden gebouwd (0407f50dc), perf-gate heeft al max- en over-100-normen | n.v.t. | n.v.t. | meting per hang (Electron nodig) |
| #1542 | epic: #1537, #1531, #1525, #1529 gebouwd in integratie-0.73 (ontgrendelaudit: scripts/unlock_audit.mjs) | n.v.t. | n.v.t. | beeld van winkels en eindschermen |
| #1540 | epic: #1520, #1533, #1535, #1536, #1532, #1527, #1528 gebouwd in integratie-0.73 | n.v.t. | n.v.t. | beeld van in- en uitstappen |
| #1539 | epic: #1514, #1515, #1522, #1523, #1524, #1530, #1311, #1532, #1521, #1516 gebouwd; regie-audit en cutscene-linter zitten in de releasegate | n.v.t. | n.v.t. | per scène rapport met beeld |

De vijf epics sluiten pas als de coördinator de losse onderdelen heeft gemerged en de beeldchecks gedaan zijn.

## Samen spelen (#1588)
Lokale tekenlaag per speler; gasten zien dezelfde wereld, geen host- of beloningsverschil.
