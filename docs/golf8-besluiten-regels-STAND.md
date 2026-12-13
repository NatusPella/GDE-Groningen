# golf8-besluiten-regels: stand (13-12)

Besluiten 7 t/m 15 en 17 t/m 19 uit docs/BESLUITEN-NODIG-13-12.md (alles met ja goedgekeurd). Branch golf8-besluiten-regels, gebouwd op integratie-0.73.

| Besluit | Stand | Commit | Test |
|---|---|---|---|
| 7 | Niets gebouwd, alleen genoteerd: tot twee sterren bij een schot is niet gedaan. | zie hieronder | n.v.t. |
| 9 | Gedaan als vastlegging: de stemming bestond al (multiplayerkick.js); ADR 0069 kreeg een aanvulling, de test pint dat er geen aparte hostregel is. | (zie git log) | multiplayerkick_test |
| 8 | Gedaan: verzoekBlok(world, slot) in coopmissie.js en multiplayerwedstrijd.js telt voor een gast alleen zijn eigen coopWanted. | (wordt ingevuld) | coopmissie_test, coopcheck434_test, eerste_uren_gast_test |

Bekend en niet van deze branch: eerste_uren_gast_test faalt op de lengte van MISSIE_TEKST.hostStartVooruit; sidejobcontext_test faalt op een regex rond startJob (beide al zo op integratie-0.73).
