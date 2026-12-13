// #1043: het laadscherm noteert welke sprong het (tweede) scherm startte, voor het haperingenrapport.
import fs from 'node:fs';
import { createHitchLog } from '../game/js/hitchlog.js';

const src = fs.readFileSync(new URL('../game/js/loadscreen.js', import.meta.url), 'utf8');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } };
ok(/hitchlog\.note\(`laadscherm: \$\{loadKind\(moved\)\} na een sprong van/.test(src), 'een nieuw laadscherm noteert soort en afstand');
ok(/hitchlog\.note\(`laadscherm: tweede sprong van/.test(src), 'een tweede sprong terwijl het scherm openstaat wordt genoteerd');
const l = createHitchLog({ now: () => 1000 });
l.configure({ on: true });
l.note('laadscherm: reis na een sprong van 5000 m (swallow uit, hold uit)');
const e = l.frame({ gap: 400, cpu: 0 });
ok(e && e.recent.some((r) => /laadscherm: reis/.test(r.label)), 'de notitie komt in de haperingenlog terecht');
console.log(`laadlog_test: ${fails ? fails + ' mislukt' : 'ok'}`);
process.exit(fails ? 1 : 0);
