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

- **Open:** alleen de signalering is versleuteld. Het spelverkeer over ENet (zonder DTLS), met daarin de kamercode in het eerste bericht, is onderweg leesbaar. Vóór een uitgave: DTLS of eigen versleuteling, of een uitdrukkelijk akkoord van de eigenaar.
- Twee routers die elke verbinding een andere poort geven, bereiken elkaar niet.
