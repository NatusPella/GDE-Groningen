# Besluiten 0.72.0

Besluiten die de agents bij de bouw van 0.72.0 zelf namen volgens de triagevoorstellen (docs/TRIAGE-0.72.0.md), met reden en waar het in code of test staat. Elk besluit staat ook als comment in het issue. Elke sectie hoort bij één squad.

## S08 Gebouwen en interieurs

| Issue | Besluit | Reden | Waar |
|---|---|---|---|
| #1409 | Geen begin-keuze van het appartement in 0.72.0: de opening blijft in de vaste Paddepoel-flat. Huren, kopen en verhuizen loopt via de Woningen-tab. | Canon, ankerprops en cameras van de opening staan vast; het woningbord (woningbord.js) levert de keuze later in het spel. | docs/TRIAGE-0.72.0.md, startwoning.js |
| #1504 | Niet gebouwd in deze ronde: BAG-lagen vragen een wereldbouw met netwerk (constitution 4). Blijft staan voor de coördinator. | Geen wereldbouw en geen netwerkstappen voor agents. | - |
| #1554 | Ingangsaudit gedraaid op de echte wereld (17.830 ingangen, 368 bevindingen = 2,1%): 76 marker-ver, 30 voorkant-geblokkeerd, 252 achterzijde, 10 overlap. Geen wijziging van de regels: de overgrote meerderheid is landelijke achterzijde of een zaak diep in een groot pand. Een basislijn, geen blokkade. | De regels in entrancecheck.js zijn bewust streng; de bevindingen zijn randgevallen, geen fout in de koppeling icoon-deur. | scripts/interior_entrance_audit.mjs --world=... |
