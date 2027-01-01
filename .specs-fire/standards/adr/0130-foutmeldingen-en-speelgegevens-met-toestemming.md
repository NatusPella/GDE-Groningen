# 0130 - Foutmeldingen en speelgegevens, alleen met toestemming

- **Status:** besloten
- **Datum:** 2027-01-01
- **Spec:** `.specs-fire/standards/publicatie.md`; constitution 4k in [AGENTS.md](../../../AGENTS.md); gebeurtenissen en velden in [docs/TELEMETRIE.md](../../../docs/TELEMETRIE.md)

## Context

De eigenaar wil zien waar spelers vastlopen, afhaken of een crash krijgen (besluit 01-01-2027): PostHog (EU) voor speelgedrag, Sentry (EU) voor fouten, logs, metingen en tracing, in spel en launcher, met toestemming vooraf. Dit verruimt constitution 4 en vervangt de uitspraak "geen telemetrie".

## Besluit

1. **Niets zonder ja.** Eén vraag, eenmalig, met ja en nee even groot; standaard uit. Twee schakelaars in Instellingen: "Foutmeldingen en techniek" (Sentry) en "Speelgegevens" (PostHog). Het antwoord staat in `privacy.json` in de gebruikersmap van het spel; launcher en spel delen dat bestand, dus wie eerst vraagt, vraagt voor beide. Het wordt vlak voor elk verzenden opnieuw gelezen. Wat vóór het antwoord gebeurt, wordt niet bewaard.
2. **Alleen een uitgeleverd programma dat een speler zelf startte** (`TelemetryGate`): niet in de editor, tests, headless, dedicated server, speelbot, beeld- of meetruns, en niet met `--no-error-log`.
3. **Eigen verzender, geen SDK** (`godot/src/Gde.Launcher/Telemetry`): gewone HTTPS-POSTs, wachtrij met maximum, vijf seconden time-out, stil falen, niets op schijf. Bij afsluiten wacht het programma hooguit 1,5 seconde.
4. **Privacy.** Geen naam, account, e-mail, machine-id, chat, sessienaam of vrije tekst in gebeurtenissen (alleen getallen en inhouds-id's). Foutmeldingen worden geschoond (paden, adressen, e-mail, tekst tussen aanhalingstekens, gebruikers- en computernaam); van een bestand blijft alleen de naam. Sentry krijgt `infer_ip: never` en het vaste adres `0.0.0.0`: zonder dat laatste zette Sentry de proefmelding toch op de kaart (gezien op 01-01-2027, daarna niet meer). PostHog krijgt `$process_person_profile: false` en `$geoip_disable: true`.
5. **Willekeurig nummer per start**, niet bewaard. Een blijvend nummer zou terugkerende spelers kunnen tellen, maar dat is niet gevraagd en maakt van de gegevens iets dat bij één apparaat hoort.
6. **Grenzen per start**, omdat het gratis volume door alle spelers wordt gedeeld: 10 foutmeldingen, 100 logregels, 50 metingen, 10 getimede handelingen (en die alleen bij 1 op de 5 starts), 500 speelgebeurtenissen.
7. **Geen profiling.** Het gratis Developer-abonnement heeft 0 profieluren; die bestaan alleen als betaald verbruik. Profiling voor .NET is bovendien alfa en voor Godot niet beschreven. Er wordt geen betaalbudget ingesteld.
8. Geen schermafbeeldingen, sessie-opnames of meegestuurde logbestanden.

9. **Melding na een crash** (eigenaar, 01-01-2027, #2047). Loopt het spel vast en kan de speler het niet zelf oplossen (`CrashAdvice`), dan biedt de launcher "Meld dit probleem". De speler ziet precies wat er gaat en kiest "Versturen" of "Niet versturen"; dat ja geldt voor dit ene bericht, ook als de schakelaars uit staan. Inhoud: versie, besturingssysteem, videokaart, geheugen, foutcode en een geschoond stukje logboek (alleen motorversie, fouten, waarschuwingen en hun stacks, hooguit 40 regels). Alleen in een uitgeleverde launcher.

## Afgewezen

- **`sentry-godot` 2.6.1** (officiële SDK, met native crashes). Niet veilig in te bouwen: (a) op Android is het een Godot-plugin die een Gradle-bouw vraagt, en onze APK-export heeft die uit; (b) een minidump van een native crash bevat geheugen van de stack en volledige modulepaden (dus de Windows-gebruikersnaam) en gaat buiten de schoonmaak van de client om; (c) zo'n 60 MB binaire bestanden in git of een extra downloadstap in elke workflow; (d) macOS, Linux en Android zijn hier niet te controleren.
- **`Sentry` 7.1.1 (.NET, NuGet).** De fouten van het spel komen als tekst uit de logger van Godot, niet als uitzonderingsobject, dus het sterke punt van de SDK vervalt; de standaardwaarden zouden per stuk uitgezet en bewaakt moeten worden.
- **PostHog-SDK.** Drie POST-velden zijn niet genoeg reden voor een afhankelijkheid.

## Gevolgen

- **Wat verloren gaat:** native crashes (motor, stuurprogramma, geheugen) komen niet binnen; het spel en de launcher melden alleen beheerde (.NET) fouten en wat Godot als fout of waarschuwing logt. Geen broodkruimels, geen release-health en geen herverzending na offline.
- **Leesbare stacks:** functienamen en regelnummers komen uit de portable PDB's die Godot standaard meelevert (`dotnet/include_debug_symbols`); er is geen upload en geen auth-token nodig. Native symbolen zouden eigen exporttemplates met debuginfo en `sentry debug-files upload` vragen.
- De GoatCounter-starttelling (ADR 0059) verandert niet.
- **Samen spelen:** per speler, na de eigen toestemming, alleen over wat die speler zelf deed. Geen gevolgen voor protocol, snapshots of voortgang.
