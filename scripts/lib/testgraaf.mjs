// De graaf van tests naar spelmodules (QA 13-12): welke test laadt welke module van game/js, rechtstreeks of via een andere
// module, en welke test leest een module alleen als tekst. Eén bron voor het dekkingsrapport (scripts/testdekking.mjs), voor
// "welke tests horen bij mijn wijziging" en voor de kleine suite (scripts/ci/kleine_suite.mjs).
// Geen parser: importregels en tekstverwijzingen met een regex. Dat mist een pad dat uit losse stukken wordt opgebouwd;
// een test die zo laadt telt hier als "geen", en dat is de veilige kant (hij staat dan in het rapport, niet stil groen).
import fs from 'node:fs';
import path from 'node:path';

const IMPORT = /(?:\bimport\s+(?:[^'"()]*?\sfrom\s+)?|\bexport\s+[^'"()]*?\sfrom\s+|\bimport\s*\(\s*)(['"])([^'"\n]+)\1/g;
const LITERAAL = /(['"`])((?:[^'"`\n\\]|\\.)*?\.(?:js|mjs|cjs))\1/g;
const slash = (p) => p.split(path.sep).join('/');

export function lijstBestanden(dir, re, uit = []) {
  let namen = [];
  try { namen = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return uit; }
  for (const d of namen) {
    if (d.name === 'node_modules' || d.name === '.git' || d.name === 'vendor' || d.name === 'world' || d.name.startsWith('.')) continue;
    const p = path.join(dir, d.name);
    if (d.isDirectory()) lijstBestanden(p, re, uit); else if (re.test(d.name)) uit.push(p);
  }
  return uit;
}

// de imports (statisch en import('...') met een vaste tekst) en de overige .js-teksten van één bronbestand
export function leesVerwijzingen(src) {
  const imports = new Set(), teksten = new Set();
  for (const m of src.matchAll(IMPORT)) imports.add(m[2]);
  for (const m of src.matchAll(LITERAAL)) if (!imports.has(m[2])) teksten.add(m[2]);
  return { imports: [...imports], teksten: [...teksten] };
}

// -> { modules: [rel], tests: [rel], imp: Map(rel -> Set(rel module)), tekst: Map(test -> Set(module)) }
// rel is het pad vanaf de repo-root met schuine strepen ('game/js/x.js', 'scripts/x_test.mjs').
export function bouwGraaf(root, { lees = (f) => fs.readFileSync(f, 'utf8') } = {}) {
  const gameDir = path.join(root, 'game', 'js');
  const modules = lijstBestanden(gameDir, /\.js$/).map((f) => slash(path.relative(root, f)));
  const isModule = new Set(modules);
  // 'coopnet.js' of 'net/codec.js' -> 'game/js/...'; een kale bestandsnaam alleen als hij in game/js uniek is
  const perNaam = new Map(), kaal = new Map();
  for (const m of modules) { perNaam.set(m.slice('game/js/'.length), m); const b = path.posix.basename(m); kaal.set(b, kaal.has(b) ? null : m); }
  for (const [b, m] of kaal) if (m && !perNaam.has(b)) perNaam.set(b, m);
  const scripts = lijstBestanden(path.join(root, 'scripts'), /\.(mjs|js|cjs)$/).map((f) => slash(path.relative(root, f)));
  const tests = scripts.filter((f) => /_test\.mjs$/.test(f));
  const imp = new Map(), tekst = new Map();
  const los = (van, spec) => { // een verwijzing vanuit bestand `van` naar een rel-pad, of null
    if (!/\.(js|mjs|cjs)$/.test(spec)) return null;
    if (spec.startsWith('.')) return slash(path.posix.normalize(path.posix.join(path.posix.dirname(van), spec)));
    const i = spec.indexOf('game/js/');
    if (i >= 0) return spec.slice(i);
    return perNaam.get(spec) || null; // imp('coopnet.js')
  };
  const scriptSet = new Set(scripts);
  for (const f of [...modules, ...scripts]) {
    let src;
    try { src = lees(path.join(root, f)); } catch (e) { continue; }
    const v = leesVerwijzingen(src);
    const i = new Set(), t = new Set();
    for (const s of v.imports) { const r = los(f, s); if (r && (isModule.has(r) || scriptSet.has(r)) && r !== f) i.add(r); }
    for (const s of v.teksten) { const r = los(f, s); if (r && isModule.has(r) && !i.has(r)) t.add(r); }
    imp.set(f, i);
    if (t.size && !isModule.has(f)) tekst.set(f, t);
  }
  return { modules, tests, scripts, imp, tekst };
}

// alles wat vanaf `start` (rel-paden) via imports bereikt wordt, met de afstand: Map(rel -> stappen)
export function bereik(graaf, start) {
  const afstand = new Map();
  let rand = [];
  for (const s of start) { afstand.set(s, 0); rand.push(s); }
  while (rand.length) {
    const volgende = [];
    for (const f of rand) for (const g of graaf.imp.get(f) || []) if (!afstand.has(g)) { afstand.set(g, afstand.get(f) + 1); volgende.push(g); }
    rand = volgende;
  }
  return afstand;
}

// de eigen modules van een test: wat hij laadt zonder door een spelmodule heen te gaan (zelf of via een hulpscript), en de
// scripts waar hij doorheen ging
function eigenVan(graaf, isModule, t) {
  const eigen = new Set(), gezien = new Set([t]);
  let rand = [t];
  while (rand.length) {
    const volgende = [];
    for (const f of rand) for (const g of graaf.imp.get(f) || []) { if (isModule.has(g)) eigen.add(g); else if (!gezien.has(g)) { gezien.add(g); volgende.push(g); } }
    rand = volgende;
  }
  return { eigen, gezien };
}

// Per module hoe hij gedekt is: 'direct' (een test laadt hem zelf of via een hulpscript), 'indirect' (alleen via een andere
// spelmodule die een test laadt), 'tekst' (een test leest alleen de brontekst) of 'geen'.
// -> Map(module -> { soort, tests: aantal tests dat hem direct laadt of leest, voorbeeld })
export function dekking(graaf) {
  const isModule = new Set(graaf.modules);
  const direct = new Map(), tekst = new Map();
  const tel = (m, t, kaart) => { let e = kaart.get(m); if (!e) kaart.set(m, e = { n: 0, voorbeeld: t }); e.n++; };
  for (const t of graaf.tests) {
    const { eigen, gezien } = eigenVan(graaf, isModule, t);
    for (const m of eigen) tel(m, t, direct);
    for (const f of gezien) for (const m of graaf.tekst.get(f) || []) if (!eigen.has(m)) tel(m, t, tekst);
  }
  const indirect = bereik(graaf, [...direct.keys()]);
  const uit = new Map();
  for (const m of graaf.modules) {
    const e = direct.get(m) || tekst.get(m);
    uit.set(m, { soort: direct.has(m) ? 'direct' : indirect.has(m) ? 'indirect' : tekst.has(m) ? 'tekst' : 'geen', tests: e ? e.n : 0, voorbeeld: e ? e.voorbeeld : null });
  }
  return uit;
}

// De tests die een wijziging raken, de dichtstbijzijnde eerst. gewijzigd: rel-paden. -> [{ test, afstand, via }]
// afstand 0: de test zelf is gewijzigd; 1: hij laadt een gewijzigd bestand direct; n: via n-1 tussenstappen; 99: leest de tekst.
export function testsVoor(graaf, gewijzigd) {
  const doel = new Set(gewijzigd.map(slash));
  const terug = new Map(); // bestand -> wie het laadt
  for (const [f, set] of graaf.imp) for (const g of set) { let l = terug.get(g); if (!l) terug.set(g, l = []); l.push(f); }
  const afstand = new Map(), via = new Map();
  let rand = [];
  for (const d of doel) { afstand.set(d, 0); via.set(d, d); rand.push(d); }
  while (rand.length) {
    const volgende = [];
    for (const f of rand) for (const g of terug.get(f) || []) if (!afstand.has(g)) { afstand.set(g, afstand.get(f) + 1); via.set(g, via.get(f)); volgende.push(g); }
    rand = volgende;
  }
  const uit = [];
  for (const t of graaf.tests) {
    if (afstand.has(t)) { uit.push({ test: t, afstand: afstand.get(t), via: via.get(t) }); continue; }
    const m = [...(graaf.tekst.get(t) || [])].find((x) => doel.has(x));
    if (m) uit.push({ test: t, afstand: 99, via: m });
  }
  return uit.sort((a, b) => a.afstand - b.afstand || a.test.localeCompare(b.test));
}
