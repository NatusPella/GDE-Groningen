# 0059 - Anonieme apptelling voor de gedownloade app

- **Status:** besloten
- **Datum:** 2026-12-03
- **Spec:** `.specs-fire/standards/publicatie.md`; constitution 4 in [AGENTS.md](../../../AGENTS.md); uitvoering in `game/js/appcount.js` en `desktop/appcount.cjs`; breidt [ADR 0055](0055-anonieme-paginatelling-webversie.md) uit

## Context

ADR 0055 telt alleen de webversie en wees een telling van de desktop-app bewust af. De eigenaar wil nu ook weten hoeveel de gedownloade versies worden gestart (besluit eigenaar, 03-12: "ga dat nu wel doen"). Downloadcijfers van GitHub zeggen alleen hoeveel bestanden zijn opgehaald, niet hoeveel er gestart worden. Dit is een nieuwe uitzondering op constitution 4, door de eigenaar gekozen, met dezelfde grenzen als 0055.

## Besluit

Eén pixelverzoek (GET) per start van de app naar dezelfde GoatCounter-site van de eigenaar:

- desktop (Windows, macOS, Linux): `https://natuspella.goatcounter.com/count?p=/desktop&t=GDE%20Groningen`, gedaan door het main-proces van Electron (vaste url in `desktop/appcount.cjs`; de renderer kan geen andere url meegeven);
- Android: dezelfde pixel met pad `/android`, als `Image` zonder referrer.

Wat over de lijn gaat: alleen het vaste pad en de vaste titel. Geen versie, instellingen, save, naam of identifier; geen cookies, geen localStorage-id, geen script van derden, geen referrer, geen omleiding. De dienst ziet technisch het IP-adres op het verbindingsmoment, zoals elke website, en slaat het volgens de eigen documentatie niet op (https://www.goatcounter.com/help/privacy).

Wanneer er geteld wordt (puur beslist in `decideAppCount`): alleen in de gedownloade app (desktop of Android), niet in de webversie (die heeft 0055), niet in dev, trailer of de testruns, niet als de schakelaar in Instellingen uit staat, en één keer per start, zeven seconden na het laden van de instellingen. De schakelaar is dezelfde als bij 0055 (`webTelling`, standaard aan), nu "Anoniem tellen".

## Aanvulling (0.77): padschema per kanaal

De eigenaar wil in GoatCounter zien via welke route er gespeeld wordt. Dezelfde pixel, alleen het pad verschilt per kanaal: `/web` (GitHub Pages; was `/`), `/desktop/windows`, `/desktop/macos`, `/desktop/linux` (uit `process.platform` in het main-proces, `countUrlFor` in `desktop/appcount.cjs`) en `/android`. Titel, geen versie, geen id, geen cookies en geen extra velden blijven. Het kanaal komt uit gegevens die al in de build zitten, niet van de speler. Er is geen `/desktop/steam`: de Steam-build is dezelfde Windows-bouw (`release.sh --steam` kopieert alleen) en niets in de bouw markeert hem. Oude bouwen blijven `/` en `/desktop` sturen. Geen nieuwe ADR: dit is een vast, klein schema binnen dezelfde uitzondering.

## Afgewezen

- **Een start-ping met identifier of versie:** betere cijfers (unieke spelers, spreiding over versies), maar een identifier van de speler; dat sluiten constitution 4 en 10 uit.
- **Alleen de downloadaantallen van GitHub:** vraagt niets van de speler, maar zegt niets over starten en blijft als aanvullende bron bestaan.
- **De telling in de updatecontrole (ADR 0058):** zou het "alleen leesopvraag zonder gegevens"-verhaal van die controle vervuilen en haar uitzetter koppelen aan iets anders.
- **De tellercode als vaste waarde in desktop-bouw via een omgevingsvariabele:** de code staat al openbaar in de Pages-bundel; een vaste waarde met test op gelijkheid is eenvoudiger dan een tweede stempelstap in de releasebouw.

## Gevolgen

- Constitution 4 krijgt één zin die deze uitzondering noemt (eigenaar, 03-12, ADR 0059).
- `scripts/release/rules_audit.mjs` kent `game/js/appcount.js` als goedgekeurd (`NETWERK_GOEDGEKEURD`).
- `scripts/appcount_test.mjs` dekt de beslissing, de urls (desktop gelijk aan het main-proces), de uitvoerder en de bedrading.
- Het cijfer is "starts van de app", niet "spelers"; wie de schakelaar uitzet of offline speelt, valt weg.
- Samen spelen: de telling staat los van sessies; iedereen beslist lokaal en niemand ziet of de ander telt.

## Godot-port

- Uitvoering in de Godot-port: dezelfde bestanden als bij ADR 0058, zelfde paden per platform. Omdat er geen browser is, stuurt de port de vaste, algemene gebruikersagent `Mozilla/5.0` mee (GoatCounter telt een verzoek zonder agent als robot). Test: `ReleaseTests`.

## Aanvulling 01-01-2027

De vaste gebruikersagent `Mozilla/5.0` uit de port werd door GoatCounter als robot geweigerd (isbot: geen spatie), dus de starts van de app kwamen niet in de teller. Elk platform stuurt nu een vaste agent `Mozilla/5.0 (<systeem>) GDE-Groningen`, zonder versie of gegevens van het apparaat. Android telt weer mee op `/android` (akkoord eigenaar, 01-01-2027).
