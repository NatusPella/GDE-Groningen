# GitHub Actions: wat er draait, wanneer en wat het kost

> **Naslag** (#1505). De regels voor releasen staan in [`.specs-fire/standards/publicatie.md`](../.specs-fire/standards/publicatie.md) en [RELEASEN.md](RELEASEN.md); dit document zegt welke workflows er zijn en hoe je ze start.

De repo is publiek (sinds 21-11), dus de standaard GitHub-hosted runners (Linux, Windows, macOS) zijn gratis; minuten tellen niet tegen een maandbudget (besluit eigenaar, 12-12). Wat wél beperkt is, staat onder "Limieten en beleid". Het uitgangspunt: wat de pc tijd, schijf of tokens kost, draait in Actions. Elke job heeft een tijdslimiet (maximaal 6 uur), een `concurrency`-groep die een oudere run van dezelfde branch annuleert, en npm-caching (`actions/setup-node` met `cache: npm`).

`gh` staat op Windows op `"/c/Program Files/GitHub CLI/gh.exe"`. Een nieuwe workflow is pas met `gh workflow run` te starten als hij op `main` staat; daarvoor hebben `world-build` en `smoke-windows` een push-trigger op de proefbranch `ci/actions` (`git push origin <branch>:refs/heads/ci/actions`; die branch blijft staan).

## Overzicht

| Workflow | Start | Doet | Duur (gemeten) |
|---|---|---|---|
| `test.yml` (Tests) | nu: elke push (`**`), fork-PR's en met de hand (doelbeleid: `main`, `ci/integratie`, `ci/release-proef` en `ci/zware-audits`) | de volledige testsuite in 4 delen + rapport | zie onder |
| `world-build.yml` | met de hand; push naar `main` die de wereldbouw raakt | ruwe OSM-data, wereld bouwen, wereldtests, `gde-world.tgz` | zie onder |
| `godot.yml` | PR naar `main` en `godot/main`, push naar `main`, `godot/main` en `ci/godot-test-*`; met de hand; door `godot-release.yml` | Godot-port: geheimenscan, `spec_check`, `godot_workflow_test`, `dotnet build` en de tests op Linux, zonder wereld | ca. 1,5 min zonder de repocontroles (26-12); daarmee nog niet gemeten |
| `godot-beelden.yml` | push naar `ci/godot-beeld-*`; met de hand (pas op `main`) | screenshots van de Godot-port onder Xvfb, artifact `godot-beelden` | ca. 60 min (27-12) |
| `godot-release.yml` | tag `vX.Y.Z` (of `-proef.N`), push naar `ci/godot-release-proef`, met de hand (pas op `main`) | release van de Godot-port, zie "Godot-port" | droogloop eerst op 27-12; publiceren nog nooit gedraaid |
| `smoke-windows.yml` | met de hand | gestagede build met een wereld starten in Electron op Windows (`GDE_DEV=1`, wegwerpprofiel) | ca. 2,5 min |
| `beeld.yml` | met de hand; beleid: push naar `ci/beeld-*` en `ci/integratie` | scenes uit `scripts/beeld/scenes.json` in Electron onder Xvfb naar screenshots, artifact `beeld` (zie Beeldservice) | nog niet gemeten |
| `samen-vensters.yml` | met de hand; push naar `ci/samen-**` | de Samen-spelen-testbank (`scripts/coop/testbank.mjs`) met een host en 1 of 2 gasten als echte Electron-vensters onder Xvfb, per suite een keuring en beelden, artifact `samen-vensters` (zie Samen spelen in vensters) | nog niet gemeten |
| `release.yml` (Release) | een tag `vX.Y.Z` (echt), `vX.Y.Z-proef.N` (proef), een push naar `ci/release-proef` (droogloop), of met de hand | de hele release: controles, gate-bewijs, tests, wereld, vier platformbuilds, notities, pre-release, updatebestand, comment op #116, Pages | zie "Release" |
| `zware-audits.yml` (Zware audits) | push naar `main` en met de hand | `drive_audit`, `network_drive_test`, `ring_probe`, `province_test`, `junction_sim_test`, `seat_audit` en de Electron-verhaaltest onder Xvfb, niet-blokkerend | zie "Zware audits" |
| `perf-laadmeting.yml` | push naar `ci/**` die de workflow raakt; met de hand | A/B-laadmeting van bouwvarianten (`base`, `min`, `bun`) met `scripts/perf/loadcheck.mjs` in Electron onder Xvfb, niet-blokkerend (exit 1), artifact `perf-laadmeting` | nog niet gemeten |
| `perf-metingen.yml` | push naar `ci/**` die de workflow of `scripts/perf/metingen_alles.txt` raakt; met de hand | prestatiemetingen (`soak`, `haperen`, `shaders`, `popin`, `verkeer`, `bench`) in Electron onder Xvfb, niet-blokkerend (exit 1), artifacts `perf-metingen-*` | nog niet gemeten |
| `windows-release.yml`, `mac-release.yml`, `linux-release.yml`, `android-release.yml` | met de hand (terugval via `scripts/release_builds.mjs`) of aangeroepen door `release.yml` | de platformbuilds van een bestaande release, of (aangeroepen) als artifact in de run | zie RELEASEN.md |
| `windows-build.yml`, `mac-build.yml`, `linux-build.yml`, `android-build.yml` | alleen aangeroepen (`workflow_call`) | de platformbouw zonder schrijfrechten | zie "Release" |
| `godot-pakket.yml` | push naar `ci/godot-pakket-*`; met de hand (pas op `main`); door `godot-release.yml` | pakketten van de Godot-port (Windows, Linux, macOS, Android) als artifact, rookproef op Linux; geen release | ca. 20 min met een bestaande wereld (27-12: bakken 10, pakken 8) |
| `godot-rook.yml` | push naar `ci/godot-android-proef`; met de hand (pas op `main`) | rooktest van de pakketten: Windows (zip en installer), Linux, macOS, de launchers en de Android-APK in een emulator; artifacts `rook-*` (3 dagen) | nog niet gedraaid |
| `world-publish.yml` | met de hand (eigenaar) | `gde-world.tgz` aan een bestaande release hangen | zie "Wereld bouwen" |
| `pages-deploy.yml`, `pages.yml`, `android-branch.yml` | met de hand; `pages-deploy.yml` ook aangeroepen door `release.yml` | publicatie van de webversie en de Android-branchbouw | zie RELEASEN.md |

## Limieten en beleid

Gelezen op docs.github.com (13-12; de getallen kunnen veranderen, lees de bron opnieuw voor je erop bouwt): [Actions limits](https://docs.github.com/en/actions/reference/limits) en [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

**Kosten.** Op een publieke repo zijn de standaard runners (`ubuntu-latest`, `windows-latest`, `macos-latest`) gratis; de oude telling van 2000 minuten per maand met factoren (Linux 1x, Windows 2x, macOS 10x) gold voor de privé-repo en is historie. *Larger runners* worden altijd betaald en gebruiken we niet: zet nooit een `runs-on` met een groot-runnerlabel in een workflow.

**Limieten die wel tellen (Free-plan).**

| Limiet | Waarde | Gevolg voor ons |
|---|---|---|
| Gelijktijdige jobs | 20, waarvan hooguit 5 macOS | Wat erboven komt staat in de wachtrij (`queued`); dat gaf uren wachten. Dit is de echte beperking |
| Duur van een job | 6 uur | `world-build` (ca. 1 uur 55 min klokduur) past ruim |
| Duur van een run | 35 dagen | geen probleem |
| Matrix | 256 jobs per run | `test.yml` gebruikt 4 of 8 |
| Re-runs van een run | 50 | niet opnieuw proberen in een lus |
| Nieuwe workflow-runs | 500 per 10 s per repo | geen scripts die tientallen runs tegelijk starten |
| Artifact-opslag | 500 MB op Free | **Onzeker of dit voor publieke repo's geldt**; we staan op ca. 51 GB (13-12) zonder dat dit tot nu toe een weigering gaf. Behandel het als een mogelijke grens en houd artifacts klein en kort |
| Cache | 10 GB per repo | We zaten op 10,8 GB: GitHub verwijdert dan de oudste caches, ook de ruwe-data-cache van `world-build` (die bouwt dan opnieuw uit Geofabrik of het vastgepinde release-asset). Ook de cache heeft rate limits |

**Beleid (vanaf 13-12).**

1. **Wanneer wat draait.** `test.yml` alleen op `main`, `ci/integratie`, `ci/release-proef` en `ci/zware-audits` (en fork-PR's en met de hand); `beeld.yml` alleen op `ci/beeld-*` en `ci/integratie`; de meetmachine (en perf) alleen op `ci/meting-*`; `world-build.yml` alleen op `main`, `ci/integratie` en `ci/actions`. Squadbranches draaien dus geen volledige suite: dat doet de coördinator op `ci/integratie`. De triggers in de `.yml`-bestanden volgen dit beleid; wijkt een bestand af, dan is het bestand de stand van nu en dit beleid het doel.
2. **Pushen in batches.** De coördinator pusht squadbranches niet allemaal tegelijk. Voor een batch: `node scripts/ci/actions_slots.mjs --max=14` (telt de lopende en wachtende jobs; exit 0 = ruimte, 1 = vol; `--repo=owner/naam` en `GH=<pad naar gh>` kunnen). Een push naar dezelfde ref annuleert zijn lopende run (`concurrency`): push dus niet terwijl een run van die branch loopt, anders gaat het werk van die run verloren.
3. **Weinig parallelle jobs.** Elke workflow houdt zijn aantal gelijktijdige jobs laag: geen grotere matrix dan nodig, en de goedkope controles eerst (`needs:`), zodat een rode statische poort de dure jobs niet start.
4. **Artifacts en caches kort.** `retention-days`: grote artifacts (wereld, ruwe-data-cache) 7 dagen, `testrapport` en `beeld` 7, `meetmachine-*` 7 en de referentie 30; releasebijlagen in een run (de platformbuilds) blijven 14 dagen. Ruim oude artifacts en caches op (`gh api -X DELETE repos/NatusPella/GDE-Groningen/actions/artifacts/<id>`, `gh cache list` en `gh cache delete`); de wereld voor de gate en de zware audits komt dan uit het release-asset (`scripts/ci/fetch_world.sh` valt daarop terug).
5. **Een release start alles tegelijk.** Een tag draait Windows, macOS, Linux en Android parallel (na `tests` en `wereld`). macOS mag maar 5 jobs tegelijk: plan een release dus niet naast zware beeldruns of een batch pushes, en start ook geen tweede release.
6. **Een mislukte run mailt de eigenaar.** Houd runs daarom niet onnodig rood: een meetfout of een niet-blokkerende audit maakt de run niet rood (zie "Wanneer een run rood wordt"). Branches die geen volledige suite draaien mailen ook niet.

### Wanneer een run rood wordt

GitHub mailt de eigenaar bij elke mislukte run. Beleid: rood betekent dat er iets stuk is, niet dat een meting of audit een slecht cijfer gaf. Rood: een falende test in `test.yml` (op de branches waar hij draait), een mislukte bouw of publicatie in een release, een workflowfout. Niet rood: de zware audits (`continue-on-error`, de uitslag staat in het rapport), de zachte wereldtests van `world-build.yml` (`zacht: true`) en de meetmachine (fps onder een drempel, afwijkingen in de beeldregressie: de uitslag staat in de samenvatting en het artifact, de run blijft groen). Meet een onderdeel niets, dan is dat wel een fout. Wie een workflow toevoegt, volgt dit; de bestaande workflows volgen het beleid waar ze de uitslag niet al zo melden (de meetmachine-stap meldt een drempeloverschrijding nu nog met exit 1, tot de coördinator dat omzet).

## Release (`release.yml`)

De coördinator zet alleen een tag; Actions doet de rest (#1505). Voor een echte release:

1. **Lokaal, de enige dingen die niet in Actions kunnen:**
   - de releasegate draaien en de AI-code-review doen (ADR 0034). De reviewers hebben een sleutel nodig die niet in Actions mag staan (constitutie 5), dus dit blijft lokaal: `node scripts/release_gate.mjs --stage=auto --from=<vorige tag>`, reviewen, `--stage=review --finalize`;
   - het bewijs vastleggen: `node scripts/release_gate.mjs --export-evidence` schrijft `release/gate-bewijs.json` (het gate-rapport zonder lokale paden). Commit dat bestand. Samen met `release/owner-review.json` is dit wat Actions keurt;
   - de versie ophogen: `node scripts/release/bump_version.mjs minor|patch` (zet `desktop` en `android` package en lock gelijk) en de sectie `## [X.Y.Z] - datum` in `CHANGELOG.md` schrijven;
   - commit, push naar `main`, wacht op een groene Tests-run, en dan: `git tag vX.Y.Z && git push origin vX.Y.Z`.
2. **In Actions (`release.yml`):**
   1. `plan`: de tag moet `vX.Y.Z` zijn, de versies in `desktop/` en `android/` (package en lock) moeten gelijk zijn en de changelogsectie moet gevuld zijn (`scripts/release/ci_checks.mjs`); bepaalt de vorige release en of de wereld opnieuw moet.
   2. `bewijs`: `release_gate.mjs --verify --file=release/gate-bewijs.json --allow-release-commit` (het bewijs moet groen zijn op de code-commit; daarna mogen alleen release-metadata, de changelog en de bewijsbestanden zijn veranderd), plus `rules_audit --from=<vorige release>`, `spec_check`, `text_audit` en `secrets_scan --require-history`. **Zonder groen bewijs faalt een echte release** (bij een proef of droogloop alleen een melding).
   3. `tests`: `test.yml` als aanroep (vier delen op Linux en op Windows).
   4. `wereld`: `gde-world.tgz` van de vorige release als de wereldbouw sinds die release niet is aangeraakt (dezelfde paden als de push-trigger van `world-build.yml`); anders `world-build.yml` (ca. 45 tot 55 min). Met de hand te sturen via `wereld_bron` (`auto`, `vorige`, `bouwen`, `run` met `wereld_run`).
   5. De vier platformbuilds, parallel, uit dezelfde commit en dezelfde wereld, als artifacts: Windows (installer, zip, portable) op `windows-latest`, macOS-dmg op `macos-latest`, Linux (AppImage, zsync, tar.gz) en Android-debug-APK op `ubuntu-latest`. Het zijn de `*-build.yml` (alleen `contents: read`, resultaat als artifact). De gelijknamige `*-release.yml` voor een losse start roepen dezelfde bouw aan en uploaden daarna in een aparte taak `publiceren`.
   6. `notities`: `scripts/release/release_notes.mjs` bouwt de notities en `SHA256SUMS.txt`, en controleert dat er geen `@`-vermelding in staat.
   7. `publiceren` (environment `release`, alleen de eigenaar): maakt de pre-release met de notities, alle bijlagen, `SHA256SUMS.txt`, `gde-world.tgz` en `CHANGELOG-X.Y.Z.md`; probeert `update/latest.json` bij te werken (de regelset op `main` laat alleen de eigenaar schrijven: meestal meldt de run een waarschuwing en draait de coördinator daarna `node scripts/update_manifest.mjs vX.Y.Z --push`); zet de comment met de playtesters op #116.
   8. `pages`: `pages-deploy.yml` als aanroep, alleen na een geslaagde echte release.

**Releasenotities** (afspraak eigenaar 13-12): kop en korte samenvatting; installatieregels; **wat is getest en wat niet** (stand van de gate per fase, de AI-review, de testuitslag in Actions en een vaste lijst met wat niet is bewezen); de downloads met grootte en sha256; en de **volledige** changelogsectie in het Nederlands. GitHub weigert notities boven 125.000 tekens (HTTP 422). Past de sectie daar niet in (0.70.0: 136 kB), dan wordt hij op een regelgrens ingekort met een verwijzing, en staat de volledige log als bijlage `CHANGELOG-X.Y.Z.md` op de release; er staat dus nooit alleen een link. Geen namen of `@`-vermeldingen in de notities; die staan alleen in de comment op #116. `desktop/release.sh` (de lokale terugval) bouwt zijn notities met dezelfde module.

**Proeven.** Elke wijziging aan de workflows beproef je zonder echte release:
- *Droogloop:* push naar `ci/release-proef` (of `workflow_dispatch` met `dry_run` aan). Alles draait, er wordt niets gepubliceerd; de notities staan in de samenvatting en in het artifact `releasepakket`. Het gate-bewijs mag dan rood zijn (de stap meldt het).
- *Proeftag:* `git tag v<huidige versie>-proef.1 && git push origin v<huidige versie>-proef.1`. Maakt een pre-release met de titel "PROEF ...", zonder updatebestand, comment op #116 en Pages. Opruimen: `gh release delete <tag> --cleanup-tag --yes`.
- *Herhalen:* mislukte run op een echte tag? Los het op in een nieuwe commit op `main`, verplaats de tag niet; start `workflow_dispatch` met `dry_run` uit op de tag (de run bouwt uit de tag, dus een fout in de workflow zelf vraagt een nieuwe tag of een nieuwe patch).

**Rechten en geheimen.** Alleen de standaard `GITHUB_TOKEN`, met per taak de minimale rechten (`contents: write` alleen waar iets op de release komt; `pages: write` alleen bij Pages; `id-token: write` bij Pages en, met `attestations: write`, alleen in de taken `publiceren` voor de herkomstverklaring (build provenance, openbaar Sigstore-logboek); bouwtaken hebben alleen `contents: read`). Elke taak heeft de owner-guard (`github.actor == github.repository_owner`) en `publiceren` hangt voor een echte release aan het environment `release` (verplichte beoordelaar: de eigenaar keurt de run goed in GitHub; een proef, die alleen een als PROEF gemerkte pre-release maakt, draait zonder die goedkeuring in het environment `build`). Geen acties buiten de hoofdversies, geen `${{ github.event.* }}` of invoer in een `run:` (alleen via `env:`), en `release.yml` schrijft zelf geen cache. Wat ontbreekt:
- **Code signing:** er zijn geen Apple- of Windows-certificaten, dus de dmg, de Windows-bestanden en de AppImage zijn niet ondertekend en niet genotariseerd. De notities zeggen dat. Ondertekenen kan pas met geheimen van de eigenaar (`CSC_LINK`, `CSC_KEY_PASSWORD`, Apple-sleutel) die hier bewust niet zijn verzonnen.
- **De AI-review en de TTS-sleutel (OpenRouter)** staan niet in Actions (constitutie 5; ADR 0034): de review is lokaal en alleen het bewijs gaat de repo in.
- **Environment `release` zonder beoordelaar:** zolang de eigenaar er geen verplichte beoordelaar op zet, is de owner-guard het enige slot (zie RELEASEN.md). `main` is met een regelset alleen voor de eigenaar: het bijwerken van `update/latest.json` uit de run wordt daarom geweigerd (waarschuwing in de run); draai dan `node scripts/update_manifest.mjs vX.Y.Z --push` zelf.
- **De wereld uit Actions is niet bit-voor-bit de lokale** (andere Geofabrik-datum, zie "Bekende afwijkingen"). Daarom hergebruikt `auto` de wereld van de vorige release zolang de wereldbouw niet is aangeraakt; pin de ruwe data (zie hierboven) voordat je een in Actions gebouwde wereld uitbrengt.

## Godot-port (`godot.yml`, `godot-beelden.yml`, `godot-pakket.yml`, `godot-release.yml`)

**Godot zelf** wordt alleen in deze workflows gedownload (nieuw ten opzichte van het JavaScript-spel): `.github/actions/godot-setup` haalt Godot 4.8 (.NET) en zo nodig de exportsjablonen (ca. 1,1 GB) van `github.com/godotengine/godot-builds`, met vaste versie en sha256. Een nieuwe Godot-versie is daar aanpassen, samen met `Godot.NET.Sdk` in `Gde.Game.csproj`. Voor de export komen de .NET-runtimepakketten van nuget.org; de beelden installeren Xvfb en Mesa met `apt-get`.

**AppImage.** De Linux-taak van `godot-pakket.yml` haalt appimagetool 1.9.1 en de type2-runtime 20251108 van GitHub op, met
sha256, maakt `GDE-Groningen-X.Y.Z-x86_64.AppImage` met `godot/scripts/appimage.sh` en start hem met de data-zips ernaast.

**Gelijktijdig en bewaren.** Een releaserun gebruikt hooguit een stuk of tien jobs tegelijk, waarvan twee op macOS: binnen de
grens van het gratis plan (20, waarvan 5 macOS); start er geen zware beeldruns naast. De pakketten (samen ca. 6 GB) blijven
3 dagen als artifact staan; na de publicatie staan ze bij de release. `godot.yml` bewaart de NuGet-pakketten in de cache,
`godot-pakket.yml` de luchtfoto's. Godot en de exportsjablonen worden elke keer opnieuw gehaald: ze zijn te groot voor de
cachegrens van 10 GB en het ophalen van GitHub is snel.

**De wereld** staat niet in git. `.github/actions/godot-wereld` pakt `gde-world.tgz` uit een artifact van de run, een `world-build`-run of een release (standaard de nieuwste), dezelfde bronnen als het JavaScript-spel. De hele wereld wordt daarna in de run gebakken (`godot/scripts/bake.sh` naar `godot/data/wereld`, ADR 0111, met Node, de vastgepinde three.js en de luchtfoto van PDOK voor de tegels die nog geen grondkleur hebben). Zonder wereld slaan de wereldtests zichzelf over.

**Proeven** (de coördinator pusht):

| Workflow | Branch |
|---|---|
| `godot.yml` | `git push origin <branch>:refs/heads/ci/godot-test-<naam>` |
| `godot-beelden.yml` | `ci/godot-beeld-<naam>` |
| `godot-pakket.yml` | `ci/godot-pakket-<naam>` |
| `godot-release.yml` (droogloop) | `ci/godot-release-proef` |
| `godot-rook.yml` | `ci/godot-android-proef` |

Elke push naar zo'n branch start ook `test.yml` en `klein.yml`.

**Rooktest (`godot-rook.yml`).** Bouwt de pakketten met `godot-pakket.yml`, pakt ze uit of installeert ze zoals een speler en start ze: `godot/scripts/smoke_desktop.sh` (titelscherm, nieuw spel, launcher) en `smoke_android.sh`. De APK is een debug-APK met x86_64 erbij; de release-APK blijft arm64. De runners hebben geen grafische kaart: de rooktest zegt niets over snelheid, beeldkwaliteit of gedrag op een echte telefoon, en ook niet over het kiezen van de zips op Android (de gegevens worden met `adb` neergezet). De macOS-jobs, ook het macOS-pakket in `godot-pakket.yml`, draaien op `macos-15-intel` (de arm64-runners van `macos-latest` gaven zes runs lang niet op tijd een runner); ze bewijzen alleen de x86_64-helft van het universele pakket. Android draait twee keer: op OpenGL (Vulkan uit in de emulator, `-gpu swangle`: de oude OpenGL ES van SwiftShader zelf kan de scèneshader van Godot niet linken), dat oordeelt, en op de software-Vulkan van de emulator, dat alleen waarschuwt. Na een mislukking start Android nog een keer met `godot/scripts/android_exit_trap.c` voorgeladen om vast te leggen wie het proces beëindigt (`*-exit-stack.txt`). Elke `adb`-aanroep heeft een tijdslimiet. De Android-emulator krijgt 6 GB en drie cores en de runner 8 GB extra wisselgeheugen; bij een mislukking zet de stap "Diagnose bij mislukking" `emulator.log` en het geheugen van runner en toestel in de joblog. Op Windows mag de laatste opname van het nieuwe spel nog het openingsgordijn zijn (waarschuwing). Geeft Windows of macOS geen beeld, dan draait het spel alleen zonder venster en staat dat als waarschuwing bij de run.

**Automatisch (ADR 0124).** Een push naar `main` draait `godot-release.yml`, met daarin `test.yml` en de Godot-tests (die
starten niet meer los op `main`). Met nieuwe changelogregels volgt een release; zie [RELEASEN.md](RELEASEN.md). De tegels
staan in de Actions-cache (sleutel: de wereld en alles wat de baker leest).

**Release (ADR 0114).** Een tag `vX.Y.Z` start `godot-release.yml`; `release.yml` start niet meer op een tag. Poorten:
versie uit `desktop/package.json` (gelijk in `android/` en `project.godot`), de sectie `## [X.Y.Z]` in `CHANGELOG.md`,
een Android-preset, `release/gate-bewijs.json` van `scripts/release/godot_gate.mjs` en de eigenaar-review, de suite en de
Godot-tests. Daarna: wereld, pakketten, Windows-installer, APK, Nederlandse notities (`release_notes.mjs --godot`),
`SHA256SUMS.txt`, pre-release met `gde-world.tgz`, `update/latest.json`, comment op #116. Draaiboek:
[RELEASEN.md](RELEASEN.md).

- **Bestanden:** `GDE-Groningen-X.Y.Z-windows-setup.exe` en `-windows.zip`, `-mac.tar.gz`, `-linux.tar.gz`, `-android.apk`
  en `-android-audio.zip`, de serverzips en de gegevens in `-data-1.zip` en `-data-2.zip` (voor elk systeem gelijk). Geen
  portable, geen Pages, niet ondertekend (macOS ad hoc), behalve de APK.
- **Installer:** Inno Setup op de Windows-runner (`godot/installer/gde.iss`; ontbreekt Inno, dan via Chocolatey), met een
  stille installatie en verwijdering als rookproef.
- **Android (ADR 0113):** `package.sh --preset=Android`. De sleutel komt uit environment `release` (dezelfde geheimen als
  de JavaScript-APK); zonder sleutel een debug-APK, en die weigert een echte release.
- **Grootte:** met de gegevens erin is een pakket ca. 3,1 GB (27-12) en GitHub weigert een bijlage vanaf 2 GiB. Daarom
  zet `godot/scripts/data_parts.mjs` de gegevens in zips van hooguit 1,8 GB; de programmapakketten zijn dan ca. 0,65 GB.
  Afgewezen: het archief in stukken knippen en de gegevens door het spel zelf laten ophalen (constitutie 4).

## Zware audits (`zware-audits.yml`)

Bij een push naar `main` (en met de hand) draaien de wereldchecks die niet in `test.yml` zitten, elk als eigen job met `continue-on-error` (niet-blokkerend): `drive_audit --strict`, `network_drive_test`, `ring_probe`, `province_test`, `junction_sim_test`, `seat_audit`, en de Electron-verhaaltest. Ze bouwen de wereld niet opnieuw (dat doet `world-build.yml` bij een wijziging aan de wereldbouw): `scripts/ci/fetch_world.sh` neemt de nieuwste geslaagde `world-build`-run (artifacts `gde-world` en `gde-province-cache`, 7 dagen) of het asset van de nieuwste release; zonder ruwe data melden `ring_probe` en `province_test` "SKIP". De taak `Rapport` zet de uitslag per taak in de samenvatting; logs staan in de artifacts `auditrapport-<taak>`. Handmatig: `gh workflow run zware-audits.yml --ref main -f alleen=drive_audit -f wereld_run=<id>`.

**Verhaaltest onder Xvfb.** Linux-runner, Electron uit `npm ci`, `xvfb-run` met software-GL (`--no-sandbox --in-process-gpu`), `--story-test` met `GDE_STORY_WERELDCONTROLES=0` zoals `test_all.mjs`. Een PASS bewijst dat het verhaal doorloopt en geen NaN-geometrie geeft; het bewijst niets over framesnelheid of echte GPU's.

## Tests (`test.yml`)

- Draait `node scripts/run_tests.mjs --shard=<i>/4` in een matrix van vier delen. Deel 1 doet de statische poorten (syntaxcheck van alle JS, `voice_coverage`, `spec_check`, `rules_audit`, ...), de geheimenscan en de Python-tests; de ruim 2100 `*_test.mjs` zijn om de beurt verdeeld, de trage eerst. Zonder `--shard` doet `run_tests` alles, zoals lokaal en in `release.sh`.
- Beleid: alleen op `main`, `ci/integratie`, `ci/release-proef` en `ci/zware-audits` (zie "Limieten en beleid"). Linux altijd (vier delen); Windows (zelfde vier delen) op `main`, `ci/integratie`, `ci/release-proef`, tags, fork-PR's en met `workflow_dispatch`, samen dus hooguit 8 gelijktijdige jobs.
- Stage zonder wereld (`npm run stage -- --no-world`): de wereldtests slaan zichzelf over (`SKIP needs-world`); die draaien in `world-build.yml`.
- Rapport: elk deel schrijft een JSON (`--json`) en een Markdown-samenvatting in de job-summary (`scripts/ci/test_summary.mjs`: totalen, mislukte tests met uittreksel, flaky, traagste). De job `Rapport` voegt alle delen samen (summary en artifact `testrapport`, 7 dagen) en is rood als een deel rood is.
- Handmatig: `gh workflow run test.yml --ref <branch> -R NatusPella/GDE-Groningen`.

## Kleine suite (`klein.yml`) en nachtsuite (`nacht.yml`) (QA 13-12)

- **`klein.yml`** draait bij elke push naar een branch waar de volledige suite volgens het beleid niet hoort te draaien (alles behalve `main`, `ci/integratie`, `ci/release-proef` en `ci/zware-audits`): één Linux-job, een nieuwe push annuleert de vorige, limiet 14 minuten. Hij draait `node scripts/ci/kleine_suite.mjs --budget=300`: de syntaxcheck van de gewijzigde JS, vier poorten (de ratel van de testdekking, `rules_audit` op de diff, `coop_coverage_audit`, `spec_check`), de vaste kern uit `scripts/ci/kleine_suite.json` (de toestands-fuzz, opslag, vangnet, de kern van Samen spelen) en daarna de tests die de wijziging raken, de dichtstbijzijnde eerst (`scripts/lib/testgraaf.mjs`), tot het budget op is. Wat niet meer draaide staat als `NIET GEDRAAID` in de samenvatting. Rood is hier een echte `FAIL` of `TIMEOUT`, geen meting.
- Zolang `test.yml` nog op elke branch start (het bestand is de stand van nu, het beleid het doel), draait `klein.yml` ernaast: één job extra per push. Twintig squadbranches tegelijk pushen is twintig jobs; push dus in batches (beleid 2).
- **`nacht.yml`** heeft drie Linux-jobs (`fuzz`, `flaky`, `dekking`) via `node scripts/ci/nacht.mjs --taak=<taak>`: de toestands-fuzz met nieuwe zaden (runnummer x 1000), de flaky-scan (`scripts/flaky_scan.mjs`: verdachte tests elk 5 keer) en het rapport van de testdekking per systeem. Het zijn metingen: een schending of een flaky test maakt de run niet rood, maar staat als **MISLUKT** in de samenvatting, als waarschuwing bij de run en in het artifact (7 dagen). Alleen een script dat niet draait (exit 2 of hoger) is rood.
- **Het rooster van `nacht.yml` staat uit.** Het besluit van 20-10 was "geen nachtelijke geplande testrun"; dat ging over de pc van de eigenaar en dit draait in Actions, maar het besluit is niet herzien. Tot dan alleen met de hand: `gh workflow run nacht.yml --ref <branch> [-f zaad=123]`. Aanzetten is de twee uitgecommentarieerde regels onder `on:` terugzetten.
- Geen van beide is op Actions gedraaid (zie "Niet gedaan"); de duur hieronder is lokaal gemeten.

## Wereld bouwen (`world-build.yml`)

De wereld (`game/world`, niet in git) komt uit `data/cache/province` en `data/cache/province-drenthe`, de pakketten van `scripts/world/extract_province.py` uit de Geofabrik-extracten van Groningen en Drenthe (ODbL, openbare leesbare data; docs/PROVINCIE-PLAN.md). Drie jobs:

1. **Ruwe data.** Bron in deze volgorde: de Actions-cache `province-cache-<ruwe_sleutel>`; een vastgepind release-asset `gde-province-cache.tgz` (invoer `ruwe_release` = tag); anders vers uit Geofabrik (alleen bij een koude cache; `-latest` verandert per dag). De afgeleide pakketten staan daarna als artifact `gde-province-cache` (met sha256), zodat een bouw te herhalen is.
2. **Bouwen.** Dezelfde stap als lokaal, `npm run stage` (zonder `--no-world`), daarna `gde-world.tgz` met `tar czf -C desktop/build/game world` (zoals `release.sh --world`), `SHA256SUMS-wereld.txt` en `SHA256SUMS-bestanden.txt` (sha256 per tegelbestand, om twee bouwen bit-voor-bit te vergelijken). Artifact `gde-world` (7 dagen).
3. **Testen** (invoer `testen`, standaard aan): `province_test`, `world_eigenaar` + `prop_conflict_audit --strict` + `prop_conflict_audit_test`, `ring_probe` en de wereldtests van `run_tests.mjs` (3 delen), elk als eigen job tegen de gebouwde wereld, met `GDE_PROVINCE_SRC`.

Starten: `gh workflow run world-build.yml --ref main -R NatusPella/GDE-Groningen [-f ruwe_sleutel=v2] [-f ruwe_release=<tag>] [-f testen=false]`. Een nieuwe `ruwe_sleutel` haalt de extracten opnieuw op. Een gebouwde wereld hergebruiken: `gh run download <run-id> -n gde-world`.

**Vastpinnen van de ruwe data (eigenaar).** De cache vervalt na 7 dagen zonder gebruik. Wil je dat een bouw altijd uit dezelfde data komt: download de artifact `gde-province-cache` van een run en hang hem aan een release: `gh release upload <tag> gde-province-cache.tgz` (een upload buiten de repo: akkoord van de eigenaar, AGENTS.md constitutie 8). Daarna `-f ruwe_release=<tag>`.

**Publiceren.** `gh workflow run world-publish.yml -f publiceer_tag=<tag> [-f wereld_run=<run-id>]` hangt `gde-world.tgz` en `SHA256SUMS-wereld.txt` aan een bestaande release, alleen als de eigenaar de workflow start en het environment `release` het goedkeurt (zoals de release-workflows). Agents publiceren niet.

## Rooktest (`smoke-windows.yml`)

Windows-runner: haalt `gde-world.tgz` (nieuwste release, invoer `tag`, of de artifact van een world-build-run via `wereld_run`), `npm ci`, `npm run stage`, en start Electron uit `desktop/` met `GDE_DEV=1`, een wegwerpprofiel in `$RUNNER_TEMP` (`GDE_TEST_PROFILE`) en `--smoke-test` (devtools.js): wacht tot het laadscherm weg is ("Klaar, Grunn staat te wachten"), controleert `window.__debug`, canvas en `started`, bewaart `smoke.png` en het log (artifact `rooktest-windows`) en sluit af. Geen installer: op de runner staat niets dat de geïnstalleerde app of poort 9000 raakt. De installer en de portable (electron-builder) zitten in `windows-release.yml`.

Starten: `gh workflow run smoke-windows.yml --ref main -R NatusPella/GDE-Groningen [-f tag=v0.70.0] [-f wereld_run=<run-id>]`.

## Samen spelen in vensters (`samen-vensters.yml`, #1061, #1502, #1159)

Dezelfde aanpak als de beeldservice, maar met een host en gasten in aparte Electron-vensters (route direct, wegwerpprofielen, alleen 127.0.0.1, `GDE_COOP_WINDOW=960x540`). Start: `gh workflow run samen-vensters.yml --ref ci/samen-<naam> -f suites=venster,filmpjewissel,figuurkeuze,alles -f gasten=2 -R NatusPella/GDE-Groningen`. Elke suite draait na elkaar; de samenvatting toont per suite de afsluitcode en het eind van het logboek, en de artifact `samen-vensters` bevat per suite beelden, `events.jsonl` en `result.json`. Een suite die faalt, laat de job rood worden maar de andere suites draaien door. Wat zonder Electron kan (netsessie over TCP of geheugen) staat in `scripts/coop/*_test.mjs` en draait al in `test.yml`; de vensters zijn voor wat beeld of een echte pagina nodig heeft (HUD, kaart, wachtkamer, Besloten spelen).

## Beeldservice (`beeld.yml`, #1300, #1301, #1505)

Een gedeelde machine die beelden maakt, zodat geen squad zelf een Electron hoeft te starten (één Electron tegelijk, schijf en slot). De workflow draait Electron onder Xvfb op een Linux-runner (`GDE_DEV=1`, wegwerpprofiel in de uitvoermap, `--no-sandbox --in-process-gpu`, software-GL), speelt de scenes uit [`scripts/beeld/scenes.json`](../scripts/beeld/scenes.json) af en bewaart per scene een screenshot, `overzicht.html` (één raster met titel en eventuele fout per beeld) en `uitslag.json` als artifact `beeld` (7 dagen), plus `beeld-logs` (run.log, electron.log).

**Gebruik door een agent** (een agent pusht niet: de coördinator zet je branch als `ci/<naam>` op de remote; een push naar `ci/**` start de workflow vanzelf met alle scenes):

```
node scripts/beeld/run.mjs --lijst                                   # welke scenes zijn er
node scripts/beeld/run.mjs --ref=ci/<naam> --scenes=appartement,winkeldeur   # start, wacht, download naar .scr/beeld/<tijd>
node scripts/beeld/run.mjs --run=<id>                                # alleen wachten op en downloaden van een bestaande run
```

De CLI start `gh workflow run beeld.yml`, wacht (elke 30 s, standaard hooguit 90 min; `--wacht-min=`) en zet de beelden in `.scr/beeld/<tijd>/` (of `--out=`); open daar `overzicht.html`. Exit 0: alle scenes in beeld; 1: een scene faalde of ontbreekt (de beelden die er zijn staan er wel); 3: de run mislukte of kwam niet op. Zonder keuze neemt `beeld.yml` de artifact `gde-world` van de nieuwste geslaagde world-build-run van dezelfde branch (die staat in `wereld-bron.txt` bij de beelden), en pas daarna het asset `gde-world.tgz` van de nieuwste release. `--wereld-run=<id>` of `--wereld-tag=<tag>` kiest een andere wereld (de wereld hoort bij de JS: zit je wijziging in de wereldbouw, geef dan de artifact van een eigen world-build-run).

**Handmatig:** `gh workflow run beeld.yml --ref ci/<naam> -f scenes=appartement,hud-rijden [-f wereld_run=<id>] -R NatusPella/GDE-Groningen`. Lokaal (met een eigen slot en een gestagede game): `node scripts/beeld/run_scenes.mjs --out=<map in je worktree> --scenes=alles --game-dir=<gestagede game>`.

**Een scene toevoegen** is een object in `scripts/beeld/scenes.json`, zonder code: `id` (bestandsnaam), `titel`, `soort` (`wereld`, `menu`, `rijden`, `winkel`, `cutscene`), `plek` (`thuis`, `{landmark:"Grote Markt"}` of `{x,y}` in spelmeters), `cam` en `kijk` als `[dx,dy,dz]` ten opzichte van de plek, en `acties`: `{toets:"e"}`, `{wacht:30}` (beelden), `{klok:20}`, `{weer:"regen"}`, `{eval:"..."}` (alleen in dev-runs; de hulpfuncties staan op `window.__clip`). `node scripts/beeld_test.mjs` keurt de lijst; de workflow draait die test eerst. Voor een eigen soort scene: `scripts/beeld/scenes.page.js` (gebouwd op `scripts/trailer/lib/clip.page.js`, dezelfde helpers als de beeldregressie).

**Wat een push draait (slim).** Een push naar ci/** draait niet alle scenes: scripts/beeld/select.mjs vergelijkt scripts/beeld/scenes.json met de merge-base met origin/ci/integratie en kiest (a) de scenes die jouw branch nieuw maakte of wijzigde, plus (b) twee vaste rooktest-scenes (ppartement, hud-lopen); is er niets nieuw, dan alleen de twee. Een wijziging aan de algemene velden (preset, ormaat, klok, weer) telt als alles. Op ci/integratie draait de rookset (ca. 30 scenes uit zes soorten, `SMOKE` in select.mjs); alles draait alleen bij een handmatige start zonder scenes-invoer; een handmatige start met scenes=a,b doet precies die scenes. Wil je een bestaande scene tóch zien, start dan met de hand of pas die scene aan (een gewijzigde scene telt als nieuw). Test: scripts/beeld_test.mjs.

**Shards en tijdslimieten (14-12).** Software-GL haalt ca. 1 beeld per seconde: een scene kost 2 tot 5 minuten en elke Electron-start ca. 8 minuten (wereld laden). Alle 575 scenes in een job haalden de 90 minuten dus nooit (run 49238293189 op ci/integratie: 7 beelden in 40 minuten, daarna sneuvelde de groep op de limiet van 40 minuten en bleef er na 90 minuten geen uitslag). De workflow heeft nu drie jobs: `plan` (keurt scenes.json met beeld_test en kiest de scenes, `select.mjs --plan`), `beeld` (een matrix met een shard van ca. 5 scenes per job, maximaal 16 shards, elk met een eigen Electron) en `samen` (draait altijd, voegt de shards samen tot de artifact `beeld` en meldt wat ontbreekt). Drie limieten voorkomen een run zonder uitslag: per scene 9 minuten (`sceneLimiet` in scenes.page.js; een scene die hangt telt als mislukt en de rest gaat door), per Electron `--limiet-min` (12 + 8 min per scene van de shard) en per job `timeout-minutes` (25 + 10 min per scene, hooguit 350). De rookset op ci/integratie geeft zo in ca. 40 minuten een uitslag; alle scenes (handmatig) kosten ca. 2,5 uur met 16 gelijktijdige jobs, dus start die niet naast een release of een batch pushes. De scenes met een eigen `formaat` (ui-*, gebouwen-*) horen niet in de rookset: elk formaat is een eigen Electron.

**Een scene aanvragen of toevoegen als squad.** Zet een object in scripts/beeld/scenes.json op je eigen branch (kopieer een bestaande scene van dezelfde soort; plek en cam zijn de enige verplichte velden, 
ode scripts/beeld_test.mjs keurt het, ook de preset: quality is laag, middel of hoog, een onbekende waarde liet het pauzemenu crashen). Laat de coördinator de branch als ci/<naam> pushen en draai dan 
ode scripts/beeld/run.mjs --ref=ci/<naam> --scenes=<jouw-id>. Voor een scene die een eigen handeling nodig heeft: cties (toets, wacht, klok, weer, eval) of een nieuwe soort in scripts/beeld/scenes.page.js. Looptijd: ca. 2 tot 5 min per scene op de runner (gemeten 14-12); 
aSettle en settle bovenaan scenes.json bepalen hoeveel beelden na het laden worden afgewacht.

**Wat het wel en niet is.** Software-GL op een runner: de beelden laten zien wat er staat (plek, camera, HUD, menu, auto, winkeldeur), maar zijn niet bruikbaar voor pixelvergelijking met beelden van een echte GPU, en fps is er niet te meten. Een scene die omvalt houdt de rest niet tegen; zijn fout staat in het overzicht. De openingsfilm en de lange cutscenes zitten er niet in (`cutscene` toont de missie-intro); de beeldregressie op vaste camerapunten (`scripts/kwaliteit/beeldregressie.mjs`) blijft de plek voor vergelijken met referenties.

## Meetmachine (`meetmachine.yml`, #1300, #1301, #1302, #1284)

De kwaliteitsmachine van [KWALITEITSMACHINE.md](KWALITEITSMACHINE.md) op een Linux-runner, Electron onder Xvfb, elk onderdeel als eigen leg van een matrix en elk met een eigen artifact (`meetmachine-<onderdeel>`, 7 dagen). Alleen met de hand te starten door de eigenaar: `gh workflow run meetmachine.yml --ref <branch> -f onderdelen=fps,regressie [-f wereld_run=<id>] -R NatusPella/GDE-Groningen`.

| Onderdeel | Script | Uitvoer |
|---|---|---|
| `fps` | `scripts/perf/stille_meting.mjs` (`--profiel=software`) | `stille-meting.json` en `.md`: per fase fps, p5, p1, frametijden, draw calls en de laadtijd; exit 1 onder de drempels van `stille_meting_drempels.json`, 3 als niets gemeten is. De samenvatting staat in de job-summary. Lokaal met `--profiel=gpu` en `--basislijn=<eerdere json>` voor een daling van meer dan 20% |
| `regressie` | `scripts/kwaliteit/beeldregressie.mjs` | `rapport.html`, `afwijkingen.html`, beelden en diffs. Referenties van een eerdere run (`-f referentie_run=<id>`); een eerste referentie maak je met `-f ververs=true` (artifact `meetmachine-referentie`, 30 dagen). `GDE_BEELDMANIFEST=geen` zorgt dat de goedgekeurde hashes van de GPU-machine hier niet meetellen |
| `videoqa` | `scripts/videoqa/run.mjs --minuten=10` | `rapport.html`, `samenvatting.json`, contactvellen (de video's zelf gaan niet mee: de runner heeft weinig schijf) |
| `jacht` | `scripts/screenshotjacht.mjs --seed=1` | `galerij.html`, `index.json`, de beelden, `crashes.md`: de galerij staat zo buiten een worktree die verdwijnt (#1284) |

**Wat het niet bewijst.** Software-GL: fps van de runner zeggen iets over "loopt het en niet instorten", niet over de snelheid op een echte GPU; pixelvergelijking is alleen zinvol tegen een referentie van dezelfde runner. De fps-meting blijft exclusief op de eigen machine voor echte cijfers (AGENTS.md). Of dit in Actions groen draait is bewezen zodra de workflow op een `ci/*`-branch of `main` staat en gestart is; tot dan is alleen de statische test (`scripts/beeld_test.mjs`) en de pure kern (`scripts/stille_meting_test.mjs`) gedraaid.

## Formaat per scene en selectie op voorvoegsel (#1529)

- **`formaat` per scene:** een scene in `scenes.json` mag `"formaat": "1920x1080"` (of `1280x800`, `3840x2160`) krijgen; zonder veld geldt het `formaat` van de lijst. `run_scenes.mjs` groepeert de gekozen scenes per formaat en start per groep een eigen Electron met dat venster (geen globale instelling). Ongeldige waarden (niet `BxH`) keurt `validateScenes` af. In `uitslag.json` en `overzicht.html` staat het formaat per scene. Xvfb in `beeld.yml` is 3840x2160 groot, zodat 4K past. 4K is op software-GL traag: zet 4K-scenes bij voorkeur in een eigen run (`scenes=<prefix>-*`); de limiet per groep is bij 4K dubbel.
- **Selectie op voorvoegsel:** in de invoer `scenes` van `beeld.yml` (en `--scenes=` van `run.mjs` en `run_scenes.mjs`) kan een id eindigen op `*`: `gebouwen-*` kiest alle scenes waarvan het id zo begint, ook naast gewone ids (`hud-lopen,gebouwen-*`). Een voorvoegsel zonder treffer is een fout. Test: `scripts/beeld_test.mjs`.

## Wanneer een run rood wordt (en dus een mail geeft)

Besluit 13-12: een mislukte scene of meting mag geen rode run en dus geen mail geven. In `beeld.yml` en `meetmachine.yml` eindigt de run-stap daarom met exit 0 als het script met 0 of 1 stopt (1 = een scene, drempel of beeld faalde); de fout staat dan als **MISLUKT: ...** in de step summary, als waarschuwing bij de run en in `uitslag.json` (`scripts/beeld/mislukt.mjs` maakt de regel). Alleen een infrastructuurfout laat de job falen: exit 2 of hoger (verkeerd gebruik, geen gestagede game, Electron niet te starten, geen slot, niets gemeten), een ontbrekende wereld of een mislukte upload. Een regressie-run met `ververs` zonder één beeld blijft rood. `pr-beelden.yml` is adviserend: een afkeuring staat als MISLUKT in de samenvatting en als waarschuwing, de job blijft groen. Geannuleerde runs (concurrency) blijven zoals ze zijn. Lees dus na een run altijd de samenvatting of `uitslag.json`: een groene run zegt niet dat alle scenes in beeld zijn. Test: `scripts/beeld_test.mjs`. Ook `perf-laadmeting.yml` en `perf-metingen.yml` passen deze regel al toe: een meet- of drempelfout (exit 1) schrijft een `MISLUKT:`-regel in de samenvatting zonder de job rood te maken; alleen een infrastructuurfout (exit 2 of hoger) laat de job falen.

## Minuten

Zie "Gemeten" onderaan; op een publieke repo tellen ze niet mee voor een maandlimiet. De grens is het aantal gelijktijdige jobs (zie "Limieten en beleid").

## Niet gedaan

- Code signing en notarisatie (geen certificaten), de AI-review en de TTS in Actions (sleutel mag er niet in), en bewijs dat de Actions-builds van macOS, Linux en Android op echte hardware starten.
- `klein.yml` en `nacht.yml` (QA 13-12) zijn nog niet op Actions gedraaid: de branch is niet gepusht. De scripts erachter zijn lokaal gedraaid (Windows); de duur op een Linux-runner is niet gemeten.
- Bit-voor-bit gelijkheid met de lokale wereld is niet bewezen: de lokale bouw gebruikte een Geofabrik-extract van een andere datum. Vergelijk met `SHA256SUMS-bestanden.txt` zodra de ruwe data is vastgepind.

## Gemeten (12-12, eerste proefruns op ci/actions)

| Onderdeel | Duur | Opmerking |
|---|---|---|
| Tests, Linux, deel 2 tot 4 | 3,5 tot 4,5 min | per deel; deel 1 (statische poorten, geheimenscan, Python) ca. 9 min |
| Tests, totaal per run | ca. 9,5 min | vier delen parallel, ca. 25 runner-minuten, dus 4 gelijktijdige jobs (groen: run 49038310199) |
| Ruwe data, koud (Geofabrik-download plus `extract_province.py`, Groningen en Drenthe) | 4 min 13 s | 54,5 MB afgeleide pakketten; met een cachehit 32 s |
| `npm run stage` met wereld (bouwen) | 43 tot 55 min | de enige lange stap (eerste run 55 min, tweede 43 min); past ruim in de 6 uur, geen opdeling per tegelgebied nodig |
| `gde-world.tgz` | 66,6 MB | de lokale bouw van v0.70.0 is 66,3 MB: bijna gelijk, maar niet bit-voor-bit (andere Geofabrik-datum) |
| `province_test` | 56 tot 57 min | groen (twee keer) |
| `ring_probe` | 12 min | groen |
| `world_eigenaar` + `prop_conflict_audit --strict` | 1 min | groen |
| Wereldtests (`run_tests`, 5 delen, 2 tegelijk) | 15 tot 20 min per deel | met stadscache-opwarming geen time-outs meer (de eerste run zonder opwarming gaf 69); 11 dataafhankelijke FAIL, zie onder |
| Rooktest Windows | 2 tot 2,5 min | groen (run 49038310164) |

Eén volledige `world-build`-run is ca. 1 uur 55 min klokduur (groen: run 49038310127) en ca. 6 runner-uur. Op een publieke repo is dat gratis.

### Bekende afwijkingen van de lokale bouw

De wereldtests (`zacht: true` in `world-build.yml`) melden zonder de run rood te maken: op de verse Geofabrik-extract wijken 11 dataafhankelijke controles af (`wiebelwerk_test`, `bridge_fixes_test`, `roadclosures_test`, `interieur_r8_test`, `underpass_audit_test`, `taxirit_clipping_test`, `route_quality_test`, `akte2_doelen_test`, `road_seams_test`, `country_vehicles_test`, `storyflow_nieuw_test`). Het zijn dezelfde plekken die in de lokale bouw (extract van 15 oktober) wel bestaan; vastpinnen van de ruwe data maakt dit herhaalbaar. Beoordeeld is nog niet of een van deze een echte fout is.
