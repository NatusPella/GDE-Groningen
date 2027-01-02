# Plan: GDE Groningen porten naar Godot (C#)

Concept ter beoordeling (26-12-2026). Na akkoord gaan de besluiten naar ADR's en de fasen naar
GitHub-milestones en issues (constitution 7: geen roadmap in git). Dit bestand verdwijnt dan.

## 1. Uitgangspunten (besluiten eigenaar, 26-12)

- Dezelfde functionele mogelijkheden als nu, zonder legacy: elk systeem vanaf dag 1 doordacht opgezet.
- Web wacht tot Godot C# naar de browser kan exporteren. Tot dan blijft de JS-webversie staan.
- De JavaScript-game krijgt alleen nog bugfixes.
- Vooraf voorkomen: haperingen, contentgroei zonder budget, enkelspeler-aannames, zwaar proces en
  namen die niet volgens de ADR's zijn.
- De constitution uit `AGENTS.md` blijft gelden.

Dit herziet eerdere keuzes. ADR 0076 wees Godot af (saves, protocol, verhaal en web lopen risico) en
ADR 0023 koos JavaScript. Nieuwe ADR's vervangen beide en noemen die risico's met hun maatregel.

## 2. Uitgangssituatie

- Ca. 530.000 regels in `game/js` (2.671 bestanden), ruim 3.000 testbestanden, 2.978 tegels van 1 km,
  397.000 gebouwen en 580 MB audio.
- De hoofdthread doet simulatie, streaming, modelbouw en tekenen samen. Gemeten: 40 tot 100 ms per
  beeld (p50) op het referentieprofiel en 1,3 tot 3,2 GB heap (`docs/PERF-ANALYSE-21-12.md`).
- Frametijdbudgetten bestaan (ADR 0075), maar dwingen niets af.
- Het doel is stabiel 60 fps op de mediane pc (ADR 0095).

## 3. Waar de prestatiewinst vandaan komt

C# alleen is niet genoeg. De winst komt uit het ontwerp:

1. **Alles vooraf bakken.** Een bouwtool maakt van de kaartdata kant-en-klare meshes, LOD's, botsvormen,
   instantielijsten en navigatiegrafen. Tijdens het spelen wordt geen geometrie gebouwd.
2. **Simulatie los van het beeld.** Vaste tijdstap op een eigen thread. Godot krijgt alleen de uitkomst.
3. **Statische wereld zonder nodes.** Via `RenderingServer`, `PhysicsServer3D` en `MultiMesh`.
4. **Vaste materiaalbibliotheek** (richtgetal 30 tot 40), met alle pipelines vooraf gecompileerd.
5. **Geen allocaties per beeld** in de simulatie, dus geen GC-pieken. Een test bewaakt dit.
6. **Budgetten die falen.** Te veel tijd, geheugen, materialen of draw calls geeft een rode build.

Voorstel voor de normen (eigenaar bevestigt):

| Meting (mediane pc, rijden door de stad) | Norm |
| --- | --- |
| Beeldtijd p50 / p99 | 16,7 ms / 20 ms |
| Beelden boven 50 ms | 0 na het laden |
| Werkgeheugen totaal | hooguit 6,5 GB procesgeheugen (was 2 GB; eigenaar 02-01-2027, [ADR 0135](../.specs-fire/standards/adr/0135-geheugennorm-los-en-8x-msaa.md)) |
| Laden tot bestuurbaar | hooguit 15 s |

## 4. Architectuur

```
godot/
  Gde.sln
  src/Gde.Core/        regels, spelstaat, commando's, gebeurtenissen (geen Godot)
  src/Gde.Simulation/  verkeer, voetgangers, politie, missies (geen Godot)
  src/Gde.World/       tegelformaat, ruimtelijke vragen, routes (geen Godot)
  src/Gde.Net/         protocol, sessie, transport achter een interface (geen Godot)
  src/Gde.Game/        Godot-project: beeld, geluid, invoer, UI
  tools/Gde.Baker/     kaartdata naar gebakken tegels
  tests/               dotnet test, plus een klein aantal scènetests in Godot
```

De projectverwijzingen dwingen de grens af: `Core` kan Godot niet eens aanroepen.

**Kernregels vanaf dag 1**

- **Eén weg voor elke handeling:** invoer wordt een commando, de simulatie voert het uit, het beeld
  leest de staat. Ook alleen spelen is een sessie van één.
- **Spelers zijn altijd een verzameling.** Er bestaat geen "de speler" in `Core` of `Simulation`.
  Geld, voortgang en gezocht-niveau hangen aan een spelerprofiel.
- **Geen hostrechten** (ADR 0069). Groepsbesluiten lopen via één stembouwsteen.
- **Eén serialiseerbare wereldstaat**, gebruikt voor opslaan, later aansluiten en hostwissel.
- **Data, geen code:** missies, dialogen, voertuigen, winkels en prijzen zijn gevalideerde databestanden.
- **Eén register per soort** (gebouwen, voertuigen, interacties, menu's). Geen tweede systeem ernaast.
- **Zwevende oorsprong.** De provincie is te groot voor gewone precisie, en dubbele precisie vraagt een
  eigen engine-build. Posities zijn overal tegel plus verschuiving, ook over het netwerk.

**Samen spelen.** Eigen protocol in `Gde.Net` met dezelfde opzet als nu: WebRTC, STUN, openbare brokers,
end-to-end versleuteld, toestemming, besloten als standaard.

**Saves.** Nieuw formaat met versienummer en migraties. Een importtool leest de bestaande exportbestanden,
zodat spelers hun voortgang meenemen.

**Behouden als invoer:** audio, modellen (glTF), fonts, iconen, verhaal- en humorbestanden en de ruwe
kaartdata. De oude kaartscripts leveren eerst nog invoer voor de baker en gaan daarna ook naar C#.

**Branch (besluit eigenaar, 26-12).** De hele port komt op een eigen langlopende branch (voorstel:
`godot/main`), in de map `godot/`. Pull requests van de port gaan naar die branch. `main` en de
JavaScript-game blijven onaangeroerd, dus teruggaan kan altijd. Bugfixes van `main` worden regelmatig in
`godot/main` gemerged, nooit andersom. Samenvoegen met `main` gebeurt pas na een apart besluit van de
eigenaar.

## 5. Fouten uit het verleden, met een poort per fout

| Fout | Maatregel die de build laat falen |
| --- | --- |
| Haperingen | Perfroute in CI vanaf de eerste plak; allocatietest; geen meshbouw in `Gde.Game` |
| Contentgroei | Budgetbestand per categorie; verhogen kan alleen met een besluit van de eigenaar |
| Enkelspeler-aannames | Elke systeemtest draait ook met twee spelers, later aansluiten en wegvallen |
| Verkeerde namen | .NET-naamgeving als compilerfout; code Engels; "multiplayer", nooit "coop" |
| Nederlands in code | De UI accepteert alleen tekstsleutels, dus losse tekst compileert niet |
| Merken, namen, "de Grunn", winter | Controle op de tekstbestanden |
| Dubbele systemen | Eén register per soort; een nieuw register vraagt een ADR |
| Ongeziene features | Niet klaar zonder beeld, perfmeting en Samen spelen-regel |
| Zwaar proces | Zie hieronder |

**Lichter proces**

- `main` is altijd groen; alleen via pull request met verplichte checks.
- Eén spec per systeem en ADR's alleen voor dure keuzes. Geen losse auditrapporten in `docs/`.
- Tests controleren gedrag. De gewone testronde blijft onder de 5 minuten.
- Hooguit drie parallelle werkstromen, elk met een eigen systeem en eigen bestanden.
- Nieuwe `AGENTS.md`, kort: constitution, architectuurregels en de poorten.

## 6. Fasen

Elke fase heeft een poort. Zonder groen begint de volgende niet.

**Fase 0: bewijzen.** Wegwerpcode voor de grootste risico's.

1. De stad bakken en er met de auto doorheen rijden: fps, geheugen, bakduur en schijfgrootte.
2. 60 voertuigen en 46 geanimeerde mensen tegelijk.
3. Twee spelers via WebRTC en de openbare brokers, op twee netwerken.
4. C#-export naar een echt Android-toestel.
5. Een bestaand exportbestand inlezen.

Poort: de normen uit hoofdstuk 3 haalbaar op 1 en 2, en de eigenaar geeft go of no-go.

**Fase 1: fundament.** Solution, CI, alle poorten uit hoofdstuk 5, ADR's en de **functie-inventaris**:
elk systeem als issue met wat de speler kan, de Samen spelen-regel en het acceptatiecriterium. De
inventaris komt uit het spel, de specs en de menu's, niet uit de bestandsindeling.
Poort: de eigenaar keurt de inventaris goed.

**Fase 2: verticale plak.** Het eerste halfuur: lopen, fietsen, autorijden, gesprekken, eerste missies,
HUD, opslaan, twee spelers.
Poort: playtest door de eigenaar en de perfnorm groen.

**Fase 3: systemen.** In deze volgorde, elk af volgens de poorten:

1. Verkeer, voetgangers en politie.
2. Alle voertuigen, ook boot en lucht.
3. Geld, bezit, garage, boerderij en loopbaan.
4. Bijbanen, minigames, sport en activiteiten.
5. De hele provincie, landmarks, interieurs en weer.

**Fase 4: verhaal.** Alle aktes, cutscenes, stemmen en bellen.

**Fase 5: oplevering.** Inventaris volledig afgevinkt, save-import, Windows, macOS, Linux, Android,
Steam en releaseketen. Daarna gaat de JS-versie naar het archief (de webversie blijft tot Godot web kan).

Ik geef nog geen doorlooptijd: daar is geen basis voor. Na fase 1 is die te schatten uit de inventaris
en het gemeten tempo.

## 7. Risico's

| Risico | Wat we doen |
| --- | --- |
| Godot krijgt geen C#-webexport of pas laat | Aanvaard; `Core` en `Simulation` blijven vrij van desktop-API's |
| Web zou een andere renderer vragen (Compatibility) | Materialen eenvoudig houden en zelf beheren |
| C# op Android geldt nog als experimenteel (niet in de officiële docs nagegaan) | Proef 4 in fase 0 |
| Gebakken wereld wordt te groot | Proef 1 meet het; anders meer instanties en minder unieke meshes |
| Godot 4.8 vraagt .NET 10 | Versies vastzetten in de repo |
| "Pariteit" blijft schuiven | De inventaris is de enige maatstaf; JS krijgt alleen bugfixes |

## 8. Nog te beslissen

1. **Android:** in de eerste release of daarna?
2. **Referentie-pc:** een echte mediane pc om op te meten, of blijft het bij emulatie?
3. **Normen** uit hoofdstuk 3 bevestigen.

## Bronnen

- [Godot: Exporting for the Web](https://docs.godotengine.org/en/latest/tutorials/export/exporting_for_web.html) (C# kan niet naar web)
- [Godot 4.8 (stable)](https://godotengine.org/download/archive/4.8-stable/)
- [Godot: Large world coordinates](https://docs.godotengine.org/en/stable/tutorials/physics/large_world_coordinates.html)
