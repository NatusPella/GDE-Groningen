// Wacht beleefd: zolang er een fps/ultra/exclusief-slot of een Samen-testbank draait, of alle sloten bezet zijn (max 2 uur).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const dir = process.env.GDE_LOCKS || path.join(os.homedir(), 'gde-locks');
const t0 = Date.now();
const bezet = () => {
  const r = [];
  for (const d of fs.readdirSync(dir)) {
    const p = path.join(dir, d); if (!fs.statSync(p).isDirectory()) continue;
    let label = '?'; try { label = JSON.parse(fs.readFileSync(path.join(p, 'eigenaar.json'), 'utf8')).label || '?'; } catch (e) { /* oud slot */ }
    r.push(label);
  }
  return r;
};
for (;;) {
  const b = bezet();
  const blok = b.some((l) => /fps|ultra|perf|exclusief|samen|testbank|coop/i.test(l)) || b.length >= 3;
  if (!blok) { console.log('vrij genoeg:', b.join(', ') || 'geen sloten'); break; }
  if (Date.now() - t0 > 2 * 3600e3) { console.log('na 2 uur nog bezet:', b.join(', ')); break; }
  await new Promise((r) => setTimeout(r, 20000));
}
