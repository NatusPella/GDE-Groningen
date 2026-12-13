# Beeldreview van schermen en HUD (13-12)

Oordeel per beeld als art director en UX-lead, tegen `DESIGN_SYSTEM.md`. Ernst: **blokkerend** (scherm is stuk of misleidt), **belangrijk** (zichtbaar slordig of slecht leesbaar), **klein** (afwerking). De inventaris staat in [SCHERMEN-INVENTARIS-13-12.md](SCHERMEN-INVENTARIS-13-12.md), de stand van het werk in [golf3-f6-schermen-STAND.md](golf3-f6-schermen-STAND.md).

Bronnen van de beelden (1280x720, software-GL of lokale GPU):

- `ci-19`: run 49117581351 op ci/integratie (19 beelden; meer scenes stonden er op die commit niet).
- `ci-p14`: run 49121211935 op ci/beeld-p14 (41 beelden, de meeste menubladen).
- `ci-p01`: run 49118116989 op ci/beeld-p01.
- `lokaal-b1`: eigen proefrun van tien ui-scenes (`.scr/b1/beelden`, niet in git).

Contrast is hier op het oog beoordeeld, niet nagerekend; dat staat open.

## Bevindingen met reparatie

| Nr | Scherm | Beeld | Bevinding | Ernst | Stand |
|---|---|---|---|---|---|
| B1 | Pauzemenu, alle bladen met tabs | `ci-p14/menu-settings-a11y.png`, `menu-settings-display.png`, `menu-verhaal-personages.png`, `menu-verhaal-dagboek.png`, `menu-spel-samen.png`, `bezit-menu-tekoop.png` | De groene streep onder de gekozen tab is anderhalf keer te breed en loopt door onder de volgende tab (onder Toegankelijkheid tot halverwege Samen spelen). Oorzaak: de streep was 1 px breed en geschaald; onder de menuzoom van 0,667 rondt de browser dat af naar een hele pixel. Op 3440x1440 zou hij juist te smal zijn. | belangrijk | gerepareerd (`ds-micro.css`), nog niet opnieuw bekeken |
| B2 | Land en bedrijf, Snackwagen | `ci-p14/menu-boerderij-snack.png` | De sectiekaarten Jouw snackwagen, Rang en voorraad, Standplaatsen, Buurt en klanten en Doelen zijn geplet tot groene balken met een afgeknipte kop; de inhoud is weg. Zelfde fout als #1274 bij Boerderij, nu op de andere bladen. | blokkerend | gerepareerd (`farm.css`), nog niet opnieuw bekeken |
| B3 | Spullen | `ci-p14/menu-spullen.png` | Het plaatje "contant" steekt door de rechterrand van het blad. | belangrijk | gerepareerd (`ds-bezit.css`), nog niet opnieuw bekeken |
| B4 | Over | `ci-p14/menu-over.png` | "VERSIE 0.70.011 DECEMBER 2026": versie en datum staan aan elkaar. De koppen dragen nog Bebas Neue in plaats van de zeefdrukletter. | belangrijk | gerepareerd (`pausemenu.css`), nog niet opnieuw bekeken |
| B5 | Telefoonkaart in de HUD | `ci-19/hud-lopen.png`, `ci-19/hud-rijden.png`, `lokaal-b1/ui-hud-kaart-tip.png` | De afzender (TESSA, TAMMO) is 13 px met roze misdruk eronder en leest als doorgestreept. Misdruk hoort alleen onder displayletters. | belangrijk | gerepareerd (`phonefeed.css`), nog niet opnieuw bekeken |
| B6 | Winkel (wapens) | `lokaal-b1/ui-winkel-wapens.png` | De minimap en de wijkkaart steken gedimd onder het winkelblad uit. De voetregel met toetsen is een kale strook, niet de kaart van het pauzemenu. | belangrijk | gerepareerd (`hud_panel.css`, `shopui.css`), nog niet opnieuw bekeken |
| B7 | Voetbal, aanbod "Een avondje trainen" | `ci-p14/menu-voetbal.png` | De bladbrede groene kaart staat schuin; over 900 px zakt de rechterkant bijna 20 px en de kaart raakt de knop Aannemen. | belangrijk | gerepareerd (`voetbalcarriereui.js`), nog niet opnieuw bekeken |
| B8 | Cheats | `ci-p14/menu-streken.png` | De rij "Nog 35 op slot" steekt 24 px links buiten het blad; de linkerrand van de rij valt weg. | belangrijk | gerepareerd (`pausemenu.css`), nog niet opnieuw bekeken |

## Bevindingen die nog open staan

| Nr | Scherm | Beeld | Bevinding | Ernst |
|---|---|---|---|---|
| O1 | Land en bedrijf, Overzicht met bezit | `ci-p14/bezit-overzicht-bezit.png` | Tussen de kaart Boerderij en land (links) en Volgende stap (rechts) zit 300 px lege ruimte; de markeringen "B" op het kaartje liggen over elkaar. | belangrijk |
| O2 | Loopbanen, Tour | `ci-p14/menu-loopbaan.png` | De linkerhelft is leeg op één regel "Nog dicht" na; de detailkolom rechts is smal en vol. De kaart Eerste klus zet een hele alinea in vette condensed letters (slecht leesbaar). | belangrijk |
| O3 | Cheats | `ci-p14/menu-streken.png` | De titel van de held is Bebas Neue (rest van het menu: Barlow Condensed); de uitlegkolom rechts is bij nul cheats bijna leeg. | klein |
| O4 | Foto's, lege staat | `ci-p14/menu-fotos.png` | Het rasterveld (leeg) is een lage brede strook met een klein camerapictogram; het leest als een laadfout. De rechterhelft van het blad is leeg. | klein |
| O5 | Prestaties | `ci-p14/menu-prestaties.png` | Het zoekveld overlapt de lijn onder de tabs en staat strak tegen de kaart Je stand. | klein |
| O6 | Activiteiten | `ci-p14/menu-todo.png` | De filterchips staan in vier ongelijke rijen met een losse verticale streep; de lijst begint daardoor pas halverwege het blad. | belangrijk |
| O7 | Kaart | `ci-19/menu-kaart.png`, `ci-p14/bezit-kaart-tekoop.png` | Linksonder ligt een ster-icoon half onder de bronvermelding; de schaalbalk staat op een zwart vlak (geen papier). De plekkaart loopt onderaan over het kaartlabel DRENTHE. | klein |
| O8 | Minigamebord (kartbaan) | `lokaal-b1/ui-bord-kartbaan.png` | Het bord staat op de plek van de doelkaart; de kop zegt twee keer bijna hetzelfde (KARTEN IN ULRUM, RONDJES IN ULRUM); de standtabel is op 720p rond 12 px. | belangrijk |
| O9 | Foutkaart van het beeld | `lokaal-b1/ui-samen-meedoen-vraag.png` | De foutkaart rechtsboven ligt over de doelkaart en is aan de bovenkant afgesneden (de titel raakt de schermrand). De fout zelf kwam uit de teststub. | belangrijk |
| O10 | Toetsglyphs | `ci-19/cutscene-intro.png`, `lokaal-b1/ui-bord-kartbaan.png` | De glyph toont "SPACE" en "ENTER"; de herbindlijst zegt "SPATIE". Vraag voor de eigenaar (constitution 1, ADR 0041), zie de stand. | klein |
| O11 | Hoofdmenu, Instellingen | `lokaal-b1/ui-hoofdmenu.png`, `ci-p14/menu-settings-video.png` | "Meld het op GitHub" noemt een echt merk. Vraag voor de eigenaar (constitution 2). | klein |
| O12 | Witte koppen op bordgroen | `ci-p14/menu-fotos.png`, `menu-prestaties.png`, `bezit-menu-beheer.png` | Witte kop met roze misdruk op groen is op 16 tot 18 px rommelig. Systeembreed (`.ds-z-kaart__titel`); eerst in de galerij beslissen. | klein |

## Goed bevonden (geen bevinding)

Pauzemenu Overzicht (`ci-19/menu-pauze.png`), Garage (`ci-19/menu-garage.png`), Verhaal Opdrachten (`ci-p14/menu-verhaal-opdrachten.png`), Veroverd (`ci-p14/menu-veroverd.png`), Opslaan en stoppen (`ci-p14/menu-spel-acties.png`), Instellingen Beeld, Interface, Toegankelijkheid en Samen spelen op de tabstreep na, Besturing (`ci-p14/menu-controls.png`), Instellingen Geluid (`lokaal-b1/ui-menu-instellingen-geluid.png`), Land en bedrijf Overzicht leeg, Bedrijven, Te koop en Boerderij, hoofdmenu (`lokaal-b1/ui-hoofdmenu.png`), Big moment Opgepakt (`lokaal-b1/ui-moment-opgepakt.png`), Meedoen?-vraag (`lokaal-b1/ui-samen-meedoen-vraag.png`, de kaart zelf), missie-intro (`ci-19/cutscene-intro.png`), HUD te voet en in de auto (`ci-19/hud-lopen.png`, `hud-rijden.png`) op de telefoonkaart na, heist-meter (`ci-p14/hud-nacht-rijden.png`).

## Nog niet bekeken

Alles uit de inventaris dat hierboven niet met een beeld staat. In het bijzonder: elke ui-scene van de volledige lokale run (`.scr/b2`), alle beelden op 1920x1080, 3440x1440 en 1280x800, alle controller-varianten, Minder beweging, Grootte interface, de telefoonkaarten, het radiowiel en het acties-wiel, de winkels buiten wapens, de startkaarten (startkeuze, toestemming, moeilijkheid, startwoning), opslagslots, laadscherm, opstartfout, wachtkamer en spelerslijst, stemkaart, recap, loopbaankeuze, fotomodus, heistpanelen, ondertitelvarianten, aanraakbesturing, aftiteling, dood en arrestatie als rit, treincabine, vliegtuig- en heli-HUD. De proefscenes `ui-startkeuze`, `ui-telefoon-bericht`, `ui-hud-radiowiel` en `ui-hud-kaart-tip` toonden hun scherm niet (scene aangepast, niet opnieuw gezien).
