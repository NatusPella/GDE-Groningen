# Samen spelen: draaiboek voor de sweep (21-11)

> Hoort bij [COOP-DEKKING-21-11.md](COOP-DEKKING-21-11.md) (de matrix) en [COOP-TESTBANK.md](COOP-TESTBANK.md) (de suites). Dit document zegt wat de coördinator aan het eind van de ronde in één grote sweep draait, met hoeveel instanties en hoe lang. In de ronde zelf is **geen Electron** gedraaid: de suite `alles` en de stappen hieronder zijn geschreven maar niet in een echt venster gezien (nog niet bekeken).

## Volgorde

1. **Eerst zonder Electron** (kost minuten, mag altijd):
   - `node scripts/coop_coverage_audit.mjs` en `node scripts/player_singleton_audit.mjs` (blokkerend, ook in `test_all --fase=licht` en de releasegate static).
   - `node scripts/coop_matrix_check.mjs` (22-11): legt de dekkingsmatrix tegen de tests: per systeem welke lagen er zijn (puur, netwerk zonder Electron, testbankstap) en of de scenario's hostwissel, wegvallen, aansluiten, zinnen, doel delen, bezit-claims, radio in een gedeeld voertuig, kleding, tuning en interieur een test en een stap hebben die bestaan.
   - De netwerktests zonder Electron van 22-11 (`scripts/coop/spelregels_tcp_test.mjs`, `spelregels_hostwissel_test.mjs`, `voetbalcarriere_tcp_test.mjs`, `muggings_net_test.mjs`, hulp `netsessie.mjs`): echte werelden aan beide kanten, over TCP op 127.0.0.1 of een geheugentransport.
   - `node scripts/coop/all_systems_test.mjs`: de pure tegenhanger van de suite `alles` (host en twee gasten over een geheugentransport: spelerslijst, kaartping, beloning per speler, geld per speler, bijbaan- en minigame-status; kleding en Bezit worden overgeslagen tot de epics gemerged zijn). Ongeveer 2 s.
   - `node scripts/coop_licht_test.mjs` (alle pure coöp-tests onder `scripts/coop/`, waaronder `hostwissel_test.mjs`, `viersp_hostwissel_test.mjs` en `all_systems_test.mjs`) en de `coop*_test.mjs` in `scripts/`.
2. **Dan met Electron**, in de volgorde hieronder. Eén instantie-set tegelijk (sloten via `GDE_LOCKS`, maximaal drie Electron-instanties tegelijk; vier alleen met akkoord van de eigenaar). Geen nieuwe agents tijdens de sweep en geen fps-meting ernaast.

```
node scripts/coop/restage.mjs --base=<desktop/build/game van een volledige stage> --out=<map>
ELECTRON_EXE=<electron.exe> node scripts/coop/testbank.mjs --stage=<map> --suite=<naam> --out=<map>
```

## De suites

| Stap | Suite | Instanties | Duur | Wat het dekt |
|---|---|---|---|---|
| 1 | `alles` | 3 (host en twee gasten, route direct) | ca. 4 min plus opstart (programma van 190 s) | De rooktest voor de hele game: kaartping (9) van een gast bij host en gast 2; waypoint blijft per speler; outfit-code in de spelerslijst (epic Kleding, anders gelogd als wacht); tuning in het bezorg-bericht (de lezer van de host houdt de look en de onderdelen, onzin valt weg); Bezit-claim (epic Bezit, anders wacht); winkel en geld per speler (`gastwinkel`); bijbaan door een gast met Meedoen? en beloning per speler (`gastbijbaan`); cutscene-deelname (`filmpje`); radio (elke speler houdt zijn eigen zender), berovingen (lokaal tegen eigen geld), voetbalcarrière (de wedstrijd is geregistreerd, het ratingblok is geldig) en interieurs (zelfde gebouw, zelfde kamer) (nieuw 22-11, nog niet gedraaid); opslag zonder IP of directe code (`opslagcheck`) |
| 2 | `gastacties` | 2 of 3 | ca. 4 min | Winkelen en een rit door een gast (#291) |
| 3 | `bijbaan` | 4 (vier vensters, akkoord eigenaar nodig) of `--gasten=2` met drie | ca. 3 min | Twee bijbanen door gasten, beloning per speler, kapotte borden |
| 4 | `overdracht` en `overname` | 4 of 3 | ca. 3 min per suite | Hostwissel en harde overname midden in een bijbaan (#439, #1011) |
| 5 | `wedstrijd` (`--gasten=0 --mock=2`) | 1 plus 2 headless | ca. 5 min | Race tegen elkaar met beloning per plek (minigames) |
| 6 | `verhaal` (`--until=T1 --speed=4`) | 3 | 20 tot 40 min | De spelbot speelt als host M01 t/m M08, gasten lopen mee (verhaalmissies, cutscenes, Meedoen?) |
| 7 | `net` | 1 plus 3 headless (of 3 Electron) | ca. 7 min | Slecht netwerk, uitval, betalen, vertrek, nieuwe gast, host stopt |
| 8 | `opening` en `touch` | 2 of 3 | ca. 4 min per suite | De menustroom en de aanraakbediening van een gast |

Samen ongeveer 1 tot 1,5 uur zonder `verhaal`, ruim 2 uur mét `verhaal`. De stappen 1, 2, 3 en 5 zijn de kern; 4, 6, 7 en 8 zijn de verdieping. Draai `alles` altijd eerst: faalt die, dan hoeven de rest-suites niet.

## Wat `alles` keurt

Per stap logt elk venster `alles-<stap>`; de testbank keurt dat (`scripts/coop/testbank.mjs`, blok "suite 'alles'"):

- **ping**: de host en gast 2 zien minstens een baken na een ping van de gast.
- **waypoint**: alleen de gast heeft zijn gekozen doel (een waypoint is per speler; delen is #1159).
- **outfit, tuning, bezit**: een venster dat de module mist logt `skip` (wordt een notitie, geen fout); een fout in de stap is wel een probleem. Zodra epic Kleding of Bezit is gemerged gaat de stap echt iets controleren; breid de stap dan uit (zie de lijsten per epic in COOP-DEKKING-21-11.md).
- **tuning, radio, muggings, voetbal, interieur** (22-11, keuring `scripts/coop/spelregelstappen_check.mjs`, mock-test `spelregelstappen_test.mjs`): tuning: elk venster loopt een bezorg-bericht met tuning door de lezer van de host (look en onderdeel blijven, een verzonnen onderdeel en een te lange code vallen weg; een gast heeft de haak om zelf een voertuig te laten bezorgen). Radio: host kiest Wierde Radio, de gast Nachtstreek, gast 2 niets; niemand krijgt de zender van een ander en er staat geen radioveld in de spelerslijst. Muggings: de gast wordt beroofd (portemonnee op de kaart, geld omlaag), host en gast 2 verliezen niets. Voetbal: de wedstrijd staat bij elk venster geregistreerd en het ratingblok is leeg of een geldig hexblok. Interieur: elk gebouw dat twee vensters beide kennen levert dezelfde kamer.
- **winkel en geld**: niemand verliest geld zonder aankoop.
- **bijbaan**: de gast start de baan, de host verdeelt de beloning, de host zonder J krijgt niets.
- **cutscene**: beide gasten zien het filmpje van de host.
- **opslag**: geen IP-adres of directe code in de opslag (constitutie 10).

## Wat de sweep niet dekt (bekend)

- Alles is **nog niet bekeken** in een echt venster; de stap `allesstap` in `scripts/coop/coop.page.js` is geschreven zonder run. Verwacht dat de eerste keer een toets of een module-naam bijgesteld moet worden (bijvoorbeeld `Digit9` bij de ping).
- De minigame-stap is de losse suite `wedstrijd`; `alles` doet er geen eigen (die kost 5 minuten extra).
- Interieurs: de stap `interieur` vergelijkt de kamer uit hetzelfde gebouw in elk venster; echt samen in dezelfde kamer staan (binnen elkaar zien) is nog geen stap.
- De radio in een gedeeld voertuig (de bestuurder kiest, een passagier volgt of stemt): de regel is puur en over een echte sessie bewezen (`spelregels_tcp_test.mjs`), maar het bericht dat de keuze van de bestuurder naar de passagiers brengt is nog niet gebouwd; de stap `radio` bewijst alleen dat de zender lokaal blijft.
- Voetbal: een hele wedstrijd in echte vensters (uitnodiging, ratings, uitslag) is nog geen stap; dat bewijst `scripts/coop/voetbalcarriere_tcp_test.mjs` over TCP.
- Vier gelijktijdige Electron-vensters vragen akkoord van de eigenaar; `alles` blijft daarom bij drie.
