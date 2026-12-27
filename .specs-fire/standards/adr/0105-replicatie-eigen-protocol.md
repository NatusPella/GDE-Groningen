# 0105 - Replicatie: eigen protocol, één simulatie, delta-snapshots en overdracht van de host

- **Status:** voorgesteld (gebouwd op `godot/main`; de eigenaar bevestigt)
- **Datum:** 2026-12-27
- **Spec:** `godot/src/Gde.Net/`, `godot/src/Gde.Game/Multiplayer/`
- **Gerelateerd:** [0024](0024-eenspeler-is-een-sessie-van-een.md), [0069](0069-geen-hostrechten.md)

## Context

Samen spelen moet werken met later aansluiten, wegvallen en zonder hostrechten.

## Besluit

- Eén kant draait de simulatie (uitvoering, geen recht); gasten sturen commando's en krijgen events en snapshots. De afzender van een commando is altijd de speler van de verbinding.
- `NetRegistry`: elk systeem meldt commando's, events en snapshotsecties aan. Zonder eigen codec gaat een bericht als JSON (reflectie, `JsonCodecs`).
- Snapshots op 20 Hz als verschil met de laatst bevestigde; invoer op 30 Hz; alles over onbetrouwbare datagrammen achter `ITransport`, met een eigen `ReliableChannel` voor wat aan moet komen. Ver leven alleen bij een gast in de buurt (`Interest`). Een gast toont iets in het verleden (interpolatie) en voorspelt de eigen auto.
- De opvolger krijgt elke 5 s een reservekopie (`HandoverPackage`) en neemt over als de host wegvalt. Kicken en groepskeuzes zijn stemmingen.
- Hooguit 16 spelers.
- Een stoel wordt teruggevonden met een willekeurig token per sessie-id, bewaard in `user://gde-seats.json` (alleen `gde-seats`: sessie-id en token; geen namen, codes of IP-adressen). De host noemt zijn sessie-id (`PacketType.Session`) voor hij een nieuwe stoel uitgeeft, zodat een herstarte gast dezelfde stoel krijgt en de blokkade van 10 minuten ook onder een nieuwe kamercode geldt. Een stoel die op dat moment gespeeld wordt (tweede kopie op dezelfde computer) of die van de host is, gaat niet over. Wie het bestand weggooit komt als nieuwe speler binnen. Afgewezen: een vast apparaatkenmerk of het IP-adres (constitution 10).
- Een gast neemt de eigen voortgang mee (`Carried`): na aankomst stuurt hij één keer zijn eigen deel; de host zet dat alleen in een nieuwe plek en meldt het in de gedeelde save. Vanaf dat beeld telt wat er mee naar huis gaat (`GuestEarnings`). Een systeem waarvan `Load` lopende dingen van anderen zou afbreken (verhaal, gevecht, vracht, kleding, voortgang, verkennen, huisdieren) neemt alleen die ene speler over (`IAdoptsPlayer`). Wat een gast meestuurt wordt vertrouwd, net als in de JavaScript-game.

## Afgewezen

- **Godot high-level multiplayer (`MultiplayerSynchronizer`, RPC; native):** hangt aan nodes en een vaste server; de staat zit in Gde-systemen (0101) en de hostrol moet kunnen wisselen.
- **Het JavaScript-protocol overnemen:** beschrijft de staat van die game; samen spelen tussen beide is niet nodig.
- **Lockstep (alleen invoer versturen):** vraagt bitgelijke uitkomsten op elke machine, ook met drijvende komma's.

## Gevolgen

- Beide kanten registreren dezelfde secties in dezelfde volgorde.
- De versie in de handdruk is nu de vaste tekst `godot-lan-1` (naast protocolnummer en tegelhash): bij een onverenigbare wijziging moet die met de hand omhoog, of hij moet uit de releaseversie komen.
