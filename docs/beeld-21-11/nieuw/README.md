# Beeldronde "nieuw" 21-11: echte schermen uit het draaiende spel

Build: `origin/main` 66ab3b33b (0.64.0 + nachtelijke wijzigingen), JS gestaged met de wereld van een eerdere build, echte Electron
(`--no-sandbox --in-process-gpu`), wegwerpprofiel, klok 13:00, helder weer. Venster 1920x1080 (de schermafdruk is 1904x993 binnen het kader).
Alleen 1920 gedaan; 1280 niet. Alles is door een agent bekeken, niet door een mens gespeeld.

## Hoe gemaakt
- `scripts/qa/beeldnieuw_start.page.js` (met `GDE_MENU_TEST=1 GDE_STARTKEUZE=vraag`): naamscherm, keuzekaart, laadscherm.
- `scripts/qa/beeldnieuw_spel.page.js` (via `scripts/qa/menufoto.mjs --page=... --sets=...`): HUD, kaart, Spullen, station, overslaan-hint.
- Draaien: `node desktop/build/slots/slot.mjs run beeldnieuw -- node scripts/qa/menufoto.mjs --out=<map> --page=<script> --sets=<lijst>`, met `GDE_GAME_DIR` en `ELECTRON_EXE`.

## Beelden en bevindingen
| Beeld | Wat te zien | Goed | Niet goed |
|---|---|---|---|
| `01-keuzekaart-hoe-wil-je-spelen` | kaart "Hoe wil je spelen?", Alleen/Samen met toets 1/2 en toetsplaatjes | duidelijk, toetshulp met plaatjes | kaart dekt het GDE-logo af; onder de kaart lekt de laadstatus ("Kies hoe je speelt", "STAP 3 VAN 3 KLAAR") door; de focus op Alleen is subtiel naast de gele Samen-knop (Samen oogt als de hoofdknop) |
| `02-naamscherm`, `03b-naamscherm-akkoord` | eenmalig naamscherm op een vers profiel, ingevuld met akkoord | simpel, enige uitweg is Doorgaan | het scherm heet "Je naam voor Samen spelen" en eist een akkoord-vinkje met IP-melding, terwijl de speler nog niet voor Samen koos; zonder vinkje kwam ik niet verder. Dezelfde lek van de laadstatus onder de kaart. De kaart staat boven op het logo |
| `08-laadscherm-1`, `-2` | laadscherm met balk en statusregel | statusregel leesbaar | volle balk met "STAP 3 VAN 3 KLAAR" bij "De straten worden ingeladen": statusregel en stap kloppen niet bij elkaar |
| `20-hud-waypoint-minimap` | HUD te voet: paarse route en eigen waypoint op de minimap met "4,7 km", doelbalk bovenaan, telefoonkaart, straatnaamkaart | paarse waypoint en afstand goed leesbaar | de doelbalk noemt "Doel: Eigen waypoint" met de subregel "verhaal wacht: Nul krassen..." (twee doelen in een regel); geen geel missiedoel met kompasboog gezien (het waypoint ging voor); duiven-hint staat tegen de balk |
| `21-hud-wanted-voorbij-kaart` | kaart "Weg uit beeld / Vrij" na wanted, vijf lege sterren, minikaart met schild | goed leesbaar | de lege sterren in de kaart zijn doorgekrast en erg klein; geen politie-chip zonder wanted vergeleken |
| `30-kaart-zo-werkt-de-kaart` | eerste-keer-uitleg met 4 stappen en Begrepen | goed, verwijst naar Instellingen > Besturing > Hulp | niets afgesneden |
| `31-kaart-route-legenda-pins` | grote kaart met paarse route (820 m), legenda "Veroverd", pins | route en pins in een taal | legenda linksonder dekt de rand van de kaart, "0 VAN 8 STREKEN" chip klein |
| `33-kaart-reispopup-reis-erheen` | reispopup Winsum: trein, bus, taxi (aanbevolen), zelf gaan | past nu volledig, niet afgesneden (#1054 lijkt opgelost) | de zin "Dat kan ook in Samen spelen" is onhandig; de wereld rond Winsum is donker en leeg |
| `41-spullen-detail-3d-model` | Spullen: raster, filters, 3D-model van een geldstapel (draaibaar) | model en hint "Sleep of gebruik pijltjes" duidelijk | gedraaid model niet vergeleken; geen wapen of kleding gekozen; detailtekst onderaan afgekapt (scroll) |
| `70-station-vertrekbord` | vertrekbord Groningen Hoofdstation met badge ROOSTER en bron-regel | badge en bron goed leesbaar | de speler staat op de rails (teleport naar het stationspunt; geen perron); er staat geen trein in beeld; "Vertrekt over 2 min" verandert niet (klok vastgezet door de test); geen Live-badge geprobeerd |
| `90-overslaan-hint-opening` | openingsfilm met "Houd [SPATIE] ingedrukt om over te slaan" | toets als plaatje op de tekstregel | pil is klein en laag contrast rechtsonder |

## Niet gelukt of niet bekeken
- Prestatietoast: de test ontgrendelde prestaties, maar er kwam geen toast in beeld (waarschijnlijk geblokkeerd door `gated()` tijdens verhaal/film). Niet bewezen dat de toast stuk is.
- Missie-eindkaart met staffelanimatie: geen actieve missie te starten zonder scene (een gestarte missie hield de camera in een kamer vast); niet gemaakt.
- Weiland zonder procedurele randen met kaarthek/heg/sloot: niet gemaakt (tijd).
- Pijl rechts op de keuzekaart: de synthetische pijltoets verplaatste de focus niet in mijn run (beeld 01b was identiek aan 01 en is weggelaten); mogelijk testartefact, niet nagegaan.
- Het wegwerpprofiel schreef niet naar echte opslag. Console- en runlogs niet systematisch doorzocht op fouten; de stderr-regels van Electron (cache, lock) zijn genegeerd.
