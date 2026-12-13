# Audit-fixes 13-12 (golf 3, p26)

Bron: twee schattingsrapporten (bugs, veiligheid) die in de code zijn nagelopen. Alleen wat klopte is hersteld; elke regel noemt de test die zonder de fix faalt.
Samen spelen bij elke regel: zie [COOP-GAST.md](COOP-GAST.md), sectie "Audit 13-12".

| Bevinding | Bestand | Oplossing | Test |
|---|---|---|---|
| Open woningen worden nooit gewist; buit opnieuw te pakken na tegel laden | `inbraak.js`, `multiplayerinbraak.js`, `savegame.js`, `coopnet.js` | per-zaad geheugen `genomenVan`, `wisInbraak` bij laden en sessie-einde, epoch per woning, rate limit per slot | `scripts/coop/inbraak_coop_test.mjs` |
| Gezocht niet per speler bij hostwissel | `coophostwissel.js`, `coophostwisselnet.js` | per speler `wanted` in de momentopname | `scripts/coop/hostwissel_wanted_test.mjs`, `hostwissel_test.mjs` |
| Konvooibonus eenmalig per orderId | `vrachtkonvooinet.js` | sleutel per rit (`orderId` plus `runs`) | `scripts/coop/vrachtkonvooinet_test.mjs` |
| Een J/N beantwoordt meerdere vragen | `jnvraag.js` en vijf aanroepers | een vraagwachtrij, toets verbruikt, voorrang | `scripts/coop/jnvraag_test.mjs` |
| Heli-ringtocht Backspace stopt iedereen (ook regatta, ringrace) | `heliringwedstrijd.js`, `regatta.js`, `ringrace.js`, `multiplayerwedstrijd.js` | `wedHostStopRegel`: stopt alleen jezelf | `scripts/coop/wedstop_test.mjs` |
| Trein van weggevallen gast-machinist blijft in dienst | `coopnet.js` (`ruimRijderOp`) | opruimen in `onLost` | `scripts/coop/treinlost_test.mjs` |
| Aanbod vrachtkonvooi zonder handnee en dubbele levering | `vrachtkonvooinet.js` | handnee bij verlopen of bezet, tweede aanbod geweigerd | `vrachtkonvooinet_test.mjs` |
| `guestsave_test` kan niet falen | `scripts/guestsave_test.mjs` | de test faalt nu bij een fout (exit 1, eerder altijd 0 door de GEDEKT-regel) | zelf |
| `cutdeel`: vrije tekst en willekeurige audio-URL naar iedereen | `coopcut.js` | vaste vorm, alleen eigen stemmappen, frequentielimiet 30 s | `scripts/coopcut_test.mjs` |
| IP-opzoeking bij openbare host: oneerlijke tekst, wachtwoord pas later | `joingate.js`, `lobbyui.js`, `lobby.js`, `onlineconsent.js` | wachtwoord versleuteld in het verzoek, eerlijke tekst | `scripts/net_joingate_test.mjs` |
| Gast geeft op bij onleesbaar aanbod | `net/brokers.js`, `net/rtcroom.js` | negeren zoals de host | `scripts/net_rtcroom_test.mjs`, `net_brokers_test.mjs` |
| TCP: plekken voor de sleutelcontrole; Math.random-sleutel | `desktop/coopcore.cjs`, `net/pairing.js` | pending-telling, per-adres-grens, crypto | `scripts/coopcore_test.mjs`, `net_pairing_test.mjs` |
| Tokens en sessie-id's uit Math.random | `net/session.js`, `net/serverlijst.js` | crypto als standaard | `net_pairing_test.mjs` |
| Kamercode-topic zonder zout | (niet gewijzigd) | ADR 0069, aanvulling: bewust, protocolbump onveilig | n.v.t. |
| CSP | `desktop/csp.cjs`, `desktop/main.js`, `web/build.mjs` | report-only kop en `_headers` | `scripts/csp_test.mjs` |
| Kickstemming misbruik | `multiplayerkick.js`, `coopnet.js` | minimaal 3 spelers of 2 minuten, afkoeling per token en plek, ontdubbelen | `multiplayerkick_test.mjs`, `coop/kickstem_test.mjs` |
| Electron geeft elke toestemming | `desktop/guards.cjs`, `desktop/main.js` | alleen volledig scherm en pointerlock; kapot %-teken is een 400 | `scripts/desktop_guards_test.mjs` |
| Gast-heliringen elk beeld herbouwd; HUD-JSON elk beeld | `heliringwedstrijd.js`, `treinrijders.js` | cache en tijdcontrole eerst | `heliringrules_test.mjs` (alleen regressie) |
| Hostwissel: gezochtniveau van ALLE spelers verhuist mee (#1599) | `coophostwisselnet.js` (`erfGezocht`), `coopnet.js` onJoin | een aansluitende speler krijgt zijn niveau op zijn nieuwe plek terug, op naam en alleen eenduidig | `scripts/coop/hostwissel_wanted_test.mjs` |
| cutdeel: register van deelbare scenes (#1598) | `cutregister.js` (gegenereerd), `scripts/cutregister_gen.mjs`, `coopcut.js` | een gedeelde scene moet in het register of een bekende variant zijn | `scripts/cutregister_test.mjs`, `coopcut_test.mjs` |
| Testrunner: echte fout als SKIP (bug 11, #1600) | `scripts/lib/testloop.mjs`, `run_tests.mjs`, `test_all.mjs` | SKIP alleen als er geen echte fout in de uitvoer staat | `scripts/testloop_skipfail_test.mjs` |
| Heli-ringtocht: bezette heli's blijven (bug 21) | `heliringrules.js`, `heliringwedstrijd.js` | opruimvlag, weg zodra leeg | `scripts/heliringrules_test.mjs` |
| Inbraak: dietrich gebroken, prompt blijft dietrich tonen (bug 18) | `inbraakregels.js`, `inbraak.js` | prompt biedt dan alleen schoppen of schieten | `scripts/inbraak_test.mjs` |
| EXTRA: stukjes die niet passen vallen stil weg (bug 25) | `coopextra.js`, `coopnet.js` | overgeslagen tags worden gemeld en opnieuw geprobeerd | `scripts/coopextra_test.mjs` |
| Geen frequentiegrens op berichten van een gast (veiligheid 10) | `net/session.js` | token bucket per gast, resync hoogstens per seconde | `scripts/net_hostmodel_test.mjs` |
| Padel: Backspace van de host stopt voor iedereen | `padel.js`, `multiplayerwedstrijd.js` (`wedHostLiveStopRegel`) | stopt alleen de eigen stoel zolang gasten meespelen | `scripts/coop/wedstop_test.mjs` |

Niet getest: echte netwerken en Electron-vensters; CSP is alleen een kop, niet in een echte browser bekeken.
Bewust niet gewijzigd: bug 22 (`__heliring` is net als alle andere `window.__*`-haken ongegated; er is geen DEV-vlag), bug 26 (de dier-id's zijn 16 bit in het codec), bug 14, 15 en 24 (onderzoek of dode code zonder echte meting), veiligheid 11, 12, 13, 14, 15, 16 tot 19, 20, 22, 23 en 25 (zie het issue).
