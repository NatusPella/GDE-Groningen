# Pariteit JavaScript-game → Godot-port, vierde meting (godot/main @ 183e04cda, 27-12)

Alleen gelezen: broncode, data, scripts en git. Niets gebouwd, getest, gestart of in beeld bekeken. **Aanwezig** = de kern is aangesloten en bereikbaar; dat zegt niets over werking of beeld.

## Telling (180 functies)

| meting | aanwezig | deels | ontbreekt |
|---|---|---|---|
| 1 (41d65d255) | 13 | 89 (36 niet aangesloten) | 78 |
| 2 (f217f80ee) | 68 | 79 (4) | 33 |
| 3 (2a30d633b) | 109 | 53 (2) | 18 |
| **4 (183e04cda), zelfde maat als eerder** | **171** | **7 (0)** | **2** |
| 4, streng: ook voor een gast | 163 | 15 | 2 |

Zelfde maat = beoordeeld voor solo en wie het spel opende, zoals in meting 1 t/m 3. Van de 71 punten uit meting 3 zijn er 62 nu aanwezig.

**Resterend (9):** ontwerpstijl/labels zonder overlap (niet te beoordelen zonder beeld); woning inrichten (alleen op een 2D-plattegrond, `Economy/HomeDesignPages.cs`); wachtkamer; snapshots van alle systemen; samen voetballen (niet beproefd); museumkraak (rollen zinloos zolang een gast niets ziet); prestatienorm p99 niet bewezen. Ontbreekt: dedicated server; web en Android (keuze eigenaar).

**Aanwezig, maar niet voor een gast (8, strenge telling):** signaalfases; missievoertuigen/doelwitten; missiedecor en figuren; metgezel en wisselen; dieren/vee/boeren; ambulance/brandweer/incidenten; straattafereeltjes en uitspraken; groeten/aanspreken.

## Bevindingen

1. **Een gast kan het verhaal niet spelen.** Lopende missies worden niet opgeslagen (`StorySystem.Load` wist ze) en `GuestMirror` spiegelt ze niet. `StoryWorld.Describe` en `Cast` geven bij een gast niets: geen actieplekken, E doet niets (`GuestAction`: `_guide.At` is altijd onwaar), geen timingbalk, doelwit, figuren, metgezel, decor, bewakers of lasers. De gast ziet alleen titel, label, vraag en doelpunt (`StatusSection`).
2. **Een gast ziet een lege wereld op onderdelen.** `CountrysideSystem`, `EmergencySystem`, `StreetSceneSystem`, `HeistSystem` en incidenten worden bij de gast niet getikt en niet gestuurd. Aaien werkt wel, op een onzichtbaar dier. Tekstballonnen: `Main.World.cs` geeft `CityView.Draw` bij een gast 0 voetgangers; `GuestView` gooit `Line`, houding en stemming weg.
3. Een gast krijgt geen F-prompt (`ShowGuestHud` toont alleen `Action()`), ook niet "start missie".
4. **Pakket mist parkeerdata:** `scripts/package.sh` kopieert `game/data` niet; `ParkingMap.Load` geeft dan stil een lege kaart (`GameSession.Street.cs:16`). Parkeerbeleid werkt dus niet in de uitgave.
5. **Gebouwd maar niet aangesloten** (klein, binnen "aanwezige" functies): `SetRoadRage` (instelling uit/weinig/normaal/veel heeft geen knop); `ReputationSystem.GreetFactor`/`StareChance`; `Agenda.CrowdAt`/`RoutePenalty`/`SoundAt`/`PedestrianCap` (evenementen trekken geen drukte en sluiten niets); `IncidentRules.BikeWobble`; `ClothingRules.Compliment`; `AudioDirector.UnlockSecret`; `PoliceSystem.CameraBroken`; `SelectWeaponCommand`, `CyclePresetCommand`, `ImportPresetCommand`; `Hud.OnStep` (dode code). `StartParticipationCommand` wordt alleen door `LanTest` gestuurd.
6. `play.sh` bakt niet opnieuw als alleen de bakker is gewijzigd: oude tegels missen bermen, markeringen en gras (`--rebake`).

## Branch main sinds de afsplitsing

- Afsplitsing: cb71cc312 (26-12 18:38). Daarna op `origin/main` (c0f69e31f): release 0.74.0 en één fix, f554657a7 (lading op open wagens over het net). Die speelt in de port nog niet, want open opleggers met lading bestaan daar niet.
- De lokale ref `main` staat op 14-12 en is verouderd.
- **Inhoud uit 0.74.0** (van vlak vóór de afsplitsing, dus buiten de 180) die niet in de port is gevonden: verkeer met opleggers, aanhangers en caravans (`Traffic/` kent geen trailer); scharen en gewicht van aanhangers; laadarm; ruigte langs sloten. Niet nagegaan: voller platteland, detail werktuigen en motoren, rustigere uitgezoomde kaart, overdracht tegenover kickstemming.
- Bijbaanronde meetellen voor wie meedoet (e6ac50655): de port doet dit al (`JobPaid` per speler geeft `StorySignal`).

## Steekproef "aanwezig" (aansluiting in code gezien)

Winkels met E, overspuiten, tanken, huis kopen, slapen, missie afbreken, slot kapotschieten, gore-uitzetter bij inbraak, tijdstem, rit overslaan, brug en sluis, huisdier, aaien, aanhanger, stoel wisselen, radio-ondertitels, bijbaanplekken op de kaart, auto uit verkeer, stoplichten, aanhoudingsscherm, autosave, export, credits, vertrekborden, oefenmodus, geluidsbijschriften, kleurenblind, meldingsniveau, laadscherm, dagboek, mislukt-kaart, stap overslaan, personage wisselen, loopbaanpagina's, stadion, ghost, pings en geld geven, kickstemming, openbare lijst. Alle gezien; kanttekeningen staan hierboven. Internet spelen is niet tegen echte brokers beproefd.

# Werkpakketten (volgorde op waarde voor de speler)

Gedeelde bestanden: pakket 2 is eigenaar van `Multiplayer/{Replication,GuestMirror,Sections,GuestView}.cs` en `Main.Lan.cs`; pakket 1 levert zijn sectie als eigen bestand plus de regels die pakket 2 erin zet.

## 1. Verhaal voor een gast
- Nieuwe sectie en mirror voor `StoryWorld`-taak, meter, voertuig, doelwit, rol van figuren, metgezel, konvooi, decor; museumkraak (bewakers, camera's, lasers, meter per speler).
- F-prompt "start missie" bij de gast; test: gast speelt een actiestap en M06 over de lijn.
- Bestanden: `Simulation/Story`, `Game/Story`, nieuw `Multiplayer/StorySection.cs`.

## 2. Levende wereld voor een gast
- Dieren, boeren en gewassen; ambulance/brandweer, straattafereeltjes, incidenten; tekstballonnen, houding en stemming van voetgangers; F-prompt (dieren, dierenwinkel).
- Daarna per systeem een proef met twee instanties, samen voetballen incluis.
- Bestanden: `Multiplayer` (zie boven), `Game/{Countryside,Services,City}`, `Main.Lan.cs`, `Main.World.cs` (één regel).

## 3. Uitgave
- `package.sh`: `game/data` mee (parkeren); nalopen op meer ontbrekende bestanden, en een controle die luid faalt.
- `play.sh`: opnieuw bakken als de bakker is gewijzigd; prestatienorm op het volle spel meten; `visual_test.sh` en de verhaalbot in de echte wereld draaien.
- Web/Android voorleggen aan de eigenaar.

## 4. Inhoud uit 0.74.0
- Verkeer met opleggers, aanhangers en caravans; lading (met netwerk); scharen; laadarm; ruigte langs sloten; nalopen van platteland, werktuigen, motoren en kaartzoom.
- Bestanden: `Simulation/{Traffic,Vehicles}`, `Game/VehicleModels`, `tools/Gde.Baker`, `Game/Map`.
- Eerst navragen of dit binnen de port valt: de afspraak "alleen bugfixes" geldt vanaf het porten.

## 5. Niet-aangesloten code en woningrestje
- De lijst uit bevinding 5 aansluiten of verwijderen; meubels zichtbaar in een beloopbare woning; labels van boot, trein, vliegtuig via `UiZones`.
- Bestanden: `Game/{Ui,Settings,Interiors,Economy}`, `Simulation/{Business,Services,Wardrobe}`; `Main*.cs` alleen de haakjes, na pakket 2.

## 6. Wachtkamer en dedicated server
- Wachtkamer met "Spel starten" door iedere speler; dedicated server zonder lokale speler (`HostSession` kan dat al volgens de documentatie) met serverconsole (ADR 0069).
- Bestanden: `Gde.Net`, `Multiplayer/{Pages,LanGame*}.cs`, nieuw servertool.
