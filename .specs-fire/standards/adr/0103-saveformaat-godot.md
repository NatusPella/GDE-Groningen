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

- **Open (stand 27-12, gelezen in de code):** uit een JavaScript-export worden alleen de positie, prestaties met tellers en kleding met uiterlijk overgenomen (`GameImported`). Geld, inventaris, bezit en verhaalstand niet. Bovendien vuurt `GameImported` niet bij het laden van het slot dat de menu-import maakt, dus langs die weg komt nu alleen de positie mee. Eis 1 is hier niet gehaald; de gegevens zijn wel bewaard.
