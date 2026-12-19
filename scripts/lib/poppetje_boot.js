// Opstart van docs/kleding-poppetje.html (gegenereerd door scripts/kleding_poppetje.mjs): gewoon script, vóór alle modules.
// 1. Opslag: de spelcode raakt bij het laden localStorage aan (storagekeys.js migreert oude sleutels). Hier komt een eigen opslag voor in de plaats: alleen de sleutel
//    gde-poppetje-v1 gaat naar de echte opslag, al het andere blijft in het geheugen van deze pagina. De saves van het spel blijven zo onaangeroerd.
// 2. De spelmodules (woordelijk, importen herschreven) worden blobs; een importmap wijst 'gde/<naam>' daarheen en 'three' naar de CDN.
// 3. De pagina zelf (app) wordt als laatste geladen; modules als voertuigen en rekwisieten worden pas geladen als ze nodig zijn (lazy).
(function () {
  const KEY = 'gde-poppetje-v1';
  let real = null;
  try { real = window.localStorage; real.getItem(KEY); } catch (e) { real = null; }
  const mem = new Map();
  const shim = {
    getItem(k) { k = String(k); if (k === KEY && real) { try { return real.getItem(k); } catch (e) { return null; } } return mem.has(k) ? mem.get(k) : null; },
    setItem(k, v) { k = String(k); if (k === KEY && real) { try { real.setItem(k, String(v)); return; } catch (e) { /* vol of geblokkeerd: geheugen */ } } mem.set(k, String(v)); },
    removeItem(k) { k = String(k); if (k === KEY && real) { try { real.removeItem(k); } catch (e) { /* niets */ } } mem.delete(k); },
    clear() { mem.clear(); },
    key(i) { return [...mem.keys()][i] ?? null; },
    get length() { return mem.size; },
  };
  const session = new Map();
  const sshim = { getItem: (k) => (session.has(String(k)) ? session.get(String(k)) : null), setItem: (k, v) => { session.set(String(k), String(v)); }, removeItem: (k) => { session.delete(String(k)); }, clear: () => session.clear(), key: (i) => [...session.keys()][i] ?? null, get length() { return session.size; } };
  try { Object.defineProperty(window, 'localStorage', { configurable: true, get() { return shim; } }); Object.defineProperty(window, 'sessionStorage', { configurable: true, get() { return sshim; } }); } catch (e) { /* de opslag blijft dan zoals ze is: alleen gde-poppetje-v1 wordt door de pagina zelf geschreven */ }
  window.__poppetjeOpslag = { sleutel: KEY, echt: !!real };

  const fail = (msg, e) => { const el = document.getElementById('opstartfout'); if (el) { el.hidden = false; el.textContent = msg + (e ? ' (' + (e && e.message || e) + ')' : ''); } console.error(msg, e); };
  window.__poppetjeFout = fail;
  try {
    const mods = JSON.parse(document.getElementById('gde-mods').textContent);
    const app = JSON.parse(document.getElementById('gde-app').textContent);
    const CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/';
    const imports = { three: CDN + 'build/three.module.js', 'three/addons/': CDN + 'examples/jsm/' };
    const url = (src) => URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    for (const [name, src] of Object.entries(mods)) imports['gde/' + name] = url(src);
    for (const [name, src] of Object.entries(app)) imports['poppetje/' + name] = url(src);
    const map = document.createElement('script');
    map.type = 'importmap';
    map.textContent = JSON.stringify({ imports });
    document.head.appendChild(map);
    import('poppetje/app.js').catch((e) => fail('De pagina kon niet starten. three.js komt van het internet (cdn.jsdelivr.net): controleer je verbinding.', e));
  } catch (e) { fail('De pagina kon niet starten.', e); }
})();
