// Samen spelen (besluit eigenaar 13-12: niets alleen voor de host): meldt elk nieuw host-only pad.
//   - een nieuw onderdeel in de registers dat niet voor iedereen werkt, of een rolcontrole (coopRole === 'client'/'host') of zin "alleen de host" erbij in game/js,
//     zonder dat het in de baseline (scripts/coop/hostonly_baseline.json) en in docs/COOP-HOSTONLY-AUDIT.md staat, laat deze test falen;
//   - het gegenereerde blok in het document moet kloppen met de code.
// Bewust een pad toevoegen (of een weggehaald pad bijwerken): node scripts/coop/hostonly_scan.mjs --schrijf, en zet het in het document met zijn issue.
//   node scripts/coop/hostonly_audit_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../node3d.mjs';
const S = await import('./hostonly_scan.mjs');

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('  ok ' + naam); } catch (e) { fails++; console.error('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 12).join('\n  ')); } };

const nu = await S.nuStand();
const basis = S.leesBaseline();

t('vergelijk meldt een nieuw host-only pad (zelfcontrole van de test)', () => {
  const vals = structuredClone(basis);
  vals.code['coopnet.js'] = { ...(vals.code['coopnet.js'] || { rol: 0, zin: 0, host: 0 }) };
  vals.code['coopnet.js'].rol -= 1; // alsof er een controle bij kwam
  assert.ok(S.vergelijk(nu, vals).some((m) => /coopnet\.js: 1 nieuwe rolcontrole/.test(m)));
  const reg = structuredClone(basis); delete reg.registers[Object.keys(reg.registers)[0]];
  assert.ok(S.vergelijk(nu, reg).some((m) => /nieuw onderdeel/.test(m)));
});

t('geen nieuw host-only pad sinds de baseline', () => {
  const m = S.vergelijk(nu, basis);
  assert.deepEqual(m, [], 'Nieuw pad dat alleen de host kan (of een rolcontrole erbij). Mag het niet? Maak het voor iedereen. Bewust? zet het in docs/COOP-HOSTONLY-AUDIT.md met een issue en draai node scripts/coop/hostonly_scan.mjs --schrijf:\n- ' + m.join('\n- '));
});

t('het gegenereerde blok in docs/COOP-HOSTONLY-AUDIT.md klopt met de code', () => {
  const d = fs.readFileSync(S.DOC, 'utf8').replaceAll(String.fromCharCode(13), '');
  const a = d.indexOf(S.MARK_BEGIN), b = d.indexOf(S.MARK_END);
  assert.ok(a >= 0 && b > a, 'het document heeft het blok');
  assert.equal(d.slice(a, b + S.MARK_END.length), S.blok(nu), 'draai node scripts/coop/hostonly_scan.mjs --schrijf');
});

t('elk host-only-onderdeel in het register heeft een regel met een issue in het document', () => {
  const d = fs.readFileSync(S.DOC, 'utf8').replaceAll(String.fromCharCode(13), '');
  const kaal = Object.entries(nu.registers).filter(([, st]) => /host-only/.test(st)).map(([k]) => k.split('/').slice(1).join('/'));
  const mist = kaal.filter((id) => !new RegExp('\\b' + id + '\\b').test(d.replace(/<!-- hostonly:begin[\s\S]*hostonly:end -->/, '')));
  assert.deepEqual(mist, [], 'host-only-onderdelen zonder bevinding in het document: ' + mist.join(', '));
});

console.log(`hostonly_audit_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
