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

### Volgende montage (v5): opbouw, misdaad en grap

Regels voor de volgende opname: nooit meer dan twee luchtshots na elkaar, per dorp of plek een shot op straathoogte,
in elke akte mensen die iets doen, en de shots in akte drie worden korter (2,4, dan 1,2, dan 0,6 s op de beat) tot de
stilte voor de eindkaart.

| # | Akte | Shot | Maat | Wat erin gebeurt | Nieuw? |
|---|---|---|---|---|---|
| 1 | 1 | Lage zon boven de stad, camera zakt naar de ring | TW | Establishing, aansluitend op de achtervolging | ja |
| 2 | 1 | Wiel en zwaailicht, dan de achtervolging | C, HT | Politie haalt in, camera zwaait mee (`chase`) | close is nieuw |
| 3 | 1 | Tammo en Tessa in de auto | C | Wie er achtervolgd wordt | ja |
| 4 | 1 | Aankomst, krentenbol, nulbanen | M, C | De twee vrienden | na de openingsfilms |
| 5 | 2 | Auto, bus, motor, een close van stuur en bel | HT, C | Baantjes, van links naar rechts | deels |
| 6 | 2 | Oogst en trekker op de graanakker | HT | Werk | nee |
| 7 | 2 | Rondvaart met toeristen die naar de politieboot kijken | M | Grap: de gids praat door terwijl er een achtervolging langs vaart | ja |
| 8 | 2 | Vier vrienden op het plein | M | Zwaaien, dansen, foto, klappen (`plein`) | nee |
| 9 | 3 | Iemand fietst weg, de eigenaar rent er roepend achteraan | M | Misdaad zonder geweld | ja |
| 10 | 3 | Auto flitst langs het 30-bord, flitspaal gaat af | HT, C | Misdaad en grap | ja |
| 11 | 3 | Tammo eet rustig een eierbal; achter hem drie politiewagens | M | Grap, even stil in de muziek | ja |
| 12 | 3 | Nachtrit, onweer, scooters, speedboot, helikopter | HT | Versnellend naar het hoogtepunt | nee |
| 13 | 3 | Eindkaart op de avondstad | TW | 18+, NatusPella | nee |

Provincie: de dorpen gaan naar een blok van twee luchtshots plus een straatshot (Winsum of Appingedam op straathoogte).
Shots 9 tot en met 11 vragen nieuwe enscenering in `shots.mjs` en zijn nog niet geprobeerd.

### Beeldfoutenlijst 1-1 (per item)

| Shot | Punt | Stand |
|---|---|---|
| 5 | Oranje tekst boven de bus | Opgelost op `main`: de lijn staat in de bak voorop (proefopname gezien) |
| 7 | Taxibord, Tammo zonder uitstappen | Zit in de films; `godot/opening-film` pakt aankomst en taxi aan. Opnieuw opnemen na die merge |
| 7-9 | Tekstkaarten over gezichten, einde op achterhoofd | Niet aangepast: de films veranderen nog. Bij de volgende montage kaarten onderin en op andere momenten |
| 11 | Voorruit, leeg lijnbord, afvalbakken | Opgelost: donkerder voorruit en "Stadsdienst" in de bak; in de proef staat geen bak meer in beeld, wel een fietsenrek |
| 10, 12, 13, 16, 19 | Te donker | Uren aangepast. Auto, rondvaart en nachtrit duidelijk lichter; fietsers en motor rijden in de schaduw van gevels en blijven matig |
| 12 | Identieke fietsers, tas door been | Fietsers verschillen nu; de tas is niet meer gezien |
| 13 | Motor is een scooter | Opgelost: motorfiets. Een rok op een motor ziet er nog verkeerd uit (poppen, niet opgelost) |
| 14 | Steunpoot omlaag, door gras | Poot opgelost op `main`; de trekker rijdt nu door graan |
| 15 | Maaidorser oogst gras | Opgelost: graanakker bij -8448, -6399 |
| 16 | Rondvaart zonder passagiers | Opgelost in het spel: 14 plaatsen, passagiers op de banken |
| 17 | Witte plank in het kielzog | Opgelost: schuim in vlokken. Van dichtbij zijn de drie banen nog herkenbaar |
| 19 | Auto's in elkaar | Niet meer gezien in drie proeven; verkeer is willekeurig, dus geen bewijs |
| 20 | Witte balk, lantaarnpaal | Balk opgelost op `main`; camera verzet, ambulance vrij in beeld |
| 21 | Iedereen dezelfde man | Opgelost: ieder eigen uiterlijk, Tammo en Tessa hun eigen hoofd |
| 21, 22 | Naamkaartjes te groot, mensen staan | Opgelost: maat van het spel, ieder doet iets |
| 24, 26 | Bus en vrachtwagen op gras | Weg met de nieuwste wereldbake (Wierdaweg aanwezig; in Zoutkamp geen wagen meer op het gras) |
| 28 | Modderige eindkaart | Sluier over de achtergrond lichter (0,86 naar 0,55) |
| Opbouw | Achtervolging zonder spanning | Politie haalt in, camera laag en meezwaaiend |
| Opbouw | Herhaling luchtshots, geen misdaad, geen grap | In de shotlijst hierboven; nog niet opgenomen |
| Los gevonden | 30-borden toonden 03; regen bleef hangen in het volgende shot | Beide opgelost |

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
- Zwakker: in `nulbanen` kijkt de film een paar seconden naar Tessa's rug; in `heli` is de eerste seconde een
  leeg stuk grond te zien. De video v4 bevat nog de oude opnamen; de fixes hierboven zitten pas in een nieuwe opname.
- `TrailerPlanTests` en de beluistering van de geluidsmix door een mens zijn niet gedaan.

## Filmstand voor opnames (01-01)

`record.mjs --film [--shutter=2]`, alleen voor opnames; spelersinstellingen veranderen niet. Zonder `--film` is elke factor 1.

- 3D op 3840x2160 (supersampling 2x) met MSAA 4x, teruggeschaald naar 1920x1080; anisotropie 16x.
- Schaduwafstand 800 m, schaduwatlas 16384, SSAO en SSIL op ultra, SSR 128 stappen, geen mesh-LOD.
- Volle gevels, kleine delen en bomen tot 600-1100 m; figuren, voertuigen en gewassen 2,5x zo ver; verkeer en voetgangers 1,5x zo druk.
- 4 s aanloop per shot; ondiepe scherpte alleen waar een shot `sharp` (meter) heeft.
- `--shutter=N` neemt N keer zoveel beelden op en mengt ze (bewegingsonscherpte). Met 2 zie je dubbele randen, dus niet gebruiken; N=4 of hoger is niet geprobeerd.
- x264 preset slow, crf 12. Niet gedaan: SDFGI (kans op artefacten bij streaming).

Rendertijd op deze pc (RTX 3060, gedeeld met andere agents), per seconde film: ultra ongeveer 18 s, filmstand ongeveer 29 s, met `--shutter=2` ongeveer 49 s; wachten op een spelslot niet meegeteld.

Neem per shot op: de ruwe AVI van een lange groep wordt groter dan `trim.mjs` en AVI zelf aankunnen.

Proeffragment (12 s, zonder geluid): `film-proef-ultra.mp4` en `film-proef-film.mp4` in `.scr/trailer` van bouw-1226. De hele trailer wordt pas gerenderd na akkoord van de eigenaar.
