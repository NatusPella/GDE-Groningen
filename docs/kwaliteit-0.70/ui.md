# Scorekaart 0.70: UI en UX

Kwaliteitsronde #1460, fase 1 (meten en bewijzen). Branch `kw-ui-09-12`, gemaakt vanaf `origin/main` (5caaeda3f) op 09-12.

**Hoe gemeten.** Het echte spel in Electron (wegwerpprofiel, eigen JS gestaged met de prebuilt wereld van `ux-d-01-12`, Electron-slot), met:
`scripts/ui_shots.mjs` (`qa_ui_menus_scenes.js` op 1920x1080 en 1280x720, `qa_ui_hud_scenes.js` op 1920x1080 en touch 844x390 en 390x844),
een eigen scènebestand (titel, Instellingen voor de start, HUD te voet en in een voertuig, uitkijkpunt en kaartonthulling, telefoon, controllerhints met `hintSource=pad`, Spullen, Activiteiten),
`scripts/qa/overlap.mjs` (39 HUD-toestanden op 1280x720, 1920x1080 en 1024x600) en `scripts/qa/controller_dom_audit.mjs` (40 schermen, headless Chrome).
Pure tests groen: `hud_layout`, `hud_layout_issues` (80), `key_tokens` (424), `key_literals`, `ds3_dekking` (126), `instellingen_eerste_start` (20), `hoofdmenu_instellingen` (9), `kaartontdekking` (46), `kaartonthulling` (15), `hud_overlap` (20), `overlap_fixes` (73), `text_audit` (1 bevinding in CHANGELOG, binnen de toegestane 365). `keycap_maat_test` liep niet af binnen 300 s (exit 124) op de bezette machine: niet beoordeeld.
Elk beeld hieronder is door mij bekeken; de machine stond op 100% CPU met andere sessies, dus de fps-indruk zegt niets.

Referentie (intern): de helderheid, stijl, responsiviteit en controllerbediening van de menu's van grote open-wereldspellen.

## Cijfers

| Punt | Cijfer | Bewijs en waarom |
|---|---|---|
| (a) Beeld | **3** | Het pauzemenu op 1080p is rustig, consistent en leesbaar (`beeld/ui/01-pauze-overzicht.jpg`): echte zeefdrukstijl, één primaire knop, goede hiërarchie. Wat het naar beneden trekt: toetsplaatjes in lopende tekst en voetregels zijn op 1080p ca. 18 px met onleesbare letters ("ESC", "ENTER" van ~5 px, `03-toetsplaatjes-onleesbaar-zoom.jpg`, #1075); drie verschillende tabstijlen (onderstreept bij Spel, pillen bij Verhaal, een strak focuskader dat de tekst raakt bij Instellingen, Besturing en Opslaan en stoppen); twee koppen-stijlen (klein label plus vette kop bij Spel, groot rood gedrukt bij de rest); de kaart opent met het Lagen-paneel open, dat een derde van de kaart afdekt, en het doel ligt onder de voetregel (`02-kaart-lagen-dekt-doel.jpg`). Op touch is het slecht (zie d en top-10). |
| (b) Geluid | **niet beoordeeld** | De runs draaien met `--stil`. UI-geluiden (ontdekken, menu, meldingen) zijn niet gehoord. |
| (c) Flow, softlock-vrij | **3** | Desktop: geen vastloper in menu's, Escape gaat terug, Instellingen vóór de start blijven bewaard (#1433: in het echte spel Kwaliteit op Midden gezet via de knop in het hoofdmenu, na de start nog Midden). Touch liggend (844x390): in de supermarkt staat de knop **Kopen** buiten beeld; alleen "weglopen" is zichtbaar (`07-touch-liggend-hud-en-winkel.jpg`). Controller-audit: op elk van de 39 pauzeschermen zijn de voetknoppen (kiezen, ok, tabblad, doorgaan) niet met de D-pad bereikbaar (149 in totaal) en in Spel opent een pijl op een tab een kaart (11 schermen); Esc/B werkt wel, dus geen softlock. |
| (d) Samen spelen | **3** | Alleen de schermen, met een nagebootste sessie (`menufoto.mjs --sets=samen`, geen netwerk): de naam- en akkoordkaart is duidelijk (akkoord als schakelaar, "Wie ziet wat?", toets in de knop), de Spelers-tab toont per speler wat hij doet, waar, verbinding en stand, met Passief/Actief, roepjes en Dempen/Blokkeren alleen voor jou, en "Bram is weg · de voortgang is veilig" (`menufoto/31-samen-wachtkamer-host-1920.png`). Het verwijderen staat als stille link, niet als hostknop. Geen echte host/gast, weggaan of aansluiten gezien. De gastweergave liep in de nabootsing op `s.tick is not a function` (`coopnet.js:1199`): een artefact van de nagebootste sessie zonder `tick`, geen spelbug, maar het menufoto-script hoort die sessie aan te vullen. De controller-audit vond op Samen spelen dezelfde onbereikbare voetknoppen. |
| (e) Prestaties en laden | **3** | Geen consolefouten in 4 runs. Spullen: de tegels tonen na 1 s nog lege grijze vlakken, na 8 s staan de 3D-plaatjes er (9 canvassen van 30 px die later gevuld worden). Laadscherm en eerste boot niet beoordeeld (zie onder). |
| (f) Diepte en plezier t.o.v. de referentie | **3** | De breedte is er (Overzicht met kompas en Dichtbij, Activiteiten met Begin hier, Garage met draaibaar model, telefoonkaarten, GPS-kaart in de auto, controllerglyphs in de menu's). Wat ontbreekt voor het niveau van de referentie: één visuele taal overal (tabs, koppen, toetsplaatjes), een HUD die in een voertuig rustig blijft (op 1080p staan politie, doel, GPS, klok, radiohint, locatie, ondertitel, voertuignaam en snelheid tegelijk in beeld, plus spraakbubbels: `05-hud-e-step-druk.jpg`), een kaart die opent met het doel en de speler in beeld en het paneel dicht, en een touch-indeling waarin niets overlapt. |

## Top-10 problemen (spelerimpact)

1. **Touch: HUD-vlakken liggen over elkaar en over de knoppen.** Liggend 844x390: wereldprompt "Fluit een duif" over de doelkaart, het plaatsnaambord "GROTE MARKT" over beide, de Gezocht-kaart over de knoppen Gebruik en Spring, de ondertitel tegen de locatiekaart. Staand 390x844: de ondertitel over minimap en de knop Spring, de doelkaart afgekapt door de twee knoppen rechtsboven ("Martiniker"). Beeld: `04-touch-liggend-gezocht.jpg`, `07-touch-liggend-hud-en-winkel.jpg`, `09-touch-staand-hud-winkel.jpg`. Grootte **L**. Bestaand: #1442 (deels), #1198 (bubbels); de rest **nieuw**.
2. **Touch liggend: Kopen in de winkel staat buiten beeld.** Het detailblad wordt onderaan afgekapt; de speler ziet alleen "weglopen". Staand werkt het wel. Ook staan op touch toetsplaatjes ENTER en ESC in de winkelknoppen. Beeld: `07-touch-liggend-hud-en-winkel.jpg`. Grootte **M**. **Nieuw: #1462**.
3. **Toetsplaatjes in lopende tekst en voetregels zijn te klein en onleesbaar.** Op 1080p ca. 18-20 px met letters van ~5 px ("ESC", "ENTER"), in Instellingen, Besturing, de voetregel van elk menu, de knoppen "Verder met deze stap" en "Kopen voor €1". De spec vraagt 28 px in menu's. Beeld: `03-toetsplaatjes-onleesbaar-zoom.jpg`, `01-pauze-overzicht.jpg`. Grootte **M**. Bestaand: #1075.
4. **Kaart: Lagen-paneel staat open en dekt een derde van de kaart; het doel ligt onder de voetregel.** Op 1080p en 720p. De eerdere fix (#990-ronde) deed dit alleen voor de telefoon. Ook: markers en labels rond de Vismarkt stapelen ("DER AA-KERK" half onder iconen), "23 bezig" staat als losse strook onder het zoekveld. Beeld: `02-kaart-lagen-dekt-doel.jpg`. Grootte **S** (paneel standaard dicht) tot **M** (doel in beeld bij openen). **Nieuw** (lagenpaneel desktop), deels #990.
5. **HUD in een voertuig is te vol en overlapt.** Op 1280x720 en 1024x600 ligt de radiohint "Houd N vast: radiowiel" over de locatiekaart (overlapdetector: auto, motor, auto-doel-gps); de radiohint staat met vaste px (`radiowielhint.js:22-25`) los van de HUD-zones. Op 1080p staan negen HUD-vlakken plus spraakbubbels tegelijk. Op alle formaten valt het pad-glyph van de snelheidsmeter 5 px over de meter. Beeld: `08-overlap-radiowiel-locatie-720p.jpg`, `05-hud-e-step-druk.jpg`. Grootte **M**. **Nieuw**.
6. **Kaartonthulling niet te zien.** In een nieuw spel (Delfzijl binnengereden, daarna kaart open) telde de kop "1 van 8 streken ontdekt", maar in drie beelden over ~5 s kwam er geen mistanimatie en geen naamkaart (`.mv-naamkaart` leeg). Bij het uitkijkpunt verscheen geen prompt "Uitzicht bekijken" binnen 3 m. Mogelijk een artefact van teleporteren; het moet in een echte rit worden nagelopen. Beeld: `06-onthulling-zonder-naamkaart.jpg`. Grootte **M**. Bestaand: #990.
7. **Drie tabstijlen en een strak focuskader.** Spel: onderstreept; Verhaal en Garage: pillen; Instellingen, Besturing, Opslaan en stoppen: een 1 px kader zonder ruimte dat de letters raakt ("Toetsenbord en muis", "Opslaan en stoppen"). De regels zitten verspreid over `menu.css:36/216`, `pausemenu.css:1122/1312/1443` en `ds-menu-zeef.css:31`. Grootte **M**. Bestaand: #1064 / #997.
8. **Controller: voetknoppen onbereikbaar en pijl op een tab opent een kaart.** Op alle 39 pauzeschermen zijn de voetknoppen (`button.m-hint`) niet met D-pad en stick te bereiken (149); in Spel en onder Loopbanen opent pijl links/rechts op een tab een kaart (11 schermen). Bron: `controller_dom_audit.mjs`. Daarnaast toonde de radiohint en de wereldprompt "Hoge vijf" met `hintSource=pad` nog de toetsen N en K in plaats van een padknop (`kw/1920x1080-pad-hud.png`, `pad-prompt.png`); in de menu's wisselden de glyphs wel goed (A, B, LB, RB). Grootte **M**. **Nieuw** (D-pad-bereik), deels #1075.
9. **Twee koppen-stijlen en kleine slordigheden in de menu's.** Spel-pagina's hebben een klein label plus een zwarte kop, de rest een grote rood gedrukte kop; in Verhaal > Opdrachten krijgt de huidige stap een vinkje ("Nu ✓") alsof hij af is; bij Loopbanen staat "Zet als doel" als losse tekst zonder knopvorm; het label "Systeem/Doen/Bezit" rechtsboven zweeft los. Grootte **S** per punt. **Nieuw**.
10. **Spullen: lege tegels bij openen.** Negen van de tien tegels zijn bij openen grijze vlakken en vullen zich pas na enkele seconden. Beeld: `menus/1920x1080-pauze-spullen.png` (1 s) tegenover `kw/1920x1080-spullen-8s.png`. Grootte **S** (een stille placeholder met icoon in plaats van een leeg vlak). **Nieuw**.

Ook gezien, kleiner: de foutkaart "Er ging iets mis" stond in de menufoto-run bovenaan met de kop half buiten beeld, terwijl `ds-schermen.css:8-11` hem onderaan zet (niet uitgezocht, mogelijk door de testpagina);  de titel van het hoofdmenu wordt in de test direct overgeslagen naar de intro (de titel zelf is niet gefotografeerd; de tekst bevat wel "Grootste Diefstal Ever", "Over GDE", versie); "Gezocht"-kaart over het wapenvak rechtsboven op alle formaten (overlapdetector, geld-politie-kaart); spraakbubbel van een NPC zweeft hoog boven een raam (`kw/1920x1080-telefoon-bericht.png`, #1198).

## Gefixt in deze branch

- `f5347a49d` **Activiteiten**: bij openen toonde het detail rechts Botsauto's terwijl de lijst met Kamerkoning begon. Nu toont het detail de eerste kaart van Begin hier. In het echte spel gezien: `beeld/ui/10-activiteiten-detail-na-fix.jpg`. Tests: activiteitenspots, menu_aaa, menupanel_smoke, loopbaan.
- `21576e88e` **HUD-geld** stond als "€ 500" (met spatie) terwijl de menu's en de taalregel "€500" schrijven. Test: hudmoney (10/10). Niet opnieuw in beeld bekeken.
- `094273fa8` **Instellingen > Beeld**: de uitleg zei "Draai de benchmark hiernaast" terwijl er niets naast staat; nu verwijst hij naar de Prestatietest in de lijst. Tests: hoofdmenu_instellingen, menu_aaa, pauzemenu_slot, text_audit.

Niet gefixt (groter of een ontwerpkeuze): de kaartbedragen "€ 8" in `kaartactie.js`, `kaartactieui.js`, `mapview.js:2706` en `ovopties.js` (vastgelegd in vier tests; samen met de toetsplaatjes oppakken).

## Niet bekeken

- **Geluid** van de UI (alles draaide stil).
- **Samen spelen** in een echte sessie: host en gast op twee Electrons, aansluiten, wegvallen, overdragen, sessielijst. Alleen de nagebootste schermen zijn bekeken.
- **Laadscherm**: de beelden van `menufoto.mjs --sets=laad` zijn een kopie zonder stijl (een grote zwarte driehoek, platte tekst) en zeggen niets over het echte scherm.
- **Hoofdmenu/titel** zelf (de test gaat er direct doorheen) en het **laadscherm** bij de eerste start.
- **Echte controller**: alleen `hintSource=pad` en de DOM-audit; geen fysieke pad, geen trillen, geen live wissel tussen families.
- **4K**, 1280x800 (Deck), Rustig drukwerk, kleurenblindmodi, ui-schaal.
- Telefoon-apps buiten Verhaal > Personages (berichten openen, bellen), winkel- en dealerschermen buiten supermarkt en autodealer, minigame-borden, voetbal-hintbalk.
- De kaartonthulling in een echte rit (zie punt 6).

## Voorgestelde polish-volgorde

1. Touch: één regel voor alle HUD-vlakken (stapelen in de zones in plaats van vaste px) en de winkel liggend scrollbaar met Kopen altijd zichtbaar (punten 1, 2). Dit is het grootste verschil met de referentie en raakt de Android-versie.
2. Toetsplaatjes op de spec-maat (punt 3, #1075): één wijziging in `ds-keycap.css` en tokens, daarna een beeldronde.
3. Kaart: Lagen standaard dicht, doel en speler in beeld bij openen, marker-labels ontstapelen (punt 4).
4. Voertuig-HUD rustiger: radiohint in de HUD-zone, minder vlakken tegelijk in "slim" (punt 5).
5. Onthulling in een echte rit nalopen en zo nodig repareren (punt 6, #990).
6. Eén tabstijl en één koppenstijl, focusring met ruimte (punten 7, 9; #1064).
7. Controller: voetknoppen bereikbaar of bewust niet focusbaar maken (dan uit de audit), pijl op een tab niet meer een kaart laten openen, prompts en radiohint laten wisselen naar de padknop (punt 8).
8. Spullen-placeholders (punt 10) en de kleinere punten.
