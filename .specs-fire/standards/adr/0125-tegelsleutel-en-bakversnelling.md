# 0125 - De tegelsleutel volgt wat de baker leest; sneller bakken zonder delen

- **Status:** besloten (eigenaar, 31-12: de wereldbak slimmer). Delen over runners en per tegel opnieuw bakken zijn na
  meting niet gebouwd; dat ligt als vraag bij de eigenaar.
- **Datum:** 2026-12-31
- **Spec:** `scripts/ci/bake_key.mjs`, `godot/tools/Gde.Baker/data-inputs.txt`, `godot/tools/Gde.Baker/DataSrc.cs`,
  `.github/workflows/godot-pakket.yml`
- **Gerelateerd:** [0101](0101-lagenopbouw-godot.md), [0124](0124-automatische-releases-vanaf-main.md)

## Context

De tegels kwamen uit de cache onder een sleutel met bijna heel Core, World, Simulation en data-src erin: bijna elke
wijziging bakte alles opnieuw (bakstap 1174 s in run 52908319300). Van die tijd was het bakken van de tegels zelf ca.
2 minuten en de interieurs ca. 2 minuten; het straatmeubilair 2,5 minuut en de verkeersborden 11,5 minuut.

## Beslissing

1. **Code in de sleutel** komt uit MSBuild (`-getItem:Compile/EmbeddedResource/ProjectReference` van de baker en wat hij
   verwijst). Wat niet gecompileerd wordt kan de uitvoer niet veranderen, dus er is geen lijst met de hand om te
   vergeten. De baker verwijst niet meer naar Gde.Simulation (alleen de grenslijnen waren nodig: die staan in
   `Gde.World/BorderLines.cs`, zoals ADR 0101 al zei). Een `PackageReference` laat het sleutelscript falen.
2. **Data in de sleutel** is wat `data-inputs.txt` noemt. `DataSrc` weigert al het andere, ook als het lezen
   optioneel is; `BakeInputTests` houdt andere wegen naar data-src tegen. Een genoemd bestand dat weg is, laat de
   sleutel falen.
3. **Sneller bakken in plaats van delen:** de bordenexport sorteerde per vraag alle wegen van het blok en de stad
   opnieuw (nu eens per blok), en straatmeubilair, borden en details lopen naast elkaar. De uitvoer is byte voor byte
   gelijk.
4. `interiors/counts.json` heeft geen looptijd meer: dezelfde wereld geeft dezelfde bytes, dus dezelfde data-zips.

## Afgewezen

- **De baker-DLL's hashen (of bijgesneden DLL's):** die veranderen ook bij code die de baker niet gebruikt, en
  bijsnijden kan stil iets weglaten.
- **Vier delen op losse runners:** alleen tegels en interieurs (samen ca. 4 minuten) zijn per tegel te verdelen; elk
  deel kost zelf al ca. 2 à 3 minuten aan uitchecken, wereld en de exports over de hele kaart (of een extra taak die ze
  doorgeeft), plus een taak om samen te voegen.
- **Per tegel alleen het gewijzigde bakken:** wint hooguit diezelfde 4 minuten en alleen bij een datawijziging; de
  invoer per tegel (buren, hoogteprofielen van alle wegen, borden, details, horizon, route) zou met de hand bijgehouden
  moeten worden, en een vergeten invoer levert stil verouderde tegels in een release.

## Ook gemeten en niet gebouwd: de rest van de release (runs 52834280217, 52908319300 en 52926613081)

De eigenaar keurde op 31-12 ook drie versnellingen van de release goed. Na meting leveren ze (bijna) niets op:

- **De Godot-import bewaren (`.godot/imported`):** de import van 264 bestanden duurt 1 (Linux) tot 7 seconden (macOS).
  De tijd in "Pakket maken" zit in compileren (op macOS 3,5 minuut), twee keer `dotnet publish` en ondertekenen.
- **Ongewijzigde data-zips niet opnieuw uploaden:** de launcher, de installer en de Android-app van eerdere versies
  zoeken de data-zips bij de release zelf (`Releases.cs`, `Installer.cs`, `gde.iss`, `ApkUpdate.cs`). Weglaten breekt
  ze, en de hele upload van alle bijlagen is ca. 2,5 minuut. Downloaden wordt wel overgeslagen: de launcher hergebruikt
  een deel met dezelfde sha256, en dat lukt vaker nu `counts.json` geen looptijd meer heeft.
- **Per platform publiceren:** geen platform mag uit vóór de Godot-tests, en die zijn pas 16 à 17 minuten na de start
  van de pakketten klaar. Windows kon daarmee 1 tot 4 minuten eerder uit dan alles samen (het wachten is dan op macOS
  en de beeldproef van Linux), met halve releases en een manifest dat tussendoor verandert als prijs.
