// De vijf zoomniveaus van de kaart en het elementenbudget (playtest 19-12, docs/KAART-ONTWERP.md): een deterministische steekproef op
// de echte wereld-data (scripts/lib/kaartmodel.mjs): vier plekken x vijf niveaus, met en zonder "Alleen belangrijk". Per scherm:
// binnen het budget, geen overlappende elementen, leesbare letters, de drukte (inkt) onder de grens van het niveau en lager dan de
// oude kaart, en genoeg om te navigeren (niet leger). Met --tabel drukt hij de voor/na-tabel voor de doc af.
//   node scripts/maptiers_test.mjs [--tabel]
import { TIERS, TIER_IDS, tierFor, tierIndex, tierFade, FADE_MS, makeBudget, selectElements, clusterCountText, inkCoverage, INK_MAX, shortLabel, overlap, ROAD_TIERS } from '../game/js/maptiers.js';
import { PLEKKEN, ZOOMS, screenModel, measure } from './lib/kaartmodel.mjs';
import { createFogMask, revealCircle, isRevealed } from '../game/js/fogmask.js';

let n = 0, fail = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.error('FOUT: ' + msg); } };

// de tabel zelf
ok(TIERS.length === 5 && TIER_IDS.join() === 'provincie,regio,stad,wijk,straat', 'vijf niveaus in vaste volgorde');
ok(TIERS.every((t, i) => i === 0 || (t.minZoom > TIERS[i - 1].minZoom && t.budget > TIERS[i - 1].budget)), 'oplopende zoom en een oplopend budget');
ok(TIERS.every((t) => t.pins < t.budget && t.px.length === 3 && t.px.every((p) => p >= 12)), 'pictogrammen binnen het budget, drie lettergrootten, nooit onder 12 px');
ok(TIERS.every((t) => t.budget <= 80) && TIERS[0].budget <= 12, 'harde bovengrenzen: provincie hooguit 12, nergens meer dan 80');
ok(tierFor(0.2).id === 'provincie' && tierFor(0.6).id === 'regio' && tierFor(1.4).id === 'stad' && tierFor(3).id === 'wijk' && tierFor(9).id === 'straat', 'de zoom kiest het goede niveau');
ok(tierIndex(NaN) === tierIndex(1) && tierIndex(-5) === 0, 'een vreemde zoom valt op een niveau terug');
ok(TIERS[0].labels.straten === false && TIERS[0].labels.wijken === false && TIERS[4].labels.straten === true, 'straatnamen alleen dichtbij, geen wijknamen ver uitgezoomd');
ok(ROAD_TIERS.provincie.join() === 'major' && ROAD_TIERS.straat.includes('foot'), 'wegen met hiërarchie: alleen hoofdwegen ver uitgezoomd');

// de overgang
ok(FADE_MS >= 150 && FADE_MS <= 250, 'de overgang duurt 150 tot 250 ms');
ok(tierFade(0, 0) === 0 && tierFade(FADE_MS, 0) === 1 && tierFade(FADE_MS / 2, 0) > 0.3 && tierFade(NaN, 0) === 1, 'de overgang loopt van 0 naar 1');

// het budget en de telbolletjes
const b = makeBudget(TIERS[0], { pinsPlaced: 10 });
ok(b.take() && b.take() && !b.take() && b.left === 0, 'de teller boekt af tot het budget op is');
ok(clusterCountText(1) === '' && clusterCountText(2) === '' && clusterCountText(3) === '3' && clusterCountText(250) === '99+' && clusterCountText(2.5) === '', 'een getal alleen als het iets zegt (3 of meer)');
ok(shortLabel('Kort') === 'Kort' && shortLabel('Een heel erg lange naam van een plek hier').length <= 22 && /…$/.test(shortLabel('Een heel erg lange naam van een plek hier')), 'lange namen worden kort');
ok(!/\d/.test(shortLabel('Abc')), 'een label krijgt er geen cijfers bij');

// de keuze: altijd-elementen staan er en tellen niet mee
const veel = Array.from({ length: 200 }, (_, i) => ({ id: 'p' + i, soort: i % 2 ? 'pin' : 'label', prio: i, box: [(i % 20) * 60, Math.floor(i / 20) * 60, (i % 20) * 60 + 30, Math.floor(i / 20) * 60 + 20] }));
const altijd = { id: 'speler', soort: 'pin', prio: 0, box: [0, 0, 18, 18], altijd: true };
for (const t of TIERS) {
  const sel = selectElements([altijd, ...veel], t);
  const telt = sel.filter((c) => !c.altijd);
  ok(sel.includes(altijd) && telt.length <= t.budget && telt.filter((c) => c.soort === 'pin').length <= t.pins, `${t.id}: binnen het budget en de speler staat er`);
  ok(telt.every((c, i) => telt.every((d, j) => i === j || !overlap(c.box, d.box))), `${t.id}: geen overlap`);
}

// inkt
ok(inkCoverage([], 100, 100) === 0 && Math.abs(inkCoverage([[0, 0, 100, 100]], 100, 100) - 1) < 1e-9, 'inkt: leeg 0, vol 1');
ok(Math.abs(inkCoverage([[0, 0, 50, 100]], 100, 100, 10) - 0.5) < 1e-9, 'inkt: half');

// de steekproef op de echte data
const MIN = { provincie: 3, regio: 5, stad: 5, wijk: 10, straat: 5 }; // niet leger: in de stad en Delfzijl genoeg om te navigeren
const rows = [];
for (const plek of PLEKKEN) {
  for (const [tierId, zoom] of Object.entries(ZOOMS)) {
    const tier = tierFor(zoom);
    ok(tier.id === tierId, `${plek.id} ${tierId}: de steekproefzoom valt in het niveau`);
    for (const alleenBelangrijk of [true, false]) {
      const sel = screenModel(plek, zoom, 'nieuw', { alleenBelangrijk });
      const m = measure(sel);
      const telt = sel.filter((c) => !c.altijd && !c.lijn);
      const tag = `${plek.id} ${tierId}${alleenBelangrijk ? '' : ' (alles)'}`;
      ok(m.n <= tier.budget && m.pins <= tier.pins, `${tag}: ${m.n} elementen binnen het budget ${tier.budget}`);
      ok(telt.every((c, i) => telt.every((d, j) => i === j || !overlap(c.box, d.box))), `${tag}: geen overlappende namen of pictogrammen`);
      ok(telt.filter((c) => c.soort === 'label').every((c) => c.px >= 12 && tier.px.includes(c.px)), `${tag}: letters uit de drie maten, nooit onder 12 px`);
      ok(m.ink <= INK_MAX[tierId], `${tag}: inkt ${(m.ink * 100).toFixed(1)}% onder ${INK_MAX[tierId] * 100}%`);
      ok(sel.some((c) => c.id === 'speler'), `${tag}: de speler staat er altijd`);
      if (plek.id === 'stad' || plek.id === 'delfzijl') ok(m.n >= MIN[tierId], `${tag}: genoeg om te navigeren (${m.n} >= ${MIN[tierId]})`);
      else ok(m.n >= 1, `${tag}: nooit een lege kaart`);
      if (alleenBelangrijk) {
        const oud = measure(screenModel(plek, zoom, 'oud'));
        ok(m.ink < oud.ink || m.ink <= INK_MAX[tierId] / 2, `${tag}: rustiger dan de oude kaart, of al ver onder de grens (${(m.ink * 100).toFixed(1)}% tegen ${(oud.ink * 100).toFixed(1)}%)`);
        rows.push({ plek: plek.naam, tier: tier.naam, oudN: oud.n, oudInk: oud.ink, nieuwN: m.n, nieuwInk: m.ink });
      }
    }
  }
}

// de mist: onbekend gebied heeft geen namen en geen pictogrammen (behalve het verhaal)
{
  const mask = createFogMask();
  revealCircle(mask, 0, 0, 2500); // alleen het centrum gezien
  const fog = (x, y) => !isRevealed(mask, x, y);
  const sel = screenModel(PLEKKEN[0], ZOOMS.regio, 'nieuw', { fog });
  const telt = sel.filter((c) => !c.altijd && !c.lijn);
  const open = screenModel(PLEKKEN[0], ZOOMS.regio, 'nieuw');
  ok(telt.length < measure(open).n, 'met mist staat er minder op de kaart dan zonder');
  ok(telt.filter((c) => c.soort === 'label').every((c) => { const [x0, y0, x1, y1] = c.box; const sx = (x0 + x1) / 2 - 960, sy = (y0 + y1) / 2 - 540; return Math.hypot(sx, sy) / (0.1 * ZOOMS.regio) < 2600; }), 'in onbekend gebied staan geen namen');
}

if (process.argv.includes('--tabel')) {
  console.log('| Plek | Niveau | Oud: elementen | Oud: inkt | Nieuw: elementen | Nieuw: inkt |');
  console.log('|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.plek} | ${r.tier} | ${r.oudN} | ${(r.oudInk * 100).toFixed(1)}% | ${r.nieuwN} | ${(r.nieuwInk * 100).toFixed(1)}% |`);
}
console.log(`maptiers_test: ${n - fail}/${n} ok`);
if (fail) process.exit(1);
