# 0110 - De dedicated server is het spel zelf, headless in Godot

- **Status:** voorgesteld (gebouwd op `godot/p2-server`; de eigenaar bevestigt)
- **Datum:** 2026-12-27
- **Spec:** `godot/src/Gde.Game/Server/`, `godot/src/Gde.Game/Multiplayer/LanGame.Dedicated.cs`
- **Gerelateerd:** [0069](0069-geen-hostrechten.md), [0101](0101-lagenopbouw-godot.md), [0106](0106-internet-spelen-enet-stun-brokers.md)

## Context

De eerste server van de port was een .NET-programma zonder Godot met een eigen UDP-framing. Het spel spreekt ENet
(`ENetConnection`), dus dat was een tweede netwerkpad, zonder LAN-zoeken, internet of openbare lijst.

## Besluit

- De server is het spel: `godot --headless --path godot/src/Gde.Game -- --server` (een pakket: het programma met
  `--headless -- --server`). Hij host met dezelfde `LanGame` als een speler (ENet, `SecureTransport`, LAN-zoeken,
  STUN en brokers, lijst, nieuwe code na een kickstem), alleen zonder eigen stoel.
- Opslag, console en configuratie blijven Godot-vrij en getest in `Gde.Tests`; het geheel wordt getest met
  `godot/scripts/server_test.sh`.
- Geen spelersrechten (0069): de beheerder heeft alleen de console buiten het spel.
- Privé tenzij de configuratie anders zegt. `internet` of `openbaar` in het bestand is de toestemming van de
  beheerder voor STUN en brokers (constitution 4a, 4b); `--check` neemt geen contact op.
- De kamercode is het wachtwoord; het veld `wachtwoord` van de JavaScript-server bestaat niet.
- `Gde.Server` en `Gde.Net/UdpTransport.cs` zijn verwijderd.

## Afgewezen

- **ENet zonder Godot** (eigen ENet-implementatie of een NuGet-pakket): meer eigen netwerkcode of een download, en het
  protocol moet gelijk blijven aan dat van Godot.
- **Het spel laten terugvallen op UDP** (de stand hiervoor): twee transporten, enkele seconden vertraging bij
  verbinden en geen internet of lijst voor de server.

## Gevolgen

- Een server heeft Godot (.NET) of het geëxporteerde spel met de wereld nodig, en meer geheugen dan het losse programma.
- Er is nog geen apart serverpakket of export zonder beeld en geluid.
