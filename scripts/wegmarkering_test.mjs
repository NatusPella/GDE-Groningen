// De wegmarkering volgens de wegcategorie (#1460, docs/WEGEN-REALISME.md): roadsurface.js tekent bij een weg die zijn bebouwde
// kom kent (kom uit de wereldbouwer) de markering van roadrules.js markingPlan: GOW 80 doorgetrokken kantstrepen en een dubbele
// asstreep, ETW 60 onderbroken kantstrepen, ETW 30 niets, rode fietsstroken met hun streep; een zebra alleen op een gemapte
// oversteekplaats als de kaart die kent. Op een kleine verzonnen kaart, zonder wereld.
//   node scripts/wegmarkering_test.mjs
import './node3d.mjs';
const { GameMap } = await import('../game/js/mapdata.js');
const RS = await import('../game/js/roadsurface.js');
const { markingPlan } = await import('../game/js/roadrules.js');

let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (info ? ' (' + info + ')' : '')); } };

const base = { pts: [[0, 0], [60, 0], [120, 0], [180, 0]], cat: 'major', type: 'secondary', width: 7, speed: 16, surf: 'asphalt', oneway: false, lanesFwd: 1, lanesBwd: 1, lanes: 2, laneW: 3 };
const mk = (extra) => {
  const road = { ...base, ...extra };
  const map = new GameMap({ meta: { bounds: [-100, -100, 300, 100], landmarks: [] }, roads: [road], buildings: [], water: [], green: [], trees: [] });
  RS.setRoadNetwork(map);
  const g = RS.roadSurfaceGeometries(road, 2);
  const geo = g && g.mark;
  const pos = geo ? geo.attributes.position.array : new Float32Array(0);
  const uv = geo ? geo.attributes.uv.array : new Float32Array(0);
  return { road, tris: geo && geo.index ? geo.index.count / 3 : 0, pos, uv };
};
// de dwarsposities (y = 0 is de as) van de verf, en of er rode verf bij is
// (alleen de strepen: witte en rode verf; putdeksels en kolken zijn decals met een eigen plek in de atlas)
const isLine = (m, k) => Math.abs(m.uv[k * 2] - 0.25) < 1e-3 && (Math.abs(m.uv[k * 2 + 1] - 0.875) < 1e-3 || Math.abs(m.uv[k * 2 + 1] - 0.457) < 1e-3);
const across = (m) => { const out = []; for (let k = 0; k < m.pos.length / 3; k++) if (isLine(m, k)) out.push(Math.round(m.pos[k * 3 + 2] * 100) / 100); return out; };
const lines = (m) => across(m).length;
const red = (m) => { for (let i = 0; i < m.uv.length; i += 2) if (Math.abs(m.uv[i + 1] - 0.457) < 1e-3) return true; return false; };

const old = mk({});
const gow80 = mk({ kom: 0 });
const etw30 = mk({ kom: 1, type: 'residential', cat: 'normal', width: 6 });
const etw60 = mk({ kom: 0, type: 'unclassified', cat: 'normal', width: 6 });
ok(old.tris > 0, 'een oude wereld (zonder kom) houdt zijn markering');
ok(markingPlan(gow80.road).cat === 'gow80' && gow80.tris > 0, 'GOW 80 heeft verf');
{
  const ys = across(gow80);
  ok(ys.some((y) => Math.abs(Math.abs(y) - 0.2) < 0.06) && ys.some((y) => Math.abs(Math.abs(y) - 0.1) < 0.06), 'GOW 80: dubbele asstreep (twee lijnen naast de as)', [...new Set(ys)].sort((a, b) => a - b).join(' '));
  ok(ys.some((y) => Math.abs(y) > 3), 'GOW 80: kantstrepen aan de rand');
}
ok(lines(etw30) === 0, 'ETW 30: geen strepen', lines(etw30));
ok(lines(mk({ kom: 0, surf: 'sett' })) === 0, 'klinkers (surface=sett): geen verf');
{
  const ys = across(etw60);
  ok(etw60.tris > 0 && !ys.some((y) => Math.abs(y) < 0.3), 'ETW 60: geen asstreep', [...new Set(ys)].join(' '));
  ok(red(etw60), 'ETW 60 breed genoeg: rode fietssuggestiestroken');
}
const lanes = mk({ kom: 1, type: 'tertiary', cat: 'normal', width: 9, cyc: 3 });
ok(red(lanes) && !red(mk({ kom: 1, type: 'tertiary', cat: 'normal', width: 9 })), 'rode fietsstroken alleen waar de tags ze geven');

// zebra's: alleen op een gemapte oversteekplaats als de kaart die kent
{
  const grid = (items) => ({ query: () => items });
  ok(RS.mappedCrossingIn(null, 0, 0) === null, 'zonder gegevens de oude regel');
  ok(RS.mappedCrossingIn(grid([{ k: 'crossing', v: 'zebra', pts: [[2, 1]] }]), 0, 0) === 'zebra', 'een zebra op 2 m');
  ok(RS.mappedCrossingIn(grid([{ k: 'crossing', v: 'marked', pts: [[80, 0]] }]), 0, 0) === 'none', 'gegevens in de buurt maar hier geen oversteek: geen zebra');
  ok(RS.mappedCrossingIn(grid([{ k: 'bench', pts: [[1, 0]] }]), 0, 0) === null, 'een bank is geen oversteekgegeven');
}

console.log(`wegmarkering_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
