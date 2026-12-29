# Wow-lijst: wat een speler van vóór 0.75.0 het meest zal merken

Opgesteld 29-12-2026 op `godot/integratie-21`, uit de code en bestaande beelden. Er is niets gebouwd of gestart, dus
niets is opnieuw in beeld of in beweging bekeken (animatie, geluid en tempo zijn alleen uit de code beoordeeld). De
beelden kunnen achterlopen op de code. De vergelijking met andere open-wereldspellen (GTA V, Red Dead Redemption 2,
Cyberpunk 2077, Ghost of Tsushima/Yotei, Forza Horizon, Zelda) komt uit algemene kennis, niet uit nieuw onderzoek.

**Niet op deze lijst (loopt al):** zomerlicht en gras, interieurs, HUD, eerste 15 minuten, verhaalpresentatie,
filmpjes, haperingen, actieknoppen, wielen, gevoel van richten en geluid.

**Moeite:** S = klein, een of twee bestanden. M = meerdere bestanden of een nieuwe wereldbouw. L = baker- of modelwerk.

## Top 12, op zichtbaar effect per moeite

### 1. "Nieuw in 0.75.0" als beeldscherm (S)
Zwak: `Ui/Hud.News.cs` en `Ui/Logic/WhatsNew.cs` zetten tot 40 ruwe regels uit `CHANGELOG.md` in een scrollvak van
260 pixels achter een knop op de pagina "over". De regels onder `[Unreleased]` zijn alinea's met "in aanbouw, nog niet
uitgegeven", "de wereld moet opnieuw gebakken worden" en "Samen spelen: per speler". Een terugkerende speler leest dat
niet.
Doen: zes kaarten met elk een beeld uit het spel en één zin (nieuwe motor, hele provincie, verkeer en wegen, weer en
water, fotomodus, Samen spelen), meteen bij de eerste start, met "Ga kijken" die je erheen zet. Zoals de
"What's new"-kaarten van Forza Horizon en Cyberpunk 2.0. De changelog blijft eronder.

### 2. Een drukke Stad (S, met fps-meting)
Zwak: `BaseCrowd = 36` voetgangers binnen 150 m (`PedestrianSystem.cs`), 30 auto's en 16 fietsen per speler
(`TrafficSystem.cs`). Op `beeld-28-12/werkelijkheid/herestraat-na.jpg` lopen er drie mensen in de drukste winkelstraat;
op `beeld-29-12/herstel-wereld/grote-markt-ab-gekozen.jpg` is het plein vrijwel leeg.
Doen: drukte overdag in het centrum twee tot drie keer zo hoog (capaciteit is al 300), veel meer fietsers, groepjes,
ver weg goedkope figuren. Referentie: GTA V en Cyberpunk na 2.0, dichtheid per plek en uur. Instelling "Drukte op
straat" blijft voor zwakke pc's.

### 3. De nacht leesbaar en sfeervol (M)
Zwak: `beeld-29-12/p4-kennissen/1681-publiek-blijft-na-concert.jpg` is bijna zwart, figuren zijn silhouetten.
`beeld-27-12/figuur-nacht/nacht-rijden-na.jpg`: de grond is één donkerblauw vlak. Ramen zijn egale witte rechthoeken
(`beeld-27-12/visuals/na-avond.jpg`).
Doen: meer maan- en omgevingslicht in de schaduwen, lichtplassen onder lantaarns en etalages, warmere en wisselende
ramen, randlicht op de spelfiguur, natte-klinkerglans in het centrum. Referentie: Ghost of Tsushima en Cyberpunk: nacht
is blauw en leesbaar, niet zwart.

### 4. Zwevende witte stippen en wereldrommel weg (S)
Zwak: op de Grote Markt, het park en het water hangen witte bolletjes die als sneeuw of stof op de lens lezen (tegen
"altijd zomer"); op `grote-markt-ab-gekozen.jpg` staan ook een grote lichtblauwe en witte bol. Vermoedelijke bron van de
stippen: `Effects/SummerDrift.cs` (tot 200 pluisjes). Herkomst van de grote bollen: nog uit te zoeken.
Doen: kleiner, minder, alleen bij groen en wind, als pluis of blaadje herkenbaar.

### 5. Wereldmarkeringen en zwevende teksten rustig (S-M)
Zwak: paarse, gele en turkooizen ringen met palen domineren het beeld; losse witte teksten ("BOA voor een dag",
"Boerenmarktkraam", "Kermisexploitant") lopen door gevels en panelen
(`beeld-29-12/p6-plekken/grote-markt-noordwand-na.png`, `beeld-29-12/herstel-wereld/markt-na.jpg`).
Doen: alleen ringen binnen 15 tot 20 m, vervagen met afstand, naam pas als je ernaar kijkt. Referentie: RDR2 en Zelda
houden de wereld schoon. Stem af met de HUD-herziening als die dit al meeneemt.

### 6. Speelcamera die de wereld laat zien (M)
Zwak: te voet kijkt de camera schuin omlaag: veel lege bestrating, weinig lucht en gevels (`markt-na.jpg`,
`stadspark-na.jpg`). Bij rijden in smalle straten vult een muur de helft van het beeld (`nacht-rijden-na.jpg`); bomen
staan als grote groene veelhoeken voor de lens (`grote-markt-ab-gekozen.jpg`).
Al aanwezig: snelheid-beeldhoek, meehellen en zachte overgangen (`CameraLean.cs`, `CameraBlend.cs`).
Doen: lager en over de schouder, iets vooruitkijken, horizon hoger in beeld, gebladerte en palen doorzichtig maken als
ze tussen camera en speler staan. Referentie: GTA V en RDR2.

### 7. Gevels in het centrum (M-L)
Zwak: de Grote Markt heeft wit-grijze blokken met één raster zwarte gaten (`grote-markt-ab-gekozen.jpg`); de noordwand
leest als poppenhuis met open verdiepingen (`grote-markt-noordwand-na.png`). Dit is het ansichtkaartbeeld van het spel.
Doen: voor de twintig gevels rond Grote Markt en Vismarkt kozijnen met diepte, winkelpuien, luifels, dakranden en
kleurverschil per pand; glas spiegelt in plaats van de binnenkant te tonen. Alleen deze twee pleinen, niet de provincie.

### 8. Bomen (M)
Zwak: gladde veelvlakken op een stok, allemaal hetzelfde fris groen (`beeld-29-12/ring/01-a7-hoogkerk-na.jpg`,
`herstel-wereld/water-na.jpg`).
Doen: kruinen uit meerdere klompen met bladkaartjes aan de rand, drie tot vier soorten en tinten, zacht tegenlicht;
wind zit al in `Nature/tree.gdshader`. Low-poly mag, maar niet als dobbelsteen. Grootste winst per oppervlak na de
lucht.

### 9. Water en grachten (M)
Zwak: donkergrijs tot zwart en vlak, nauwelijks spiegeling van kade of lucht (`herstel-wereld/water-na.jpg`).
Doen: diepte- en oeverkleur, spiegeling van lucht en gevels (planaire of betere proefspiegeling in de grachten),
kielzog en kringen. `Atmosphere/water.gdshader` en `SkyProbe.cs` zijn het beginpunt. Referentie: elk top-openwereldspel
verkoopt zijn zomer met water.

### 10. Fotomodus die deelbare beelden maakt (S-M)
Al aanwezig: vrije camera, zeven filters, PNG opslaan (`Photo/PhotoMode.cs`).
Zwak: geen scherptediepte, tijd van de dag, kantelen, figuur verbergen of kader.
Doen: scherptediepte (Godot `CameraAttributes`), schuif voor zonnestand (alleen eigen beeld; in Samen spelen verandert
de tijd van de anderen niet), rol, ansichtkader "Groeten uit Grunn". Referentie: Ghost of Tsushima, Cyberpunk, Forza.

### 11. Eerste beeld bij Doorgaan (S)
Zwak: het titelscherm draait boven de wereld op het uur van dat moment (`Main.Title.cs`, `TitleCamera`); dat kan dus
grijs of zwart zijn. Daarna sta je direct achter je figuur.
Doen: titelbeeld op een vast gouden uur boven de Martinitoren, en bij Doorgaan dezelfde landing als na ziekenhuis of
arrestatie (`City/ArrivalShot.cs`, 4,5 s, over te slaan). Alleen presentatie; de spelklok verandert niet. Referentie:
de wisselshot van GTA V.

### 12. De Stad horen als ruimte (S-M)
Al aanwezig: kerkklok op het hele uur, terras, verkeer, water, straatmuzikant.
Zwak: nergens galm (geen `AudioEffectReverb` in `Gde.Game/Audio`): tunnel, poort, Martinikerk en steegje klinken als
het open veld.
Doen: galmzones per ruimte, carillondeun op marktdagen, meeuwen en duiven die hoorbaar opvliegen. Niet doen zonder
afstemming met het lopende werk aan het geluidsgevoel.

## Daarna
- **Straatoppervlak** (M): grote egale bakstenen vlakken en grasvelden; `Decal` wordt niet gebruikt. Putten, vlekken,
  onkruid, fietsenchaos, zwerfblad.
- **Figuren met gedrag** (M): zitten, kijken en terrassen bestaan al; op de beelden zijn banken leeg en staan groepjes
  stijf. Eerst punt 2, dan vaker praten, telefoneren, hond uitlaten, samen fietsen.
- **Overgangen** (S): de wipes (`Ui/ScreenTransition.cs`) ook bij slapen, reizen en winkel in en uit, met een
  tijdsverloop van de lucht.

## Opgemerkt, maar van lopend werk
- De lucht is op bijna elk dagbeeld egaal grijsbeige (`skyline-heel-ver.jpg`, `01-a7-hoogkerk-na.jpg`,
  `grote-markt-ab-gekozen.jpg`). Als het werk aan het zomerlicht de lucht niet meeneemt, is een blauwe lucht met
  stapelwolken de grootste winst van alles en hoort hij bovenaan.
- In `beeld-godot-regressie/opening.jpg` kijken figuren vlak voor de camera en staat een wit wandje als decor: voor het
  werk aan de filmpjes.

## Niet aanraden nu
SDFGI of gebakken globale belichting over de hele provincie, bewegingsonscherpte en een nieuwe figuurstijl: duur of
risicovol voor de fps, en minder zichtbaar dan het bovenstaande. Meet 2, 3 en 9 op een middelmatige pc.
