// Pure hulpfuncties van de beeldservice (scripts/beeld/run_scenes.mjs, run.mjs en de workflow beeld.yml); getest door scripts/beeld_test.mjs.

export const SOORTEN = ['wereld', 'menu', 'rijden', 'winkel', 'cutscene', 'benchmark', 'figuren', 'regiescene', 'boot', 'winkelfp', 'voertuig'];
const FORMAAT_RE = /^\d{3,4}x\d{3,4}$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
const isPlek = (p) => p === 'thuis' || p === 'scene' || (p && typeof p === 'object' && (typeof p.landmark === 'string' || (Number.isFinite(p.x) && Number.isFinite(p.y))));
const isVec = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

/** Controleert een scenelijst; geeft een lijst fouten (leeg = goed). */
export function validateScenes(cfg) {
  const fouten = [];
  if (!cfg || cfg.schema !== 1) fouten.push('schema moet 1 zijn');
  if (!cfg || !Array.isArray(cfg.scenes) || !cfg.scenes.length) { fouten.push('geen scenes'); return fouten; }
  if (!/^\d{3,4}x\d{3,4}$/.test(cfg.formaat || '')) fouten.push('formaat moet BxH zijn, bv. 1280x720');
  const q = /(?:^|,)quality:([^,]+)/.exec(cfg.preset || '');
  if (q && !['laag', 'middel', 'hoog'].includes(q[1])) fouten.push('preset: quality moet laag, middel of hoog zijn (niet ' + q[1] + ')');
  const dd = /(?:^|,)drawDistance:([^,]+)/.exec(cfg.preset || '');
  if (dd && !['kort', 'normaal', 'ver', 'heelver'].includes(dd[1])) fouten.push('preset: drawDistance moet kort, normaal, ver of heelver zijn (niet ' + dd[1] + ')');
  const ids = new Set();
  for (const [i, s] of cfg.scenes.entries()) {
    const w = `scene ${i + 1}${s && s.id ? ` (${s.id})` : ''}`;
    if (!s || !ID_RE.test(s.id || '')) { fouten.push(`${w}: id moet a-z, 0-9 en - zijn`); continue; }
    if (ids.has(s.id)) fouten.push(`${w}: dubbel id`);
    ids.add(s.id);
    if (!SOORTEN.includes(s.soort)) fouten.push(`${w}: soort moet een van ${SOORTEN.join(', ')} zijn`);
    if (typeof s.titel !== 'string' || !s.titel) fouten.push(`${w}: titel ontbreekt`);
    if (s.soort !== 'winkel' && s.soort !== 'boot' && s.soort !== 'winkelfp' && !isPlek(s.plek)) fouten.push(`${w}: plek moet 'thuis', {landmark} of {x,y} zijn`);
    if (s.formaat !== undefined && !FORMAAT_RE.test(s.formaat)) fouten.push(`${w}: formaat moet BxH zijn, bv. 1920x1080 of 3840x2160`);
    if (s.quality !== undefined && !['laag', 'middel', 'hoog'].includes(s.quality)) fouten.push(`${w}: quality moet laag, middel of hoog zijn`);
    if (s.zicht !== undefined && !['kort', 'normaal', 'ver', 'heelver'].includes(s.zicht)) fouten.push(`${w}: zicht moet kort, normaal, ver of heelver zijn`);
    if (s.cam !== undefined && !isVec(s.cam)) fouten.push(`${w}: cam moet [dx,dy,dz] zijn`);
    if (s.kijk !== undefined && !isVec(s.kijk)) fouten.push(`${w}: kijk moet [dx,dy,dz] zijn`);
    if (s.soort === 'regiescene' && !/^[A-Za-z0-9][A-Za-z0-9.-]*$/.test(s.regie || '')) fouten.push(`${w}: regiescene heeft een regie (scene-id uit cutpreview) nodig`);
    if (s.soort === 'boot' && (typeof s.model !== 'string' || !Number.isFinite(s.afstand))) fouten.push(`${w}: boot heeft een model en een afstand nodig`);
    if (s.soort === 'menu' && typeof s.tab !== 'string') fouten.push(`${w}: menu heeft een tab nodig`);
    if (s.acties !== undefined && !(Array.isArray(s.acties) && s.acties.every((a) => a && typeof a === 'object' && ['toets', 'wacht', 'klok', 'dag', 'weer', 'instelling', 'eval', 'bezitOpen', 'bezitKoop', 'bezitKaart', 'bezitNaarPerceel', 'fietserOmver', 'klim', 'zit', 'gezicht', 'instap', 'camRel', 'werkplaats', 'bezitVee', 'kudde', 'weide', 'planBinnen', 'planBuiten', 'still', 'bezitKeten', 'bezitScroll', 'bezitPand', 'straatEvent'].some((k) => k in a)))) fouten.push(`${w}: acties moeten {toets|wacht|klok|weer|eval} zijn`);
  }
  return fouten;
}

/** Kiest scenes op id; een lege lijst of 'alles' geeft alles. Een id met een * aan het eind is een voorvoegsel (bv. gebouwen-*, #1529). Onbekende ids of een voorvoegsel zonder treffer zijn een fout (geen stille leegte). */
export function selectScenes(cfg, lijst) {
  const ids = (Array.isArray(lijst) ? lijst : String(lijst || '').split(/[,\s]+/)).map((x) => x.trim()).filter(Boolean);
  if (!ids.length || ids.includes('alles')) return cfg.scenes;
  const bekend = new Set(cfg.scenes.map((s) => s.id));
  const treft = (i, id) => (i.endsWith('*') ? id.startsWith(i.slice(0, -1)) : i === id);
  const onbekend = ids.filter((i) => !cfg.scenes.some((s) => treft(i, s.id)));
  if (onbekend.length) throw new Error(`onbekende scenes: ${onbekend.join(', ')} (bekend: ${[...bekend].join(', ')})`);
  return cfg.scenes.filter((s) => ids.some((i) => treft(i, s.id)));
}

const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** De overzichtspagina: één raster, per scene het beeld (relatieve link) of de fout. `uitslag` = { id: { ok, fout, ms } }, `bestanden` = Set van aanwezige png's. */
export function overviewHtml({ scenes, uitslag = {}, bestanden = new Set(), meta = {} }) {
  const kaart = (s) => {
    const r = uitslag[s.id] || {};
    const heeft = bestanden.has(`${s.id}.png`);
    const staat = heeft && r.ok !== false ? 'ok' : 'fout';
    const body = heeft ? `<a href="${esc(s.id)}.png"><img src="${esc(s.id)}.png" loading="lazy" alt="${esc(s.titel)}"></a>` : '<div class="leeg">geen beeld</div>';
    return `<figure class="${staat}"><h2>${esc(s.id)}</h2>${body}<figcaption>${esc(s.titel)}${r.fout ? `<br><b>fout:</b> ${esc(r.fout)}` : ''}${r.ms ? `<br><small>${Math.round(r.ms / 1000)} s</small>` : ''}</figcaption></figure>`;
  };
  const fouten = scenes.filter((s) => !bestanden.has(`${s.id}.png`) || (uitslag[s.id] && uitslag[s.id].ok === false)).length;
  return `<!doctype html><html lang="nl"><meta charset="utf-8"><title>Beeldservice</title>
<style>body{font:14px system-ui;margin:16px;background:#14161a;color:#e8e8e8}h1{font-size:18px}.raster{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:12px}
figure{margin:0;background:#1d2026;border:2px solid #2c313a;padding:8px}figure.fout{border-color:#c0392b}h2{margin:0 0 6px;font-size:14px}img{width:100%;display:block}.leeg{height:200px;display:grid;place-items:center;background:#000;color:#c0392b}figcaption{margin-top:6px}</style>
<h1>Beeldservice: ${scenes.length} scenes, ${fouten ? `${fouten} met een fout` : 'alles in beeld'}</h1>
<p>${esc(meta.ref || '')} ${esc(meta.commit || '')} ${esc(meta.formaat || '')} ${esc(meta.wereld || '')} ${esc(meta.datum || '')}</p>
<div class="raster">${scenes.map(kaart).join('\n')}</div></html>
`;
}

/** Het commando dat de agent-CLI aan `gh workflow run` geeft. */
export function workflowArgs({ ref, scenes, wereldRun = '', wereldTag = '' }) {
  const a = ['workflow', 'run', 'beeld.yml', '--ref', ref, '-f', `scenes=${scenes || 'alles'}`];
  if (wereldRun) a.push('-f', `wereld_run=${wereldRun}`);
  if (wereldTag) a.push('-f', `wereld_tag=${wereldTag}`);
  return a;
}
