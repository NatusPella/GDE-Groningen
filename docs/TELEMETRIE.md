# Foutmeldingen en speelgegevens

Wat spel en launcher versturen na toestemming. Besluit en grenzen: [ADR 0130](../.specs-fire/standards/adr/0130-foutmeldingen-en-speelgegevens-met-toestemming.md). Code: `godot/src/Gde.Launcher/Telemetry`, `godot/src/Gde.Game/Privacy`, `godot/src/Gde.Launcher.App/Privacy.cs`.

Bij elke speelgebeurtenis: programma (`game` of `launcher`), versie, besturingssysteem, omgeving (`production` of `debug`) en een willekeurig nummer van deze start.

## PostHog (schakelaar Speelgegevens), `eu.i.posthog.com/batch/`

| Gebeurtenis | Velden | Programma |
|---|---|---|
| `game_started` | | spel |
| `session_ended` | `duration_s`, `last_step` | spel |
| `step_started`, `step_completed`, `step_failed`, `step_skipped` | `step` (id) | spel |
| `side_story_started`, `side_story_finished`, `side_story_failed` | `step` (id) | spel |
| `activity_started`, `activity_finished` | `activity` (id) | spel |
| `cutscene_skipped` | `scene` (id) | spel |
| `performance` (één keer, na 30 s spelen) | `fps_bucket`, `hitches` (beelden boven 100 ms) | spel |
| `launcher_started` | | launcher |
| `game_installed`, `game_updated` | `game_version` | launcher |
| `version_started` | `game_version` | launcher |
| `download_failed` | `game_version`, `reason` (code) | launcher |

## Sentry (schakelaar Foutmeldingen en techniek), `o4512701195550720.ingest.de.sentry.io`

Projecten: spel `gde-groningen`, launcher `gde-launcher` (`gde-game` is ongebruikt). Release `gde-game@X.Y.Z` en `gde-launcher@X.Y.Z`.

| Soort | Inhoud |
|---|---|
| Fouten | type, geschoonde melding, functies met bestandsnaam en regel, OS, videokaart (spel) |
| Logs | fouten en waarschuwingen (eerste regel, geschoond) en mijlpalen: `game.started`, `world.loaded`, `launcher.started`, `version.installed`, `game.launched`, `download.failed` |
| Metingen | `game.load_time`, `game.save_load_time`, `game.fps` (met bak), `game.hitches`, `launcher.install_time`, `launcher.download_failed` |
| Tracing | `app.start`, `save.load`, `frame.hitch` (beeld boven 250 ms tijdens spelen), `launcher.install` met download, controle en uitpakken |

Grenzen per start staan in `TelemetryLimits`. Getimede handelingen gaan bij 1 op de 5 starts mee.

## Nog niet actief: PostHog

Het projecttoken staat nog niet in `PostHog.Token`, dus er gaat niets naar PostHog. Het is een openbaar token dat alleen kan schrijven, maar de geheimenscan (`scripts/publish_check.mjs`) ziet het als geheim. Invullen kan pas nadat de eigenaar daar een uitzondering voor precies deze waarde goedkeurt.

## In te stellen door de eigenaar (dit kan de code niet)

- PostHog: project, Settings, "IP data capture configuration": **Discard client IP data** aanzetten. Zonder dit bewaart PostHog het IP-adres bij de gebeurtenis (`$geoip_disable` houdt alleen de plaatsbepaling tegen).
- Sentry: bij `gde-groningen` en `gde-launcher` onder Security & Privacy **Prevent Storing of IP Addresses** aanzetten (de code stuurt al `0.0.0.0`).
- Sentry en PostHog: geen betaalbudget (PAYG) instellen; boven het gratis volume wordt er dan niets in rekening gebracht. Controleer op de prijspagina wat er bij overschrijding met de gegevens gebeurt.
