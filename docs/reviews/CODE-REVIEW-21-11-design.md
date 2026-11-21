# Code review 21-11: design en UI (v0.64.0..origin/main)

Aspect: design en UI (DESIGN_SYSTEM.md, ADR 0040 en 0041). Basis: `git diff v0.64.0..origin/main` (main = 828ec9f57,
984 bestanden, +36.727/-3.231). Gelezen: hudstapel, pausemenu (diff en zoekvenster), spullen en spullenmodel, careermodel en loopbaanui,
farmcards, uitleg en uitlegdata, kaartkleuren (en de mapview-diff), simhud (diff), loadscreen, gpudiag, kartstatus, achievements-toast-CSS.
Gedraaid (pure node, geen Electron, geen wereld): `ds_tokens_test` (662), `key_tokens_test`, `a11y_test`, `icon_sweep_test`, `careermodel_test`,
`spullenmodel_test`, `hudstapel_test`, `kaartkleuren_test`, `uitleg_test`, `simhud_layout_test`, `farmmodel_test`, `farmstatus_test`,
`hudcards_layout_test`, `menuzoek_test`: allemaal groen. Verder `rules_audit --from=v0.64.0` (status rood, zie B2) en eigen node-controles
(contrast, zone-overlap). Alle regelnummers gelden op origin/main.

Tellers: 2 blokkerend, 7 belangrijk, 7 nit (16 bevindingen). Status per bevinding: BEVESTIGD (zelf nagerekend, gelezen of gedraaid) of
PLAUSIBEL (de code klopt met het faalscenario, maar niet in beeld gezien).

## Bevindingen (gesorteerd op ernst)

| # | Ernst | Bestand:regel | Kort | Status |
|---|-------|---------------|------|--------|
| B1 | blokkerend | game/js/heist.css:111 | Tekstkleur `#8a6f3c` op het heist-briefje haalt 4,14:1 (norm 4,5) en is een harde kleur | BEVESTIGD |
| B2 | blokkerend | game/js/choicepanel.js:18, game/js/pigeonmode.js:510 | Regelgate staat rood (exit 1): twee harde kleuren buiten de tokens in de diff | BEVESTIGD |
| I1 | belangrijk | game/js/spullen.js:390 | `toggleAttribute('aria-current', ...)` zet `aria-current=""`: de selectie verdwijnt in CSS en voor schermlezers | BEVESTIGD |
| I2 | belangrijk | game/js/hudstapel.js:92 (test: scripts/hudstapel_test.mjs:63) | De zones van de duivenmodus raken elkaar bij Grootte interface > 1 (HUD-breedte < ~1100) | BEVESTIGD (model), PLAUSIBEL (CSS) |
| I3 | belangrijk | game/js/pausemenu.js:980 + loopbaanui.js, spullen.js, farmcards.js:99 | Twee gele hoofdknoppen per scherm: rail-"Doorgaan" plus de hoofdknop van het detail | PLAUSIBEL (vraag: telt de rail mee?) |
| I4 | belangrijk | game/js/minigamekit.js:107,184; pigeonguide.js:36; loopbaanui.js:148 | Tekst van 12 px op vier plekken; spec zegt 13 px-vloer | BEVESTIGD |
| I5 | belangrijk | game/js/gpudiag.js:316-325 | Nieuwe dialoog buiten het designsysteem: harde kleuren, eigen lettertypes en knoppen, geen focusval of focusherstel | BEVESTIGD |
| I6 | belangrijk | game/js/farmcards.js:54-55, 103 | Elke veldkaart heeft twee knoppen met dezelfde naam ("Naar veld"); `role="list"` bevat `article`s | BEVESTIGD |
| I7 | belangrijk | game/js/simhud.js:66 | `modelSleutel` mist de instelling "Uitleg met iconen", de herbinding en het invoertype: de strook blijft oud | PLAUSIBEL |
| N1 | nit | game/js/kaartkleuren.js:33, mapstyle.js:71 | Kaartkleuren worden eenmalig gecachet: Rustig drukwerk (ander `--ds-c-ink-bord`/`ink-roze`) werkt niet op de kaart | PLAUSIBEL |
| N2 | nit | game/js/hintkit.js:55 | "houd Spatie" als woord, geen `{SPACE}`-toetsplaatje | BEVESTIGD |
| N3 | nit | game/js/pausemenu.js:1494 | Zoekvenster toont zonder woord 8 regels: bij 5 acties maar 3 van de 13 schermen | BEVESTIGD |
| N4 | nit | game/js/pausemenu.css:1365 | `pm-flash` duurt 1,8 s (norm microinteractie <= 250 ms) en kent Rustig drukwerk niet | PLAUSIBEL |
| N5 | nit | game/js/pausemenu.js:438 | "Niet meer tonen" in het Hulp-scherm haalt een vast naslagblok weg, alleen terug via de reset | PLAUSIBEL |
| N6 | nit | game/index.html:63-65 | Laadscherm: stempel 0,7 tot 0,9 s (ds-z-stempel hoort binnen 250 ms) | PLAUSIBEL (vraag) |
| N7 | nit | game/js/achievements.js:738 e.v. | Dode glas-CSS (gloed, stralen, harde rgba) onder de zeefdruk-override in hud_panel.css:861 | PLAUSIBEL |

## Uitwerking

### B1 (blokkerend) heist.css:111, te laag contrast en harde kleur
`#heist-ui .hx-note .kick { ...; font-size: 13px; color: #8a6f3c; }` staat op `background: #f6efdc` (heist.css:106). Berekend: 4,14:1; de
regel is 4,5:1 voor tekst van 13 px (DESIGN_SYSTEM.md, contrast), en `#8a6f3c` staat niet in de tokenlijst. Faalscenario: elke heist
toont het briefje met een bovenregel die op tv-afstand wegvalt. Oplossing: het zeefdruktoken voor zachte inkt (`var(--ds-c-inkt-zacht)`) op papier,
dat haalt de norm; de `.nl-sub` (`#6d5d44`, 5,55:1) is wel goed maar volgt dan dezelfde weg.

### B2 (blokkerend) regelgate rood
`node scripts/release/rules_audit.mjs --from=v0.64.0` geeft status rood (exit 1): 3 blokkerend, 34 belangrijk, 10 nit. De blokkerende drie:
heist.css:111 (B1), `choicepanel.js:18` (`color: #12200f` in `.cw-badge`; de zeefdruk-override verderop wint, dus visueel dood, maar de
audit telt de regel omdat de commit hem aanraakte: 12 px naar 13 px) en `pigeonmode.js:510` (`rgba(10,14,18,0.72)` in `.ph-hints`, live: het
glasverloop onder de duivenbalk). Zonder oplossing (of een bewuste baseline met `GDE_BASELINE_REDEN`) blokkeert de releasegate op `--stage=auto`.
Oplossing: de dode `.cw-badge`-regel verwijderen; `.ph-hints` de achtergrond uit een glas- of papiertoken laten komen.

### I1 (belangrijk) spullen.js:390, `aria-current=""`
`for (const b of panel.querySelectorAll('[data-spul]')) b.toggleAttribute('aria-current', b.dataset.spul === sel);` Een boolean-toggle zet het
attribuut met de lege waarde. De CSS (spullen.js:124) en ARIA kennen alleen `"true"`; `aria-current=""` telt als onwaar. Faalscenario:
open Spullen (de eerste tegel staat goed, want `tegel()` schrijft `aria-current="true"`), klik of focus een andere tegel via `spullenFocus`: de oude tegel
verliest zijn markering, de nieuwe krijgt `aria-current=""` en dus geen selectievlak; het detail rechts toont wel het nieuwe ding. Een schermlezer
meldt niets als "huidig". De volledige herteken (`renderSpullen`) herstelt het wel, dus het valt op tussen twee hertekeningen. Oplossing:
`setAttribute('aria-current', 'true')` of `removeAttribute('aria-current')`.

### I2 (belangrijk) hudstapel.js:92, zones raken elkaar bij grotere interface
`duivenZones(vw, vh, ...)` is "nooit overlap" bewezen voor `VENSTERS = [[1280,720],[1920,1080],[1366,768],[2560,1440]]` met `--ui = 1`. De HUD
rekent in HUD-px (venster gedeeld door `--ui`), en de speler kan tot 1,5 keer vergroten (`settings.js:219`, `uiScaleFor`). Nagerekend met
`stapel()` en `duivenZones()` (alle drie de kaarten actief): 1280x720 en 1280x800 zijn schoon; bij HUD-formaat 1066x600 (1280x720 met
"Grootte interface" 1,2) raken `paneel`/`bovenbalk`, `bovenbalk`/`meldingen`, `stapel`/`linkskaart` en `stapel`/`minikaart`; bij 853x533 (1280x800 met 1,5)
is de pijlband 0 px hoog. Faalscenario: duivenspot of heli-ronde op een Steam Deck met interface 1,5: de uitlegstapel valt over de minikaart en de missiekaart.
Status: de zonerekening is BEVESTIGD; dat de CSS dezelfde getallen gebruikt (zegt de bestandskop) maakt het waarschijnlijk, maar ik heb het niet in beeld gezien.
Oplossing: de test laten meelopen met `--ui` 1,25 en 1,5 en de breedtes (`STAPEL_BREED`, `LINKS_KAART_BREED`) laten krimpen of de stapel anders plaatsen onder ca. 1100 HUD-px.

### I3 (belangrijk) twee gele hoofdknoppen
DESIGN_SYSTEM.md:25 en :618: "one yellow button per screen (...) the yellow one sits in the detail or the single next step". De rail (`pausemenu.js:980`) heeft
in een spel altijd `m-bp pm-go pm-ingame` ("Doorgaan"); Loopbanen (`.m-bp.lb-hoofd`, loopbaanui.js `actieHtml`), Spullen (`m-bp` voor "Opeten"/"In de hand nemen",
`actiesHtml`) en Boerderij (`ds-z-knop` in `kaartenBlok`, farmcards.js:99) hebben er een bij. Faalscenario: de speler ziet op Loopbanen twee gele knoppen, "Doorgaan" (terug naar het spel)
en "Doorgaan" (de loopbaan): zelfde woord, andere handeling. Vraag aan de ontwerper: telt de rail als schil buiten de regel? Zo niet, geef de rail-knop
`m-bg` (omlijnd) zodra een scherm een eigen hoofdknop heeft, en geef de detail-knop een eigen woord. Niet in beeld gezien.

### I4 (belangrijk) 12 px tekst
`#hud .mg-board .mg-sfeer` (minigamekit.js:107) en `.mg-stand thead th` (:184) gebruiken `max(12px, calc(12px / var(--ui)))`: bij elke `--ui` precies 12 device-px.
`#pigeon-guide .pg-card small` (pigeonguide.js:36) is `12px`, en `.lb-volg` (loopbaanui.js:148) is `max(12px, var(--menu-min, 12px))`. DESIGN_SYSTEM.md:112 ("never below
13 px divided by --ui") en :287 ("geen tekst onder 13 px") en de opdracht noemen 13 px; dezelfde doc zegt op :111 en :371 ook "12 px hard floor", dus de doc spreekt zichzelf tegen.
Oplossing: de vier waarden naar 13 px (zoals de zusterregels in dezelfde bestanden al doen) en de doc gelijktrekken.

### I5 (belangrijk) gpudiag.js, dialoog buiten het systeem
De nieuwe dialoog (`#gpudiag`, 374 nieuwe regels) draagt `#3fc97a`, `#1e9e56`, `#5fe39a`, `rgba(8,14,10,0.96)`, `'Bebas Neue'` en `Consolas`, een eigen `button.primary` in groen (geen
gele `ds-z-knop`) en een `box-shadow`-focusring in plaats van het focustoken. Rustig drukwerk, hoog contrast en Grootte interface werken er dus niet op. De regelaudit
vlagt dit niet omdat de CSS in een JS-template staat. Focus: `showTechInfo` zet de focus op "Kopiëren" maar vangt Tab niet op (`aria-modal` zonder val) en geeft de
focus niet terug; vanaf Ctrl+Shift+G blijft het spel gewoon luisteren. Oplossing: `ds-z-knop`, glas- en papiertokens en de fonts uit `ds-tokens.css`;
Tab binnen de dialoog houden en de vorige focus onthouden.

### I6 (belangrijk) farmcards.js, naamloze herhaalknoppen
`veldKaartHtml` (:54-55) geeft elke veldkaart `Naar veld` en `Markeer op kaart`, zonder `aria-label` met de veldnaam. Bij drie velden leest een schermlezer of een controller-hulp zes
keer dezelfde twee namen. `kaartenBlok` (:103) zet daarbij `role="list"` om `<article>`-kinderen (geen `listitem`): ongeldige rolstructuur. Oplossing:
`aria-label="Naar veld ${naam}"`, en de container zonder rol (of de kaarten in `<li>`).

### I7 (belangrijk) simhud.js:66 `modelSleutel`
De hertekening slaat over als `glyphVer|JSON.stringify(m)` gelijk is. De markup hangt sinds #989 ook af van `uitlegIconenAan()` (Instellingen), de keymap (`uitlegModel` leest
`safeBinds()` voor het `aria-label`) en het controllertype (`padSlotFor`). Faalscenario: de speler zet "Uitleg met iconen" uit of herbindt een toets terwijl een light-sim-strook
open is; het model `m` blijft gelijk, de strook toont de oude vorm tot de sim wisselt. Vroeger vergeleek de code de HTML zelf en had dit probleem niet. Oplossing: `uitlegIconenAan()`, een
hash van `keyBinds` en het invoertype in de sleutel meenemen. Niet in beeld gezien.

### Nits
- N1: `dsKleur` cachet zonder dat iemand `vernieuwDsKleuren()` aanroept (grep: nul aanroepers), en `mapstyle.js:71` maakt `MARKERS` eenmalig. Rustig drukwerk zet `--ds-c-ink-bord` en `ink-roze` anders
  (ds-tokens.css:269-280, standaard aan op de Steam Deck): de kaart houdt de gewone kleuren als de klasse na het laden komt of tijdens het spel verandert. De marker-contrasten blijven goed
  (donkerder bord), het is een inconsistentie, geen leesfout.
- N2: `hintkit.js:55` (`m-penalty`): "houd Spatie en laat los". Andere regels in het bestand gebruiken `{SPACE}` (7 keer); de regelaudit vlagt het ook.
- N3: `renderFind('')` toont `zoekRegels(findRegels, '', 8)`; met 5 acties (Doorgaan, Opslaan, Opgeslagen spellen, Boerderij, Afsluiten) blijven er 3 schermen over. Wie met een controller niet typen kan
  bereikt de overige schermen niet via dit venster (de rail kan nog). Oplossing: meer regels zonder woord of de lijst scrollbaar.
- N4: `.pm-flash { animation: pm-flash 1.8s }` licht de gevonden instelling op (pausemenu.js zet hem 1800 ms vast). Beweging beperken is afgedekt (css:1381), Rustig drukwerk niet.
  Vraag: valt dit onder de 250 ms-norm? Een korte flits plus een blijvende rand tot de eerste toets volgt de regel.
- N5: `basisUitlegHtml` (pausemenu.js:438) zet `nietMeer: true` in het Hulp-scherm: de speler klikt "Niet meer tonen" en het naslagblok "Zo werkt het" is weg, tot de reset van de uitleg
  (`resetUitlegNietMeer`). In Hulp (naslag, geen onboarding) hoort die knop niet; `nietMeer: false` is genoeg.
- N6: `index.html:63-65`: stempel `bt-stamp` 0,9 s, 0,7 s en 0,7 s; DESIGN_SYSTEM.md:556 zegt dat `.ds-z-stempel` binnen 250 ms landt. Het laadscherm is een aparte viering; vraag of de norm daar geldt.
  Rustig drukwerk en reduce-motion zijn wel afgedekt (index.html:92, :113).
- N7: `achievements.js` houdt de glasversie van `.ach-toast` (rgba-gloed, stralen, vonken, harde `#f0ede4`) en `hud_panel.css:861-873` overschrijft die met de zeefdruk. Werkt nu, maar hangt aan
  laadvolgorde en specificiteit; dode CSS verwijderen is veiliger.

## Wat goed is (kort)
- `uitleg.js` en de uitleg-CSS: `prefers-reduced-motion`, `html.reduce-motion` en `html.rustig-drukwerk` zetten alle lussen uit; de tekst blijft staan als iets stukgaat; het
  model begrenst op 4 stappen en telt woorden.
- `careermodel.js` (puur, getest): migratie voor `gestart` bij oude saves staat in `loopbaan.js:320`; hoofdknop, eis en loon komen uit één bron; `volgendeBeloning` vangt het hoogste niveau op.
- `spullenmodel.js`: lege staten met een weg naar de winkel; weggooien alleen bij eten, met bevestiging, veilige focus op "Nee, houden" en Esc dat de vraag eerst sluit.
- `kaartkleuren.js`: `badgeGlyphColor` dekt de crème markers; contrasten bord/rood/blauw 4,9:1 met crème, geel 10,9:1 met inkt.
- `glyphs.js` `sweepTokens` vangt `{TOKEN}` in `textContent` (kaarttooltip, `setBindMsg`, benchmarkvraag): daar geen fout.

## Dekking: wat ik NIET (volledig) heb kunnen reviewen
- Niets in beeld gezien (geen Electron, geen screenshots): I2, I3, I7, N4 en N6 zijn uit code en rekenwerk, geen visuele waarneming. Alles hierboven is "nog niet bekeken".
- `pausemenu.js` (2856 regels): alleen de diff gelezen (zoekvenster, uitleg, toetsplaatjes, rail). Niet doorgelicht: de controllernavigatie in het zoekvenster
  (pijl omhoog/omlaag in `.pm-find-list` buiten het invoerveld), de focusval van `showQuestion`, en de `aria-live="polite"` op `.lb-pane` (loopbaanui.js:394) die bij elke selectie het hele detail
  opnieuw laat voorlezen; ik weet niet of dat nieuw is (vraag).
- `mapview.js` (3334 regels): alleen de diff op kleur en lettertype; de kaartlagen, reisopties (`ovopties`) en de legenda-lagen niet regel voor regel. De herkleuring van de provinciepiramide
  (`herkleurRaster`, versie `zeef-1`) is niet gedraaid op een echte tegel.
- `farmmodel.js`/`farmstatus.js`: alleen via hun tests (groen); `boerderijui.js` niet gelezen. Overlap of afkap van het boerderijpaneel op 1280x720 niet gemeten.
- `.sp-pip` (spullen.js, "In de hand" in een tegel van ca. 116 tot 130 px, `white-space:nowrap`, `max-width: calc(100% - 52px)`) kan afkappen; niet gemeten (vraag).
- `hudcards.css`, `hud_panel.css`, `phonefeed.css`, `samenspelen.css`, `heist.css`: alleen gescand op harde kleur, lettergrootte en duur (script over de diff), niet regel voor regel gelezen.
- Trailer- en benchmark-UI: `benchstats.js` (puur, kop gelezen) en de benchmark-bevestiging in het pausemenu; de resultaatkaart (`pausemenu.js:2437`) en `trailer.js` niet.
- `ds-components.css`/`ds-tokens.css`: vertrouwd op `ds_tokens_test` (662 controles, contrastparen op papier en glas); niet apart nagerekend.
- Constitutie-aspecten buiten design (merken in de audit: "Escapade", NS, Apple, Microsoft; Nederlandse bestandsnamen; webadressen in importregels) vallen buiten mijn aspect; de
  `rules_audit` meldt ze (34 belangrijk) en een andere reviewer hoort ze te beoordelen.
- Valse positieven uit de regelaudit die ik bewust niet overnam: `a11y.css:17` (lettertype `GDE Toetsen` voor toetsplaatjes is bedoeld), `cheatsui.js:112` (`key('Enter')` is een toetsplaatje),
  `startkaart.js:62` (haakjesnotatie `[Spatie]` is de bestaande conventie in dat bestand), de `!important`-nits in `a11y.css` (bewuste noodgreep voor Beweging beperken).
