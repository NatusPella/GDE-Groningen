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

Opbouw: koude opening (establishing met de stem van de achtervolging erover), eerste akte de stad, tweede akte
het verhaal, derde akte wat je doet, coda de provincie en terug naar de stad. Alle sneden vallen op de tel (0,6 s).
Maten: TW = heel totaal, T = totaal, HT = halftotaal, M = medium.

| Tijd (s) | Shot | Maat | Doel | Waarom deze snede |
|---|---|---|---|---|
| 0-3,0 | `martini`, titel GRONINGEN. | TW | Establishing: waar zijn we | Tessa's politiezin loopt er al onder (J-cut) |
| 3,0-7,8 | `chase`, titel ZOMER VOL MISDAAD | HT | Haak: de belofte | Op de tel en de klap, direct na "Instappen"; kop-op |
| 7,8-9,6 | `grotemarkt` | T | Establishing van het centrum | Rust na de haak, Rikus begint |
| 9,6-10,8 | `fietsers` | M | Leven op straat | Van totaal naar dichtbij |
| 10,8-12,6 | `forum` | TW | Nieuwe plek eerst ruim | Nieuwe maat, op de eerste tel |
| 12,6-14,4 | `vismarkt` | T | Marktdag, zakt naar de straat | Sluit de stad af |
| 14,4-18,6 | `aankomst` | HT | Establishing Paddepoel, Tammo stapt uit | Tweede akte, muziek terug |
| 18,6-23,4 | `krentenbol` | M | Kennismaken met Tessa | Inkomen op de persoon na de plek |
| 23,4-31,2 | `nulbanen`, titel TWEE VRIENDEN. NUL BANEN. | M en over de schouder | De inzet | Twee-shot; snede voor Tessa's volgende zin |
| 31,2-33,6 | `auto`, RIJD. | HT | Derde akte begint | Op het refrein; kop-op, neutrale richting |
| 33,6-34,8 | `bus` | M | Meer verkeer | Kop-op, versnelt |
| 34,8-36,0 | `motor` | M | Zelf rijden | Richting naar rechts ingezet |
| 36,0-38,4 | `oogst`, BOER. | HT | Het land | Houdt naar rechts |
| 38,4-40,2 | `museum` | T | Establishing van het water | Adempauze en nieuwe richting |
| 40,2-42,6 | `rondvaart`, VAAR. | HT | Op dat water | Zelfde plek, dichterbij; vaart naar links |
| 42,6-44,4 | `speedboot` | HT | Open water | Houdt naar links, sneller |
| 44,4-48,0 | `heli`, VLIEG. | TW | Omhoog | Grootste maat aan het eind van de reeks |
| 48,0-52,8 | `nachtrit`, `onweer`, WEER OF GEEN WEER. | HT | Weer en nacht; Tammo en Tessa, dan donder | Licht slaat om op de maat |
| 52,8-55,2 | `scooters`, SAMEN SPELEN. | M | Samen | Dag terug, namen in beeld |
| 55,2-57,6 | `plein` | HT | Vier spelers op het plein uit akte een | Terugkeer op bekende plek |
| 57,6-64,8 | `bourtange`, `winsum`, `appingedam`, `zoutkamp`, `lauwersoog`, HEEL GRONINGEN. | TW en T | Schaal van de wereld | Steeds korter, de stilte voor het slot |
| 64,8-72 | `avond`, eindkaart met 18+ en NatusPella | TW | Afsluiten waar het begon | Terugkeer van het refrein; op 69,8 "kon minder" |

### Nog op te nemen (na de fixes aan voertuigen en wereld)

| Shot | Maat | Waarvoor |
|---|---|---|
| Openingsestablishing: lage zon, camera zakt van heel Groningen naar de ring | TW naar T | Eerste shot; sluit aan op de achtervolging in dezelfde richting |
| Achtervolging: close op wielen of zwaailicht, en Tammo en Tessa in de auto | C | Maatwisseling in de haak |
| Paddepoel van bovenaf voor de aankomst | TW | Nu begint akte twee op straathoogte |
| De drie filmshots uit de nieuwe openingsfilms, met een close van Tessa en van Tammo | M en C | Na `godot/opening-film` |
| Details: handen aan het stuur, trapper, roer, bel | C | De derde akte heeft geen enkele close |
| Instappen en wegrijden in een doorlopende beweging | M | Snijden op actie; met het huidige materiaal kan dat niet |
| Auto, bus, motor en oogst allemaal van links naar rechts | HT | Schermrichting zonder kunstgrepen |
| Trekker op een akker, niet door een hek | HT | Nu weggelaten |
| `heli` met zichtbare stad vanaf het eerste beeld; `speedboot` met een natuurlijke hekgolf | HT | Zwakke beelden |
| Per dorp een tweede, lager shot | HT | De provincie is nu alleen luchtbeeld |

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
`.scr/trailer/GDE-trailer-godot-31-12-v4.mp4` (niet in git). Muziek: het origineel van de 90s Trailer Edit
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
  hekgolf; de maaidorser rijdt over gras, niet over een akker; in `heli` is de eerste seconde een
  leeg stuk grond te zien.
- `TrailerPlanTests` en de beluistering van de geluidsmix door een mens zijn niet gedaan.
