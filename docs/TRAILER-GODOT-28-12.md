# Trailer van de Godot-versie (28-12)

Een trailer van 72 seconden, 1920x1080 op 60 fps: de beelden komen uit het spel zelf (Godot), de montage en de
export uit FilmCraft. Video's staan niet in git.

## Wat beter moest dan de vorige trailers

De gameplay- en de verhaaltrailer (beide van de JavaScript-versie, `docs/TRAILER-*.md`):

- openen traag (een torenshot; twintig seconden zittende pratende hoofden), dus geen haak in de eerste drie seconden;
- tonen veel menuschermen (ongeveer een vijfde van de gameplaytrailer) en kleine, stilstaande figuren;
- zijn donker en vlak, met kleine tussentitels;
- snijden niet op de maat van de muziek.

## Script

Muziek: `game/audio/trailer/trailer_gameplay.mp3` (Moi Grunn, 90s Trailer Edit, door de eigenaar voor deze trailer
gemaakt; zie `docs/MUZIEK-FLOW-30-11.md`), gemeten op 100 BPM: een tel is 0,6 s, een maat 2,4 s; alle sneden vallen op
een tel. Het nummer start waar de beat inzet (9,58 s). Daardoor valt het refrein (nummer 40,8 s) op RIJD. BOER. VAAR.
VLIEG. (trailer 31,2 s), de korte stilte op de laatste dorpen en de terugkeer van het refrein op de eindkaart (64,8 s).
Op 69,6 s zakt het nummer in en dooft het uit. Stemmen en effecten komen uit de repo; er is geen nieuwe TTS en niets
gedownload.

| Tijd (s) | Beeld | Titel | Geluid |
|---|---|---|---|
| 0-4,8 | Achtervolging op de ring bij laag licht | ZOMER VOL MISDAAD (op 3,0) | Tessa: er komt een politieauto aan |
| 4,8-14,4 | Martinitoren, Grote Markt, Forum, Groninger Museum, Vismarkt | GRONINGEN. | Rikus over Grunn |
| 14,4-31,2 | De aankomst in Paddepoel en twee zinnen van Tessa (`opening-4`) | TWEE VRIENDEN. NUL BANEN. | De film zelf |
| 31,2-48 | Auto, bus, fietsers, brommer, trekker, maaidorser, rondvaartboot, speedboot, helikopter | RIJD. BOER. VAAR. VLIEG. | Refrein, spelgeluid |
| 48-52,8 | Nachtrit in een bui, ambulance in onweer | WEER OF GEEN WEER. | Tammo en Tessa: code rood; donder vanaf 52,2, na hun zinnen |
| 52,8-57,6 | Vier spelers op brommers en op een plein, met naamlabels | SAMEN SPELEN. | Spelgeluid |
| 57,6-64,8 | Bourtange, Winsum, Appingedam, Zoutkamp, Lauwersoog | HEEL GRONINGEN. | Muziek, de stilte voor het slot |
| 64,8-72 | De stad in de avond, eindkaart | Logo, slogan, 18+, NatusPella | Refrein; op 69,8 Tammo: kon minder |

Bewust niet in de trailer: de frietwagen als doel, de kraak, de kus en de finale (canon 21-11 en 23-11), geen
menuschermen, geen minderjarigen en geen getoond geweld.

## Opnieuw maken

Vanuit de repo, met een gebouwd en geïmporteerd spel (`dotnet build -m:1` in `godot/src/Gde.Game`, daarna
`--headless --import`):

```
node godot/tools/trailer/record.mjs --out=<map> --godot=<console-exe> --data=<gebakken wereld> city province films road work samen
node godot/tools/trailer/cards.mjs <map>/cards
node godot/tools/trailer/edit.mjs --clips=<map>/clips --cards=<map>/cards --out=<map>/GDE-trailer-v1.mp4
```

- `record.mjs` opent één spelvenster (op een gedeelde machine starten via `slot.sh game node ...`), neemt op onder Movie Maker (vaste 60 fps, met
  geluid) en laat per shot één mp4 achter. Een los shot neem je op met zijn naam (`record.mjs ... martini`).
- De shots staan in `godot/tools/trailer/shots.mjs`, de montage in `godot/tools/trailer/edit.mjs`. `edit.mjs`
  schrijft naast de video het volledige FilmCraft-script (`.jsonl`) en het project (`.fcproj`).
- Het spel kreeg hiervoor in het trailerplan (`TrailerPlan`): weer, voertuigen en mensen op een vast pad of een
  route, een volgcamera en een stuk uit een tussenfilm. Verkeer uitzetten in een shot vraagt `--cheats`.

## Later opnieuw opnemen

Na het mergen van meer werk zijn deze shots het eerst aan de beurt:

| Wat verandert | Shots |
|---|---|
| Nieuwe herkenningspunten | `martini`, `grotemarkt`, `forum`, `vismarkt`, `museum`, `bourtange`, `appingedam` |
| Plassen en weer | `nachtrit`, `onweer` |
| Fietsen | `fietsers` |
| Modellen (voertuigen, mensen) | `chase`, `auto`, `bus`, `motor`, `scooters`, `plein`, de films |

## Stand op 31-12

Alle shots zijn opgenomen en per shot op beelden bekeken; de trailer (72 s) is gemonteerd en geëxporteerd naar
`.scr/trailer/GDE-trailer-godot-31-12-v3.mp4` (niet in git). Muziek: het origineel van de 90s Trailer Edit
(`01-trailer-edit-90s.m4a`, hetzelfde nummer met dezelfde timing als het bestand in de repo), aan `edit.mjs` mee te
geven met `--music`.

De opname tekent op echt 1920x1080 (venster zonder rand, `--quality=ultra --edges=extra`); eerder rekte Movie
Maker een venster van 640x360 op. `record.mjs` stopt als de tekenmaat kleiner is en schrijft die naast elke clip,
en `edit.mjs` weigert materiaal onder 1920x1080.
Stemmen staan op een eigen geluidsspoor, los van de effecten. `edit.mjs` stopt als een gesproken zin (ook uit de
films) wordt afgekapt, overschreven of door een andere stem of effect wordt overlapt (`--print-lines` toont ze).

Nog open:

- De filmshots (`aankomst`, `krentenbol`, `nulbanen`, uit `opening-4`) zijn opgenomen van de films zoals ze nu op
  `main` staan. **Opnieuw opnemen na de nieuwe openingsfilms** (`godot/opening-film`), met nieuwe tijden.
- Zwakker: in `nulbanen` kijkt de film een paar seconden naar Tessa's rug; `speedboot` heeft een strakke witte
  hekgolf; de trekker en de maaidorser rijden over gras, niet over een akker; in `heli` is de eerste seconde een
  leeg stuk grond te zien.
- `TrailerPlanTests` en de beluistering van de geluidsmix door een mens zijn niet gedaan.
