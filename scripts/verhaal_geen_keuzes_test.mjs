// Geen keuzes in het verhaal (eigenaar 10-12, #1385): de vier kleine romantiekkeuzes na O1, O4, O7 en O12 zijn eruit,
// de overgangsscènes spelen voor iedereen hetzelfde, een oude save met `romantiek:*`-vlaggen laadt gewoon (de vlaggen
// vallen weg), en de enige verhaalkeuze is de M29-tafel: Willemien reageert, verder verandert er niets.
// node scripts/verhaal_geen_keuzes_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const { BRIDGES, STEPS, keepSavedFlag, RETIRED_FLAG_PREFIXES } = await import('../game/js/storyarc.js');
const { enterChoice, stepChoice, replySeconds } = await import('../game/js/stagechoice.js');
const { buildAkte6Defs } = await import('../game/js/missions_akte6.js');

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const JS = new URL('../game/js/', import.meta.url);
const jsFiles = fs.readdirSync(JS).filter((f) => f.endsWith('.js'));

// 1. de romantiekkeuzes zijn weg
ok(!fs.existsSync(new URL('storyromance.js', JS)), 'storyromance.js bestaat niet meer');
ok(jsFiles.every((f) => !/storyromance/.test(fs.readFileSync(new URL(f, JS), 'utf8'))), 'geen spelcode importeert storyromance');
const run = read('game/js/storybridgerun.js');
ok(!/stagechoice|enterChoice|updateChoice/.test(run), 'de overgangsscène-speler opent geen keuzepaneel');
ok(BRIDGES.length === 12 && BRIDGES.every((b) => !b.extra), 'geen overgangsscène heeft een extra regel per vlag', BRIDGES.filter((b) => b.extra).map((b) => b.id).join());
const vlagCode = jsFiles.filter((f) => /['`]romantiek:[a-z]/.test(fs.readFileSync(new URL(f, JS), 'utf8')));
ok(vlagCode.length === 0, 'geen spelcode zet of leest een romantiek:-vlag', vlagCode.join());
ok(!STEPS.some((s) => /romantiek:/.test(JSON.stringify(s.goal || {}) + (s.unlocks || ''))), 'geen stap hangt aan een romantiekvlag');

// 2. het kaartje komt in O12 voor iedereen terug (regie, geen keuze)
const script = JSON.parse(read('game/storydata/script.json'));
const o12 = script.scenes.find((s) => s.id === 'O12');
ok(o12 && o12.regie.some((r) => /kaartje van de eerste Kiezelweek/.test(r)), 'O12: het kaartje hangt er nog, in de regie');

// 3. een oude save met de vlaggen laadt: de vlaggen vallen weg, de rest blijft
ok(RETIRED_FLAG_PREFIXES.includes('romantiek:'), 'romantiek: is een vervallen vlagfamilie');
const oud = ['hoofdstuklijn', 'bridge:O1', 'bridge:O4', 'romantiek:kaartje-zak', 'romantiek:jas-aangeboden', 'romantiek:weg-hand', 'keuze:bond-bus', 'wagen:idee', 'recap:2', 42, null];
const nieuw = oud.filter(keepSavedFlag);
ok(nieuw.join() === 'hoofdstuklijn,bridge:O1,bridge:O4,keuze:bond-bus,wagen:idee,recap:2', 'keepSavedFlag laat alleen de romantiekvlaggen (en rommel) vallen', nieuw.join());
ok(/\.filter\(keepSavedFlag\)/.test(read('game/js/story.js')), 'story.js filtert de vlaggen van een save bij het laden');

// 4. M29: de enige verhaalkeuze, zonder gevolg
const terug = buildAkte6Defs().find((d) => d.label === 'Terug');
const tafel = terug.stages.find((q) => q.kind === 'choice');
ok(!!tafel && terug.stages.filter((q) => q.kind === 'choice').length === 1, 'M29 heeft precies één keuze');
const opts = tafel.rounds[0].options;
for (let i = 0; i < opts.length; i++) {
  const S = {};
  enterChoice(S);
  let r = stepChoice(tafel, S, String(i + 1), 0.016);
  ok(r === null && S.cphase === 'reply' && S.reply.who === 'Willemien' && S.reply.text === opts[i].reply && !S.reply.bad, `M29/${i + 1}: Willemien antwoordt`);
  ok(replySeconds(opts[i]) >= 2.6 && replySeconds(opts[i]) <= 6, `M29/${i + 1}: het antwoord blijft lang genoeg staan om het te zeggen`, replySeconds(opts[i]));
  r = stepChoice(tafel, S, null, replySeconds(opts[i]) + 0.1);
  ok(r === 'done' && S.wrong === 0 && !S.pendingFail, `M29/${i + 1}: klaar, niets fout, niets mislukt`);
}
// zonder antwoord wacht de vraag: er is geen klok
{ const S = {}; enterChoice(S); ok(stepChoice(tafel, S, null, 600) === null && S.cphase === 'ask', 'M29: geen klok, de vraag wacht'); }

console.log(`verhaal_geen_keuzes_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
