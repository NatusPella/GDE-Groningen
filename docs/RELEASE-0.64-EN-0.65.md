# Draaiboek: 0.64.0 en 0.65.0 uitbrengen

Stand 17-11-2026, op main `3a0d44d29`. Dit is het draaiboek voor de twee releases waar de
eigenaar om vroeg ("0.64.0 niet overslaan"). Het beschrijft de mechaniek en de valkuilen die
ik in de keten heb nagegaan; het is geen opdracht om te releasen — dat doet de coördinator, en
publiceren wacht op akkoord van de eigenaar (constitutie 8).

## Waarom dit draaiboek bestaat

`desktop/release.sh` leidt de versie af uit `desktop/package.json` en haalt de changelog op
met `scripts/changelog_section.cjs <versie>`. Op main staat de versie nu op **0.63.0**, terwijl
de changelog twee blokken heeft: `## [0.64.0]` (8 regels) en `## [0.65.0]` (53 regels).

Wie nu `npm run release -- minor` doet, krijgt daardoor **v0.64.0** met de 8 oude regels als
releasenotities, terwijl de code de volledige 0.65-inhoud is. De tag en de notities kloppen dan
allebei niet bij wat erin zit. Daarom eerst 0.64.0, daarna 0.65.0.

## Stap 1 — 0.64.0 uitbrengen

Basis: `df4d1c0d8` ("0.64.0: perf-gatetest p95-case 38ms"). Dat is de laatste commit met het
0.64.0-blok in de changelog en het is een voorouder van main, dus de tag-keten blijft geldig.

```bash
git switch -c release-0.64.0 df4d1c0d8
cd desktop && npm run release -- minor
```

**Gebruik een branch, geen detached HEAD.** `release.sh` doet aan het eind `git push -q`
(regel 162) zonder upstream op te geven, en met `set -e` (regel 21) stopt het script dan.
Op een detached HEAD faalt die push ("You are not currently on a branch"), en omdat de tag
een regel eerder al is gezet, blijft er een **tag zonder release** achter. Met een eigen
branch die je één keer pusht (`git push -u origin release-0.64.0`) werkt de push in het
script wel.

Wat het script doet: versie 0.63.0 → 0.64.0, de android-versies mee, de changelog-sectie van
0.64.0 als notities, tag `v0.64.0`, pre-release omdat het met `0.` begint, en pushen.

**Vóór de release:** de releasegate moet op deze commit groen zijn
(`node scripts/release_gate.mjs --stage=auto --from=v0.63.0` vanaf deze checkout, daarna
`--verify`). Op `df4d1c0d8` vraagt de plan-modus static, perf, visual en review; **world valt
af** (geen wereldbouw in die diff, 67 bestanden). Zonder groen bewijs bouwt `release.sh` niet.

**Twee valkuilen die ik heb gezien:**

1. Er is geen `data/cache/province` en geen `game/world` in een verse worktree, dus tests die
   de wereld nodig hebben slaan over of vallen om. Link ze (`GDE_PREBUILT_WORLD` en een
   junction naar `data/cache`) of stage eerst.
2. Electron kan op deze machine geen profiel onder `%TEMP%` aanmaken ("Lock file can not be
   created", "Toegang geweigerd"). Zet `TEMP`/`TMP` op een schrijfbare map of gebruik
   `PERF_PROFILE_DIR`; anders levert de perf- en beeld-fase nul metingen.

## Stap 2 — 0.65.0 uitbrengen

Basis: main na de 0.64-tag, met alles erin (de menu-ronde, de QoL-ronde, de reviewfixes, de
bruggentest).

1. Zet de versie expliciet op 0.65.0 **vóór** de release, anders maakt `-- minor` er 0.65.0
   vanaf 0.64.0 — dat klopt toevallig, maar alleen als stap 1 de versie op 0.64.0 heeft gezet
   en die commit in de geschiedenis zit. Controleer het met
   `node -p "require('./desktop/package.json').version"`.
2. De changelog-sectie van 0.65.0 heeft 53 regels; controleer dat `changelog_section.cjs 0.65.0`
   ze allemaal vindt en dat `[Unreleased]` leeg is.
3. Releasegate vanaf de 0.64-tag: `--from=v0.64.0`. Alle vijf fasen plus de acht reviewers.

## Wat er in 0.65.0 zit (samengevat)

- De escape-menu's op AAA-niveau: koppen met stand, echte hiërarchie, een rechterkant die iets
  toevoegt in plaats van de lijst te herhalen (#980).
- De kaartpopup, het verdwijnen van het dubbele telefoonscherm en de berichtenlijst, de
  benchmark bij Beeld, de cheatsregel één keer, de gesplitste toetsenvarianten.
- Drie Te-doen-rijen: uitkijkpunt, evenement van vandaag, dierenboek (#844).
- De QoL-ronde: eten en vis in de savegame, hulpaanbod, missieklok, medailles over alle standen,
  kloppende tellers, dempen als schakelaar, radio-ondertitels, drie Samen spelen-fixes.
- De netfixes van #982 en de laadlogica van #929.
- Twee crashfixes die in de menu-ronde waren ontstaan (Veroverd, Cheats) en een designregel-fix
  in de kaartscrim.
- `scripts/bridge_all_test.mjs`: 411 bruggen gecontroleerd op een dicht dek (#919).
- `scripts/qa/menu_panels_probe.mjs` en `scripts/menupanel_smoke_test.mjs`: bewaken dat elk
  menu-onderdeel opent en dat zijn namen bestaan.

## Wat níet in de release zit

- #981 (voetbal in de Euroborg): een epic, geen bug; eerst de Samen spelen-regel en de vraag
  verhaal-of-activiteit beantwoorden.
- De vierde #844-kandidaat (wijk verkennen): raakt de veroverrail, vraagt een ontwerp.
- De restposten van de zes bugs: allemaal een mens die kijkt, voelt of speelt (zie de comments
  op #917, #919, #929, #953, #958 en #982).
- De TTS-opnameronde (#735): audio maken is een eigenaarstaak.
