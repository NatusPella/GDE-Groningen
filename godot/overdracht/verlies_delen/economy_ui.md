# Verliesanalyse Godot-port, deel economy_ui

Alleen gelezen (branch godot/main); niets gebouwd, gestart of getest. `?` = oordeel op naam/kopcommentaar, niet in de code nagegaan.

## 1. Modules

module | oordeel | godot-tegenhanger | wat ontbreekt
--- | --- | --- | ---
a11y.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
a11y.js | VEREENVOUDIGD | UiTheme.UseColors, SubtitleBack/Size | kleurenstand alleen HUD-kleuren (niet kaart/markers); geen markerVormen, textSize, rustigDrukwerk, flitsen beperken, middenstip, cameraDeinen
a11ylogic.js | VEREENVOUDIGD | UiTheme.cs | WCAG-contrast, marker/route-kleurtransformaties en hulpfactoren (helpTime/helpDamage/helpGates/tikStand) ontbreken
actionradial.js | VEREENVOUDIGD | Driving/ActionWheel.cs | 1 ring; geen pagina's per situatie, geen zenderwiel-actie
actionradialui.js | VEREENVOUDIGD | ActionWheel._Draw | geen pagina-aanduiding, iconen en actuele stand
areasoverview.js | VEREENVOUDIGD | Progress/CollectionPages.cs | geen minikaart met 8 pins en detail met 5 vinkjes
choicepanel.js | VEREENVOUDIGD? | Craft/CraftHud.cs, SideJobsView.cs | tekstklus-paneel niet teruggevonden als component
clothingpanel.js | VEREENVOUDIGD | Wardrobe/ClothesShopPages.cs, ClosetPages.cs, FigurePreview.cs | geen heren/dames/uni-tabs, sport-groep, vermommingsuitleg per outfit, geluiden
clubui.js | VEREENVOUDIGD? | Progress/CareerPages.cs | club-kaartenopmaak; inhoud door voetbal-agent
credits.js | VEREENVOUDIGD? | Ui/CreditsPage.cs, Logic/Credits.cs | aantallen licentieregels niet vergeleken
creditsstats.js | AFWEZIG | - | spelercijfers in aftiteling
departuretimelineui.js | VEREENVOUDIGD | Transit/BoardPanel.cs | platte lijst van 8 regels; geen tijdlijn
difficultycard.js | VEREENVOUDIGD | Ui/NewGameScreen.cs | 3 niveaus kiesbaar; geen uitleg per niveau, geen 3 meters (tijd/politie/verkeer), geen Aanpassen
difficultypanel.js | VEREENVOUDIGD | Combat/CombatHud.Settings() | alleen niveau-keuzelijst; losse moeilijkheidsopties ontbreken
difficultyui.js | VEREENVOUDIGD | Ui/NewGameScreen.cs | geen kaart met sneltoetsen 1-4 en optiescherm
ds-album.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-beweging.css | VEREENVOUDIGD | GameSettings.ReduceMotion | alleen schudden/flitsen; geen animaties om te beperken
ds-bezit.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-components.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-galerij.js | NVT | - | ontwikkelgalerij
ds-keycap.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-laad.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-melding.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-menu-zeef.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-micro.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-motion.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-osk.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-schermen.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-scroll.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-spel.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
ds-tokens.css | VEREENVOUDIGD | Ui/UiTheme.cs, Map/MapStyle.cs | handvol kleuren; geen tokens voor beweging, maatvoering, standen
ds-voetbal.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
dsbutton.js | VEREENVOUDIGD | UiTheme.Button/KeyCap | toets niet in de knop
dsmicro.js | AFWEZIG | - | microanimaties
dsscroll.js | AFWEZIG | - | scrollaanwijzing
dsvisual.js | AFWEZIG | - | tegels, stippen, tekens (ADR 0096); alles is tekstregels en knoppen
endcardimpact.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
endcardimpact.js | AFWEZIG | - | eindkaart missie geslaagd met gestaffelde onderdelen en optellende beloning
forsalecard.js | VEREENVOUDIGD | Economy/ForSalePages.cs | lijst met pins; geen perceelkaart op de grote kaart met verkoper, verwachte opbrengst, schaalprijs-regel, verkoop met bevestiging
freighthud.js | AFWEZIG | - | urgentie (ruim/krap/te laat) en etappes van 25-35 min met truckstop
freightui.js | VEREENVOUDIGD | Economy/TradePages.cs | alleen aanbod tussen spelers; ketens en afnemers (freightchain) ontbreken
gebiedenui.js | VEREENVOUDIGD | Progress/CollectionPages.cs | geen voortgangsbalken links/detail per soort rechts, geen reis-naar-huis
helpoverview.js | AFWEZIG | - | Hulp-tabblad onder Besturing met vraag-antwoordonderwerpen
hintkit.js | VEREENVOUDIGD | Ui/Logic/Hints.cs | alleen voertuigkaarten; wapenhints en overige hintsoorten niet
hintregistry.js | AFWEZIG? | - | hintregistratie en Uitleg opnieuw per soort (alleen SeenLessons-reset)
holdingcards.js | VEREENVOUDIGD | Business/BusinessPages.cs | sectiekaarten worden tekstregels; redenen-bij-mislukken niet nagegaan
hud_panel.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
hud_panel.js | VEREENVOUDIGD | Ui/Hud.cs, HudView.cs, CombatHud.cs, Map/Minimap.cs, Main.Moves.cs | weg: snelheidsmeter met versnelling/toeren/limietbord, voertuigschade, stamina, portretten/maat, radiokaart (NowPlaying heeft geen abonnee), locatiekaart straat+plaats, GPS-afslag, prestatiekaart, treinband, doelbalk met stappen/richting, limo/race/job-meters, politie-eenheden en zoekgebied op minimap, minimap-hover, buurtgrenzen, dorpsnamen, veroverd-kleur
hudbus.js | VEREENVOUDIGD | Audio/SpeechChannel.cs, Logic/Notices.cs | spraakprio en wachtrij wel; geen zones A-H, P0-P3, max 6 elementen, drukte-regel
hudcache.js | NVT | - | DOM-prestatie-/zichtbaarheidshulpjes
hudcalendar.js | AFWEZIG? | - | datumchip en badge bijzondere dag (HUD toont alleen klok)
hudcards.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
hudcards.js | VEREENVOUDIGD | Logic/Notices.cs, HudView | geen 7 categorieën met kleur/icoon, geen 'maximaal zichtbaar', aftelgetal midden in beeld, uitgesproken kaarten, ontdubbelregels
hudgate.js | NVT | - | DOM-prestatie-/zichtbaarheidshulpjes
hudgoal.js | VEREENVOUDIGD | Main.Hud.cs ShowHud | doel als tekst + meters; geen stappen als stippen, geen richtingshoek
hudgps.js | AFWEZIG | - | volgende afslag
hudlinks.js | AFWEZIG | - | locatiekaart naast minimap (alleen gebiedsnaam onder minimap)
hudlook.js | VEREENVOUDIGD | UiTheme.cs | eigen eenvoudige stijl
hudmoney.js | NVT | - | DOM-prestatie-/zichtbaarheidshulpjes
hudrules.js | VEREENVOUDIGD | Ui/Logic/HudModel.cs | timers geld/klok/health/help aanwezig; geen rust-stand na 8 s, P-niveaus, plafond, ROUTE_HINTS; modi slim/alles/minimaal wel (3/3)
hudstack.js | AFWEZIG | - | stapelregel kaarten bovenin
hudtext.js | AFWEZIG | - | tekstbudget HUD
iconmap.js | AFWEZIG | Map/MapIcons.cs (letters in vormen) | Phosphor-iconen en eigen kaartglyphs; 13 categorieën met 1 letter
icons.js | AFWEZIG | Map/MapIcons.cs (letters in vormen) | Phosphor-iconen en eigen kaartglyphs; 13 categorieën met 1 letter
inbraakmeterui.js | AFWEZIG? | - | meter van de bewoner (niet in Ui gezocht door inbraak-agent)
input.js | VEREENVOUDIGD | Input/GameInput.cs, actions.json (112 acties) | herbinden aanwezig; volledigheid per toets niet 1-op-1 vergeleken
inputdevice.js | VOL | Input/GameInput.cs | -
inputglyphs.js | VEREENVOUDIGD | Input/Glyphs.cs, KeyCap.cs | woorden in plaats van Kenney-glyphplaatjes
inputglyphs_data.js | VEREENVOUDIGD | Input/Glyphs.cs, KeyCap.cs | woorden in plaats van Kenney-glyphplaatjes
inputglyphs_ink.js | VEREENVOUDIGD | Input/Glyphs.cs, KeyCap.cs | woorden in plaats van Kenney-glyphplaatjes
invariantpanel.js | NVT | - | dev-paneel (F7)
kaartactie.js | VEREENVOUDIGD | Map/MapScreen.cs | routepunt + reisopties; geen Info-actie
kaartactieui.js | VEREENVOUDIGD | Map/MapScreen.cs | geen reiskaart/uitleg-opmaak, geen plekkaart
kaartjescontrole.js | AFWEZIG | - | kaartjesknipper (treinloopbaan niveau 3)
kaartkader.js | AFWEZIG | - | kaartrand en namen van buurstreken (areas.json heeft neighbours, kaart tekent ze niet)
kaartkleuren.js | VEREENVOUDIGD | Map/MapStyle.cs | 16 kleuren; geen markerpalet, nacht-overlay, kleurenblindvariant
kaartontdekking.js | VEREENVOUDIGD | Map/FogMask.cs | cellen 100 m i.p.v. onbezochte buurten, geen opgloeien
kaartonthulling.js | VEREENVOUDIGD | FogMask.cs | geen onthullingsanimatie, uitkijkpunten als volgende stap, auto-zoom
kaartpad.js | VEREENVOUDIGD | MapScreen._Process | geen pan/focus-standen; kruisdraad met stick wel
kaartteleport.js | AFWEZIG | - | Shift+klik teleport (instelling)
kaartverkoop.js | AFWEZIG | - | kaartverkoop solo in de trein
keycap.js | VEREENVOUDIGD | Input/KeyCap.cs, UiTheme.KeyCap | tekst-keycaps, niet inline in lopende zinnen
launchchoiceui.js | VEREENVOUDIGD | Ui/TitleScreen.cs | geen 'Hoe wil je spelen?'; Samen-knop en toestemming in LanGame
legacysavecardui.js | AFWEZIG? | - | kaart 'Nieuw verhaal' voor oude saves (JsImporter meldt alleen)
listnav.js | NVT | - | DOM-focusnavigatie; Godot regelt focus
mapborders.js | AFWEZIG | - | buurtgrenzen op minimap
mapcache.js | NVT | - | canvas-prestatie
mapdata.js | VEREENVOUDIGD | Map/MapData.cs, Gde.World | wereldlogica bij wereld-agents; hier alleen POI's: neighbourhoodPoints, landmarks, garages
mapdeclutter.js | VEREENVOUDIGD | MapScreen.PaintSites | 22 px-raster; geen horeca-clusters, max per viewport per zoom
mapedge.js | AFWEZIG | - | kaartrand en namen van buurstreken (areas.json heeft neighbours, kaart tekent ze niet)
mapfilters.js | VEREENVOUDIGD | Map/MapIcons.cs MapLayers | 13 categorie-schakelaars + 3 knoppen i.p.v. 35 laagsleutels in legenda (43 regels)
mapglyphs.js | AFWEZIG | Map/MapIcons.cs (letters in vormen) | Phosphor-iconen en eigen kaartglyphs; 13 categorieën met 1 letter
mapgoal.js | VEREENVOUDIGD | MapScreen.Pick | snapt op plek/station; geen afzetpunt op dichtstbijzijnde weg
mapiconhit.js | VEREENVOUDIGD | MapScreen.Pick | 22 px snap; geen prioriteit/magneet, niet op minimap
mapicons.js | VEREENVOUDIGD | MapIcons.cs | vaste maat, geen uitwijken
mapillarysigns.js | NVT? | Gde.Baker | hoort bij wereld/baker-agent
mapmarkers.js | AFWEZIG | Map/MapIcons.cs (letters in vormen) | Phosphor-iconen en eigen kaartglyphs; 13 categorieën met 1 letter
mapopenview.js | VEREENVOUDIGD | MapScreen.ToSelf | alleen speler in beeld, niet ook het doel
mapsignals.js | AFWEZIG | - | signalenregister (randpuls, pling) + legenda
mapstyle.js | VEREENVOUDIGD | MapStyle.cs, MapPainter.cs | geen wegnadruk, wijk-/straatnaamregels per zoom, horeca-lagen
maptiers.js | VEREENVOUDIGD | MapIcons.Tier, Markers | 5 niveaus wel; geen elementbudget, lettergroottes, namenkeuze per niveau
mapview.js | VEREENVOUDIGD | Map/MapScreen.cs (437 regels vs 4418) | weg: zoeken, legenda 43 regels met uitleg, Dichtbij-tegels, laagtegels, percelen/te-koop/woningen/standplaats-lagen met omtrek, live bussen, politie-zoekgebied, activiteiten-iconen, klik-popups; wel: pannen/zoom, routepunt, reizen, mist, wegwijzers
markerlook.js | VEREENVOUDIGD | Main.Hud.Beacon | één vaste gele cilinder; geen icoon, afstandsschaal, dag/nacht
melding.js | VOL | HudView noticeBar | -
meldingsdoel.js | VEREENVOUDIGD? | Simulation/Services/EmergencyRules.cs | kop verwijst; keuzelogica niet vergeleken
menu.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
menuachtergrond.js | AFWEZIG | TitleScreen (effen kleur) | levende achtergrond, lijst standpunten
menugate.js | VEREENVOUDIGD | Hud.MenuOpen, LoadingScreen | basisgedrag; geen melding-kaart over open menu/kaart
menumelding.js | VEREENVOUDIGD | Hud.MenuOpen, LoadingScreen | basisgedrag; geen melding-kaart over open menu/kaart
menumodels.js | VEREENVOUDIGD | Menu/TransportPages.cs, Progress/AchievementPages.cs | garage/prestatie-lijstmodellen vereenvoudigd
menuniveau.js | AFWEZIG | - | twee focusniveaus
menuplekken.js | AFWEZIG | TitleScreen (effen kleur) | levende achtergrond, lijst standpunten
menuready.js | VEREENVOUDIGD | Hud.MenuOpen, LoadingScreen | basisgedrag; geen melding-kaart over open menu/kaart
menusession.js | AFWEZIG | - | klein pauzeblad tijdens dienst/rit/match met Stoppen (vasthouden)
menushell.js | VOL | Ui/PauseMenu.cs | -
menusound.js | VEREENVOUDIGD? | Audio/AudioDirector.Ui.cs | -
menutabs.js | VEREENVOUDIGD | Ui/Logic/MenuModel.cs | 7/7 tabs, 27/27 JS-delen in model (+ meldingen); veel delen zijn alleen een knop die een ander blad opent; horeca/winkels/woningen/overzicht/tekoop openen hetzelfde BusinessPages
minimapcadence.js | NVT | - | canvas-prestatie
minimapfog.js | VOL | Minimap.cs (Images.Fog) | -
minimapstyle.js | VEREENVOUDIGD | Map/Minimap.cs | zoom met snelheid en draaien wel; geen lagen/minimapZoom/noord-instelling/routelijn-schakelaar
minimaptap.js | AFWEZIG | - | tik op minimap opent kaart
namecard.js | AFWEZIG | - | naamkaarten bij eerste ontmoeting
newgamesetupui.js | VEREENVOUDIGD | Ui/NewGameScreen.cs, Logic/NewGame.cs | 4 van 13 uiterlijkvelden, geen kledingkeuze, geen 3D-preview, geen losse moeilijkheidsopties
notifydirector.js | AFWEZIG | - | ritme: categorieën, min. tussenruimtes (10/20/60 s), 4 niveaus, gemiste-meldingenlijst
notifyqueue.js | VEREENVOUDIGD | Logic/Notices.cs | 1 tegelijk, prio 4 waarden, verval 20 s; geen samenvouwen 'en N meer', holds (dialoog/kaart), wegdrukken, MIN_GAP
onlineconsentui.js | VEREENVOUDIGD | Multiplayer/LanGame.Online.cs | toestemming wel; naam/wie-ziet-wat/schakelaar niet nagegaan
partnerhud.js | VEREENVOUDIGD? | Map (Others), Main.Lan.cs | pijl+naam; geen status, pings, roepen
partnershipui.js | AFWEZIG | - | Samen boeren (maatschap)
pausemenu.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
pausemenu.js | VEREENVOUDIGD | Ui/PauseMenu.cs, Pages.cs, SettingsPage.cs | circa 30 instellingen + 14 invoeropties vs circa 110; weg o.a. drukte, resolutie, helderheid, presets/benchmark, QTE/leestijd/hulp, camera-afstand, gemiste meldingen, tekstlog, kaartsignalen, diagnose/haperlog, foutlog
pausesearch.js | VOL | Ui/Logic/MenuSearch.cs | -
pausesheet.js | AFWEZIG | - | klein pauzeblad tijdens dienst/rit/match met Stoppen (vasthouden)
pausestate.js | VEREENVOUDIGD | Hud.MenuOpen, LoadingScreen | basisgedrag; geen melding-kaart over open menu/kaart
playui.js | VEREENVOUDIGD | Menu/ActivityPages.cs, WorkPages.cs | tekstlijst; geen tegels, verhaal bovenaan, nog-te-ontdekken
quitconfirmui.js | AFWEZIG | - | 'Weet je het zeker?' bij Afsluiten (QuitChosen direct)
recapcard.js | AFWEZIG | - | 'Waar waren we?' na laden
recapcardrun.js | AFWEZIG | - | 'Waar waren we?' na laden
reispanel.js | VEREENVOUDIGD | MapScreen.ShowRides, Transit/RideCard.cs? | reiskeuze bij verhaalmoment (meerijden/zelf/overslaan) niet teruggevonden
routeribbon.js | AFWEZIG | - | chevronstrook in de wereld
routing.js | VEREENVOUDIGD | Gde.World/Routing.cs (352 vs 1295) | voet/fiets/auto/bus, eenrichting, afsluitingen; geen boot/ov/vlieg-routes, niveau(brug)-straf, snelweg vermijden, fietskosten per wegsoort nagaan, routes naar garage/heling
samenkamerui.js | VEREENVOUDIGD? | Multiplayer/MultiplayerPages | net-agent
samenpanel.js | VEREENVOUDIGD? | Multiplayer/MultiplayerPages | net-agent
serverbrowserui.js | VEREENVOUDIGD? | Multiplayer/MultiplayerPages | net-agent
simhud.js | VEREENVOUDIGD? | Activities-views | gedeelde HUD-strook
snackui.js | VEREENVOUDIGD | Business/BusinessPages.cs (tab Wagon) | wagen, prijs, uren, voorraad, upgrades, vloot wel; Us Mem Snacks-duel, gebeurtenis met antwoord, doelen/eindscore niet teruggevonden
startscreen.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
startscreen.js | VEREENVOUDIGD | Ui/TitleScreen.cs | doorgaan/nieuw/laden/samen/instellingen/stop wel; geen saveslot-samenvatting, achtergrond, versie
stunthud.js | VEREENVOUDIGD? | Activities/Stage | -
todoui.js | VEREENVOUDIGD | Progress/TodoPages.cs (63 regels vs 905) | volgende stap, dichtbij, gebied, activiteiten; geen Overzicht-kaarten, filters
touch.js | VEREENVOUDIGD | Touch/TouchControls.cs | 5 knoppen te voet, 6 in voertuig; vaste indeling
touchlogic.js | VEREENVOUDIGD | TouchControls.cs | geen contexten (boot, vliegen, minigames), Meer-knop, grootte/doorzicht, pinch, safe area, rem/achteruit-label
touchui.js | AFWEZIG? | - | toetsnamen verbergen op touch
tuningworkshopui.js | AFWEZIG | ShopBook.Workshop (alleen 18 upgrades) | pimp-werkplaats: 20+ velden/94 opties (lak, strepen, velgen, spoiler, verlichting, nummerbord ...), 3 presets per voertuig, showroom, voor/na, rollenbank, 3 garageniveaus
uiscale.js | VEREENVOUDIGD | GameSettings.UiScale | 0,8-1,4 wel; geen schermrand en ultrabreed
uiterlijk.js | VEREENVOUDIGD | Wardrobe/Appearance.cs, Codes.cs | 13 velden in data en code; kiesbaar 4 van 13 (lengte, ogen, sproeten, lippen, oogmake-up, nagels, ondertop, onderbroek, gezicht ontbreken in UI)
uitjepaneel.js | AFWEZIG? | - | gedeeld uitjespaneel en onthullingsscène (mogelijk deels bij activiteiten)
uitjescene.js | AFWEZIG? | - | gedeeld uitjespaneel en onthullingsscène (mogelijk deels bij activiteiten)
uitleg.js | AFWEZIG | Ui/Logic/Lessons.cs (8 tekstkaarten) | uitleg met iconen en animatie
uitlegdata.js | AFWEZIG | Ui/Logic/Lessons.cs (8 tekstkaarten) | uitleg met iconen en animatie
uitlegkaarten.js | AFWEZIG | Ui/Logic/Lessons.cs (8 tekstkaarten) | uitleg met iconen en animatie
veroverdpanel.js | VEREENVOUDIGD | Progress/CollectionPages.cs | geen hero-stand, taakkaarten, Beleidswinkel
vrachtui.js | VEREENVOUDIGD | Economy/FreightPages.cs | alleen beurs (3 aanbiedingen); Wagenpark (kopen, 0 upgrades, chauffeurs, dispatch) en Konvooi-tab ontbreken
wheelinstances3d.js | NVT | - | three.js-rendering (postfx: nabewerking bij render-agent)
approot.js | NVT | - | web-padhulp
bankjesboek.js | AFWEZIG | - | gastenboekregels op bankjes per streek
bezit.js | VEREENVOUDIGD | Economy/PropertySystem.cs, Business/PremisesSystem.cs | percelen/panden/huizen wel; geen totalen, schuld per bezit, markt, nieuws, Tessa-regels
bezitbedrijven.js | VEREENVOUDIGD | BusinessPages (Buildings) | geen klanttevredenheid, klantenpot/verzadiging, beste volgende stap
bezitbeheer.js | AFWEZIG | - | beheer in het pand, klanten binnen, huisstijl eigen pand
bezitchain.js | AFWEZIG | - | productieketens (grondstof-verwerker-verkoop) en ketenbonus
bezitcoop.js | VEREENVOUDIGD | ParcelBought/ClaimedByOther, Net-replicatie | claimregel wel; namen/kleuren van medespelers niet getoond
bezitdifficulty.js | AFWEZIG? | - | moeilijkheid op prijzen
bezitevents.js | AFWEZIG | - | droogte, stortbui, plagen, machine kapot, inspectie, koelstoring, staking, veiling, beurs, burenruzie met keuze, kermis, trekkertrek; nieuws van het land (5 regels)
bezitexclusionctx.js | NVT? | - | interne adapters
bezitframe.js | VEREENVOUDIGD | BusinessPages/FarmPages | kopband met waarden ontbreekt
bezitgate.js | VEREENVOUDIGD | MenuModel 'own' | geen ontgrendeling per akte (2, 3, 5)
bezithash.js | NVT? | - | interne adapters
bezithooks.js | NVT? | - | interne adapters
bezitinterior.js | AFWEZIG | - | beheer in het pand, klanten binnen, huisstijl eigen pand
bezitkaart.js | VEREENVOUDIGD | Economy/Pictures.cs (PinMap) | pins i.p.v. veldomtrek
bezitklussen.js | AFWEZIG | BusinessPages (Overview, dagrapport) | strook 'Nu te doen' met dringendheid, beheerscherm-overzicht
bezitkoop.js | VEREENVOUDIGD | Economy/ForSale.cs, ForSalePages.cs | sorteren en 3 soorten wel; geen huur, filters streek
bezitlive.js | VEREENVOUDIGD | BusinessModule, DailyIncomeSystem | dagtik wel; ketens, events, tevredenheid, personeel op het land niet
bezitmarker.js | AFWEZIG | - | palen met bord op eigen percelen/panden (max 200)
bezitmarker3d.js | AFWEZIG | - | palen met bord op eigen percelen/panden (max 200)
bezitnet.js | VEREENVOUDIGD | ParcelBought/ClaimedByOther, Net-replicatie | claimregel wel; namen/kleuren van medespelers niet getoond
bezitnews.js | AFWEZIG | - | droogte, stortbui, plagen, machine kapot, inspectie, koelstoring, staking, veiling, beurs, burenruzie met keuze, kermis, trekkertrek; nieuws van het land (5 regels)
bezitoverzicht.js | AFWEZIG | BusinessPages (Overview, dagrapport) | strook 'Nu te doen' met dringendheid, beheerscherm-overzicht
bezitplaat.js | VEREENVOUDIGD | BusinessPages/FarmPages | kopband met waarden ontbreekt
bezitprijs.js | VEREENVOUDIGD | PropertySystem.ParcelPrice, rules.json | prijsformule aanwezig; pand-verkoop/verpacht via rules; namen van percelen en verzonnen eigenaar buiten land.json niet
bezitrendement.js | VEREENVOUDIGD | ForSalePages (PerDay, Payback) | alleen land; panden zonder terugverdientijd niet nagegaan
bezitui.js | VEREENVOUDIGD | Business/BusinessPages.cs, FarmPages.cs | tekstbladen; geen velden-bulkacties, filters, bonnen
bezitvelden.js | VEREENVOUDIGD | Business/FarmPages.cs, FarmSystem.cs | per veld taken; geen bulk, Wie werkt hier (landarbeiders), verzekering
bezitwaarden.js | VEREENVOUDIGD | BusinessPages/FarmPages | kopband met waarden ontbreekt
bezitwoningen.js | VEREENVOUDIGD | PropertySystem (huis per gebied), safehouses.json | losse woningen huren/kopen/verhuizen/opzeggen ontbreekt; alleen 1 koopbaar huis per wijk/plaats
bezitworldhooks.js | NVT? | - | interne adapters
dienstrang.js | VEREENVOUDIGD? | Economy/CareerMomentSystem.cs | -
dienstregeling.js | VEREENVOUDIGD | Simulation/Transit/TrainTimetable.cs, Boards.cs | transit-agent; vergelijking niet gedaan
economy.js | VEREENVOUDIGD | Economy/EconomyMath.cs, rules.json | boete/ziekenhuis/lak/pand/reparatie gelijk; weg: platesCost, flitsboete €45, aanrijding €10, klusloon/medaillebonus, racebeloningen, carbid/Fjord/geldwagen, gratis arrest in missievoertuig (ArrestFine krijgt altijd false), Beppe 1x/dag
geldtekst.js | VEREENVOUDIGD? | Money.Euro | geldnorm is testregel
home.js | VEREENVOUDIGD | Street/HomePages.cs, HomeRoomView.cs | slapen (4 tijden), kast, rondlopen wel; weg: garage met 18 vakken/fietsrek/kade/helidek, eierbal uit koelkast, lift/dak, Naar huis
homebase.js | AFWEZIG | HomeSystem (3 thuizen) | thuis per verhaalstap: 6 thuizen (paddepoel, oma logeerkamer, havenkantoor, schuur, oma keuken, stel) -> 0 van 6 wisselt mee; flat/hoeve/museum wel kiesbaar
homefootprint.js | VEREENVOUDIGD? | Gde.Baker | gebouw-agent
homegrowth.js | AFWEZIG | - | 4 standen, 7 voorwerpen met zin
homegrowthlive.js | AFWEZIG | - | 4 standen, 7 voorwerpen met zin
homeplanfolk.js | AFWEZIG | - | rondlopende mensen in thuisplan
homeplanlive.js | VEREENVOUDIGD | homeplans.json (3 plattegronden: flat/hoeve/museum, alleen muren) | meubels, kamers, vloeren; alleen flat is beloopbaar
homeplans.js | VEREENVOUDIGD | homeplans.json (3 plattegronden: flat/hoeve/museum, alleen muren) | meubels, kamers, vloeren; alleen flat is beloopbaar
homeplans_verhaal.js | AFWEZIG | - | 3 verhaalthuis-plattegronden
homevoordeel.js | AFWEZIG | - | 6 woningvoordelen (pantser 40-80)
horeca.js | AFWEZIG | 1414 eatery-punten zonder actie | bestellen bij café/restaurant (€12-35, +15 gezondheid, 60 s pauze, toasts)
horecanamen.js | VEREENVOUDIGD | data-src/places (eatery-namen) | alleen naam op kaart
horecazaken.js | VEREENVOUDIGD | data-src/places (eatery-namen) | alleen naam op kaart
inrichting.js | VEREENVOUDIGD | Economy/HomeSystem.cs | plekken h/k/b/t/s/d aanwezig; wandplekken-draaiing en schonen niet nagegaan
itemthumbblank.js | NVT | - | canvascontrole
kapperkeuze.js | VEREENVOUDIGD? | Wardrobe/BarberPages.cs | groepen kapsels (4) niet nagegaan
kledingcatalogus.js | VOL | wardrobe.json (262 stuks, 73 sets) | -
kledingdikte.js | VEREENVOUDIGD? | Characters/PersonStyle.cs | personage-agent: in de port alleen soort+kleur per slot; volume, patronen, logo's, dikte niet
kledingkeuze.js | VEREENVOUDIGD | WardrobeSystem (Disguises 2) | uitleg in outfitlijst
kledingvolume.js | VEREENVOUDIGD? | Characters/PersonStyle.cs | personage-agent: in de port alleen soort+kleur per slot; volume, patronen, logo's, dikte niet
marketprops.js | AFWEZIG? | - | plein-props (wereld-agent)
moneynorm.js | VEREENVOUDIGD? | Money.Euro | geldnorm is testregel
outfitatlas.js | VEREENVOUDIGD? | Characters/PersonStyle.cs | personage-agent: in de port alleen soort+kleur per slot; volume, patronen, logo's, dikte niet
outfitdefs.js | VEREENVOUDIGD? | Characters/PersonStyle.cs | personage-agent: in de port alleen soort+kleur per slot; volume, patronen, logo's, dikte niet
outfitdetail.js | VEREENVOUDIGD? | Characters/PersonStyle.cs | personage-agent: in de port alleen soort+kleur per slot; volume, patronen, logo's, dikte niet
outfitgenerator.js | VEREENVOUDIGD? | Characters | NPC-kledingrecepten; personage-agent
outfitreact.js | VEREENVOUDIGD | ClothingRules.Compliment | compliment wel; setreacties en nakijken van incognito niet
outfitrol.js | VEREENVOUDIGD? | Characters | NPC-kledingrecepten; personage-agent
phone.js | VEREENVOUDIGD | Phone/PhoneScreen.cs, PhoneServices.cs, Transit/PhoneDesk.cs | 6 van 7 contacten (Jelle weg); Berend: geen klus aannemen/wijkklus; garage: geen Escapade-bezorging/delen; maat: geen Zoek op kaart
phoneapp.js | VEREENVOUDIGD | Phone/PhoneSystem.cs | 3 van 8 apps
phonediensten.js | VEREENVOUDIGD | PhoneServices.cs | taxi en wachtronde wel; bezorgprijs boot x1,5 / heli x2,5 en steiger/platformcontrole weg
phonefeed.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
phonefeed.js | VEREENVOUDIGD | Phone/PhoneCard.cs | kaartje linksboven; inkomende gesprekken met stem, opnemen/ophangen, voicemail, live-video ontbreken
postfx3d.js | NVT | - | three.js-rendering (postfx: nabewerking bij render-agent)
postsamples.js | NVT | - | three.js-rendering (postfx: nabewerking bij render-agent)
shopbind.js | VEREENVOUDIGD | data-src/places/export.mjs | bakker/slager/bloemist/elektronica e.d. worden storefront zonder actie (zoals JS nagaan)
shopbon.js | VEREENVOUDIGD | Ui/Shops/ShopScreen.cs | bon (saldo erna) niet; 'te weinig' wel
shopdata.js | VEREENVOUDIGD | data-src/economy/{shops,vehicles}.json | 17/17 winkeltypen, 62/62 voertuigen in data; kleuren/keten/groep per winkel weg
shopentry.js | VEREENVOUDIGD | PlaceCatalog.ShopAt (3 m) | geen marker buiten/toonbank binnen
shopicon.js | AFWEZIG | - | getekende winkelpictogrammen
shopicons.js | AFWEZIG | - | getekende winkelpictogrammen
shopids.js | NVT | - | stabiele ids in bake
shoplist.js | VEREENVOUDIGD | Shops/ShopCounter.cs, ShopModel.cs | bevestigregels gelijk; iconen en chips beperkter
shopmodels3d.js | AFWEZIG | VehiclePreviewView (alleen voertuigen) | productmodellen in winkelpreview
shops.js | VEREENVOUDIGD | Ui/Shops/ShopBook.cs, Economy/ShopSystem.cs, GarageSystem.cs | 6 van 17 winkeltypen zonder locatie (boot, spuit, jacht, garagebox, heli, eikea); tabak leeg (3 kraskaarten/loten, krant met 8 koppen, streekkaart, strip, kaart, 4 snacks, spaarkaart); Eikea leeg; botenverhuur 8; trekkerhuur; hengelwinkel; pand: geen gejatte auto's/vest verkopen, geen vest+pistool kopen; lak 0 van 11 kleuren; 8 voertuig-ontgrendelingen worden nooit uitgegeven; upgrades alleen zichtbaar, geen rij-effect; brevetkorting
shopsign.js | VEREENVOUDIGD | Gde.Baker/scenery_export.mjs, SceneryMeshes.cs | gebouw-agent
shopsigncanvas.js | VEREENVOUDIGD? | Gde.Baker SceneryMeshes (BakedSign) | namen op gevels: tekenen niet nagegaan
shopsigns3d.js | VEREENVOUDIGD? | Gde.Baker SceneryMeshes (BakedSign) | namen op gevels: tekenen niet nagegaan
shopspots.js | VEREENVOUDIGD | Gde.Baker/scenery_export.mjs, SceneryMeshes.cs | gebouw-agent
shopui.css | NVT | Ui/UiTheme.cs | web-CSS. Let op: opmaak, microanimaties, Rustig drukwerk, schermrand/tekstgrootte-standen en componentenbibliotheek bestaan niet in de port
shopui.js | VEREENVOUDIGD | Ui/Shops/ShopScreen.cs, ShopTheme.cs | secties/entries/statbalken wel; tabs-iconen, onthullingsanimatie kraslot, terugdraaien van aankoop
telefoondienstlive.js | VEREENVOUDIGD | PhoneServices.cs | taxi en wachtronde wel; bezorgprijs boot x1,5 / heli x2,5 en steiger/platformcontrole weg
winkelkit.js | VEREENVOUDIGD | Gde.Baker/scenery_export.mjs, SceneryMeshes.cs | gebouw-agent
woningaanbod.js | VEREENVOUDIGD | PropertySystem (huis per gebied), safehouses.json | losse woningen huren/kopen/verhuizen/opzeggen ontbreekt; alleen 1 koopbaar huis per wijk/plaats
woningbord.js | VEREENVOUDIGD | PropertySystem (huis per gebied), safehouses.json | losse woningen huren/kopen/verhuizen/opzeggen ontbreekt; alleen 1 koopbaar huis per wijk/plaats
woningkaart.js | AFWEZIG | - | kaartlaag Woningen te koop/huur
woningkaartdraw.js | AFWEZIG | - | kaartlaag Woningen te koop/huur
woningmarkt.js | VEREENVOUDIGD | PropertySystem (huis per gebied), safehouses.json | losse woningen huren/kopen/verhuizen/opzeggen ontbreekt; alleen 1 koopbaar huis per wijk/plaats

## 2. Tellingen

Modules: 257

- VOL: 6 (waarvan 0 met `?`)
- VEREENVOUDIGD: 139 (waarvan 25 met `?`)
- AFWEZIG: 70 (waarvan 9 met `?`)
- NVT: 42 (waarvan 5 met `?`)

### Data (port / JS)
- Winkeltypen: 17/17 gedefinieerd, 11/17 met een locatie in points.json (601 balies). Zonder locatie: boot, spuit, jacht, garagebox, heli, eikea.
- Items: 30/30 in data (18 wapens, 10 etenswaren, 2 vesten). Wapens te koop te krijgen: 13/18 (jachtgeweer, dubbelloops, revolver, karabijn, mitrailleur niet).
- Voertuigen: 62/62 in data. Via winkels niet te krijgen: 21/62 (13 boten + 1 heli zonder dealer, 7 op slot bij de autodealer; politieboot valt onder de boten).
- Upgrades: 18/18 in data; rij-effect toegepast 0/18.
- Lakkleuren: 0/11. Tuning-uiterlijk: 0 van circa 94 opties. Huurboten 0/8, trekkerhuur 0/1.
- Kledingstukken 262 (export uit JS), sets 73, kapsels 17, haarkleuren 15. Uiterlijkvelden kiesbaar 4/13.
- Meubels 7/9 (prikbord, frituurpan weg); meubelperks 0/9.
- Thuizen: 3 kiesbaar (flat/hoeve/museum); verhaalthuizen 0/6 meewisselend; woningvoordelen 0/6; startflats 4/4 (naam en tekst; huur per dag niet toegepast).
- Bedrijven: premises, snackketen, frietwagen (3 tiers, 3 upgrades, 10 gerechten, 16 plekken), vee 3 soorten, lening, reputatie: aanwezig. Boerderij: gewassen 6/6, machines 3/3, taken 4/7 (afleveren apart; cultiveren en spuiten weg), contracten 0, productieketens 0.
- Vakken 19/19, bijbanen 57 in jobs.json.
- Menu: tabs 7/7, delen 27/27 uit JS in het model (+ meldingen). Instellingen: circa 30 + 14 invoeropties van circa 110 (pausemenu).
- Invoeracties: 112 in actions.json.
- HUD-onderdelen: port heeft 13 (geld, sterren+politie, health, klok, melding, uitnodiging, prompt, doel, snelheid, hulpregel, kompas, lestkaart, minimap) plus ondertitels, geluidstekst en gevechtsbalken; minstens 12 JS-onderdelen ontbreken (zie hud_panel.js).
- Kaartlagen: 13 categorie-schakelaars + namen/plekken/mist van 35 laagsleutels (43 legendaregels).
- Telefoon: apps 3/8, contacten 6/7.

## 3. Grootste verliezen
1. 6 van 17 winkeltypen hebben geen plek: geen botendealer, helidealer, spuiterij, jachtwinkel, garagebox, woonwarenhuis. Gevolg: 21/62 voertuigen en 5/18 wapens onbereikbaar, politie afschudden door overspuiten kan niet.
2. Niet aangesloten events: UnlockEarned, StolenVehiclePawned, VehicleDamaged, VehicleParked en DistanceTravelled worden nergens gepubliceerd. Dus 0/8 vrijspeelvoertuigen, geen heling, voertuigschade komt niet in de garage (reparatie/waarde), geen km-XP.
3. 18 upgrades kosten geld maar veranderen het rijgedrag niet (alleen onderdelen op het model).
4. Winkelinhoud: tabak/loterij (3 kansspelen, spaarkaart 10 stempels, krant, streekkaart), Eikea, botenverhuur (8), trekkerhuur, hengelzaak, pandjeshuis-inkoop, 1414 horecazaken zonder bestellen.
5. Pimp-werkplaats en lak: 0 van circa 94 opties + 11 kleuren, geen presets of showroom.
6. Land en bedrijf: geen gebeurtenissen (circa 14 soorten), nieuws, ketens, contracten, landarbeiders, tevredenheid, woningmarkt, wereldpalen, beheer in het pand; vracht-wagenpark en konvooi.
7. Grote kaart en HUD: geen zoeken, legenda, percelen-/woningenlagen, route-strook, GPS-afslag, locatiekaart, radiokaart, limietbord/meters, iconen (letters).
8. Instellingen en toegankelijkheid: circa 44 van circa 110; o.a. drukte, resolutie, hulp-opties (tijd, schade, QTE, leestijd), meldingsritme (4 niveaus naar 2).
9. Thuis: geen garage, eierbal, meubelperks, 6 verhaalthuizen en voordelen, groeistanden.
10. Telefoon en onboarding/presentatie: 3/8 apps, geen inkomende gesprekken, naamkaarten, recap, eindkaart, uitleg-met-iconen, menu-achtergrond, karaktermaker (4/13).

## 4. Herstelpakketten
| # | pakket | JS-bronnen | doel in godot | omvang |
|---|---|---|---|---|
| P1 | Winkellocaties (6 typen) + heli-pad en steigers | shops.js (RARE_GUN_SHOPS, HELI_DEALER, BOAT_JETTIES, eikea), shopdata.js | data-src/places/export.mjs, places/points.json | S |
| P2 | Economie-events aansluiten + upgrade-effect + gratis arrest missievoertuig | shops.js, economy.js, vehicledamage.js | Gde.Simulation/Economy, Vehicles; GameSession.* | M |
| P3 | Winkelinhoud: tabak, eikea, verhuur, pand, hengelzaak, horeca, lakkeuze | shops.js, hengeltuig.js, horeca.js, furniture.js | data-src/economy, ShopSystem, Ui/Shops/ShopBook.cs, Main.Input.cs | L |
| P4 | Pimp-werkplaats | tuningworkshopui.js, vehiclelook.js, tuningdraft.js | nieuw Ui/Tuning + Simulation/Vehicles (afstemmen met voertuig-agent) | L |
| P5 | Bezit: events, nieuws, ketens, personeel, contracten, tevredenheid, klussen, palen | bezit*.js, boerderij*.js, supplychain.js, farmstaff.js | Gde.Simulation/Business, Gde.Game/Business | L |
| P6 | Woningmarkt en thuis (perks, voordelen, verhaalthuizen, garage, groei) | woning*.js, home*.js, furniture.js | Simulation/Economy/HomeSystem, Gde.Game/Street, Economy/HomeDesignPages | L |
| P7 | Grote kaart en minimap (zoeken, legenda, lagen, iconen, signalen) | mapview.js, mapstyle.js, maptiers.js, mapdeclutter.js | Gde.Game/Map | L |
| P8 | HUD en meldingen (meters, locatie, GPS, radio, categorieën, director) | hud_panel.js, hudrules.js, hudcards.js, notify*.js | Gde.Game/Ui/Hud*, Logic/Notices.cs | L |
| P9 | Instellingen en toegankelijkheid | pausemenu.js, difficulty*.js, a11y*.js, helpoverview.js | Settings/, Ui/SettingsPage.cs | M |
| P10 | Telefoon (apps, gesprekken, Jelle) | phone.js, phonefeed.js, phoneapp.js | Gde.Game/Phone, Transit/PhoneDesk.cs | M |
| P11 | Presentatie en onboarding (naamkaart, recap, eindkaart, uitleg, stopblad, karaktervelden) | namecard, recapcard*, endcardimpact, uitleg*, pausesheet, newgamesetupui | nieuwe bestanden in Gde.Game/Ui | M |
| P12 | Vrachtloopbaan: wagenpark, konvooi, urgentie | vrachtui.js, freighthud.js | Economy/FreightSystem, FreightPages | M |
