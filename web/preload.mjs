// #657: er zit geen bundler in node_modules (geen esbuild/rollup/vite) en een
// eigen één-bestandsbundel is hier niet veilig: 20 plekken gebruiken
// import.meta.url en 3 starten een worker via new URL(...), dus die paden
// breken zodra de modules in één bestand zitten. In plaats van een half
// gebouwde bundel genereren we de "import-map-bundel": één lijst
// modulepreload-hints voor alle modules, zodat de browser ze in één parallelle
// golf ophaalt i.p.v. via de ontdekkingswaterfall van 892 losse imports.
// #757: ontwikkel-, QA- en trailerhulpen staan niet in die lijst; die worden
// alleen met een dev-URL, een trailer of een benchmark geladen. Pure functies,
// zodat de lijst en de meting los te testen zijn.

// let op: js/vehicle/trailer.js is de aanhangwagen van het spel, geen dev-hulp.
const DEV_ONLY = new Set([
  'js/trailer.js', 'js/trailerplan.js', 'js/trailerprops.js',
  'js/testmenu.js', 'js/testmenulogic.js', 'js/storytest.js', 'js/sfx/sfxtest.js',
  'js/cutpreview.js', 'js/cutpreviewui.js', 'js/worldbuilder.js', 'js/sfx/engineworklet.js',
]);
// #1072: alleen namen die op audit eindigen; de oude regel (…test…) hield ook skatestatus.js en padtest.js (beide vanuit het spel
// statisch geimporteerd) uit de lijst, zodat die via de waterval laadden (modulepreload_dekking_test)
// interioraudit.js heet audit maar draait in het spel (interiorlayout en interiorflat importeren hem statisch): dus wel een hint
const RUNTIME_AUDIT = new Set(['js/interioraudit.js']);
const isDevOnly = (f) => DEV_ONLY.has(f) || (/^js\/[^/]*audit\.js$/.test(f) && !RUNTIME_AUDIT.has(f));

// Review 22-11 N1: de modules die vanaf js/main.js STATISCH bereikbaar zijn (import en export ... from; een lui import() laadt op het moment dat het nodig is). De rest
// (ringcheck, heistui, upnp, benchmarkui ...) draait nooit in het spel en hoeft niet in de golf. Zelfde regexen als modulepreload_dekking_test.
const STATIC_IMPORT = /(?:^|[;\n}])\s*(?:import|export)\s*(?:[^'"`;]*?from\s*)?['"](\.{1,2}\/[^'"]+)['"]/g;
export function reachableFromMain(relFiles, readSource, entry = 'js/main.js') {
  const known = new Set(relFiles || []);
  const seeds = [entry];
  if (entry === 'js/main.js' && known.has('js/boot.js')) seeds.push('js/boot.js');
  const seen = new Set(seeds), stack = [...seeds];
  while (stack.length) {
    const f = stack.pop();
    if (!known.has(f)) continue;
    let text = '';
    try { text = readSource(f) || ''; } catch (e) { continue; }
    for (const re of [STATIC_IMPORT]) {
      for (const m of text.matchAll(re)) {
        const parts = [];
        for (const seg of (f.slice(0, f.lastIndexOf('/') + 1) + m[1]).split('/')) { if (seg === '..') parts.pop(); else if (seg !== '.' && seg !== '') parts.push(seg); }
        const r = parts.join('/');
        if (!seen.has(r)) { seen.add(r); stack.push(r); }
      }
    }
  }
  return seen;
}
// opts.reachable (een Set van reachableFromMain): alleen bereikbare js/-modules
const skip = (f, opts) => !!(opts && opts.reachable && f.startsWith('js/') && !opts.reachable.has(f));

export function modulePreloadTags(relFiles, opts = null) {
  const out = [];
  const seen = new Set();
  for (const f of relFiles || []) {
    if (!/\.(js|mjs)$/.test(f)) continue;
    if (f === 'web.js' || f === 'sw.js' || seen.has(f) || isDevOnly(f) || skip(f, opts)) continue;
    seen.add(f);
    out.push('<link rel="modulepreload" href="' + encodeURI(f) + '">');
  }
  return out;
}

// De meting: hoeveel modules en bytes gaan er in één golf mee (ontdubbeld).
export function preloadStats(relFiles, sizeOf = () => 0, opts = null) {
  let files = 0, bytes = 0;
  const seen = new Set();
  for (const f of relFiles || []) {
    if (!/\.(js|mjs)$/.test(f) || f === 'web.js' || f === 'sw.js' || seen.has(f) || isDevOnly(f) || skip(f, opts)) continue;
    seen.add(f);
    files++;
    try { bytes += sizeOf(f) || 0; } catch (e) { /* onbekend bestand */ }
  }
  return { files, bytes };
}

// Haal bestaande modulepreload-hints weg (#1614 punt 20): de desktop-stage zet ze al in
// index.html en de webbouw voegde dezelfde set nogmaals toe, zodat elke module twee keer
// genoemd werd. Wie hints zet, stript eerst de oude.
export function stripModulePreload(page) {
  return String(page).replace(/<link rel="modulepreload"[^>]*>\n?/g, '');
}

// Zet de hints in een gestagede index.html, vlak vóór het module-script van main.js (desktop en web delen dit).
// `replacement` is wat er voor het main-script in de plaats komt (web: ook web.js); standaard blijft het script staan.
// opts.geenHints (pack-modus): alleen strippen, niets terugplaatsen.
export function withModulePreload(page, relFiles, replacement = null, opts = null) {
  const schoon = stripModulePreload(page);
  const found = schoon.match(/<script type="module" src="js\/(?:boot|main)\.js"[^>]*><\/script>/); // P28: het script heeft een onerror-attribuut
  if (!found) throw new Error('index.html: main.js script tag not found');
  const main = found[0];
  const tags = opts && opts.geenHints ? '' : modulePreloadTags(relFiles, opts).join('\n');
  return schoon.replace(main, () => (tags ? tags + '\n' : '') + (replacement === null ? main : replacement));
}
