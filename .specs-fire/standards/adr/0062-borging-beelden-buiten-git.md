# 0062 - Borging: baseline en beeldreferenties buiten git, hashes en fixtures in git

- **Status:** voorgesteld
- **Datum:** 2026-12-11
- **Spec:** `.specs-fire/standards/testing-standards.md`; uitvoering in `scripts/gezondheid.mjs` en `scripts/lib/gezondheid.mjs` (baseline), `scripts/kwaliteit/beeldregressie.mjs` en `scripts/kwaliteit/referenties.json` (beelden), `scripts/coop/fixtures/*.json.gz` en `scripts/testbank_fixtures_test.mjs` (Samen spelen); uitleg in docs/TESTEN.md ("Borging") en docs/KWALITEITSMACHINE.md (#1460)

## Context

De borging van de kwaliteitsronde 0.70 vraagt na elke wijziging: is alles nog goed? Daarvoor zijn drie soorten ijkpunten nodig: een
baseline van de testuitslagen (welke items groen, rood of overgeslagen, met duur en getallen), referentiebeelden van 20 vaste
camerapunten op 1920x1080, en opgenomen runs van de coöp-testbank. Ze verschillen in grootte en in hoe machinegebonden ze zijn.

## Besluit

- **Baseline buiten git:** `~/gde-gezondheid/baseline-<fase>.json` (of `GDE_GEZONDHEID_DIR`). Welke tests draaien hangt af van de
  machine (wereld, Electron, `data/cache`); een run zonder regressie wordt vanzelf de nieuwe baseline.
- **Beeldreferenties buiten git, hun hash in git:** de PNG's staan in `~/gde-beeldreferentie`; `scripts/kwaliteit/referenties.json`
  bewaart per scène de sha256 van de goedgekeurde referentie (bijgewerkt door `--ververs`). Een referentie met een andere hash is een
  fout, zodat niemand tegen een verouderde of verkeerde map vergelijkt.
- **Coöp-fixtures in git:** de `ctx.json` van een testbank-run, gzip, in `scripts/coop/fixtures/`. Klein, machine-onafhankelijk en in
  milliseconden opnieuw te keuren zonder Electron; ze draaien in `licht` en in CI.

## Afgewezen

- **PNG's in git:** ongeveer 55 MB per set referenties, en elke `--ververs` voegt dat opnieuw aan de geschiedenis toe.
- **JPG in git (kleiner):** de compressieruis valt in dezelfde orde als de SSIM-drempels per scène; de vergelijking meet dan de codec.
- **Git LFS:** het gratis quotum (opslag en bandbreedte) is snel op bij een publieke repo met CI; elke clone trekt het mee.
- **Baseline in git:** de baseline is per machine anders (met of zonder wereld, Electron of provincie-extract); één gedeelde baseline
  geeft op elke andere machine valse regressies of verbergt echte.

## Gevolgen

- Een nieuwe machine heeft geen referentiebeelden: de eerste run met `--ververs` maakt ze, en een reviewer keurt ze; de hash in git
  zegt daarna of een andere machine dezelfde goedgekeurde set heeft.
- Wie de referentiemap kwijtraakt, verliest alleen beelden, geen besluit: de hashes en de drempels staan in git.
- Fixtures die het protocol raken, worden opnieuw opgenomen (`scripts/coop/fixture_maak.mjs`); een rode fixture moet rood blijven.
