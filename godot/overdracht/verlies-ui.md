# Verlies UI: JS-game tegenover Godot-port (branch godot/main)

Alleen codeonderzoek; niets gebouwd, gestart of in beeld bekeken. "Geen effect" = geen lezer in de code gevonden.
Paden: JS = `game/js/`, Godot = `godot/src/Gde.Game/`.

## Aantallen

| Onderdeel | JS | Godot |
|---|---|---|
| Instellingen met een rij in Instellingen (`settingsrules.js` TAB_KEYS) | 108 (ca. 124 standaardsleutels in `settings.js`) | ca. 37 van die 108 hebben een tegenhanger mét effect; ca. 71 ontbreken of doen niets |
| Rijen op de Godot-instellingenpagina (`Ui/SettingsPage.cs`) | - | 29, waarvan **3 zonder effect** en 2 met half effect |
| Extra in `Input/RebindScreen.cs` | - | 14 opties (dubbelt muis, omkeren en minder beweging) |
| Iconen (Phosphor, `iconmap.js`) | 265 betekenissen, 208 tekens | 0 |
| CSS-bestanden / `@keyframes` | 43 / 93 | 1 Theme in `Ui/UiTheme.cs`; 0 Tween/AnimationPlayer in Ui, Menu, Map, Phone, Touch |
| `focus_neighbor` | n.v.t. (`listnav.js`) | 0 |
| Grote momenten (`bigmoment.js` SOORTEN) | 7 | 1 (opgepakt, `City/ArrestScreen.cs`) |
| Schalen en safe area | `uiscale.js`, `env(safe-area-inset-*)` | geen stretch-modus, geen safe area |

Wel goed overgenomen: de zeefdrukinkten, Barlow Condensed en Atkinson, harde schaduw, geel = primaire knop, kleurenstanden in de HUD, ondertitelgrootte en -vlak, dialecthulp, captions, voorlezen, menugeluiden bij klik en hover.

## De 12 grootste verliezen

1. **De interface schaalt niet mee met de resolutie.** `project.godot` zet alleen 1920x1080, zonder `window/stretch`. Verwacht: piepklein op 4K, te groot of afgesneden op 1280x720 en de Deck (vaste marges 48, 160 en 90 px).
   Fix: `display/window/stretch/mode="canvas_items"`, `aspect="expand"`; `UiScale` blijft op `ContentScaleFactor`. Daarna 1280x720, 1280x800, 4K en 21:9 bekijken.
2. **Drie instellingen doen niets.** "Muisgevoeligheid" en "Omhoog en omlaag omdraaien": `GameInput` leest `Profile.Options`, niet `GameSettings`. "Minimap": `UiSystems.Minimap` wordt nooit gezet (`Main.Modules.cs:143`) en `Map/NavigationUi.cs` `_Process` zet de zichtbaarheid zelf.
   Fix: één bron (verwijder de dubbele velden en bind de rijen aan `InputOptions`); `NavigationUi` leest `GameSettings.Minimap`. Voeg een test toe: elke eigenschap heeft een lezer buiten SettingsPage.
   Half effect: "Minder beweging" (alleen flitsen en camerashake, niet trillen of UI) en kleurenstand (alleen HUD, niet kaart en minimap).
3. **Ca. 71 instellingen ontbreken.** Onder meer:
   - Beeld: `brightness`, `shadows`, `bloom`, `resolution`, `autoResolution`, `zuinig`, `worldDensity`, `interieurDetail`, `worldColor`.
   - Geluid: `monoGeluid`, `omgevingsgeluid`.
   - Camera: `firstPersoon`, `cameraDistance`, `autoAim`, `cinematicMoments`.
   - Rijden en spel: `shiftMode`, `driftAssist`, `bikeAssist`, `speedFeel`, `steerSensitivity`, `drunkFx`, winkels altijd open, alle deuren open, haperlog, updatecontrole.
   - HUD: `minimapZoom`, `minimapNorth`, `minimapRoute`, `routeArrows`, `nieuwsInBeeld`, `readingTime`, `qteStand`, `uitlegIconen`.
   - Toegang: `textSize`, `subtitleContrast`, `rustigDrukwerk`, `markerVormen`, `hudMarge`, `middenstip`, `cameraDeinen`, `stapAnimatie`, `helpTime`, `helpDamage`, `helpGates`, `helpOffer`, `mapShiftTeleport`, touchgrootte en -doorzicht.

   Sommige horen bij een functie die zelf nog ontbreekt; dat is niet per stuk nagegaan.
4. **Kaart en telefoon zijn grijze standaard-Godot.** `NavigationUi` maakt een eigen kale `Theme`. Hetzelfde in `CombatHud`, `CraftHud`, `ActivityPanel`, `SideJobsView`, `ServicesView` en `NoticeView`; `ShopTheme` is een kopie.
   Fix: één `gde_theme.tres` (of `root.Theme = UiTheme.Theme` op het Window) met type variations; eigen themes en StyleBoxen weg. Vul ook ProgressBar, ScrollBar, CheckBox-iconen, TabBar, Tooltip, HSeparator.
5. **Geen enkel icoon.** Knoppen, tabs en instellingen zijn alleen tekst; kaartplekken zijn een vorm met een letter (`Map/MapIcons.cs`). Dit breekt ADR 0041 en "beeld vóór tekst".
   Fix: exporteer de gebruikte tekens uit `phosphordata.js` als SVG, met `iconmap`-namen en de MIT-licentie; `Button.Icon` en `TextureRect`; kaartbadges volgens `kaartkleuren.js`.
6. **Grote momenten ontbreken:** missie geslaagd of mislukt, nieuw gebied, gezocht omhoog of omlaag, dienst voorbij, mijlpaal. Ook de achievement als moment is niet gevonden.
   Fix: één `BigMomentView` (band, stempel, plaats, rand) met wachtrij, 14 woorden en Gronings met Nederlands; `ArrestScreen` gaat daarin op.
7. **Niets beweegt.** Geen inschuiven, uitfaden, stapelen, tellende bedragen, ingedrukte-knopbeweging of laadbeweging (`ds-motion.css`, `ds-micro.css`, `ds-laad.css`).
   Fix: kleine `UiMotion`-helper met `Tween` en de tokens 80/150/250 ms; alles uit bij minder beweging en rustig drukwerk.
8. **Start- en laadscherm zijn kaal:** een groen vlak met tekst. Weg zijn het logo (Big Shoulders, naambord), de spelrender, de bestemming en het verhaal tot nu.
   Fix: logo als scene met Containers, `img/laad/*.jpg` in een `TextureRect` met `AspectRatioContainer`, bestemmingsbord.
9. **Controllerbediening en toetshints.**
   - Geen `focus_neighbor` en geen focusring-rondgang.
   - `MenuModel.StepPart` wordt nooit aangeroepen: LT/RT wisselt geen onderdeel.
   - Geen voetregel met hints; toetsplaatjes alleen als tekst op twee plekken (Kenney-glyphs uit `game/fonts/input` ontbreken).
   - Geen tik bij focus verplaatsen met toetsen of pad.

   Fix: `focus_neighbor` en `focus_next` per tabrij, zijlijst en blad; `menu_part_prev/next` naar `StepPart`; voetbalk met glyphfont; `GuiFocusChanged` naar UI-geluid; na sluiten focus terug.
10. **Menu en instellingen zijn platgeslagen** tegenover ADR 0096. Geen tegels met beeld, geen `dots()` of `blocks()`, geen 7 instellingengroepen, geen uitleg per rij, geen "tabblad herstellen", niet grijs met reden. Eén lange lijst met doorklikknoppen en schuiven. Veel onderdelen zijn alleen één knop naar een ander scherm (`Main.Modules.cs` `Part`).
    Fix: `TabContainer` of zijlijst per groep, rij-component (icoon, naam, uitleg, bediening), `SpinBox`-achtige vorige/volgende in plaats van alleen vooruit klikken, paginainhoud direct in het blad.
11. **Geen safe area en HUD-marge.** HUD op 20 px (JS 46 px zijkant, 34 px boven, 32 px ds-rand); niets met notch, afgeronde hoeken, tv-overscan of ultrabreed. Vaste pixelposities in `TouchControls` en `PhoneCard`.
    Fix: `DisplayServer.GetDisplaySafeArea()` naar `MarginContainer`-marges bij `SizeChanged`, plus `hudMarge` en `hudAutoBreed`.
12. **Toegankelijkheid in beeld.** Geen aparte tekstgrootte, geen rustig drukwerk (7:1), geen hoog ondertitelcontrast, geen vormen op kaartmarkers, kleurenstand niet op kaart, losse tekst van 14 px (telefoon, kompas) onder de eigen normen.
    Fix: theme-varianten (normaal, rustig) en `default_font_size` per stand; `MapStyle` via dezelfde rollen als `UiTheme`; minimum 13 px na schaling bewaken in een test.

## Herstelpakketten

**Pakket 1: fundament (1, 2, 4, 11).** Stretch-modus, safe area, één Theme-resource voor alle schermen, de dode instellingen en de dubbele opslag. Eerst doen; de rest bouwt hierop.

**Pakket 2: bediening en instellingen (3, 9, 10, 12).** Rij-component en groepen, ontbrekende instellingen met effect (functie voor functie), focus en glyphs, toegankelijkheidsstanden.

**Pakket 3: beeld en gevoel (5, 6, 7, 8).** Phosphor-iconen, grote momenten, Tween-animaties, start- en laadscherm met logo.

Klaar is een pakket pas met schermafbeeldingen op 1280x800, 1920x1080 en 4K naast die van de JS-game.
