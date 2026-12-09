# Kwaliteitsronde 0.70: verhaal en mensen (#1460)

Pakket: personages en dossiers, de romantiek van Tammo en Tessa, de Beppe-lijn, Jelle als rivaal en eindbaas, de metgezel en het wisselen.
Vraag: voelen de personages levend en consistent, merk je een boog in de relaties, en werkt de metgezel als speelbare hulp?
Referentie (alleen intern): personages, relaties en metgezellen in grote open-wereldspellen met een duo of een crew.

Bewijs: code en tests (alle tests uit het pakket groen: `beppe_boog`, `beppe_garden`, `beppe_texts`, `beppe_visit`, `characterdossiers`,
`personagedossier`, `romance_pace`, `storyromance`, `jellebaas`, `rival`, `kei_rivalen`, `storymigratie_jelle`, `metgezel`,
`companion_board_sim`, `companion_instap`, `karakterbonus`, `groepsbonus`; `beppe_site` en `train_contact` slaan over zonder provincie),
en een headless render van Verhaal > Personages (`scripts/ui/personages_render.mjs --shots`, geen Electron).
**Niet in het echte spel gezien** (geen Electron-slot gebruikt): de metgezel in de wereld, Beppe's huis en tuin, de belletjes van Jelle,
de romantische keuzes en de toets K. Die staan hieronder als "nog niet bekeken (alleen code/test)".

## Cijfers

| Systeem | Doel | Lus | Feedback | Beloning | Samenhang | Samen spelen | Oordeel |
|---|---|---|---|---|---|---|---|
| Personages en dossiers (`characters.js`, `characterdossiers*.js`, `personagedossier.js`, `verhaalui.js`) | 3 | 4 | 4 | 2 | 2 | 4 | POLISH |
| Verhaalcontact van Jelle, Durk en Douwe (`storycontact.js`) | 4 | 4 | 5 | 3 | 4 | 3 | AF (nog niet bekeken) |
| Romantiek Tammo en Tessa (`storyromance.js`, `romancepace.js`, toets K in `player.js`) | 4 | 4 | 3 | 2 | 4 | 3 | POLISH |
| Beppe-lijn (`beppe_boog*.js`, `beppe_visit*.js`, `beppe_garden.js`, `beppe_rules.js`, `beppe_gesprek.js`) | 4 | 4 | 3 | 3 | 3 | 3 | POLISH |
| Jelle als rivaal en eindbaas (`jellebaas.js`, `rival.js`, `snackvan.js`) | 4 | 3 | 3 | 3 | 4 | 3 | POLISH |
| Metgezel en wisselen (`companion.js`, `companionboard.js`, `metgezelregels.js`, `karakterbonus.js`, `story.js` swap) | 3 | 4 | 4 | 2 | 4 | 3 | POLISH |

Telling: AF 1, POLISH 5, HALF 0, KAPOT 0.

Kort antwoord op de vraag:
- **Levend en consistent?** Levend wel: elk hoofdpersonage heeft een stem, gewoontes, een vaste zin, een dossier met canonvelden en
  een eigen kleur; de contacten van Jelle zijn diegetisch en ingesproken (telefoon, voicemail, livestream, radio). Consistent nog niet
  helemaal: er zijn drie bronnen voor wie iemand is (`characters.js` voor de kaart in Verhaal > Personages, `storyarc_nieuw.js`
  CHARACTERS voor de naamkaarten, `characterdossiers_*.js` als "de enige bron") en die zeggen niet hetzelfde. Twee fouten in speltekst
  zijn gefixt (zie onder); de rest staat als taak.
- **Een boog die je merkt?** Op papier sterk: `romancepace.js` legt elk moment vast (signalen, het bijna op de dijk, de flirt in M14,
  het bijna in de botsauto M16, de breuk M20, de knuffel M22, de kus pas na M26, de hand bij het graf). In de vrije wereld merk je de boog
  bijna alleen aan de toets K (hoge vijf wordt een kusje na M26) en aan de autopraat. Er is geen zichtbaar teken van "waar staan ze nu"
  (de kaart zegt het hele spel "beste vriendin en huisgenoot").
- **De metgezel als speelbare hulp?** Deels. Hij volgt goed (schouderplek, om de auto heen naar de bijrijdersdeur, zwemmen, terug na
  een val), praat in de auto (116 uitwisselingen plus de pools uit de verhaaldata) en helpt in gescripte missiestappen (zekeringkast in
  M-missies, afleiden en de boot bij de kraak, hints in zijn stem). Maar je kunt hem niets vragen, je kunt niet vrij wisselen (alleen per
  verhaalstap en bij boeren en voetballen), Tammo heeft geen eigen sterkte en de beloning van K landt op de metgezel, niet op jou.

## Gefixt in deze branch

1. `game/js/jellebaas.js`: het woord `actKey` stond in twee speelteksten ("Geef mij de actKey", "wie de actKey had"), een
   overblijfsel van een hernoeming. Nu "sleutel". Plus: Jelle zei twee keer "Mijn moeder", terwijl Mem volgens het besluit van de
   eigenaar (21-11, vastgelegd in `characterdossiers_leads.js` en `verhaal.md`) zijn oma is. Nu "Mem kijkt mee" en "Mem zei dat de
   eierbal de beste was". `scripts/jellebaas_test.mjs` vangt nu camelCase-woorden en "moeder" in deze tekst.
2. `game/js/banter.js`: de poort `needs`/`until` las oude H-codes (H3, H6, H18) uit `banterlines.js` letterlijk; die bestaan niet meer,
   dus "until" werd nooit waar en plek- en weerregels bleven eeuwig spelen (het museum "kijkt me aan" ook na de museumkraak). De poort
   gebruikt nu `STEP_ALIAS`, waarvoor die tabel ook bedoeld is. Nieuwe test `scripts/banter_stappen_test.mjs`.
3. `game/js/characters.js`: de kaart van Tessa zei vanaf het eerste uur "Droomt van de snackwagen, een blauwe frietwagen". Volgens de
   canon (21-11) is de snackwagen geen doel vanaf het begin. Nu dezelfde zin als op haar verhaalkaart in `storyarc_nieuw.js`
   ("Tekent soms een wagen met een luik op een bierviltje en zegt dan dat het een tekening is").
4. `game/js/companion.js`: het commentaar noemde een vrije wisseltoets C die niet bestaat.

## Taken per systeem

### Personages en dossiers (POLISH)
- **Eén bron voor de personagekaart.** `verhaalui.js` toont `characters.js` (bio, rol, relatie), de naamkaart toont
  `storyarc_nieuw.js` CHARACTERS, en `characterdossiers.js` noemt zichzelf de enige bron. Voorbeeld: Tammo "sinds de KEI-week haar
  huisgenoot" (characters.js) tegen "sinds de verhuisdag van 14 augustus" (storyarc_nieuw.js). Laat de kaart bio en relatie uit één bron
  lezen en laat `characterdossiers_test.mjs` de andere twee daartegen houden. M, sluit aan op #1365.
- **"Samen in" staat niet op volgorde.** Bij Tessa staat Akte 1, Akte 3, Akte 2, Akte 4 (beeld/verhaal-mensen/tessa-personages-aktevolgorde.jpg),
  en M06 (de museumkraak, `part: 'kop'`) staat bij Akte 1 terwijl hij na stap 220 komt. Oorzaak: de stappenlijn volgt sinds 35f2467d6 de
  bijbel, maar `part` is gebleven, dus de akten wisselen elkaar af in `STEPS` (kop, romp, staart, romp, staart, romp, kop, ...). Hetzelfde
  label staat in de opslagkaart (`savegame.js`: "Akte 1: Moi, Grunn" diep in het spel), de terugblik per akte (`story.js` recap) en
  Beppe's `reachedAct`. S als pleister (`personagedossier.js actGroups` op aktevolgorde sorteren), de echte oplossing is #1359 en #1394.
- **"Deel 4: Nazomer" na "Akte 5"** in dezelfde chips (`storyarc_nieuw.js` PARTS.nazomer.title). S, hoort bij #1359.
- **Tessa's dossiervelden** `want`, `work` en `arc[1]` in `characterdossiers_leads.js` zeggen nog "frietwagen" en "ontdekt dat ze een
  frietwagen wil" (akte 1); `work` staat achter "Meer" in beeld. Tammo's `employer` zegt "bank zei nee op de frietwagenlening". Dat zijn
  canonvelden: aan de verhaal-lead of eigenaar (vraag 1). S.
- **De knop Meer/Minder** toont in de headless render een "?" als toetsicoon (beeld/verhaal-mensen/tammo-personages-meer.jpg). Kan
  een artefact van de mock zijn (geen lettertype of controller); nakijken in het echte spel. S, nog niet bekeken.
- Beloning is laag (alleen lezen). Een kleine prestatie "iedereen ontmoet" of een terugblik per personage zou het doel geven; geen
  nieuw systeem nodig (prestaties bestaan). S, wens.

### Romantiek (POLISH)
- **Toets K beloont de verkeerde.** `player.js tryKiss` heelt `world.companion.health`, maar de gezondheid van de metgezel daalt bijna
  nooit (alleen een trein of je eigen auto), terwijl de melding "+25 gezondheid" zegt. De speler voelt niets. Heel de speler
  (`world.health`) of allebei; `romancepace.js gestureMessage` blijft. S.
- **De stand van de relatie is nergens te zien.** De relatie op de kaart ("beste vriendin en huisgenoot") verandert het hele spel
  niet. Laat `Voor Tammo`/`Voor Tessa` per mijlpaal meegroeien (de relaties in `characterdossiers_relations.js` hebben al `from`, dus
  een tweede regel vanaf M22 en M26 kan zonder nieuw systeem). S, de tekst is canon (vraag 2).
- **Vrije-wereldmomenten.** Buiten K en de autopraat doen ze niets samen in de vrije wereld (geen bankje, geen snack samen, geen foto).
  De referentie leeft juist van zulke kleine momenten. M, wens (feature freeze: na 0.70).
- Keuzes in `storyromance.js` (vier momenten, alleen kleur) tegen #1385 ("geen keuzes of vertakkingen"): vraag 3.
- Nog niet bekeken (alleen code/test): de vier keuzes in de overgangsscènes en de deeltjes van K.

### Beppe-lijn (POLISH)
- **Beppe heeft geen stem.** `beppe_gesprek.js` toont haar zinnen als tekst ("Beppe has no voice"); #1397 vraagt "Beppe krijgt een stem
  (stemkaart en proefzin)" en dat vinkje staat open. In een spel waar verder alles is ingesproken valt dat op bij de warmste persoon. M, #1397.
- **Het huis ligt over de grens.** `beppe_rules.js` zet het huis 22 m over de provinciegrens in Friesland (richting Kollum); het
  besluit in het dossier (28-11, `characterdossiers_leads.js` canonNotes) zegt "Haar huis ligt binnen de provincie". Vraag 4. M als het
  moet verhuizen (de plek wordt uit weg- en grensdata afgeleid, dus `LAYOUT.houseOut` en `chooseTributeSite`).
- **Het tuinbankje is een gratis wapenwinkel.** `beppe_garden.js gift` geeft bij elke druk op E volle gezondheid, reparatie van al je
  voertuigen en alle wapens uit de winkel met volle munitie, zonder afkoeltijd. Dat ondergraaft de wapenwinkel en past slecht bij oma's
  soep ("Goed eten"). Voorstel: gezondheid en reparatie blijven, wapens niet (of één keer per speldag). S, ontwerpkeuze.
- **De spec loopt achter.** `.specs-fire/standards/verhaal.md` zegt "ze overlijdt na M06"; de code (`beppe_boog_rules.js` STEP.death
  `h16-oudwoude`) en #1397 zeggen na het slot. S.
- Nog niet bekeken (alleen code/test): het huis, de kamer met vaste camera, de soep, de uitnodiging na M01, de herinneringsfase.

### Jelle als rivaal en eindbaas (POLISH)
- De teksten van zijn offertes en streken komen alleen als regels in het dagrapport van de snackwagen (`snackvan.js settleDay`), niet
  als bericht van Jelle op de telefoon terwijl `storycontact.js` dat kanaal al heeft. Een offerte per akte als appje van Jelle maakt hem
  zichtbaar in plaats van een regel in een lijst. S tot M.
- #1139 staat open (het panden-plakje, de bureaucratische ontknoping); de handlanger-regels zijn er. Afronden of in #1139 zeggen wat
  voor 0.70 telt. M, #1139.
- Namen: de code zegt "Us Mem Snacks" en "Durk en Douwe" (384 keer Durk, tweeling volgens `verhaal.md`); een notitie van de eigenaar
  zegt "Usmem Snacks" en "Douwe en Dirk". Vraag 5, niets veranderd.
- Nog niet bekeken (alleen code/test): de belletjes en de livestream van Jelle in het spel.

### Metgezel en wisselen (POLISH)
- **Tammo heeft geen sterkte.** `karakterbonus.js KARAKTER_BONUS.tammo` is `NEUTRAAL`; de canon zegt "in de ene loopbaan is Tammo
  goed, in de andere Tessa". Tammo is de regelaar en houdt van auto's: een kleine bonus bij rijden, sleutelen of taxi past in dezelfde
  tabel, met een regel in beeld (`explainLine`). S in code, de keuze is canon (vraag 6).
- **Geen vrij wisselen.** Wisselen gebeurt alleen per verhaalstap (`story.js updateCharacter`) en bij boeren en voetballen. De referentie
  laat je vrij wisselen buiten missies. Ontwerpkeuze, vraag 7; de techniek bestaat al (`swapCharacter`).
- **Je kunt de metgezel niets vragen.** Geen "wacht hier" of "kom mee"; hij volgt altijd. Een wachtcommando zou kunnen via
  `world.companionHold`, dat missies al gebruiken. S tot M, wens na 0.70.
- Samen spelen: online is de metgezel een computerfiguur van de gastheer en zijn de personages vast (gastheer Tammo, gast Tessa,
  `coop.fixedChars`); romantiek, Beppe en Jelle zijn lokaal per speler (`docs/COOP-GAST.md`, #429). `coopstatus.js` noemt deze systemen
  niet; dat is terecht, het zijn geen startbare onderdelen. Tussen twee echte spelers werkt K niet (alleen emotes, ADR 0047): bewust.
- Nog niet bekeken (alleen code/test): volgen, instappen en de wissel met de veeg in het echte spel.

## Vragen voor de eigenaar (canon, niet zelf besloten)

1. Tessa's dossier zegt in akte 1 nog "ontdekt dat ze een frietwagen wil" en Tammo's "bank zei nee op de frietwagenlening". Met de
   canon van 21-11 (de snackwagen komt pas laat) horen die weg. Mag de verhaal-lead dat gelijktrekken?
2. Mag de relatie op de personagekaart meegroeien (bijvoorbeeld vanaf M22 en na M26 een andere regel dan "beste vriendin en huisgenoot")?
3. De vier kleine keuzes in `storyromance.js` (het kaartje, de jas, zaterdag, de hand) tegen #1385 "geen keuzes of vertakkingen": houden
   (ze veranderen alleen een regel) of eruit?
4. Beppe's huis: over de grens in Friesland (zoals nu) of binnen de provincie (zoals het besluit van 28-11 in het dossier zegt)?
5. De rivaal heet in het spel "Us Mem Snacks" en de handlangers "Durk en Douwe"; een notitie zegt "Usmem Snacks" en "Douwe en Dirk". Welke is het?
6. Waar is Tammo beter in (rijden, sleutelen, taxi, iets anders)?
7. Vrij wisselen tussen Tammo en Tessa buiten missies: ja of nee?
