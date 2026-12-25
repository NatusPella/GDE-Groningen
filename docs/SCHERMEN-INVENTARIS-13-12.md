# Inventaris van schermen en HUD-elementen (13-12)

Gemaakt uit de code van `game/js` en `game/index.html` (branch `golf3-f6-schermen`), niet uit beeld. Niets hiervan is in deze ronde in beeld bekeken.

Leeswijzer:

- **Bron**: paden relatief aan de repo. De DOM van het spel wordt bijna helemaal in JavaScript gemaakt; `game/index.html` bevat alleen `#loading`, `#game3d`, `#hud` en inline CSS voor het opstartscherm, `#gde-ahead` en `#hulpaanbod`.
- **Opent via**: functie, toets of DOM-id. `PM` = `await import('/js/pausemenu.js')`, `w` = `window.__debug.world`.
- **Beeldscene**: id's uit `scripts/beeld/scenes.json` (317 scenes in dit bestand) die het scherm of element tonen; `geen` als er geen is.
- **ui_shots-scene**: scene uit `scripts/ui/*_scenes.js` (het ui_shots-harnas, namen in `want('...')`, `probeer('...')` of `shot('...')`), als `bestand: naam`. Handig om te zien hoe je het scherm vanuit een paginascript opent.
- Een scene die alleen de plek in de wereld toont (bijvoorbeeld `winkeldeur` of `samen-duel-koe`) telt niet als beeld van het scherm zelf.

# Deel 1: Schermen

## 1. Opstarten, hoofdmenu en startkaarten

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Opstartscherm (logo, laadbalk, statusregel, 18+, versie) | `game/index.html` (`#loading`, inline CSS), `game/js/startscreen.js`, `game/js/logo.js`, `game/js/ds-laad.css` | vanzelf bij het laden; `initLoading`, `setBootStep`, `finishLoading` | geen | geen (losse renderproef: `scripts/ui/laadscherm_render.html`, `scripts/ui/laadscherm_meet.mjs`) |
| Opstartfout (rode statusregel, knop opnieuw laden) | `game/js/startscreen.js` (`showLoadError`), `game/js/main.js` (`#boot-reload`) | `(await import('/js/startscreen.js')).showLoadError('tekst')` | geen | geen |
| Foutmelding van het beeld (`.frame-error`) | `game/js/fouttoast.js`, `game/js/ds-schermen.css` | `(await import('/js/fouttoast.js')).showFrameError(new Error('x'))` | geen | geen |
| Herstelsluier na verloren videokaart (`#gpu-herstel`) | `game/js/gpuherstel.js` | vanzelf bij contextverlies (`watchGpuRecovery`) | geen | geen |
| Advieskaart beeldkwaliteit bij eerste start (`#gfx-advice`) | `game/js/gfxprofile.js` | vanzelf na de eerste meting | geen | geen |
| Technische info / Diagnose (`#gpudiag`) | `game/js/gpudiag.js`, `game/js/ds-schermen.css` | Ctrl+Shift+G; Instellingen > Beeld > Diagnose; `showTechInfo()` | geen | geen |
| Hoofdmenu (`#start-screen`: Doorgaan, Nieuw spel, Opgeslagen spellen, Samen spelen, Instellingen, Afsluiten) | `game/js/startscreen.js` (`runStartScreen`), `game/js/hoofdmenu.js`, `game/js/launchchoiceui.js` (`openHoofdmenu`), `game/js/startscreen.css` | bij de start; `window.__menuStart('doorgaan')` kiest een rij | geen | `overig_scenes.js: titel`, `qa_ui_menus_scenes.js: hoofd`, `alleenspelen_scenes.js: hoofdmenu-*`, `savegame_scenes.js: opgeslagen-hoofdmenu-3`, `titel_scenes.js` |
| Nieuwsvenster op het hoofdmenu (`.ss-news`) | `game/js/startscreen.js`, `game/js/startscreen.css` | vanzelf bij een nieuw profiel of nieuwe versie | geen | geen |
| Startkeuze "Hoe wil je spelen?" (`#online-start`) | `game/js/launchchoiceui.js`, `game/js/launchchoice.js`, `game/js/onlineconsent.css` | `(await import('/js/launchchoiceui.js')).openLaunchChoice({ index: 0 })` | geen | `uibugs_scenes.js: 1228-startkeuze`, `owner_review_scenes.js: 01-keuzekaart` |
| Toestemmingskaart Samen spelen | `game/js/launchchoiceui.js` (`openToestemming`), `game/js/onlineconsent.js`, `game/js/onlineconsent.css` | `LC.openToestemming({})` | geen | `uibugs_scenes.js: 1228-toestemming` |
| Naamkaart Samen spelen (naam en akkoord) | `game/js/onlineconsentui.js`, `game/js/onlineconsent.css` | `(await import('/js/onlineconsentui.js')).openOnlineStart({ naam: '', terug: true })` | geen | `ds3_schermen_scenes.js: samen-naam`, `uibugs_scenes.js: 1228-naamkaart`, `menuoverig_scenes.js: samen-starten`, `ds_afronding_scenes.js: samen-starten-consent` |
| Moeilijkheidskaart "Hoe pittig moet het zijn?" | `game/js/difficultyui.js`, `game/js/difficultycard.js`, `game/js/onlineconsent.css` (`.dk-*`) | `(await import('/js/difficultyui.js')).openDifficultyCard({})` | geen | `uibugs_scenes.js: 1228-moeilijkheid` |
| Nieuw spel instellen (moeilijkheid, startwoning, uiterlijk) | `game/js/newgamesetupui.js`, `game/js/onlineconsent.css` (`.sk-*`) | `(await import('/js/newgamesetupui.js')).openNewGameSetup({})` | geen | geen |
| Kaart "Nieuw verhaal" bij een oud spel (`#legacy-save-card`) | `game/js/legacysavecardui.js`, `game/js/onlineconsent.css` | `(await import('/js/legacysavecardui.js')).askLegacyCard({})` | geen | `uibugs_scenes.js: 1228-oudspel` |
| Afsluitvraag van het hoofdmenu (`#quit-confirm`) | `game/js/quitconfirmui.js`, `game/js/onlineconsent.css` | `(await import('/js/quitconfirmui.js')).askQuitConfirm({ onYes() {}, onNo() {} })` | geen | `uibugs_scenes.js: 1228-afsluiten` |
| Samen-keuze "Een spel openen" of "Meedoen" (`#samenkeuze`) | `game/js/samenkeuze.js`, `game/js/menu.css` | `(await import('/js/samenkeuze.js')).openSamenKeuze({})` | geen | `ds_afronding_scenes.js: samenkeuze`, `menuoverig_scenes.js: samenkeuze`, `savegame_scenes.js: opgeslagen-samen-keuze` |
| Opgeslagen spellen (`#saveslots`: laden, hernoemen, kopiëren, exporteren, verwijderen) | `game/js/saveslotsui.js`, `game/js/saveslots.css` | `(await import('/js/saveslotsui.js')).openSaveSlots({ mode: 'start', world: w })` (of `mode: 'game'`) | geen | `menuoverig_scenes.js: opgeslagen-spellen`, `savegame_scenes.js: opgeslagen-3-menu`, `opgeslagen-3-hernoemen`, `opgeslagen-3-verwijderen` |
| Bevestigingskaart van het Spel-menu (overschrijven, verwijderen, vasthouden) | `game/js/spelbevestig.js` | `(await import('/js/spelbevestig.js')).toonBevestiging(opts)` | geen | geen |
| Melding nieuwe versie | `game/js/updatecheck.js` | `updateHtml`, `openUpdate()`; instelling "Nieuwe versie melden" | geen | geen |
| Laadscherm bij reizen en laden (`#load-screen`) | `game/js/loadscreen.js`, `game/js/loadscreen.css`, `game/js/ds-laad.css` | `(await import('/js/loadscreen.js')).startLoadScreen(w, { kind: 'travel', name: 'Winsum' })` | geen | `ds_afronding_scenes.js: laadscherm`, `owner_review_scenes.js: 02-laadscherm` |
| Openingsmontage en trailer (`#intro-montage`, `#trailer`) | `game/js/intromontage.js`, `game/js/trailer.js` | nieuw spel; beeldservice `film: 'trailer'/'montage'/'delen'` | opening-trailer, opening-limo, opening-delen | `owner_review_scenes.js: 03-opening`, `bezit_bewijs_scenes.js: 03-opening` |
| Schermtoetsenbord voor de controller (`#onscreenkeyboard`) | `game/js/onscreenkeyboard.js`, `game/js/oskview.js`, `game/js/ds-osk.css` | A op een veld met `data-osk`; `(await import('/js/onscreenkeyboard.js')).openOsk(veld)` | geen | geen |
| Controller testen (`#padtest`) | `game/js/padtest.js` | Instellingen > Besturing > Testen (`[data-pad-test]`); `(await import('/js/padtest.js')).openPadTest()` | geen | geen |
| Prestatietest, keuzescherm (`#bench-choice`) | `game/js/benchmarkui.js`, `game/js/benchmarkmodel.js`, `game/js/ds-schermen.css` | Instellingen > Beeld > Test starten; `(await import('/js/benchmarkui.js')).showBenchmarkChoice()` | benchmark-keuze | geen |
| Prestatietest, rapportkaart (`#trailer-result`) | `game/js/benchmarkui.js` (`reportHtml`), `game/js/trailer.js` (`showBenchmarkResults`), `game/js/ds-schermen.css` | na afloop van de test; `(await import('/js/trailer.js')).showBenchmarkResults(res)` | geen | geen |
| Contextmenu van een tekstveld (`.tfmenu-gde`) | `game/js/textfield.js` | rechtermuisknop in een tekstveld (kamercode, naam) | geen | geen |

## 2. Pauzemenu (`#pause-menu`)

Het menu is één DOM-boom uit `game/js/pausemenu.js` met de onderdelen uit `SECTIONS` en de tabbladen uit `SUBTABS`. Openen: `PM.openPauseMenu(naam, { sub })`; sluiten: `PM.closePauseMenu()`. De beeldservice doet hetzelfde met `tab` en `opts.sub`.

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Raamwerk: rail met groepen (Spel, Doen, Bezit, Voortgang, Systeem), bladkop, voetregel met toetsen | `game/js/pausemenu.js`, `game/js/pausestate.js`, `game/js/menuniveau.js`, `game/js/menusound.js`, `game/js/menu.css`, `game/js/pausemenu.css`, `game/js/ds-menu-zeef.css` | Esc; `PM.openPauseMenu('overzicht')` | menu-pauze, p01-menu-niveau-scherm | `overig_scenes.js: menu-voetregel`, `menumeting_scenes.js: menu-*` |
| Spel > Overzicht | `game/js/pausemenu.js`, `game/js/todoui.js` (`renderOverview`), `game/js/ds-spel.css` | `PM.openPauseMenu('spel', { sub: 'overzicht' })` | menu-pauze | `menu2111_scenes.js: overzicht`, `qa_ui_hud_scenes.js: wacht` |
| Spel > Samen spelen (hub met drie stappen) | `game/js/samenpanel.js`, `game/js/samenhubui.js`, `game/js/samenhub.js`, `game/js/samenspelen.css` | `PM.openPauseMenu('spel', { sub: 'samen' })` | menu-spel-samen | `ds3_schermen_scenes.js: samen-hub`, `uibugs_scenes.js: 1222-samen` |
| Samen spelen: wizard Hosten (kamer, openbaar of privé, wachtwoord) | `game/js/lobbyui.js`, `game/js/lobby.js`, `game/js/multiplayerwizardui.js`, `game/js/multiplayerwizard.js`, `game/js/samenspelen.css` | in de hub: klik `[data-hub-keuze="hosten"]` | geen | `ds3_schermen_scenes.js: samen-hosten`, `menuwinkel_scenes.js: samen-hosten`; meetproef `scripts/ui/multiplayerflow_meet.mjs` |
| Samen spelen: wizard Meedoen (kamercode, lijst met openbare sessies) | `game/js/lobbyui.js`, `game/js/lobby.js`, `game/js/multiplayerwizardui.js`, `game/js/sessiekeuze.js`, `game/js/samenspelen.css` | in de hub: klik `[data-hub-keuze="meedoen"]` | geen | `ds3_schermen_scenes.js: samen-meedoen`, `menuwinkel_scenes.js: samen-meedoen` |
| Samen spelen: wachtkamer | `game/js/lobbyui.js` (`mountLobby`), `game/js/samenpanel.js` (`startWachtkamer`), `game/js/samenspelen.css` | met een (nagebootste) sessie in `w.coopNet`: `PM.openPauseMenu('samen')` | geen | `spelers_scenes.js: wachtkamer-host`, `wachtkamer-gast`; `ds3_schermen_scenes.js: samen-wachtkamer` |
| Samen spelen: figuurkeuze van een gast | `game/js/lobbyui.js`, `game/js/lobby.js` (`FIGUUR_WENSEN`) | in de wachtkamer als gast | geen | `figuur_scenes.js: figuur-keuze-gast` |
| Spel > Spelers (in een sessie: lijst, dempen, blokkeren, verwijderen) | `game/js/coopspelersui.js` (`renderSpelersPanel`), `game/js/samenspelers.js`, `game/js/samenspelen.css` | met een sessie: `PM.openPauseMenu('spelers')` | geen | `spelers_scenes.js: spelers-tab-host`, `spelers-tab-gast`, `spelers-tab-bevestig`; `ds3_schermen_scenes.js: samen-spelers` |
| Spel > Uitnodigen (in een sessie) | `game/js/samenkamerui.js` (`renderUitnodigen`), `game/js/samenspelers.js` | met een sessie: `PM.openPauseMenu('spel', { sub: 'uitnodigen' })` | geen | geen |
| Spel > Sessie (in een sessie: privé maken, stoppen voorstellen, verlaten) | `game/js/samenkamerui.js` (`renderSessie`) | met een sessie: `PM.openPauseMenu('spel', { sub: 'sessie' })` | geen | geen |
| Spel > Opslaan en stoppen | `game/js/pausemenu.js` (`spelHtml`, `saveFactsInner`), `game/js/ds-spel.css` | `PM.openPauseMenu('spel', { sub: 'acties' })` | menu-spel-acties | `menu2111_scenes.js: acties`, `menuwinkel_scenes.js: spel-acties` |
| Afsluitvraag in het pauzemenu | `game/js/pausemenu.js` (`data-quit-confirm`) | klik `#pause-menu [data-action="exit"]` | geen | `menu2111_scenes.js: afsluitvraag` |
| Zoeker van het pauzemenu (`.pm-find-inp`) | `game/js/pausesearch.js`, `game/js/pausemenu.js`, `game/js/pausemenu.css` | toets `/` in het menu, dan typen | geen | `menu2111_scenes.js: zoeken`, `patch_zoek_scenes.js` |
| Melding onderin het menu (`#menu-meldingen`) | `game/js/menumelding.js` | `(await import('/js/menumelding.js')).menuMelding('tekst')` met het menu open | geen | `menuoverig_scenes.js: menumelding` |
| Verhaal > Opdrachten | `game/js/todoui.js` (`renderTodoStory`), `game/js/todo.js`, `game/js/pausemenu.css` | `PM.openPauseMenu('verhaal', { sub: 'opdrachten' })` | menu-verhaal-opdrachten, p01b-menu-verhaal-opdrachten | `menu2111_scenes.js: verhaal` |
| Verhaal > Personages (dossier, draaiend model, telefoon per personage) | `game/js/verhaalui.js`, `game/js/phone.js` (`renderCharacterPhone`), `game/js/characterdossiers.js` | `PM.openPauseMenu('verhaal', { sub: 'personages' })` | menu-verhaal-personages, p01b-menu-verhaal-personages | geen |
| Verhaal > Dagboek ("Tot nu toe" en dagboek) | `game/js/verhaaldagboek.js`, `game/js/pausemenu.js` | `PM.openPauseMenu('verhaal', { sub: 'dagboek' })` | menu-verhaal-dagboek | geen |
| Vraag "Nu al spelen?" bij een latere missie (`#gde-ahead`) | `game/js/todo.js`, `game/index.html` (inline CSS) | Verhaal > Opdrachten: een latere missie starten | geen | geen |
| Activiteiten (Te doen, met soortchips en detailpaneel) | `game/js/todoui.js` (`renderTodo`), `game/js/activitytodo.js`, `game/js/activityfilter.js` | `PM.openPauseMenu('todo')` | menu-todo, p01-menu-activiteiten | `menu2111_scenes.js: todo`, `voetbal_scenes.js: te-doen` |
| Loopbanen (kaarten per loopbaan en bijbaan; weergave Vakken) | `game/js/loopbaanui.js`, `game/js/carrieresfeer.js` | `PM.openPauseMenu('loopbaan')`; weergave: klik `[data-lb-weergave="vakken"]` | menu-loopbaan, p01-menu-loopbaan, p01b-menu-loopbaan-vakken, p06-loopbanen | `loopbaan_scenes.js: menu-loopbaan`, `menu-loopbaan-bezorg`, `menu-loopbaan-nul`, `menu-loopbaan-padel`; `menu_ronde3_scenes.js: loopbaan`, `loopbaan-leeg`, `loopbaan-nu-starten` |
| Loopbanen > Vrachtwagenchauffeur: Dienstkaart, Vrachtbeurs, Wagenpark, Konvooi | `game/js/vrachtui.js` (`zetTab`) | `(await import('/js/vrachtui.js')).zetTab('beurs')` (of `'park'`, `'konvooi'`), dan `PM.openPauseMenu('loopbaan')` | p19-dienstkaart, p19-beurs, p19-wagenpark, p19-konvooi | geen |
| Visboek (onder Loopbanen) | `game/js/visboekui.js` | `PM.openPauseMenu('visboek')` | geen | geen |
| Voetbal (onder Loopbanen): Overzicht, Selectie, Tactiek, Training, Kalender, Stand, Club | `game/js/voetbalcarriereui.js`, `game/js/ds-voetbal.css` | `PM.openPauseMenu('voetbal')` (vraagt een carrière: `(await import('/js/voetbalcarrierelive.js')).createNew(null, 'tammo', 0)`) | menu-voetbal | `voetbal_scenes.js: club-tab`, `club-manager`, `opstelling`, `trainers`; `club_ui_scenes.js: overzicht`, `selectie-seizoen`, `tactiek-433`, `transfers`, `stand-terp` |
| Kaart (grote kaart met doel zetten, zoeken, legenda) | `game/js/mapview.js`, `game/js/kaartactieui.js`, `game/js/mapstyle.js`, `game/js/mapicons.js`, `game/js/padmapnav.js`, `game/js/pausemenu.css` | M; `PM.openPauseMenu('map')` | menu-kaart, p01-kaart-pad | `menukaart_scenes.js: kaart-na`, `shots_scenes_overlays.js: kaart-*`, `uibugs_scenes.js: 1182-kaart`, `kaarticons_scenes.js: kaart-*` |
| Kaart: legenda en lagen (`#mv-legend`, schakelaars per categorie) | `game/js/mapview.js`, `game/js/mapfilters.js` | op de kaart: de legenda rechts (`.mv-grp-head`) | geen | `shots_scenes_r43.js: kaartlagen` |
| Kaart: plekkaart met actiebalk (Zet doel, Reis erheen, info) | `game/js/kaartactieui.js` (`actiesHtml`, `infoHtml`, `hierHtml`), `game/js/mapview.js` | klik op een plek op de kaart | geen | geen |
| Kaart: reiskeuze-popup (`.mv-reispop`) | `game/js/kaartactieui.js` (`reisPopupHtml`, `reisKaartHtml`), `game/js/reiskaart.js` | Reis erheen op de plekkaart | geen | geen |
| Kaart: uitleg bij de eerste keer (`.mv-help`) | `game/js/kaartactieui.js` (`uitlegHtml`), `game/js/mapview.js` (`vergeetKaartUitleg`) | eerste keer de kaart openen | geen | `menukaart_scenes.js: kaart-uitleg`; `scripts/ui/kaart_eerste_keer_shots.mjs` |
| Kaart: laag Te koop met perceelkaart | `game/js/bezitkaart.js`, `game/js/forsalecard.js`, `game/js/forsalemap.js`, `game/js/ds-bezit.css` | kaartlaag Te koop; beeldservice-actie `bezitKaart` | bezit-kaart-tekoop | `bezit_bewijs_scenes.js: p08-kaart-tekoop-kaart` |
| Kaart: bussen in de buurt (Live of Rooster) | `game/js/busmap.js`, `game/js/mapview.js` | kaart met de laag bussen | p12-kaart-bussen | geen |
| Kaart: pings van medespelers | `game/js/partnerhud.js`, `game/js/mapview.js` | `w.coopPingMarks = [...]` en de kaart openen | samen-ping-kaart | geen |
| Spullen (inventaris met plaatjes) | `game/js/spullen.js`, `game/js/pausemenu.css` | `PM.openPauseMenu('spullen')` | menu-spullen, p01-menu-spullen | `menu_ronde3_scenes.js: spullen`, `spullen-leeg`, `spullen-op-naam`, `spullen-voedsel` |
| Spullen: weggooien-vraag | `game/js/spullen.js` (`#sp-weg-t`) | in Spullen: Weggooien op een ding | geen | `menu_ronde3_scenes.js: spullen-weggooien-vraag` |
| Garage (eigen voertuigen, bezorgen, delen) | `game/js/garageui.js`, `game/js/ownedvehicles.js`, `game/js/pausemenu.css` | `PM.openPauseMenu('garage')` | menu-garage, p24-menu-garage | `shots_scenes.js: garage-overzicht`, `garage-focus-tweewieler`, `garage-touch`, `garagefotos` |
| Land en bedrijf > Overzicht | `game/js/bezitui.js`, `game/js/bezitoverzicht.js`, `game/js/ds-bezit.css`, `game/js/farm.css` | `PM.openPauseMenu('boerderij', { sub: 'overzicht' })` | bezit-menu-overzicht, bezit-overzicht-bezit, bezit-keten-menu | `shots_scenes_r39.js: bezit`, `bezit_bewijs_scenes.js: menu` |
| Land en bedrijf > Boerderij (Velden, Team, Machines, Erf en opslag, Kasboek) | `game/js/boerderijui.js`, `game/js/farm.css` | `PM.openPauseMenu('boerderij', { sub: 'boerderij' })` | bezit-menu-beheer, bezit-vee-menu | `uibugs_scenes.js: 1243-boerderij`, `boerderij_scenes.js: boerderij-menu-*`, `menu_ronde3_scenes.js: boerderij` |
| Land en bedrijf > Bedrijven | `game/js/bezitui.js` (`bedrijvenView`), `game/js/bezitbedrijven.js`, `game/js/ds-bezit.css` | `PM.openPauseMenu('boerderij', { sub: 'bedrijven' })` | bezit-menu-bedrijven, bezit-pand-menu | geen |
| Land en bedrijf > Te koop (lijst, vergelijking, vasthouden om te kopen) | `game/js/bezitui.js` (`tekoopView`), `game/js/bezitkoop.js`, `game/js/ds-bezit.css` | `PM.openPauseMenu('boerderij', { sub: 'tekoop' })` | bezit-menu-tekoop | geen |
| Land en bedrijf > Snackwagen | `game/js/snackui.js` | `PM.openPauseMenu('boerderij', { sub: 'snack' })` | p06-snack-feesten, menu-boerderij-snack | geen |
| Land en bedrijf > Club (stadion, tribunes, sponsors) | `game/js/clubui.js`, `game/js/ds-voetbal.css` | `PM.openPauseMenu('boerderij', { sub: 'club' })` (vraagt een carrière) | voetbal-menu-club | `club_ui_scenes.js: club-aandeel`, `club-sponsors`; `voetbal_scenes.js: bezit-club` |
| Veroverd (gebieden en wat meetelt) | `game/js/veroverdpanel.js`, `game/js/gebiedenui.js` | `PM.openPauseMenu('veroverd')` | menu-veroverd, p06-veroverd | geen |
| Prestaties | `game/js/achievementsui.js`, `game/js/achievements.js` | `PM.openPauseMenu('prestaties')` | menu-prestaties | `owner_review_scenes.js: prestaties` |
| Foto's (galerij en knop Fotomodus) | `game/js/fotomodusui.js` (`renderFotoPanel`), `game/js/menu.css` | `PM.openPauseMenu('fotos')` | menu-fotos | geen |
| Instellingen > Beeld | `game/js/pausemenu.js` (`settingsHtml`), `game/js/gfxprofile.js`, `game/js/settings.js` | `PM.openPauseMenu('settings', { sub: 'video' })` | menu-settings-video | `menu2111_scenes.js: instellingen` |
| Instellingen > Geluid & ondertitels (met zenderlijst en ondertitelvoorbeeld) | `game/js/pausemenu.js`, `game/js/settings.js`, `game/js/radio.js` | `PM.openPauseMenu('settings', { sub: 'sound' })` | geen | `owner_review_scenes.js: radio` |
| Instellingen > Spelregels | `game/js/pausemenu.js`, `game/js/settings.js` | `PM.openPauseMenu('settings', { sub: 'spel' })` | geen | geen |
| Instellingen > Moeilijkheid | `game/js/difficultypanel.js`, `game/js/difficulty.js`, `game/js/pausemenu.js` | `PM.openPauseMenu('settings', { sub: 'moeilijkheid' })` | geen | geen |
| Instellingen > Besturing | `game/js/pausemenu.js`, `game/js/settings.js` | `PM.openPauseMenu('settings', { sub: 'besturing' })` | p01-menu-instellingen-besturing | geen |
| Instellingen > Camera | `game/js/pausemenu.js` (`camNowHtml`) | `PM.openPauseMenu('settings', { sub: 'camera' })` | geen | geen |
| Instellingen > Interface | `game/js/pausemenu.js` | `PM.openPauseMenu('settings', { sub: 'display' })` | menu-settings-display | geen |
| Instellingen > Hints & uitleg | `game/js/pausemenu.js` (`hintsNowHtml`), `game/js/mapsignals.js` | `PM.openPauseMenu('settings', { sub: 'hints' })` | geen | geen |
| Instellingen > Toegankelijkheid (met proefvak kleuren, lijnen, schudden, tekst) | `game/js/pausemenu.js`, `game/js/a11y.js`, `game/js/a11y.css` | `PM.openPauseMenu('settings', { sub: 'a11y' })` | menu-settings-a11y | `uibugs_scenes.js: 1200-toegankelijkheid`, `owner_review_scenes.js: instellingen` |
| Instellingen > Samen spelen (naam en akkoord) | `game/js/onlineconsentui.js` (`mountOnlineInstelling`), `game/js/onlineconsent.css` | `PM.openPauseMenu('settings', { sub: 'online' })` | menu-settings-online | geen |
| Instellingen: vraag "Alles terug naar de standaard?" en Ongedaan maken | `game/js/pausemenu.js` (`data-reset-confirm`, `data-reset-undo`) | klik `[data-action="reset"]` onderaan Instellingen | geen | geen |
| Tekstlog (laatste uitleg en tips) | `game/js/hudcards.js` (`openCardLog`), `game/js/cardlog.js` | Instellingen > Hints & uitleg > Tekstlog (`[data-card-log]`); `(await import('/js/hudcards.js')).openCardLog()` | geen | geen |
| Besturing > Toetsenbord en muis (herbinden) | `game/js/pausemenu.js`, `game/js/controls.js`, `game/js/keycap.js`, `game/js/ds-keycap.css` | `PM.openPauseMenu('controls', { sub: 'toetsen' })` | menu-controls, p01-menu-besturing | `menu2111_scenes.js: besturing` |
| Besturing > Controller (knoppen indelen) | `game/js/pausemenu.js`, `game/js/gamepad.js`, `game/js/glyphs.js` | `PM.openPauseMenu('controls', { sub: 'knoppen' })` | geen | geen |
| Besturing > Toetsenoverzicht | `game/js/pausemenu.js` (`CONTROL_GROUPS`), `game/js/controls.js` | `PM.openPauseMenu('controls', { sub: 'overzicht' })` | geen | `uibugs_scenes.js: 1075-toetsenoverzicht`; `scripts/ui/toetsenbord_beeld.mjs` |
| Besturing > Aanraken | `game/js/pausemenu.js`, `game/js/touchui.js` | `PM.openPauseMenu('controls', { sub: 'aanraken' })` | geen | geen |
| Besturing > Hulp (uitleg en oefenronde) | `game/js/pausemenu.js` | `PM.openPauseMenu('controls', { sub: 'hulp' })` | geen | `uibugs_scenes.js: 1200-hulp` |
| Cheats (id `streken`; alleen in de rail als cheats aan staan) | `game/js/cheatsui.js`, `game/js/cheatsuilogic.js`, `game/js/cheats.js`, `game/js/cheatlist.js` | `PM.openPauseMenu('streken')` | menu-streken | `shots_scenes_r39.js: streken`, `shots_scenes_r43.js: streken2` |
| Over (nieuws, credits, versie, licenties, problemen) | `game/js/pausemenu.js` (`renderOverPanel`), `game/js/credits.js` | `PM.openPauseMenu('over')` | menu-over | geen |

### Instellingen: elke instelling per tabblad

Uit `settingsHtml()` in `game/js/pausemenu.js`; tussen haakjes de sleutel in `game/js/settings.js`.

- **Beeld** (`video`): Voorinstelling (knoppenrij), Resolutie (`resolution`), Automatische resolutie (`autoResolution`), Zuinige modus (`zuinig`), Schaduwen (`shadows`), Zichtafstand (`drawDistance`), Volledig scherm (alleen desktop), Helderheid (`brightness`), Wereldkleur (`worldColor`), Automatisch kiezen (knop), Prestatietest (knop), Diagnose (knop), waarschuwing videokaart; onder "Meer opties": Kwaliteit (`quality`). Zijpaneel: voorinstelling met verwachte fps.
- **Geluid & ondertitels** (`sound`): Hoofdvolume (`masterVolume`), Muziek (`musicVolume`), Effecten (`sfxVolume`), Stemmen (`voiceVolume`), Geluid in één keer uit, Radio aan of uit, zenderlijst; onder "Ondertitels": Ondertitels aan (`showSubtitles`), Grootte (`subtitleSize`), Donker vlak erachter (`subtitleBox`), Dichtheid van het vlak (`subtitleVlak`), Geluiden beschrijven (`soundCaptions`). Zijpaneel: ondertitelvoorbeeld.
- **Spelregels** (`spel`): Verkeersruzie (`ruzie`), Dronken effecten (`drunkFx`), Geweld en bloed tonen (`gore`), Schakelen (`shiftMode`), Snelheidsgevoel (`speedFeel`), Driften met hulp (`driftAssist`), Motor met hulp (`bikeAssist`), Live bussen (`liveBussen`), Live treinen (`liveTreinen`), Luchtverkeersleiding (`luchtverkeersleiding`), Start binnen (thuis) (`startBinnen`), Haperingen vastleggen (`haperlog`), Anoniem tellen (`webTelling`), Nieuwe versie melden (`updateControle`).
- **Moeilijkheid** (`moeilijkheid`): het niveau en de losse opties uit `game/js/difficultypanel.js` (`difficultyTabHtml`).
- **Besturing** (`besturing`): Muisgevoeligheid (`mouseSensitivity`), Omhoog en omlaag omkeren (`invertY`), Toetsen aanpassen (naar Besturing), Aangepast (teller met Terug naar standaard), Toetsenoverzicht, "Deze toetsen liggen vast", Controllerindeling (`padLayout`), Camera met de rechterstick (`padLookSensitivity`), Dode zone van de sticks (`padDeadzone`), Stuurcurve van de stick (`padSteerCurve`), Trillen (`rumble`), Sterkte van het trillen (`rumbleStrength`), Knoppen indelen, Controller testen, Aanraakbediening (`touchControls`), Stuurgevoeligheid (`steerSensitivity`), Toetshints in beeld (naar Hints), Hulp en oefenronde.
- **Camera** (`camera`): feiten van nu (stand, beeldhoek, richten), Eerste persoon (`firstPersoon`), Beeldhoek (`fov`), Camera-afstand (`cameraDistance`), Automatisch richten (`autoAim`), Camerawisselingen voetbal (`footballCameraCuts`), Filmische momenten (`cinematicMoments`), Terugkeerscène (`terugkeerScene`).
- **Interface** (`display`): HUD (`hudMode`: Bij behoefte, Altijd, Minimaal), Nieuws in beeld (`nieuwsInBeeld`), Minimap (`showMinimap`), Inzoomen op het kaartje (`minimapZoom`), Routelijn op de minimap (`minimapRoute`), Routepijlen bij afslagen (`routeArrows`), Minimap met noord boven (`minimapNorth`), Verkende gebieden op de kaart (`showFog`), Over GDE (knop).
- **Hints & uitleg** (`hints`): hintvoorbeeld, Toetshints (`showHints`), Hints tonen voor (`hintSource`), Uitleg voor nieuwe spelers (`onboardingTips`), Uitleg met iconen en animatie (`uitlegIconen`), Quicktime-events (`qteStand`), Leestijd van uitleg (`readingTime`), Meldingen (`notifyLevel`), Tekstlog (knop), Gemiste meldingen, Kaartsignalen (legenda), Uitleg opnieuw tonen (knop).
- **Toegankelijkheid** (`a11y`): Kleurenblind (`colorBlind`), Vormen bij kleur (`markerVormen`), Grootte interface (`uiScale`), Tekstgrootte (`textSize`), Contrast ondertitels (`subtitleContrast`), Minder beweging (`reduceMotion`), Schermschudden (`screenShake`), Rustig drukwerk (`rustigDrukwerk`), Instap- en uitstapanimatie (`stapAnimatie`), Flitsen beperken (`reduceFlash`), Schermnarratie (`screenNarration`), Tikken in plaats van ingedrukt houden (`tikStand`), Meer tijd (`helpTime`), Minder schade (`helpDamage`), Ruimere vliegpoorten (`helpGates`), Hulp aanbieden (`helpOffer`), Verplaatsen met de kaart (`mapShiftTeleport`).
- **Samen spelen** (`online`): naam, meedoen-schakelaar en akkoord onthouden, uit `game/js/onlineconsentui.js` (`onlineInstellingHtml`).

## 3. Telefoon (Pixie Vouw 11)

Opengeklapt is de telefoon het pauzemenu (Verhaal > Personages, `game/js/phone.js`); dichtgeklapt staat hij als kaart in de HUD (`game/js/phonefeed.js`). De appnamen komen uit `APP_NAAM` in `game/js/phoneapp.js`.

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Telefoonkaart: bericht (app Kletsmaar, `bericht`) | `game/js/phonefeed.js`, `game/js/phoneapp.js`, `game/js/phonefeed.css` | `(await import('/js/phonefeed.js')).notifyPhone(w, { from: 'Tammo', app: 'bericht', title: 'Tammo', text: '...', duration: 9 })` | geen | `ds_afronding_scenes.js: telefoon-bericht`, `menuoverig_scenes.js: telefoonkaart-bericht`, `kanalen_scenes.js: kanaal-telefoon-bericht` |
| Telefoonkaart: nieuws (app Kiekdoar, `sikkom`) | `game/js/phonefeed.js`, `game/js/phoneapp.js`, `game/js/phonefeed.css` | `notifyPhone(w, { from: 'Kiekdoar', app: 'sikkom', text: 'Kiekdoar: ...' })` | geen | `ds_afronding_scenes.js: telefoon-nieuws`, `nieuws_scenes.js: nieuws-telefoon-lang`, `nieuws-telefoon-kiezelweek` |
| Telefoonkaart: geld (app Knipbank, `geld`) | `game/js/phonefeed.js`, `game/js/phoneapp.js`, `game/js/phonefeed.css` | `notifyPhone(w, { from: 'Knipbank', app: 'geld', title: 'Knipbank', text: '...' })` | geen | `ds_afronding_scenes.js: telefoon-geld` |
| Telefoonkaart: Kiekdoar Live (`live`) | `game/js/phonefeed.js`, `game/js/phoneapp.js`, `game/js/storycontact.js` (`showLiveFrame`) | `notifyPhone(w, { app: 'live', ... })`; `(await import('/js/storycontact.js')).showLiveFrame(true)` | geen | geen |
| Inkomend gesprek (app Hoorndoar, `bel`) | `game/js/phonefeed.js` (`startCall`), `game/js/phonefeed.css` | `(await import('/js/phonefeed.js')).startCall(w, { from: 'Tessa', lines: [{ text: 'Moi!' }], live: false })` | geen | `ds_afronding_scenes.js: telefoon-gesprek`, `menuoverig_scenes.js: telefoonkaart-gesprek`, `kanalen_scenes.js: kanaal-telefoon-gesprek` |
| Verhaalcontact (Jelle, Durk en Douwe bellen of sturen beeld; `#sc-card`, `#sc-live`) | `game/js/storycontact.js` | `queueStoryContact(c)` vanuit `game/js/story.js` | geen | geen |
| Wachtrij voor telefoontjes in vrij spel | `game/js/freeplayphone.js` (alleen regels, geen eigen beeld) | vanzelf | geen | geen |
| Telefoon in het menu: Contacten en Berichten per personage | `game/js/phone.js` (`renderCharacterPhone`), `game/js/verhaalui.js` | `PM.openPauseMenu('verhaal', { sub: 'personages' })` en een personage kiezen | menu-verhaal-personages | geen |
| Appnamen zonder eigen kaartsoort: Klusjesbord (`missies`), Waarzit (`kaart`), Samenspul (`samen`) | `game/js/phoneapp.js` | afzender van een melding | geen | geen |

## 4. Winkels en keuzemenu's in de wereld (`#shop-menu`)

Alle winkels en ook de menu's van garage, station, taxi, bushalte, thuis en veilig huis gebruiken hetzelfde menu: `game/js/shopui.js` (`openShopMenu(w, spec)`) met `game/js/shopui.css`. Een winkel open je met `const S = await import('/js/shops.js'); S.openShopFromInterior(w, S.getShopsForRender().find((s) => s.type === 'wapens'))`.

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Winkelmenu (raamwerk: secties, detailbalk, koopknop, statuschips) | `game/js/shopui.js`, `game/js/shops.js`, `game/js/shopdata.js`, `game/js/shopui.css` | E bij de balie; `S.openShopFromInterior(w, winkel)` | geen | `ds3_schermen_scenes.js: winkel-*`, `ds_afronding_scenes.js: winkel`, `menuwinkel_scenes.js: winkel`, `shots_scenes_overlays.js: winkel-*`, `mobile_scenes.js: winkel` |
| Wapenwinkel (Pang & Zo, `wapens`) | `game/js/shops.js`, `game/js/shopdata.js`, `game/js/shopui.js` | `openShopFromInterior` met `type === 'wapens'` | geen | `ds3_schermen_scenes.js: winkel-*` (kiest op type) |
| Pandjeshuis (Pand & Poen, `pand`) | `game/js/shops.js`, `game/js/shopui.js` | type `pand` | geen | geen |
| Kledingwinkel, balie (Stoer & Stads, `kleding`) | `game/js/shops.js` (`openClothingCounter`), `game/js/clothingpanel.js`, `game/js/shopui.js` | `S.openClothingCounter(w, 'id', 'Kledingwinkel')` | winkel-kleding | `kledingpad_scenes.js` |
| Pashok | `game/js/shops.js` (`openFittingRoom`), `game/js/clothingpanel.js`, `game/js/clothingpreview.js` | `S.openFittingRoom(w, 'id', p.x, p.y)` | winkel-pashok | `owner_review_scenes.js: 16-pashokje` |
| Kapper (Knip & Kuif, `kapper`) | `game/js/shops.js` (`openHairCounter`), `game/js/clothinghair.js` | `S.openHairCounter(w, 'Kapsalon')` | winkel-kapper | geen |
| Tabak & loterij (Rook & Geluk, `tabak`) | `game/js/shops.js`, `game/js/shopui.js` | type `tabak` | geen | geen |
| Avondwinkel (Nait Duur, `super`) | `game/js/shops.js`, `game/js/shopui.js` | type `super` | geen | `ds3_schermen_scenes.js: winkel-*` |
| Snackbar (Frituur Vet & Lekker, `snack`) | `game/js/shops.js`, `game/js/shopui.js` | type `snack` | geen | geen |
| Fietsenwinkel (Trap & Toeter, `fietsen`) | `game/js/shops.js`, `game/js/shopui.js` | type `fietsen` | geen | `ds3_schermen_scenes.js: winkel-*` |
| Fietsenmaker (Spaak & Band, `fietsenmaker`) | `game/js/shops.js`, `game/js/shopui.js` | type `fietsenmaker` | geen | geen |
| Autodealer (Ome Harm Occasions, `auto`) | `game/js/shops.js`, `game/js/shopdata.js` (`VEHICLE_STOCK`), `game/js/shopui.js` | type `auto` | geen | `ds3_schermen_scenes.js: winkel-*` |
| Tuning: pimp-werkplaats (`#tune-menu`, tabbladen met [ en ]) | `game/js/tuningworkshopui.js`, `game/js/tuningui.css` | `(await import('/js/tuningworkshopui.js')).openTuningWorkshop(w, voertuig)`; beeldservice-actie `werkplaats` | tuning-werkplaats, tuning-builds | `owner_review_scenes.js: 17-tuning-showroom` |
| Botenverhuur & werf (Bootje Huren, `boot`) | `game/js/shops.js`, `game/js/shopui.js` | type `boot` | geen | geen |
| Spuiterij (Spuit & Klaar, `spuit`) | `game/js/shops.js`, `game/js/shopui.js` | type `spuit` | geen | geen |
| Woonwarenhuis (Bouwpakhuis, `eikea`) | `game/js/shops.js`, `game/js/woonwarenhuis.js`, `game/js/furniture.js` | type `eikea` | geen | `ds3_schermen_scenes.js: winkel-*` |
| Helikopterdealer (Rotor Roelf, `heli`) | `game/js/shops.js`, `game/js/shopui.js` | type `heli` | geen | geen |
| Jachtwinkel (Wildwissel, `jacht`) | `game/js/shops.js`, `game/js/shopui.js` | type `jacht` | geen | geen |
| Garagebox (Box 13, `garagebox`) | `game/js/shops.js`, `game/js/shopui.js` | type `garagebox` | geen | geen |
| Garagemenu (repareren, stallen) | `game/js/garages.js` (`garageMenu`), `game/js/shopui.js` | E bij een garage | geen | geen |
| Slaapmenu | `game/js/furniture.js` (`openSleepMenu`), `game/js/shopui.js` | `(await import('/js/furniture.js')).openSleepMenu(w, { sleep() {}, hours: 8 })` | winkel-slapen | geen |
| Thuis: liftpaneel en kledingkast | `game/js/home.js` (`liftMenu`, `wardrobeMenu`), `game/js/shopui.js` | E bij het paneel of de kast in de flat (`window.__home.enter()`) | geen | geen |
| Veilig huis: huismenu en kast | `game/js/safehuizen.js`, `game/js/shopui.js` | E in een veilig huis | geen | geen |
| Kaartautomaat op het station (bestemming kiezen, zelf rijden of meerijden) | `game/js/stationtravel.js` (`menuFor`), `game/js/shopui.js` | E bij de automaat | geen | geen |
| Taxistandplaats: bestemmingen | `game/js/taxirank.js`, `game/js/fasttravel.js`, `game/js/fasttravellive.js`, `game/js/shopui.js` | E bij een standplaats | geen | geen |
| Bushalte: bestemmingen | `game/js/bushalte.js`, `game/js/fasttravel.js`, `game/js/fasttravellive.js`, `game/js/shopui.js` | E bij een halte | geen | geen |
| Dorpsuitje: keuzemenu's | `game/js/dorpsuitjes.js`, `game/js/shopui.js` | E bij een dorpsuitje | geen | geen |
| Beleidswinkel (subsidies per speler) | `game/js/beleidswinkel.js` | in het menu van het gemeentehuis | geen | geen |

## 5. Samen spelen: overlays in het spel

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Spelerslijst-overlay (`#coop-spelers`, Tab ingedrukt) | `game/js/coopspelersui.js` (`updateSpelersOverlay`), `game/js/samenspelen.css` | Tab in een sessie; `w.input.isDown` voor `'tab'` waar maken en `updateSpelersOverlay(w)` | geen | `ds3_schermen_scenes.js: samen-tab`, `spelers_scenes.js: tab-lijst` |
| Meedoen?-vraag (J of N, `.cp-meedoen`) | `game/js/coophud.js` (`updateMeedoenChip`), `game/js/coopmeedoen.js`, `game/js/samenspelen.css` | `w.coopUitnodiging = (await import('/js/coopmeedoen.js')).maakUitnodiging({ k: 'meedoen', label: 'de kartbaan', sec: 20 }); (await import('/js/coophud.js')).updatePartnerChip(w)` | geen | `ds3_schermen_scenes.js: samen-vraag` |
| Stemkaart: speler verwijderen (kickstem) | `game/js/coophud.js` (`updateStemKaart`), `game/js/samenspelen.css` | `w.coopStem = { id: 1, soort: 'kick', tekst: '...', rest: 10 }` | kickstem-kaart | geen |
| Stemkaart "Samen kiezen": slapen, tijd, laden, cheats, stoppen | `game/js/coophud.js` (`updateStemKaart`), `game/js/coopgroep.js`, `game/js/samenspelen.css` | `w.coopStem = { id: 2, tekst: 'Slapen tot de ochtend?', rest: 10 }` | geen | geen |
| Stemming bij een verhaalkeuze | `game/js/stagechoice.js` (`stemStap`, via `world.coopKeuzeBegin`), `game/js/choicepanel.js`, `game/js/coophud.js` | een `choice`-stap van een missie in een sessie | geen | geen |
| Wachtkaart (wachten op de anderen) | `game/js/coophud.js` (`updateWachtKaart`) | vanzelf in een sessie | geen | geen |
| Beloningskaart na een gezamenlijke activiteit | `game/js/coophud.js` (`toonBeloningKaart`), `game/js/samenbeloning.js` | `(await import('/js/coophud.js')).toonBeloningKaart(gegevens)` | geen | geen |
| Hervatkaart (het spel gaat zo verder) | `game/js/coophud.js` (`toonHervatKaart`) | `toonHervatKaart({ seconden: 5, naam: 'Tessa' })` | geen | geen |
| Overlay wachten, wegvallen, spel overdragen | `game/js/coopoverlay.js` (`mountOverlay`), `game/js/menu.css` | `(await import('/js/coopoverlay.js')).mountOverlay({ title, text, buttons })` | geen | geen |
| Vraag bij het overdragen van het spel (hostwissel, J of N) | `game/js/multiplayerhostwisselui.js`, `game/js/coophostwisselnet.js` | `w.coopWisselUi` gevuld door het net | geen | geen |
| Wiel met snelle zinnen, emotes en doel delen (`#coop-wiel`) | `game/js/multiplayerphrasesradial.js`, `game/js/multiplayerphrases.js` | T in een sessie (controller: X) | geen | geen |
| Naamlabel boven een medespeler | `game/js/avatarlabel3d.js`, `game/js/coopfigures3d.js` | vanzelf bij een medespeler in beeld | geen | geen |
| Roepjes (pings) in de wereld | `game/js/cooppings3d.js`, `game/js/partnerhud.js` | `w.coopPingMarks = [...]` | samen-ping-wereld | geen |
| Meekijken met de scène van de host (`#coop-scene`) | `game/js/coopscene.js` | vanzelf als gast | geen | geen |
| Fade bij binnenkomen of vertrekken van een speler | `game/js/coophud.js` (`fadeFlash`) | vanzelf | geen | geen |
| Hints voor Samen spelen (startregel in de wachtkamer, `#coop-starthint`) | `game/js/contexthints.js` (`updateSamenHints`), `game/js/lobbyui.js` | vanzelf | geen | geen |

## 6. Verhaal, missies en cutscenes

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Missie-intro: titelkaart (`#cine .cine-card`, kicker en titel) | `game/js/cinematics.js` (`playCinematic`, `playMissionIntro`), `game/js/hud_panel.css` | beeldservice-veld `intro`; start van een missie | cutscene-intro, m01-intro | `overig_scenes.js: cinekaart`, `overlays2_scenes.js: titel` |
| Cutscene: letterbox en ondertitel met spreker (`.cine-speaker`, `.cine-line`) | `game/js/cinematics.js`, `game/js/cinesub.js`, `game/js/subtitleui.js`, `game/js/subtitle.css`, `game/js/hud_panel.css` | een cutscene; beeldservice `soort: 'cutscene'` of `'regiescene'` | scene-n1, scene-n3-soep, scene-d2, scene-h1-vismarkt, scene-f5, regie-u1-n1 (en de andere `scene-*` en `regie-*`) | `overig_scenes.js: cutscene-ondertitel`, `mensen_ingame_scenes.js: film-a` |
| Cutscene: naam en chip (`.cine-name`, `.cine-chip`) | `game/js/cinematics.js` (`setNameCard`), `game/js/hud_panel.css` | in een cutscene | geen | `overig_scenes.js: cinekaart` |
| Cutscene: overslaan-ring (`.cine-skip`, `.cine-skip-ring`) | `game/js/cinematics.js`, `game/js/hud_panel.css`, `game/js/ds-keycap.css` | Spatie vasthouden in een cutscene | p01-skip-ring | geen |
| Cutscene: grote filmtitel met logo (`.cine-big`) | `game/js/cinematics.js`, `game/js/logo.js`, `game/index.html` (inline CSS) | opening | opening-trailer | geen |
| Cutscene: belkaart (`.cine-call`) | `game/js/cinematics.js` (`setCallCard`) | `(await import('/js/cinematics.js')).setCallCard('Jelle', 'belt')` | geen | geen |
| Keuzes in een gesprek of cutscene (keuzepaneel bovenin) | `game/js/choicepanel.js`, `game/js/stagechoice.js`, `game/js/stagetiming.js` | `const c = (await import('/js/choicepanel.js')).createChoicePanel(); c.set({ kicker, text, options }); c.show()` | geen | `overig_scenes.js: keuzepaneel` |
| Gesprek met Beppe (dialoog met keuzes) | `game/js/beppe_gesprek.js` (`openDialogue`), `game/js/choicepanel.js` | `openDialogue(w, script)` | geen | geen |
| Naamkaart van een personage (`#name-card`) | `game/js/namecard.js`, `game/js/a11y.css` | `(await import('/js/namecard.js')).showNameCard('tessa', { force: true })` | geen | `overig_scenes.js: naamkaart`, `sightings_scenes.js: naamkaart`, `owner_review_scenes.js: 04-naamkaart` |
| Wijkmelding bij een nieuwe wijk (tekst bovenin, dezelfde vorm als de ontdekmelding; geen film meer) | `game/js/cinematics.js` (`showWijkCard`), `game/js/sightingnotice.js` | `(await import('/js/cinematics.js')).showWijkCard(w, { name: 'Oostergast' })` | geen | `overlays2_scenes.js: titel-banner` |
| Eindkaart missie geslaagd (cijfertegels, beloning) | `game/js/cinematics.js` (`showBanner`), `game/js/bigmoment.js`, `game/js/endcardimpact.js`, `game/js/bigmoment.css`, `game/js/endcardimpact.css` | `(await import('/js/cinematics.js')).showBanner({ kind: 'pass', title, reason, reward, stats })` | p07-eindkaart-missie, p07b-eindkaart-missie, p07-800-eindkaart-missie, p07-1080-eindkaart-missie, p07-4k-eindkaart-missie | `kanalen_scenes.js: banner`, `shots_scenes_overlays.js: resultaat` |
| Eindkaart missie mislukt (Opnieuw proberen) | `game/js/cinematics.js` (`showBanner`), `game/js/bigmoment.js`, `game/js/bigmoment.css` | `showBanner({ kind: 'fail', title, reason, stats })` | p07-eindkaart-mislukt, p07b-eindkaart-mislukt, p07-800-eindkaart-mislukt, p07-1080-eindkaart-mislukt, p07-4k-eindkaart-mislukt | `shots_scenes_overlays.js: kaart-mislukt`, `beeldbugs_scenes.js: mislukt-met-beloning` |
| Dienstkaart (einde van een bijbaan) | `game/js/cinematics.js` (`showBanner`, met de optie dienst), `game/js/bigmoment.js` (`dienstRegel`) | `showBanner({ kind: 'pass', dienst: true, title: 'DIENST VOORBIJ', reason, reward })` | p07-dienstkaart, p07-800-dienstkaart, p07-1080-dienstkaart, p07-4k-dienstkaart | geen |
| Big moment: activiteit gehaald (band) | `game/js/bigmoment.js` (`showBigMoment`, `momentVanBanner`), `game/js/bigmoment.css` | `const BM = await import('/js/bigmoment.js'); BM.showBigMoment({ ...BM.momentVanBanner({ kind: 'pass', title: 'Kartbaan', reason: 'Eerste plek', reward: 120 }), eigen: true })` | geen | `ds3_schermen_scenes.js: moment-gehaald` |
| Big moment: Opgepakt (stempel met bon) | `game/js/bigmoment.js` (`momentVanOpgepakt`), `game/js/spelstatus.js`, `game/js/bigmoment.css` | `BM.showBigMoment(BM.momentVanOpgepakt({ busted: true, geld: 250, money: 1000, wanted: 2 }))` | geen | geen |
| Big moment: Buiten westen (ziekenhuisrekening) | `game/js/bigmoment.js` (`momentVanOpgepakt`, zonder busted), `game/js/bigmoment.css` | `BM.showBigMoment(BM.momentVanOpgepakt({ busted: false, geld: 150, money: 1000 }))` | geen | geen |
| Big moment: nieuw gebied | `game/js/bigmoment.js` (`momentVanGebied`) | `BM.showBigMoment(BM.momentVanGebied('Hogeland'))` | geen | geen |
| Big moment: gezocht-niveau omhoog | `game/js/bigmoment.js` (`momentVanWanted`) | `BM.showBigMoment(BM.momentVanWanted(1, 3))` | geen | geen |
| Big moment: mijlpaal (hoofdstuk klaar) | `game/js/bigmoment.js` (soort `mijlpaal`), `game/js/chaptermilestones.js` | `BM.showBigMoment({ soort: 'mijlpaal', titel: '...' })` | geen | geen |
| Respawnrit naar ziekenhuis of politiebureau (fade `#respawn-fade` en korte scène) | `game/js/respawn.js` (`startRespawnScene`, `respawnFade`) | na Opgepakt of Buiten westen | geen | geen |
| Recapkaart "Waar waren we?" (`#recapkaart`) | `game/js/recapcardrun.js`, `game/js/recapcard.js` | `(await import('/js/recapcardrun.js')).toonRecapNu(w)` | geen | geen |
| Loopbaankeuzekaart | `game/js/career_choice_ui.js`, `game/js/career_choice.js`, `game/js/career_choice_data.js` | `(await import('/js/career_choice_ui.js')).showCareerChoiceCard(moment)` | geen | geen |
| Reiskeuze bij een reisstap (meerijden, zelf, overslaan) | `game/js/reispanel.js` (`askTravel`), `game/js/reisview.js` | `(await import('/js/reispanel.js')).askTravel(beat)` | geen | geen |
| Regelkaart per missiestap (doel en regels als widgets) | `game/js/regelkaart.js`, `game/js/uitlegkaarten.js`, `game/js/regelwidget.js`, `game/js/regelwidget.css` | vanzelf bij een stap met `kaart` | geen | geen |
| Knop "Sla deze missie over" (`#story-skip`) en vastgelopen-melding (`#story-stuck`) | `game/js/story.js`, `game/js/hud_panel.css` | na herhaald mislukken | geen | `overig_scenes.js: verhaal-overslaan` |
| Hulpaanbod na twee keer mislukken (`#hulpaanbod`) | `game/js/assistlive.js` (`maybeOfferHelp`), `game/index.html` (inline CSS) | `(await import('/js/assistlive.js')).maybeOfferHelp(w, 'stap-id', 2)` | geen | geen |
| Aftiteling (naamkaarten over de stad, cijfers, slotscène) | `game/js/story.js` (`CREDITS`, `playCredits`; niet geëxporteerd), `game/js/ending.js`, `game/js/creditsstats.js`, `game/js/credits.js` | alleen via het verhaal: na de epiloog (`aftitelingDue`) | geen | geen |
| Fotomodus (`#foto-ui`: vrije camera, filter, tijd en weer) | `game/js/fotomodusui.js`, `game/js/fotomodus.js`, `game/js/menu.css` | F8; `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F8', code: 'F8', bubbles: true }))` | geen | geen |
| Snelladen-vraag (F5 en dan F9) | `game/js/savegame.js`, `game/js/loadlogic.js` | F5, daarna F9 | p01b-snelladen-vraag | geen |
| Heist: zekeringkast, slot en kluisdraai (panelen) | `game/js/heistui.js` (`fusePanel`, `lockPanel`, `crackPanel`), `game/js/heist.css` | `const H = await import('/js/heistui.js'); H.fusePanel({ center: 0.55, width: 0.2, x: 0.3, hits: 1 }, 3)`; `H.lockPanel({ pins: [{ y: 0.2 }, { y: 0.5 }], cur: 1, zone: 0.18 })` | geen | `overig_scenes.js: heist-zekering`, `heist-slot` |
| Heist: bouwtekening en plan (`showPlan`) | `game/js/heistui.js`, `game/js/heist.js`, `game/js/heistrollen.js`, `game/js/heist.css` | `H.showPlan(data)` | geen | geen |
| Heist: briefje, rolchip, alarm, overslaan-chip | `game/js/heistui.js` (`showNote`, `roleChip`, `setAlarmUi`, `skipChip`), `game/js/heist.css` | `H.showNote('Iemand was ze voor.')` | geen | `overig_scenes.js: heist-briefje`, `heist-chips` |
| Heist: gezien-meter (oog) | `game/js/heistui.js` (`gezienMeter`), `game/js/heist.css` | `H.gezienMeter(0.75)` | heist-gezien-meter | geen |
| Inbraak: lockpickbalk (`#inbraak-pick`) | `game/js/inbraak.js` (`toonPick`), `game/js/inbraak.css` | `(await import('/js/inbraak.js')).toonPick({ pos: 0.46, zone: [0.4, 0.52], pen: 1, pennen: 3 })` | p07-inbraak-lockpick | geen |
| Inbraak: deurprompt en bewoner | `game/js/inbraak.js` (`inbraakPrompt`), `game/js/prompts.js` | bij een woning op slot | p07-inbraak-deurprompt, p07-inbraak-bewoner, p07-inbraak-neer | geen |
| Bakronde (Oma's recept, `#bakeround`) | `game/js/bakeround.js` (`showBake`), `game/js/regelwidget.css` | `showBake(createBake(...))` in M25 en M26 | geen | geen |
| Stuntavond: opdracht, scorepaneel en punten | `game/js/stunthud.js`, `game/js/stuntavond.js`, `game/js/regelwidget.css` | `(await import('/js/stunthud.js')).showStuntHud(1500, [], {})` | geen | `overig_scenes.js: stunthud`, `stuntavond_scenes.js: stunt-hud`, `stunt-punten`, `stunt-uitleg` |
| Duivenmodus: HUD en spotgids (`#pigeon-hud`, `#pigeon-guide`) | `game/js/pigeonmode.js`, `game/js/pigeonguide.js`, `game/js/pigeonhints.js` | `(await import('/js/pigeonmode.js')).startPigeonMode(w)` | duif-toetsen | `overig_scenes.js: duivenmodus`, `shots_scenes_overlays.js: duif`, `sightings_scenes.js: duif`, `mobile_scenes.js: duif` |
| Postgame: paneel van de duels met Jelle (`#pg-panel`) | `game/js/postgame.js` | `window.__postgame.unlock()` en naar de plek | geen | geen |

## 7. Reizen en voertuigschermen

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Ritoverlay bij meerijden (taxi, trein, bus): bord, voortgang, overslaan | `game/js/reisrit.js`, `game/js/reisrit3d.js` | `(await import('/js/reisrit.js')).startMeerijden(w, { id: 'taxi', etaS: 20, price: 0, label: 'Taxi naar Station', lines: [], stops: [] }, { x: p.x + 60, y: p.y + 60, name: 'Station' })` | geen | `overig_scenes.js: rit-*` |
| Bord tijdens het meerijden als passagier (`#train-ride-board`) | `game/js/trainrideboard.js`, `game/js/stationtravel.js` | "Als passagier meegaan" bij de kaartautomaat | geen | geen |
| Fade van de treinreis (`#train-fade`) | `game/js/stationtravel.js` | bij vertrek en aankomst | geen | geen |
| Vertrekbord met tijdlijn op het perron | `game/js/departuretimelineui.js`, `game/js/departuretimeline.js`, `game/js/stationlife.js` | op een perron staan | p12-vertrekbord | `spoor_scenes.js` |
| Treincabine: cabinebord, uitleg en eindstand | `game/js/treincabine.js` (`createCabHud`), `game/js/machinist.js`, `game/js/gastcabine.js` | `const T = await import('/js/treincabine.js'); const h = T.createCabHud(); h.show(); h.set({...})`; eindstand `h.result({...})` | p12-gast-cabine, p12-gast-meerijden | `overig_scenes.js: treincabine`, `treincabine-eind` |
| Busbediening: deuren, knielen, halteknop, prognose | `game/js/busbestuurhud.js`, `game/js/busbestuur.js`, `game/js/busboard.js`, `game/js/busboard3d.js`, `game/js/cockpit.js` | in een bus als chauffeur (O, K) | geen | `shots_scenes_overlays.js: bus-hud`, `shots_scenes_r39.js: bus2`, `shots_scenes_r43.js: bus3` |
| Vliegtuig: instrumentenpaneel (hoogte, snelheid, kompas, horizon, gas, kleppen, wielen, wind) | `game/js/instrumenten.js` (`maakPaneel`), `game/js/cockpit.js` | in een vliegtuig; `(await import('/js/instrumenten.js')).maakPaneel()` | geen | geen |
| Helikopter: opdracht-HUD en hulpregel (`#heli-hud`) | `game/js/helirun.js`, `game/js/heliflight.js` | `startHeliRun` bij een helispot | geen | `mobile_scenes.js: heli` |
| Luchtvaartuig: schade-silhouet per zone | `game/js/aircrafthud.js`, `game/js/aircraftdamage.js` | in een heli of vliegtuig | geen | geen |
| Luchtvaartuig: lampjes van de verlichting (`.hud-airlight`) | `game/js/aircraftlightctl.js`, `game/js/aircraftlights.js` | L in een heli of vliegtuig | geen | geen |
| Vliegschool: lesmenu en uitslag | `game/js/vliegschool.js`, `game/js/vliegschoolrules.js`, `game/js/minigamekit.js` | bij de vliegschool | geen | `shots_scenes_s6.js: vliegschool`, `vs-menu`, `vq-na-finish` |
| Ballonrit: HUD-regel (`#balloon-hud`) | `game/js/balloonride3d.js`, `game/js/balloonride.js` | tijdens een ballonrit | geen | geen |
| Zeilen: windwijzer (`#windwijzer`) | `game/js/zeilvaren.js` | in een zeilboot | geen | `shots_scenes_s16.js: wind`, `wind-zeilen-1` |
| Roeien: ritmecoach | `game/js/roeicoach.js` | in een roeiboot | geen | `shots_scenes_s16.js: roeien`, `roeien-ritme` |
| Boerderijmachine: HUD-strook (`#bd-hud`) | `game/js/farmhud.js`, `game/js/farm.css` | in een machine van je boerderij | geen | `bietenoogst_scenes.js: bieten-rooien` |
| Eerste persoon in een voertuig (dashboard, handen aan het stuur) | `game/js/firstperson.js`, `game/js/firstpersonhands.js`, `game/js/carinterior.js`, `game/js/autointerieur.js` | C (in de browser G) | ik-stuur, fp-wendbus, fp-laadbak, fp-klusbus, fp-taxi, fp-midibus, fp-stormvogel, fp-omafiets, fp-landjonker | `mensen_ingame_scenes.js: auto-binnen` |
| Duiken: onderwaterwaas en bellen | `game/js/divefx3d.js` | onder water zwemmen | duik-lauwersmeer-onder, duik-wadden-onder, duik-eems-onder, duik-kanaal-onder, duik-haven-onder, zwembad-onder | geen |
| Wrakduik: korte scène met vondst | `game/js/wrakduikenlive.js`, `game/js/wrakduiken.js` | bij een wrakduikplek | geen | geen |
| Jachtgeweer: vizierbeeld | `game/js/scopeaim.js`, `game/js/combat.js` | richten met het jachtgeweer | geen | `scripts/ui/jacht.page.js` |

## 8. Bijbanen, activiteiten en minigames

Gedeelde onderdelen:

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Startkaart van een activiteit (doel, medailles, beloning, samen-status, record) | `game/js/startkaart.js`, `game/js/activitykit.js` | `(await import('/js/startkaart.js')).toonStartkaart(w, 'kartbaan')` | geen | `ds3_schermen_scenes.js: startkaart`, `mobile_scenes.js: startkaart`, `startkaart-hengelen` |
| Minigamebord (`.mg-*`: rij, cellen, meter, flits, hulpregel, standtabel) | `game/js/minigamekit.js` (`createBoard`, `standTabel`), `game/js/ds-components.css` | `const K = await import('/js/minigamekit.js'); const b = K.createBoard('discgolf'); b.set({ row, cells, meter, help }); b.show()` | geen | `overig_scenes.js: bord-discgolf`, `bord-stand`; `ds3_schermen_scenes.js: bord-*`; `overlays2_scenes.js: mg-*` |
| Stopvenster van een minigame (`.mg-stopask`) | `game/js/minigamekit.js` (`stopPressed`) | Esc met een bord open; `K.stopPressed({ wasPressed: (k) => k === 'escape', consume() {} })` | geen | `overig_scenes.js: stopvenster`, `ds3_schermen_scenes.js: bord-stop`, `ds_afronding_scenes.js: bord-stopvenster` |
| Sim-HUD-strook (`#sh-hud`: stappen, meter, cijfers, "wat nu") | `game/js/simhud.js`, `game/js/sim.css` | `simHudTik(model)` vanuit de activiteit | geen | geen |
| Uitjekaart (`#uitje-paneel`) | `game/js/uitjepaneel.js` | `(await import('/js/uitjepaneel.js')).toonUitje(w, 'hoogvlieger', { titel, regel, hint, secs: 8 })` | geen | `overig_scenes.js: uitjekaart` |
| Bijbaan: doelkaart met regelmeters | `game/js/hud_panel.js` (`updateJobRegels`), `game/js/jobregels.js`, `game/js/regelwidget.js`, `game/js/regelwidget.css` | `w.sideJob` vullen (`active`, `label`, `progress`, `goal`, `regels`) | bijbaan-bieten, bijbaan-vracht | geen |
| Uitslag kermis | `game/js/kermis_uitslag.js`, `game/js/kermis.js` | na de botsauto's | geen | geen |

Bijbanen (`SIDE_JOBS` in `game/js/sidejobs.js`). Elke bijbaan gebruikt de doelkaart en eindigt met de dienstkaart (`p07-dienstkaart`); de kolom HUD noemt wat er nog bij komt.

| Naam (id) | Bron | Eigen bord of HUD | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Hap & Rap bezorger (`bezorger`) | `game/js/sidejob_bezorger.js` | sim-HUD-strook | geen | `loopbaan_scenes.js: menu-loopbaan-bezorg` (menu) |
| Hap & Rap nachtbezorger (`nachtbezorger`) | `game/js/sidejob_nightdelivery.js` | doelkaart | geen | geen |
| Snackwagen, achter het luik (`snackwagen`) | `game/js/sidejob_fryer.js` | keuzepaneel | geen | geen |
| Krantenwijk (`krantenwijk`) | `game/js/sidejob_krantenwijk.js` | sim-HUD-strook | geen | geen |
| Grunn Taxi (`taxi`) | `game/js/sidejob_taxi.js` | sim-HUD-strook | geen | `shots_scenes_s9.js: reklametaxi` (voertuig) |
| Stadsbus lijn 3 (`bus`) | `game/js/sidejob_bus.js`, `game/js/busbestuurhud.js` | sim-HUD-strook, busbediening | geen | `shots_scenes_overlays.js: bus` |
| Rondvaartgids (`rondvaart`) | `game/js/sidejob_rondvaart.js` | sim-HUD-strook, ondertitel | geen | geen |
| Ontspannen rondvaart (`rondvaarttour`) | `game/js/sidejob_rondvaarttour.js` | doelkaart, ondertitel | geen | geen |
| Fietsdepot-handhaver (`fietsdepot`) | `game/js/sidejob_fietsdepot.js` | doelkaart | geen | geen |
| KEI-week verhuizer (`verhuizing`) | `game/js/sidejob_verhuizing.js` | doelkaart | geen | geen |
| BOA voor een dag (`boa`) | `game/js/sidejob_boa.js`, `game/js/casework.js` | keuzepaneel | geen | `overig_scenes.js: keuzepaneel` (los paneel) |
| Dossier naar de rechtbank (`rechtbank`) | `game/js/sidejob_rechtbank.js` | keuzepaneel | geen | geen |
| Cabaret in de Stadsschouwburg (`cabaret`) | `game/js/sidejob_cabaret.js` | keuzepaneel | geen | geen |
| Hunze Vrachtvervoer (`vracht`) | `game/js/sidejob_vracht.js`, `game/js/vrachtui.js` | doelkaart met vier stappen en ladingmeter | bijbaan-vracht, p19-truck-op-weg, p19-overmaats | geen |
| Het Loket, StudieStaat-balie, Borrel bij Vigilantia en de andere vraagklussen (`loket`, `studiestaat`, `vigilantia`, `promotie`, `kamerkoning`, `wolkenhal`, `helix`, `niemeyer`, `bernard`, `energielabel`) | `game/js/sidejob_keuze.js` | keuzepaneel | geen | geen |
| De rit naar Tjalke (`tjalke`) | `game/js/sidejob_tjalke.js` | doelkaart | geen | geen |
| Noorderspoor streekbus (`lijn`) | `game/js/sidejob_lijn.js` | doelkaart | geen | geen |
| Bijbaantjes uit de regels (`BIJBAAN_JOBS`) | `game/js/sidejob_bijbaan.js`, `game/js/bijbaanregels.js` | sim-HUD-strook | geen | geen |
| Veerdienst (`veerdienst`) | `game/js/sidejob_veer.js` | sim-HUD-strook | geen | geen |
| Zeeschip Lauwersoog en Eemshaven | `game/js/sidejob_zeeschip.js`, `game/js/zeeschipvaart.js` | doelkaart | geen | `werf_scenes.js: zee` (schip) |
| Binnenvaartschip De Drie Zusters (`binnenvaart`) | `game/js/sidejob_binnenvaart.js`, `game/js/binnenvaartrules.js` | doelkaart | geen | geen |
| Strandpost, kermisdraai en brugdienst (`PANEEL_JOBS`) | `game/js/sidejob_paneel.js` | keuzepaneel (tekstpaneel) | geen | geen |
| Zijmissies in de stad (`STAD_JOBS`) | `game/js/sidejob_stad.js` | keuzepaneel | geen | geen |
| Vismarktkoerier, studentenfeest, boerenmarktkraam, toeristengids (`PACK_SIDE_JOBS`) | `game/js/sidejob_pack.js`, `game/js/sidejobpack_rules.js` | keuzepaneel | geen | geen |
| Hooien, melken, fruit plukken (`FARM_CHORE_JOBS`) | `game/js/sidejob_farmchores.js`, `game/js/sidejobfarm_rules.js` | keuzepaneel | geen | geen |
| Bietenoogst, loonwerk (`bietenoogst`) | `game/js/sidejob_bieten.js` | doelkaart met rooisnelheid-meter | bijbaan-bieten | `bietenoogst_scenes.js: bieten-start`, `bieten-rooien`, `bieten-gerooid`, `bieten-klaar` |
| Eigen boerderij (`boerderij`) | `game/js/sidejob_boerderij.js`, `game/js/farmhud.js` | boerderij-HUD-strook | geen | `boerderij_scenes.js: boerderij-groeit`, `boerderij-klaar` |
| Overlast bij de snackbar (`snackoverlast`) | `game/js/sidejob_snackbar.js` | keuzepaneel | geen | geen |
| Machinist (treindienst) | `game/js/machinist.js`, `game/js/treincabine.js` | treincabinebord, minigamebord `machinist` | p12-gast-cabine | `overig_scenes.js: treincabine` |

Activiteiten en minigames (startkaart-id's uit `STARTKAART` in `game/js/startkaart.js`, de borden uit `createBoard('...')`).

| Naam (id) | Bron | Eigen bord of HUD | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Carbid schieten (`carbid`) | `game/js/carbid.js` | minigamebord `carbid`, startkaart | geen | geen |
| Kermis, botsauto's (`kermis`) | `game/js/kermis.js`, `game/js/botsautowedstrijd.js`, `game/js/kermis_uitslag.js` | sim-HUD-strook, uitslag | samen-botsauto-gast | geen |
| Reuzenrad Hoogvlieger (`hoogvlieger`) | `game/js/reuzenrad.js` | sim-HUD-strook, uitjekaart | geen | `overig_scenes.js: uitjekaart` |
| Geheimen (`geheimen`) | `game/js/geheimen.js` | meldingen | geen | geen |
| Driftzone (`drift`) | `game/js/driftzone.js` | chip `#drift-chip`, startkaart | geen | geen |
| Discgolf (`discgolf`) | `game/js/discgolf.js` | minigamebord `discgolf`, sim-HUD-strook | geen | `overig_scenes.js: bord-discgolf`, `ds3_schermen_scenes.js: bord-*` |
| Pitch & putt (`pitchputt`) | `game/js/pitchputt.js`, `game/js/golfhud.js`, `game/js/golfbeurt.js` | minigamebord `pitchputt`, golf-HUD met scorebord | geen | `werf_scenes.js: golf` |
| Penaltyserie Euroborg (`penalty`) | `game/js/penalty.js` | minigamebord `penalty`, sim-HUD-strook | geen | geen |
| Voetbal Euroborg (`voetbal`): aftrap, scorebord, doelpuntbanner, tv-uitzending, uitslag | `game/js/voetbal.js`, `game/js/footballhud.js`, `game/js/footballkickoffui.js`, `game/js/ds-voetbal.css`, `game/js/voetbaltv.css`, `game/js/footballkickoff.css` | minigamebord `voetbal`, score-overlay | geen | `voetbal_qa_scenes.js: 2-doelpunt-banner`, `4-uitslag`, `5-opstelling`, `5-replay`; `owner_review_scenes.js: 18-voetbal-uitzending`; `voetbal_scenes.js: spel` |
| Voetbaltraining | `game/js/voetbaltrainingrun.js` | minigamebord | geen | `voetbal_qa_scenes.js: 1-trainingsmenu`, `2-oefening`; `voetbal_scenes.js: oefening` |
| Skatepark (`skatepark`) | `game/js/skatepark.js`, `game/js/skatetricks.js` | minigamebord `skatepark`, trucbord | geen | geen |
| Fietsronde in het skatepark (`skatefiets`) | `game/js/skatefiets.js`, `game/js/skatebikehud.js` | sim-HUD-strook | geen | `shots_scenes_s6.js: fietstrucs` |
| Karten in Ulrum (`kartbaan`) | `game/js/kartbaan.js` | minigamebord `kartbaan` met standtabel | geen | `ds3_schermen_scenes.js: bord-*`, `startkaart` |
| Ringrace (`ringrace`) | `game/js/ringrace.js` | minigamebord `ringrace` | geen | geen |
| Zwembad (`zwembad`) | `game/js/zwembad.js`, `game/js/zwemstatus.js` | sim-HUD-strook (duikbalk, tijd, baan) | geen | geen |
| Klimtoren Zernike (`klimtoren`) | `game/js/klimtoren.js` | minigamebord `klimtoren`, regelmeter | geen | `ds3_schermen_scenes.js: bord-*` |
| Waterskiën (`waterski`) | `game/js/waterski.js` | minigamebord `waterski` | geen | geen |
| Vliegschool (`vliegschool`) | `game/js/vliegschool.js` | minigamebord `vliegschool` | geen | `shots_scenes_s6.js: vliegschool`, `vs-menu` |
| Carillon (`carillon`) | `game/js/carillon.js` | minigamebord `carillon` | geen | `mobile_scenes.js: minigame-carillon` |
| Pannenkoek (`pannenkoek`) | `game/js/pannenkoek.js` | minigamebord `pannenkoek` | geen | `mobile_scenes.js: minigame-pannenkoek` |
| Hengelen (`hengelen`) | `game/js/hengelen.js`, `game/js/hengeltuig.js` | minigamebord `hengelen`, sim-HUD-strook | geen | `mobile_scenes.js: startkaart-hengelen` |
| Boeren als gast (`boeren`) | `game/js/boerderijgast.js` | minigamebord `boeren` | geen | geen |
| Wandeling (`wandeling`) | `game/js/wandeling.js` | sim-HUD-strook | geen | `shots_scenes_overlays.js: wandel-aan` |
| Snackketen (`snackketen`) | `game/js/snackketen.js` | uitjekaart | geen | geen |
| Evenementen (`evenementen`) | `game/js/evenementenact.js`, `game/js/evenementen.js` | uitjekaart | geen | geen |
| Regatta (`regatta`) | `game/js/regatta.js` | minigamebord `regatta` | geen | `shots_scenes_r43.js: regatta` |
| Veilig huis (`safehuis`) | `game/js/safehuizen.js` | uitjekaart en huismenu | geen | geen |
| PvP-arena (`pvparena`) | `game/js/multiplayerpvpwereld.js`, `game/js/cooppvp.js` | minigamebord `pvparena` | geen | geen |
| Padel | `game/js/padel.js` | sim-HUD-strook | geen | `loopbaan_scenes.js: menu-loopbaan-padel` (menu) |
| Heli-ringtocht | `game/js/heliringwedstrijd.js` | minigamebord | samen-heli-gast | geen |
| Heli-opdrachten | `game/js/helirun.js` | `#heli-hud` | geen | geen |
| Streekuitdaging | `game/js/streekuitdaginglive.js`, `game/js/streekuitdaging.js` | sim-HUD-strook, startkaart | geen | geen |
| Dorpsuitje (minibalk `#om-mini`) | `game/js/dorpsuitjes.js` | minibalk | geen | geen |
| Stationsleven (bord `station`) | `game/js/stationlife.js` | minigamebord `station` | geen | geen |

# Deel 2: HUD-elementen

De HUD staat in `#hud` en wordt gebouwd in `initHud` (`game/js/hud_panel.js`), met de stijl in `game/js/hud_panel.css`. Wat wanneer zichtbaar is, regelen `game/js/hudgate.js`, `game/js/hudrules.js`, `game/js/hudstack.js` en `game/js/hudbus.js`.

## 9. Vaste HUD

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Minimap (`.hud-minimap-wrap`) | `game/js/hud_panel.js` (`drawMinimap`), `game/js/minimapstyle.js`, `game/js/minimapcadence.js`, `game/js/mapstyle.js`, `game/js/hud_panel.css` | altijd (instelling `showMinimap`) | hud-lopen, hud-rijden, hud-nacht-rijden | `minimap_mooi_scenes.js: mm-*`, `owner_review_scenes.js: 05-hud-minimap`, `kaarticons_scenes.js: mini-*` |
| Minimap vergroten: een klik of tik opent de grote kaart (er is geen aparte vergrote minimap) | `game/js/minimaptap.js` (`bindMinimapOpen`), `game/js/hud_panel.js` | klik op `.hud-minimap-wrap` | menu-kaart | geen |
| Minimap: zoekgebied van de politie en zoekcirkel | `game/js/hud_panel.js` (`drawSearchArea`, `getPoliceSearch`) | `w.wanted = 2; w.police.searching = true; w.police.searchCenter = {...}; w.police.searchRadius = 150` | hud-wanted-zoeken, politie-buiten-zone | geen |
| Minimap: kompasrand, noordteken en doelen op de rand | `game/js/navpijl.js` (`drawKompasRand`), `game/js/hud_panel.js` (`drawNorthIndicator`) | altijd | hud-lopen, hud-rijden | geen |
| Minimap: signaalrand en pling (`.hud-mm-signaal`), sterren op de kaart (`.hud-mm-sterren`) | `game/js/mapsignals.js`, `game/js/hud_panel.js` | bij een kaartsignaal | geen | geen |
| Minimap: routelijn | `game/js/hud_panel.js` (`drawMiniRoute`), `game/js/routing.js` | met een doel (instelling `minimapRoute`) | p12-routelijn-markt | geen |
| Minimap: wind bij zeilen | `game/js/hud_panel.js` (`drawMiniWind`) | in een zeilboot | geen | `shots_scenes_s16.js: wind` |
| Geld en geldverschil (`.hud-money`, `.hud-money-delta`) | `game/js/hud_panel.js` (`updateMoneyWeapon`), `game/js/hudmoney.js`, `game/js/dsmicro.js` | altijd of bij verandering (`hudMode`) | hud-lopen | `tegels_scenes.js: tegels-groot-bedrag` |
| Klok, datum en bijzondere dag (`.hud-clock`, `.hud-date`, `.hud-special`) | `game/js/hud_panel.js` (`updateClock`), `game/js/clocktext.js`, `game/js/hudcalendar.js` | altijd | hud-lopen, hud-nacht-rijden | geen |
| Tijdwaarschuwing bij een klok die afloopt | `game/js/timewarn.js`, `game/js/hud_panel.js` | vanzelf | geen | geen |
| Gezocht-sterren met status en zoekbalk (`.hud-wanted`, `.hw-status`, `.hud-search`) | `game/js/hud_panel.js` (`updateWanted`), `game/js/wantedstate.js`, `game/js/wantedlevels.js` | `w.wanted = 3` | hud-wanted-achtervolging, hud-wanted-zoeken | `shots_scenes.js: hud-gezocht`, `qa_ui_hud_scenes.js: gezocht`, `mobile_scenes.js: gezocht` |
| Zoekteller in de doelkaart | `game/js/hud_panel.js` (`updateZoekTeller`), `game/js/wantedlevels.js` | tijdens het zoeken | hud-wanted-zoeken | geen |
| Uitleg bij de politie (eenmalige tips) | `game/js/policetips.js`, `game/js/hud_panel.js` (`politieUitleg`) | eerste keer gezocht | geen | geen |
| Portret, naam en maat (`.hud-id`, `.hud-portrait`, `.hud-character`, `.hud-mate`) | `game/js/hud_panel.js` (`updateCharacter`, `updateMate`) | altijd | hud-lopen | geen |
| Gezondheid, pantser en uithouding (`.hud-bar`; uithouding bij zwemmen en sprinten op de fiets) | `game/js/hud_panel.js` (`updateBars`, `staminaOf`), `game/js/motion.js` | altijd of bij verandering | hud-lopen | `shots_scenes.js: hud-voet` |
| Statuschips: Aangeschoten, honger, geluid uit (`.hud-chip`) | `game/js/hud_panel.js`, `game/js/hungerlive.js`, `game/js/drunk.js` | `w.drunk > 0`; honger; U voor geluid uit | geen | geen |
| Wapen en munitie (`.hud-weapon`) | `game/js/hud_panel.js` (`updateMoneyWeapon`), `game/js/hudmoney.js` (`weaponAmmoText`), `game/js/weapons.js` | 1 tot 4 of het scrollwiel | geen | geen |
| Richtkruis en doelmarkering bij richten | `game/js/aimassist.js` (`renderAimReticle`), `game/js/combat.js` | rechtermuisknop | geen | `beeldbugs_scenes.js: pistool` |
| Schadeflits van het scherm (`.hud-damage`) | `game/js/hud_panel.js` (`updateDamage`) | bij schade | geen | geen |
| Zwaargewond: rode randen en hartslag (`#low-health`) | `game/js/lowhealth.js` | gezondheid onder een kwart | geen | geen |
| Dronken beeld (`.drunk-vignette`) | `game/js/drunk.js` | `w.drunk > 0` | geen | geen |
| Zuurstof bij duiken: geen eigen meter in de code; de uithoudingsbalk (`swimStamina`) en het onderwaterbeeld | `game/js/hud_panel.js` (`staminaOf`), `game/js/divefx3d.js` | zwemmen en duiken | duik-lauwersmeer-onder | geen |
| Snelheidsmeter, versnelling en toerental (`.hud-speedo`, `.sp-val`, `.sp-gears`, `.sp-rpm`) | `game/js/hud_panel.js` (`updateSpeedo`, `speedoSpec`), `game/js/gearbox.js` | in een voertuig | hud-rijden, hud-nacht-rijden, p19-truck-op-weg | `shots_scenes.js: auto`, `motor`, `boot`; `mobile_scenes.js: auto` |
| Voertuigmeter en schadefase (`.hud-meter`) | `game/js/hud_panel.js` (`setVehMeterIcon`), `game/js/vehicledamage.js` | in een voertuig met schade | geen | geen |
| Voertuignaamkaart bij het instappen (`.hud-vehname`) | `game/js/hud_panel.js` (`updateVehicleName`), `game/js/vehiclenames.js` | instappen | instappen | geen |
| Straat en wijk (`.hud-location`, `.hud-street`, `.hud-district`) | `game/js/hud_panel.js` (`updateLocation`), `game/js/hudlinks.js`, `game/js/districtat.js` | altijd | hud-lopen | `overig_scenes.js: locatie-na` |
| Gebiedsnaamkaart en ontdekmelding bovenin (`.hud-place`) | `game/js/hud_panel.js` (`updatePlace`), `game/js/sightingnotice.js` | `(await import('/js/sightingnotice.js')).announceSighting({ kind: 'district', name: 'Oosterpark', line: '...' })` | geen | `sightings_scenes.js: ontdek`, `ontdek-*` |
| Nu op de radio en zenderchip (`.hud-nowplaying`, `.sp-zender`) | `game/js/hud_panel.js` (`updateNowPlaying`, `updateChannelChip`), `game/js/channelemblems.js` | radio aan | geen | `owner_review_scenes.js: radio` (menu) |
| Zenderkaart (`#radio-kaart`) | `game/js/radiocardui.js`, `game/js/radiocard.js` | zender wisselen; `showRadioCard(m)` | geen | geen |
| Radiowiel (`#radio-wiel`) | `game/js/radio.js` (`openRadioWheel`), `game/js/actionradialui.js`, `game/js/actionradial.js` | N vasthouden; `(await import('/js/radio.js')).openRadioWheel({ byKey: true })` | geen | geen |
| Hint voor het radiowiel (`#radio-hint`) | `game/js/radiowielhint.js` | vanzelf | geen | geen |
| Acties-wiel van de controller (`#pad-wiel`, pagina's Spelen, Radio, Wapens, Samen spelen) | `game/js/actionradial.js`, `game/js/actionradialui.js`, `game/js/controls.js` (`wheelItemsFor`, `WHEEL_ITEMS`) | Overzicht lang indrukken; `(await import('/js/actionradial.js')).openRadial('foot')` | geen | geen |
| Wapenwiel: de pagina Wapens van het acties-wiel (Slaan, Pistool, Geweer); er is geen los wapenwiel | `game/js/controls.js` (`WHEEL_ITEMS`, groep `wapens`), `game/js/actionradialui.js` | acties-wiel, pagina Wapens | geen | geen |
| Treinband (naam van de trein en volgende halte) | `game/js/hud_panel.js` (`updateTrainBand`, `placeTrainBand`) | in een trein | geen | `shots_scenes.js: hud-trein`, `qa_ui_hud_scenes.js: trein` |
| Opgeslagen-melding (`.hud-saved`) | `game/js/savegame.js`, `game/js/hud_panel.css` | F5 of automatisch opslaan | geen | geen |
| HUD-standen: Bij behoefte, Altijd, Minimaal | `game/js/hudgate.js`, `game/js/hudrules.js`, `game/js/hudlook.js`, `game/js/hud_panel.js` (`updateVisibility`) | `(await import('/js/settings.js')).setSetting('hudMode', 'minimaal')` | geen | geen |

## 10. Doel, route en markeringen

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Doelkaart (`.hud-mission`, label, voortgang, afstand) | `game/js/hud_panel.js` (`currentObjective`, `updateMission`), `game/js/goal.js`, `game/js/hudtext.js` | bij een missie, bijbaan of eigen doel | bijbaan-bieten, bijbaan-vracht | `uibugs_scenes.js: 1075-doelkaart`, `markers2_scenes.js: doel` |
| Bedieningsregel in de doelkaart (`.hud-obj-keys`) | `game/js/controlhint.js`, `game/js/hud_panel.js` (`updateObjectiveKeys`) | tijdens missie, bijbaan of achtervolging | bijbaan-bieten | geen |
| Regelmeters in de doelkaart (limiet, teller, voorraad, wijzer, timing, toets, stappen) | `game/js/regelwidget.js`, `game/js/regelwidget.css`, `game/js/hud_panel.js` (`updateRegelwidgets`) | `w.sideJob.regels` of de regels van een missiestap | bijbaan-bieten, bijbaan-vracht | geen |
| Timers (missieklok, `gps-timer`) | `game/js/hud_panel.js`, `game/js/cardtime.js` | een stap met tijdslimiet | geen | geen |
| Race-HUD (`.hud-race`: positie, ronde, tijd) | `game/js/hud_panel.js` (`updateRaceHud`) | `w.challengeHud` of een race in een missie | geen | geen |
| Limometer | `game/js/hud_panel.js` (`updateLimoMeter`) | de limorit | geen | geen |
| Navigatie-afslagkaart (`.hud-gps`: pijl, afstand, straat) | `game/js/hud_panel.js` (`updateGps`, `modeCard`), `game/js/hudgps.js`, `game/js/routing.js` | `M.route.setUserWaypoint(x, y, 'naam')` in een voertuig | p12-routelijn-markt | geen |
| Routekaart in de lucht (plaats en handeling) | `game/js/airguidecard.js`, `game/js/airguide.js`, `game/js/hud_panel.js` | een doel zetten in een heli, vliegtuig, duif of ballon | p12-luchtroute | geen |
| Routelijn in de wereld en routepijlen bij afslagen | `game/js/routeribbon.js`, `game/js/routing.js` | een doel zetten | p12-routelijn-markt, p12-vaarlijn, p12-vaarlijn-woonboten | geen |
| Doelmarkeringen in de wereld (bakens, lichtzuilen) | `game/js/worldmarker3d.js`, `game/js/mapmarkers.js`, `game/js/beacon_base.js` | bij een doel | geen | `markers2_scenes.js: markers`, `doel-*`; `shots_scenes_overlays.js: markers` |
| Missielaag op minimap en kaart (gebieden, lijnen, iconen) | `game/js/missionmaplive.js`, `game/js/missionmap.js`, `game/js/missionmapdraw.js` | tijdens een missie | geen | `shots_scenes_r39.js: missiekaart` |
| Bezitpaaltjes met bord op een eigen perceel | `game/js/bezitmarker.js`, `game/js/bezitmarker3d.js` | een perceel kopen | bezit-palen, bezit-paal-dichtbij | geen |

## 11. Prompts, toetsen en uitleg

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Prompts en toetshints onderin (`.hud-hint`) | `game/js/prompts.js`, `game/js/promptplace.js`, `game/js/prompttick.js`, `game/js/promptclear.js`, `game/js/prompts.css` | vanzelf bij iets wat je kunt doen (instelling `showHints`) | hud-lopen, hud-rijden, p07-inbraak-deurprompt | `shots_scenes.js: hud-voet` |
| Toets-glyphs en keycaps (toetsenbord, muis, Xbox, PlayStation, Deck, generiek) | `game/js/keycap.js`, `game/js/glyphs.js`, `game/js/inputglyphs.js`, `game/js/inputglyphs_data.js`, `game/js/inputglyphs_ink.js`, `game/js/dsbutton.js`, `game/js/ds-keycap.css` (lettertypes in `game/fonts/input`) | `(await import('/js/keycap.js')).keyTextHtml('{ESC} {ENTER} {E}')`; controller: `document.documentElement.classList.add('pad-active')` | p01-kaart-pad | `overig_scenes.js: glyphmaat`, `tokens`; `scripts/ui/keycap_meet.mjs`, `scripts/ui/keycap_maat.mjs` |
| Tokens in lopende tekst (`{E}`, `{SPATIE}`) | `game/js/keycap.js` (`keyTextHtml`, `braceKeysHtml`) | `w.addMessage('Druk op {E} om in te stappen', 6)` | geen | `overig_scenes.js: tokens` |
| Aanraakvariant van de hints (geen toetsnamen) | `game/js/touchui.js`, `game/js/prompts.js` | `html.touch-device` | geen | `mobile_scenes.js: hudtest` |
| HUD-kaart: tip, uitleg of melding (`.hud-card`) | `game/js/hudcards.js` (`showCard`), `game/js/notifyqueue.js`, `game/js/hudbus.js`, `game/js/hudcards.css`, `game/js/ds-melding.css` | `(await import('/js/hudcards.js')).showCard(w, { kind: 'tip', kicker: 'Tip', title: 'Titel', body: 'Tekst', duration: 8, key: 'k1', voice: false })` | geen | `nieuws_scenes.js: nieuws-tipkaart`, `kanalen_scenes.js: kaarten`, `qa_ui_hud_scenes.js: meldingen` |
| Bericht in beeld (`world.addMessage`) | `game/js/hudcards.js`, `game/js/notifyqueue.js` | `w.addMessage('tekst', 6)` | geen | `overig_scenes.js: tokens` |
| Uitleg met iconen en animatie (`.ds-uitleg`) | `game/js/uitleg.js`, `game/js/uitlegdata.js`, `game/js/ds-components.css` | eerste keer een activiteit (instelling `uitlegIconen`) | geen | `voetbal_qa_scenes.js: 4-uitleg` |
| Uitleg voor nieuwe spelers (tipkaarten) | `game/js/onboarding.js`, `game/js/onboardinglogic.js`, `game/js/hudcards.js` | vanzelf, elk één keer | geen | geen |
| Contexthints (eerste keer in een voertuigsoort of minigame) | `game/js/contexthints.js`, `game/js/hintregistry.js`, `game/js/hintkit.js` | vanzelf, elk één keer | geen | geen |
| Hint voor het openbaar vervoer | `game/js/ovhint.js`, `game/js/ovhintlive.js`, `game/js/ovhintlines.js` | bij een halte of station | geen | geen |
| Prestatietoast (`.ach-toast`) | `game/js/achievements.js` (`unlockAchievement`), `game/js/achievementunlock.js`, `game/js/hud_panel.css`, `game/js/ds-melding.css` | `const A = await import('/js/achievements.js'); A.unlockAchievement(w, A.ACHIEVEMENTS.find((x) => !A.isUnlocked(x.id)).id)` | geen | `owner_review_scenes.js: 21-prestatietoast`, `kanalen_scenes.js: prestatie` |
| Schermnarratie voor de schermlezer (`.hud-narration`, niet zichtbaar) | `game/js/hud_panel.js` (`announce`, `tickNarration`) | instelling `screenNarration` | geen | geen |

## 12. Ondertitels

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Ondertitel in het spel: autopraat van Tammo en Tessa (`#banter-sub`, `.ds-sub`) | `game/js/banter.js`, `game/js/subtitleui.js`, `game/js/subtitle.css` | vanzelf tijdens het rijden; `createSubtitle({ id, speaker, line })` | geen | `overig_scenes.js: ondertitel-spel`, `nieuws_scenes.js: nieuws-met-ondertitel` |
| Ondertitel van de radioreclame | `game/js/radiosub.js`, `game/js/subtitleui.js`, `game/js/subtitle.css` | `(await import('/js/radiosub.js')).showRadioSub('Firma', 'tekst')` | geen | geen |
| Dubbele ondertitel Fries of Gronings met Nederlands eronder (`.nl-sub`) | `game/js/subtitles.js` (`dualHtml`) | een regel in dialect | geen | geen |
| Geluidsondertitels (`#sound-captions`, bijvoorbeeld [sirene]) | `game/js/soundcaptions.js`, `game/js/subtitle.css` | instelling `soundCaptions`; `(await import('/js/soundcaptions.js')).noteSound('sirene')` | geen | geen |

## 13. Toegankelijkheid en varianten

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Ondertitelvak (donker vlak achter de ondertitel) | `game/js/a11y.js`, `game/js/a11y.css`, `game/js/subtitle.css` | `document.documentElement.classList.add('sub-box')` of instelling `subtitleBox` | geen | `overig_scenes.js: ondertitel-vak` |
| Hoog contrast ondertitels | `game/js/a11y.js`, `game/js/a11y.css` | `document.documentElement.classList.add('subc-hoog')` of instelling `subtitleContrast` | geen | `overig_scenes.js: ondertitel-hoog` |
| Ondertitelgrootte (klein tot reuzegroot) en dichtheid van het vlak | `game/js/a11y.js`, `game/js/subtitle.css` | instellingen `subtitleSize`, `subtitleVlak` | geen | geen |
| Minder beweging (`html.reduce-motion`) en flitsen beperken (`html.reduce-flash`) | `game/js/motion.js`, `game/js/a11y.js`, `game/js/ds-beweging.css`, `game/js/ds-motion.css` | instellingen `reduceMotion`, `reduceFlash` | geen | geen |
| Grootte interface (`--ui`) en tekstgrootte (`html.text-*`) | `game/js/uiscale.js`, `game/js/a11y.js`, `game/js/a11y.css` | instellingen `uiScale`, `textSize` | geen | `menumeting_scenes.js: menu-*` |
| Rustig drukwerk (`html.rustig-drukwerk`) | `game/js/motion.js`, `game/js/ds-tokens.css`, `game/js/ds-menu-zeef.css` | instelling `rustigDrukwerk`; in het harnas `window.__dsRustig` | geen | `ds3_schermen_scenes.js` (hele reeks met `window.__dsRustig`) |
| Kleurenblindpaletten (`html.cb-*`) en vormen bij kleur (`html.vormen-extra`) | `game/js/a11y.js` (`PALETTES`, `markerColors`), `game/js/a11y.css` | instellingen `colorBlind`, `markerVormen` | geen | geen |
| Wereldkleur Uit, Subtiel, Drukwerk (beeld van de wereld, geen HUD) | `game/js/settings.js`, `game/js/hudlook.js` | instelling `worldColor` | wereldkleur-uit, wereldkleur-subtiel, wereldkleur-drukwerk, wereldkleur-ultra-drukwerk | `wereldkleur_scenes.js` |

## 14. Aanraakbesturing

| Naam | Bron | Opent via | Beeldscene | ui_shots-scene |
|---|---|---|---|---|
| Aanraakbesturing (`#touch-ui`: stick links, camera rechts, knoppen per situatie) | `game/js/touch.js`, `game/js/touchlogic.js`, `game/js/touchui.js` | start met `?touch=1`; `document.documentElement.classList.add('touch-play', 'touch-device')` | geen | `overig_scenes.js: aanraking`; `mobile_scenes.js: voet`, `auto`, `boot`, `motor`, `trein`, `zones` |
| Aanraakvarianten van menu, kaart, winkel en minigames | `game/js/touchui.js`, `game/js/pausemenu.js`, `game/js/shopui.js`, `game/js/minigamekit.js` | op een aanraakscherm | geen | `mobile_scenes.js: menu-*`, `kaart`, `winkel`, `minigame` |

# Ontwikkel- en meetlagen (geen speler-UI, niet geteld)

`game/js/testmenu.js` (`#testmenu`), `game/js/storydev.js` (`#story-dev`), `game/js/storytest.js` (`#storytest-report`), `game/js/profileoverlay.js`, `game/js/cutpreviewui.js`, `game/js/audiodiag.js`.

# Telling

| Wat | Aantal |
|---|---|
| Schermen (deel 1, elke tabelrij; een rij met meerdere bijbanen of vraagklussen telt als één) | 266 |
| HUD-elementen (deel 2) | 74 |
| Totaal | 340 |
| Schermen zonder beeldscene in `scripts/beeld/scenes.json` | 200 |
| HUD-elementen zonder beeldscene | 49 |
| Totaal zonder beeldscene | 249 |
| Daarvan ook zonder ui_shots-scene (nergens een script dat het opent) | 153 |

# Zonder beeldscene, per groep

Een ster (*) betekent: er is wel een ui_shots-scene in `scripts/ui/` die laat zien hoe je het opent.

**1. Opstarten, hoofdmenu en startkaarten** (23)

- Opstartscherm (logo, laadbalk, statusregel, 18+, versie)
- Opstartfout (rode statusregel, knop opnieuw laden)
- Foutmelding van het beeld (`.frame-error`)
- Herstelsluier na verloren videokaart (`#gpu-herstel`)
- Advieskaart beeldkwaliteit bij eerste start (`#gfx-advice`)
- Technische info / Diagnose (`#gpudiag`)
- Hoofdmenu (`#start-screen`: Doorgaan, Nieuw spel, Opgeslagen spellen, Samen spelen, Instellingen, Afsluiten) *
- Nieuwsvenster op het hoofdmenu (`.ss-news`)
- Startkeuze "Hoe wil je spelen?" (`#online-start`) *
- Toestemmingskaart Samen spelen *
- Moeilijkheidskaart "Hoe pittig moet het zijn?" *
- Startwoningkaart "Waar wonen jullie?"
- Kaart "Nieuw verhaal" bij een oud spel (`#legacy-save-card`) *
- Afsluitvraag van het hoofdmenu (`#quit-confirm`) *
- Samen-keuze "Een spel openen" of "Meedoen" (`#samenkeuze`) *
- Opgeslagen spellen (`#saveslots`: laden, hernoemen, kopiëren, exporteren, verwijderen) *
- Bevestigingskaart van het Spel-menu (overschrijven, verwijderen, vasthouden)
- Melding nieuwe versie
- Laadscherm bij reizen en laden (`#load-screen`) *
- Schermtoetsenbord voor de controller (`#onscreenkeyboard`)
- Controller testen (`#padtest`)
- Prestatietest, rapportkaart (`#trailer-result`)
- Contextmenu van een tekstveld (`.tfmenu-gde`)

**2. Pauzemenu (`#pause-menu`)** (28)

- Samen spelen: wizard Hosten (kamer, openbaar of privé, wachtwoord) *
- Samen spelen: wizard Meedoen (kamercode, lijst met openbare sessies) *
- Samen spelen: wachtkamer *
- Samen spelen: figuurkeuze van een gast *
- Spel > Spelers (in een sessie: lijst, dempen, blokkeren, verwijderen) *
- Spel > Uitnodigen (in een sessie)
- Spel > Sessie (in een sessie: privé maken, stoppen voorstellen, verlaten)
- Afsluitvraag in het pauzemenu *
- Zoeker van het pauzemenu (`.pm-find-inp`) *
- Melding onderin het menu (`#menu-meldingen`) *
- Vraag "Nu al spelen?" bij een latere missie (`#gde-ahead`)
- Visboek (onder Loopbanen)
- Kaart: legenda en lagen (`#mv-legend`, schakelaars per categorie) *
- Kaart: plekkaart met actiebalk (Zet doel, Reis erheen, info)
- Kaart: reiskeuze-popup (`.mv-reispop`)
- Kaart: uitleg bij de eerste keer (`.mv-help`) *
- Spullen: weggooien-vraag *
- Instellingen > Geluid & ondertitels (met zenderlijst en ondertitelvoorbeeld) *
- Instellingen > Spelregels
- Instellingen > Moeilijkheid
- Instellingen > Camera
- Instellingen > Hints & uitleg
- Instellingen: vraag "Alles terug naar de standaard?" en Ongedaan maken
- Tekstlog (laatste uitleg en tips)
- Besturing > Controller (knoppen indelen)
- Besturing > Toetsenoverzicht *
- Besturing > Aanraken
- Besturing > Hulp (uitleg en oefenronde) *

**3. Telefoon (Pixie Vouw 11)** (8)

- Telefoonkaart: bericht (app Kletsmaar, `bericht`) *
- Telefoonkaart: nieuws (app Kiekdoar, `sikkom`) *
- Telefoonkaart: geld (app Knipbank, `geld`) *
- Telefoonkaart: Kiekdoar Live (`live`)
- Inkomend gesprek (app Hoorndoar, `bel`) *
- Verhaalcontact (Jelle, Durk en Douwe bellen of sturen beeld; `#sc-card`, `#sc-live`)
- Wachtrij voor telefoontjes in vrij spel
- Appnamen zonder eigen kaartsoort: Klusjesbord (`missies`), Waarzit (`kaart`), Samenspul (`samen`)

**4. Winkels en keuzemenu's in de wereld (`#shop-menu`)** (23)

- Winkelmenu (raamwerk: secties, detailbalk, koopknop, statuschips) *
- Wapenwinkel (Pang & Zo, `wapens`) *
- Pandjeshuis (Pand & Poen, `pand`)
- Tabak & loterij (Rook & Geluk, `tabak`)
- Avondwinkel (Nait Duur, `super`) *
- Snackbar (Frituur Vet & Lekker, `snack`)
- Fietsenwinkel (Trap & Toeter, `fietsen`) *
- Fietsenmaker (Spaak & Band, `fietsenmaker`)
- Autodealer (Ome Harm Occasions, `auto`) *
- Botenverhuur & werf (Bootje Huren, `boot`)
- Spuiterij (Spuit & Klaar, `spuit`)
- Woonwarenhuis (Bouwpakhuis, `eikea`) *
- Helikopterdealer (Rotor Roelf, `heli`)
- Jachtwinkel (Wildwissel, `jacht`)
- Garagebox (Box 13, `garagebox`)
- Garagemenu (repareren, stallen)
- Thuis: liftpaneel en kledingkast
- Veilig huis: huismenu en kast
- Kaartautomaat op het station (bestemming kiezen, zelf rijden of meerijden)
- Taxistandplaats: bestemmingen
- Bushalte: bestemmingen
- Dorpsuitje: keuzemenu's
- Beleidswinkel (subsidies per speler)

**5. Samen spelen: overlays in het spel** (13)

- Spelerslijst-overlay (`#coop-spelers`, Tab ingedrukt) *
- Meedoen?-vraag (J of N, `.cp-meedoen`) *
- Stemkaart "Samen kiezen": slapen, tijd, laden, cheats, stoppen
- Stemming bij een verhaalkeuze
- Wachtkaart (wachten op de anderen)
- Beloningskaart na een gezamenlijke activiteit
- Hervatkaart (het spel gaat zo verder)
- Overlay wachten, wegvallen, spel overdragen
- Vraag bij het overdragen van het spel (hostwissel, J of N)
- Wiel met snelle zinnen, emotes en doel delen (`#coop-wiel`)
- Meekijken met de scène van de host (`#coop-scene`)
- Fade bij binnenkomen of vertrekken van een speler
- Hints voor Samen spelen (startregel in de wachtkamer, `#coop-starthint`)

**6. Verhaal, missies en cutscenes** (26)

- Cutscene: naam en chip (`.cine-name`, `.cine-chip`) *
- Cutscene: belkaart (`.cine-call`)
- Keuzes in een gesprek of cutscene (keuzepaneel bovenin) *
- Gesprek met Beppe (dialoog met keuzes)
- Wijkmelding bij een nieuwe wijk (tekst bovenin, dezelfde vorm als de ontdekmelding; geen film meer) *
- Big moment: activiteit gehaald (band) *
- Big moment: Opgepakt (stempel met bon)
- Big moment: Buiten westen (ziekenhuisrekening)
- Big moment: nieuw gebied
- Big moment: gezocht-niveau omhoog
- Big moment: mijlpaal (hoofdstuk klaar)
- Respawnrit naar ziekenhuis of politiebureau (fade `#respawn-fade` en korte scène)
- Recapkaart "Waar waren we?" (`#recapkaart`)
- Loopbaankeuzekaart
- Reiskeuze bij een reisstap (meerijden, zelf, overslaan)
- Regelkaart per missiestap (doel en regels als widgets)
- Knop "Sla deze missie over" (`#story-skip`) en vastgelopen-melding (`#story-stuck`) *
- Hulpaanbod na twee keer mislukken (`#hulpaanbod`)
- Aftiteling (naamkaarten over de stad, cijfers, slotscène)
- Fotomodus (`#foto-ui`: vrije camera, filter, tijd en weer)
- Heist: zekeringkast, slot en kluisdraai (panelen) *
- Heist: bouwtekening en plan (`showPlan`)
- Heist: briefje, rolchip, alarm, overslaan-chip *
- Bakronde (Oma's recept, `#bakeround`)
- Stuntavond: opdracht, scorepaneel en punten *
- Postgame: paneel van de duels met Jelle (`#pg-panel`)

**7. Reizen en voertuigschermen** (15)

- Ritoverlay bij meerijden (taxi, trein, bus): bord, voortgang, overslaan *
- Bord tijdens het meerijden als passagier (`#train-ride-board`)
- Fade van de treinreis (`#train-fade`)
- Busbediening: deuren, knielen, halteknop, prognose *
- Vliegtuig: instrumentenpaneel (hoogte, snelheid, kompas, horizon, gas, kleppen, wielen, wind)
- Helikopter: opdracht-HUD en hulpregel (`#heli-hud`) *
- Luchtvaartuig: schade-silhouet per zone
- Luchtvaartuig: lampjes van de verlichting (`.hud-airlight`)
- Vliegschool: lesmenu en uitslag *
- Ballonrit: HUD-regel (`#balloon-hud`)
- Zeilen: windwijzer (`#windwijzer`) *
- Roeien: ritmecoach *
- Boerderijmachine: HUD-strook (`#bd-hud`) *
- Wrakduik: korte scène met vondst
- Jachtgeweer: vizierbeeld *

**8. Bijbanen, activiteiten en minigames** (64)

- Startkaart van een activiteit (doel, medailles, beloning, samen-status, record) *
- Minigamebord (`.mg-*`: rij, cellen, meter, flits, hulpregel, standtabel) *
- Stopvenster van een minigame (`.mg-stopask`) *
- Sim-HUD-strook (`#sh-hud`: stappen, meter, cijfers, "wat nu")
- Uitjekaart (`#uitje-paneel`) *
- Uitslag kermis
- Hap & Rap bezorger (`bezorger`) *
- Hap & Rap nachtbezorger (`nachtbezorger`)
- Snackwagen, achter het luik (`snackwagen`)
- Krantenwijk (`krantenwijk`)
- Grunn Taxi (`taxi`) *
- Stadsbus lijn 3 (`bus`) *
- Rondvaartgids (`rondvaart`)
- Ontspannen rondvaart (`rondvaarttour`)
- Fietsdepot-handhaver (`fietsdepot`)
- KEI-week verhuizer (`verhuizing`)
- BOA voor een dag (`boa`) *
- Dossier naar de rechtbank (`rechtbank`)
- Cabaret in de Stadsschouwburg (`cabaret`)
- Het Loket, StudieStaat-balie, Borrel bij Vigilantia en de andere vraagklussen (`loket`, `studiestaat`, `vigilantia`, `promotie`, `kamerkoning`, `wolkenhal`, `helix`, `niemeyer`, `bernard`, `energielabel`)
- De rit naar Tjalke (`tjalke`)
- Noorderspoor streekbus (`lijn`)
- Bijbaantjes uit de regels (`BIJBAAN_JOBS`)
- Veerdienst (`veerdienst`)
- Zeeschip Lauwersoog en Eemshaven *
- Binnenvaartschip De Drie Zusters (`binnenvaart`)
- Strandpost, kermisdraai en brugdienst (`PANEEL_JOBS`)
- Zijmissies in de stad (`STAD_JOBS`)
- Vismarktkoerier, studentenfeest, boerenmarktkraam, toeristengids (`PACK_SIDE_JOBS`)
- Hooien, melken, fruit plukken (`FARM_CHORE_JOBS`)
- Eigen boerderij (`boerderij`) *
- Overlast bij de snackbar (`snackoverlast`)
- Carbid schieten (`carbid`)
- Reuzenrad Hoogvlieger (`hoogvlieger`) *
- Geheimen (`geheimen`)
- Driftzone (`drift`)
- Discgolf (`discgolf`) *
- Pitch & putt (`pitchputt`) *
- Penaltyserie Euroborg (`penalty`)
- Voetbal Euroborg (`voetbal`): aftrap, scorebord, doelpuntbanner, tv-uitzending, uitslag *
- Voetbaltraining *
- Skatepark (`skatepark`)
- Fietsronde in het skatepark (`skatefiets`) *
- Karten in Ulrum (`kartbaan`) *
- Ringrace (`ringrace`)
- Zwembad (`zwembad`)
- Klimtoren Zernike (`klimtoren`) *
- Waterskiën (`waterski`)
- Vliegschool (`vliegschool`) *
- Carillon (`carillon`) *
- Pannenkoek (`pannenkoek`) *
- Hengelen (`hengelen`) *
- Boeren als gast (`boeren`)
- Wandeling (`wandeling`) *
- Snackketen (`snackketen`)
- Evenementen (`evenementen`)
- Regatta (`regatta`) *
- Veilig huis (`safehuis`)
- PvP-arena (`pvparena`)
- Padel *
- Heli-opdrachten
- Streekuitdaging
- Dorpsuitje (minibalk `#om-mini`)
- Stationsleven (bord `station`)

**9. Vaste HUD** (21)

- Minimap: signaalrand en pling (`.hud-mm-signaal`), sterren op de kaart (`.hud-mm-sterren`)
- Minimap: wind bij zeilen *
- Tijdwaarschuwing bij een klok die afloopt
- Uitleg bij de politie (eenmalige tips)
- Statuschips: Aangeschoten, honger, geluid uit (`.hud-chip`)
- Wapen en munitie (`.hud-weapon`)
- Richtkruis en doelmarkering bij richten *
- Schadeflits van het scherm (`.hud-damage`)
- Zwaargewond: rode randen en hartslag (`#low-health`)
- Dronken beeld (`.drunk-vignette`)
- Voertuigmeter en schadefase (`.hud-meter`)
- Gebiedsnaamkaart en ontdekmelding bovenin (`.hud-place`) *
- Nu op de radio en zenderchip (`.hud-nowplaying`, `.sp-zender`) *
- Zenderkaart (`#radio-kaart`)
- Radiowiel (`#radio-wiel`)
- Hint voor het radiowiel (`#radio-hint`)
- Acties-wiel van de controller (`#pad-wiel`, pagina's Spelen, Radio, Wapens, Samen spelen)
- Wapenwiel: de pagina Wapens van het acties-wiel (Slaan, Pistool, Geweer); er is geen los wapenwiel
- Treinband (naam van de trein en volgende halte) *
- Opgeslagen-melding (`.hud-saved`)
- HUD-standen: Bij behoefte, Altijd, Minimaal

**10. Doel, route en markeringen** (5)

- Timers (missieklok, `gps-timer`)
- Race-HUD (`.hud-race`: positie, ronde, tijd)
- Limometer
- Doelmarkeringen in de wereld (bakens, lichtzuilen) *
- Missielaag op minimap en kaart (gebieden, lijnen, iconen) *

**11. Prompts, toetsen en uitleg** (10)

- Tokens in lopende tekst (`{E}`, `{SPATIE}`) *
- Aanraakvariant van de hints (geen toetsnamen) *
- HUD-kaart: tip, uitleg of melding (`.hud-card`) *
- Bericht in beeld (`world.addMessage`) *
- Uitleg met iconen en animatie (`.ds-uitleg`) *
- Uitleg voor nieuwe spelers (tipkaarten)
- Contexthints (eerste keer in een voertuigsoort of minigame)
- Hint voor het openbaar vervoer
- Prestatietoast (`.ach-toast`) *
- Schermnarratie voor de schermlezer (`.hud-narration`, niet zichtbaar)

**12. Ondertitels** (4)

- Ondertitel in het spel: autopraat van Tammo en Tessa (`#banter-sub`, `.ds-sub`) *
- Ondertitel van de radioreclame
- Dubbele ondertitel Fries of Gronings met Nederlands eronder (`.nl-sub`)
- Geluidsondertitels (`#sound-captions`, bijvoorbeeld [sirene])

**13. Toegankelijkheid en varianten** (7)

- Ondertitelvak (donker vlak achter de ondertitel) *
- Hoog contrast ondertitels *
- Ondertitelgrootte (klein tot reuzegroot) en dichtheid van het vlak
- Minder beweging (`html.reduce-motion`) en flitsen beperken (`html.reduce-flash`)
- Grootte interface (`--ui`) en tekstgrootte (`html.text-*`) *
- Rustig drukwerk (`html.rustig-drukwerk`) *
- Kleurenblindpaletten (`html.cb-*`) en vormen bij kleur (`html.vormen-extra`)

**14. Aanraakbesturing** (2)

- Aanraakbesturing (`#touch-ui`: stick links, camera rechts, knoppen per situatie) *
- Aanraakvarianten van menu, kaart, winkel en minigames *
