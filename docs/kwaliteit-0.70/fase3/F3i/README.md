# F3i: overdracht, terug-instappen, M22, oude HUD-kaart (kwaliteitsronde 0.70, #1474, #1460)

| Wat | Hoe gezien | Uitkomst |
|---|---|---|
| Overdracht met 1 gast (#439) | testbank `overdracht`, live, 2 Electron (od4, od5) | groen: rollen na afloop host→client, gast→host, geen problemen. Oorzaak: het 'weg'-bericht en de BYE van de oude host zetten de nieuwe host uit vóór hij host werd |
| Overdracht met 2 gasten | alleen in het geheugen (hostwissel_test 24, overname_hard, viersp_hostwissel) | live **nog niet bekeken**: route kamer met 3 Electron past niet binnen de 2 Electron van deze squad |
| Terug-instappen na achteruitrijden | testbank `rijden`, live (rj1 voor, rj2 na) | rj2 groen (EXIT 0). Geen verouderde snapshotplek: de gastheer rekent met zijn eigen figuur; een vrije auto in de instapzone ging voor op meerijden. Het geval van F3e (8,9 m achteruit) zelf is live niet opnieuw opgetreden |
| Oude HUD-kaart in een volgende missie | Electron: M22 gestart, limo dichtbij, gestopt, M27 gestart | `m27-oude-kaart-voor.jpg`: "LET OP Trekker-limo van Jelle" staat nog in M27. `m27-oude-kaart-na.jpg`: alleen de missiekaart van M27 |
| M22 rijproef | Electron, kinematisch gereden (toetsen bewogen de auto in de run niet) bij 14, 9, 4 m/s en stil | limo verschijnt op 50-57 m (was 100-140), maar haalt niet in: hooguit 7,5 m/s, en bij een stilstaande speler draait hij na 39 m weg. **Niet spannend genoeg; open** |
