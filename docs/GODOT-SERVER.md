# Een server hosten (Godot-versie)

Voor wie een sessie dag en nacht wil laten draaien, ook als niemand van de groep zelf het spel open heeft. De server
heeft geen scherm en geen geluid en geen rechten in het spel: kicken is een stem van de spelers, en tijd, reizen,
slapen en pauzeren kiezen de spelers samen.

## Starten

1. Download `GDE-Groningen-<versie>-server-<windows|linux|macos>.zip` van de releasepagina en pak hem uit.
2. Pas zo nodig `server.config.json` aan.
3. Windows: dubbelklik `start-server.cmd`. Linux en macOS: `./start-server.sh`.

Er is niets anders nodig (geen Node.js, geen Godot). Bij het starten zie je de kamercode; spelers kiezen Samen
spelen en vullen die in, of verbinden op adres en poort (UDP).

## Instellingen

| Veld | Betekenis |
|---|---|
| `sessienaam` | naam in de lijst |
| `maxSpelers` | hooguit zoveel spelers tegelijk |
| `code` | vaste kamercode; leeg is de bewaarde of een nieuwe |
| `internet` | ook buiten het eigen netwerk te vinden met de code (STUN en openbare brokers) |
| `openbaar` | op de openbare sessielijst; zet `internet` aan |
| `poort` | UDP-poort (standaard 24640); zet hem zo nodig open in de router |
| `logNiveau` | `stil`, `fout`, `info` of `debug` |

De server is privé tenzij je zelf `internet` of `openbaar` aanzet. Hij schrijft geen IP-adressen in zijn log.

## Tijdens het draaien

`status`, `spelers`, `code`, `opslaan`, `blokkeer speler-<n>`, `herstart`, `help`, `stop`. Het blokkeren is de
technische uitweg van de beheerder, buiten het spel om. De wereld wordt elke 30 seconden en bij `stop` bewaard in
de gebruikersmap van het spel (`server-saves`); met `--saves=<map>` kies je een andere plek.
