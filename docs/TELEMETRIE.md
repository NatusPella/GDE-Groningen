# Foutmeldingen en speelgegevens

Wat spel en launcher versturen na toestemming. Besluit en grenzen: [ADR 0132](../.specs-fire/standards/adr/0132-foutmeldingen-en-speelgegevens-met-toestemming.md). Code: `godot/src/Gde.Launcher/Telemetry`, `godot/src/Gde.Game/Privacy`, `godot/src/Gde.Launcher.App/Privacy.cs`.

Bij elke speelgebeurtenis: programma (`game` of `launcher`), versie, besturingssysteem, omgeving (`production` of `debug`) en een willekeurig nummer van deze start.

## PostHog (schakelaar Speelgegevens), `eu.i.posthog.com/batch/`

| Gebeurtenis | Velden | Programma |
|---|---|---|
| `game_started` | | spel |
| `heartbeat` (na 1 minuut, daarna elke 5 minuten, en als een telefoon het spel pauzeert) | `session_s`, `played_s`, `total_s`, `save_s`, `mode`, `players`, `last_step` | spel |
| `session_ended` | `duration_s`, `played_s`, `total_s`, `save_s`, `mode`, `players`, `last_step` | spel |
| `step_started`, `step_completed`, `step_failed`, `step_skipped` | `step` (id) | spel |
| `side_story_started`, `side_story_finished`, `side_story_failed` | `step` (id) | spel |
| `activity_started`, `activity_finished` | `activity` (id) | spel |
| `cutscene_skipped` | `scene` (id) | spel |
| `performance` (bij elke hartslag en bij afsluiten, over minstens 10 s spelen sinds de vorige) | zie hieronder | spel |
| `launcher_started` | | launcher |
| `game_installed`, `game_updated` | `game_version` | launcher |
| `version_started` | `game_version` | launcher |
| `download_failed` | `game_version`, `reason` (code) | launcher |

### Speeltijd

`session_s` en `duration_s` zijn de tijd sinds de start, `played_s` de tijd die echt is gespeeld (geen menu, film of venster op de achtergrond). `total_s` is alle speeltijd op dit apparaat en `save_s` die van het huidige spel. Die twee telt het spel zelf op in `playtime.json` in de gebruikersmap, alleen zolang Speelgegevens aan staat; uitzetten wist het bestand. Alleen de getallen worden verstuurd, niet welk spel erbij hoort. De hartslag zorgt dat ook een sessie zonder nette afsluiting bekend is.

### Prestaties en apparaat (`performance`)

| Veld | Inhoud |
|---|---|
| `window_s`, `frames` | de periode waarover is gemeten |
| `fps_median`, `fps_bucket`, `frame_ms_median`, `frame_ms_p95`, `hitches` | beeldsnelheid; een hapering is een beeld boven 100 ms |
| `load_s`, `quality`, `mode`, `players` | laadtijd, grafische instelling, alleen of samen |
| `gpu`, `gpu_vendor`, `gpu_driver`, `vram_gb` | videokaart, stuurprogramma en videogeheugen (geheugen alleen op Windows en sommige Linux) |
| `renderer`, `graphics_api`, `api_version` | tekenmethode en grafische laag |
| `cpu`, `cpu_cores`, `ram_gb` | processor en werkgeheugen (afgerond op GB) |
| `os`, `os_version` | besturingssysteem |
| `window`, `screen`, `refresh_hz` | venster, scherm en verversing |
| `disk_free` | vrije ruimte in klassen: `under_5gb`, `5-20gb`, `20-50gb`, `50-200gb`, `200gb_plus` |
| `device_model` (alleen telefoon) | het type, zoals `SM-A536B`; nooit de naam die iemand zijn toestel gaf |

Geen serienummer, machine-id, apparaatnaam of gebruikersnaam. Namen van onderdelen worden geschoond en afgekapt op 80 tekens (`DeviceText`).

## Sentry (schakelaar Foutmeldingen en techniek), `o4512701195550720.ingest.de.sentry.io`

Projecten: spel `gde-groningen`, launcher `gde-launcher` (`gde-game` is ongebruikt). Release `gde-game@X.Y.Z` en `gde-launcher@X.Y.Z`.

| Soort | Inhoud |
|---|---|
| Native crashes (alleen desktop, Sentry SDK) | stack en registers, geladen onderdelen met pad, besturingssysteem, videokaart, processorarchitectuur en -aantal, geheugengrootte, willekeurig nummer van deze start; geen minidump |
| Fouten | type, geschoonde melding, functies met bestandsnaam en regel, OS, videokaart (spel) |
| Logs | fouten en waarschuwingen (eerste regel, geschoond) en mijlpalen: `game.started`, `world.loaded`, `launcher.started`, `version.installed`, `game.launched`, `download.failed` |
| Metingen | `game.load_time`, `game.save_load_time`, `game.fps` (met bak), `game.hitches`, `launcher.install_time`, `launcher.download_failed` |
| Tracing | `app.start`, `save.load`, `frame.hitch` (beeld boven 250 ms tijdens spelen), `launcher.install` met download, controle en uitpakken |

Los van de schakelaars: "Meld dit probleem" in de launcher na een crash stuurt, na het tonen van de inhoud en een ja, één fout (`GameExit`) met versie, OS, videokaart, geheugen, foutcode en een geschoond stukje logboek (ADR 0132, punt 9).

Grenzen per start staan in `TelemetryLimits`. Getimede handelingen gaan bij 1 op de 5 starts mee.

## De SDK voor native crashes

`godot/scripts/fetch_sentry.mjs` haalt sentry-godot 2.6.1 met vaste SHA-256 in `addons/sentry` (niet in git); `package.sh` en `package_launcher.sh` doen dat zelf. Zonder die map (ontwikkeling, tests, Android) doet `NativeCrashes` niets.

## In te stellen door de eigenaar (dit kan de code niet)

- **Vóór de eerste release:** Sentry, bij `gde-groningen` én `gde-launcher`: Project Settings, Security & Privacy, Advanced Data Scrubbing, Add Rule: Method **Replace**, Data Type **Usernames in filepaths**, Source `**`. Zonder die regel staat bij een native crash de Windows-gebruikersnaam in de paden van de geladen onderdelen.
- Sentry, zelfde plek: **Store Minidumps As Attachments** uit laten (standaard; we sturen er geen).
- Voor functienamen in crashes van de motor: de debugsymbolen van Godot 4.8-stable (.NET) uploaden met `sentry-cli debug-files upload`.
- PostHog: project, Settings, "IP data capture configuration": **Discard client IP data** aanzetten. Zonder dit bewaart PostHog het IP-adres bij de gebeurtenis (`$geoip_disable` houdt alleen de plaatsbepaling tegen).
- Sentry: bij `gde-groningen` en `gde-launcher` onder Security & Privacy **Prevent Storing of IP Addresses** aanzetten (de code stuurt al `0.0.0.0`).
- Sentry en PostHog: geen betaalbudget (PAYG) instellen; boven het gratis volume wordt er dan niets in rekening gebracht. Controleer op de prijspagina wat er bij overschrijding met de gegevens gebeurt.
