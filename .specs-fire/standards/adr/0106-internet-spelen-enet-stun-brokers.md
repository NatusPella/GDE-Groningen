# 0106 - Internet spelen: ENet met STUN en versleutelde signalering over openbare brokers, geen WebRTC

- **Status:** voorgesteld (gebouwd op `godot/main`; de eigenaar bevestigt)
- **Datum:** 2026-12-27
- **Spec:** `godot/src/Gde.Net/Online/`, `godot/src/Gde.Game/Multiplayer/`
- **Gerelateerd:** [0029](0029-hostsleutel-in-aankondiging.md), constitution 4a, 4b en 10

## Context

Het plan noemde WebRTC. Godot heeft WebRTC alleen als los te downloaden GDExtension; ENet zit erin.

## Besluit

- LAN: ENet; de host wordt gevonden met een UDP-broadcast die met een HMAC bewijst de kamercode te kennen. Geen lijst.
- Internet: STUN geeft het eigen openbare adres, aanbod en antwoord gaan versleuteld (AES-GCM, sleutel uit de kamercode van 10 tekens) over openbare MQTT-brokers, beide kanten openen hun router, daarna ENet.
- Openbare lijst alleen als de opener dat kiest: naam, aantal, versie; de kamercode gaat per aanklopper versleuteld (ECDH).
- Niets verbindt vóór het ja van de speler (`OnlineConsent`). Geen relay.

## Afgewezen

- **WebRTC zoals in JavaScript:** versleutelt het verkeer en kan een relay gebruiken, maar vraagt een extra binaire extensie per platform (een download en onderhoud).
- **Eigen relay- of signaleringsserver:** kosten, beheer en een partij die adressen ziet.
- **Godot `ENetMultiplayerPeer`:** hoort bij de high-level multiplayer die 0105 afwijst; `ENetConnection` geeft de datagrammen.

## Gevolgen

- Ook het spelverkeer is versleuteld (27-12, `Gde.Net/SecureTransport.cs`): per verbinding verse ECDH-sleutels (P-256), gemengd met en bewezen door de sleutel uit de kamercode (PBKDF2), daarna AES-GCM met een teller per richting tegen herhalen. Geldt ook voor de dedicated server, die dezelfde ENet-verbinding gebruikt ([0110](0110-dedicated-server-is-het-spel-headless.md)). LAN-kamercodes zijn daarom 8 tekens.
- **Open:** dit is geen PAKE: wie een handshake opvangt, kan offline op de code gokken, tegen de prijs van de sleutelafleiding per poging. Afgewezen voor nu: DTLS (certificaten per host) en een eigen PAKE (meer eigen cryptografie zonder bibliotheek).
- Twee routers die elke verbinding een andere poort geven, bereiken elkaar niet.
