# Trailers: wat is gecontroleerd (#63)

Twee bijgewerkte trailers uit het echte spel (geen nagebouwde beelden): een **gameplaytrailer** (86,4 s) en een
**verhaaltrailer** (87,3 s), allebei 1920x1080 op 60 beelden per seconde, H.264 + AAC. Deze ronde is opgenomen op de
nieuwste main van 6/7 november 2026 (versie 0.57.4, commit `c0326215`); de vorige ronde (oktober) staat in de oude
pakketten en is niet overschreven. Reproduceren: [scripts/trailer/README.md](../scripts/trailer/README.md).

Het uploadpakket staat buiten git in `C:\Users\abuis\GIT\GDE-uploadpakket3` (de pakketten `GDE-uploadpakket` en
`GDE-uploadpakket2` zijn ongemoeid gelaten). Er is **niets** geüpload of gepubliceerd (constitution 8); in het pakket
staat een uploadplan met alles op Privé.

## Waarom de Chrome-route

De Electron-binary start op deze machine niet meer: elke nieuwe Electron-app (44.9.3, 44.9.0, 45.2.3, 40.9.3) crasht in
de Chromium-start met `EXCEPTION_ACCESS_VIOLATION`, ook buiten deze sessie om (via Explorer en Taakplanner) en ook de
Electron-runtime van een andere app. Chrome zelf werkt wel. Daarom is `scripts/trailer/chrome_run.mjs` gebouwd: dezelfde
clipscripts, dezelfde vaste tijdstap en wachttijden op de wereld, maar in een gewone Chrome via het DevTools-protocol.
Elk beeld gaat als PNG/JPEG rechtstreeks naar ffmpeg (H.264, crf 10, 60 fps). De montage (`montage.mjs`) en de
geluidsmix zijn ongewijzigd; de muziek en stemmen zijn de bestaande game-opnames (geen nieuwe TTS).

## Eisen van de eigenaar en hoe ze zijn aangepakt

| Eis | Aanpak |
|---|---|
| A. Nieuwste main, preset Hoog, nieuwste UI | Build van main op het moment van opnemen (worktree `trailers-2026-11-06`, commit `c0326215`), preset `quality:hoog,shadows:true,drawDistance:heelver,resolution:1,autoResolution:false`. Alle schermen zijn die van het spel zelf (pauzemenu, kaart, garage, Opgeslagen spellen, Samen spelen, Boerderij, Spullen); de UI-clips zijn in een schone sessie opgenomen. |
| B. Geen inladende mapdelen | Opnemen met een vaste tijdstap (1/60 s, geen echte klok) en voor elk beeld wachten tot tegels, gebouwen, wegen en de geometrie-worker klaar zijn; zie "Controle van het beeld". |
| C. Audio zonder dips | Eén mix per trailer met ducking in plaats van losse stukken; alleen schone stukken van de Gemini-nummers uit `game/audio/gmusic`; eigen effecten uit ffmpeg-synthese; de stemmen zijn de bestaande opnames van het spel (geen nieuwe TTS). |
| D. Montage | Snijden op de maat (135,469 en 119,474 bpm), hook binnen 3 s, opbouw, slotkaart met "GDE Groningen – Zomer vol misdaad" en de 18+-aanduiding, geen echte merken of personen, geen namen van testers (alleen "NatusPella"), geen HUD of debug in beeld. |
| E. Controle | Dit document, de rapporten per trailer in `controle/` van het pakket en de beeldbladen (één beeld per seconde). |

## Bron en instellingen

- Branch `trailers-2026-11-06` (worktree), gebaseerd op main `c0326215`; de game is gestaged met `node desktop/build.mjs`
  en een **opnieuw gebouwde wereld** (provincie: 4.109 tegels in 69 pakketten, 397.738 gebouwen; de wereld is data en
  hoort bij de build). De gebruikte cijfers komen uit een verse `scripts/stats/schaal.mjs`-meting (o.a. 2.955 km²,
  196 dorpen, 370.145 gebouwen, 23 minigames/activiteiten, 30 voertuigmodellen, 1.450 dialoogregels, 35 verhaalmissies,
  76 cutscenes).
- Opnemen: Chrome 157 met het spel op een lokale HTTP-server, venster 1920x1080 op het primaire scherm (zichtbaar
  houden; het blijft op de voorgrond), `?stil&autoplay=7&noattract&preset=…`, `Emulation.setDeviceMetricsOverride`
  op precies 1920x1080, elk beeld een screenshot (JPEG kwaliteit 100, alleen voor miniaturen PNG) die naar ffmpeg gaat.
  Wegwerpprofiel per sessie. Eén opname tegelijk.
- Wat het spel zelf toont: de ondertitels en naamkaarten van de filmpjes, de menu's en de wereld. Er is geen aparte
  trailer-HUD. De HUD staat uit; de doelmarkeringen van het spel zijn verborgen. De bijschriften (tekstkaarten en
  cijfers) worden als apart spoor opgenomen en in de montage over het beeld gelegd.
- Alle gesproken regels zijn bestaande opnames uit `game/audio/voicelines`; regels zonder opname staan alleen als
  ondertitel. De muziek is `Zomerse_droom_in_de_Stad` (gameplay) en `Goudgeld_op_de_oprit` (verhaal), met eigen effecten
  (zoefjes, klappen, regen, motor, bellen, klok, camerasluiter).

## Wat er sinds de vorige trailers bij is gekomen

- **Nieuw in de gameplaytrailer:** de boerderij (percelen, teeltplan, dagprijs), golf pass-and-play met twee spelers
  ("2 spelers: om de beurt, de verste bal slaat"), de fotomodus (vrije camera, filter, raster), de menu's Spullen en
  Loopbanen, de herziene Samen-spelen-hub (waar speel je, met wie, starten) en de nieuwe garage met 3D-voorbeelden.
- **Kaart:** de provinciekaart zoomt van heel Groningen naar de stad, zonder het "Zo werkt de kaart"-paneel (dat is
  voor de opname weggeklikt); "16% van Grunn verkend" staat in beeld.
- **Verhaaltrailer:** de marktscène is opnieuw in twee fragmenten opgenomen (streamer, torenwachter); de keukenscène
  is de nieuwe versie (de poes is weg, de radio staat er). Sinds de vorige ronde hebben meer verhaalregels een stem
  (744 van de 1.450); de trailer gebruikt 22 bestaande stemopnames.
- **Cijfers:** de overlays komen uit de verse projectmeting; er staat geen getal hard in een plan. Bij "Samen spelen"
  staat "tot vier spelers" (het spel ondersteunt tot vier; in beeld zijn er twee).

## Controle van het beeld

- **Vaste tijdstap en wachten op de wereld:** voor elk opgenomen beeld loopt het spel op 1/60 s en wacht de opname tot
  er niets meer te streamen valt. Per clip staat in het zijbestand (`<clip>.json`) hoeveel tussenbeelden nodig waren en
  elke verandering in de scène-handtekening. De clips zijn opnieuw bekeken door twee controleurs (steekproeven van 2 tot
  6 beelden per clip, binnen het montagevenster).
- **Gevonden en opgelost in deze ronde** (met de fixes in `shots/*.page.js`):
  - de achtervolgingsclip stond stil in een doodlopend achterpad en had daarna bloed en een aangereden voetganger in
    beeld; nu een hoge aerial-achtervolging met de hele route vrij (geen voetgangers/bloed), snelheid 15,1 m/s;
  - de boot was een omgebouwde verkeersboot (plat dek met banken); nu een eigen speedboot met romp en wake;
  - de brug ging niet open (dek bleef bezet); nu gaat de klep echt omhoog;
  - de heli kwam pas na de snede in beeld en er hing een grote wolkpolygoon; nu alt 52 m en de heli vanaf ~1 s;
  - de slotachtervolging dook door een gevel; nu een hoge pullback aan het eind;
  - het kaartscherm toonde het hulpvenster "Zo werkt de kaart"; dat wordt nu weggeklikt;
  - de "haven"-vlucht vloog landinwaarts; nu noordwaarts over de haven/Eems;
  - de verhaaltrailer: de marktscène werd door het 20 s-wandkloknet in `cinematics.js` afgekapt (Chrome doet ~0,1-0,4 s
    per beeld, dus de scène stond na 20 s wandklok nog onder 2 s scènetijd); opgelost met een pre-settle vóór de scène
    en twee korte fragmenten met `from > 0`.
- **Automatische controle** (`check_video.mjs`, met de sneden uit het montageplan als bekende sneden): 0 dubbele beelden
  in beide trailers, zwart alleen in de fade van begin en einde. De gemelde "harde sneden" zijn de bedoelde
  camerasneden binnen de opnames (de camera's knippen binnen een clip, bijv. in de achtervolging en de cutscènes).
  De "pop-in verdacht"-lijst (41 en 33 plekken) bestaat vooral uit die sneden en uit snelle beweging langs gevels; de
  grootste verschillen zijn bekeken (twee opeenvolgende beelden en hun verschil): geen tegel of gebouw dat ineens
  verschijnt. Dit is dus een controle met het oog op de verdachte plekken, geen bewijs per pixel.
- **Beeldbladen:** per trailer één beeld per seconde in `controle/beeldbladen-…/` (8 bladen per trailer).

## Controle van het geluid (`check_audio.mjs`, per 100 ms, vastgehouden omhullende van 300 ms)

| | Gameplaytrailer | Verhaaltrailer |
|---|---|---|
| Duur | 86,4 s | 87,3 s |
| Geïntegreerde luidheid | -14,1 LUFS (doel -14 ±1) | -14,1 LUFS |
| True peak | -1,7 dBTP (max -1) | -1,5 dBTP |
| Dalingen > 6 dB zonder reden | 0 van 0 | 0 van 83 mogelijke |
| Sprongen > 6 dB zonder reden | 0 van 2 mogelijke | 0 van 38 mogelijke |
| Stiltes > 0,3 s buiten bedoelde pauzes | 0 | 0 |
| Luidheidsbereik (LRA) | 2,3 LU | 3,0 LU |

"Een reden" staat in het allow-bestand dat de montage schrijft: begin en einde (fades), de muziek die binnenkomt, de
ducking onder elke stem, bewuste klappen (impact) en hun uitklinking, en de snede naar de titelkaart. Elke stem krijgt
een eigen niveau (-15 LUFS) en de muziek zakt er 4 tot 5 dB onder. De grafieken staan in `controle/`.

## Niet gecontroleerd

- Niet beluisterd door een mens: de geluidscontrole is meetbaar (zie boven), het oordeel over smaak en afmeting van
  muziek en stemmen niet.
- De trailers zijn niet op een tv, telefoon of in YouTube zelf bekeken; de leesbaarheid van de ondertitels is op 1080p
  beoordeeld in de beeldbladen.
- De bewegende beelden zijn niet beeld voor beeld bekeken: er zijn steekproeven per clip genomen en de automatische
  controle draaide; snelle flikkeringen tussen de steekproefbeelden zijn niet uitgesloten.
- De opnames zijn via de Chrome-route gemaakt, niet met Electron: de tussenbeelden zijn JPEG (kwaliteit 100), de clips
  H.264 crf 10. Kleine verschillen in kleur/AA ten opzichte van de Electron-route zijn mogelijk maar niet vergeleken;
  een waterfacet-effect (grote lichte driehoeken op het water) blijkt ook in de oude Electron-opname te zitten en is dus
  de stijl van het spel, geen rendererfout.
- De eerste seconde van de nieuwe achtervolgingsclip is vrij steil top-down (veel dak in beeld); goedgekeurd, maar het
  is een smaakpunt.
- Verhaaltrailer: de spoilerkeuze (geen twist, geen finale) is op de regels van het script beoordeeld, niet door een
  speler die het verhaal niet kent.
- In de boerderijclip valt de categorie "Eten" in het scherm net onder de vouw; de clip toont percelen, teeltplan en
  loonwerker. In de kaartclip verschijnt rechtsboven even de spel-eigen hoverinfo van de kaart (bewust zo gelaten).

## Opnieuw maken (kort)

```bash
# wereld + game stagen (eenmalig, ~20 min op deze machine)
node desktop/build.mjs

# clips opnemen (Chrome-route, één sessie per set; zie scripts/trailer/README.md voor de volledige uitleg)
node scripts/trailer/chrome_run.mjs --shots=verhaal,gameplay --only=<clips> --out=<map buiten de repo> --game-dir=desktop/build/game
node scripts/trailer/chrome_run.mjs --shots=captions --args=work/<trailer>.captions.json --out=cap-… --game-dir=desktop/build/game

# plannen, monteren en controleren
node scripts/trailer/plans/make_plan.mjs  scripts/trailer/plans/gameplay.list.json --cijfers=<cijfers.json> --out=work/gameplay.json
node scripts/trailer/plans/make_story.mjs scripts/trailer/plans/verhaal.list.json  --cijfers=<cijfers.json> --out=work/verhaal.json
node scripts/trailer/montage.mjs work/gameplay.json --out=work --game=game
node scripts/trailer/montage.mjs work/verhaal.json  --out=work --game=game
node scripts/trailer/check_video.mjs work/<naam>.mp4 --out=work/controle --cuts=<snijtijden uit plan.resolved.json>
node scripts/trailer/check_audio.mjs work/<naam>.mp4 --out=work/controle --allow=work/<naam>.allow.json
node scripts/trailer/contact_video.mjs work/<naam>.mp4 --out=work/controle --every=1
node scripts/trailer/package.mjs --out=<pakket> --work=work
```
