# 0060 - Brandstof alleen waar hij het spel draagt

- **Status:** besloten
- **Datum:** 2026-12-09
- **Spec:** `.specs-fire/standards/mechanica.md` (voertuigen); uitvoering in `game/js/machines.js` (trekker), `game/js/sidejob_vracht.js` en `game/js/vrachtkosten.js` (vracht), `game/js/vehicle_balloon.js` en `game/js/balloonflight.js` (ballon)

## Context

De audit rijden-overig (kwaliteitsronde 0.70, #1460) vond dat personenauto's geen brandstof hebben, terwijl de trekker, de vrachtwagen en de ballon dat wel hebben. Dat was een bewuste keuze die nergens stond. Zonder vastlegging stelt iemand "overal tanken" opnieuw voor.

## Besluit

Personenauto's, motoren, scooters, bussen, boten, de helikopter en het vliegtuig tanken nooit. Brandstof bestaat alleen waar hij het spel draagt:

- de ballon: de tank bepaalt hoogte en vliegtijd (en de grondploeg vult hem bij het instappen op de grond);
- de trekker: kosten en planning van het landwerk;
- de vrachtwagen: kosten en planning van een lange rit.

## Afgewezen

- **Overal brandstof:** onderhoud zonder keuze; het onderbreekt de stad-satire en rijden voor de lol, zonder er spel voor terug te geven. De referentie (GTA) heeft het ook niet.
- **Brandstof als moeilijkheidsoptie:** een tweede balans en dubbele tests voor weinig spel.
- **Elektrisch laden in plaats van tanken:** hetzelfde probleem, en de wereld heeft geen laadpaalnet.

## Gevolgen

- De pomp verkoopt werkplaats en tuning, geen tanken voor auto's (tekst gefixt in de audit, `shops.js`).
- Samen spelen: brandstof van trekker, vracht en ballon hoort bij wie het voertuig bestuurt; een meerijder betaalt niets.
- Nieuwe voertuigen krijgen alleen brandstof als die een keuze in het spel draagt; anders niet.
