# Hertest-naloop 24-12 (#1668)

Steekproef uit de klassen "niets", "genoemd" en "fix zonder test" van `HERTEST-STAND-21-12.md`. Niet de hele lijst; niets in beeld bekeken. Die stand zoekt op het issuenummer, dus een test zonder nummer telt daar niet mee.

| Issue | Dekking | Vandaag gedraaid |
|---|---|---|
| #782 klokverschil bij aansluiten | nieuw: `hertest_klok_tegels_test` | ja, groen |
| #763 tegellader | nieuw: `hertest_klok_tegels_test` | ja, groen |
| #751 eerste-startvraag | `onlinestart_test`, `startroute_test` | ja, groen |
| #580 meedoen uitzetten | `onlinestart_test` | ja, groen |
| #517 schade na respawn | `garage_schade_test` | nee, `three` ontbreekt in deze worktree |
| #787 voertuigcache | `opruimpaden_test` (leest vooral de bron, zie #1298) | nee, `three` ontbreekt |
| #766 skûtsje-startkade | nieuw: `hertest_skutsje_start_test` (niet gecommit) | nee, `three` ontbreekt |

Nog te doen: `cd desktop && npm run stage`, dan de drie tests zonder "ja" draaien; de rest van de lijst nalopen.
