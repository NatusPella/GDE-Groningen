# Review UI versie 2: spel naast ontwerp (23-12)

Elk scherm uit het spel (1280x720) is naast hetzelfde scherm van `docs/ui-prototype-21-12` gelegd en getoetst aan de regels in
`docs/UI-VOORSTEL-21-12.md` en ADR 0096. Het prototype is daarna opgeruimd en staat in de git-geschiedenis (commit `27ee03512`). Ontwerpbeelden maakte je met
`GDE_UI_PAGINA=route-b.html node docs/ui-prototype-21-12/controle.mjs <map> '<regex op schermnaam>'` (zonder `GDE_UI_PAGINA` de eerste indeling).

**Kern:** de schil, het pauzeblad, het hoofdmenu, Spelen en de winkels volgen het ontwerp. Een groot deel van de bladen daarbinnen
is nog het oude scherm in een nieuwe lijst: te veel tekst, te weinig beeld, te klein.

## Overal

- **Te klein.** Het menu is op 1920 breed opgezet met tekst van 16 tot 20 px. Het ontwerp rekent omgerekend met minimaal 21 px voor bijtekst,
  27 px voor woorden bij een teken en 33 px voor knoppen; tekens op een tegel 66 px. Lijnen zijn 3 tot 4 px, niet 1 of 2.
- **Geen titel.** Het ontwerp zet links boven een grote titel (60 px) met de keuzes ernaast. In het spel ontbreekt de titel vaak.
- **Leeg onderaan.** Tegels vullen het blad niet; de onderste helft is vaak leeg.
- **Deelknoppen zonder teken.** De rij Velden, Percelen, Machines en de rij Prestaties, Veroverd, Dagboek zijn kleine hoofdletters zonder icoon.
- **Voettekst.** "Afsluiten" en het versienummer staan in elk scherm; het ontwerp heeft daar alleen Verder spelen en zoeken.

## Per scherm

| Scherm | Oordeel | Wat afwijkt |
|---|---|---|
| Schil, tabs, pauzeblad | Goed | Pauzeblad iets kleiner dan ontworpen |
| Nu | Bijna | Rechts hoort Laatst gespeeld (verhaal, boerderij, club), nu Vandaag en Loopbanen |
| Spelen: Alles, Vervoer, Werk, Sport | Bijna | Tegels laag, geen beeld achter de verhaalband, geen titel |
| Spelen: Verhaal | Oud | Lijst van stappen met "1 van 79", twee keer Zet als doel; hoort een lijn van haltes met een foto en één gele knop te zijn |
| Album: Prestaties | Oud | Zoekbalk, tellers en balken; hoort ringen per soort met stickers te zijn |
| Album: Veroverd | Oud | Tellers, balken en drie takenkaarten; hoort Buurten te heten: kaart links, vijf vinkjes rechts |
| Album: Dagboek | Oud | Tekstvel; hoort foto's met titel en dag te zijn |
| Album: Foto's | Bijna | Leeg blad vult niet |
| Boerderij: Velden | Bijna | Beeld klopt, geen soorten (Oogsten, Ploegen, Zaaien, Groeit nog), kleine details |
| Boerderij: Percelen | Afwijkend | Hoort een kaart met spelden te zijn |
| Boerderij: Machines, Erf | Afwijkend | Tegels zonder plaatje; Erf mist silo, schuur en dieren met één knop per ding |
| Bedrijven: overzicht | Oud | Bestaat niet in het ontwerp: tellers, legenda, lege beeldvakken |
| Bedrijven: Te koop | Afwijkend | Hoort een kaart met spelden te zijn; nu tegels, schetsjes en een kostentabel |
| Bedrijven: Snackwagen | Oud | "50 van 100" en een lijst, geen beeld |
| Voetbal: Wedstrijd | Oud | Dashboard; hoort een grote foto met de wedstrijd en Nu spelen te zijn |
| Voetbal: Elftal | Oud | Tabel; hoort het veld met nummers te zijn |
| Voetbal: Training | Oud | "15% energie", zinnen en vier koppen; hoort vijf tegels met stipjes te zijn |
| Spullen: Bij je | Bijna | Zoekbalk met toetsenbordknop en zeven filterwoorden; bijtekst te klein |
| Spullen: Garage | Afwijkend | Smalle lijst en een lange tekstkaart; hoort raster met groot beeld en drie blokjesrijen |
| Kleding en pashokje | Bijna | Set-tegels klein, losse stukken goed; Tammo/Tessa, draaien, dobbelen ontbreken in de kast |
| Winkels, eten, wapens | Goed | Patat en kapsalon hebben geen plaatje; een blok "Na aankoop" en een winkelzin te veel; geen mandje |
| Kapper | Goed | Kaal grijs hoofd in plaats van de huidskleur van de speler |
| Autohandel | Goed | Lange uitleg bij huren, geen proefrit |
| Tuning | Bijna | Acht soorten, dagaanbieding en knoppenrij boven de auto maken het druk |
| Samen: Spelers | Oud | Vijf blokken met zinnen; hoort spelerskaarten, Stel voor en één schuif te zijn |
| Samen: Uitnodigen | Afwijkend | Code groot, openbaar en wachtwoord als schuif, onderwerp als tekens |
| Systeem: Opslaan | Bijna | Zes tegels in plaats van vier, twee ervan met bijna dezelfde naam |
| Systeem: Instellingen | Oud | Tien woorden als tab, zinnen, "100%", geen tekens per regel, geen voorbeeldbeeld |
| Systeem: Besturing | Oud | Lijst met 60 regels; hoort acht tegels met toets te zijn, de volledige lijst een stap dieper |
| Kaart | Bijna | Legenda, "0 van 8 streken", "31/33" en een zoekbalk staan altijd in beeld; spelden donker en zwaar |
| Dichtbij op de kaart | Goed | Zes in plaats van acht vakken, klein |
| HUD | Bijna | Tweede zin in de doelbalk en bij de knop in de wereld; paarse route waar het ontwerp geel heeft; "Vuisten, geen wapen" in beeld |
| Minimap | Bijna | Donkerder dan de kaart |
| Hoofdmenu | Goed | Alles kleiner dan ontworpen, vier regels onder Doorgaan in plaats van één |
| Laden | Niet goed vast te stellen | Mijn beeld is bedekt door een toetsenbord; opnieuw maken |

## Eisen bij het herstel

1. Geen functie verdwijnt. Wat niet op het eerste blad past, gaat een stap dieper achter een tegel of knop met een teken.
2. Hooguit 60 woorden op een keuzescherm, geen procenttekens, geen "x van y" op een overzicht (stipjes, blokjes of een ring).
3. Eén gele knop per scherm; elke keuze een teken en hooguit twee woorden.
4. Het blad is gevuld: tegels groeien mee met de ruimte, op 1280x720 en 1920x1080, zonder dat iets wordt afgekapt.
5. Alleen het deel dat verandert ververst. Muis, toetsenbord en controller bereiken alles.
6. Samen spelen: menu's zijn van iedere speler zelf, geen nieuwe netwerkberichten, geen rechten voor alleen de host.
