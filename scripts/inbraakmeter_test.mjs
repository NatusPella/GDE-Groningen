// #1677: de inbraakmeter (gezien, belklok, slaapbalk) en wat de deur vertelt.
//   node scripts/inbraakmeter_test.mjs
import fs from 'node:fs';
const { inbraakMeter, deurSignaal, LEUGEN_KANS } = await import('../game/js/inbraakmeter.js');
const { maakBewoner, bewonerTik, REACTIE_S, BEL_S, bewonerNeer, bewonerVan } = await import('../game/js/inbraakregels.js');
let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log(`FAIL ${m}${info ? ' (' + info + ')' : ''}`); } };

// niets te meten
ok(inbraakMeter(null) === null, 'zonder bewoner geen meter');
ok(inbraakMeter({ fase: 'weg' }) === null && inbraakMeter({ fase: 'neer' }) === null && inbraakMeter({ fase: 'gesust' }) === null, 'weg, neer of gesust: geen meter');

// slaapbalk: loopt op met lawaai
const slaper = { fase: 'slaap', slaap: 0, zietT: 0, belT: 0, alert: 0 };
ok(inbraakMeter(slaper).status === 'rustig' && inbraakMeter(slaper).slaap === 0, 'diepe slaap');
slaper.slaap = 0.5; ok(inbraakMeter(slaper).status === 'onrustig', 'halverwege onrustig');
slaper.slaap = 0.8; ok(inbraakMeter(slaper).status === 'bijna wakker' && /bijna wakker/.test(inbraakMeter(slaper).tekst), 'bijna wakker');
// echt lawaai maakt de balk langer (via bewonerTik)
{ const b = { ...maakBewoner(1, 3), thuis: true, slaapt: true, fase: 'slaap', slaap: 0 }; bewonerTik(b, { lawaai: 0.5, afstand: 3 }, 0.1); ok(inbraakMeter(b).slaap > 0.3, 'een klap vult de slaapbalk', String(inbraakMeter(b).slaap)); }

// gezien-meter: loopt op tot de bewoner belt
{
  const b = { ...maakBewoner(2, 19), thuis: true, slaapt: false, fase: 'wakker' };
  ok(inbraakMeter(b).status === 'wakker' && inbraakMeter(b).gezien === 0, 'wakker maar niets gezien');
  for (let i = 0; i < 5; i++) bewonerTik(b, { lawaai: 0, afstand: 4, zicht: true }, 0.1);
  const m = inbraakMeter(b);
  ok(m.gezien > 0.3 && m.gezien < 1 && m.status === 'ziet je', 'halverwege gezien', JSON.stringify(m));
  for (let i = 0; i < 10; i++) bewonerTik(b, { lawaai: 0, afstand: 4, zicht: true }, 0.1);
  const bel = inbraakMeter(b);
  ok(b.fase === 'belt' && bel.status === 'belt' && bel.bel && bel.bel.rest <= BEL_S && bel.bel.pct > 0.5, 'de belklok loopt', JSON.stringify(bel));
  const eerder = bel.bel.rest;
  for (let i = 0; i < 10; i++) bewonerTik(b, { lawaai: 0, afstand: 4, zicht: true }, 0.1);
  ok(inbraakMeter(b).bel.rest < eerder, 'de belklok loopt af');
  const b2 = { ...b }; bewonerNeer(b2);
  ok(inbraakMeter(b2) === null, 'neergeslagen: de klok stopt (geen telefoontje)');
  ok(REACTIE_S > 0 && inbraakMeter({ ...b, fase: 'gebeld' }).status === 'gebeld', 'gebeld: de politie is onderweg');
}
// alert na een geluid
{ const b = { ...maakBewoner(3, 19), thuis: true, slaapt: false, fase: 'wakker', alert: 3 }; ok(inbraakMeter(b).status === 'let op', 'alert zonder zicht is "let op"'); }

// de deur: determinisme, eerlijkheid van een op de zes, en geen onmogelijke teksten
{
  let leugens = 0, N = 3000;
  for (let s = 1; s <= N; s++) {
    const b = bewonerVan(s * 7919, 2), d = deurSignaal(s * 7919, 2, b);
    ok(!!d && typeof d.tekst === 'string' && d.tekst.length > 5, 'elke woning vertelt iets');
    if (!d.betrouwbaar) leugens++;
    if (d.betrouwbaar && b.slaapt) { if (d.getoond !== 'slaapt') { ok(false, 'betrouwbaar signaal klopt met de bewoner'); break; } }
  }
  ok(leugens / N > LEUGEN_KANS * 0.7 && leugens / N < LEUGEN_KANS * 1.3, 'ongeveer een op de zes liegt', String(leugens / N));
  const a = deurSignaal(42, 12, bewonerVan(42, 12)), c = deurSignaal(42, 12, bewonerVan(42, 12));
  ok(JSON.stringify(a) === JSON.stringify(c), 'dezelfde woning, hetzelfde signaal');
  ok(deurSignaal(1, 12, null) === null, 'zonder bewoner geen signaal');
}
// de deurregel in het spel krijgt de hint
const inbraak = fs.readFileSync(new URL('../game/js/inbraak.js', import.meta.url), 'utf8');
ok(/deurSignaal\(/.test(inbraak) && /inbraakMeter\(/.test(inbraak), 'inbraak.js gebruikt de meter en het deursignaal');
console.log(`inbraakmeter_test: ${n - bad}/${n}`);
process.exit(bad ? 1 : 0);
