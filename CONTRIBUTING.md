# Meedoen aan GDE Groningen

Leuk dat je wilt helpen! Bugs melden, ideeën, verbeteringen aan de code,
de kaart of de teksten: alles is welkom. Dit is een hobbyproject, dus een
antwoord kan even duren.

## Een bug of idee melden

Open een [issue](../../issues/new/choose) en kies het sjabloon voor een bug
of een idee. Bij een bug helpen vooral: de versie (zie het startscherm),
je systeem (macOS, Windows, Linux of browser), wat je deed en wat er
gebeurde. Het foutrapport uit het spel (**Over › Problemen ›
Kopieer het rapport**, in het pauzemenu) is goud waard; het bevat geen persoonlijke gegevens.

Een beveiligingsprobleem? Meld dat **niet** in een issue, maar volg
[SECURITY.md](SECURITY.md).

## Aan de slag

Het spel is gemaakt in Godot 4.8 (.NET) met C# en staat in `godot/`. Wat je nodig hebt en hoe je bakt,
start, test en inpakt staat in [godot/README.md](godot/README.md).

```bash
git clone https://github.com/NatusPella/GDE-Groningen.git
cd GDE-Groningen
dotnet build godot/Gde.slnx
godot/scripts/play.sh
```

## Tests

```bash
godot/scripts/test.sh            # alles
godot/scripts/test.sh Traffic    # alleen namen met "Traffic"
```

Zonder gebakken wereld worden de wereldtests overgeslagen.

## Afspraken

- **Codestijl**: sluit aan bij de code eromheen; de regels voor de Godot-code staan in
  [godot/AGENTS.md](godot/AGENTS.md). Geen nieuwe NuGet- of npm-pakketten. Commentaar alleen waar
  het iets uitlegt wat de code zelf niet zegt.
- **Taal**: alles wat een speler ziet of hoort is Nederlands; de stemmen
  spreken Gronings (de gesproken spelling staat in
  `scripts/gronings_spoken.json`). Code, commentaar en commitberichten mogen
  Engels.
- **Geen echte merken, bedrijven of personen.** Verzin een eigen naam
  (zoals Kiekdoar, Radio Proat of de Fjord Escapade). Echte straten en
  openbare gebouwen als decor mogen wel. Zie
  [docs/LICENTIES.md](docs/LICENTIES.md) §6.
- **Saves blijven werken.** Toestand die bewaard moet blijven gaat in `Save` en `Load`, met een test;
  een uitgebrachte migratie in `SaveFormat` verandert nooit (ADR 0103).
- **Geen branch zonder bekeken beelden** (#1304). Raakt je pull request iets
  wat de speler ziet (`godot/src`, teksten, modellen, de wereld), vink dan in
  de beschrijving "Beelden gecontroleerd" aan en voeg beelden, een video of de
  link naar een run van `godot-beelden.yml` toe (zie
  [docs/ACTIONS.md](docs/ACTIONS.md)); raakt hij niets zichtbaars, vink "Geen
  visuele wijzigingen" aan. De check `pr-beelden` keurt dat bij elke PR.
- **Nieuwe gesproken tekst** heeft een opname nodig; zeg in je pull request
  als die er nog niet is, dan regelen we dat.
- **Kaartdata** komt uit OpenStreetMap (ODbL). Verbeter liever OSM zelf en
  bouw de kaart opnieuw dan de JSON met de hand aan te passen.

## Pull requests

Voor automatische PR's geldt ook: houd de PR klein, claim snelheid alleen met een meting voor en na, en blijf van de menu- en HUD-bestanden af zolang de ombouw van ADR 0096 loopt.

Maak een branch, houd de wijziging klein en gericht, en beschrijf wat je
veranderde en hoe je het testte (het sjabloon helpt daarbij).

### Licentie van je bijdrage

Je houdt het auteursrecht op je bijdrage. Door een bijdrage in te sturen:

1. geef je haar vrij onder de licenties van het project: code onder de
   **GPL-3.0-or-later** ([LICENSE](LICENSE)), inhoud (teksten, audio,
   beelden, modellen) onder **CC BY-NC-SA 4.0**
   ([LICENSE-CONTENT.md](LICENSE-CONTENT.md));
2. geef je **NatusPella** daarnaast een wereldwijde, eeuwigdurende,
   onherroepelijke, niet-exclusieve en kosteloze licentie om je bijdrage te
   gebruiken, aan te passen, te verspreiden, onder een andere licentie uit
   te brengen en te verkopen, **ook commercieel** (bijvoorbeeld in een
   betaalde Steam-versie), en om die rechten door te geven;
3. verklaar je dat je dat mag: het is je eigen werk, of je hebt het recht
   om het zo in te sturen, zoals beschreven in het
   [Developer Certificate of Origin 1.1](https://developercertificate.org/).

Bevestig dit met een regel `Signed-off-by: Naam <e-mail>` onder elke
commit; `git commit -s` zet hem er vanzelf onder. Een vaste bijnaam en het
noreply-adres van GitHub zijn prima. Pull requests zonder die regel nemen
we niet over.

De naam GDE en het logo vallen niet onder de licenties van het project.

We houden ons aan de [gedragscode](CODE_OF_CONDUCT.md).

## Vóór je een bijdrage indient: wat niet mag

- **Geen echte merken, bedrijven of personen** in speltekst of beeld; verzin ze
  (register: [docs/MERKENREGISTER.md](docs/MERKENREGISTER.md)). Echte plaatsen en gebouwen mogen.
- **Geen geheimen of persoonsgegevens** in commits: geen sleutels, `.env`, thuispaden
  of e-mailadressen. Controleer met `node scripts/publish_check.mjs`, of zet de
  git-haak aan met `node scripts/install_hooks.mjs`: die weigert een commit waarin
  `scripts/secrets_scan.mjs` een sleutel vindt.
- **Geen auteursrechtelijk materiaal van derden** (muziek, beeld, lettertypen, modellen)
  zonder vermelding van licentie in [NOTICE.md](NOTICE.md) en `licenses/`.
- **Alleen Nederlands** in alles wat een speler ziet of hoort (`node scripts/text_audit.mjs`).
- **Altijd zomer.** Geen winter, sneeuw of natuurijs.
- Privacy en credits: [docs/PRIVACY-EN-CREDITS.md](docs/PRIVACY-EN-CREDITS.md). Op de
  eigenaar na gebruik je in credits geen echte naam: kies een bijnaam.
