# Integratiestand 13-12 (branch integratie-0.73)

Overdrachtsdocument voor wie de reparatie na de merges van golf3-p26, golf3-p28 en golf3-p27 overneemt.
Werkmap: `.claude/worktrees/integratie-0.67`. Geen push, merge of tag door de agent.

## GEDAAN

- `scripts/coop/gaststartscene_test.mjs`: de test stuurde het verzonnen scène-id `gast-scene`. Sinds p26 (#1598) speelt een host alleen een
  gedeelde scène waarvan het id in `game/js/cutregister.js` staat. De code klopt; de test gebruikt nu het echte id `A1.1`. Groen (8 ok).

## BEZIG

- `scripts/coop/hostwissel_test.mjs`: 'overdracht klaar: client,host,eigen' (laatste test, vrijwillige overdracht tijdens een stemming). Oorzaak nog niet gevonden.

## VOLGENDE STAPPEN

- `scripts/coop/hostonly_audit_test.mjs`: de ene nieuwe zin "alleen de host" in `coopnet.js` is het commentaar bij `case 'helptijd'` (p28): een gast
  meldt zijn Meer tijd-factor en de host luistert, net als bij de andere gast-naar-host-berichten. Geen hostrecht (de keuzetijd volgt de langzaamste
  speler). Alleen opnieuw genereren: `node scripts/coop/hostonly_scan.mjs --schrijf`, daarna de test.
- `scripts/empty_catch_test.mjs`: geen ESM-fout maar een gewone assert: 392 lege catch-blokken tegen een budget van 389. Zoek de drie nieuwe lege
  catches uit de merges (diff van `game/js` tegen 1c7ef73d5) en laat ze via `devWarn` melden; het budget niet verhogen.
- `node scripts/spec_check.mjs --write` (verhaal.md:34: 85 -> 64 regels zonder opname, na de TTS-ronde), daarna zonder `--write` controleren.
- Daarna opnieuw: alle `scripts/coop/*_test.mjs` een voor een, `beeld_test`, `import_cycles_test`, `coop_coverage_audit_test`, `savegame_test`,
  `cutregister_test`, `gfx_budget_test`, `workflow_yaml_test`.

## BESLUITEN EN VALKUILEN

- Een test of baseline alleen aanpassen als de nieuwe waarde aantoonbaar klopt; anders de code repareren.
- `git add` alleen op eigen bestanden, nooit `git add -A`.
- `git show` per bestand over heel `game/js` is te traag (ruim 2 minuten per revisie); gebruik `git diff <basis> HEAD -- game/js` en zoek op `catch`.
