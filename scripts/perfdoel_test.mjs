// Prestatiedoel-rapportlogica (ADR 0074):  node scripts/perfdoel_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DOEL, doelStats, doelSchendingen, beoordeelRoute, maakRapport, rapportMarkdown, compacteTabel, REFERENTIE_THROTTLE } from './perf/perfdoel_rules.mjs';
import { presetVoor, runNaam, neemSlot } from './perf/perfdoel.mjs';

let fails = 0;
const ok = (c, name, extra) => { if (!c) { fails++; console.log('FAIL', name, extra !== undefined ? JSON.stringify(extra) : ''); } };

const goed = { frames: 1200, p50: 16.7, p95: 16.8, p99: 17, p999: 25, max: 33.3, over33: 0, over50: 0, canvas: [1920, 1080] };
const traag = { frames: 1200, p50: 20, p95: 33.3, p99: 33.3, p999: 50, max: 66.7, over33: 12, over50: 2 };
const alleenMax = { ...goed, over33: undefined, max: 40 };

ok(DOEL.p50Ms === 16.7 && DOEL.p99Ms === 20 && DOEL.maxFrameMs === 33.3, 'de doelen');
ok(beoordeelRoute(goed).gehaald, 'een schone route haalt het doel');
ok(doelStats(goed).pctOver33 === 0 && doelStats(traag).pctOver33 === 1, 'percentage frames boven 33,3 ms');
ok(doelSchendingen(traag).length === 3, 'traag: p50, p99 en frames boven 33,3 ms', doelSchendingen(traag));
ok(doelSchendingen({ ...goed, p50: 16.8 }).length === 0, 'rAF-marge op p50 (0,1 ms)');
ok(doelSchendingen({ ...goed, p50: 17 }).length === 1, 'p50 boven de marge is een schending');
ok(doelSchendingen({ ...goed, p99: 20.1 }).length === 1 && doelSchendingen({ ...goed, p99: 20 }).length === 0, 'p99 grens 20 ms');
ok(doelSchendingen({ ...goed, over33: 1, max: 33.4 }).length === 1, 'één frame boven 33,3 ms is te veel (teller gaat voor)');
ok(doelSchendingen({ ...goed, max: 33.3, over33: 0 }).length === 0, 'een frame van precies 33,3 ms mag');
ok(doelSchendingen(alleenMax).length === 1, 'zonder teller valt het terug op de max');
ok(doelSchendingen({ frames: 100 })[0] === 'geen meting' && doelSchendingen(null)[0] === 'geen meting', 'geen meting is geen groen');

const run = (kwaliteit, throttle, routes, extra = {}) => ({ kwaliteit, throttle, json: { routes, machine: { electronProcsBefore: 0 }, ...extra } });
const runs = [
  run('vlot', 1, { a7: goed, spoor: goed, foot: traag }), run('hoog', 1, { a7: goed, spoor: goed, foot: traag }),
  run('vlot', 1.5, { a7: goed, spoor: traag, foot: traag }), run('hoog', 1.5, { a7: traag, spoor: traag, foot: traag }),
];
const rap = maakRapport(runs);
const route = (n) => rap.perRoute.find((r) => r.route === n);
ok(route('a7').gehaald === false && route('a7').gehaaldZonderThrottle === true, 'a7: ongethrottled ok, 1,5x niet (alleen Ultra faalt)', route('a7'));
ok(route('a7').schendingen.every((s) => s.startsWith('Ultra')), 'schending noemt de kwaliteit');
ok(route('spoor').gehaald === false, 'spoor faalt op beide');
ok(route('foot').informatief && rap.samenvatting.routes === 2, 'foot telt niet mee in het oordeel');
ok(rap.samenvatting.doelGehaald === false && rap.samenvatting.blokkerend === false && rap.samenvatting.referentieThrottle === REFERENTIE_THROTTLE, 'samenvatting: niet gehaald, niet blokkerend');
const alleGoed = maakRapport([run('vlot', 1.5, { a7: goed }), run('hoog', 1.5, { a7: goed })]);
ok(alleGoed.samenvatting.doelGehaald === true, 'alles goed op het referentieprofiel');
const halfGemeten = maakRapport([run('vlot', 1.5, { a7: goed })]);
ok(halfGemeten.perRoute[0].gehaald === null && halfGemeten.samenvatting.doelGehaald === false, 'zonder Ultra geen "gehaald"');
const w = maakRapport([{ ...run('vlot', 1.5, { a7: { ...goed, canvas: [1280, 720] } }), andereElectron: { aantal: 1, pids: [5] } }, run('hoog', 1.5, { a7: goed }, { partial: true })]);
ok(w.waarschuwingen.some((x) => /andere Electron/.test(x)) && w.waarschuwingen.some((x) => /1280x720.*optimistisch/.test(x)) && w.waarschuwingen.some((x) => /gedeeltelijk/.test(x)), 'waarschuwingen', w.waarschuwingen);
ok(maakRapport([run('vlot', 1, { latentie: { kind: 'latency', msP50: 40 }, kapot: { error: 'x' } })]).rijen.length === 0, 'losse metingen en fouten geven geen rij');
const md = rapportMarkdown(rap);
ok(/doel NIET gehaald/.test(md) && /\| a7 \| NEE \| ja \|/.test(md) && /High/.test(md) && /Ultra/.test(md), 'markdown', md.slice(0, 600));

const ct = compacteTabel(rap);
ok(ct.includes('| a7 | 16.7 / 17.0 / 33 (0.0%)') && ct.includes('High 1.5x') && ct.includes('foot (inf.)'), 'compacte tabel', ct);

// presets en namen
ok(/quality:hoog/.test(presetVoor('vlot')) && /autoResolution:false/.test(presetVoor('vlot')) && /resolution:1,/.test(presetVoor('hoog')) && /drawDistance:heelver/.test(presetVoor('hoog')), 'High en Ultra: vaste resolutie', presetVoor('hoog'));
ok(runNaam('hoog', 1.5) === 'doel-hoog-x1_5', 'runnaam');
let gooide = false; try { presetVoor('nep'); } catch { gooide = true; }
ok(gooide, 'onbekende kwaliteit');

// slot: exclusief, wacht, ruimt op
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perfdoel-test-'));
const lock = path.join(dir, 'slot.lock');
const geef = await neemSlot(lock, { info: { x: 1 } });
ok(fs.existsSync(lock) && JSON.parse(fs.readFileSync(lock, 'utf8')).pid === process.pid, 'slot genomen');
let t = 0, fout = null;
try { await neemSlot(lock, { maxWachtMs: 100, pollMs: 50, slaapFn: async () => { t += 60; }, nu: () => t }); } catch (e) { fout = e; }
ok(fout && /bezet/.test(fout.message) && fs.existsSync(lock), 'tweede neemt niet en haalt het slot niet weg', fout && fout.message);
let polls = 0;
const tweede = await neemSlot(lock, { maxWachtMs: 1e6, pollMs: 1, slaapFn: async () => { if (++polls === 2) geef(); } });
ok(polls === 2 && fs.existsSync(lock), 'wacht tot het slot vrijkomt');
tweede(); tweede();
ok(!fs.existsSync(lock), 'slot opgeruimd (ook dubbel aanroepen kan)');
fs.rmSync(dir, { recursive: true, force: true });

console.log(fails ? `${fails} test(s) mislukt` : 'perfdoel_test: alles OK');
process.exit(fails ? 1 : 0);
