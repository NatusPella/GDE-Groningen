# Godot (C#) in de browser: onderzoek

Stand 28-12. Doel (eigenaar): een volledig werkende browserbuild, met Samen spelen, eerst lokaal en later op GitHub
Pages. Loopt naast 0.75.0 en blokkeert die niet. Er is in dit onderzoek niets gedownload of geïnstalleerd; er is
**nog geen webbuild gemaakt of in een browser gestart**.

## Oordeel

- **Bouwen:** kan alleen met een niet-officiële route. Officiële Godot exporteert geen C# naar het web.
- **Download:** haalbaar als de wereld per tegel wordt opgehaald. De hele wereld past niet op GitHub Pages.
- **Geheugen:** **niet haalbaar zoals het spel nu is.** Dit is het grootste risico, samen met de snelheid van de
  Mono-interpreter (de desktop draait met JIT; dat verschil is niet gemeten).
- **Samen spelen:** haalbaar via WebRTC, met een extra onderdeel voor desktopspelers.

Advies: eerst een proef van één week (stap 1 en 2 van de werklijst) die geheugen en beeldsnelheid in de browser
meet, vóór er aan opslag of netwerk wordt gebouwd.

## Routes (stand 28-12, van de openbare pagina's gelezen)

| | A: community-fork | B: zelf bouwen uit de PR |
|---|---|---|
| Bron | `ComplexRobot/godot-dotnet-web-export` | concept-PR `godotengine/godot#106125` |
| Godot | 4.8-stable (release 10-12-2026), onze versie | `master` van 2025; zelf bijwerken naar 4.8 |
| .NET | project moet `net9.0` zijn | idem |
| Stand | derde partij, één beheerder, onofficieel | al die tijd concept; eigen handwerk in de geëxporteerde `.js` |

Gemeld door beide: invariante globalisatie, trimming, Mono-interpreter, geen GDExtensions, de hoofdthread mag niet
blokkeren, threads vragen COOP/COEP, alleen de Compatibility-renderer. Een template zonder threads bleef volgens
een melding in de PR op 100% hangen (niet zelf geprobeerd). De Godot-stichting schrijft in issue #70796 (juni
2026) zelf oplossingen voor C#-web te onderzoeken.

**Open risico:** de officiële GodotSharp 4.8.0 ondersteunt alleen `net10.0` (hier vastgesteld met een proefbuild),
terwijl de fork `net9.0` vraagt. Welke GodotSharp de fork meelevert is nog niet bekeken. De desktop blijft op de
officiële editor en `net10.0`; het web wordt dus een tweede doel in de `.csproj`.

## Bevindingen in onze code

Gemeten met de platformanalyse van de .NET-SDK (`SupportedPlatform browser`, op een kopie) en een proefbuild tegen
een oudere .NET. `net9.0` zelf is niet geïnstalleerd, dus een echte `net9.0`-build is nog niet gedaan. `Gde.Game`
is niet tegen een oudere .NET gebouwd.

### .NET 10 en C# 14 tegenover `net9.0`

- C# 14 zelf is geen probleem als SDK 10 het web bouwt.
- **Opgelost:** `array.Reverse()` bindt op `net9.0` met C# 14 aan `MemoryExtensions.Reverse` (geeft niets terug);
  drie plekken in `VaarNet`.
- Open: `JsonDocumentOptions.AllowDuplicateProperties` bestaat alleen in .NET 10 (`Gde.Net` 3 plekken,
  `Saving` 3, `JsonCodecs` 1). Het weert dubbele sleutels uit saves en netberichten; niet zomaar weglaten, maar op
  `net9.0` zelf controleren.

### Wat in de browser niet bestaat

| API | Waar | Gevolg |
|---|---|---|
| `BrotliStream` | `Gde.World/BakedTile.cs` | **geen enkele tegel leesbaar.** Kiezen: uitpakken via Godot (`Compression.Mode.Brotli`, nog te proberen op web) achter een naad in `Gde.World`, of de webwereld met Deflate bakken |
| `AesGcm` | `Gde.Net/Crypto.cs`, `SecureTransport.cs` | Samen spelen |
| `ECDiffieHellman` | idem | Samen spelen |
| `UdpClient`, `Dns` | `Online/Stun.cs` | vervalt op het web (WebRTC doet dit zelf) |
| `Process`, `PosixSignalRegistration`, `Console.ReadLine`, `Thread.Start`, `ManualResetEventSlim.Wait` | `FrameStats`, `ServerNode`, `Main.Bot` | alleen meting, server en bot: op het web uitsluiten |
| enkele opties van `HttpClientHandler` | `HttpLiveSource`, `ReleaseNotice` | op het web Godots `HttpRequest`; de versiemelding vervalt |

SHA-256, HMAC, PBKDF2, HKDF en `RandomNumberGenerator` werden niet gemeld. `ClientWebSocket` en `HttpClient`
werden ook niet gemeld, maar leunen op de JavaScript-koppeling van .NET, die in de ingebedde Mono van Godot
mogelijk ontbreekt: reken op `WebSocketPeer` en `HttpRequest`.

### Globalisatie, JSON, reflectie

- **Opgelost:** `CultureInfo.GetCultureInfo("nl-NL")` gooit onder invariante globalisatie; alle aanroepen gaan nu
  via `Gde.Core.DutchCulture` met een eigen terugval (getest tegen de echte `nl-NL`).
- `LiveTrains` valt zonder tijdzonegegevens terug op vast UTC+2: in de winter loopt de live dienstregeling dan een
  uur scheef. Nog te controleren.
- Ongeveer 45 aanroepen van `JsonSerializer.Deserialize` met reflectie. In de webbuild:
  `JsonSerializerIsReflectionEnabledByDefault` aan en onze assembly's als trimmer-root. Geen codewijziging tot een
  proefbuild anders zegt.

### Threads en blokkeren

Met threads (dus COOP/COEP) kan `Task.Run` blijven; wachten op de hoofdthread blijft gevaarlijk. Na te lopen:
`GameSession.Modules` (laden), `TerrainWorld.Loading`, `NavStreaming.Wait`, `CountrysideSystem`,
`ProvinceSideJobWorld`, `GreenField`, `BrokerConnection.Dispose` (`_run.Wait`), `LanGame.LeaveAndWait`
(`Thread.Sleep`-lus), `AtomicFile` (`Thread.Sleep`). `TileStreamer` wacht alleen op wat al klaar is.
GitHub Pages kan geen headers zetten; daar is `coi-serviceworker` nodig.

### Bestanden

Het spel leest met `System.IO` uit losse mappen (`data-src`, `text`, `game/audio`, `game/models`, de wereld);
ruim honderd `File.ReadAllText`/`Exists`/`OpenRead`-aanroepen, en `GamePaths` zoekt naast het programma. In de
browser is dat een bestandssysteem in het geheugen (opslag `user://` in IndexedDB). Voorstel, met de minste
ingrepen:

1. kleine vaste gegevens (`data-src`, `text`, modellen, wereld-json) als een paar pakketten bij het starten;
2. tegels, interieurs en geluid pas ophalen als ze nodig zijn: de streamer vraagt ze aan en leest ze als ze er
   zijn; uit het geheugen weghalen bij het ontladen; bewaren in de Cache API van de browser;
3. één plek in `GamePaths` die op het web de virtuele map geeft.

## Downloadgrootte en hosting

| Onderdeel | Grootte |
|---|---|
| Wereld, alles (6.100 tegelbestanden en meer) | **2,65 GB**, al gecomprimeerd (nog eens zippen geeft 2%) |
| waarvan dichtbij-tegels | 2,34 GB, grootste bestand 11 MB |
| Geluid (`game/audio`, 15.800 bestanden) | 587 MB (stemmen 339, muziek 160) |
| `data-src`, teksten, modellen | ongeveer 35 MB |
| Start in Stad: tegels binnen 1,6 km | 78 MB (14 tegels) |
| verre ring 5 km, horizon, kaartplaatjes | 7,5 + 18 + 4,5 MB |
| Eerste keer spelen, schatting met de motor, interieurs en eerste geluid | **150 tot 250 MB** |

Er is één wereld, de provincie; geen aparte stadsvariant.

GitHub Pages staat per site 1 GB toe (en zo'n 100 GB verkeer per maand, een zachte grens). De wereld past er dus
niet op, en de JavaScript-versie staat daar al. Keuzes voor de eigenaar (nieuwe externe dienst of werkwijze:
besluit en ADR):

- externe objectopslag met CORS (bijvoorbeeld Cloudflare R2; voorwaarden en prijzen niet nagekeken);
- de wereld verdelen over extra Pages-repo's onder hetzelfde adres (geen CORS nodig, maar tegen de bedoeling van
  Pages in);
- GitHub Release-bestanden zijn geen optie: die kan een webpagina niet ophalen (geen CORS; niet zelf getest).

Lokaal is dit geen probleem: een klein servertje met de COOP/COEP-headers naast de wereldmap.

## Geheugen

WebAssembly kent hoogstens 4 GB, en tabbladen halen dat in de praktijk niet altijd. Op de desktop (RTX 3060,
1280x720):

| Meting | Waarde |
|---|---|
| Werkset van het proces, 12 s na start, beide renderers | 2,7 tot 3,3 GB (privé 3,8 tot 6,7 GB, met stuurprogramma) |
| Compatibility, kwaliteit Laag, Grote Markt | werkset 3,2 GB: Laag scheelt niets |
| Beheerde heap (benchrapporten van Forward+, Hoog/Middel, van 28-12) | 0,9 tot 2,2 GB |
| Videogeheugen (idem) | 1,2 tot 2,1 GB |

In de browser komt daar het bestandssysteem in het geheugen bij. Zonder fors dieet (doel: heap onder 1 GB, totaal
onder 2 GB) start het niet betrouwbaar. Telefoons vallen af. Wat de heap vult is niet uitgezocht (wegennet,
routeplanner, gebouwenindex en hoogterasters zijn de verdachten).

## Compatibility-renderer (bekeken op de desktop)

Beeld: `docs/godot-web-renderers.jpg` (links Forward+, rechts Compatibility).

- Veel donkerder: grond, gevels en gezichten.
- **Auto's zijn zwart.** `VehicleModels.Pack` stopt de lakkleur als 24-bits getal in één float; Compatibility
  bewaart instantiedata in halve floats, die dat niet kunnen. Waarschijnlijke oorzaak, nog niet bewezen. Haar- en
  huidkleur van personen (`character.gdshader`, ingepakt in `INSTANCE_CUSTOM`) wijken om dezelfde reden af.
  Oplossing: over meer kanalen verdelen met kleine getallen (ook goed voor de desktop, maar apart te testen).
- Gras is zwart, weilandpalen ontbreken in beeld, verre bomen zijn bleek. Oorzaak niet uitgezocht.
- Water, lucht, HUD en kaart zijn in orde.
- **Opgelost:** de waarschuwingen over MSAA 2D en schermruimte-AA (`EdgeSmoothing`). Gevolg: in Compatibility
  blijft alleen MSAA 3D over (stand Zacht heeft dan geen kartelbestrijding).
- SSAO, SSIL, SSR, gloed en schaalfilters zijn niet apart vergeleken. Nacht, regen, binnen, films en menu's zijn
  **nog niet bekeken** (`--hour=23` gaf geen nachtbeeld in deze opname).

## Samen spelen

Vanuit een browser kan geen ENet of UDP, dus ook geen LAN-zoeken en niet meedoen op IP-adres.

- **WebRTC-datakanaal** als tweede `ITransport`, naast ENet. De host neemt beide aan; desktop onderling blijft
  ENet. In de browser is WebRTC ingebouwd; de desktop heeft de GDExtension `webrtc-native` nodig (per platform).
- Signalering blijft via de brokers (WSS) en de bestaande versleuteling; STUN doet WebRTC zelf. Geen eigen
  doorgeefserver; net als nu zonder TURN lukt niet elk netwerk.
- De versleuteling blijft gelijk aan de desktop: `AesGcm` en ECDH P-256 via WebCrypto (`JavaScriptBridge`,
  asynchroon, dus de handdruk moet daarop wachten) of via BouncyCastle (synchroon, een download).
- De wereld van web en desktop moet dezelfde `index.json` hebben (dat controleert `LanGame` al).
- Een host in een verborgen tabblad staat vrijwel stil; hostwissel moet dat opvangen.

## Werklijst

Maat: S is een paar bestanden, M een onderdeel, L een eigen spoor van meerdere rondes, XL onzeker en groot.

| # | Werk | Maat |
|---|---|---|
| 1 | Route A lokaal: web-doel in de `.csproj` (`net9.0`), export-preset, `net9.0`-fouten oplossen, leeg spel en daarna titelscherm in de browser | M |
| 2 | Proef: één tegelgebied laden (Brotli-naad), geheugen en fps meten; **stop of door** | M |
| 3 | Geheugendieet: heap uitzoeken, kleinere straal en caches op web, alles wat nu in één keer laadt streamen | XL |
| 4 | Bestanden over HTTP met cache, ontladen, laadscherm | L |
| 5 | Blokkeren en threads nalopen | M |
| 6 | Compatibility: auto- en personenkleuren | S |
| 7 | Compatibility: licht, gras, palen, bomen, nacht en binnen nalopen met beelden | L |
| 8 | Geluid in de browser (laden op aanvraag, starten na een klik, voorlezen) | M |
| 9 | Versleuteling op web, met tests tegen de desktopkant | M |
| 10 | WebRTC-transport, desktop-extensie, lobby, testbank web met desktop | L |
| 11 | Overig: live gegevens (CORS nog testen), versiemelding uit, opslag en import, volledig scherm, muis vangen | M |
| 12 | Pages: hosting van de wereld, `coi-serviceworker`, ADR's (externe opslag, webrtc) | M |

## Wat nu gedownload moet worden

Niets hiervan is opgehaald. Groottes zonder bron zijn niet nagekeken.

### Route A (aanbevolen om mee te beginnen)

1. `Godot_v4.8-stable_mono_web_export_win64.zip`, **156.364.669 bytes**, van
   `https://github.com/ComplexRobot/godot-dotnet-web-export/releases/download/4.8-stable/Godot_v4.8-stable_mono_web_export_win64.zip`.
   Uitvoerbare bestanden van een derde: alleen met akkoord van de eigenaar, in een eigen map, met een
   wegwerpprofiel. Of de websjablonen erin zitten is na het uitpakken te controleren.
2. .NET-workload `wasm-tools-net9` (`dotnet workload install wasm-tools-net9`, van Microsoft/nuget.org). Grootte
   niet gemeten; reken op enkele honderden MB.
3. NuGet-pakketten die de eerste web-build ophaalt (nuget.org): `Microsoft.NETCore.App.Ref` 9.0 en de
   runtimepakketten voor `browser-wasm`. Grootte niet gemeten. `godot/nuget.config` kent nu alleen de pakketten
   van de officiële editor en moet voor het web een eigen bron krijgen.

Later: `coi-serviceworker` (github.com/gzuidhof/coi-serviceworker, enkele KB), `webrtc-native`
(github.com/godotengine/webrtc-native, releases) en eventueel `BouncyCastle.Cryptography` (nuget.org).

### Route B (alleen als A niet deugt)

- Broncode van Godot (github.com/godotengine/godot) en de tak van PR #106125.
- Emscripten SDK (github.com/emscripten-core/emsdk), ruwweg 1 GB of meer na installatie (schatting).
- SCons (`pip install scons`, klein). Python en Visual Studio 2022 staan er al; of de C++-onderdelen erbij zitten
  is niet nagekeken.
- .NET-workload `wasm-tools-net9`, zoals bij A.
