// Audit van kaartbestemmingen (29-11, taxi "brengt je niet waar je klikt"): voor elke wijk (het gebied dat een kaartklik opent, #435) en voor
// Beppes huis: waar komt de speler uit als hij een punt in het gebied aanklikt? Voor: het ankerpunt van het gebied (oude gedrag);
// na: de klik zelf (kaartdoel.js gebiedBestemming). Uitschieters: meer dan AFZET_MAX_M tussen klik en bestemming.
// Rekent op de echte grenzen (game/grenzen.json, in git). Het afzetpunt op de weg (afzetpunt) wordt gecontroleerd als game/world er is.
//   node scripts/kaartdoel_audit.mjs [--lijst]
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ontvouw, puntInGebied } from '../game/js/grenzen.js';
import * as G from '../game/js/gebieden.js';
import { gebiedBestemming, AFZET_MAX_M } from '../game/js/kaartdoel.js';

export function auditGebieden(grenzen, { stap = 500 } = {}) {
  const ind = G.bouwIndeling({ grenzen, taken: [] });
  const wijken = ind.gebieden.filter((g) => g.niveau === 'wijk' && g.grens);
  const uit = [];
  let klikken = 0;
  for (const g of wijken) {
    const [x0, y0, x1, y1] = g.grens.b;
    let voor = 0, na = 0, max = 0, n = 0;
    for (let x = x0 + stap / 2; x < x1; x += stap) for (let y = y0 + stap / 2; y < y1; y += stap) {
      if (!puntInGebied(g.grens, x, y)) continue;
      n++; klikken++;
      const oud = Math.hypot(g.x - x, g.y - y);
      const d = gebiedBestemming(g, { x, y });
      const nieuw = Math.hypot(d.x - x, d.y - y);
      if (oud > AFZET_MAX_M) voor++;
      if (nieuw > AFZET_MAX_M) na++;
      if (oud > max) max = oud;
    }
    if (n) uit.push({ naam: g.naam, klikken: n, voor, na, maxM: Math.round(max) });
  }
  return { wijken: uit, klikken, voor: uit.reduce((s, r) => s + r.voor, 0), na: uit.reduce((s, r) => s + r.na, 0) };
}

if (process.argv[1] && process.argv[1].endsWith('kaartdoel_audit.mjs')) {
  const grenzen = ontvouw(JSON.parse(fs.readFileSync(fileURLToPath(new URL('../game/grenzen.json', import.meta.url)), 'utf8')));
  const r = auditGebieden(grenzen);
  console.log(`${r.wijken.length} wijken, ${r.klikken} gesimuleerde klikken: uitschieters (> ${AFZET_MAX_M} m van de klik) voor ${r.voor}, na ${r.na}`);
  const slecht = r.wijken.filter((w) => w.voor).sort((a, b) => b.maxM - a.maxM);
  console.log(`${slecht.length} wijken met een uitschieter voor de fix; ergste: ${slecht.slice(0, 8).map((w) => `${w.naam} (${(w.maxM / 1000).toFixed(1)} km)`).join(', ')}`);
  if (process.argv.includes('--lijst')) for (const w of slecht) console.log(`  ${w.naam}: ${w.voor}/${w.klikken} klikken, max ${w.maxM} m`);
  process.exit(r.na ? 1 : 0);
}
