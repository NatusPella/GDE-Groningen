# Godot-port: regels voor agents (vullen de AGENTS.md in de root aan; de constitution daar geldt)

## Eisen van de eigenaar (ADR 0100)

1. **Geen systeem of data verliezen.** Alles wat de JavaScript-game kan, komt terug; bestaande voortgang gaat mee.
2. **Multiplayer first, performance first.** Elk systeem werkt vanaf het begin met meer spelers; meet voor je
   iets duurs toevoegt.
3. **Native Godot waar dat kan.** Schrijf iets alleen zelf met een reden (testen zonder engine, gedrag van de
   JavaScript-game, gemeten winst) en zet die reden in de code of een ADR.

## Lagen en mappen

`Core` ← `World`, `Net`; `Core` + `World` ← `Simulation`; `Game` gebruikt alles (ADR 0101). Uitleg per map:
[README.md](README.md). Keuzes: ADR 0100 t/m 0108 in `../.specs-fire/standards/adr/`; een nieuwe dure keuze
krijgt een ADR in dezelfde commit.

## Regels

- Branch: `godot/main`. Een agent werkt in een eigen worktree en branch `godot/<systeem>`, commit klein,
  pusht en merget niet.
- Raak alleen de mappen van je eigen systeem aan. Wijzig `Gde.Core` niet; heb je er iets nodig, meld het
  in je eindrapport. Eigen commando's en events staan in je eigen map.
- Code, namen en comments in het Engels. Spelertekst alleen als `TextKey`, met het Nederlands in
  `text/<systeem>.nl.json`. Zeg "multiplayer", nooit "coop".
- Namespace `Gde.<Onderdeel>`, nooit `Gde.Simulation.*`: die verbergt de klasse `Gde.Core.Simulation`.
- Geen "de speler": elke toestand die van een speler is, hangt aan een `PlayerId`. Alles werkt met nul,
  een of meer spelers, ook bij later aansluiten en wegvallen.
- Systemen praten via `IEvent` en de interfaces in `Gde.Core`, niet via verwijzingen naar elkaar.
- Geen Godot in `Core`, `World`, `Simulation` of `Net`. Geen NuGet-pakketten of andere downloads.
- Geen allocaties per tick in het vaste pad; test dat met `Check.Allocated`.
- Toestand die bewaard moet blijven, gaat in `Save` en `Load`, met een test. Een uitgebrachte migratie in
  `SaveFormat` verandert nooit (ADR 0103).
- Invoer verandert het spel alleen via een commando; systemen reageren op events (ADR 0102).
- Wat een gast moet zien: een snapshotsectie in `Gde.Game/Multiplayer`, aan beide kanten in dezelfde volgorde
  geregistreerd (ADR 0105). Verandert het protocol onverenigbaar, verhoog dan de versie in de handdruk.
- Wereldmeshes worden gebakken (`tools/Gde.Baker`), niet tijdens het spelen gebouwd (ADR 0104). Verandert het
  tegelformaat, dan krijgt het een nieuw kenmerk.
- Een nieuw bestand in `Gde.Game` zonder Godot dat de tests nodig hebben, komt in `tests/Gde.Tests/Gde.Tests.csproj`.
- De JavaScript-game is de functionele specificatie: lees de spec in `.specs-fire/standards/` en de
  modules in `game/js`. Neem regels en getallen over, niet de structuur.
- Meld eerlijk wat nog ontbreekt ten opzichte van de JavaScript-game.

## Bouwen en testen

```bash
export DOTNET_ROOT=/opt/homebrew/opt/dotnet@10/libexec
godot/scripts/bake.sh <wereldmap van de JavaScript-game>   # een keer: maakt godot/data/wereld
godot/scripts/test.sh <filter>
```

Er is één wereld, de provincie (ADR 0111): geen aparte stadsmap, -stand of -terugval. Zonder `test.sh` wijst
`GDE_WORLD` naar `godot/data/wereld`. Vanuit `godot/` kan ook `$DOTNET_ROOT/dotnet run --project tests/Gde.Tests -- <filter>`. De wereld-, duur- en
budgettests draaien niet in CI: draai ze lokaal. Bouwen, bakken, beeldtest en uitgave: [README.md](README.md).
