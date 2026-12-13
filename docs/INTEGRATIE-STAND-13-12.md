# Integratiestand 13-12 (branch integratie-0.73)

Overdrachtsdocument voor wie de reparatie na de merges van golf3-p26, golf3-p28 en golf3-p27 overneemt.
Werkmap: `.claude/worktrees/integratie-0.67`. Geen push, merge of tag door de agent.

## GEDAAN

- `scripts/coop/gaststartscene_test.mjs`: de test stuurde het verzonnen scène-id `gast-scene`. Sinds p26 (#1598) speelt een host alleen een
  gedeelde scène waarvan het id in `game/js/cutregister.js` staat. De code klopt; de test gebruikt nu het echte id `A1.1`. Groen (8 ok).
- `scripts/coop/hostwissel_test.mjs` ('overdracht klaar: client,host,eigen'): ECHTE oorzaak was een latente race in `coopnet.js`:
  `session.onevent` riep `handleEvent(world, ...)` aan zonder te kijken of de sessie nog de huidige was. Na een hostwissel kwam het
  `weg`-bericht (spel gestopt) van de OUDE host nog binnen op de oude sessie van een niet-nieuwe gast, terwijl diens nieuwe sessie al
  stond; `handleEvent` paste dat toe op `world.coopNet` (de nieuwe) en stopte die. Het hing af van de volgorde van eerdere tests (de jitter
  van de geheugenlink), daarom faalde alleen de laatste test in de volledige run. Fix: `session.onevent` negeert een gebeurtenis als
  `world.coopNet.session !== session`. Geen verband met `erfGezocht` (p26) of `helptijd` (p28). `hostwissel_test`: 29/28 ok.
- `scripts/coop/hostonly_audit_test.mjs`: geen nieuw hostrecht. De ene extra zin "alleen de host" in `coopnet.js` is het commentaar bij
  `case 'helptijd'` (p28): een gast meldt zijn Meer tijd-factor en de host luistert, zoals bij de andere gast-naar-host-berichten; de keuzetijd
  volgt de langzaamste speler. Baseline en blok in `docs/COOP-HOSTONLY-AUDIT.md` opnieuw gegenereerd (`hostonly_scan.mjs --schrijf`). 4/4 ok.
- `scripts/empty_catch_test.mjs`: geen ESM-fout maar een assert: 392 lege catch-blokken tegen budget 389. De drie nieuwe zaten in
  `framesafe.js`, `pausemenu.js` en `settings.js` (p28) en melden nu via `devWarn`. Budget niet verhoogd (389/389).
- `node scripts/spec_check.mjs --write`: `verhaal.md` regels zonder opname 85 naar 64. Dat volgt de bron: `voice_coverage.mjs` meldt
  64 alleen-tekst-regels na de TTS-ronde van 13-12. Daarna 0 fouten.
- Hertest groen: alle `scripts/coop/*_test.mjs` (74), `beeld_test`, `import_cycles_test` (0 cycli), `coop_coverage_audit_test`, `savegame_test`,
  `cutregister_test`, `gfx_budget_test`, `workflow_yaml_test`, `framebody_guard_test`, `compat_settings_test`, `a11y_test`.
  Niet bekeken: de volledige suite, `province_test`, zware audits en de Electron-verhaaltest (coördinator).

## BEZIG

- Niets.

## VOLGENDE STAPPEN

- De coördinator draait `test_all --fase=licht|zwaar` en de releasegate.

## BESLUITEN EN VALKUILEN

- Een test of baseline alleen aanpassen als de nieuwe waarde aantoonbaar klopt; anders de code repareren.
- `git add` alleen op eigen bestanden, nooit `git add -A`.
- `git show` per bestand over heel `game/js` is te traag (ruim 2 minuten per revisie); gebruik `git diff <basis> HEAD -- game/js` en zoek op `catch`.
- Een test die alleen in de volledige run faalt maar los slaagt: bisecteer met een kopie van de test waarvan `t()` filtert op titel; de gedeelde toestand is vaak de jitter van `createLink` (zelfde seed, ander aantal berichten).
- Vergelijken met de basis: sparse worktree van `1c7ef73d5` (`git worktree add --no-checkout`, sparse op `game/js`, `scripts`).
