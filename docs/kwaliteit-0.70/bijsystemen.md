# Scorekaart 0.70: bijsystemen (landbouw, bezit, economie, bijbanen, minigames, politie)

Kwaliteitsronde 0.70, fase 1 (meten en bewijzen), issue #1460. Branch `kw-bijsystemen-09-12`, gemeten op 09-12 met een eigen stage van main
(v0.69.0, JS van deze worktree) op de wereld van `ux-d-01-12` (`GDE_PREBUILT_WORLD`). Alle Electron-runs headless, wegwerpprofiel, eigen slot.
De machine stond de hele tijd op 100% CPU met minder dan 1 GB vrij geheugen (zeven andere kwaliteitsagents), dus fps-cijfers zijn niet gemeten.
Referentie (intern): Farming Simulator voor landbouw, machines, percelen en contracten; GTA 6 voor bedrijven en bijbanen.

## Cijfers (1-5)

| Punt | Cijfer | Bewijs |
| --- | --- | --- |
| (a) Beeld | 3 | De menu's van Land en bedrijf, Loopbanen en de winkels hebben één nette stijl (beelden `bezit-*.jpg`, `winkel-pand.jpg`). Minpunten: de perceelkaart in Te koop is een kluwen van overlappende nummers (`bezit-tekoop-na.jpg`). Een gekocht perceel is in de wereld alleen een dunne groene lijn (`bezit-perceel-wereld.jpg`). De ploeg achter de trekker is een grijze plaat. Bij het begin van de dienst staan zes HUD-lagen tegelijk in beeld en de doeltekst is afgekapt met "…" (`boerderij-dienst-start.jpg`). De hint "Houd N vast: radiowiel" ligt over het pauzemenu en over het laadscherm (`boerderij-machines-radiowiel.jpg`). |
| (b) Geluid | nog niet bekeken | Alle runs draaiden met `--stil`/headless. Geen audio-graph gemeten. |
| (c) Flow, softlock-vrij | 3 | Spelbot `bijbanen_ronde.page.js`: alle 13 bijbanen van de eerste uren starten, zetten een markering, betalen een ronde uit, eindigen netjes bij falen en starten opnieuw. Er waren 0 consolefouten en 0 NaN (`.scr/bot-bijbanen/report.md`). Wel een logische fout: na de eerste aankoop verdwijnt je eigen akker uit Velden (nieuw issue #1466). Een hele boerderijcyclus (ploegen tot afleveren) is niet uitgespeeld: mijn scripted rijder bleef twee keer na de start van de eerste rij hangen. Dat is een artefact van de testopzet, geen bewezen spelfout (zie "Niet bekeken"). |
| (d) Samen spelen | 3 | Pure tests groen: `bezitcoop_test` 12/12, `coopbezit_test` 17/17, `loopbaan_coop_test`, `boerderijgast_test`. Volgens het ontwerp (docs/COOP-GAST.md) doet een gast zijn eigen akker als **minigame met een balk** in plaats van met de trekker. Vee en panden van een speler ziet alleen wie het spel opende. Een gast kan de geldzak van een geldwagen nooit oprapen (`cashvan.js`, `hoofdspeler`). Medeboer op één erf bestaat niet. Er is geen echte sessie gedraaid. |
| (e) Prestaties, laden | nog niet gemeten (indruk 3) | Land en bedrijf opende zonder merkbare hapering en de perceelindex laadt lui (`ensureIndex`). Elke teleport naar een boerderij of bijbaan geeft een laadscherm van 5-20 s. Op deze machine zegt dat niets over de fps. |
| (f) Diepte en plezier tegenover de referentie | 2 | Zie hieronder: de lus "werk, geld, uitbreiden" is in de getallen zwak. Uitbreiden levert te weinig op en bewerken schaalt niet met wat je koopt. |

## De lus "werk doen, geld verdienen, uitbreiden": klopt de logica?

Gemeten met de echte modules (`scripts/lib/economiesim.mjs`, `scripts/bezit_sim.mjs`, `game/js/boerderij.js`, `gewasmarkt.js`) en in beeld:

- **Actief werk** levert ongeveer €1.100 per uur op (economiesim: bruto 14.788 en netto 12.988 in 10 uur; eerste auto na 16 min, eerste perceel na 104 min).
  Een bijbaanronde betaalt in de spelbotrun €32 basis.
- **Eigen akker:** 1,2 ha, vier rijen van 100 m. Een cyclus brengt €350-480 bruto op, minus zaaigoed (€20-45), mest (€25) en ongeveer €55 machinehuur, dus €300-350.
  Groeien duurt 20-48 speluren, en een speluur is een echte minuut. Met het werk erbij levert de boerderij grofweg **€300-450 per uur**, een derde van een willekeurige bijbaan.
  Machines verschillen alleen in tank, verbruik en topsnelheid (`machines.js` SPEC). De pk staat alleen in het scherm (`boerderijui.js:235`). Een Kleibijter van €22.000 verdien je met 60+ cycli terug.
  In de referentie is het hele punt van een grotere machine meer hectare per uur. Hier is er niets om meer hectare mee te bewerken.
- **Uitbreiden met percelen:** het goedkoopste perceel kost €2.400 en levert "± €20 per dag" op (per speldag van 24 min, dus ongeveer €50 per uur). Te koop toont "± 102 tot 109 dagen terug":
  ongeveer **40 uur spelen** om een perceel terug te verdienen (`bezit-tekoop-na.jpg`). Voor een verhaal van 40-80 uur is de eerste aankoop dus bijna nooit de moeite.
  Pas bij tientallen percelen loopt het passieve inkomen op (bezit_sim: 10 percelen €1.605 per uur, 100 percelen €3.200 per uur, 1.000 percelen €3.300 per uur, tegen €1.100 actief).
  De curve is dus eerst saai en wordt daarna een geldkraan.
- **Bewerken schaalt niet mee:** een gekocht perceel heeft "Zelf / Personeel / Verpacht". Zelf bewerken gaat met dezelfde trekkerklus per perceel. Zonder personeel kost elk extra perceel dus meer handwerk tegen een lage opbrengst.
  In de referentie zijn grotere velden met grotere machines juist de beloning.
- **Contracten** (`boerderijcontracten.js`): per speldag een aanbod per gewas, maximaal 3 actief, verlopen kost niets. Dat is goed en vergevingsgezind.
  Er zijn geen veldwerkcontracten voor buren (in de referentie de belangrijkste vroege geldbron, die je meteen leert wat machines kunnen).
- **Geldputten:** voertuigen, wapens, kleding, percelen, panden, snackwagen (€7.500), vee. Met de economiesim heb je na 10 uur 3,5 keer de duurste auto. Er is genoeg te kopen, maar Bezit is het enige wat terugbetaalt, en dat pas na tientallen uren.
- **Duidelijkheid:** Land en bedrijf vertelt goed wat de volgende stap is ("1 perceel ligt braak. Zaai een gewas", met "Ga ernaartoe"). Maar "dagen" betekent overal speldagen, en dat staat nergens.
  De prijzen per streek stonden allemaal als "€0 per kg" (gerepareerd, zie onder).

## Top-10 problemen (op spelerimpact)

| # | Wat | Waar | Bewijs | Grootte | Issue |
| --- | --- | --- | --- | --- | --- |
| 1 | Uitbreiden loont niet: een perceel verdien je in ~40 speeluren terug, de eigen akker levert een derde van een bijbaan en grotere machines brengen geen extra hectare. De kern van de referentie (meer land, grotere machines, meer per uur) ontbreekt in de getallen. | `bezitprijs.js`, `boerderij.js` GEWASSEN/MACHINES, `machines.js` | `bezit-tekoop-na.jpg`, bezit_sim, economiesim | M (balanspas in tabellen) | #1391 (geldcurve), #1373 |
| 2 | Na het eerste gekochte perceel verdwijnt je eigen akker (De Zonnehoek, ook Zeldenrust) uit Land en bedrijf > Velden. | `boerderijui.js` detail(), `holdingsmodel.js` holdingRows | `bezit-boerderij-na.jpg` | S | **#1466 (nieuw)** |
| 3 | Twee boerderijmodellen naast elkaar: de oude akker met de trekkerbijbaan en de bezit-percelen met Zelf/Personeel/Verpacht. De speler ziet niet welk veld de trekker bewerkt en wat met de bijbaan te maken heeft. | `boerderij*.js` tegenover `bezit*.js` | menu voor en na de koop | L | #1101, #1243 |
| 4 | Samen spelen op de boerderij is dun: een gast boert met een balk-minigame in plaats van de trekker, ziet het vee van de opener niet, en medeboer op één erf is niet gebouwd. Samen boeren is in de referentie een kernplezier. | `boerderijgast.js`, docs/COOP-GAST.md | ontwerp en tests | L | #1380 |
| 5 | Te koop: de perceelkaart stapelt nummers over elkaar (onleesbaar) en de lijst toont alleen weides. Bij de Grote Markt gaf `buildingsNear` 0 panden terug. Een pand kopen is niet in beeld bewezen. | `bezitkaart.js`, `bezitlive.buildingsNear` | `bezit-tekoop-na.jpg`, scènelog | M | #1251, #1272 |
| 6 | Te veel HUD tegelijk bij het begin van een trekkerdienst: geldkaart, doel (afgekapt met "…"), navigatie, voertuignaam, ondertitel en radiowielhint. De radiowielhint ligt ook over het pauzemenu en het laadscherm. | HUD, `hintkit.js` w-radiowiel | `boerderij-dienst-start.jpg`, `boerderij-machines-radiowiel.jpg` | S-M | nieuw (UI-squad) |
| 7 | Een bijbaan die eindigt toont de schermvullende band "Missie mislukt / Nou, nait best." Te zwaar en het verkeerde woord voor een bijbaandienst. | `bigmoment.js` momentVanBanner | `bijbaan-mislukt-band.jpg` | S | nieuw |
| 8 | Geldwagen: alleen wie het spel opende kan de geldzak oprapen, dus een gast die de wagen opblies krijgt de ster maar nooit de buit. De buit wordt ook zonder `noteMoney` geboekt. | `cashvan.js` updateCashVan | bron | S | #1296 (vermoeden 2) |
| 9 | Kasboek: aankopen en dagopbrengst van bezit stonden als "Winkels" (gerepareerd). Machineverkoop telt in het boerderijkasboek als omzet. | `bezitlive.js`, `boerderijlive.js:421` | bron | S | deels gefixt |
| 10 | Bezit leest als spreadsheet: Overzicht heeft een groot leeg vlak en "Volgende stap" herhaalt "Nu te doen". Een gekocht perceel is in de wereld nauwelijks te zien (geen bord of hek). | `bezitoverzicht.js`, `bezitmarker3d.js` | `bezit-overzicht-na.jpg`, `bezit-perceel-wereld.jpg` | M | #1100, #1274 |

## Gefixt in deze branch (klein, met test)

- `7a44fac16` Kasboek: aankoop en dagopbrengst van percelen, panden en vee heten "Bezit" in plaats van "Winkels" (`bezitlive.js`; bezitlive-, bezit_exploits-, bezitkoop-, bezitcoop-, coopbezit- en finance-tests groen).
- `4832f14a7` Prijzen per streek: kiloprijs met centen; stond overal als "€0 per kg" (`bezitui.js`, nieuwe controle in `bezitui_test` die eerst faalde).
- `3c313af41` Velden: "1 veld" in plaats van "1 velden" (`bezitvelden.js`, `bezitvelden_test` groen).

Alle 130 bestaande pure tests van deze systemen (bezit, boerderij, farm, economie, loopbaan, bijbanen, winkels, politie, gezocht, minigames, vracht) zijn groen op main (`.scr/tests.txt`).
Van #1296 zijn de blauwe-tas-lus (`vestResale`, `bagArmor`) en de negatieve warmte in `crime.js` (`Math.max(0, now - h.at)`) al gerepareerd op main.

## Niet bekeken (eerlijk)

- **Geluid** van alle bijsystemen (trekker, kassa, politie, minigames): nog niet bekeken.
- **Een hele boerderijcyclus** (ploegen, zaaien, bemesten, groeien, oogsten, afleveren) met uitbetaling in Electron: niet gelukt. Mijn scripted rijder hing twee keer na de start van rij 1 (`.scr/shots-farm3`).
  Of dat aan het spel ligt, is niet bewezen. `boerderij_test` en de andere pure tests zijn groen.
- Bijbanen **echt gespeeld** (rijden, gooien, tempobonus): de spelbot toetst alleen de plumbing (start, markering, uitbetaling, falen, herstart). Het plezier van een ronde is niet beoordeeld.
- **Minigames** (discgolf, skatepark, kartbaan, padel, pitch en putt) in beeld: nog niet bekeken. Alleen de pure tests zijn groen.
- **Politie in beeld:** alleen 3 sterren in de binnenstad (`gezocht-3.jpg`). Achtervolging, wegversperring, arrestatie en ontsnappen zijn niet gespeeld.
- **Panden en bedrijven kopen,** personeel, ketens, snackwagen, vee en hofwinkel: niet in beeld. Bij de Grote Markt gaf de index 0 panden.
- **Samen spelen** in een echte sessie (host, gast, wegvallen, aansluiten): niet gedraaid, alleen de pure tests en het ontwerp gelezen.
- **Fps en laadtijd:** niet gemeten (machine vol bezet).

## Voorgestelde polish-volgorde

1. #1466 repareren (S): de eigen akker blijft in Velden staan.
2. Balanspas op de lus (M, één tabelronde met `bezit_sim` en `economiesim` als meetlat):
   - een eerste perceel binnen ~5-8 speeluren terugverdiend;
   - een akkercyclus die per uur in de buurt van een bijbaan komt;
   - pk of werkbreedte die echt meer rijen per ronde of minder rijen per hectare geeft;
   - het passieve plafond bij 100+ percelen lager.
3. Eén boerderijbeeld: Velden toont alle land (eigen, geschonken, gekocht) met per veld wie werkt, en de trekkerbijbaan wijst het veld aan (L, raakt #1101/#1243).
4. HUD bij het begin van een dienst opruimen en de radiowielhint niet over menu's en laadschermen (S-M, UI-squad).
5. Bijbaan-einde met een eigen, lichtere kaart in plaats van "Missie mislukt" (S).
6. Te koop: kaart clusteren of een lijst-eerst-weergave, en een pand kopen in beeld bewijzen (M).
7. Samen spelen: de gast pakt de buit van de geldwagen (S). Medeboer en een gast op de trekker van de opener volgen na akkoord van de eigenaar (L, #1380).
8. Daarna een geluids- en fps-ronde op deze systemen, en een spelbotrun die een hele boerderijcyclus echt rijdt.
