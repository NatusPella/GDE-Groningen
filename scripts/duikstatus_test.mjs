// Duiken leesbaar: adem en waarschuwingen (#1637).   node scripts/duikstatus_test.mjs
import fs from 'node:fs';
import { duikMeter, ademWaarschuwing, ADEM_DREMPELS, duikHudModel, duikGeluiden, makeDuikTikker } from '../game/js/duikstatus.js';
import { makeDive, stepDive, DIVE } from '../game/js/dive.js';
let fails = 0; const ok = (c, n, i = '') => { if (!c) { fails++; console.log('FAIL ' + n + ' ' + i); } };
ok(duikMeter(null) === null && duikMeter(makeDive()) === null, 'aan de oppervlakte geen meter');
const m = duikMeter({ depth: 3.4, air: 0.5 });
ok(m.pct === 50 && m.stand === 'laag' && m.diepte === 3 && m.seconden === Math.ceil(0.5 * DIVE.air) && /m diep/.test(m.label), 'meter bij de helft', JSON.stringify(m));
ok(duikMeter({ depth: 2, air: 0.9 }).stand === 'ruim' && duikMeter({ depth: 2, air: 0.2 }).stand === 'kritiek', 'standen');
ok(ademWaarschuwing(0.6, 0.45) === ADEM_DREMPELS[0].tekst && ademWaarschuwing(0.3, 0.2) === ADEM_DREMPELS[1].tekst, 'waarschuwing bij het passeren van een drempel');
ok(ademWaarschuwing(0.45, 0.4) === null && ademWaarschuwing(0.3, 0.5) === null && ademWaarschuwing(NaN, 0.2) === null, 'geen waarschuwing zonder drempel of bij stijgen');
// een hele duik op de echte regels: precies twee waarschuwingen, daarna 'breathless'
{
  const d = makeDive(); const w = []; let voor = d.air;
  for (let i = 0; i < 2000 && !d.forced; i++) { stepDive(d, { down: true, up: false }, 6, 0.1); const t = ademWaarschuwing(voor, d.air); if (t) w.push(t); voor = d.air; }
  ok(w.length === 2 && d.forced, 'een duik geeft twee waarschuwingen voor de adem op is', JSON.stringify(w));
}
ok(/ademWaarschuwing\(/.test(fs.readFileSync(new URL('../game/js/player.js', import.meta.url), 'utf8')), 'player.js geeft de waarschuwing');
// de strook (#1689): model voor simhud.js, alleen onder water
ok(duikHudModel(null) === null && duikHudModel(makeDive()) === null, 'aan de oppervlakte geen strook');
{
  const h = duikHudModel({ depth: 4.2, air: 0.2 });
  ok(h.id === 'duiken' && h.meter.pct === 20 && h.meter.staat === 'laag' && h.cijfers[0].waarde === '4 m' && h.slecht === true && /stijg/i.test(h.nu), 'ademmeter en diepte in het model', JSON.stringify(h));
  ok(duikHudModel({ depth: 2, air: 0.9 }).meter.staat === '' && duikHudModel({ depth: 2, air: 0.9 }).slecht === false, 'ruime adem is rustig');
  const html = (await import('../game/js/simhud.js')).simHudHtml(h);
  ok(/aria-valuenow="20"/.test(html) && /Diepte/.test(html), 'de strook tekent meter en diepte');
}
ok(/duikHudModel\(/.test(fs.readFileSync(new URL('../game/js/player.js', import.meta.url), 'utf8')), 'player.js toont de ademmeter');
// geluid onder water (#1637)
{
  const tik = makeDuikTikker(), all = [];
  const stap = (dive, secs, opt) => { for (let t = 0; t < secs; t += 0.1) all.push(...duikGeluiden(tik, dive, 0.1, opt)); };
  stap({ depth: 0, air: 1 }, 1);
  ok(all.length === 0, 'aan de oppervlakte is het stil', all.join());
  stap({ depth: 3, air: 1 }, 10);
  ok(all[0] === 'duik_in' && all.filter((k) => k === 'duik_bellen').length >= 2 && all.filter((k) => k === 'duik_brom').length >= 4, 'onder water: erin, bellen en brom', all.join());
  const n0 = all.length; stap({ depth: 3, air: 0.2 }, 0.1, { waarschuwing: true });
  ok(all.slice(n0).includes('duik_adem'), 'waarschuwing geeft een hartslag');
  const n1 = all.length; stap({ depth: 0, air: 0.2 }, 0.2);
  ok(all.slice(n1).join() === 'duik_boven', 'bovenkomen: een keer naar adem happen', all.slice(n1).join());
  const snel = makeDuikTikker(), traag = makeDuikTikker(); let a = 0, b = 0;
  for (let t = 0; t < 30; t += 0.1) { a += duikGeluiden(snel, { depth: 3, air: 0.1 }, 0.1).filter((k) => k === 'duik_bellen').length; b += duikGeluiden(traag, { depth: 3, air: 1 }, 0.1).filter((k) => k === 'duik_bellen').length; }
  ok(a > b, 'weinig adem: meer bellen', a + ' vs ' + b);
  const src = fs.readFileSync(new URL('../game/js/audio.js', import.meta.url), 'utf8');
  ok(src.includes("case 'duik_bellen'") && src.includes('playDuikGeluid(e.kind)') && fs.readFileSync(new URL('../game/js/player.js', import.meta.url), 'utf8').includes('duikGeluiden('), 'audio en speler zijn bedraad');
}
console.log(fails ? `duikstatus_test: ${fails} fout(en)` : 'duikstatus_test: ok'); process.exit(fails ? 1 : 0);
