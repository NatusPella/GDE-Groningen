// Het afscheid in Oudwoude (#1397): de pure helft van de afgesloten set (oudwoudescene.js) en de scène in het script.
//   - de camera zit nooit in een muur, een figuur, de kerk, de boom of onder de grond, en kijkt altijd naar iets in de set
//   - elke regel van h16-oudwoude krijgt een stand; de montage van Beppe loopt boom, bordje, handen
//   - Tammo en Tessa staan zo dicht bij elkaar dat hun handen elkaar raken; de scène houdt zich aan de huisregels
// node scripts/oudwoudescene_test.mjs
import fs from 'node:fs';
import { SET, CAST, HANDS, SHOTS, poseOf, shotNames, blockers, insideBlock } from '../game/js/oudwoudescene.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const script = JSON.parse(fs.readFileSync(new URL('../game/storydata/script.json', import.meta.url), 'utf8'));
const sc = script.scenes.find((s) => s.id === 'h16-oudwoude');
ok(!!sc && sc.step === 'h16-oudwoude', 'de scène h16-oudwoude staat in het script en hoort bij de stap h16-oudwoude');
const lines = (sc && sc.lines) || [];

// --- de camera
const blocks = blockers();
for (const name of Object.keys(SHOTS)) {
  for (let i = 0; i <= 20; i++) {
    const u = i / 20, p = poseOf(name, u);
    const hit = insideBlock(p.position, blocks);
    ok(!hit, `shot ${name} u=${u}: de camera zit niet in ${hit ? hit.id : '?'}`);
    ok(p.position.z >= 0.8 && p.position.z <= 4, `shot ${name} u=${u}: de camera staat boven de grond en onder de dakrand`, p.position.z);
    ok(Object.values(p.position).every(Number.isFinite) && Object.values(p.lookAt).every(Number.isFinite) && p.fov >= 20 && p.fov <= 60, `shot ${name} u=${u}: geldige stand en lens`);
    // de camera kijkt naar iets binnen de set (niet de lucht in)
    ok(Math.abs(p.lookAt.x) <= SET.ground.w / 2 && Math.abs(p.lookAt.y) <= SET.ground.d / 2, `shot ${name} u=${u}: het kijkpunt ligt in de set`);
  }
}
ok(poseOf('bestaatniet', 0.5).fov === poseOf('wide', 0.5).fov, 'een onbekende stand valt terug op de wijde');

// --- de regels en hun stand
const names = shotNames(lines);
ok(lines.length >= 10 && names.length === lines.length && names.every((x) => SHOTS[x]), 'elke regel krijgt een bestaande stand', names.join());
const memory = lines.map((l, k) => [l, names[k]]).filter(([l]) => /Beppe/.test(l.speaker)).map(([, s]) => s);
ok(memory.join() === 'tree,sign,hands', 'de drie herinneringen van Beppe lopen als montage: boom, bordje, handen', memory.join());
ok(names[0] === 'wide', 'de scène opent wijd');
ok(names[lines.findIndex((l) => l.speaker === 'Tammo')] === 'out', 'de laatste regel van Tammo sluit af met een stand die weer afstand neemt');
ok(shotNames([{ speaker: 'Jelle Terpstra' }])[0] === 'jelle', 'Jelle krijgt een eigen stand: hij blijft voor de kerk');

// --- de plattegrond
const t = CAST.tammo, a = CAST.anita;
const gap = Math.hypot(t.x - a.x, t.y - a.y);
ok(gap >= 0.55 && gap <= 0.8, 'Tammo en Tessa staan schouder aan schouder: hun handen raken elkaar', gap.toFixed(2));
ok(Math.abs((t.x + a.x) / 2 - HANDS.x) < 0.01 && Math.abs(t.y - HANDS.y) < 0.01 && t.face === a.face, 'de handen raken elkaar tussen hen in en ze kijken beiden naar het graf');
ok(Object.entries(CAST).every(([k, c]) => Math.abs(c.x) < 8 && c.y > -7 && c.y < 8 && !insideBlock({ x: c.x, y: c.y, z: 0.5 }, blocks.filter((b) => !b.id.startsWith('figuur:'))) , 'iedereen staat binnen de muur en niet in een blok'));
const jelle = CAST.jelle, kerk = SET.church;
ok(jelle.x > kerk.x + kerk.w / 2 && Math.hypot(jelle.x - (kerk.x + kerk.w / 2), jelle.y - kerk.y) < 5, 'Jelle staat voor de kerk, apart van de kring');
ok(Math.hypot(jelle.x - t.x, jelle.y - t.y) > 4, 'Jelle blijft op afstand van het graf');

// --- de scène zelf: huisregels
const who = (l) => l.speaker;
const words = (s) => s.trim().split(/\s+/).length;
const tammo = lines.filter((l) => who(l) === 'Tammo');
ok(tammo.length === 1 && tammo[0].text === 'Dag, beppe.', 'Tammo zegt één ding en dat is zijn enige Friese woord: "Dag, beppe."');
ok(lines.every((l) => words(l.text) <= 25), 'geen beurt boven 25 woorden');
ok(lines.some((l) => /Houd elkaar vast\. – B\./.test(l.text)), 'het briefje van Beppe staat in de scène');
const alle = lines.map((l) => l.text).join(' ');
ok(!/\b(januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december|\d{1,2} ?(aug|sep))\b/i.test(alle), 'geen datum in de scène');
ok(!/\b(bloed|dood|lijk|kist|stierf)\b/i.test(alle), 'geen getoond leed: geen kist, geen lijk');
ok(/\bOudwoude\b/.test(lines[0].text), 'de plek wordt in de eerste regel genoemd en uitgelegd');
const mem = lines.filter((l) => /Beppe/.test(l.speaker));
ok(mem.length === 3 && mem.every((l) => l.manner === 'herinnering'), 'de hints van Beppe zijn herinneringen (manner herinnering)');
ok(['Tante Aaltje', 'Oma Trijntje', 'Mem Terpstra', 'Jelle Terpstra', 'Tammo', 'Tessa', 'Beppe'].every((s) => lines.some((l) => l.speaker === s)) || console.log(lines.map((l) => l.speaker).join('|')), 'iedereen die komt, praat (Aaltje, Oma Trijntje, Mem, Jelle, Tessa, Tammo) en Beppe klinkt als herinnering');

// --- na de aftiteling
const na = script.scenes.find((s) => s.id === 'h16-oudwoude.2');
ok(!!na && na.step === 'h16-oudwoude', 'de scène na de aftiteling staat in het script');
const naTekst = ((na && na.lines) || []).map((l) => l.text).join(' ');
ok(/Wierenga-Mulder/.test(naTekst) && /Bezwaartermijn: zes weken\. Helaas drie dagen\./.test(naTekst) && /Kom koffie\. – M\./.test(naTekst), 'Jelles brief en het briefje van Mem staan erin');
ok(!!na && na.lines.length <= 8, 'de scène na de credits is kort');

console.log(fails ? `${fails} of ${n} failed` : `oudwoudescene_test: ${n} checks ok`);
process.exit(fails ? 1 : 0);
