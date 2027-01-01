# 0132 - Foutmeldingen en speelgegevens, alleen met toestemming

- **Status:** besloten
- **Datum:** 2027-01-01
- **Spec:** `.specs-fire/standards/publicatie.md`; constitution 4k in [AGENTS.md](../../../AGENTS.md); gebeurtenissen en velden in [docs/TELEMETRIE.md](../../../docs/TELEMETRIE.md)

## Context

De eigenaar wil zien waar spelers vastlopen, afhaken of een crash krijgen (besluit 01-01-2027): PostHog (EU) voor speelgedrag, Sentry (EU) voor fouten, logs, metingen en tracing, in spel en launcher, met toestemming vooraf. Dit verruimt constitution 4 en vervangt de uitspraak "geen telemetrie".

## Besluit

1. **Niets zonder ja.** Eén vraag, eenmalig, met ja en nee even groot; standaard uit. Twee schakelaars in Instellingen: "Foutmeldingen en techniek" (Sentry) en "Speelgegevens" (PostHog). Het antwoord staat in `privacy.json` in de gebruikersmap van het spel; launcher en spel delen dat bestand, dus wie eerst vraagt, vraagt voor beide. Het wordt vlak voor elk verzenden opnieuw gelezen. Wat vóór het antwoord gebeurt, wordt niet bewaard.
2. **Alleen een uitgeleverd programma dat een speler zelf startte** (`TelemetryGate`): niet in de editor, tests, headless, dedicated server, speelbot, beeld- of meetruns, en niet met `--no-error-log`.
3. **Twee wegen.** Fouten uit onze eigen code, logs, metingen, tracing en speelgebeurtenissen gaan via een eigen verzender (`godot/src/Gde.Launcher/Telemetry`): gewone HTTPS-POSTs, wachtrij met maximum, vijf seconden time-out, stil falen, niets op schijf; bij afsluiten hooguit 1,5 seconde wachten. **Native crashes** (motor, stuurprogramma, geheugen) gaan via de officiële **Sentry SDK voor Godot 2.6.1** in de desktopprogramma's van spel en launcher (eigenaar, 01-01-2027: "dat is de officiële weg, en anders zien we de ergste fouten niet").
   - De SDK wordt niet vooraf gestart (`auto_init` uit) en pas na een ja vanuit de code aangeroepen (`NativeCrashes`); een nee sluit hem en wist zijn map en `sentry.dat`. Dat laatste bestand, met een nummer voor de computer, schrijft de SDK al bij het laden, ook zonder ja; het wordt bij elke start zonder ja gewist en nooit verstuurd.
   - Windows en Linux gebruiken de "native" backend in de stand alleen-stack (`crash_reporting_mode` = 1): **er gaat geen minidump of ander geheugen weg**. macOS gebruikt de Cocoa-SDK.
   - De logger, broodkruimels, sessies, logbestanden, schermafbeeldingen en de apparaatbeschrijving van de SDK (met een blijvend apparaatnummer) staan uit of zijn vervangen; de gebruiker is het willekeurige nummer van deze start met adres `0.0.0.0`.
   - Alleen de GDExtension wordt gebruikt, niet de .NET-laag: geen NuGet-pakketten, en bouwen en testen hebben de binaries niet nodig.
   - De binaries (ongeveer 50 MB zip) staan niet in git: `godot/scripts/fetch_sentry.mjs` haalt de vastgepinde release op en controleert de SHA-256; `package.sh` en `package_launcher.sh` doen dat vóór het exporteren.
   - **Android houdt alleen de eigen verzender** (geen native crashes): de SDK is daar een AAR-plugin die een Gradle-export vraagt. Die staat uit, deze machine heeft geen Android-SDK, en een ongeteste wijziging van de release-APK is niet verantwoord. `package.sh` haalt de addon voor Android weg.
4. **Privacy.** Geen naam, account, e-mail, machine-id, chat, sessienaam of vrije tekst in gebeurtenissen (alleen getallen, inhouds-id's en bij `performance` de geschoonde namen van onderdelen). Foutmeldingen worden geschoond (paden, adressen, e-mail, tekst tussen aanhalingstekens, gebruikers- en computernaam); van een bestand blijft alleen de naam. Sentry krijgt `infer_ip: never` en het vaste adres `0.0.0.0`: zonder dat laatste zette Sentry de proefmelding toch op de kaart (gezien op 01-01-2027, daarna niet meer). PostHog krijgt `$process_person_profile: false` en `$geoip_disable: true`.
5. **Willekeurig nummer per start**, niet bewaard. De totale speeltijd (en die van het huidige spel) telt het spel zelf op in `playtime.json` en gaat als los getal mee: daarvoor is geen blijvend nummer nodig, en uitzetten wist het bestand. Apparaatgegevens (videokaart, processor, geheugen, scherm, besturingssysteem, vrije ruimte als klasse, bij een telefoon het type) gaan mee bij `performance` (eigenaar, 01-01-2027); de combinatie zegt iets over het soort computer, niet over wie er speelt, en hangt aan niets dat een volgende start herkent. Een blijvend nummer zou terugkerende spelers kunnen tellen, maar dat is niet gevraagd en maakt van de gegevens iets dat bij één apparaat hoort.
6. **Grenzen per start**, omdat het gratis volume door alle spelers wordt gedeeld: 10 foutmeldingen, 100 logregels, 50 metingen, 10 getimede handelingen (en die alleen bij 1 op de 5 starts), 500 speelgebeurtenissen.
7. **Geen profiling.** Het gratis Developer-abonnement heeft 0 profieluren; die bestaan alleen als betaald verbruik. Profiling voor .NET is bovendien alfa en voor Godot niet beschreven. Er wordt geen betaalbudget ingesteld.
8. Geen schermafbeeldingen, sessie-opnames of meegestuurde logbestanden.

9. **Melding na een crash** (eigenaar, 01-01-2027, #2047). Loopt het spel vast en kan de speler het niet zelf oplossen (`CrashAdvice`), dan biedt de launcher "Meld dit probleem". De speler ziet precies wat er gaat en kiest "Versturen" of "Niet versturen"; dat ja geldt voor dit ene bericht, ook als de schakelaars uit staan. Inhoud: versie, besturingssysteem, videokaart, geheugen, foutcode en een geschoond stukje logboek (alleen motorversie, fouten, waarschuwingen en hun stacks, hooguit 40 regels). Alleen in een uitgeleverde launcher. Dit is de enige uitzondering op punt 8.

## Afgewezen

- **Alleen een eigen verzender** (eerste versie van dit besluit): die ziet geen native crashes.
- **Crashpad of minidumps** (standaard van de SDK): een minidump bevat geheugen van het programma en volledige paden, en wordt niet op de computer van de speler geschoond.
- **De .NET-laag van de SDK en `Sentry` (NuGet):** de fouten van het spel komen als tekst uit de logger van Godot en worden al geschoond verstuurd; de laag zou de csproj, de restore en elke build raken.
- **De binaries in git:** 40 tot 50 MB per versie.
- **PostHog-SDK.** Drie POST-velden zijn niet genoeg reden voor een afhankelijkheid.

## Gevolgen

- **Paden bij native crashes.** De lijst met geladen onderdelen draagt volledige paden, dus bij een installatie in de gebruikersmap de Windows-gebruikersnaam. De code kan die niet schonen (het hulpprogramma van de SDK stelt de lijst samen). Dit moet Sentry doen: een regel "Usernames in filepaths", zie [docs/TELEMETRIE.md](../../../docs/TELEMETRIE.md). **Die regel hoort er te staan vóór de eerste release hiermee.**
- **Crashes vanuit C#.** Een fout in native code die rechtstreeks vanuit C# is aangeroepen, vangt .NET zelf af ("Fatal error"); Sentry ziet die niet (gezien op 01-01-2027 met `OS.Crash` vanuit C#; dezelfde crash vanuit de motor kwam wel binnen).
- **Leesbare stacks.** Beheerde fouten hebben functienamen en regels uit de PDB's van de export. Native frames in de motor zijn adressen tot de officiële debugsymbolen van deze Godot-versie (release `godot-builds` 4.8-stable, `..._mono_debugsymbols_windows_release_x86_64.exe.zip` en de tegenhangers) met `sentry-cli debug-files upload` in beide projecten staan; dat vraagt een token van de eigenaar en is niet gedaan.
- **Downloaden bij het bouwen:** een release heeft GitHub nodig voor de SDK.
- Geen broodkruimels, release-health of herverzending na offline voor de eigen verzender.
- De GoatCounter-starttelling (ADR 0059) verandert niet.
- **Samen spelen:** per speler, na de eigen toestemming, alleen over wat die speler zelf deed. Geen gevolgen voor protocol, snapshots of voortgang.
