# 0103 - Eigen save-formaat met migraties; JavaScript-exports blijven woordelijk bewaard

- **Status:** voorgesteld (gebouwd op `godot/main`; de eigenaar bevestigt)
- **Datum:** 2026-12-27
- **Spec:** `godot/src/Gde.Simulation/Saving/`
- **Gerelateerd:** [0009](0009-saves-lokaal-met-migraties.md)

## Context

Saves mogen nooit stuk gaan, en voortgang uit de JavaScript-game mag niet verloren gaan (0100).

## Besluit

- JSON per slot: `{ format: "gde-godot-save", formatVersion, name, savedAt, state, checksum }` (SHA-256). `state` is `Simulation.Save()`: tick, toeval, spelers en per systeem een sectie onder `ISystem.Key`.
- Migratie n maakt van versie n versie n+1; een uitgebrachte migratie verandert nooit. Vóór de eerste migratie blijft een kopie `.v{n}.orig` staan.
- Atomisch schrijven (`.tmp`, dan verplaatsen), een `.bak`, een kapot bestand als `.broken`; een save van een nieuwere versie wordt nooit overschreven.
- Een sectie die geen systeem opeist, wordt ongewijzigd weer opgeslagen.
- Een JavaScript-export (bron versie 11 en ouder) komt in een nieuw slot; de tekst blijft woordelijk in de sectie `imported`.

## Afgewezen

- **Het JavaScript-formaat overnemen:** vastgeplakt aan `localStorage`-sleutels en aan de structuur van die modules.
- **Binair of Godot `Resource`/`ConfigFile`:** `Resource` kan bij laden code uitvoeren, en Simulation kent geen Godot.
- **De export na omzetten weggooien:** wat nog geen systeem heeft, is dan weg.

## Gevolgen

- **Overgenomen (stand 27-12):** positie, geld, kalenderdag, gespeelde verhaalstappen en de gekozen stap, personage, voertuigen met upgrades en schade, munitie, eten, meubels, gezondheid, pantser, wapen, percelen, huizen, panden, schuld, kleding en uiterlijk, prestaties met tellers en records. Dat gebeurt één keer per speler, zodra het geladen spel draait (`GameSession.TakeOver`); uit een "alles"-export ook de instellingen met een tegenhanger, de muis- en controllerkeuzes (`JsInput`) en een uitgezette telling of updatecontrole (`webTelling`, `updateControle`; een "aan" zet nooit iets aan dat hier uit staat).
- **Nog niet overgenomen:** de speelstatistieken van de save, speeltijd, pantser in de blauwe tas, voertuigkleur, kleur en upgrades van de held, stempels, verhaalvlaggen, kaarten en voorschotten, bezochte plekken, wijkkaarten en evenementen, verkende kaart, veroverde gebieden en garage-ontdekkingen, honger, buren, bijbaan, financiën, vrachtdienst, thuis en woningmarkt, stad, dagen, doel, radio, streken, moeilijkheid, de duif, en de eigen voortgang voor loopbanen, boerderij, visboek, hengeltuig, dieren, voetbal, beleid, reputatie, tuning en snackketen; en de eigen toetsindeling en de instellingen zonder tegenhanger. Niets daarvan is weg: de tekst van de export staat in het slot. Wie een onderdeel alsnog overneemt, verhoogt `ImportedGames.Level` en zorgt dat de stappen die al liepen niet dubbel tellen.
- **De desktop-app zelf wordt niet gelezen.** Het spel kijkt alleen of haar gegevensmap bestaat en vertelt dan hoe je exporteert. Afgewezen: Chromiums LevelDB en IndexedDB zelf ontcijferen (veel eigen code zonder pakketten, breekt met elke Electron-versie, en de app kan er tegelijk in schrijven).
