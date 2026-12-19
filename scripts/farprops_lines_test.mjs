// Hoogspanningslijnen op de echte route (docs/ECHTE-WERELD-DEKKING.md): de draden tussen de masten volgen de power=line-ways van
// het extract (scripts/world/farprops.mjs), niet de dichtstbijzijnde buur; masten zonder gemapte lijn houden de oude gok.
const F = await import('./world/farprops.mjs');
const { rdToWgs, worldToRd } = await import('../game/js/rdnew.js');

let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const ll = (x, y) => { const [rx, ry] = worldToRd(x, y); return rdToWgs(rx, ry).map((v) => Math.round(v * 1e6) / 1e6); };
const node = (id, x, y) => { const [lat, lon] = ll(x, y); return { type: 'node', id, lat, lon, tags: { power: 'tower' } }; };

// twee lijnen die elkaar dicht naderen: lijn A west-oost op y=0, lijn B west-oost op y=120 (dichterbij dan de masten op een lijn)
const els = [];
for (let k = 0; k < 5; k++) els.push(node(100 + k, k * 300, 0), node(200 + k, k * 300 + 150, 120));
const line = (id, ids) => ({ type: 'way', id, tags: { power: 'line' }, g: ids.map((i) => { const e = els.find((q) => q.id === i); return [e.lat, e.lon]; }) });
const withLines = [...els, line(1, [100, 101, 102, 103, 104]), line(2, [200, 201, 202, 203, 204])];
const r = F.finishFarProps(F.collectFarNodes(withLines));
ok(r.pylons.length === 10, 'tien masten');
const key = (s) => s.map((i) => r.pylons[i]).map((p) => Math.round(p[1])).join('|');
ok(r.spans.length === 8, `acht overspanningen langs de twee lijnen (kreeg ${r.spans.length})`);
ok(r.spans.every((s) => { const ys = key(s).split('|'); return ys[0] === ys[1]; }), 'elke draad blijft op zijn eigen lijn (geen sprong naar de buurlijn)');
ok(JSON.stringify(F.finishFarProps(F.collectFarNodes([...withLines].reverse()))) === JSON.stringify(r), 'dezelfde invoer in een andere volgorde geeft dezelfde bytes');

// zonder lijnen: de oude gok (buren) blijft werken
const guess = F.finishFarProps(F.collectFarNodes(els));
ok(guess.spans.length > 0 && guess.spans.length <= 10, 'zonder lijnen gokt hij de draden');

// een mast op geen enkele lijn krijgt nog steeds een buur, de masten op een lijn niet erbij
const lone = [...withLines, node(300, 3000, 3000), node(301, 3300, 3000)];
const r2 = F.finishFarProps(F.collectFarNodes(lone));
ok(r2.spans.length === 9, `de losse masten krijgen hun eigen draad (kreeg ${r2.spans.length})`);

console.log(fail ? `farprops_lines_test: ${fail} van ${n} FOUT` : `farprops_lines_test: ${n}/${n} ok`);
process.exit(fail ? 1 : 0);
