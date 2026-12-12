// #1534: de lokale haperingenlog (game/js/hitchlog.js): drempel, ringbuffer, gebeurtenissen vlak voor de hapering, verborgen tabblad,
// lokale momentopname, het lichte meetpad van hitchprobe.js en dat de log nooit iets verstuurt.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHitchLog, HITCH_MS, storeHitchSnapshot, HITCH_STORE_KEY } from '../game/js/hitchlog.js';
import { FrameQueue } from '../game/js/tilestore.js';
import { hitchlog as gedeeld } from '../game/js/hitchlog.js';
import { probe } from '../game/js/hitchprobe.js';

let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };

// een eigen klok, zodat de test niet van echte tijd afhangt
let t = 10000;
const klok = () => t;
const maak = (opts = {}) => createHitchLog({ now: klok, wall: () => Date.UTC(2026, 11, 12, 10, 0, 0), ...opts });

{ // uit: niets wordt bewaard
  const l = maak();
  ok(l.frame({ gap: 900, cpu: 10 }) === null && l.entries().length === 0, 'uit: geen meting');
  l.note('x', 5);
  l.configure({ on: true });
  ok(l.frame({ gap: 900, cpu: 10 }) !== null, 'aan: wel een meting');
  ok(l.entries()[0].recent.length === 0, 'een gebeurtenis van toen de log uit stond hoort er niet bij');
}
{ // drempel op 250 ms, op het gat of op het eigen werk
  const l = maak();
  l.configure({ on: true });
  ok(HITCH_MS === 250 && l.threshold === 250, 'standaarddrempel 250 ms');
  ok(l.frame({ gap: 249, cpu: 100 }) === null, 'net onder de drempel: geen hapering');
  ok(l.frame({ gap: 16, cpu: 250 }) !== null, 'eigen werk van 250 ms is een hapering');
  ok(l.frame({ gap: 250, cpu: 5 }) !== null, 'een gat van 250 ms is een hapering');
  l.configure({ threshold: 400 });
  ok(l.frame({ gap: 300, cpu: 10 }) === null && l.frame({ gap: 400, cpu: 10 }) !== null, 'de drempel is instelbaar');
}
{ // verborgen tabblad telt niet
  const l = maak();
  l.configure({ on: true });
  ok(l.frame({ gap: 60000, cpu: 1, hidden: true }) === null, 'een verborgen tabblad is geen hapering');
}
{ // inhoud: tijdstempel, plek, geheugen, zwaarste onderdelen, gebeurtenissen van vlak ervoor
  const l = maak();
  l.configure({ on: true, context: () => ({ plek: 'Vismarkt', scene: 'voertuig' }), memory: () => ({ heapMB: 812.4, extra: { geometries: 5, textures: 9 } }) });
  t = 20000; l.note('shader MeshStandardMaterial');
  t = 20500; l.note('tegelwerk add:3,4', 61.234);
  t = 30000; l.note('opslaan', 40); // buiten het venster van een hapering van 25 s later? (nee: 4 s)
  t = 34000;
  const e = l.frame({ gap: 700, cpu: 20, top: [['populate', 410.2], ['tiles', 120], ['hud', 8]], programs: 2 });
  ok(e.t === '2026-12-12T10:00:00.000Z', 'tijdstempel');
  ok(e.ctx.plek === 'Vismarkt' && e.ctx.scene === 'voertuig', 'plek en scene');
  ok(e.heapMB === 812 && e.mem.geometries === 5, 'geheugenstand');
  ok(e.top[0] === 'populate 410' && e.top.length === 3, 'zwaarste onderdelen eerst');
  ok(e.programs === 2, 'aantal nieuwe shaders in dat beeld');
  ok(e.recent.length === 1 && e.recent[0].label === 'opslaan' && e.recent[0].ago === 4, 'alleen gebeurtenissen van de laatste seconden');
  const regel = l.lines()[0];
  ok(/Vismarkt/.test(regel) && /700 ms/.test(regel) && /812 MB/.test(regel) && /opslaan 40 ms/.test(regel), 'leesbare regel in het Nederlands');
  ok(/Alleen op dit apparaat/.test(l.report()), 'het rapport zegt dat er niets wordt verstuurd');
}
{ // een falende bron breekt de log niet
  const l = maak();
  l.configure({ on: true, context: () => { throw new Error('x'); }, memory: () => { throw new Error('y'); } });
  const e = l.frame({ gap: 500 });
  ok(e && e.heapMB === null && Object.keys(e.ctx).length === 0, 'context- en geheugenfout geven een lege meting');
}
{ // ringbuffer
  const l = maak({ maxEntries: 5, maxNotes: 3 });
  l.configure({ on: true });
  for (let i = 0; i < 12; i++) { t += 10; l.note('n' + i); l.frame({ gap: 300 + i }); }
  ok(l.entries().length === 5 && l.seen() === 12, 'ringbuffer houdt de laatste 5 en telt alle');
  ok(l.entries()[0].gap === 307, 'de oudste gaat eruit');
  ok(l.entries()[4].recent.length <= 3, 'ook de gebeurtenissen zijn begrensd');
  l.clear();
  ok(l.entries().length === 0 && l.seen() === 0, 'wissen');
}
{ // momentopname lokaal bewaren, alleen de laatste vijf
  const mem = new Map();
  const ls = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) };
  const l = maak();
  l.configure({ on: true });
  l.frame({ gap: 800 });
  for (let i = 0; i < 7; i++) storeHitchSnapshot(ls, l.snapshot());
  const lijst = JSON.parse(mem.get(HITCH_STORE_KEY));
  ok(lijst.length === 5 && lijst[0].entries.length === 1 && [...mem.keys()].every((k) => k === 'gde-haperingen'), 'vijf momentopnamen onder een eigen sleutel');
  ok(storeHitchSnapshot({ getItem: () => null, setItem: () => { throw new Error('vol'); } }, l.snapshot()) === 0, 'een volle opslag geeft 0 in plaats van een fout');
}
{ // het lichte meetpad van de probe geeft secties en gat door aan de gedeelde log
  gedeeld.configure({ on: true });
  gedeeld.clear();
  probe.setLight(true);
  probe.begin(0);
  probe.mark('frame');
  const stop = performance.now() + 30;
  while (performance.now() < stop) { /* 30 ms werk in de sectie 'populate' */ }
  probe.mark('populate');
  probe.end(20, false); // gat 20 ms: geen hapering
  ok(gedeeld.entries().length === 0, 'een gewoon beeld komt niet in de log');
  probe.begin(1);
  probe.mark('frame');
  probe.end(600, false); // gat 600 ms, zelf bijna geen werk: de schuld ligt bij de secties van het vorige beeld
  const e = gedeeld.entries()[0];
  ok(e && e.gap === 600 && e.top.some((s) => /^populate /.test(s)), 'een gat krijgt de zwaarste onderdelen van het vorige beeld');
  probe.begin(2);
  probe.end(5000, true);
  ok(gedeeld.entries().length === 1, 'verborgen tabblad via de probe telt niet');
  probe.setLight(false);
  gedeeld.configure({ on: false });
  probe.begin(3); probe.mark('x'); probe.end(900, false);
  ok(gedeeld.entries().length === 1, 'licht pad uit: niets erbij');
}
{ // een enkel tegelstuk dat het budget ver overschrijdt komt als gebeurtenis in de log
  gedeeld.configure({ on: true });
  gedeeld.clear();
  const q = new FrameQueue();
  let nu = 0;
  q.add(() => { nu += 80; }, 0, 'add:1,2');
  q.add(() => { nu += 3; }, 1, 'drop:1,3');
  q.run(2, () => nu);
  q.run(2, () => nu);
  const e = gedeeld.frame({ gap: 400 });
  ok(e.recent.some((r) => r.label === 'tegelwerk add:1,2' && r.ms === 80) && !e.recent.some((r) => /drop/.test(r.label)), 'tegelwerk boven 25 ms wordt genoteerd, klein werk niet');
  gedeeld.configure({ on: false });
}
{ // niets verstuurd (constitutie 4): de module en zijn bedrading kennen geen netwerk
  for (const f of ['hitchlog.js']) {
    const src = fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
    ok(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|https?:\/\//.test(src), f + ' verstuurt niets');
  }
  const main = fs.readFileSync(new URL('../game/js/main.js', import.meta.url), 'utf8');
  ok(/probe\.end\(frameMs,/.test(main) && /hitchlog\.configure\(/.test(main), 'main.js voedt de log per beeld');
  const pm = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
  ok(/data-action="hitch-save"/.test(pm) && /a === 'hitch-save'/.test(pm), 'het pauzemenu heeft Hapering melden');
}

console.log(`hitchlog_test: ${n} checks ok`);
