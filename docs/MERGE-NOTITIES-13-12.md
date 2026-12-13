# Merge-notities 13-12 (integratie-0.73)

Wat de merge-agent bij het samenvoegen van de squadbranches besloot of liet staan.

## Niet gemerged: golf2-p24 (conflict op ontwerpniveau)

`golf2-p24` geeft 20 conflictbestanden en overlapt inhoudelijk met wat al in integratie staat; dat vraagt een keuze, geen mechanische oplossing. De merge is afgebroken; alleen de patch `c4c7930ee` (coopnet.js zonder three.js, twee tests rechtgezet) is er met cherry-pick in gekomen.

- **Dienst van een gast, twee ontwerpen.** integratie (#1568, `activities.js`: `gastHostTick`, `gastClientTick`, `zetDienstHaken`) tegenover p24 (#1563, `coopdienst.js`: een dienstinstantie per gast op de host, `dienstActiviteit(cfg, gast)`). Beide staan op `vluchtdienst: WERKT`; `vaardienst` is DEELS (integratie) tegenover WERKT (p24). Samen zouden ze dezelfde toets dubbel afhandelen.
- **Overslaan van filmpjes.** p24 (#1565): `overslaan` als groepsvoorstel en `skipVoteHook` in `cinematics.js`; integratie heeft in dezelfde plek een vasthoud-balk (`holdProgress`/`holdDone`).
- **Ballon.** p24: `metGastInvoer` (de gast bedient de brander via `ballonBrander`-events); integratie: `pilootInvoer`.
- **Winkels en kopen.** p24 (#1560) staat ook wapens toe en een kopie-bezorging voor een gast; integratie (besluit eigenaar 13-12) heeft `tuning` en `fietsenmaker` voor een gast, wapens niet. De winkeltest en `WINKELS_GAST` wijzen verschillende kanten op.
- **Verwijderen en overdragen.** p24 heeft `kanEruitZetten`/`eruitGezetTekst` (host zet eruit) naast `kanOverdrachtVragen` (#1566); integratie heeft de stemming `kick` (#1569, ADR 0069) met `kanKickVoorstellen`. `samenspelers.js` en `coophostwisselnet.js` botsen daarop.
- **Safehuis (#1561).** p24: `safehuis` lokaal voor elke speler (bezoek aan een huis van een medespeler); integratie: `host-only`.
- Overige conflictbestanden: `coopstatus.js`, `coopgroep.js` (STEM_SOORTEN: `kick` tegenover `overslaan`), `coopgast.js`, `coopnet.js`, `vehicle_balloon.js`, `shops.js`, `scripts/coop/hostwissel_test.mjs`, `multiplayerballon_test.mjs`, `samenplan_test.mjs`, `hostonly_baseline.json`, COOP-DEKKING en COOP-HOSTONLY-AUDIT.

Advies: eerst per onderwerp kiezen welk ontwerp blijft (dienst: #1563 of #1568; overslaan en ballon: p24 of integratie), dan p24 opnieuw mergen op `integratie-0.73`.

## Opgelost

- **EXTRA-kanaal 21 dubbel:** `MISC_GORE = 21` (p02) blijft, `MISC_INBRAAK` is nu 22 (p07).
- **`scripts/beeld/scenes.json`:** bij elke merge de union per scene-id (eigen kant wint bij gelijke id; bij `bezit-palen` verschilde de inhoud van golf1-p08, de integratie-versie is gebleven).
- **`scripts/beeld/lib.mjs`:** `SOORTEN` heeft nu elf soorten (benchmark, figuren, regiescene, boot, winkelfp, voertuig naast de vijf oude); de actielijst is de union van alle branches. `beeld_test` telt elf.
- **`beeld_test` workflowcontrole** volgt de huidige `beeld.yml` (`ci/beeld-*`).
- **Lege catches:** 7 nieuwe in `bezitnet.js`, `input.js`, `voetbalclubnet.js`, `divefx3d.js` en `heliringwedstrijd.js` melden nu via `devWarn`; budget 391 naar 389.
- **Coop-dekking:** `startwoningui` hoort bij het systeem startwoning; `heistzicht`, `jobregels` en `poolwater` staan als niet coop-relevant (pure widgetgetallen of tekenwerk).
- **Samenstatus:** drift, waterski, kermis, racers, heli en de duels van Jelle staan op WERKT (p22a, p22b en integratie samen); de tests wijzen naar een echt nee-onderdeel (`stap/train`) en `pg_foodtruck` (deels).
- `sidejob_vracht.js`: de teksten van integratie met `regels` van p14.
- `docs/KANALEN.md`: teller van de ene kant, de matrix van COOP-DEKKING is met `--write` opnieuw gemaakt.

## Let op

- In de worktree draaide een TTS-job. Eerder losse mp3-wijzigingen bleken gelijk aan wat de merge van `tts-1508` (via golf1-p05) binnenbracht en staan dus in een mergecommit; twee nieuwe mp3's (dries, tante_aaltje) en latere wijzigingen van de job zijn niet gecommit.
