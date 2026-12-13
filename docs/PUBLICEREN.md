# Publiceren: wat besloten en gedaan is

> **Naslag.** De regels staan in de canonieke spec [`.specs-fire/standards/publicatie.md`](../.specs-fire/standards/publicatie.md); dit document is uitleg en geschiedenis. Bij verschil wint de spec (en bij twijfel `AGENTS.md`).

De repo is sinds 13 november 2026 **publiek** en de marketingpagina staat live
(<https://natuspella.github.io/GDE-Groningen/>); de game-downloads blijven
pre-releases. Wat nog te doen staat, staat als issue:
[#83](https://github.com/NatusPella/GDE-Groningen/issues/83)
(checklist), met #62 (merken en secrets-scan), #72 (social preview, credits),
#57 (webversie) en #64 (Steam). Juridische achtergrond:
[LICENTIES.md](LICENTIES.md). Nieuwe posts en uploads gaan alleen met akkoord
van de eigenaar.

Stand 22-11 (0.65.0): zie [PUBLICATIECHECKLIST.md](PUBLICATIECHECKLIST.md) §12. De speleruitleg voor spelers staat in [SPELERSGIDS.md](SPELERSGIDS.md).

De actuele volgorde, de per-issue checklists en de comment-teksten voor #37, #83, #72, #60, #64,
#65, #62, #63, #57, #59 en #116 staan in [1.0-TRACK.md](1.0-TRACK.md).

## Checklist 1.0: wat de eigenaar nog zelf doet (stand 13-12-2026, 0.70.0)

Besluit eigenaar (13-12): de negen issues onder "Publiceren en 1.0" sluiten met deze checklist; wat daarna nog te doen staat, doet
alleen de eigenaar (een account, geld, een besluit of een echt apparaat), en komt niet meer als issue op het bord. Alles wat een
agent kon doen is gedaan en gemeten; er is niets gepost, geüpload of ingediend. De detailstukken blijven naslag:
[1.0-TRACK.md](1.0-TRACK.md), [PUBLICATIECHECKLIST.md](PUBLICATIECHECKLIST.md), [STEAM-CHECKLIST.md](STEAM-CHECKLIST.md),
[IARC-ANTWOORDEN.md](IARC-ANTWOORDEN.md), [SOCIAL-EN-WEBSITE.md](SOCIAL-EN-WEBSITE.md), [PLAYTESTPLAN.md](PLAYTESTPLAN.md), [ONBOARDING.md](ONBOARDING.md).

**Meting van 13-12 (agent, lokaal, `main` 2bc3167c8):**

| Controle | Uitslag |
|---|---|
| `node scripts/publish_check.mjs --history` | 0 FAIL, 26 WARN (de WARN zijn handmatige of door environment en owner-guard afgeschermde workflows). Was 8 FAIL: `upload-artifact` (een testartifact, geen publicatie) telde ten onrechte als release-upload; een workflow met environment en owner-guard is nu WARN. Test: `publish_check_test.mjs` |
| `node scripts/secrets_scan.mjs` | 0 treffers (werkboom en 12.779 commits) |
| `node scripts/text_audit.mjs` / `merkenregister_check.mjs` | 0 bevindingen / 47 rijen, 0 afwijkingen |
| `node scripts/steam_test.mjs` / `release_builds_test.mjs` | 126/126 / 37/37 ok |
| `node steam/make-steam-files.mjs --check` | actueel: 261 prestaties (23 verborgen), gelijk aan `game/js/achievements.js` |
| `node scripts/spec_check.mjs` | 77 verwijzingen, 24 tellers, 0 fouten |
| `node scripts/audio_herkomst.mjs` | 20 stemclips zonder `tts.json`-regel (`voicelines/atc/atc_ballon*`): geen publicatieblokkade, wel herkomst die de TTS-werkstroom nog moet loggen |

Niet vervangen: `gitleaks detect` vlak voor een echte 1.0 (staat hier niet geïnstalleerd).

| Issue | Klaar in de repo | Alleen de eigenaar |
|---|---|---|
| **#83** Publiceren: checklist | Dit blad; instellingen en volgorde in PUBLICATIECHECKLIST §2 en §4; de meting hierboven | De instellingen op GitHub afvinken (branch protection, Dependabot-alerts, private vulnerability reporting, Pages-bron) |
| **#72** Social preview, website, credits | `docs/social-preview.png` (1280x640), generieke disclaimer in README, NOTICE en credits, `website/` met `pages.yml` (marketingpagina staat live) | Social preview uploaden (Settings > Social preview); het website-veld op de Pages-URL zetten; de credits van een gameontwikkelaar en een uitgever staan niet meer in de repo (de disclaimer is generiek) |
| **#65** 1.0 | Eindspel als checklist in [RELEASEN.md](RELEASEN.md) ("1.0.0-release"): twee weken alleen bugfixes, trailer definitief, versie 1.0.0 in `desktop/package.json`, `android` en CHANGELOG, builds via `release.yml`/`release_builds.mjs`, webversie, hashes | Het startmoment van de bugfixperiode kiezen, de definitieve trailer goedkeuren, de release publiceren (environment `release` vraagt zijn akkoord) |
| **#64** Steam | Regelcheck: STEAM-CHECKLIST §1 (leeftijd 18+, winkelpagina, maten van alle beelden, geen merken, AI-melding). SteamPipe: `steam/scripts/*.vdf`, `copy-builds.mjs`, `make-build-vdf.mjs` (droog: `"Preview" "1"`). Achievements: `steam/achievements.json` (261, verborgen gemarkeerd, API-naamvoorstel per prestatie), Steam Input-actiebestand. Alles bewaakt door `steam_test` | $100-besluit en Steamworks-account; app-id en depot-ids invullen met `make-build-vdf.mjs`; in Steamworks de prestaties aanmaken met de API-namen uit `achievements.json`; de upload (`steamcmd`, eigen bouwaccount met Steam Guard); overlaytest (Shift+Tab) en Deck-test op een echt apparaat; zelf live zetten |
| **#63** YouTube | Kanaalteksten, tags, brandingbeelden en uploadchecklist in `docs/youtube/kanaal.md`; trailerscripts in `docs/youtube/trailers.md` | Kanaal aanmaken, branding en video's uploaden; besluiten over shot 11 (lege vitrine) |
| **#62** Merken, secrets-scan, muziekproduct | Meting hierboven; merkenregister; audio-herkomst | De merkenregisters (EUIPO, TMview, BOIP) met de hand doorzoeken (zoektermen in MERKENCHECK.md, ca. 15 min); het muziekproduct in LICENTIES.md §4.3 invullen; laten staan of herschrijven van de naam in de historie |
| **#60** IARC | Antwoorden en onderbouwing in IARC-ANTWOORDEN.md en LEEFTIJD.md (doel PEGI 18 / USK 18; ook voor de Steam Content Survey) | De vragenlijst invullen en indienen (accounthouder) |
| **#59** Onbekende spelers en controllers | Draaiboek in ONBOARDING.md en PLAYTESTPLAN.md; controllerlogica en -audits in de suite (`pad_input_audit`, `controller_dom_test`) | Testers uitnodigen, Xbox-, PlayStation- en Deck-controllers proberen; de feedback komt in een volgende versie mee |
| **#116** Playtest | Het releaseproces (`release.yml`, `desktop/release.sh`) plaatst per pre-release een comment met de link | Testers aanspreken en reacties beoordelen; dit blijft een lopend gesprek, geen issue om te sluiten voor 1.0 |

Menselijke controles die geen agent kan doen (#353, #357, #358): wat meetbaar is, is gemeten (niveaus en clipping:
`audio_volume_test`, `audio_peaks_test`, `weapon_audio_test`, `audiosirene_test`; Gronings: woordenlijst en spellingcontrole in
`DIALECT-CONTROLE.md`); de luisterronde en de nalezing door een kenner komen met de volgende versie mee en blokkeren niets.

## Gedaan (stand 15-17 okt 2026, 0.34)

- **Licenties:** code GPL-3.0-or-later (`LICENSE`), eigen inhoud CC BY-NC-SA 4.0
  (`LICENSE-CONTENT.md`, ook voor spelteksten in `game/js/*lines.js` e.d.),
  naam en logo voorbehouden. Werk van derden in `NOTICE.md` en `licenses/`.
  AI-stemmen en -muziek worden aangeboden "voor zover er rechten op rusten";
  juridische nalezing is gedaan (#38).
- **Bijdragen:** `CONTRIBUTING.md` en het PR-sjabloon: bijdragers houden hun
  auteursrecht, geven GPL / CC BY-NC-SA en een brede licentie aan NatusPella
  (zodat een betaalde Steam-versie kan), met `Signed-off-by`.
- **Namen:** alles heet GDE; interne namen zijn in 0.29 omgezet (`gde-*`
  opslagsleutels met migratie in `game/js/storagekeys.js`, userData-map,
  appId, IPC, env). Bewust gehouden: de disclaimer, de migratiecode en
  haar test, oude CHANGELOG-regels.
- **Secrets:** geen sleutels in boom of historie (gecontroleerd op 3 en 15
  okt over alle commits en branches); `.env` nooit gecommit en genegeerd;
  de OpenRouter-sleutel is vervangen (#36); `.claude/` staat in `.gitignore`.
- **Historie herschreven** (15 okt, met akkoord) met `git filter-repo`:
  alle commits en tags staan op NatusPella met het noreply-adres; werknaam
  en werkadres, de Esri-luchtfoto (`data/satellite_reference.jpg`, mag niet
  herverspreid worden), oude Sikkom-audio, oud icoon en verwijzingen naar
  een echte persoon zijn eruit. Force-push van `main` en tags gedaan; een
  lokale back-up (mirror) staat buiten de repo. Oude kloons niet meer
  gebruiken. Releases zijn opnieuw gekoppeld; `git log --all --format='%ae'`
  geeft alleen het noreply-adres.
- **Persoonsgegevens:** geen persoonsnaam, werkadres of thuispad in
  getrackte bestanden; speeltester alleen bij bijnaam. OSM-exports in `data/`
  bevatten publieke zakelijke contactgegevens onder de ODbL: acceptabel.
- **Afhankelijkheden:** Dependabot-meldingen in `desktop/package-lock.json`
  en `android/package-lock.json` (alleen ontwikkeltools) zijn opgelost met
  `overrides` in `desktop/package.json` en `android/package.json`; stand en
  opruimregel in [RELEASEN.md](RELEASEN.md#npm-audit-build-tooling-en-android-cli).
- **Grootte:** niets boven de 50 MB-waarschuwing van GitHub (grootste:
  `data/groningen_raw.json` 32,5 MB, `game/citymap.json` 11 MB, muziek 3-4 MB
  per nummer); opruimen van oude data in #76.
- **Releases:** pre-releases "GDE Groningen x.y.z" met een
  "niet ondertekend"-waarschuwing; Linux-build optioneel met `--linux`.
  De webzip wordt lokaal gemaakt en nergens heen geüpload (keuze: #57).

## Voorbereiding publiek maken (18 okt 2026, #62 en #83)

- **Secrets-scan** (lokaal, zonder gitleaks, die niet is geïnstalleerd): `git grep`
  op de boom en `git log --all -G<patroon>` over alle 1424 commits en
  branches, op patronen voor OpenRouter/OpenAI-, Google (`AIza`), GitHub-,
  AWS- en Slack-sleutels, privésleutelblokken en `sleutel/secret/token/
  wachtwoord = "waarde"`. **Geen treffers**; geen `.env`, `.pem`, `.p12`,
  `.keystore` of `id_rsa` ooit in de historie. Alleen de naam
  `OPENROUTER_API_KEY` komt voor (scripts lezen hem uit de omgeving, en
  deze docs). Dit vervangt gitleaks niet: draai `gitleaks detect` nog
  een keer vlak voor Public.
- **Auteursnamen:** alle commits hebben het noreply-adres; als weergavenaam
  staan "NatusPella" en "Alexander Buist" (de eigen echte naam van de
  eigenaar, nog in een deel van de historie). Beslissing voor de eigenaar of
  dat blijft (Constitution 4 noemt alleen credits) of met `--mailmap` wordt
  herschreven.
- **Dependabot:** `.github/dependabot.yml` (npm, `/desktop`, wekelijks)
  toegevoegd; alerts en security updates zet de eigenaar aan in de settings.
- **Merkenregister:** zie [MERKENCHECK.md](MERKENCHECK.md); de registers zijn
  niet bevraagbaar zonder browser en moeten met de hand (15 minuten).

## Tweede ronde voorbereiding (18 okt 2026, #37, #62, #83)

- **Merkenregister:** [MERKENREGISTER.md](MERKENREGISTER.md) (naam, verzonnen
  namen, bewust afwezige merken, audit). De audit `scripts/text_audit.mjs`
  geeft nu 0 bevindingen (13 detectielijsten en platformnamen op de allowlist,
  met reden).
- **Geluid en muziek:** herkomst vastgelegd in
  [LICENTIES.md](LICENTIES.md) (§2): effecten zelf gesynthetiseerd zonder
  samples; muziek en stemmen komen van Google Gemini. Het precieze muziekproduct
  is nog niet vastgelegd (eigenaar).
- **Secrets en historie:** opnieuw gescand over boom en alle commits (bestanden
  en regelnummers, geen waarden): geen treffers, geen `.env`, sleutel- of
  certificaatbestanden ooit gecommit.
- **Persoonsgegevens:** een echte voornaam in een kopregel van
  `FEEDBACK-SPEELTEST-1.md` is vervangen. De OSM-extracten in `data/` bevatten
  zakelijke e-mailadressen en telefoonnummers uit OSM-tags (ook enkele
  gmail.com/home.nl-adressen van kleine bedrijven); de eigenaar beslist of die
  tags eruit gaan voordat de repo publiek wordt (ze zitten ook in de historie).
- **Auteursnaam in de historie:** 558 commits hebben nog "Alexander Buist" als
  naam (zelfde noreply-adres); zie hierboven.
- **Licenties van derden:** three.js, Bebas Neue en Big Shoulders Display staan
  met tekst in `licenses/`; AHN/PDOK (CC0) is nu ook in NOTICE en de aftiteling
  vermeld; OSM, 3DBAG ongewijzigd.

## Procedures voor later

- **Historie opnieuw herschrijven** (alleen na akkoord, bijv. voor #76): in een
  verse `git clone --no-local`, `git filter-repo` met `--mailmap` of
  `--invert-paths`, controleren met `git log --all`, daarna `origin`
  opnieuw instellen en force-pushen; oude kloons en worktrees weggooien;
  tags en Releases opnieuw koppelen. Eén keer doen, vóór iemand anders kloont.
- **Pages** (als gekozen): bron "GitHub Actions" met een workflow die
  `game/` publiceert; three.js en het lettertype meevendoren (zoals
  `desktop/build.mjs`) zodat de pagina geen CDN's gebruikt; Pages-limiet
  1 GB, ~150 MB audio past; Pages serveert geen Git LFS.
- **Steam:** `steam/` heeft SteamPipe-sjablonen en een kopieerscript
  (`steam/README.md`); gebruik voor `steamcmd` een apart account met alleen
  buildrechten.

## Derde ronde (18 okt 2026, #37, #60, #62, #72, #83)

Alleen bestanden en checklists; niets openbaar gemaakt, geüpload of gepost.
- Automatische publicatiecheck: `scripts/publish_check.mjs` (+ test).
- Checklist met beslissingen voor de eigenaar: [PUBLICATIECHECKLIST.md](PUBLICATIECHECKLIST.md).
- Privacy en credits: [PRIVACY-EN-CREDITS.md](PRIVACY-EN-CREDITS.md); social preview en
  websitetekst: [SOCIAL-EN-WEBSITE.md](SOCIAL-EN-WEBSITE.md); IARC-aanvulling voor samen spelen in
  [IARC-ANTWOORDEN.md](IARC-ANTWOORDEN.md).
