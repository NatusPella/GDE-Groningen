// Screenshotscan met Claude vision (ADR 0054): bestanden, verpakken, antwoordparser en HTML-rapport.
// Nep-client, geen netwerk, geen sleutel.
//   node scripts/ai_screenshot_test.mjs
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildScanItems, escapeHtml, listImages, loadImage, packRequests, parseScanAnswer, renderHtml, scanImages, sniffMediaType } from './ai/screenshot_scan.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
let n = 0;
const ok = (c, m, extra = '') => { n++; if (!c) { console.log(`FAIL ${m}${extra ? ` (${extra})` : ''}`); process.exitCode = 1; } };

const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(100, 1)]);
const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(50)]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-ai-scr-'));
fs.mkdirSync(path.join(tmp, 'sub'));
fs.writeFileSync(path.join(tmp, 'a.png'), png);
fs.writeFileSync(path.join(tmp, 'sub', 'b.webp'), webp);
fs.writeFileSync(path.join(tmp, 'sub', 'nep.png'), 'dit is tekst, geen beeld');
fs.writeFileSync(path.join(tmp, 'groot.png'), Buffer.concat([png, Buffer.alloc(4 * 1024 * 1024)]));
fs.writeFileSync(path.join(tmp, 'notities.txt'), 'x');

// ---------------------------------------------------------------- bestanden
{
  const files = listImages(tmp);
  ok(files.length === 4 && files.every((f) => /\.(png|webp)$/.test(f)), 'listImages vindt PNG en WEBP in submappen en negeert de rest', String(files.length));
  ok(sniffMediaType(png) === 'image/png' && sniffMediaType(webp) === 'image/webp' && sniffMediaType(Buffer.from('tekst')) === null, 'het mediatype komt uit de bytes');
  const a = await loadImage(path.join(tmp, 'a.png'));
  ok(a.mediaType === 'image/png' && Buffer.from(a.data, 'base64').equals(png), 'zonder sharp gaat het origineel mee');
  ok((await loadImage(path.join(tmp, 'sub', 'nep.png'))).skip, 'een bestand dat geen beeld is wordt overgeslagen');
  ok(/te groot/.test((await loadImage(path.join(tmp, 'groot.png'))).skip), 'een beeld boven 3,5 MB zonder sharp wordt overgeslagen en genoemd');
  const shrunk = await loadImage(path.join(tmp, 'groot.png'), { sharp: () => ({ resize: () => ({ webp: () => ({ toBuffer: async () => Buffer.from('klein') }) }) }) });
  ok(shrunk.mediaType === 'image/webp' && shrunk.bytes === 5, 'met sharp wordt het beeld verkleind');
}

// ---------------------------------------------------------------- verpakken
{
  const imgs = Array.from({ length: 19 }, (_, i) => ({ file: `f${i}.png`, mediaType: 'image/png', data: 'x'.repeat(100) }));
  const groups = packRequests(imgs, { perRequest: 8 });
  ok(groups.length === 3 && groups[0].length === 8 && groups[2].length === 3, 'maximaal 8 beelden per verzoek');
  const big = Array.from({ length: 5 }, (_, i) => ({ file: `g${i}.png`, mediaType: 'image/png', data: 'x'.repeat(1000) }));
  const g2 = packRequests(big, { perRequest: 8, maxBytes: 2500 });
  ok(g2.length === 3 && g2.flat().length === 5, 'het datalimiet per verzoek wordt gerespecteerd, geen beeld gaat verloren');
  const items = buildScanItems(groups, (f) => f);
  ok(items.length === 3 && items[0].id === 's0001' && items[0].params.model === 'claude-haiku-5-5', 'goedkoopste vision-model als standaard');
  const content = items[0].params.messages[0].content;
  ok(content.length === 16 && content[0].text === 'Beeld 1: f0.png' && content[1].type === 'image' && content[1].source.type === 'base64', 'elk beeld krijgt een nummer en pad vooraf');
  ok(items[0].params.system[0].cache_control && /Nederlands/.test(items[0].params.system[0].text) && /zwart/.test(items[0].params.system[0].text), 'de opdracht (Nederlands, met de foutsoorten) is gecachet');
}

// ---------------------------------------------------------------- antwoorden
{
  const m = parseScanAnswer('```json\n{"beelden":[{"nr":1,"verdacht":false,"fouten":[]},{"nr":2,"verdacht":true,"zeker":"hoog","fouten":[{"soort":"taal","reden":"Engelse knop"}]},{"nr":3,"verdacht":true,"fouten":[]},{"nr":"x"}]}\n```');
  ok(m.size === 3 && !m.get(1).verdacht && m.get(2).verdacht && m.get(2).zeker === 'hoog', 'parseScanAnswer: nummers, verdacht en zekerheid');
  ok(!m.get(3).verdacht, 'verdacht zonder reden telt niet als verdacht');
  ok(parseScanAnswer('geen json').size === 0, 'onleesbaar antwoord geeft geen oordelen');
  ok(parseScanAnswer('{"beelden":[{"nr":1,"verdacht":true,"fouten":[{"soort":"vreemd","reden":"r"}]}]}').get(1).fouten[0].soort === 'anders', 'onbekende soort wordt anders');
}

// ---------------------------------------------------------------- scan met nep-client
{
  const imgs = ['a', 'b', 'c', 'd', 'e'].map((x) => ({ file: path.join(tmp, `${x}.png`), mediaType: 'image/png', data: 'AAAA' }));
  const client = {
    async runAll(items) {
      const out = new Map();
      out.set(items[0].id, { ok: true, costUsd: 0.01, text: '```json\n{"beelden":[{"nr":1,"verdacht":false,"fouten":[]},{"nr":2,"verdacht":true,"zeker":"midden","fouten":[{"soort":"zwart-vlak","reden":"Het halve beeld is zwart"}]},{"nr":3,"verdacht":false,"fouten":[]}]}\n```' });
      out.set(items[1].id, { ok: false, error: 'API-fout 529' });
      return out;
    },
  };
  const rel = (f) => path.basename(f);
  const res = await scanImages(client, imgs, rel, { perRequest: 3 });
  ok(res.suspicious.length === 1 && res.suspicious[0].rel === 'b.png' && res.suspicious[0].fouten[0].soort === 'zwart-vlak', 'het verdachte beeld wordt gevonden');
  ok(res.unanswered.length === 2 && /d\.png: API-fout 529/.test(res.unanswered[0]), 'beelden uit een mislukt verzoek staan als niet beantwoord, niet als goed');
  ok(Math.abs(res.costUsd - 0.01) < 1e-9, 'de kosten worden opgeteld');
  const html = renderHtml({ dir: 'map', date: '2026-11-28', model: 'm', suspicious: [{ file: path.join(tmp, '<b>.png'), rel: '<b>.png', zeker: 'hoog', fouten: [{ soort: 'taal', reden: '<script>alert(1)</script> & "Engels"' }] }], unanswered: res.unanswered, skipped: ['x.png: te groot'], total: 5, costUsd: 0.01, relFromReport: (f) => path.relative(tmp, f) });
  ok(!/<script/i.test(html) && /&lt;script&gt;/.test(html) && /<html lang="nl">/.test(html), 'het HTML-rapport maakt tekst van het model veilig en is Nederlands');
  ok(/Niet beantwoord/.test(html) && /Overgeslagen/.test(html) && /Verdachte beelden \(1\)/.test(html), 'het rapport noemt verdachte, onbeantwoorde en overgeslagen beelden');
  ok(escapeHtml('<&>"\'') === '&lt;&amp;&gt;&quot;&#39;', 'escapeHtml');
}

// ---------------------------------------------------------------- droge run via de CLI
{
  const env = { ...process.env, GDE_ENV: path.join(HERE, 'bestaat-niet.env') };
  for (const k of ['ANTHROPIC_API_KEY', 'CLAUDE_API_KEY', 'ANTHROPIC_KEY']) delete env[k];
  const r = spawnSync(process.execPath, [path.join(HERE, 'ai', 'screenshot_scan.mjs'), tmp, '--dry'], { encoding: 'utf8', env });
  ok(r.status === 0 && /4 beelden in 1 verzoeken/.test(r.stdout) && /Droge run/.test(r.stdout), 'de droge run telt de beelden zonder sleutel en zonder aanroep', (r.stdout + r.stderr).slice(0, 200));
  ok(spawnSync(process.execPath, [path.join(HERE, 'ai', 'screenshot_scan.mjs')], { encoding: 'utf8', env }).status === 2, 'zonder map: gebruiksmelding');
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(process.exitCode ? 'ai_screenshot_test: FAIL' : `ai_screenshot_test: ${n} controles ok`);
