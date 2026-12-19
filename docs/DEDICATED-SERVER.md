# Een server hosten (dedicated server)

Handleiding voor wie een GDE-sessie dag en nacht wil laten draaien, ook als niemand van de groep zelf het spel open heeft.
De beheerdersbeslissingen en de techniek erachter staan in [SERVER-HOSTING.md](SERVER-HOSTING.md) (#450); de regels voor Samen
spelen staan in [COOP-GAST.md](COOP-GAST.md) (sectie "Dedicated server als pakket") en [MULTIPLAYER-VISIE.md](MULTIPLAYER-VISIE.md).

## Wat het is

Een dedicated server is een sessie **zonder speler**: geen venster, geen kaart, geen beeld en geen geluid. Hij is het
netwerkknooppunt van de sessie: spelers verbinden ermee, hij synchroniseert de wereldstand en stuurt berichten door. Spelers
sluiten aan met **Meedoen** en de uitnodigingscode, voor of na het laden van de wereld (voorlobby en later aansluiten), en
komen en gaan zonder dat de sessie stopt.

De server heeft **geen hostrechten in het spel**. Elke speler is gelijkwaardig: kicken is een stem van alle spelers, en
tijd, reizen, slapen, laden, cheats en pauzeren zijn gezamenlijke keuzes. Is er geen mens als host, dan bepaalt de server
alleen de netwerkknoop; de wereld zelf blijft van de spelers (de hostwissel-regels van het spel gelden gewoon). Wat de beheerder meer
heeft, staat buiten het spel: een verbinding blokkeren in het beheerscherm.

## Systeemeisen

- Een pc, mini-pc of server met Windows, Linux of macOS die aan kan blijven. Geen videokaart nodig.
- **Node.js 22 of nieuwer** (nodejs.org), of het spel zelf: de start-scripts gebruiken anders het geïnstalleerde spel als Node
  (`ELECTRON_RUN_AS_NODE=1`). Zo hoeft er niets extra's gedownload te worden als het spel al op de machine staat.
- Een vrije TCP-poort (standaard 41234), ongeveer 100 MB geheugen en een gewone internetverbinding. Het pakket zelf is klein
  (ongeveer 2 MB uitgepakt 6 MB): de server draait zonder kaart en wereldtegels.

## Downloaden

Op de releasepagina staat per platform een zip, `GDE-Groningen-<versie>-server-<platform>.zip`:

| Platform | Bestand |
|---|---|
| Windows | `GDE-Groningen-<versie>-server-windows.zip` |
| Linux | `GDE-Groningen-<versie>-server-linux.zip` |
| macOS | `GDE-Groningen-<versie>-server-macos.zip` |

De server en de spelers moeten **dezelfde versie** hebben: pak de zip van dezelfde release als het spel. Controleer het bestand met
`SHA256SUMS.txt` van de release als je dat wilt. Pak de zip uit in een eigen map.

## Starten

- **Windows:** dubbelklik op `start-server.bat`.
- **Linux en macOS:** `chmod +x start-server.sh` (eenmalig) en dan `./start-server.sh`.
- Zonder start-script: `node server/gde-server.mjs` in de uitgepakte map.

Je ziet de uitnodigingscode (`UITNODIGING: GDE2-…`). Spelers kiezen in het spel **Meedoen** en plakken die code. De code bevat het adres van
de server: deel hem alleen met wie mee mag doen, niet in een openbare chat. Controleer eerst je instellingen zonder te starten met
`node server/gde-server.mjs --check`.

Typ tijdens het draaien in het venster:

| Commando | Wat |
|---|---|
| `status` | sessienaam, versie, poort, hoe lang hij draait, aantal spelers (anoniem: `speler-1`, `speler-2`) |
| `spelers` | wie er is, als label en verbinding |
| `code` | de uitnodigingscode opnieuw tonen |
| `blokkeer speler-<n>` | een misdragende verbinding eruit zetten; die verbinding komt er niet meer in (zie Veiligheid) |
| `herstart` | de sessie opnieuw opzetten (de code is daarna nieuw; met een `staatBestand` blijft de wereldstand) |
| `stop` | netjes stoppen (ook Ctrl+C en SIGTERM) |

Een tekstcode is genoeg om te delen; een QR-code is er nog niet.

## Configureren (`server.config.json`)

| Veld | Standaard | Betekenis |
|---|---|---|
| `sessienaam` | (verplicht) | de naam van de sessie, hoogstens 24 tekens, **geen echte persoonsnaam**, geen adres of nummer, geen scheldwoord |
| `maxSpelers` | 8 | 2 tot en met 16 |
| `wachtwoord` | leeg | leeg is geen wachtwoord; anders hoogstens 32 tekens. Niet leesbaar versleuteld: zie Veiligheid |
| `openbaar` | **false** | alleen met `true` komt de sessie in de openbare lijst (naam, aantal spelers en versie, zonder adres of wachtwoord) |
| `poort` | 41234 | TCP-poort, 1024 tot 65535 |
| `versieEis` | `"exact"` | een andere waarde bestaat niet: wie een andere versie heeft, wordt geweigerd en ziet welke versie de server heeft |
| `logNiveau` | `"info"` | `stil`, `fout`, `info` of `debug` |
| `logBestand` | leeg | schrijft dezelfde schone logregels ook naar een bestand |
| `staatBestand` | leeg | bewaart klok, weer en missiefase elke 30 s en bij stoppen, en leest ze bij de start terug (alleen wereldgegevens) |
| `upnp` | false | laat de server de router in het eigen netwerk vragen de poort open te zetten |
| `adres` | leeg | het adres dat in de code komt (standaard het adres van de machine); nodig in een container |
| `uitnodigingInLog` | true | zet op `false` om de code niet in de uitvoer te zetten (dan toont alleen het commando `code` hem) |

Een fout in de configuratie stopt de start met een duidelijke melding per veld (`--check` toont ze zonder te starten).

## Netwerk, poorten en firewall

**Hoe verbinden spelers?** Een gewone sessie van het spel zoekt elkaar via openbare brokers (versleutelde berichten) en
STUN-servers voor een directe verbinding (WebRTC). De dedicated server doet dat **niet**: hij luistert op een vaste TCP-poort en een
speler verbindt rechtstreeks met de uitnodigingscode, waar het adres en een eenmalige sleutel in zitten. Er is geen relay en geen
tussenserver, en de server gebruikt geen STUN. Zonder `openbaar` en zonder `upnp` neemt de server zelf geen contact op met iets buiten
je netwerk.

- **Zelfde netwerk (LAN):** poort in de firewall van de server openen, meer niet. De code die in het eigen netwerk werkt staat bij
  `In het eigen netwerk:` als die afwijkt.
- **Over internet:** zet in de router een poortdoorsturing (TCP, de poort uit je config) naar de server, **of** zet `upnp` op `true`:
  de server vraagt de router dan zelf. Lukt dat, dan is de eerste code die voor internet. Werkt UPnP niet (veel routers hebben het uit),
  stuur de poort dan met de hand door en zet het externe adres in `adres`.
- **Firewall:**
  - Windows (opdrachtprompt als beheerder): `netsh advfirewall firewall add rule name="GDE Server" dir=in action=allow protocol=TCP localport=41234`
  - Linux (ufw): `sudo ufw allow 41234/tcp`; (firewalld): `sudo firewall-cmd --permanent --add-port=41234/tcp && sudo firewall-cmd --reload`
  - macOS: bevestig de melding "Wil je inkomende verbindingen toestaan?" bij de eerste start.

## Op de achtergrond draaien

De server doet niets zonder je instellingen; hij schrijft niets weg behalve de bestanden uit je config.

- **Windows (taakplanner, zonder extra download):** `dienst-installeren.bat` in het pakket maakt de taak "GDE Server" die bij het
  inloggen start (`schtasks /Create /TN "GDE Server" /TR "<pad>\start-server.bat" /SC ONLOGON`). Starten: `schtasks /Run /TN "GDE Server"`,
  stoppen: `schtasks /End /TN "GDE Server"`, weghalen: `dienst-installeren.bat verwijder`.
- **Linux (systemd):** `gde-server.service` is een voorbeeld; kopieer het naar `/etc/systemd/system/`, pas de paden en gebruiker aan,
  dan `sudo systemctl enable --now gde-server`. Herstarten: `sudo systemctl restart gde-server`.
- **macOS (launchd):** `nl.gde.server.plist` is een voorbeeld voor `~/Library/LaunchAgents/`; laden met `launchctl load`.
- **Docker (voorbeeld, niet door het project gebouwd):** `Dockerfile.voorbeeld` in het Linux-pakket gebruikt `node:lts-slim`. Open de
  poort met `-p 41234:41234`, zet `adres` op het adres van de host (een container kent dat niet) en monteer een volume voor `staatBestand`.

Als achtergrondtaak is er geen venster om `status` te typen. De uitnodigingscode staat dan in de uitvoer van de taak (het journaal); zet
`uitnodigingInLog` op `false` als je dat niet wilt en deel dan het adres en de poort zelf. De logregels zelf bevatten nooit een adres.

## Updaten

1. Typ `stop` (of stop de taak).
2. Download de zip van de nieuwe release en pak hem uit over de oude map. Laat `server.config.json` en je `staatBestand` staan.
3. Start de server opnieuw. De code is nieuw; spelers moeten ook de nieuwe versie van het spel hebben.

## Veiligheid

- **Standaard privé.** Zonder `"openbaar": true` staat de sessie nergens in een lijst; spelers komen alleen binnen met de code.
- **Wachtwoord.** Een `wachtwoord` laat alleen spelers binnen die het kennen, maar het gaat over de verbinding niet versleuteld mee.
  Deel het buiten het spel en nooit in een screenshot; het is een slot, geen kluis.
- **Geen adressen in logs.** De log noemt alleen aantallen en labels (`speler-2 sloot aan (2 van 8)`); geen IP-adres, geen koppelcode
  en geen spelersnaam. De uitnodigingscode (met het adres) staat alleen op de `UITNODIGING`-regel in je eigen venster.
- **Niets opslaan.** De server bewaart geen spelersgegevens. Met `staatBestand` bewaart hij alleen wereldgegevens (klok, weer, missiefase).
- **Openbare lijst alleen als jij dat kiest.** Met `openbaar: true` gaan naam, aantal spelers en versie naar de openbare brokers, zonder
  adres of wachtwoord (constitution 4 en #438). De rij in de lijst is voor een server zonder speler niet aanklikbaar: spelers sluiten
  aan met de code.
- **Blokkeren is buiten het spel.** `blokkeer speler-3` zet een verbinding eruit en weigert dat token daarna (er is geen adres om te
  blokkeren). Binnen het spel blijft kicken een stem van de spelers; de server heeft geen kickcommando in het spel.
- Het spel is 18+; sessienamen met echte namen of scheldwoorden worden door het spel zelf geweigerd.

## Problemen oplossen

| Melding of verschijnsel | Wat te doen |
|---|---|
| "De configuratie klopt niet" | Lees de regel per veld; `node server/gde-server.mjs --check` toont ze opnieuw. |
| "Poort … is bezet" | Er draait al iets op die poort (misschien een tweede server). Kies een andere `poort`. |
| Een speler kan niet joinen | Staat de poort open in de firewall en de router? Gebruikt hij de nieuwste code (na `herstart` of een nieuwe start is hij nieuw)? Probeer eerst vanaf dezelfde machine of in het eigen netwerk. |
| "Andere versie van het spel" | De speler en de server hebben niet dezelfde versie. Beide updaten; `node server/gde-server.mjs --versie` toont de versie van de server. |
| "Deze sessie heeft een wachtwoord" | De speler moet het wachtwoord invullen bij Meedoen. |
| "Er is geen Node.js gevonden" | Installeer Node.js 22 of nieuwer, of zet `GDE_EXE` op het pad van het geïnstalleerde spel. |
| Spelers buiten je netwerk kunnen niet joinen | Poortdoorsturing in de router ontbreekt of `upnp` werkt niet; zet het externe adres in `adres`. |
| Sessie verschijnt niet in de openbare lijst | `openbaar` staat op `false`, of de openbare brokers zijn niet bereikbaar (zie `logNiveau: "debug"`). |

## Veelgestelde vragen

**Moet ik de wereld of kaart meedownloaden?** Nee. De server heeft geen tegels nodig; spelers laden de wereld zelf.

**Wie is de host?** Niemand van de spelers hoeft dat te zijn. De server is alleen het knooppunt; in het spel zijn alle spelers gelijk.

**Kan ik zelf ook meespelen?** Ja, start het spel als gewone speler en kies Meedoen met de code.

**Wat gebeurt er als de server uitvalt?** Spelers zien het wachtscherm en kunnen terugkomen zodra hij weer draait. Een gecrashte server
herstart niet vanzelf, tenzij je hem als taak of service laat draaien (zie hierboven).

**Kan ik een QR-code krijgen?** Nog niet; de tekstcode is voor nu de manier.

**Bouwen uit de bron?** `node scripts/server_pakket.mjs --platform=windows --versie=<versie>` maakt de zip in `desktop/dist`.
