# 0084 - Openbare sessielijst: één woord 'bezig met', opt-in van de opener

- **Status:** voorgesteld (de coördinator besliste ja op de vraag uit #1638; constitution 4 noemt de velden van de openbare lijst, dus de eigenaar moet die regel aanvullen vóór de lobby het veld verstuurt)
- **Datum:** 19-12-2026
- **Spec:** [multiplayer.md](../multiplayer.md); [AGENTS.md](../../../AGENTS.md) constitution 4 en 10
- **Code:** `game/js/net/serverlijst.js` (`BEZIG_PUBLIEK`, `schoonBezig`, veld `b`), `game/js/sessionboard.js` (`publicBusy`), test `scripts/sessionboard_test.mjs`
- **Nummer:** 0076 is bezet (Rust en wasm, branch v077-a-wasm); gekozen na een controle over alle branches en worktrees.

## Context

Het sessiebord per activiteit (#1638, #1690) laat binnen een sessie zien wie wat doet. De vraag uit #1638 was of de openbare lijst ook mag zeggen wat de
groep doet, zodat wie zoekt een sessie kiest die bij hem past. Constitution 4 staat in de openbare lijst alleen naam, aantal spelers en versie toe, zonder
IP-adres of wachtwoord; het wereldniveau gaat er bewust niet in (`lobbyui.js`).

## Besluit

1. Eén optioneel veld `b` met één woord uit een vaste lijst: verhaal, samen, activiteiten, vrij, gemengd (`BEZIG_PUBLIEK`). Nooit een naam, plek,
   opdrachtnaam of groepslabel (een label kan door spelers gemaakt zijn en een opdrachtnaam een echte plek dragen).
2. Het woord komt uit het sessiebord (`publicBusy`): de grootste categorie als die minstens 60% van de spelers heeft, anders gemengd.
3. Alleen als de opener van de sessie het zelf aanzet; standaard uit. Zonder die keuze bevat de aankondiging het veld niet.
4. Het veld telt niet mee in de controlesom (net als het wereldniveau `d`); een oudere versie negeert het, een vreemd woord wordt bij het lezen niets.
5. Tot de eigenaar constitution 4 aanvult verstuurt de lobby het veld niet: de code kan het coderen, lezen en tonen, `lobbyui.js` geeft het nog niet mee.

## Afgewezen

- **Het label van de groep of de opdracht in de lijst:** te veel informatie en mogelijk door spelers gemaakte tekst; constitution 4 en 10.
- **Aantallen per categorie:** zegt meer over de spelers dan nodig en vergroot de aankondiging; één woord is genoeg om te kiezen.
- **Standaard aan:** alles wat de openbare lijst ingaat is een keuze van de opener (zoals openbaar maken zelf).

## Gevolgen

- Samen spelen: geen hostrecht; het woord beschrijft de hele sessie en wordt door wie het spel draait (het netwerkknooppunt) gemaakt, elke 15 s opnieuw.
- Na het besluit van de eigenaar: een schakelaar bij Openbaar maken in de lobby en een regel in `OPENBAAR_TEXT` die zegt dat het woord meegaat.
