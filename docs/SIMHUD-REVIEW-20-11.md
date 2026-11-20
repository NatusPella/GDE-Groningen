# Review sim-HUD-strook (20-11, Refs #985 #980)

Gereviewd: branch `worktree-agent-adb248968e7084e0f` op `c82610269`: `game/js/simhud.js`, `game/js/simicoon.js`, `game/js/sim.css`, de modellen `*status.js` waar nodig, en de beelden in `docs/beeld-20-11/sims/`.
Getoetst aan `DESIGN_SYSTEM.md` (inclusief "Design system v2") en `.specs-fire/standards/ui-taal.md`.
Aanleiding: de eigenaar vond de eerste versie "nog geen AAA".

**Niet bekeken:** de strook in het echte spel boven de 3D-wereld. Alle beelden zijn renders van de galerij of de testpagina op een vlakke achtergrond, dus overlap met ondertitels (zone G), toetshints en de minimap is niet gezien. Er is geen Electron gedraaid (slots vol). Het beeld van de klimtoren is ouder dan `c82610269`: daar staat nog een vlag als pictogram bij hoogte in plaats van de berg.

## Top 5

1. **Toetsen staan als tekst in de zin ("Laat Spatie los…")**. Dat is in strijd met ui-taal ("Noem een toets nooit als tekst: gebruik `{E}` of `glyphHtml()`") en met DESIGN_SYSTEM "Keycap chips". Wie met een controller speelt, ziet "Spatie". Het komt voor in alle modellen: `discgolfstatus.js:24,37,57,58`, `hengelstatus.js:38,42,48,50,74`, `kartstatus.js:25,50,58,60`, `klimstatus.js:26,49,59`, `padelstatus.js:26,49,55,58` en `pitchstatus.js:23,44,52,53`. `simHudHtml` (`simhud.js:47`) escapet `nu` en kan dus geen toetsplaatje tonen.
   *Oplossing:* laat `nu`, `hulp` en `uitleg.tekst` tokens als `{SPATIE}` dragen en render ze in `simHudHtml` met `glyphHtml()`, zodat het canonieke `.hud-key`-plaatje en de controllerglyph verschijnen. De zin wordt dan bijvoorbeeld "Laat [␣] los rond 62%".
2. **De cijfers onderin hebben geen zichtbaar label.** Wat ze betekenen, staat alleen in `title`/`aria-label` (`simhud.js:43`), maar de strook heeft `pointer-events: none` (`sim.css:5`) en een HUD heeft geen hover. Op de beelden staat discgolf als "1 · 3", klimtoren als "♡ 2" en kart als "2/3": een speler kan niet zien dat dit worp, par, pogingen en ronde zijn. De versie "voor" had wel labels. Dat is dus een stap terug en in strijd met Iconography ("One icon per concept, next to its word") en met v2 ("kleur is nooit alleen de kleur: er gaat een icoon, vorm of **woord** mee").
   *Oplossing:* zet een kort woord vóór de waarde ("Worp 1 · Par 3 · Pogingen 2") in `--ds-t-hulp` en `--ds-tx-zacht`, of laat een cijfer weg dat er nu niet toe doet. Eén regel is genoeg.
3. **De strook valt buiten de HUD-schaal en buiten het glas.** `bouw()` hangt hem aan `document.body` (`simhud.js:55-66`) en niet in `#hud`, dus `zoom: var(--ui)` (`hud_panel.css:25`) en de instelling Tekstgrootte gelden niet: op 1440p en 4K blijft hij 352 px breed, en wie tekst groter zet, krijgt hier niets groter. Daarnaast is de kaart een crème papierkaart (`.ds-kaart` zonder `.ds-glas`, `simhud.js:57`), terwijl v2 zegt: papier voor winkel, aanbod, missies en loopbanen, "**dark glass** only for the pause and map layers and the HUD" (DESIGN_SYSTEM "Design system v2", ui-taal r.193). Het is de enige papierkaart in de HUD en hij ziet eruit als een winkelbon die over het spel ligt.
   *Oplossing:* hang de strook in `#hud` of geef hem dezelfde `zoom`, en zet `ds-glas` op de sectie. Kiest de eigenaar bewust voor papier in de HUD, zet die keuze dan in `DESIGN_SYSTEM.md` en `docs/DESIGN-SCHULD.md`. Nu spreekt de code de regel stilzwijgend tegen.
4. **Geel betekent twee dingen.** Kentekengeel is "het ene accent voor *kan nu*" (DESIGN_SYSTEM v2, ui-taal r.193). De huidige stap (`sim.css:17`) en de badge van de primaire waarde (`sim.css:23`) zijn allebei geel. Twee gele vlakken op 100 px van elkaar trekken allebei aan de aandacht, en de badge is geen handeling. Daardoor is de hiërarchie niet eenduidig: het oog springt tussen chip en badge in plaats van naar de grote waarde en dan naar "wat nu".
   *Oplossing:* maak de badge rustig (`--ds-bg-2` met het pictogram in `--ds-tx`, of bordgroen met wit als kopkleur) en houd geel alleen voor de huidige stap. Nog beter: geef de toets in "wat nu" (punt 1) de aandacht, want dat is echt "kan nu".
5. **De stappen zijn pictogrammen die je niet herkent.** Wat niet de huidige stap is, verbergt zijn woord (`sim.css:19`). Op de beelden lees je de pictogrammen niet: een ruit met een stip (Richten), een kom (Uitkomst/mand), een hoedje (Start op de mat) en een vlag. Ook zonder woorden kost de rij een volle regel van 32 px. Een speler weet zo niet hoeveel stappen er nog komen, en de rij voegt weinig toe boven "wat nu".
   *Oplossing:* toon het als één compacte regel "Stap 2 van 3 · GOOIEN" met kleine voortgangsstippen, of zet de woorden altijd in beeld (kort, in `--ds-t-hulp`). Pictogrammen zonder woord alleen als ze in een speltest herkend worden.

## Overige bevindingen

### Hiërarchie en rust
- **De meter laat het doel niet zien.** Discgolf en pitch-en-putt zeggen "Doel 62%" en "Laat Spatie los rond 62%", maar op de balk staat geen markering (`simhud.js:41`). Dezelfde informatie staat er twee keer als tekst, en de balk zelf, die je in de gaten houdt, toont het niet. *Oplossing:* een `meter.doel`-pct als streepje op de baan (een `::after` op `.ds-streep__baan` met `left: var(--sh-doel)`); het label en de zin hoeven het getal dan niet meer te noemen. Hetzelfde geldt voor de drempels van de kart ("Laden / Geladen / Supergeladen", `kartstatus.js:40`): zet twee streepjes op `charge1` en `charge2`.
- **De kaart springt in hoogte.** Een `nu`-zin over twee regels (klimtoren, rood vlak, `sim.css:33`), uitleg die verschijnt en verdwijnt, en een meter die er de ene keer wel en de andere keer niet is: de strook groeit en krimpt, met de onderkant vast (`bottom` in `sim.css:4`). Het bovenste deel beweegt dus bij elke wissel. *Oplossing:* reserveer twee regels voor `.sh-nu` (`min-height: calc(2 * var(--ds-lh-tekst) * var(--ds-t-body))`) en een vaste plek voor de meter (leeg spoor als er geen meter is).
- **Verdubbeling in de kop**: de kart heeft "Ronde 2" in de plekchip en "2/3" bij de cijfers. Kies één plek.
- **De statusrand links** van `.ds-kaart` (een donkere balk van 4 px, zie de beelden) heeft hier geen betekenis. Gebruik hem voor de staat (`ds-kaart--probleem` als `slecht`) of zet hem uit.
- De kaart verschijnt en verdwijnt zonder overgang (`simhud.js:73,76`). Een `ds-kaart--in` van hooguit 250 ms, die uit staat bij "Beweging beperken", maakt hem af.

### Contrast (4,5:1)
- Alle tekstparen die de strook gebruikt, staan in de contrasttabel en halen de norm op papier: `--ds-tx-zacht` op `--ds-bg` 7,93; `--ds-succes-tx` op `--ds-succes-vlak` 7,06; `--ds-probleem-tx` op `--ds-probleem-vlak` 7,34; `--ds-primair-tx` op `--ds-primair` 10,89. Gaat de kaart naar glas (punt 3), dan haalt ook daar alles de norm (6,16 tot 12,13).
- **Let op:** de meterbaan zelf (`.ds-streep__baan`, lichtbeige op crème op de beelden) is als vlak nauwelijks te zien. Volgens de norm hebben vulling en baan samen 3:1 nodig. Dat staat niet in de tabel en is niet gemeten. *Oplossing:* reken `baan` tegen `bg` mee in `ds_tokens_test.mjs`.
- De pop (`sim.css:45`) staat los van de kaart, boven de wereld, maar gebruikt de papierrol `--ds-succes-tx` op `--ds-succes-vlak`. Dat gaat goed zolang hij een eigen vlak heeft. Krijgt de kaart `ds-glas`, zet die klasse dan ook op `pop`, anders verschillen de twee van kleur.

### Tekstgrootte (≥ 13 px)
- In de CSS zitten de kleinste letters op `--ds-t-hulp` = `max(14px, …)` (cijfers, plekchip, uitleg) en de chiptekst op 16 px. Dat haalt de norm bij `--ui = 1`. Omdat de strook niet meeschaalt (punt 3), is er geen garantie op andere schermen. Op 1280x800 is dat geen probleem (14 px blijft 14 px), wel bij groter gezette tekst.
- `.sh-groot--lang` vanaf 8 tekens (`simhud.js:39`) maakt "7,4 m van 12" 28 px in plaats van 48 px. De primaire waarde wisselt dan halverwege de klim van grootte. *Oplossing:* toon "van 12" als kleine toevoeging naast het grote getal (`<small>` in `--ds-t-label`), zodat de grote waarde vast blijft op "7,4 m".

### Tokens
- `sim.css` gebruikt alleen `var(--ds-*)`, zonder hex of losse px. Dat is goed. Twee kanttekeningen:
  - `bottom: max(13vh, …)` (`sim.css:4`) en de pop met `* 2.6` (`sim.css:45`) zijn magische getallen die niet aan de zones van de HUD hangen (`--ds-rand-hud`, de ondertitels in zone G). Zonder beeld in het spel is niet te zien of de strook op 720p over de ondertitel valt. *Oplossing:* lees de zone-C-hoogte uit `hud_panel.css` of laat `hudrules.js` hem plaatsen.
  - `.sh-hud .ds-icoon { fill: none }` (`sim.css:8`) overschrijft het component. Beter is een variant `ds-icoon--lijn` in `ds-components.css`, omdat de pictogrammen van het spel volgens Iconography lijnen zijn ("no fill").
- De streekdikte in `simhud.js:9` is 1.8, Iconography zegt "stroke 2".

### Pictogrammen (`simicoon.js`)
- `hoogte` (r.9, berg), `klok` (r.6), `wind` (r.8) en `vlag` (r.10) zijn goed herkenbaar.
- `par` (r.12) is een doelwit, en dat leest niet als "par". `punt` (r.14) is een vinkje in een cirkel, dat lijkt op "klaar". `rally` (r.15) zijn twee bogen, abstract. `worp` (r.11) is een cirkel met een streep en lijkt op een zoekglas. `kans` (hart, `klimstatus.js:7`) betekent in games "leven", niet "poging". Met een woord erbij (punt 2) is dit geen probleem. Zonder woord zijn deze vijf niet te begrijpen.
- `plaats` (r.4, beker) is goed voor de kart.

### Nederlands en notatie
- Tijd: ui-taal schrijft `m:ss.cc` voor (`minigamekit.js:37`). De kart maakt er met `.replace('.', ',')` een komma van (`kartstatus.js:32`): "1:01,20". De klimtoren toont "0:21.30". Kies één notatie (de spec zegt de punt) en gebruik de helper uit `minigamekit.js`.
- Wind: ui-taal zegt `Wind 3 Bft` of `Windstil`. Discgolf toont "wind 2 m/s ↗", met een kleine letter en een andere eenheid, en het woord "wind" staat ook nog naast het windpictogram.
- "Doel 62%" is een spelmechanische waarde. "Laat los rond 62%" is voor een speler abstract. Met een markering op de meter (zie Hiërarchie) wordt dit "Laat los op de streep".
- De zinnen blijven binnen het woordbudget van 14. Woorden als "Uitkomst", "Mand" en "Gooien" zijn goed Nederlands. Nergens Engels gezien.

### Toegankelijkheid
- `.sh-nu` heeft `aria-live="polite"` (`simhud.js:47`), maar `innerHTML` vervangt de hele strook bij elke wijziging (`simhud.js:80`). Daardoor wordt de live-regio telkens opnieuw gemaakt. Schermlezers lezen dat onbetrouwbaar voor (soms niets, soms alles). *Oplossing:* houd `.sh-nu` als vast element en zet alleen zijn `textContent`.
- De verborgen stapwoorden (`sim.css:19`) zijn goed voor schermlezers, maar zie punt 5 voor wie ziet.

## Volgorde van aanpak

1. Punt 1 (toetsplaatjes) en punt 2 (labels bij de cijfers): klein, mechanisch, grootste winst in begrip.
2. Punt 3 (schaal en glas): eerst de keuze van de eigenaar, papier of glas, dan één regel code plus de documentatie.
3. Punt 4 en de doelmarkering op de meter: de hiërarchie.
4. Punt 5, de vaste hoogte en de notatie.
5. Daarna één beeldrun in het spel (720p en 1440p, met een ondertitel in beeld) om overlap en contrast boven de wereld te zien. Dat ontbreekt nu volledig.
