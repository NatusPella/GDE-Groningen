# golf12-samen-a: stand (14-12)

Branch `golf12-samen-a` vanaf integratie-0.73 (basis 7e0caef79). Geen push, merge of release. Thema: Samen spelen, niets alleen voor de host. Eerst nagegaan wat golf2-p24, golf4-g4, golf8 en golf11 al deden: bijna alles uit #1560 tot #1568 staat al in de integratie (zie de issuecomments); dit is het restant.

## GEDAAN

| Issue | Wat | Test |
|---|---|---|
| #1563 | De dienstboot van de Kadedienst ligt klaar voor elke speler bij de kade (voorheen alleen bij de host: `kadeBoot` keerde terug voor een gast); pure regels in `kadebootplan.js`; register `vaardienst` werkt, `DEELS_KEUZE` en toelichting weg | `scripts/coop/kadeboot_gast_test.mjs` (6), `coop/dienst_test`, `coopstatus_test` |
| #1563 | Kaartteleport (cheat Overal en nergens) voor een gast via `reisVerzoek` met prijs 0 (voorheen "Alleen eigen spel") | `multiplayer_reis_test` (6), `coop388_test` |
| #1565 | Ballon: het bordje bij een lege mand wacht niet meer op wie het spel opende (`gastBallonPrompt`), register `ballon` werkt | `multiplayerballon_test`, `coopvoertuig_status_test` |
| #1565 | Bus en lijn: oude teksten (TOELICHTING, commentaar) die de start bij de host hielden zijn recht; een gast start ze al (`gastMagStarten`) | `coopstatus_test`, `multiplayer_lijn3_test` |
| #1560 | Doc rechtgezet: COOP-GAST zei dat een gast niet kon tunen; de code laat het wel toe (`gastTweelingen`) | `coop_gast_voertuigen_test` |

Ook: hostonly-baseline en COOP-HOSTONLY-AUDIT opnieuw geschreven, `scripts/coop_coverage.json` (kadebootplan), CHANGELOG onder [Unreleased], sectie "Golf 12" achteraan docs/COOP-GAST.md.

## BEZIG
Niets.

## VOLGENDE STAPPEN
1. Lak (`spuit`): een gast moet zijn eigen voertuig kunnen laten spuiten. Vraagt een gezocht-niveau per speler (`coopgezocht.js`) en herverven via de bezorgroute; `paintShop` leest `hoofdspeler(world).inVehicle`.
2. Winkeltypes `pand`, `jacht`, `garagebox` voor een gast (zie `WINKELS_GAST`).
3. Rondvaartmissie (missietype boat): toeristenshow draait nog bij de host; stappen blast en stunt blijven `deels`.
4. De trein zelf besturen als er al een machinist is (voertuig/trein deels): een eigen trein per speler of wisselen van machinist.
5. De startaanwijzing `startHintTekst` (coopentities3d.js) noemt nog wie het spel opende; controleren of die tekst na het kiezen van een opdracht via de telefoon nog klopt.

## BESLUITEN EN VALKUILEN
- #1562, #1566, #1567, #1568 en #1561: geen codewerk meer nodig, alleen beeldcontrole; niet aangeraakt.
- Het register `vaardienst` staat op werkt, dus `coopstatus_test` eist nu minstens twee deels-activiteiten (safehuis, thuis; daar staat in de tekst al "niets meer nodig").
- Valkuil: een regex met `\(` in een heredoc-script wordt door Bash opgegeten; in de tests gebruik ik `includes`.
- Geen nieuwe gesproken tekst, dus geen `tts_jobs_golf12-samen-a.json`.

## Niet in beeld gezien
Alles: dienstboot bij een gast aan de kade, de ballonprompt, de kaartteleport van een gast. Geen Electron gedraaid; alleen node-tests en bronscans.
