# 0073 - Een relatieve perf-norm met een ijkrun (voorstel)

- **Status:** voorgesteld
- **Datum:** 2026-12-15
- **Spec:** [testing-standards.md](../testing-standards.md); vult [0072](0072-gate-bewijs-van-eerdere-commits-en-stille-perfmeting.md) aan
- **Gevraagd door:** de eigenaar (perf is niet te herhalen en wordt vervuild); deze ADR verandert de bestaande norm **niet**

## Context

De perf-norm van de gate is absoluut: p95 en hapering per route tegen vaste drempels en een baseline (`scripts/release/perf_gate.mjs`).
Een absolute norm is eerlijk, maar hij meet de machine mee: dezelfde commit geeft op een warme of een andere machine een ander getal.
ADR 0072 maakt de meting herhaalbaarder met een voorcontrole (stille machine). Wat dan nog ontbreekt is een manier om te zien of een
afwijking van de code komt of van de machine van die dag.

## Voorstel

Naast de absolute norm, nooit in plaats ervan:

1. **Een ijkrun per perf-sessie.** Vóór de eigen meting draait de gate dezelfde routes op een vaste referentiecommit (de commit van de
   baseline in `scripts/release/baselines`), in dezelfde sessie en met hetzelfde profiel. Het resultaat is het ijkgetal van deze machine op
   deze dag.
2. **Een relatieve controle als extra lat.** De te keuren commit mag niet meer dan een vaste marge (voorstel: 5% op p95 en 10% op het
   aantal haperingen) slechter zijn dan de ijkrun. De absolute norm blijft gelden: een commit moet **beide** halen.
3. **Een machine-afwijking is een melding, geen vrijbrief.** Wijkt de ijkrun meer dan 15% af van de ijkrun van de baseline, dan meldt het rapport
   "deze machine is trager dan de baseline" en blijft de absolute norm onverkort van kracht. Alleen de relatieve controle (punt 2) wordt dan
   gezaghebbend voor de vraag "is deze commit slechter geworden".
4. **De uitslag bepaalt niets alleen.** Een groene relatieve controle onder een rode absolute norm blijft rood; een rode relatieve controle
   onder een groene absolute norm is een bevinding (belangrijk), geen blokkade, tot de eigenaar de marge heeft bevestigd.

## Waarom nog niet besloten

- Het kost een extra perf-run (ca. 10 tot 15 minuten) per sessie; dat past niet in het doel "sneller" tenzij hij een mislukte of herhaalde
  meting voorkomt. Dat is een meting waard voor het wordt ingevoerd: hoe vaak wijkt dezelfde commit op dezelfde machine af (de ruis)?
- De marges (5%, 10%, 15%) zijn gekozen zonder meting. Ze horen uit minstens vijf herhaalruns van dezelfde commit op een stille machine te komen
  (issue [#1613](https://github.com/NatusPella/GDE-Groningen/issues/1613), de stille basismeting).
- De referentiecommit moet buildbaar blijven (wereld, instellingen en Electron-versie van toen); dat is een eigen onderhoudskost.

## Afgewezen

- **De absolute norm versoepelen of vervangen door een relatieve.** Een relatieve norm laat een langzame sluipende achteruitgang door (elke
  release 3% slechter) omdat de ijkrun meebeweegt als de referentie niet vastligt. Daarom blijft de absolute lat staan.
- **De norm per machine kalibreren.** Dat maakt een trage machine tot een lagere eis.
- **Een gemiddelde over de afgelopen releases als referentie.** Dezelfde sluipende achteruitgang, en het gemiddelde bevat de ruis.

## Meten vóór besluiten

1. Draai op een stille machine (`node scripts/release/perf_preflight.mjs` meldt groen) vijf keer dezelfde commit en leg p95 en haperingen vast.
2. Leg de spreiding vast; kies de marges er duidelijk boven.
3. Pas dan deze ADR aan naar "besloten" en bouw de ijkrun in `fasePerf`.
