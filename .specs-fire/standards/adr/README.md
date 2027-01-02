# Architecture Decision Records

Elke beslissing die duur is om terug te draaien, of die iemand over drie maanden
opnieuw gaat voorstellen, staat hier met het waarom én met de alternatieven die we
afsloegen. De **specs** in de map erboven zeggen wat en hoe; een ADR zegt waarom en
waarom niet. Bij tegenspraak wint de spec, en is de ADR verouderd: werk hem bij.

## Wanneer je er een schrijft

Een ADR is nodig als minstens één van deze waar is:

- De keuze is duur om terug te draaien (projectie, dataformaat, opslag, protocol).
- Er is een alternatief dat een verstandig mens opnieuw zal voorstellen.
- De keuze verklaart een regel die er zonder context willekeurig uitziet.

Geen ADR voor: een functienaam, een kleur, een instelling, een bugfix. Dan is de
spec of de commit genoeg.

## Vorm

`NNNN-korte-titel.md`, vier cijfers, nooit hernummeren. Status is `besloten`,
`voorgesteld` of `vervangen door NNNN`. Kop:

```text
# NNNN - Titel

- **Status:** besloten | voorgesteld | vervangen door NNNN
- **Datum:** jjjj-mm-dd
- **Spec:** waar de regel nu staat

## Context
## Besluit
## Afgewezen
## Gevolgen
```

Een nieuwe ADR kost tien minuten en hooguit twintig regels. Een beslissing die een
bestaande ADR vervangt, krijgt een nieuwe ADR met "vervangen door" in de oude; je
schrijft de oude niet om.

**Nummers zijn een gedeelde voorraad.** Twee chats die tegelijk een ADR schrijven,
pakken anders hetzelfde nummer. Daarom reserveert de coördinator een nummer in
deze lijst voordat een andere sessie begint te schrijven:

| # | Gereserveerd voor | Door |
|---|---|---|
| — | (0017 vervangen door 0027; 0025 openingsmontage, 0026 bootorde, 0027 taal, 0028 dev-tooling) | — |
| 0100–0119 | Godot-port (`godot/main`); 0100–0123 gebruikt | port-docs |

## Lijst

| # | Beslissing | Status |
|---|---|---|
| [0001](0001-rd-new-als-projectie.md) | RD New met verschoven oorsprong als enige projectie | besloten |
| [0002](0002-wereld-als-tegels.md) | De wereld is data: `.gdt`-tegels in plaats van `citymap.json` | besloten |
| [0003](0003-stad-gepind-provincie-gestreamd.md) | De stad staat gepind, de provincie streamt | besloten |
| [0004](0004-een-world-state.md) | Eén `World`-stateobject en één updatevolgorde | besloten |
| [0005](0005-pure-regelmodule-plus-glue.md) | Rekenregels in een pure module, de rest in de glue | besloten |
| [0006](0006-geen-bundler.md) | Geen bundler: import map en relatieve paden | besloten |
| [0007](0007-opener-is-geen-baas.md) | Wie het spel opent is geen baas | besloten |
| [0008](0008-opdrachtstand-per-groep.md) | Opdrachtstand per groep, niet per speler of sessie | besloten |
| [0009](0009-saves-lokaal-met-migraties.md) | Saves lokaal, met migraties en zonder account | besloten |
| [0010](0010-een-rood-en-kleurtokens.md) | Eén rood en kleur alleen via tokens | besloten |
| [0011](0011-tekst-is-data.md) | Tekst is data: canon, script, build, spel | besloten |
| [0012](0012-nederlands-verzonnen-altijd-zomer.md) | Nederlands, verzonnen namen, altijd zomer | besloten |
| [0013](0013-een-testrunner-met-fasen.md) | Eén testrunner met drie fasen | besloten |
| [0014](0014-release-lokaal-builds-in-actions.md) | Release lokaal, builds in Actions, agents nooit | besloten |
| [0015](0015-een-safehouse-systeem.md) | Eén safehouse-systeem, ook voor de verhaalplekken | vervangen door 0021 |
| [0016](0016-een-ingang-geen-hoofdmenu.md) | Eén ingang, geen hoofdmenu; laden is een wereldgebeurtenis | besloten |
| [0017](0017-code-in-het-engels.md) | Code in het Engels, spelteksten en proza in het Nederlands | besloten |
| [0018](0018-een-ingang-voor-de-speler.md) | Eén ingang voor de speler, met een poort op de singleton | besloten |
| [0019](0019-spraak-op-flash-lite.md) | Spraak op Gemini Flash-Lite TTS, en nooit meer Flash | besloten |
| [0020](0020-1plus1is3.md) | 1+1=3: meer spelers, meer loon per persoon (max 3×) | besloten |
| [0021](0021-twee-lagen-verhaal-en-mechanic.md) | Twee lagen, één afspraak: het verhaal noemt de plek, de mechanic rekent | besloten |
| [0022](0022-altijd-online-met-toestemming.md) | Altijd een online sessie, met toestemming bij de eerste start | besloten |
| [0023](0023-javascript-blijft-de-taal.md) | JavaScript blijft de taal; TypeScript afgewezen | voorgesteld |
| [0024](0024-eenspeler-is-een-sessie-van-een.md) | Eenspeler is een sessie van één | besloten |
| [0025](0025-openingsmontage-als-c00-1.md) | De openingsmontage is C00.1 (teruggezet als eerste bedrijf) | besloten |
| [0026](0026-bootorde.md) | Bootorde: de expliciete lijst eerst, de zoektocht als terugval | besloten |
| [0027](0027-code-taal-meetbaar.md) | Code in het Engels, meetbaar en met vaste uitzonderingen | besloten |
| [0028](0028-dev-tooling-zonder-buildstap.md) | Dev-tooling zonder buildstap | besloten |
| [0029](0029-hostsleutel-in-aankondiging.md) | Hostsleutel in de aankondiging bindt het join-antwoord aan de host | besloten |
| [0030](0030-terreingrond-als-buildcache.md) | De terreingrond is een build-cache, geen runtime-werk | voorgesteld |
| [0031](0031-laadscherm-warmt-startbuurt.md) | Het laadscherm bouwt de startbuurt en de shaders voor | besloten |
| [0032](0032-opening-terug-naar-gescripte-scene.md) | De standaardopening is weer de gescripte scène | besloten |
| [0033](0033-montage-terug-met-performance-vangnet.md) | De trailer-montage blijft C00.1 met performance-vangnet | 2026-11-11 |
| [0034](0034-ai-releasegate-met-bewijs.md) | Een releasegate met bewijs, AI-beeldreview en AI-code-review | besloten |
| [0035](0035-eerste-persoon-en-interieur-lods.md) | Eerste persoon is een speelcamera, interieurs krijgen drie LOD's | besloten |
| [0036](0036-alle-voertuigfamilies-interieur.md) | Alle voertuigfamilies krijgen een eigen interieur volgens het #833-patroon | besloten |
| [0037](0037-perf-norm-30fps.md) | Perf-norm v2: 30 fps-p95, werktijd en een 1 s-hitchbudget | besloten |
| [0038](0038-altijd-online-met-instemming.md) | Altijd online met een verplichte naam en expliciete instemming | besloten |
| [0039](0039-licentievrije-audio-met-credits.md) | Licentievrije audio (CC0/CC-BY) van Freesound met credits | besloten |
| [0040](0040-zomerse-zeefdruk-als-designsysteem.md) | Zomerse zeefdruk als enig designsysteem (v3) | besloten |
| [0041](0041-phosphor-als-iconenset.md) | Phosphor als enige iconenset | besloten |
| [0042](0042-voetbalcarriere-eigen-profiel-en-dagteller.md) | Voetbalcarrière: eigen profiel, eigen dagteller, geen twintigste vak | voorgesteld |
| [0043](0043-parodienamen-voor-voetbalclubs.md) | Parodienamen op echte clubs voor alle voetbalclubs | voorgesteld |
| [0044](0044-interieurs-in-het-pand-zelf.md) | Interieurs in het pand zelf, lui gebouwd (geen teleport) | besloten |
| [0045](0045-autotuning-een-systeem-voor-alle-voertuigen.md) | Autotuning: één uiterlijk-systeem voor alle voertuigen, als overlay | aangenomen |
| [0046](0046-radiozenders-met-eigen-pool-en-anti-herhaling.md) | Radiozenders: een keuze uit zenders met eigen pool, zonder dat het gaat herhalen | voorgesteld |
| [0047](0047-snelle-zinnen-zonder-vrije-tekst.md) | Snelle zinnen en emotes: vaste lijst, opt-in, geen vrije tekst | voorgesteld |
| [0048](0048-pages-webversie-wereld-uit-release-opus-only.md) | Pages-webversie: wereld uit de release, alleen Opus, onder /play/ | besloten |
| [0049](0049-interieurs-soort-uit-het-pand-en-bijgebouwen.md) | Interieurs: het soort volgt uit het pand zelf, kleine bijgebouwen zijn betreedbaar | voorgesteld |
| [0050](0050-gelicenseerde-modellen-en-animatiesets.md) | Gelicenseerde mensmodellen en animatiesets (CC0/CC-BY), geen Mixamo | besloten |
| [0051](0051-een-animatie-state-machine-voor-elke-mens.md) | Eén animatie-state-machine voor elke mens (lagen, IK per state, vier bytes over het netwerk) | besloten |
| [0052](0052-kleding-als-modulaire-delen-op-het-gedeelde-skelet.md) | Kleding als modulaire delen op het gedeelde skelet, één draw call per mens | besloten |
| [0053](0053-wolf-als-gevaarlijk-dier.md) | De wolf: een echt gevaarlijk dier zonder getoond geweld | besloten |
| [0054](0054-claude-api-voor-ontwikkelcontrole.md) | Claude-API voor ontwikkelcontrole: eigen sleutel, harde grens, nooit in het spel | besloten |
| [0055](0055-anonieme-paginatelling-webversie.md) | Anonieme paginatelling (GoatCounter-pixel) voor alleen de webversie, uit te zetten | besloten |
| [0056](0056-meldlink-naar-github-issues.md) | Meld-link naar GitHub-Issues: vaste URL zonder spelergegevens, opent in de browser | besloten |
| [0057](0057-geweld-en-bloed-buiten-pvp.md) | Geweld en bloed buiten PvP, achter een schakelaar | besloten |
| [0058](0058-nieuwe-versie-melden.md) | Nieuwe versie melden: één leesopvraag naar update/latest.json op GitHub, met uitzetter | besloten |
| [0059](0059-anonieme-apptelling.md) | Anonieme apptelling (GoatCounter-pixel per start) voor de gedownloade app, uit te zetten | besloten |
| [0060](0060-brandstof-alleen-waar-het-spel-draagt.md) | Brandstof alleen voor ballon, trekker en vrachtwagen; auto's en de rest tanken nooit | besloten |
| [0061](0061-windows-installer-zip-naast-portable.md) | Windows: NSIS-installer en zip naast de portable (die pakt bij elke start uit); de update-melding per soort | besloten |
| [0062](0062-borging-beelden-buiten-git.md) | Borging: baseline en beeldreferenties buiten git, hashes en coöp-fixtures in git | voorgesteld |
| [0063](0063-live-bussen-host-haalt-op.md) | Live bussen: koppelen op lijnnummer, één speler per sessie vraagt op (nu de host), terugval meteen | voorgesteld |
| [0064](0064-savegames-in-indexeddb.md) | Bewaarde savegames in IndexedDB, de lopende savegame in localStorage | voorgesteld |
| [0065](0065-fietser-omver-met-letsel-naar-snelheid.md) | Een fietser omver duwen of slaan: ragdoll met letsel naar snelheid | besloten |
| [0066](0066-bundelen-gefaseerd-esbuild-optioneel.md) | Bundelen gefaseerd: eerst meten, esbuild als optionele bouwstap | besloten |
| [0067](0067-live-ov-leesopvraag-constitutie-4.md) | Live treinen en bussen: een openbare leesopvraag, met uitzetter en terugval (constitutie 4) | besloten |
| [0068](0068-inbreken-geweld-tegen-wakkere-bewoner.md) | Inbreken in woningen: getoond geweld tegen een wakkere bewoner | besloten |
| [0069](0069-geen-hostrechten.md) | Geen hostrechten: kicken is een stemming van de anderen, uitvoering is geen recht | besloten |
| [0070](0070-bag-gebruiksdoel-en-bouwjaar-bepalen-type-en-stijl.md) | BAG-gebruiksdoel en bouwjaar bepalen het soort en de stijl van een gebouw | besloten |
| [0071](0071-gate-bewijs-per-sha-en-parallelle-fasen.md) | Snellere releasegate: CI-bewijs per SHA, static en world parallel, `--stage=ci` en review per merge | besloten |
| [0072](0072-gate-bewijs-van-eerdere-commits-en-stille-perfmeting.md) | Gate: bewijs van een eerdere commit per fase en beeldeenheid, stille perf-meting, hervatten, vroeg reviewpakket | besloten |
| [0073](0073-relatieve-perfnorm-met-ijkrun.md) | Een relatieve perf-norm met een ijkrun naast de absolute norm (voorstel, eerst meten) | voorgesteld |
| [0074](0074-prestatiedoel-gemiddelde-steam-pc.md) | Prestatiedoel: de gemiddelde Steam-pc (60 fps op 1080p High en Ultra, geen frame boven 33,3 ms; CPU-throttle 1,5x); rapport, nog niet blokkerend | vervangen door 0079 (fps-doel) |
| [0075](0075-framebudget-per-deelsysteem.md) | Framebudget per deelsysteem: ms-budget, meetpunt, budgetgestuurde tikken en uitstelbaar werk (0074 is het prestatiedoel van de perfdoel-squad) | besloten |
| [0076](0076-rust-wasm-voor-zware-rekenkernen.md) | Rust naar WASM voor zware rekenkernen (meetkunde, raster, kortste pad, tegelvarints, sim-kern) met JS-terugval; JavaScript blijft de taal van de spelcode (uitzondering op 0023) | besloten |
| [0077](0077-hero-landmarks-lod-met-meer-polygonen.md) | Hero-landmarks: vier niveaus met een heroniveau van 15.000 tot 60.000 driehoeken, procedureel op de echte voetafdruk, binnen het budget (3 heroes, 250.000 driehoeken, 40 MB, plakken, hysterese, geen nieuwe shaders) | besloten |
| [0078](0078-interieurs-prestatie-eerst.md) | Interieurs: prestatie eerst, plannen en bouwen in plakken, gedeelde voorgecompileerde materialen, budget per interieur | besloten |
| [0079](0079-dertig-fps-op-de-mediane-steam-pc.md) | Prestatienorm: nooit onder 30 fps op de mediane Steam-pc (lokaal gemeten, CPU-throttle 1,32x, GPU geëxtrapoleerd x 1,2), normale kijkafstanden als ondergrens, pop-in in de gate; blokkerend, vervangt 0074 voor het fps-doel en de tijdelijke 52 ms van #1184 | besloten |
| [0080](0080-grondkleur-uit-luchtfoto-in-de-tegel.md) | Grondkleur uit de luchtfoto als gemiddelden in de tegel (palet per tegel, in de texture van het gebakken licht), verharding uit de BGT | voorgesteld |
| [0081](0081-render-en-streamingbudget.md) | Render- en streamingbudget: software-occlusie, culling en LOD op schermgrootte, voorspellend laden, een regelaar die de kijkafstand laat staan (#1460) | voorgesteld |
| [0082](0082-standaardrelief-gemaskeerd-met-vlakke-profielen.md) | Standaardreliëf: AHN-reliëf met een masker in de tegels (vlak onder en rond kunstwerken, in en langs het water, naden dicht) en de vlakke hoogteprofielen; `zt` blijft achter `?terrain` | voorgesteld |
| [0083](0083-gebouwen-vier-lod-niveaus.md) | Gebouwen vier LOD-niveaus in de verre laag (massa met dak, blok, HLOD) met dither per hoekpunt, en minstens 3 niveaus per massale of zware modelsoort (#1460) | voorgesteld |
| [0084](0084-openbare-lijst-bezig-met.md) | Openbare sessielijst: één woord 'bezig met' uit een vaste lijst, opt-in van de opener; wacht op de aanvulling van constitution 4 (0076 is Rust en wasm, v077-a-wasm) | voorgesteld |
| [0090](0090-een-gebouwregister.md) | Eén gebouwregister: sleutel (BAG-id), vaste voorrang gameplay > hero > kit > top 5000 > profiel, `dubbel()` en rapport; de keuze van model, LOD, kleur en rol van een gebouw staat op één plek | voorgesteld |
| [0095](0095-stabiel-60-fps-doel.md) | Prestatiedoel: stabiel 60 fps op het referentieprofiel (throttle 1,32x), regelaar op 16,7 ms met hysterese en vroege stappen, eerste start op de 1%-low; de harde grens van 0079 (geen beeld > 100 ms, geen dip onder 20 fps) blijft; werkt 0079 bij | besloten |
| [0096](0096-zeven-tabs-en-beeld-eerst.md) | Zeven tabs, één menu per ding (doen en beheren samen), een klein pauzeblad met eerlijk stoppen, en beeld eerst: 60 woorden, geen percentages | besloten |
| [0100](0100-godot-en-csharp-voor-de-port.md) | De port: Godot 4.8 met C# op een eigen branch (vervangt 0023 en de Godot-afwijzing in 0076, alleen voor `godot/`) | besloten |
| [0101](0101-lagenopbouw-godot.md) | Lagen: Core, World, Simulation en Net zonder Godot; Game erbovenop | voorgesteld |
| [0102](0102-commandos-events-vaste-tijdstap.md) | Commando's erin, events eruit, vaste tijdstap van 30 Hz | voorgesteld |
| [0103](0103-saveformaat-godot.md) | Eigen save-formaat met migraties; JavaScript-exports blijven woordelijk bewaard | voorgesteld |
| [0104](0104-gebakken-tegels-gtl.md) | De wereld wordt vooraf gebakken tot `.gtl`-tegels | voorgesteld |
| [0105](0105-replicatie-eigen-protocol.md) | Replicatie: eigen protocol, delta-snapshots en overdracht van de host | voorgesteld |
| [0106](0106-internet-spelen-enet-stun-brokers.md) | Internet spelen: ENet, STUN en versleutelde signalering; geen WebRTC | voorgesteld |
| [0107](0107-figuren-gpu-instancing.md) | Mensen als GPU-instanties met een posetextuur | voorgesteld |
| [0108](0108-eigen-testrunner-godot.md) | Eigen testrunner zonder pakketten voor de port | voorgesteld |
| [0109](0109-stemcatalogus-uit-de-javascript-game.md) | De gesproken regels van de Godot-port komen als catalogus uit de JavaScript-game | besloten |
| [0110](0110-dedicated-server-is-het-spel-headless.md) | De dedicated server is het spel zelf, headless in Godot | voorgesteld |
| [0111](0111-een-wereld.md) | Er is één wereld: de provincie; de stad is een plek daarin | besloten |
| [0112](0112-bake-zonder-javascript.md) | De wereldbouw van Godot gaat stap voor stap van JavaScript naar C# | besloten |
| [0113](0113-android-gegevens-als-eigen-zips.md) | Android: kleine gegevens in de APK, wereld en geluid als zips die de speler kiest | besloten |
| [0114](0114-releaselijn-is-godot.md) | De releaselijn is vanaf 0.75.0 de Godot-game: tag `v*`, installer en zip, eigen releasegate | voorgesteld |
| [0115](0115-launcher-en-bijwerken.md) | Launcher die versies ophaalt, controleert, naast elkaar installeert en start; Android haalt de APK op en geeft hem aan het installatiescherm (verruimt 4e) | besloten |
| [0116](0116-modelbouwers-in-csharp.md) | De modelbouwers van herkenningspunten en regio-kits worden in C# herschreven | geaccepteerd |
| [0117](0117-figuren-dichtbij-animationtree-en-ik.md) | Figuren dichtbij: AnimationTree en TwoBoneIK3D, het resultaat in de posetextuur | besloten |
| [0118](0118-herkenningspunten-bevroren.md) | De herkenningspunten van de Godot-wereld staan bevroren in git | vervangen door 0116 |
| [0119](0119-wereldbouwer-in-csharp.md) | De wereldbouwer wordt C#; `game/js` bevriest met de webversie | besloten |
| [0120](0120-shaders-van-anderen-in-de-port.md) | Elf shaderbestanden van anderen (CC0, MIT) in de Godot-port | besloten |
| [0121](0121-echte-groningse-zon-godot.md) | Echte Groningse zon in de Godot-game, in zomertijd (met constitution 3) | besloten |
| [0122](0122-ramen-volgen-het-pand.md) | Ramen tonen wat er echt achter zit (Godot) | voorgesteld |
| [0123](0123-javascript-spel-uit-main.md) | Het JavaScript-spel gaat uit main | besloten |
| [0124](0124-automatische-releases-vanaf-main.md) | Elke push naar main met nieuwe changelogregels wordt getest, gebouwd en uitgebracht | besloten |
| [0125](0125-tegelsleutel-en-bakversnelling.md) | De tegelsleutel volgt wat de baker leest; sneller bakken zonder delen | besloten |
| [0126](0126-spel-haalt-eigen-gegevens-op.md) | Het spel haalt na een klik zelf de gegevenszips van de eigen versie op, op elk platform (verruimt 4e) | besloten |
| [0127](0127-een-windows-installer-die-van-de-launcher.md) | De enige Windows-installer is die van de launcher | besloten |
| [0128](0128-canonvolgorde-van-de-missies.md) | De missies staan weer in de canonvolgorde | besloten |
| [0129](0129-de-launcher-heeft-een-eigen-versie.md) | De launcher heeft een eigen versienummer, los van het spel | besloten |
| [0130](0130-de-launcher-werkt-zichzelf-bij.md) | De launcher werkt zichzelf na een klik bij (verruimt 4e) | besloten |
| [0131](0131-een-launcher-voor-android.md) | Een eigen launcher-app voor Android | besloten |
| [0132](0132-foutmeldingen-en-speelgegevens-met-toestemming.md) | Foutmeldingen en speelgegevens naar Sentry en PostHog, alleen met toestemming | besloten |
| [0133](0133-terugval-op-opengl.md) | Terugval op OpenGL bij een oude videodriver | besloten |
| [0134](0134-downloadpagina-vanzelf-en-schijfkopie.md) | De downloadpagina ververst vanzelf; op de Mac een schijfkopie | besloten |
| [0135](0135-geheugennorm-los-en-8x-msaa.md) | Geheugennorm van 2 GB los; 8x MSAA standaard vanaf licht Middel | besloten |
| [0136](0136-een-lijnbus-dichtbij-is-een-echte-bus.md) | Een lijnbus dichtbij een speler is een echt voertuig, met live-teken | besloten |
| [0137](0137-laden-in-een-sessie.md) | Laden in een sessie: de wereld terug, ieders voortgang blijft | besloten |
