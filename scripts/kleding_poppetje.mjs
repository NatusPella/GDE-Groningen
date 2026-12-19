// Bouwt docs/kleding-poppetje.html (#1151): de poppetjesmaker. Eén zelfstandig bestand dat door dubbelklik in Chrome of Edge werkt: de ECHTE spelmodules (kleding, modulaire
// mens, animatietoestanden, voertuigen) staan er woordelijk in als tekst en draaien in de pagina; de rigs (skelet, gewichten, clips) staan erin als data. Alleen three.js komt van
// de CDN (zoals de andere galerijen). Deterministisch: dezelfde code geeft hetzelfde bestand. Zie docs/KLEDING-POPPETJE.md en scripts/kleding_poppetje_test.mjs.
//   node scripts/kleding_poppetje.mjs          schrijft docs/kleding-poppetje.html
//   node scripts/kleding_poppetje.mjs --check  controleert dat het bestand bij de code past (exit 1 zo niet)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectModules } from './lib/poppetje_modules.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'kleding-poppetje.html');
const LIB = path.join(ROOT, 'scripts', 'lib');
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
// de eigen modules van de pagina importeren elkaar met een relatief pad (zodat de test ze in node kan laden); in de pagina heten ze poppetje/<naam>
const APP_NAMES = { './poppetje_code.mjs': 'poppetje/code.js', './poppetje_anim.mjs': 'poppetje/anim.js', './poppetje_voertuig.mjs': 'poppetje/voertuig.js', './poppetje_build.mjs': 'poppetje/build.js' };
const appSource = (file) => { let s = read(file); for (const [a, b] of Object.entries(APP_NAMES)) s = s.split("'" + a + "'").join("'" + b + "'"); return s; };
const jsonScript = (id, data) => `<script type="application/json" id="${id}">${JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')}</script>`;

// de ingangen: de modulaire mens met de kleding, de catalogus, de beloningen en (lazy geladen, later) de voertuigen
export const ENTRIES = ['modularpeople.js', 'clothing.js', 'collectrewards.js', 'outfitdetail.js', 'models3d_people.js', 'footballpose.js', 'footballpose3d.js', 'seating3d.js', 'vehicledoors3d.js', 'models3d_vehicles.js', 'instapketen.js', 'shopdata.js', 'garagepics.js', 'vehicleregister.js', 'propregister.js', 'swimcam.js', 'leeftijd.js', 'leeftijdkleding.js'];

const CSS = `*{box-sizing:border-box}html,body{height:100%}body{margin:0;font:14px/1.4 system-ui,sans-serif;background:#22262c;color:#e8e6e0;display:grid;grid-template-columns:400px 1fr;grid-template-rows:auto 1fr auto;grid-template-areas:"head head" "side stage" "side time";height:100vh;overflow:hidden}
header{grid-area:head;padding:6px 14px;background:#1a1d22;display:flex;gap:12px;align-items:center;flex-wrap:wrap}h1{font-size:16px;margin:0}header .voorbeeld{font-size:12px;color:#e0c06a}small,.klein{font-size:11px;color:#9aa}
aside{grid-area:side;display:flex;flex-direction:column;min-height:0;background:#2c3138;border-right:1px solid #1a1d22}#tabs{display:flex;gap:2px;padding:6px 6px 0}#tabs button{flex:1;padding:7px 4px;border:0;border-radius:6px 6px 0 0;background:#323841;color:#cfd2d6;cursor:pointer}#tabs button.on{background:#3d6f55;color:#fff}
#panel{flex:1;overflow:auto;padding:10px 12px 40px}main{grid-area:stage;position:relative;min-height:0}#stagebox{position:absolute;inset:0}#c{width:100%;height:100%;display:block}
.bar{position:absolute;left:8px;top:8px;display:flex;gap:6px;flex-wrap:wrap}.bar button{padding:5px 9px;border:0;border-radius:6px;background:#323841cc;color:#e8e6e0;cursor:pointer}.bar button:hover{background:#3d6f55}
#sheet{position:absolute;inset:0;background:#1d2126ee;overflow:auto;padding:10px;z-index:5}#sheet[hidden]{display:none}.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.tile{background:#262b31;border-radius:8px;padding:4px;text-align:center;font-size:12px}.tile canvas{width:100%;display:block;border-radius:6px}.tile button{margin-top:3px}#sheet button,.bar select{padding:5px 9px;border:0;border-radius:6px;background:#323841;color:#e8e6e0;cursor:pointer}
#status{position:absolute;right:10px;bottom:6px;font-size:11px;color:#9aa;pointer-events:none}#codebar{position:absolute;left:10px;bottom:6px;font:11px ui-monospace,monospace;color:#7d8791;pointer-events:none}
#time{grid-area:time;background:#1a1d22;padding:6px 12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}#time button,#time select{padding:5px 10px;border:0;border-radius:6px;background:#323841;color:#e8e6e0;cursor:pointer}#t-scrub{flex:1;min-width:160px}#t-name{font-weight:600;min-width:200px}#t-time{font:12px ui-monospace,monospace;color:#9aa;min-width:110px}
.row{display:grid;grid-template-columns:96px 1fr;gap:6px;align-items:center;margin:0 0 7px}.row>label{color:#aeb4ba;font-size:13px}.ctl{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.seg{display:flex;flex-wrap:wrap;gap:3px}.seg button,.btns button,.chip,.slot select,select,input[type=search],input[type=text],input[type=number],textarea{background:#323841;color:#e8e6e0;border:1px solid #3d444e;border-radius:6px;padding:5px 8px;font:inherit;font-size:13px}
.seg button,.btns button,.chip{cursor:pointer}.seg button.on,.chip.on{background:#3d6f55;border-color:#4d8a69}.seg button:hover,.btns button:hover,.chip:hover{background:#3d6f55}
.sw{display:flex;flex-wrap:wrap;gap:3px}.swatch{width:22px;height:22px;border-radius:5px;border:2px solid #1a1d22;cursor:pointer;padding:0}.swatch.on{border-color:#fff}
h3{font-size:14px;margin:14px 0 6px;color:#cfd8dc}h4{font-size:12px;margin:8px 0 3px;color:#9aa}.btns{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:0 0 8px}.btns input[type=search]{flex:1}
.slot{background:#262b31;border-radius:8px;padding:7px 8px;margin:0 0 7px;display:grid;gap:4px}.slotname{font-size:12px;color:#9aa}.slot select{width:100%}
.chips{display:flex;flex-wrap:wrap;gap:4px}.chip{font-size:12px;padding:3px 8px}.start{margin:6px 0 10px;background:#262b31;border-radius:8px;padding:6px 8px}.start summary{cursor:pointer}
.anim{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;text-align:left;margin:0 0 3px;padding:6px 8px;border:0;border-radius:6px;background:#323841;color:#e8e6e0;cursor:pointer}.anim.on{background:#3d6f55}.anim:hover{background:#44505c}
.noot{background:#1e2227;border-radius:6px;padding:6px 8px;font-size:12px;color:#aeb4ba}.nietin{margin-top:12px;font-size:12px;color:#aeb4ba}.nietin ul{padding-left:18px;margin:4px 0}
.fb{display:flex;gap:4px;flex-wrap:wrap}.fb input{flex:1;min-width:90px;padding:3px 6px;font-size:12px}.fbb{padding:2px 7px;border:0;border-radius:5px;background:#3a4049;color:#e8e6e0;cursor:pointer;font-size:12px}.fbb.goed.on{background:#3d8f5a}.fbb.aanpassen.on{background:#b88a2a}.fbb.weg.on{background:#a94a3f}
textarea{width:100%;font:12px ui-monospace,monospace}.favs{display:grid;gap:3px;margin-top:6px}.fav{display:flex;gap:3px}.fav button:first-child{flex:1;text-align:left;padding:5px 8px;border:0;border-radius:6px;background:#323841;color:#e8e6e0;cursor:pointer}.fav .x{border:0;border-radius:6px;background:#4a3a3a;color:#e8e6e0;cursor:pointer}
@media(max-width:900px){body{grid-template-columns:1fr;grid-template-rows:auto 46vh minmax(0,1fr) auto;grid-template-areas:"head" "stage" "side" "time"}aside{border-right:0}.row{grid-template-columns:84px 1fr}}
#toast{position:fixed;left:50%;bottom:70px;transform:translateX(-50%);background:#3d6f55;color:#fff;padding:7px 14px;border-radius:8px;opacity:0;transition:opacity .2s;pointer-events:none}#toast.on{opacity:1}
#opstart,#opstartfout{position:fixed;inset:60px 0 auto 0;text-align:center;padding:20px;color:#cfd8dc}#opstartfout{color:#ff9a8a;background:#2c2024}`;

const BODY = `<header><h1>Poppetjesmaker: alle kleding en animaties van het spel</h1>
<span class="voorbeeld">Dit is een voorbeeld: het spel toont licht, schaduw en pasvorm iets anders. Niets hiervan is in het spel zelf bekeken.</span>
<small>Gegenereerd door scripts/kleding_poppetje.mjs. Sleep om te draaien, scroll om te zoomen. De Stadjers is een verzonnen club. Opslag alleen onder gde-poppetje-v1.</small></header>
<aside><div id="tabs"></div><div id="panel"></div></aside>
<main><div id="stagebox"><canvas id="c"></canvas></div>
<div class="bar" id="bar"></div>
<div id="sheet" hidden></div><div id="codebar"></div><div id="status"></div></main>
<div id="time"><b id="t-name"></b><button id="t-back" title="een beeld terug">&#9664;|</button><button id="t-play">Pauze</button><button id="t-fwd" title="een beeld verder">|&#9654;</button>
<input type="range" id="t-scrub" min="0" max="1" step="0.01" value="0"><span id="t-time"></span>
<select id="t-speed" title="snelheid"><option value="0.25">0,25x</option><option value="0.5">0,5x</option><option value="1" selected>1x</option><option value="1.5">1,5x</option><option value="2">2x</option></select>
<label><input type="checkbox" id="t-loop" checked> herhalen</label><label><input type="checkbox" id="t-mirror"> spiegel</label><label><input type="checkbox" id="t-follow" checked> camera volgt</label></div>
<div id="toast"></div><div id="opstart">De spelcode wordt geladen...</div><div id="opstartfout" hidden></div>`;

export function poppetjeHtml() {
  const mods = collectModules(ENTRIES);
  const rigs = {};
  for (const r of ['man', 'vrouw']) {
    rigs[r] = { json: JSON.parse(read(path.join(ROOT, 'game', 'models', 'mensen', `${r}.json`))), bin: fs.readFileSync(path.join(ROOT, 'game', 'models', 'mensen', `${r}.bin`)).toString('base64') };
  }
  const app = { 'app.js': appSource(path.join(LIB, 'poppetje_app.js')), 'anim.js': appSource(path.join(LIB, 'poppetje_anim.mjs')), 'voertuig.js': appSource(path.join(LIB, 'poppetje_voertuig.mjs')), 'code.js': appSource(path.join(LIB, 'poppetje_code.mjs')), 'build.js': appSource(path.join(LIB, 'poppetje_build.mjs')) };
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>Poppetjesmaker: kleding en animaties</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>${CSS}</style></head><body>
${BODY}
${jsonScript('gde-mods', mods)}
${jsonScript('gde-app', app)}
${jsonScript('gde-rig', rigs)}
<script>${read(path.join(LIB, 'poppetje_boot.js'))}</script></body></html>
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const html = poppetjeHtml();
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(OUT) ? read(OUT) : '';
    if (cur !== html) { console.log('docs/kleding-poppetje.html klopt niet meer: draai node scripts/kleding_poppetje.mjs'); process.exit(1); }
    console.log('kleding-poppetje: actueel');
  } else { fs.writeFileSync(OUT, html); console.log(`geschreven: docs/kleding-poppetje.html (${(html.length / 1e6).toFixed(2)} MB)`); }
}

// --docs: de bron-tabellen voor docs/KLEDING-POPPETJE.md (animaties van de pagina en wat het spel kent tegenover wat de pagina toont), als markdown. Zonder verdere optie op stdout;
// met --write-docs staan ze tussen de markeringen in het document zelf (de test keurt dat ze er staan en kloppen).
export async function docTables() {
  const ANIM = await import('./lib/poppetje_anim.mjs');
  const A = await import('../game/js/animstate.js');
  const FB = await import('../game/js/footballpose.js');
  const clips = JSON.parse(read(path.join(ROOT, 'game', 'models', 'mensen', 'man.json'))).clips.map((c) => c.name);
  const lines = ['### Animaties in de pagina', '', '| Animatie | Id | Categorie | Bron in de code |', '|---|---|---|---|'];
  for (const e of ANIM.ANIMS) lines.push(`| ${e.nl} | \`${e.id}\` | ${e.cat} | ${e.bron} |`);
  lines.push('| Instappen in het gekozen voertuig | `voertuig-in` | Instappen en uitstappen | seating3d.js trackSeat en drawTransition, vehicledoors3d.js syncVehicleDoors, instapketen.js |');
  lines.push('| Uitstappen uit het gekozen voertuig | `voertuig-uit` | Instappen en uitstappen | idem, kind exit |');
  lines.push('| Zitten en rijden in het gekozen voertuig | `voertuig-zit` | Rijden | seating3d.js placeSeated, modularpeople.js seatModular |');
  lines.push('', '### Wat het spel kent en of de pagina het toont', '', '| Bron in het spel | In de pagina | Animatie |', '|---|---|---|');
  for (const c of clips) { const e = ANIM.ANIMS.find((x) => x.clip === c || x.bron.includes(c)); lines.push(`| rig-clip \`${c}\` | ${e ? (e.unused ? 'ja (het spel gebruikt hem niet)' : 'ja') : 'nee'} | ${e ? '`' + e.id + '`' : ''} |`); }
  for (const s of A.STATE_IDS) { const id = ANIM.STATE_DEKKING[s]; lines.push(`| toestand \`${s}\` (animstate.js) | ${id ? 'ja' : 'nee (regie van een filmpje)'} | ${id ? '`' + id + '`' : ''} |`); }
  for (const u of A.UPPER.filter((x) => x !== 'none')) { const e = ANIM.ANIMS.find((x) => x.upper === u || (u === 'aim' && x.attack === 'aim')); lines.push(`| bovenlijflaag \`${u}\` | ${e ? 'ja' : 'nee'} | ${e ? '`' + e.id + '`' : ''} |`); }
  for (const s of FB.STATES) { const e = ANIM.ANIMS.find((x) => x.fstate === s); lines.push(`| voetbaltoestand \`${s}\` (footballpose.js) | ${e ? 'ja' : 'nee'} | ${e ? '`' + e.id + '`' : ''} |`); }
  for (const e of ANIM.ANIMS.filter((x) => x.kind === 'pose')) lines.push(`| houding \`${e.pose}\` (models3d_people.js modularPoseArms) | ja | \`${e.id}\` |`);
  return lines.join('\n');
}
const DOC = path.join(ROOT, 'docs', 'KLEDING-POPPETJE.md');
export const DOC_BEGIN = '<!-- begin:tabellen -->', DOC_END = '<!-- end:tabellen -->';
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url)) && (process.argv.includes('--docs') || process.argv.includes('--write-docs'))) {
  const tables = await docTables();
  if (process.argv.includes('--write-docs')) {
    const cur = read(DOC), a = cur.indexOf(DOC_BEGIN), b = cur.indexOf(DOC_END);
    if (a < 0 || b < 0) throw new Error('markeringen ontbreken in docs/KLEDING-POPPETJE.md');
    fs.writeFileSync(DOC, cur.slice(0, a + DOC_BEGIN.length) + '\n\n' + tables + '\n\n' + cur.slice(b));
    console.log('docs/KLEDING-POPPETJE.md bijgewerkt');
  } else console.log(tables);
}
