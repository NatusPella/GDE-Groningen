# Godot Asset Store: zeventien assets beoordeeld voor de port

> **Naslag.** Onderzoek van 28-12-2026, geen besluit. De regels staan in [AGENTS.md](../AGENTS.md), de spec
> [`.specs-fire/standards/mechanica.md`](../.specs-fire/standards/mechanica.md) en [godot/AGENTS.md](../godot/AGENTS.md).

Er is niets gedownload, geïnstalleerd of uitgevoerd en er is geen account gemaakt. Bron: de winkelpagina's, de
gelinkte repositories (LICENSE en bestandslijst via de GitHub-API) en onze code op `godot/main` (`b22b2497c`).

## Hoe je de tabel leest

- **Oordeel:** *volledig overnemen*, *deels overnemen* of *zelf maken* (geïnspireerd door het asset).
- **Maat:** S (klein, een paar bestanden), M (een eigen onderdeel met tests en beeldcontrole), L (een systeem).
- **Past het technisch:** onze code is C#, de simulatie is deterministisch en zonder Godot
  ([ADR 0101](../.specs-fire/standards/adr/0101-lagenopbouw-godot.md), 0102, 0105). Een GDScript-addon kan alleen
  via `Call()` vanuit C# en hoort nooit in de simulatie. Shaders zijn taalonafhankelijk.
- **Renderer:** de port draait Forward+ op de desktop. Voor Android is niets ingesteld, dus daar geldt Godots
  standaard (Mobile).
- **Licentie:** onze code is GPL-3.0-or-later en de repo is publiek. MIT en CC0 kunnen erin. Licenties die
  herverspreiden van de bronbestanden verbieden, kunnen niet in git.

## Samenvatting

| # | Asset | Licentie (nagekeken) | Hebben we het al? | Oordeel | Maat | Prioriteit |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Aerodynamic Physics | MIT (repo) | Eigen arcadevlucht, zonder wind op vliegtuigen | Zelf maken: zijwind | S | 3, na akkoord |
| 2 | Scene Change Transition Effects | MIT (repo) | Alleen zwart in- en uitfaden | Zelf maken, samen met 9 | S | 1 |
| 3 | RumblePak | MIT (repo) | Ja, eigen trilmixer | Zelf maken: curves per trilling | S | 2 |
| 4 | Bounded Buoyancy | MIT (repo) | Deels: boten deinen los van het water | Zelf maken: boten volgen de golf | S | 2 |
| 5 | Phantom Camera | MIT (repo) | Grotendeels | Zelf maken: zachte wissel tussen camerastanden | S | 2 |
| 6 | Ovani Sound FX Starter Pack | Eigen licentie, los verspreiden verboden | 375 opnames CC0 en CC BY | Zelf maken: gaten vullen met CC0 | S | 3 |
| 7 | Road Generator | MIT (repo) | Ja, wegen uit echte data, vooraf gebakken | Zelf maken: alleen kruisingen in beeld nalopen | S | 3 |
| 8 | SimpleGrassTextured | MIT (repo) | Ja, `GreenField` | Zelf maken: gras buigt ook voor medespelers | S | 1 |
| 9 | Universal Transition Shader | CC0 (repo) | Nee | **Volledig overnemen** | S | 1 |
| 10 | Sunshine Clouds | MIT (repo) | Deels: wolken in de hemelshader | Zelf maken: mooiere wolken | M | 3 |
| 11 | Stylized Water Shader | EmacEArt, eigen licentie | Ja, `water.gdshader` | Zelf maken: lichtpatroon in ondiep water | S | 3 |
| 12 | RVCE Car Physics | MIT (alleen winkelpagina) | Ja, eigen rijfysica | Zelf maken: meetschermpje voor het afstellen | S | 3 |
| 13 | Wind VFX | Vefects, herverspreiden verboden | Nee | Zelf maken: zomerdeeltjes in de wind | S | 1 |
| 14 | Easy Shockwaves VFX | Vefects, herverspreiden verboden | Nee | Zelf maken, op de MIT-shader van BLASTLUX | S | 1 |
| 15 | Wind Driven Falling Particles | MIT (repo) | Nee | **Deels overnemen** (alleen de shader) | S | 1 |
| 16 | PYROLUX Lite | MIT op itch.io en GitHub, winkel zegt iets anders | Zwak: vuur is nu blokjes en een bol | **Deels overnemen** (shaders) | M | 2 |
| 17 | Free Fire VFX | Vefects, herverspreiden verboden | Zwak | Zelf maken, gedekt door 16 | S | 2 |

## Per asset

Bij alle pagina's: geen prijs vermeld en een gewone downloadknop, dus voor zover te zien gratis (Ovani en Vefects
zeggen "free"). De compatibiliteitslijst van de winkel (vaak 3.0 tot 4.9) spreekt de minimumversie tegen en is
genegeerd. Bijna elke uitgave draagt het winkellabel "unstable".

### 1. Aerodynamic Physics (addmix)

- [Winkel](https://store.godotengine.org/asset/addmix/godot-aerodynamic-physics/), [repo](https://github.com/addmix/godot_aerodynamic_physics).
  v0.9.1, pagina bijgewerkt 11-07-2026, repo 25-12-2026, Godot 4.2+, GDScript met een C++-tak die nog niet klaar is.
- **Nut:** echte vleugelprofielen op `RigidBody3D`. Bedoeld voor vliegsimulatie.
- **Al aanwezig:** `godot/src/Gde.Simulation/Vehicles/Flight.cs` (overtrek, kleppen, grondeffect, schade, helikopter).
  `Gde.Game/Craft/BalloonSystem.cs` drijft al op de wind; `Flight.cs` kent geen wind.
- **Past niet:** Godot-fysica is niet de autoritatieve simulatie, de server en de voorspelling bij gasten zouden
  uiteenlopen. Onze arcadevlucht is makkelijker en beter te testen.
- **Plan:** zijwind en windstoten uit `WeatherSystem` in `Flight.cs` (server rekent, uit bij Assist), met test.

### 2. Scene Change Transition Effects (Profesor Shader)

- [Winkel](https://store.godotengine.org/asset/profesor-shader/scene-change-transition-effects/), [repo](https://github.com/profesorshader/example-scene-transition).
  Bijgewerkt 09-07-2026, Godot 4.7+, GDScript en twee shaders, 9 KB.
- **Nut:** schuine vlakken met tekstanimatie bij een schermwissel, in de stijl van een bestaand merkspel.
- **Al aanwezig:** fades in `Cutscenes/CutsceneDirector.cs`, `Street/HomeRoomView.cs` en `Ui/LoadingScreen.cs`.
- **Oordeel:** niet overnemen; die stijl past niet bij de onze en komt te dicht bij een merk. Het idee "titel schuift
  mee met de overgang" nemen we mee in de eigen overgang van 9 (missiekaart, met `Ui/UiTheme`).

### 3. RumblePak (Elliptical)

- [Winkel](https://store.godotengine.org/asset/elliptical/rumblepak/), [repo](https://github.com/cellos51/rumblepak).
  v1.1, 15-06-2026, getest op Godot 4.6, GDScript, 18 KB.
- **Nut:** meerdere trilkanalen tegelijk en curves per trilling.
- **Al aanwezig:** `Gde.Game/Input/Vibration.cs`: doorlopende laag plus één gebeurtenis, plafond, hartslag bij
  gezocht zijn, profielen in `haptics.json`, sterkte instelbaar. Zonder Godot te testen, dus beter dan het asset.
- **Plan:** per profiel een korte omhullende (aanzet, piek, uitloop) in `haptics.json` en twee gebeurtenissen die
  mogen optellen onder hetzelfde plafond. Lokaal per speler.

### 4. Bounded Buoyancy (ValerieX)

- [Winkel](https://store.godotengine.org/asset/valeriex/bounded-buoyancy/), [repo](https://github.com/NPARKYN84/bounded-buoyancy).
  2.8.0, 19-11-2026, Godot 4.4+, GDScript met een optionele native kern voor Windows en Linux (niet macOS of
  Android). De auteur meldt dat Claude veel van de code schreef. 1 ster, dus weinig beproefd door anderen.
- **Nut:** stabiel drijven en zinken van `RigidBody3D`, met golven en zeilen.
- **Al aanwezig:** `Vehicles/VehicleSystem.Water.cs` (te water, zinken) en de deining van boten in
  `Gde.Game/VehicleModels/VehicleFleet.cs`. Die gebruikt een eigen sinus per boot, los van de golf in
  `Atmosphere/water.gdshader`.
- **Past niet** in de simulatie (Godot-fysica, niet deterministisch).
- **Plan:** dezelfde golfformule als in de shader als C#-functie, en de getekende boot op drie punten daarop laten
  stampen en rollen. Alleen beeld, dus niets over het netwerk. Kosten: een paar sinussen per zichtbare boot.

### 5. Phantom Camera (Ramokz)

- [Winkel](https://store.godotengine.org/asset/ramokz/phantom-camera/), [repo](https://github.com/ramokz/phantom-camera).
  v0.12.1.1, 02-12-2026, Godot 4.4.1+, GDScript met C#-omhulsels, ruim 3.700 sterren, goed onderhouden.
- **Nut:** camera's die volgen, meedraaien en vloeiend wisselen (naar Cinemachine).
- **Al aanwezig:** `Main.Player.cs` (`PlaceCamera`, botsing met gebouwen via `Unblocked`, niet onder de grond),
  `Driving/FollowRig.cs`, `Craft/ChaseCamera.cs`, `Ui/Logic/CameraLean.cs` en de cutsceneregie.
- **Oordeel:** een addon ernaast geeft twee eigenaren van dezelfde camera.
- **Plan:** bij in- en uitstappen en bij een wissel van camerastand arm, hoogte en beeldhoek in een halve seconde
  overvloeien, als pure functie naast `FollowRig` met test.

### 6. Sound FX Starter Pack Vol. 1 (Ovani Sound)

- [Winkel](https://store.godotengine.org/asset/ovani-sound/sound-fx-starter-pack-vol/),
  [voorwaarden](https://ovanisound.com/policies/terms-of-service). 144 geluiden, 187 MB, 10-06-2026.
- **Licentie:** royaltyvrij in een spel, maar de bestanden mogen niet los verspreid worden (artikel 2.3 en 2.4).
  In onze publieke repo staan ze los. AGENTS.md 4g staat bovendien alleen CC0 en CC BY toe van Freesound, Kenney en
  OpenGameArt. **We kunnen dit niet overnemen.**
- **Al aanwezig:** [AUDIO-LICENTIES.md](AUDIO-LICENTIES.md) (375 bestanden) en de eigen synthese in
  `Gde.Game/Audio/Pure/Synth.cs`.
- **Plan:** de categorieën van het pakket als checklist gebruiken. Wat we missen (in ieder geval een knetterend
  vuur voor 16) met CC0 ophalen via de bestaande scripts in `scripts/audio/`.

### 7. Road Generator (TheDuckCow)

- [Winkel](https://store.godotengine.org/asset/theduckcow/road-generator/), [repo](https://github.com/TheDuckCow/godot-road-generator).
  v0.9.5, 22-11-2026, Godot 4.4+, GDScript, 16 MB. De maker haalt AI-code uit 0.9.x; dat werk loopt nog.
- **Nut:** wegen en kruisingen tekenen in de editor of tijdens het spel.
- **Al aanwezig:** `godot/tools/Gde.Baker/Roads.cs` en `Markings.cs` bakken wegen, markering en stoepranden uit echte
  kaartdata ([ADR 0104](../.specs-fire/standards/adr/0104-gebakken-tegels-gtl.md), 0112).
- **Oordeel:** niets overnemen; het zou onze wereld niet beter maken en bouwt geometrie op de verkeerde plek.
- **Plan:** hooguit de kruisingen met de beeldservice nalopen en wat lelijk is in de baker herstellen.

### 8. SimpleGrassTextured (IcterusGames)

- [Winkel](https://store.godotengine.org/asset/icterusgames/simplegrasstextured/), [repo](https://github.com/IcterusGames/SimpleGrassTextured).
  v2.1.2, 14-12-2026, Godot 4.0+, GDScript, 382 KB.
- **Nut:** gras met de hand in een scène schilderen; platgetrapt gras via een extra beeldpas.
- **Al aanwezig:** `Gde.Game/Nature/GreenField.cs`, `GreenMeshes.cs`, `green.gdshader` met wind en wegduwen,
  geplaatst uit de gebakken grond. Voor een hele provincie is dat beter dan schilderen.
- **Gat gevonden:** `Main.Green.cs` (`PushGrass`) duwt het gras alleen weg voor de eigen speler en voor voertuigen.
  Een medespeler te voet laat het gras staan.
- **Plan:** lopende medespelers meenemen in de vier `gde_push`-plekken (dichtstbij eerst). Geen extra geheugen.

### 9. Universal Transition Shader (Cashew OldDew)

- [Winkel](https://store.godotengine.org/asset/cashew-olddew/universal-transition-shader/), [repo](https://github.com/cashew-olddew/Universal-Transition-Shader).
  1.7, 09-06-2026, Godot 4.4+, één canvas-shader van 6 KB, ruim 500 sterren. CC0: geen naamsvermelding nodig.
- **Nut:** vegen, iris, klok, oplossen. Geeft huisdeur, reizen, slapen en cutscenes meer komedie voor bijna niets.
- **Plan:** `Gde.Game/Ui/ScreenTransition.cs` (een `CanvasLayer` met deze shader, `Play(soort, duur)`), eerst op
  `HomeRoomView` en de cutscene-in en -uit. Bij "minder beweging" blijft het een gewone fade. Lokaal per speler.
  Kosten: één schermvullende rechthoek, alleen tijdens de overgang, ook goed op Android.

### 10. Sunshine Clouds (Bonkahe)

- [Winkel](https://store.godotengine.org/asset/bonkahe/sunshine-clouds/), [repo](https://github.com/Bonkahe/SunshineClouds2).
  2.7, 09-06-2026, repo 27-09-2026, Godot 4.5+, GDScript met compute-shaders via de compositor, 13 MB.
- **Nut:** volumetrische wolken waar je doorheen kunt vliegen. Zichtbaar mooier vanuit vliegtuig en ballon.
- **Al aanwezig:** `Atmosphere/sky.gdshader` (drijvende wolken) en wolkenschaduw over het land.
- **Oordeel:** niet overnemen. Een compute-pas per beeld en extra textures (curl-ruis alleen al 4,6 MB op schijf)
  terwijl 60 fps en geheugen al krap zijn. Ondersteuning op zwakke en mobiele hardware niet nagegaan.
- **Plan:** in `sky.gdshader` een tweede wolkenlaag en licht op de randen aan de zonkant; voor vliegen hooguit een
  paar zachte wolkenplaten op hoogte, alleen op Hoog en Ultra. Meten met `FrameProbe` voor en na.

### 11. Stylized Water Shader (EmacE Art)

- [Winkel](https://store.godotengine.org/asset/emace-art/stylized-water-shader/). 1.2, 07-11-2026, Godot 4.7+,
  alleen Forward+, 1,6 MB, geen repo. Eigen "EmacEArt Asset License"; de tekst zit in de download en is niet gelezen.
- **Al aanwezig:** `water.gdshader` (schuim langs de oever, kroos, stroming, kielzog, getij, regenkringen, weerspiegelde
  kades). Past beter bij Grunn dan turkoois lagunewater.
- **Oordeel:** niet overnemen (licentie onbekend, geen Android).
- **Plan:** eigen lichtpatroon (caustics) in ondiep water met `gde_noise`, alleen waar `shallow` al boven nul is.

### 12. RVCE: Car Physics (Blossom Corner)

- [Winkel](https://store.godotengine.org/asset/blossom-corner/rvce-car-physics/). v0.1.0-alpha, 19-06-2026,
  Godot 4.4+, 18 MB, geen repo gevonden. Bevat Debug Draw 3D en een Kenney-pakket. De auteur noemt het
  ongedocumenteerd.
- **Al aanwezig:** `Vehicles/Physics.cs` (grip, driften, handrem, aanhanger), deterministisch en getest.
- **Oordeel:** niets overnemen.
- **Plan:** alleen als we weer aan het rijgevoel werken: een ontwikkelschermpje met sliphoek, grip en gierhoek.

### 13. Wind VFX (Vefects)

- [Winkel](https://store.godotengine.org/asset/vefects/wind-vfx/). 1.0.4, 24-11-2026, Godot 4.7+, 52 MB, geen repo.
- **Licentie:** "Vefects Free EULA": gebruiken in een spel mag, verkopen of herverspreiden niet. De licentielink op
  de winkel wijst naar iets anders (MIT); de beschrijving is leidend genomen. **Kan niet in een publieke repo.**
  Geldt ook voor 14 en 17.
- **Al aanwezig:** wind in bomen en gras (`Nature/wind.gdshaderinc`), geen rondwaaiende deeltjes.
- **Plan:** zie 15; één systeem voor pluisjes, bloemblaadjes, bladeren en kermispapiertjes, gestuurd door
  `gde_wind`. Zomer, dus geen herfstbladeren in oranje massa's.

### 14. Easy Shockwaves VFX (Vefects)

- [Winkel](https://store.godotengine.org/asset/vefects/easy-shockwaves-vfx/). 1.0.4, 01-12-2026, Godot 4.7+, 32 MB.
  Zelfde EULA als 13.
- **Nut:** een drukring maakt carbidschieten en ontploffingen voelbaar.
- **Al aanwezig:** `Combat/CombatEffects.cs` (`Explosion`: flits, deeltjes, licht), geen ring.
- **Plan:** ring op de grond bij `Explosion`, met de MIT-shader `blastlux_ring.gdshader` van dezelfde maker als
  PYROLUX (zie 16). De hitterimpeling leest de schermtextuur: alleen Hoog en Ultra. Trillen en schudden hebben we al.

### 15. Wind Driven Falling Particles (Profesor Shader)

- [Winkel](https://store.godotengine.org/asset/profesor-shader/wind-driven-falling-particles/),
  [repo](https://github.com/profesorshader/shader-wind-driven-falling-leaves-petals-feathers).
  1.0, 31-07-2026, Godot 4.7+, één deeltjesshader van 8 KB plus drie textures (samen 3,9 MB).
- **Licentie:** MIT. Een deel van de textures is met AI gemaakt.
- **Plan (deels overnemen):** de beweging uit `falling-leaves.gdshader` overzetten op `gde_wind`, met eigen
  low-poly blaadjes als mesh. Textures niet. Een kleine `GpuParticles3D` om de camera, aantal per grafisch niveau
  in `QualityLevel` (nul op Laag en Android), niet binnen. Alleen beeld, elke speler zijn eigen.

### 16. PYROLUX Lite (gennai)

- [Winkel](https://store.godotengine.org/asset/gennai/pyrolux-lite-fire-explosion-vfx/),
  [itch.io](https://gennai.itch.io/pyrolux-lite), [repo](https://github.com/kai777123/godot-4-free-vfx)
  (itch.io verwijst ernaar; de LICENSE noemt gennai). Godot 4.4+, GDScript en shaders, geen textures.
- **Licentie, let op:** de winkel (1.0.3) zegt "PYROLUX Lite License, niet herverspreiden". itch.io (1.2.0) en de
  repo zeggen MIT. We nemen **uitsluitend uit de repo**, op een vaste commit, met de LICENSE erbij.
- De auteur meldt dat de code met een AI-assistent is geschreven.
- **Nut:** vuur en ontploffing in stijl, werkt volgens de maker op Forward+, Mobile en Compatibility.
- **Al aanwezig:** vuur is nu een bol (`Craft/AviationView.cs`, `AddFire`) en blokjes of pluimen (`CombatEffects`).
- **Plan (deels):** alleen de shaders; de GDScript-nodes niet, die schrijven we in C# bovenop onze pool
  (`Gde.Game/Effects/FireEffect.cs`). Gebruik: brandend vliegtuig en wrak, ontploffing, vuurkorf bij de camping.
  Vooraf meecompileren (`Prejit.cs`), op Windows compileren shaders op één draad. Overdraw meten op Android.

### 17. Free Fire VFX (Vefects)

- [Winkel](https://store.godotengine.org/asset/vefects/free-fire-vfx/). 1.0.3, 03-12-2026, Godot 4.7+, 24 MB.
  Zelfde EULA als 13 (de winkellink wijst hier naar CC BY-SA, wat de EULA tegenspreekt).
- **Plan:** gedekt door 16. Het geluid bij vuur halen we CC0 (zie 6).

## Plan op volgorde

**Ronde 1: klein en meteen zichtbaar**

1. Gras buigt voor medespelers (8). S.
2. Eigen overgang met de CC0-shader (9, met het idee uit 2). S.
3. Drukring bij ontploffing en carbid (14). S.
4. Zomerdeeltjes in de wind (15 en 13). S.

**Ronde 2: gevoel**

5. Vuur en ontploffing met de PYROLUX-shaders, met knettergeluid CC0 (16, 17, 6). M.
6. Boten volgen de golf (4). S.
7. Camerawissels vloeien over (5). S.
8. Trillingen met omhullende (3). S.

**Ronde 3: als er ruimte is in tijd en framebudget**

9. Wolken (10), M. Lichtpatroon in ondiep water (11), S. Zijwind bij vliegen (1), S. Overige geluidsgaten (6),
   kruisingen nalopen (7), meetschermpje rijden (12).

Elk punt dat iets toont: eerst beeld (beeldservice), een meting met `FrameProbe` voor en na, en een regel over
Samen spelen. Alles in ronde 1 en 2 is alleen beeld en lokaal; niets verandert het protocol.

Bij overgenomen code of shaders: licentietekst in `licenses/`, een regel in [NOTICE.md](../NOTICE.md) en (voor MIT)
in de credits (`godot/text/credits.nl.json`), met de handle van de maker.

## Bestanden om over te nemen (nog niet gedownload)

Samen ongeveer 65 KB aan shaders plus licentieteksten. De grootte komt uit de bestandslijst van GitHub. Basis van
elk adres: `https://raw.githubusercontent.com/<repo>/<commit>/<pad>`.

| Repo en commit | Pad | Bytes | Licentie |
| --- | --- | --- | --- |
| `cashew-olddew/Universal-Transition-Shader` `c4e3e659e1338894fc0818f96e69e422a54d67ed` | `transition.gdshader` | 5.994 | CC0 |
| `profesorshader/shader-wind-driven-falling-leaves-petals-feathers` `4b71810048bd86a9292b5b44b2cad0c7dd5d7956` | `shaders/falling-leaves.gdshader` | 7.575 | MIT |
| `kai777123/godot-4-free-vfx` `30d1276a625a9ae07cb57c1d2183b6c9cc69b8ae` | `fire/addons/pyrolux_fx/shaders/pyrolux_common.gdshaderinc` | 2.334 | MIT |
| idem | `fire/addons/pyrolux_fx/shaders/pyrolux_puff.gdshader` | 13.011 | MIT |
| idem | `fire/addons/pyrolux_fx/shaders/pyrolux_tongue.gdshader` | 5.704 | MIT |
| idem | `fire/addons/pyrolux_fx/shaders/pyrolux_spark.gdshader` | 8.308 | MIT |
| idem | `fire/addons/pyrolux_fx/shaders/pyrolux_ring.gdshader` | 3.332 | MIT |
| idem | `fire/addons/pyrolux_fx/shaders/pyrolux_scorch.gdshader` | 2.830 | MIT |
| idem | `explosion/addons/blastlux_fx/shaders/blastlux_noise.gdshaderinc` | 6.697 | MIT |
| idem | `explosion/addons/blastlux_fx/shaders/blastlux_ring.gdshader` | 6.497 | MIT |
| idem | `explosion/addons/blastlux_fx/shaders/blastlux_ripple.gdshader` | 2.331 | MIT |

Plus de `LICENSE` uit de wortel van elk van de drie repo's (bij `kai777123` 1.063 bytes, bij `profesorshader`
1.072 bytes, bij `cashew-olddew` 7.047 bytes).

## Niet nagegaan

- Niets is gedraaid: prestaties, geheugen, Android en het uiterlijk zijn inschattingen uit beschrijving en code.
- De licentiebestanden in de downloads van EmacE Art, Vefects, RVCE en de winkelversie van PYROLUX zijn niet gelezen.
  RVCE heeft alleen het label MIT op de winkelpagina.
- Of de winkel een account vraagt om te downloaden; de [voorwaarden](https://store.godotengine.org/terms/) lijken
  dat niet te eisen.
- De inhoud van de shaders is niet regel voor regel beoordeeld. Dat hoort bij het overnemen.

## Open vragen voor de eigenaar

1. `godot/AGENTS.md` zegt "geen NuGet-pakketten of andere downloads". Mogen de elf shaderbestanden hierboven
   (CC0 en MIT, 65 KB) als uitzondering in de repo, met een ADR?
2. PYROLUX en BLASTLUX zijn volgens de maker met AI geschreven en de winkel en de repo noemen een andere licentie.
   Akkoord om de MIT-versie uit de repo te gebruiken?
3. Ovani en de drie Vefects-pakketten vallen af om de licentie. Akkoord, of wil je de makers om schriftelijke
   toestemming vragen (dat bericht verstuur jij zelf)?
4. Wil je zijwind bij het vliegen? Dat maakt landen lastiger.
5. Wil je vuurkorven in de wereld (camping, zomeravond), of blijft vuur beperkt tot brand en ontploffing?
