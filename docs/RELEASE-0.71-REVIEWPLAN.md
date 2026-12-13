# Reviewplan release 0.71.0 (AI-code-review, ADR 0034)

Voorbereiding voor `node scripts/release_gate.mjs --stage=review` en de reviewers van [RELEASEGATE.md](RELEASEGATE.md) (stap 1 tot en met 3).
Stand van 13-12, op `integratie-0.73` (tip `745b73532`) ten opzichte van de vorige tag `v0.70.0`: 856 bestanden, 65.721 regels erbij, 23.573 eraf
(inclusief 342 geluidsbestanden en 13 verhaalbestanden in `docs/`). Het pakket moet na het mergen van de open golf-branches opnieuw worden gemaakt
(zie [RELEASE-0.71-STAND.md](RELEASE-0.71-STAND.md)): dit plan noemt per gebied ook wat die branches toevoegen, zodat de reviewer weet wat nog komt.

## Volgorde

1. Mergen, `spec_check`, `--stage=auto`. Review pas daarna, op de uiteindelijke HEAD, niet op de huidige tip.
2. Eén reviewer per gebied hieronder (parallel); elke reviewer krijgt de diff van `v0.70.0` tot HEAD voor zijn bestanden en de bijbehorende spec.
3. Blokkerend zijn: gegevensverlies in een save, een protocolbotsing of -breuk, een hostrecht, een nieuw winterwoord, merk of persoonsgegeven, een
   netwerkverzoek buiten de constitution, en een workflow die geheimen of onbegrensde minuten kan gebruiken.

## Gebied 1: netwerk en Samen spelen (zwaarste risico)

Spec: `.specs-fire/standards/multiplayer.md`, `docs/COOP-GAST.md`, ADR 0007, 0063, 0069.

Bestanden sinds de tag: `game/js/coopextra.js` (+24), `coopextra3d.js`, `coopbronnen.js`, `coopfigures.js`, `coopfigures3d.js`, `coopplayers.js`,
`cutscenehost.js` (+32), `instapketen.js` (nieuw, 171 regels), `main.js` (+61), `scripts/coop/netsessie.mjs` (nieuw), `scripts/coop/muggings_net_test.mjs`
(nieuw), `scripts/coop_coverage.json`.

Wat de reviewer naloopt:

- **EXTRA-kanalen botsen niet.** `MISC_INSTAP = 20` is nieuw in integratie (nieuw kanaal, een oudere gast slaat het over). **Gevonden:** `golf1-p02` voegt
  `MISC_GORE = 21` toe en `golf1-p07` voegt `MISC_INBRAAK = 21` toe: dezelfde waarde. Na het mergen van beide moet een van de twee verschuiven (en nooit
  een bestaand getal hergebruiken); controleer ook of er nog andere EXTRA-id's of berichttypen bij komen uit `golf1-p12` (busdienst per speler), `golf2-p15/p22`
  (figuurkeuze, pings), `golf2-p24` (laden voorstellen, overdracht) en `golf2-p21` (zwemmen/duiken). Nieuwe vaste waarden staan achteraan (zie
  `REKW_SOORTEN`: de lijst is ook aangepast, kijk of de volgorde van bestaande soorten gelijk is gebleven; een verschoven index breekt een oudere gast).
- **Protocolversie en oudere gasten.** Een gast van 0.70.x tegenover een host van 0.71.0 en andersom: nieuwe berichten moeten genegeerd worden, niet
  crashen. Zie `scripts/coop/netsessie.mjs` en `coop_tcp_test.mjs`.
- **Gelijke speler, geen host-only.** Zoek in de diff naar nieuwe `isHost`-takken en bekijk elk: hoort het nog bij "wie de wereld draait" (toegestaan: de
  wereld, de klok van het spel) of is het een recht? Nieuw in de diff: scène overslaan (golf1-p01 maakt het "geen hostrecht"), laden voorstellen
  (golf2-p24), cutscene delen (golf1-p03, `cutdeel`), busdienst per speler (golf1-p12), handel (golf1-p06).
- **Beloning en voortgang per speler** (zie #429): `golf1-p09` (voetbal), `golf1-p07` (inbreken), `golf1-p06` (snackhandel) en `golf1-p12` (reizen) wijzigen wie
  geld en voortgang krijgt. Kijk of een wegvallende of later aansluitende speler niets verliest en niets dubbel krijgt.
- **Vertrouw de afzender niet.** Elk binnenkomend getal en elke id van een gast: begrensd, geen NaN, geen oneindige lus, geen toegang tot andermans save.
- **Constitution 4 en 10.** Geen nieuw extern verzoek, geen IP's in logs; nieuwe workflow `samen-vensters.yml` (golf2-p15/p22) draait echte vensters in Actions: let op minuten en
  geheimen.

## Gebied 2: opslag, saves en migratie (`gde-save-v1`-compatibiliteit)

Spec: `.specs-fire/standards/mechanica.md`, ADR 0064 (IndexedDB), AGENTS.md ("laat saves nooit stuk gaan").

Bestanden sinds de tag: `game/js/savegame.js` (alleen de haperingenlog eromheen, 5 regels), `storagekeys.js` (+3: `gde-haperingen`, `gde-flat-v1`), `settings.js`,
`settingsrules.js`, `flatnav.js` en `flatbuilding.js` (nieuw, flat per speler), `hitchlog.js` (nieuw, alleen dit apparaat). Toevoeging door open branches: golf1-p08
(startwoning-keuzekaart bij een nieuw spel #1409, boerenvoortgang), golf1-p09 (clubbezit, tribunes, academie per speler in het carrièreprofiel), golf1-p06
(snackhandel opslag), golf2-p19 (vrachtloopbaan), golf2-p21 (duiken, adem per gast), golf2-p10-bag (alleen wereld, geen save).

Nalopen:

- Een save van 0.70.0 laadt in 0.71.0 zonder foutmelding, en na opslaan zit er geen nieuw verplicht veld in dat 0.70.0 niet kent (terugkeer naar een oudere build
  moet niet crashen). Zoek elk nieuw `world.<veld>` dat in de save terechtkomt en controleer standaardwaarden bij `undefined`.
- Nieuwe sleutels zijn `gde-*`, nooit `gte-*`, en staan in `storagekeys.js`; ze staan **niet** in de save (flat en haperingenlog zijn per apparaat of per speler).
- "Alles volgt het verhaal" (bijbanen openen later): een bestaande save die al een bijbaan had, houdt die; een nieuw spel begint zonder. Controleer de
  migratie (`storyarc.js`, `chapterLineMigrate`, `electiveMigrate`) en dat een voltooid spel niets terugkrijgt dat dicht is.
- Een mislukte lading zet de oude stand terug en blokkeert bewaren (#1073): bevestig dat dit bij het nieuwe laadpad blijft werken.
- Tests schrijven nooit naar echte opslag: kijk in nieuwe tests naar `localStorage` voor `gde-save-v1`, `gde-settings`, `gde-prestaties-v1`.

## Gebied 3: ADR 0069, geen hostrechten, kickstemming

Spec: `.specs-fire/standards/adr/0069-geen-hostrechten.md`, `docs/MULTIPLAYER-VISIE.md`.

- De ADR zegt: kicken is een stemming van de andere spelers (J of N, tien seconden, één voorstel per 3 minuten, 10 minuten niet terug). In `game/` en
  `scripts/` bestaat **geen uitvoering**. De reviewer moet vaststellen of een host nog steeds kan kicken en hoe, en dit als bevinding melden (zie STAND, rood
  punt 4).
- `golf2-p24`: scan en test die nieuwe host-only paden melden (`docs/COOP-HOSTONLY-AUDIT.md`, nog niet gemerged): bekijk of de scan werkelijk faalt bij een nieuw pad.
- Issues #1559 tot en met #1568 en #1581 tot en met #1586 zijn de lijst van wat nog host-only is; elk in 0.71.0 gesloten issue moet bewijs hebben.

## Gebied 4: releaseketen en Actions

Bestanden: `.github/workflows/release.yml` (+474), `world-build.yml` (+340), `meetmachine.yml` (+245), `zware-audits.yml` (+232), `beeld.yml` (+154),
`smoke-windows.yml` (+119), `test.yml` (+123), `pr-beelden.yml`, plus de bestaande platformworkflows; `desktop/release.sh` (de releasenotes zijn naar
`scripts/release/release_notes.mjs` verhuisd, -65 regels), `scripts/release/bump_version.mjs`, `ci_checks.mjs`, `scripts/release_gate.mjs`,
`scripts/release_builds.mjs`, `docs/ACTIONS.md`.

- Gelijktijdige jobs binnen de grens (20), `retention-days` gezet, `workflow_dispatch` voor de dure builds, geen geheimen in logs of artefacten.
- `release_notes.mjs` bouwt de notities uit `CHANGELOG.md` en de gate: controleer op een droge run met `--tag=v0.71.0` dat de sectie wordt gevonden en dat de
  tekst van de oude release.sh (installatie-uitleg voor Windows, macOS en Linux, niet-ondertekend) inhoudelijk behouden is.
- `desktop/main.js`: `GDE_TEST_VISIBLE` (via `testvisible.cjs`) is alleen voor testruns en moet in een gewoon gestart spel uit staan (`backgroundThrottling`,
  `fullscreen`, minimaliseren).
- Release-bewijs: `--verify` moet op HEAD groen zijn; de nooduitgang `GDE_RELEASE_SKIP_GATE=1` alleen met akkoord van de eigenaar.

## Gebied 5: wereld, prestaties en externe data

Bestanden: `game/js/` met +/- vooral in `grass.js` (+97), `streetfurniture3d.js` (+102), `interiors.js`, `interiorbuild3d.js`, `interiorcam.js`,
`interiordoor.js`, `plane3d.js`, `vehiclelook3d.js`, `sightline.js`, `flatbuilding.js`. Open branches: golf1-p17 (horizon-impostors, gebakken licht per tegel,
BLOB ao1), golf2-p10-bag (BAG en rijksmonumenten uit PDOK, gevelstijl per bouwperiode), golf2-p08b (platteland), golf1-p12 (trein en vaarlijn),
golf2-p21 (water en duiken).

- Frametijd per beeld: de "in kleine stukjes per beeld"-bouw (grasland, straatdetail, interieurplan) mag geen werk laten liggen na het verlaten van een gebied
  of dubbel uitvoeren (#1534). Controleer of er `allocatie in de beeldlus` bijkomt.
- Interieurs bouwen alleen bij zicht en blijven zes seconden: geheugenlek bij veel wisselen (`dispose`)?
- BAG/PDOK (golf2-p10-bag): constitution 4 laat alleen openbare leesopvragen toe zonder spelergegevens; hier is het **ontwikkeltijd** en komt het in de wereldbouw,
  niet in het spel zelf. Bevestig dat het spel niets ophaalt, dat bronvermelding (aftiteling, NOTICE, LICENTIES) klopt en dat de ADR-nummering 0070 is.
- Nieuwe wereldtests: de zes wereldtests die bij 0.70.0 rood waren (#1511) moeten nu groen zijn.

## Gebied 6: speltekst en regels (constitution)

- `game/js/loopbaanbarks_data.js` (3919 regels, 3648 zinnen): winterwoorden (nu 1 treffer, regel 2129), merken en personen, Nederlands, geen "de Grunn", geen
  taal die een AI-kenmerk lijkt (zie `scripts/ai_tells_scan.mjs`).
- `game/storydata/script.json`, `docs/verhaal/`: nieuwe namen alleen als de speler hem al kent (#1362); "Escapade" staat in het merkenregister met "let op".
- Geen echte persoonsnamen of -gegevens; handles van audioauteurs alleen in `docs/AUDIO-LICENTIES.md` en de credits (constitution 4).
- Zomer: kleuren van vloeren en meubels zijn zomers; geen sneeuw of ijs (ook geen "ijs" als woord in nieuwe regels).

## Gebied 7: audio en stem

342 nieuwe geluidsbestanden in `game/audio`. Controleer niveau (de niveaumeting (LUFS en piek) uit golf1-p05), dat elk bestand in de manifestlijst
staat, en de licentie en herkomst per bestand (CC0 of CC-BY; geen Mixamo). Voicedekking: 5641 van 5642 (de ontbrekende regel is Schipper Lubbert).

## Wat de reviewers uit de bevindingen moeten teruggeven

Eén bevinding per probleem in `release/findings-schema.json`, met bestand, regel, ernst (blokkerend, belangrijk, nit) en een voorstel. Bekende bevindingen om mee
te beginnen (niet opnieuw ontdekken): loopbaanbarks "ijs" (blokkerend), EXTRA-id 21 dubbel (blokkerend na de merge), kickstemming ontbreekt (besluit nodig),
Nederlandse bestandsnamen (`instapketen.js`, `loopbaanbarks*.js`, `uitlegkaarten.js`), "Escapade" in `script.json:10047`.
