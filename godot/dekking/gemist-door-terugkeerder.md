# Gemist door een terugkerende speler (JavaScript 0.74 tegenover de Godot-port)

Gemaakt op 29-12 op `godot/integratie-21` (efe459ac3). **Alleen code gelezen: niets gebouwd, niets gedraaid, niets in beeld bekeken.**
De zwaarste punten (1-10, 12) zijn nog eens nagelopen; de rest is één keer aan beide kanten gecontroleerd.
Niet opgenomen, want al in de maak: radio- en wapenwiel, de startauto, de verdiepingen van House of Groningen, de wereldprompts.

Paden: `js/` = `game/js/`, `G/` = `godot/src/Gde.Game/`, `Sim/` = `godot/src/Gde.Simulation/`.
Omvang: S klein, M middel, L groot. `?` = waarschijnlijk, niet zeker.

## Hoog

| # | Wat de speler mist | JS | Godot | Omvang |
| --- | --- | --- | --- | --- |
| 1 | **Extra doelregels komen niet in beeld zolang er een verhaalstap loopt**: instructies van de museumkraak (slot, zekeringen, draaiknop, code), veldwerkstrook (%, snelheid, hef, PTO, diesel), vrachtstrook, waarom een missie niet start, wachttijd tot donker | `hud_panel.js:1859-2000`, `farmhud.js` | `G/Main.Hud.cs:110-160` bouwt de tekst, `G/Ui/Hud.Goal.cs:64-91` gooit hem weg | S |
| 2 | **Verhaalkeuze verdwijnt als je gezocht wordt**; verder staat de keuze als kleine tekst in de doelbalk, niet aanklikbaar en zonder goed/fout-markering | `stagechoice.js`, `choicepanel.js:69` | `G/Ui/Hud.Goal.cs:76-87` | M |
| 3 | **Niet meer schieten vanuit de auto** (vuurwapens en waterpistool) | `combat.js:134-135` | `G/Main.Input.cs:93`, `G/Combat/CombatView.cs:200`; de simulatie kan het wel (`Sim/Combat/CombatSystem.Attacks.cs:86`) | M |
| 4 | **Pijltjestoetsen lopen en rijden niet** | `input.js:400-405` | `godot/data-src/input/actions.json:24-27` en verder: alleen WASD | S |
| 5 | **Start in een venster, geen F11 of Alt+Enter**; de oude app startte volledig scherm | `desktop/main.js:29`, `:323-328` | `G/Settings/GameSettings.cs:39` (standaard uit), geen sneltoets | S |
| 6 | **Oude saves zijn bij de eerste start niet te vinden**: de tegel Spellen (met de importknop) staat er pas als er al een Godot-save is; geen automatische overname | n.v.t. | `G/Ui/TitleScreen.cs:151`, `G/Ui/SaveScreen.cs:143`, `Sim/Saving/OldDesktopApp.cs` | S |
| 7 | **Voltooide missies en zijmissies zijn niet opnieuw te spelen** (geen klusloon, geen betere medaille); de kaartpin staat er nog | `missions.js:571-572`, `:1275-1277`, `mapview.js:2276` | `Sim/Story/StorySystem.cs:267` | M |
| 8 | **Stille wereld 1**: politieschoten, brekende en omvallende spullen (hout, metaal, plastic, struik, boom) | `audio.js:3378-3385`, `sfx/foley.js:716-735` | `G/Main.Law.cs:19` alleen lichtspoor; `PropBroken` komt niet in `G/` voor | S/M |
| 9 | **Fiets, e-step en brommer toeteren als een auto**; dubbele bel en hinnikend paard ontbreken | `audio.js:2752-2766` | `G/Audio/AudioDirector.Vehicle.cs:55`, `:142`; `bikebell` nergens | S |
| 10 | **Geen schademeter van je voertuig** (met fase, "Rookt") | `hud_panel.js:1007`, `:1395-1410` | `G/Ui/HudView.cs:176-182` alleen gezondheid en pantser | S/M |
| 11 | **Herlaad- en wapengeluiden weg**: lege klik, slede, pomp, magazijn, hulzen, fluitende kogels | `sfx/foley.js:302`, `:321-390` | niet gevonden (`dry_click`, `casing`, `mag_out`, `whizz`) | M |
| 12 | **Duiken heeft geen onderwaterbeeld of -geluid** (geen waas, bodem, vissen, bellen); de camera blijft boven water | `swimcam.js:81-103`, `divefx3d.js`, `audio.js:1184`, `:2893` | `G/Main.Player.cs:280-295`, `:372-375`; alleen een luchttekst (`G/Main.Rest.cs:179`) | M |
| 13 | **Garagemenu in de auto weg**: inrijden en R voor repareren en tunen (ook een gestolen auto); rijdend kun je alleen overspuiten. Ook andere kentekenplaten (sterren weg) en koffie met pleister niet gevonden | `garages.js:443-500`, `:564-572` | `G/Main.Actions.cs:58-61`; repareren alleen te voet voor eigen voertuigen (`G/Ui/Shops/ShopBook.cs:259-276`, `Sim/Economy/GarageSystem.cs:251`) | M |
| 14 | **Tuning, lak, velgen en kenteken zonder voorbeeld**: geen showroom, niet eerst zien dan betalen, geen bon, geen rollenbank | `tuningworkshopui.js:32`, `:259`, `:295` | `G/Living/LookPages.cs`: tekstlijst, elke keuze kost meteen geld | L |
| 15 | **Kledingkast in het pauzemenu toont maar 8 vakken** (geen schoenen, tas, pols, handen) en "wijzig" geeft geen keuzelijst maar een naamloze tegel. De volledige kast via de tabs werkt | `clothingpanel.js:19-27` | `G/Menu/BagViews.cs:62-92` (`Take(8)`, `Choices[0]`), `G/Wardrobe/ClosetPages.cs` | S |
| 16 | **Aanraak: vliegen en ballon kunnen niet klimmen, dalen of branden** | `touchlogic.js:32-33` | `G/Touch/TouchControls.cs:17-27`, `G/Main.Extras.cs:71`, `actions.json:86-88` | M |
| 17 | **Aanraak: minigames vrijwel onspeelbaar**: de speelknop zit achter "Meer" en het vel sluit na elke druk | `touchlogic.js:31` | `G/Touch/TouchControls.cs:163-168` | M |
| 18 | **Aanraak: filmpjes niet over te slaan** (?) | `touchlogic.js:265` | `G/Main.Extras.cs:114-120`, `G/Cutscenes/CutsceneDirector.cs:253` | S |

## Midden

### Toetsen en controller

| # | Wat de speler mist | JS | Godot | Omvang |
| --- | --- | --- | --- | --- |
| 19 | **Vertrouwde toetsen doen iets anders**: Q achterom kijken (nu U of middelste muisknop), L sirene (nu V; L is grootlicht), V filmcamera (niet in sirenevoertuigen), U geluid uit (alleen te voet), 0 groeten (nu G), I hengelen (nu prestaties), = snel eten en O stap overslaan zonder toets | `controls.js:31-40`, `input.js` | `actions.json`, `G/Main.Moves.cs:104-147`, `G/Main.Extras.cs:253`, `G/Main.Story.cs:73` | S/M |
| 20 | **Controller**: niet handmatig schakelen of koppelen | `controls.js` (`vehicleManual`) | `actions.json` rond regel 74: geen padknop | S |
| 21 | Controller: geen kusje, doelwit wisselen, richtingaanwijzers, alarmlichten | `controls.js:395-449` | `actions.json` | S |
| 22 | Toegankelijkheid: tikstand voor bewegen en handelingen weg (alleen rennen, richten, sluipen) | `holdlatch.js:5-15` | `G/Input/ActionCatalog.cs:6` | S |
| 23 | Import neemt eigen toetsen (bewust), minimapzoom, noord boven, hele kaart en tikstand niet mee | n.v.t. | `G/Input/JsInput.cs`, `G/Settings/JsSettings.cs` | M |

### HUD en kaart

| # | Wat de speler mist | JS | Godot | Omvang |
| --- | --- | --- | --- | --- |
| 24 | Geen uithoudingsbalk (zwemmen, sprinten op fiets of paard) | `hud_panel.js:429`, `:1064-1073` | `Sim/Player/WalkerBody.cs:48`, geen HUD leest het | S |
| 25 | Straat en wijk niet vast in beeld (4 s na een wissel) | `hud_panel.js:412-415`, `:1120-1146` | `G/Map/Minimap.cs:76-81` | S |
| 26 | Gezocht: geen zoekbalk (hoe ver buiten het gebied, hoe lang tot een ster minder) | `hud_panel.js:238`, `:1426-1434` | `G/Ui/HudWidgets.cs:69-94` | S |
| 27 | GPS zonder straatnaam bij de afslag, resterende afstand en aankomsttijd | `hud_panel.js:261-265`, `:1208-1266` | `G/Ui/GoalBar.cs` (`Turn`), `G/Map/Minimap.cs:336` | M |
| 28 | Verhaalraces zonder racepaneel: positie, resterende tijd, ronde, record (?) | `hud_panel.js:296-308`, `:2072-2095` | `G/Main.Hud.cs:163-187` | M |
| 29 | Maar één routelijn: je eigen punt wist de verhaalroute | `mapview.js:2559`, `:3806` | `G/Map/NavigationUi.cs:591` | M |
| 30 | Paneel "Je route" en "Snelwegen vermijden" weg | `mapview.js:4085`, `:4233`, `:4352` | niet gevonden | M |
| 31 | Plekkaart zonder Info, "Ping hier" en (?) kopen vanaf de kaart | `kaartactie.js:68-79`, `mapview.js:2590-2599` | `G/Map/MapScreen.Chrome.cs` (`ShowCard`) | M |
| 32 | Woningen te koop en te huur niet op de kaart, geen detailkaart met prijs en reden; lijst max 12 regels | `woningkaart.js`, `woningbord.js:40-70` | `G/Main.Map.cs:232-250`, `G/Living/HousingPages.cs` | M |
| 33 | Geen rijdende bussen op de kaart | `mapview.js:40`, `busmap.js` | `G/Main.Map.cs:106`, `:176` | M |
| 34 | Geen naam of oplichten bij aanwijzen van een icoon | `mapview.js:3115-3197` | `G/Map/MapScreen.cs:433` | S |

### Rijden, vervoer en vliegen

| # | Wat de speler mist | JS | Godot | Omvang |
| --- | --- | --- | --- | --- |
| 35 | Toeteren doet niets met het verkeer (opzij gaan, terugtoeteren); voetgangers reageren wel | `hornreact.js:1-20` | claxon komt niet voor in `Sim/Traffic/TrafficSystem*.cs` | M |
| 36 | Politieauto's niet te kapen (?) | `player.js:1119-1129` | `Sim/Traffic/TrafficSystem.cs:322`, `G/Street/StreetView.cs:49-57` | M |
| 37 | Geen snelreizen bij de bushalte (alleen vertrektijden) (?) | `fasttravel.js:1-8` | `G/Transit/BoardPanel.cs:102-148` | S |
| 38 | Als machinist geen treinhoorn (H) en geen noodrem (spatie) | `traindrive.js:385-392` | `G/GameSession.Folk.cs:22`: noodrem alleen van de waakzaamheid | S |
| 39 | Race herstarten met R ingedrukt botst met het radiowiel (?); meenemen in het wielwerk | `ringrace.js:71` (Delete) | `G/Activities/ActivitiesView.cs:186`, `G/Audio/RadioCard.cs:12` | S |

### Geluid en gevoel

| # | Wat de speler mist | JS | Godot | Omvang |
| --- | --- | --- | --- | --- |
| 40 | Voorbijgangers, maatje en medespelers lopen geluidloos | `sfx/foley.js:185-250` | alleen eigen voeten (`G/Main.Hud.cs:346`), NPC alleen stof (`G/Main.World.cs:81`) | M |
| 41 | Landen na een sprong klinkt niet | `sfx/foley.js:162` | `G/Main.Body.cs:95` alleen stof | S |
| 42 | Voertuigdetails weg: achteruitrijpiep, remlucht en deuren van passerende bussen, klotsen tegen de boot, bons bij andere ondergrond, glas bij beschoten auto | `sfx/foley.js:505-648` | niet gevonden in `G/Audio/` | M |
| 43 | Geen richtingaanwijzertik | `sfx/foley.js:651-665` | niet gevonden | S |
| 44 | Autoalarm is één korte toeter in plaats van 11 s loeien | `sfx/foley.js:415-500` | `G/Audio/Pure/AudioCues.cs:143` | S |
| 45 | Geen politieporto bij achtervolging of in de politieauto (?) | `sfx/foley.js:682-695` | niet gevonden | S |
| 46 | Straatmuzikanten zijn stom | `audio.js:922`, `streeteventlive.js:250`, `vignettenlive.js:300` | `G/CityLife/VignetteView.cs` zonder geluid | S/M |
| 47 | Dronken zijn uitgekleed: geen dubbelbeeld, hik of giechel, muziek niet gedempt | `postfx3d.js:72-76`, `audio.js:1036`, `:3584` | `G/Main.Player.cs:160`, `:379` | M |

### Schermen, bezit en Samen spelen

| # | Wat de speler mist | JS | Godot | Omvang |
| --- | --- | --- | --- | --- |
| 48 | Filmmomenten (crashherhaling, vijf sterren, bezienswaardigheden) en de schakelaar ervoor (?) | `cinematics.js:961-977`, `:1525`, `pausemenu.js:924` | alleen loopbaanfilms en de eerste blik | L |
| 49 | Fotomodus uitgekleed: raster, ansichtkader, weer, tijd, kantelen, scherptediepte, zoom op [ ] | `fotomodusui.js:66-85` | `G/Photo/PhotoMode.cs:217-231` | M |
| 50 | Autosave veel minder vaak (soms pas na 5 min; bij een crash verlies) (?) | `savegame.js:90-94`, `:800-830` | `G/Ui/Logic/Autosave.cs:13-37` | M |
| 51 | Telefooncontacten misten acties: maat "Zoek op kaart", Berend "Bijbaan aannemen"/"Andere bijbaan", Jelle "Zoek uitdaging" | `phone.js:84`, `:114-116`, `:184` | `G/Transit/PhoneDesk.cs:35-105` | S |
| 52 | Landbouw zonder bulkacties (percelen aanvinken en alles zaaien, oogsten, verpachten, verzekeren) | `bezitui.js:75-129` | `G/Business/FarmPages.cs` (`Care`) per perceel | M |
| 53 | Kledingwinkel toont het losse kledingstuk niet naast je figuur | `clothingpreview.js:13-24` | `G/Wardrobe/ClothesShopPages.cs` | M |
| 54 | Samen spelen: geen wiel voor zinnen en emotes (T of X), geen gebaar van de figuur | `multiplayerphrasesradial.js`, `coopnet.js:1762` | `G/Multiplayer/Pages.cs:758-772`, alleen "Moi" als toets | M |
| 55 | Samen spelen: stuur geven (Y) en bij de groep komen (B) niet gevonden (?) | `coopnet.js:1508-1509` | niet gevonden | M |
| 56 | Aanraak: geen bukken/duiken, camera, achterom kijken, fietssprint | `touchlogic.js:33`, `:47` | die acties zijn "movement" en nergens bedienbaar | S |
| 57 | Aanraak: geen knoppensets per situatie (bus, vliegtuig), alles achter Meer | `touchlogic.js:296-318` | alleen lopen en rijden | M |

## Laag

| # | Wat de speler mist | JS | Godot | Omvang |
| --- | --- | --- | --- | --- |
| 58 | Geen voertuignaam bij instappen | `hud_panel.js:254`, `:795-815` | niet gevonden | S |
| 59 | Geen naam, portret en maatje-status linksonder | `hud_panel.js:419-422` | `G/Ui/HudView.cs` | M |
| 60 | Geen chips "Aangeschoten" en "Geluid staat uit" | `hud_panel.js:423`, `:425` | niet gevonden | S |
| 61 | Legenda ingekort: 18 tekens zonder uitleg | `mapview.js:3797-3960` | `G/Map/MapScreen.Legend.cs:12-19` | M |
| 62 | Geen kaartmarkers voor thuisgarage, steiger, helidek (?) | `mapview.js:3823` | `G/Main.Modules.cs:109` alleen huis | S |
| 63 | Lekke band zonder uitleg en zonder oplichtende garage (?) | `garages.js` (`lekkeBandUitleg`), `hud_panel.js:3503` | `Sim/Vehicles/VehicleSystem.Tick.cs:330`, geen melding | S |
| 64 | Geen filmcamera in heli en vliegtuig (?) | `controls.js:738` | `G/Main.Moves.cs:104-108` | S |
| 65 | Geen wind mee of tegen op de fiets (en de grap erbij) | `player.js` (`windAlong`) | `Sim/Vehicles/VehicleSystem.Tick.cs:174-175` alleen lucht | S |
| 66 | Niet rondlopen (T) in je eigen trein | `traindrive.js:291-300` | `G/Transit/TrainRideView.cs:127` | M |
| 67 | Bus: deuren en knielen anders (O, K), bumperkleefstraf niet gezien (?) | `busbestuur.js` | `G/SideJobs/SideJobController.cs:221-249` | S |
| 68 | Overgenomen busrit niet zelf te stoppen (?) | `sidejob_lijn.js` | `Sim/Transit/LineShiftSystem.cs` (`StopLineShift` wordt niet gestuurd) | S |
| 69 | Vracht: geen cijfer voor het insteken aan het dock (?) | `sidejob_vracht.js:439`, `freighthud.js:63` | niet gevonden | S/M |
| 70 | Vastgelopen: overslaan komt pas na mislukking of 300 s (was ook 90 s op een eis, 60 s in Ontspannen) | `storyskip.js:15-20`, `story.js:1496-1524` | `Sim/Story/StorySystem.cs:86-87` | S |
| 71 | Trillen kaler (landing, glas, heli, vliegtuig, drift, bus en trein) | `haptics.js:60-130` | `G/Main.Events.cs:257-281` | S |
| 72 | Geen snelheidsstrepen aan de beeldrand | `scene3d.js:4330`, `postfx3d.js:80-83` | alleen bredere beeldhoek | S |
| 73 | Geen aanwijzingssting, mompelklank bij regels zonder stem, val van een lichaam, geluid bij de tijdwaarschuwing | `audio.js:1697`, `:1712`, `:1825`, `sfx/foley.js:284` | niet gevonden; `G/Main.Nudges.cs:41-42` alleen tekst | S |
| 74 | Thuis bij de auto's alleen tekst: geen voorbeeld, geen "Vooraan houden" (?) | `home.js:787-810` | `G/Street/HomePages.cs` | S |
| 75 | Wachtkamer: geen "Opening overslaan (alleen voor jou)" (?) | `multiplayerprelobbyui.js:61` | niet gevonden | S |
| 76 | Aanraak: op de uitslagkaart niet direct opnieuw (?) | `touchlogic.js` | `menu_accept` niet in het vel | S |

## Niet of maar oppervlakkig nagekeken

- Elke minigame apart (voetbal, padel, golf, vissen, skaten, zeilen, kermis): bediening, feedback, scorebord, medailles.
- Herhaalbare bijbanen behalve taxi en bus; verzamelingen, ontdekkingen, album; ballon-HUD; meldingen van vrachtetappes.
- Stemregels en barks per regel, muziekkeuze per situatie.
- CHANGELOG 0.60 tot en met 0.74.1 alleen op trefwoorden, niet helemaal gelezen.
- Alles wat pas bij spelen blijkt: volume, timing, animatiekwaliteit, leesbaarheid, rijgevoel.
