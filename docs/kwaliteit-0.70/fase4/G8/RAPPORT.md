# G8 canonbesluiten (fase 4, kwaliteitsronde 0.70)

Branch `fase4-canon`, vanaf origin/main 667147f8d. Hoort bij #1460 en #1385. Bron van de besluiten: de eigenaar op 10-12, voorbereid in `canonvragen-10-12.md` van de coördinator.

## 1. Romantiek: geen keuzes

- De vier kleine keuzes na O1 (het kaartje), O4 (de jas), O7 ("Welke zaterdag?") en O12 (de hand of de radio) zijn weg. `storyromance.js` en `storyromance_test.mjs` zijn verwijderd; `storybridgerun.js` speelt de scène en zet alleen `bridge:<id>`.
- De scènes zelf blijven: ze dragen verhaal en spelen nu zonder keuzepaneel.
- Het kaartje kwam later terug in O12 (een extra regel per vlag). Nu staat het voor iedereen in de regie van O12: het hangt nog op de koelkast, naast de lijst (`docs/verhaal/nieuw/09-script-akte6.md`, `script.json` opnieuw gebouwd). Geen nieuwe gesproken regel.
- Oude saves: `storyarc.js` `keepSavedFlag` (met `RETIRED_FLAG_PREFIXES = ['romantiek:']`) laat de vlaggen bij het laden vallen; de rest van de vlaggen blijft. Er was geen spelcode meer die ze las.
- Audits: `verhaal_systemen_audit` D11-D12 en `verhaal_keten_audit` K4 eisen nu dat geen brug een regel per vlag heeft en geen spelcode een `romantiek:`-vlag zet of leest.
- Bijbel §5 regel 1, §4 structuur, §5 voorwerpen en §6.3, de spec `.specs-fire/standards/verhaal.md`, ARCHITECTURE, COOP-GAST, RUGGENGRAAT, VERHAAL-RELATIE, ROMANTIEK-TEMPO en VERHAAL-GATEN zijn gelijkgetrokken: geen keuzes, behalve de M29-tafel.

## 2 en 3. Us Mem Snacks en Durk

- "Usmem" in de docs is "Us Mem" geworden (BEZIT, BEZIT-VERIFICATIE, COOP-GAST, UI-FIXES, reviews/FIXES). Code, opnames en ids (`usmem`-status, `usmemvet`, `bz_usmem`) zijn niet aangeraakt. De CHANGELOG-regels van uitgebrachte versies en het gatebewijs `docs/reviews/gate-22-11/gameplay.json` zijn geschiedenis en blijven staan.
- "Dirk" als naam van de chauffeur: rechtgezet in RUGGENGRAAT en PERSONAGES-DOSSIERS. Wat overblijft zijn de vragen zelf in `docs/kwaliteit-0.70/systemen/verhaal-mensen.md` en de verantwoording in VERHAAL-VERIFICATIE ("niet hernoemd"). De memorynotitie `verhaal-kern-snackwagen.md` had de oude namen al niet meer.

## 4. M29 en M25

**M29, de lange tafel.** Na het neerzetten van de tafels vraagt Willemien: "De lange tafel nog. Waar moet die staan?" Drie plekken, elk met één kort antwoord van haar:

| Keuze | Willemien |
|---|---|
| Voor het huis | Voor het huis. Dan zien ze dat het er weer staat. |
| Onder de boom | Onder de boom. Daar zaten we vroeger ook altijd. |
| Midden op het erf | Midden op het erf. Dan hoeft niemand te roepen. |

Ingetogen, zonder grap over de schade of over slachtoffers (constitution 6): het huis staat er weer, de buurt zit samen. Geen tag, vlag, klok of fout antwoord; het feest en de uitslag zijn voor elke keuze hetzelfde. Techniek: `stagechoice.js` kent `option.replyWho`. Het antwoord klinkt uit de lines-bank en staat in de paneeltekst, zodat een gast het leest. `voicelines_collect.mjs` telt die antwoorden mee.

**Spraak.** Vier nieuwe opnames (Willemien, stem Aoede), gemaakt met `tts_lines.py` via de LiteLLM-gateway en de opdrachtenlijst `scripts/tts_m29_tafel.json`. Kosten $0,0016 (budget $2). Er is geen Groningse spreektekst. Volgens de fallback van 29-11 zijn de regels in het Nederlands ingesproken met een Gronings accent en gemarkeerd als `dialect-nog-te-doen` (besluit 29-11: geen nieuwe dialectronde). `voice_coverage`: 5625/5625. Door een mens beluisterd: nee.

**M25, meer bakspel en geen keuze.** De oefenronde in Oma's keuken is nu drie eierballen in plaats van twee. De laatste bak je zoals morgen op het Ontzet: zonder de mosterd, die zit in de saus. De speler oefent het verschil met de wedstrijd van M26 zo hier, en niet pas bij de jury. `bakeround.js` `createBake({ lastOrder })`: opnieuw beginnen zet de eerste volgorde terug. Makkelijk geeft twee ballen (de tweede in de Ontzet-volgorde), Overslaan één bal zonder wissel. De melding bij de wissel is tekst (`lastText`) zonder opname, net als "Eierbal 1 van 3 is goud". De gesproken `say` van de stap klopt nog voor de eerste ballen.

## 5. Samen spelen

- **M29-tafel:** M29 is een verhaalstap van wie het spel opende. Een gast doet mee als hij bij Meedoen J zei; anders speelt hij M29 later in zijn eigen verhaal. Wie in de missie zit, stemt (#686). De meerderheid wint, bij een gelijkspel de opener, en zonder stemmen geldt de laatste optie. Een gast leest Willemiens antwoord in het paneel; de opname klinkt alleen bij de gastheer. Er is geen verschil in beloning of voortgang. Bij wegvallen of later aansluiten is er niets te herstellen. Deze regel staat in `docs/COOP-GAST.md` en in de CHANGELOG.
- **Overgangsscènes:** ongewijzigd: van wie het spel opende, lokaal, zonder netwerkbericht. Er bestaat nu ook geen keuze meer.
- **M25:** ongewijzigd. Een gast bij het fornuis drukt mee via `bakePanel`; de wissel van volgorde reist mee in de paneelstand.

## Tests

Gedraaid en groen: `verhaal_geen_keuzes_test` (nieuw, 21), `akte6_test` (189), `akte5_test` (236), `bakeround_test` (31), `akte45_aaa_test`, `akte5_slot_test`, `verhaal_keten_audit_test`, `verhaal_keten_audit`, `coop_coverage_audit(_test)`, `usmem_naam_test`, `voice_coverage`. De rest staat in het eindverslag.

`verhaal_systemen_audit` geeft 5 fouten (A3 N12, C5 voetbal bij h12-hoving, E7, H6 M03->N1, H7 h12d-avond). Die gaan niet over keuzes of romantiek en staan los van deze wijziging.

## Nog niet bekeken

Niets van deze ronde is in Electron of in beeld gezien: het M29-paneel met Willemiens antwoord, de bakwissel in M25, de overgangsscènes zonder paneel en het gastscherm. Ook niet beluisterd: de vier nieuwe clips.

## Open punt voor de coördinator

- M23 "De colonne" heeft een `choice` (wie rijdt naast de snackwagen) die als `keuze:bond-*` onthouden wordt en in M26 bepaalt welke straat dichtgaat (`missions_akte5.js` regel 120). Dat is een keuze binnen een missie met een klein gevolg in het verloop. Het spec noemt `choice`-rondes in missies nu "spel, geen verhaalkeuze". Wil de eigenaar ook dit gevolg weg, dan is dat een aparte vraag.
