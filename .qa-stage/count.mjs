import fs from 'node:fs';
const s = fs.readFileSync('game/js/onboarding.js', 'utf8');
const lines = s.split(/\r?\n/).filter((l) => l.includes('body:'));
for (const l of lines) {
  const m = l.match(/body:\s*(`[^`]*`|'[^']*')/);
  if (!m) continue;
  const t = m[1].slice(1, -1)
    .replace(/\$\{[^}]*\}/g, ' ')
    .replace(/\{[^}]*\}/g, 'X');
  const n = t.trim().split(/\s+/).filter(Boolean).length;
  console.log(n, JSON.stringify(t.trim().slice(0, 70)));
}
