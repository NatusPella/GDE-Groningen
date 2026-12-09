# Kwaliteitsronde 0.70: bijbanen in de stad

Audit voor #1460, branch `au-bijbanen-stad-09-12`. Gekeken als speler en game designer. De vraag was: is elke baan meer dan een meerkeuzevraag of een balkje, en heeft hij een eigen moment? Referentie (intern): de bijbanen en activiteiten van een grote open-wereldgame van nu. Die hebben elk een eigen plek in beeld, rekwisieten en figuranten die reageren, opbouw binnen een dienst, en elke ronde voelt anders.

**Bewijs:** code, de bestaande tests en eigen simulaties van de pure regels (`bijbaanregels.js`, `sidejobpack_rules.js`, `casework.js`, `keuzewerk.js`, `missie_snackbar.js`). **Niets uit dit pakket is in het echte spel bekeken** (geen Electron-slot gebruikt); elk systeem is dus "nog niet bekeken (alleen code/test)". `keuzewerk_test.mjs` en `casework_test.mjs` slaan zichzelf over zonder `data/cache/province`.

## Scorekaart

Cijfers 1-5: doel, lus, feedback, beloning, samenhang, samen spelen.

| Systeem | Bestanden | Doel | Lus | Feedback | Beloning | Samenhang | Samen | Oordeel | Meer dan keuze/balk? Eigen moment? |
|---|---|---|---|---|---|---|---|---|---|
| Fietsdepot-handhaver | `sidejob_fietsdepot.js` | 4 | 4 | 3 | 3 | 3 | 1 (N) | POLISH | Ja: fietsen sjouwen, boze eigenaren ontwijken. Eigen moment bij het station. |
| KEI-week verhuizer | `sidejob_verhuizing.js` | 4 | 4 | 4 | 3 | 3 | 1 (N) | POLISH | Ja: sjouwen, voorzichtig rijden, Tammo/Tessa sjouwt mee. Het beste van het pakket. |
| BOA voor een dag | `sidejob_boa.js`, `casework.js` | 3 | 3 | 3 | 1 | 3 | 1 (N) | HALF | Nee: een rekensom met drie bedragen. De overtreding staat alleen als tekst in beeld, de overtreder is een figurant. |
| Dossier naar de rechtbank | `sidejob_rechtbank.js` | 3 | 3 | 3 | 3 | 3 | 3 (J, jury) | POLISH | Deels: geheugenquiz, maar wel met een echte wandeling van het politiebureau naar het Gerechtsgebouw. Na 5 dossiers herhaalt het. |
| Cabaret in de Stadsschouwburg | `sidejob_cabaret.js` | 4 | 4 | 3 | 1 | 3 | 3 (J) | POLISH | Een balk (timing), maar met een eigen act en tekst. Er is geen zaal en geen podium in beeld. |
| Tien kantoorklussen | `sidejob_keuze.js`, `keuzewerk.js` | 2 | 2 | 2 | 1 | 3 | 2 (loket J, 9 N) | HALF | Nee: drie meerkeuzevragen met een voor de hand liggend antwoord, zes vragen per baan. Na de eerste ronde sta je al aan de balie. |
| Strandwacht | `sidejob_paneel.js`, `bijbaanregels.js` | 3 | 3 | 2 | 2 | 2 | 1 (N) | POLISH | Half: op de quad naar een marker rijden en fluiten. Er is geen zwemmer in beeld. |
| Kermisexploitant | idem | 2 | 3 | 2 | 3 (was 1) | 2 | 1 (N) | HALF | Nee: een balkje in een tekstpaneel. De attractie zelf staat niet in beeld. |
| Brugwachter | idem | 2 | 3 | 2 | 3 (was 1) | 2 | 1 (N) | HALF | Nee: een knop in een tekstpaneel. De echte brug bij het startpunt gaat niet open. |
| Stadmissies: 7 ritten (museumbus, suikerbieten, herstelploeg, Radio Noordkust, stille levering, cabaretgeluid, Bernhards karretje) | `sidejob_stad.js`, `stadmissies.js` | 3 | 3 | 2 | 3 | 3 | 1 (N) | HALF | Nauwelijks: zeven keer "rij naar een marker en sta N s stil" met een meter. De doelen zijn willekeurige straatpunten, niet de dorpshuizen, bankjes of poorten uit de tekst. Alleen de bietenoplegger heeft beeld. |
| Rave in het Telefoonhuis | `sidejob_stad.js`, `stadmissies.js` | 3 | 4 | 3 | 3 | 3 | 1 (N) | POLISH | Een volumebalk met fases (opbouw, piek), wel met een eigen plek. Er is geen zaal in beeld. |
| Vismarktkoerier | `sidejob_pack.js`, `sidejobpack_rules.js` | 3 | 3 | 3 | 3 | 4 | 1 (N) | POLISH | Ja: fietsen met een koelkist. De "restaurants" zijn willekeurige straatpunten zonder terras. |
| Studentenfeest | idem | 3 | 3 | 3 | 1 | 4 | 3 (J) | HALF | Nee: meerkeuze, en de gast noemt het antwoord zelf ("iets kouds en fris"). |
| Boerenmarktkraam | idem | 4 | 4 | 4 | 3 | 4 | 3 (J) | POLISH | Ja: afwegen in stappen van 50 g, met een kip die op de weegschaal springt. Een goed eigen moment. |
| Toeristengids | idem | 3 | 4 | 3 | 3 | 4 | 3 (J) | POLISH | Deels: met de groep naar stops lopen is goed. Het verhaal kiezen is meerkeuze met een duidelijk antwoord. |
| Snackbaroverlast | `sidejob_snackbar.js`, `missie_snackbar.js` | 3 | 3 | 3 | 1 | 3 | 3 (J) | HALF | Meerkeuze met verborgen kracht, na twee keuzes klaar. "Drie fatbikes tegen de gevel" staan niet in beeld; de groep loopt weg. |

**Telling:** AF 0, POLISH 9, HALF 7, KAPOT 0 (de kermis en de brug waren kapot qua balans; gefixt in deze branch).

## Wat het hele pakket raakt

1. **Loon per minuut (bug, nieuw issue #1468).** Bij de banen met een keuzepaneel begint de volgende ronde 1,6 s later en sta je dan al op de plek. Kantoorklussen leveren zo ~€70.000 per uur op, de snackbar ~€110.000 en het studentenfeest €60.000-110.000. Het cabaret haalt ~€40.000 en de BOA ~€16.000. De referentie is €3.150 per uur (`scripts/lib/economiesim.mjs`). Dit is de belangrijkste taak van dit pakket.
2. **Meerkeuze zonder spanning.** Bij kantoorklussen, studentenfeest, toeristengids en BOA staat het goede antwoord vaak al in de vraag. Er is geen risico, geen opbouw binnen een dienst en weinig inhoud: 6 vragen per kantoorklus, 5 dossiers, 10 BOA-zaken.
3. **Geen moment in beeld.** Zeven ritten, de kermis, de brug, het cabaret en de rave spelen zich af in een tekstpaneel of bij een marker. Er staat geen attractie, brugdek, zaal, podium, dorpshuis of bankje in beeld. De referentie toont altijd waar je bent en wie er reageert.
4. **Samen spelen als fooiknop.** De J-rollen bij loket, cabaret, snackbar, studentenfeest, kraam en gids zijn grotendeels "druk E, extra fooi" (`bijbaanhulp.js` `hulpStap`, maximaal 3). Dat werkt, maar is geen samen spelen. Een gast stemt niet mee over het antwoord, ook al bestaat de stemregel van de verhaalkeuzes al (`coopgroep.js` `stemKeuze`).

## Samen spelen: wat is nodig per "N"

Bekeken naast `au-samen-spel-09-12` (gatenlijst in `docs/kwaliteit-0.70/systemen/samen-spel.md`, punten 5 en 10) en `au-bijbanen-rijden-09-12` (bus, lijn, melkrit; niets uit dit pakket). Nog niet dubbel gedaan; geen van beide branches raakt deze banen in `BIJBAAN_REGELS`.

| Baan | Status | Wat nodig is | Grootte |
|---|---|---|---|
| verhuizing | N | Rol "tweede sjouwer" (`positie: true, actie: true`). Hergebruik `buddyTake`/`updateBuddy` (het meesjouwen van Tammo/Tessa) met het lichaam van de gast (`coopbestuur.js` `lichaamVan`) in plaats van `world.companion`. In de rit is de gast bijrijder, zoals bij `vracht`. Schade telt voor beiden. | M (samen-spel punt 5) |
| fietsdepot | N | Rol "tweede handhaver": `helperActie` pakt de dichtstbijzijnde fiets op vanaf de plek van de gast en laadt hem in het busje. De protesteerder kiest de dichtstbijzijnde drager. `interact` en `prompt` lezen nu alleen `hoofdspeler`. | M |
| vismarktkoerier | N | Bezorgerpatroon (`bezorger`: `positie: true`): elke koerier op een eigen fiets, met meer adressen als er meer koeriers zijn. De koeling blijft per kist. | S-M (samen-spel punt 10) |
| boa | N | Juryregel zoals bij de rechtbank (`juryGenade`): een tweede BOA zet één fout bedrag recht (S). Beter: de cijfertoets van de gast telt als stem via `paneel` en `stemKeuze` (M). | S/M |
| 9 kantoorklussen (studiestaat t/m energielabel) | N (standaard) | De factory heeft al een `helperActie` (tweede balie). Alleen een regel in `BIJBAAN_REGELS` en een register-/SAMEN_KAN-regel ontbreken, dus S. Om er echt samen spelen van te maken: de stem van de gast telt mee (M). | S (+M) |
| strandpost | N | Tweede quad of bijrijder. Wie als eerste bij de zwemmer is en fluit (`positie: true, actie: true`), telt. De regels lezen nu de afstand van één voertuig. | M |
| kermisdraai | N | Tweede bediener: de E van de gast in het groen telt als `goed` voor de fase (`helperActie` naar `stapRonde` met `act`). | S |
| brugdienst | N | Tweede brugwachter: de gast bedient de slagboom (E sluit de autorij af, minder klachten). Er is nieuwe regellogica nodig. | M |
| 7 stad-ritten | N (standaard) | Passagiersrol zoals bij taxi (`positie: false, actie: false`, volle loon), S per baan. Met een eigen E-hulp (suikerbieten: sneller laden; herstelploeg: korter wachten; Radio Noordkust: cameraman), M. | S (+M) |
| telefoonrave | N (standaard) | Tweede DJ: de E van de gast duwt het volume één stap naar de band. | S |

## Taken per systeem

Grootte S (< halve dag), M (1-2 dagen), L (meer).

### Pakketbreed
- Loon per minuut van de paneelbanen naar ~€100-150, met een nieuwe plek of klant per ronde (`sidejob_keuze.js` `round`, `sidejob_snackbar.js` `groepSpots`, `sidejob_pack.js` partyJob en stallJob, `casework.js` `CABARET.pay`), plus een test die rondeduur en loon naast elkaar legt. **M, #1468.**
- Een gast stemt mee over het antwoord bij de meerkeuzebanen (`paneel`-bericht, `stemKeuze`). **M, nieuw.**

### Fietsdepot (POLISH)
- Een test voor de ronde (fietsen gevonden, laden, protest neemt de fiets terug, `onCarryLost`). **S, nieuw.**
- Een geluid en animatie bij "in het busje" (nu alleen een melding). **S, nieuw.**
- Samen: tweede handhaver (zie tabel). **M.**

### Verhuizing (POLISH)
- Een test (laden, klap bij afremmen, uitladen, `deliveredCheck`, buddy-pad). **S, nieuw.**
- De overgang van "rijden" naar "uitladen" vraagt het busje binnen 16 m van de deur. Bij een deur aan een smalle straat is dat nog niet gezien. Controleren in beeld. **S.**
- Samen: tweede sjouwer. **M, samen-spel punt 5.**

### BOA (HALF)
- Meer dan een rekensom: laat de overtreding in beeld gebeuren (bel, duiven, bakfiets op het gras als figurant of rekwisiet). Dan is het een moment en geen formulier. **M, nieuw.**
- Meer zaken en een opbouw binnen de dienst (moeilijkere regels bij een hogere reeks). **S.**
- Samen: juryregel. **S.**

### Rechtbank (POLISH)
- Meer dossiers (nu 5, er komen herhalingen na een paar rondes). **S.**
- Comment in `casework.js` `verklaringPay` zegt "60" terwijl de basis 30 is. **S.**

### Cabaret (POLISH)
- Het loon: 205 basis per ronde van 45 s is ~€40.000 per uur. Verlaag `CABARET.pay.perPoint`. **S, #1468.**
- Een zaal in beeld (podium, publiek), of de camera naar de Stadsschouwburg. **M.**

### Kantoorklussen (HALF)
- Elke baan een eigen mechaniek in plaats van drie vragen. Het Loket is een wachtrij (nummer, omroepen), StudieStaat is rekenen onder tijd, de promotie heeft de juiste volgorde van de stoet en het energielabel ontmaskert een verkoper over meerdere beurten. **L, nieuw.**
- Minstens 12 vragen per baan, en foute antwoorden die minder voor de hand liggen. **M.**
- De volgende ronde niet op dezelfde plek (zie #1468). **M.**
- Samen: regels in `BIJBAAN_REGELS` voor de negen banen (helperActie bestaat al). **S.**
- Opgelost in deze branch: "BERNARD · KARRETJE" en "Bernards" tegenover "Bernhard". Open: Bernhard telt in het vak taxi (`loopbaan.js`) en het vak podium heet "promotieteam" bij een academische promotie. **S.**

### Strandwacht (POLISH)
- Een zwemmer (figurant in het water, zwaaiend) op de plek van de oproep, en een fluitgeluid. **S-M.**
- Samen: tweede quad. **M.**

### Kermisexploitant (HALF)
- Gefixt: niets doen haalde 51 van de 51 basis. Nu kost een fase zonder druk geduld, dus niets doen mislukt (test in `bijbaanregels_test.mjs`).
- Een attractie in beeld die draait als je goed drukt. **M, nieuw.**
- Samen: tweede bediener. **S.**

### Brugwachter (HALF)
- Gefixt: één keer openzetten gaf ~360 basis (vijf keer de schatting). Niets doen heette een "foutloze dienst". Nu geeft een lange autorij bij een open brug elke 8 s een klacht. Een dichte brug laat de auto's sneller weg dan ze komen, en een dienst zonder een enkel schip mislukt (tests).
- De echte brug bij het startpunt (`ankerBijBrug`) laten openen en sluiten, en boten laten doorvaren. **M-L, nieuw.**
- Het loon per schip (12) is met goed spel ~€200 per dienst van 90 s. `LOON_SCHATTING` (max 84) gaat nog uit van 6 schepen; herijken. **S.**

### Stadmissies, 7 ritten (HALF)
- De doelen op de echte plek zetten: de dorpshuizen in het Hogeland, de bankjes, de poort van de kliniek en de drie hoeken van de Schouwburg in plaats van willekeurige straatpunten op 220-520 m. Met een rekwisiet of figurant op elk doel (fotograaf, koffietafel, portier). **M, nieuw.**
- Radio Noordkust, stille levering, cabaretgeluid en Bernhards karretje starten alle vier op hetzelfde punt (`STAD`, Grote Markt). Elk een eigen startplek (de Schouwburg bij de Stadsschouwburg). **S.**
- Meer variatie dan "stilstaan tot de meter vol is". Per baan één eigen regel, zoals in de rave. **M.**
- Samen: passagiersrol. **S per baan.**

### Rave (POLISH)
- Een zaal in beeld (lichten, dansers) die meebeweegt met het volume. **M.**

### Vismarktkoerier (POLISH)
- De doelen bij terrassen of restaurants rond de Vismarkt (de intro belooft dat), niet tot 5 x 520 m verderop. **S.**
- Samen: bezorgerpatroon. **S-M.**

### Studentenfeest (HALF)
- De gast noemt het antwoord. Laat hem iets zeggen dat je moet onthouden of combineren (twee gasten tegelijk, een bestelling voor een tafel). **M.**
- Het loon per minuut: zie #1468. **M.**

### Boerenmarktkraam (POLISH)
- Een kraam met waar en een weegschaal in beeld. Nu alleen figuranten. **M.**

### Toeristengids (POLISH)
- Het juiste verhaal ligt voor de hand (de toerist zegt "vroeger", het antwoord is "geschiedenis"). Laat hem iets indirects vragen. **S.**

### Snackbaroverlast (HALF)
- De drie fatbikes staan niet in beeld en de groep loopt weg in plaats van te fietsen. Zet fietsen bij de gevel (`buildBike` uit `sidejobkit.js`) en laat de groep wegfietsen. **M.**
- Het loon per minuut: de groep staat 4-5 m van het startpunt, dus de volgende ronde begint meteen (#1468). **M.**
- Controleren: "Kroketkoning" als zaaknaam mag niet op een echte keten lijken (constitution 2). In de slottekst "Het wordt ze te koud" past bij altijd zomer beter "te laat". **S.**

## Gefixt in deze branch
- `bijbaanregels.js`: de kermis telt een fase zonder druk als fout. De brug geeft elke 8 s een klacht bij een te lange autorij, laat de auto's sneller weg als hij dicht is en laat een dienst zonder schip mislukken. Getest in `scripts/bijbaanregels_test.mjs` (174/174) en `bijbaan_loonschatting_test.mjs` (11/11).
- `sidejob_rechtbank.js`: het paneel toonde letterlijk "{SPACE}: op weg" (`choicepanel` zet de flash als platte tekst).
- `keuzewerk.js`: "BERNARD" en "Bernards" zijn nu Bernhard.

## Nog niet bekeken
Alles in het echte spel: beeld, geluid, de figuranten, de prompts en of de doelen haalbaar zijn. `keuzewerk_test` en `casework_test` draaiden niet (geen provincie-cache).
