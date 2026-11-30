// Schrijft de tabellen van docs/TRAILER-GAMEPLAY-30-11.md (shotlijst op de muziek en dekking) uit de montagetijdlijn.
//   node scripts/trailer/gen_doc30.mjs --tijdlijn=<tijdlijn.json> --tags=scripts/trailer/plans/gameplay30.tags.json [--out=<bestand.md>]
import fs from 'node:fs';

const args = process.argv.slice(2);
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const tl = JSON.parse(fs.readFileSync(opt('tijdlijn'), 'utf8'));
const tags = JSON.parse(fs.readFileSync(opt('tags'), 'utf8'));
const mm = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const rows = tl.map((e) => `| ${e.i + 1} | ${mm(e.start)} | ${e.len.toFixed(2)} | \`${e.clip}\`${e.ss ? ` (vanaf ${e.ss.toFixed(1)} s)` : ''} | ${(tags[e.clip] && (tags[e.clip].plek || '')) || ''} | ${[tags[e.clip] && tags[e.clip].voertuig, tags[e.clip] && tags[e.clip].loopbaan].filter(Boolean).join('; ')} | ${[e.kicker, e.cap].filter(Boolean).join(': ')} |`);
const out = `| # | tijd | s | shot | plek | voertuig; loopbaan | bijschrift |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n`;
const f = opt('out', '');
if (f) fs.writeFileSync(f, out); else process.stdout.write(out);
