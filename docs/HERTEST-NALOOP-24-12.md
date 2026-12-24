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

## Hele lijst "niets", "genoemd" en "fix zonder test" (72 nummers)

Grove telling: een commit die het nummer noemt wijzigde ook een test. Dat bewijst niet dat de test het issue dekt.

- 31 met zo een test.
- 41 zonder. Daarvan kregen #763 en #782 nu een test (#766 nog niet gecommit). Over: #547 #548 #511 #549 #513 #1177 #773 #775 #533 #534 #535 #536 #538 #539 #747 #504 #505 #550 #506 #471 #507 #472 #892 #767 #1186 #573 #574 #575 #540 #541 #542 #787 #543 #544 #788 #545 #753 #546. Sommige zijn toch gedekt zonder spoor in git (#787, #753).
