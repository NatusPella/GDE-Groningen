# Besluiten voor release 0.72.0

Een kort overzicht per kopje; elk besluit staat ook als comment op het issue. Regel: niets is alleen voor wie het spel opende, kicken is het enige hostrecht (ADR 0069, AGENTS.md).

## Bijbanen, politie, straat en telefoon (branch v072-s16-bijbanen)

Genomen door de agent van pakket S16 volgens de voorstellen in `docs/TRIAGE-0.72.0.md`; de eigenaar kan elk besluit terugdraaien.

| Besluit | Issue | Wat | Afgewezen |
|---|---|---|---|
| Een getuige geeft hooguit twee sterren, alleen bij een schot | #1680, #1684 | Een tweede getuige tijdens één ster geeft een tweede ster, maar alleen bij een schot of een ontploffing, nooit bij diefstal of schade, en nooit meer dan twee. Eén ster per getuige blijft de regel bij de eerste ster (G40). Pauze van 20 seconden per speler; het niveau en de pauze horen bij de dader (`coopgezocht.js` `tweedeGetuigeSter`). Test: `scripts/getuigesterren_test.mjs`. Het zicht door muren is niet getoetst (zie het issue). | Twee sterren bij elke getuige (rondrennen zou te snel politie geven), een getuige bij diefstal of schade (juist de dingen waar G40 mild voor wil zijn). |
| De zweefstand schuift naar na 0.72 | #1667 | Geen ADR voor een nieuwe spelertoestand in 0.72.0: zweven vraagt eerst hoge plekken en klimtorens (#1641) en het is duur om terug te draaien. De polsstok als vrije oversteek hangt aan dezelfde hoge plekken. Het issue blijft open als wens na 0.72. | Nu een ADR schrijven zonder dat hoge plekken bestaan (het ontwerp zou raden). |
| Inbreken: de bewoner is per speler, de buit is direct geld | #1625, #1677 | Wat de bewoner doet (slaap, gezien, bellen) staat per speler en per woning in de eigen wereld van die speler; de buit blijft direct geld, geen tas (geen ADR). Bewonersregels zijn tekst, zonder stem. De deur vertelt wat je kunt weten, maar een op de zes hints klopt niet. | Eén gedeelde bewoner voor de hele sessie (twee spelers zouden elkaars klus verpesten), een tas die je eerst naar huis moet dragen (grote nieuwe mechaniek, eigen ADR). |
| Reputatieregels zijn tekst, zonder stem | #1642, #1679 | De burgemeestersgroet in een veroverde buurt en de haken op straat zijn tekst; stem komt alleen als het TTS-budget over is, in ronde #1388. De haken hebben een dagplafond per soort en per speler, zodat niemand zijn naam kan opkrikken door hetzelfde steeds te doen. | Alles inspreken in deze ronde (kost opnames voor een bijzaak). |
| Taxi: de klant is dichtbij, de fooi loopt, de Soepel-teller telt foutloze ritten | #1622, #1676 | De volgende klant wordt vier keer zo vaak gekozen als de ophaalplek binnen 450 m ligt; nooit twee keer dezelfde. De fooi komt uit één tabel (`taxiklanten.js`) en staat tijdens de rit op de strook. Vier nieuwe klanten, dus elf soorten. Alles lokaal per speler. | Altijd de dichtstbijzijnde klant (voorspelbaar en saai), een fooi die tijdens de rit al wordt uitbetaald (de afrekening blijft bij het afzetten). |
| Dagstaat bij het bed, safehouse als spaardoel | #1623, #1683 | Bij elke nacht die een dag toevoegt toont het bed wat je die dag deed (geld, later verhaalstappen en prestaties via een haak). Elke speler heeft zijn eigen ochtendmeting op zijn eigen wereld. Een safehouse dat je nog niet hebt is een kandidaat voor het spaardoel in Te doen. Of dagelijkse dingen echt bevriezen binnen een verhaalstap is niet onderzocht: dat vraagt spelen. | Een kaart bij een dutje (komt elke keer), een spaardoel dat de prijs van de eigen woning toont terwijl de deur het ook al zegt (de prijs komt uit dezelfde bron, `gebieden.js`). |
| Telefoon- en fotoregels als pure regels | #1626, #1685, #1678, #1640 | Auto, boot, heli en taxi laten komen en foto als speldoel staan als pure regels klaar (`phonediensten.js`, `fotodoel.js`); de contacten en het bijplaatsen van een boot of heli zijn beeldwerk. Boot en heli komen bij een steiger of een platform en kosten meer dan een auto. | Boot en heli voor de deur zetten (op straat gaat dat mis). |

### Wat niet is gebouwd en waarom

- Zichtkegels tekenen op de minimap, de boetevraag aan het raam, de limiet in de HUD en het taxi-strookje met de fooi in het echt: de regels staan klaar met tests (`police/zichtkegel.js`), het tekenen vraagt beeld en `hud_panel.js` (niet tegelijk met S06 en S14).
- #1501 (fiets, tegenwindzin, 3D-busrit), #1286 (dienstkaart met slotregel), #944 (klap op een fietser): alleen te beoordelen in beeld.
- #1597 (reisstap-handelingen, Bezit-ontgrendelingen, eerste uur): nieuwe mechaniek en een besluit over de stapvolgorde; geen balanstest zonder spelen.
- #1641: hoge plekken, frase per streek en bankjesboek zijn nog niet gebouwd.
