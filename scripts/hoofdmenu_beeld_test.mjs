// Het hoofdmenu in een echte (headless) Chrome: de plek van de kaarten op de formaten, de leesbaarheid van de hints (WCAG AA) en een achtergrond
// die nooit zwart is, ook niet als de luchtfoto of de 3D-wereld er niet (meer) is (29-11, melding eigenaar: de rechterhelft was donkergroen).
//   node scripts/hoofdmenu_beeld_test.mjs [--out=<map>]     (zet GDE_CHROME als Chrome of Edge ergens anders staat; geen Chrome = overgeslagen)
// Het bouwt de echte markup (hoofdmenuHtml) in index.html met de echte stijlbladen; er is geen spel, geen wereld, geen opslag nodig.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const out = path.resolve(arg('out', path.join(os.tmpdir(), 'gde-hoofdmenu-beeld')));
const cands = [process.env.GDE_CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const bin = cands.find((c) => fs.existsSync(c));
if (!bin) { console.log('hoofdmenu_beeld_test: geen Chrome of Edge gevonden, overgeslagen'); process.exit(0); }
fs.mkdirSync(out, { recursive: true });

// WCAG 2.x: relatieve luminantie en contrastverhouding
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

// een kleine PNG-lezer (8 bit, RGB of RGBA, niet verweven): genoeg voor een screenshot van Chrome
function readPng(buf) {
  let pos = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos), type = buf.toString('latin1', pos + 4, pos + 8);
    if (type === 'IHDR') { w = buf.readUInt32BE(pos + 8); h = buf.readUInt32BE(pos + 12); ct = buf[pos + 17]; }
    if (type === 'IDAT') idat.push(buf.subarray(pos + 8, pos + 8 + len));
    pos += 12 + len;
  }
  const bpp = ct === 6 ? 4 : 3, stride = w * bpp, raw = zlib.inflateSync(Buffer.concat(idat)), px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x], a = x >= bpp ? px[y * stride + x - bpp] : 0, b = y ? px[(y - 1) * stride + x] : 0, c = x >= bpp && y ? px[(y - 1) * stride + x - bpp] : 0;
      let p = 0;
      if (f === 1) p = a; else if (f === 2) p = b; else if (f === 3) p = (a + b) >> 1;
      else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[y * stride + x] = (v + p) & 255;
    }
  }
  return { w, h, bpp, px };
}
// gemiddelde luminantie (0 tot 1) van een rechthoek, delen van het beeld in 0..1
function meanLuma(png, x0, y0, x1, y1) {
  let sum = 0, n = 0;
  for (let y = Math.floor(y0 * png.h); y < Math.floor(y1 * png.h); y += 3) for (let x = Math.floor(x0 * png.w); x < Math.floor(x1 * png.w); x += 3) {
    const i = (y * png.w + x) * png.bpp; sum += luminance([png.px[i], png.px[i + 1], png.px[i + 2]]); n++;
  }
  return sum / n;
}

const base = pathToFileURL(path.join(root, 'game') + path.sep).href;
// zonder main.js: alleen de stijlbladen en de markup tellen, het spel zelf hoeft niet te booten (dat scheelt per beeld ruim 10 s)
const html = fs.readFileSync(path.join(root, 'game', 'index.html'), 'utf8').replace('<script type="module" src="js/boot.js"></script>', '');
const { hoofdmenuHtml } = await import(pathToFileURL(path.join(root, 'game', 'js', 'launchchoiceui.js')).href);
const { menuItems } = await import(pathToFileURL(path.join(root, 'game', 'js', 'hoofdmenu.js')).href);
const { versionLabel } = await import(pathToFileURL(path.join(root, 'game', 'js', 'menumodels.js')).href);

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

// toestand: 'foto' = de luchtfoto (het begin); 'fallback' = foto niet te laden (trage of mislukte webbouw); 'wereld' = de levende stad
// (hier een stand-in: de hm-3d-klaar-klasse met een heldere vlakte achter de pagina, want de WebGL-wereld hoort bij Electron-runs)
const VOOR = arg('voor', '');
function run({ naam, w, h, dpr = 1, staat = 'foto', css: cssFile = '', items = menuItems({ heeftSave: false, desktop: false, aantal: 0 }) }) {
  let css = fs.readFileSync(cssFile || path.join(root, 'game', 'js', 'ds-spel.css'), 'utf8');
  css = css.split("url('../img/").join(`url('${base}img/`); // het stijlblad staat hier inline: de relatieve paden worden absoluut
  if (staat === 'fallback') css = css.split('luchtfoto.jpg').join('bestaat-niet.jpg');
  const markup = hoofdmenuHtml({ items, summary: null, thumb: '', versie: versionLabel('0.66.0', true) });
  const page = html.replace('<head>', `<head><base href="${base}">`).replace('</body>', `<style>${css}</style><script>
const el = document.createElement('div'); el.id = 'online-start'; el.className = 'os-overlay sp-hm'; el.innerHTML = ${JSON.stringify(markup)}; document.body.appendChild(el);
document.getElementById('loading') && (document.getElementById('loading').style.display = 'none');
setTimeout(() => {
  const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; };
  const kleur = (e) => { const c = getComputedStyle(e).color.match(/[\\d.]+/g).map(Number); return c.slice(0, 3); };
  const menu = r('.sp-menu'); const hints = document.querySelector('.sp-menu__hints .hints'); const voet = document.querySelector('.sp-menu__voet span:last-child');
  // de eigen grond onder een regel: de eerste voorouder met een dekkende kleur (versie 2: hints en voetregel hebben elk een papieren kaartje)
  const grond = (e) => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor.match(/[\\d.]+/g).map(Number); if (c.length < 4 || c[3] > 0.5) return c.slice(0, 3); } return [0, 0, 0]; };
  const bg = grond(hints), voetBg = grond(voet);
  const bovenkant = Math.min(...[...document.querySelectorAll('.sp-doorgaan, .sp-keuze')].map((e) => e.getBoundingClientRect().top));
  const buiten = [...document.querySelectorAll('.sp-menu button, .sp-menu__hints, .sp-menu__voet')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.left < 0 || b.top < 0 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1); }).length;
  document.title = 'M=' + JSON.stringify({ iw: innerWidth, ih: innerHeight, menu: menu && { x: menu.x, y: menu.y, w: menu.width, h: menu.height }, hintPx: parseFloat(getComputedStyle(hints).fontSize), hintCol: kleur(hints), voetPx: parseFloat(getComputedStyle(voet).fontSize), voetCol: kleur(voet), bg, voetBg, bovenkant, buiten });
}, 1500);
</script></body>`);
  const file = path.join(out, naam + '.html'); fs.writeFileSync(file, page);
  const png = path.join(out, naam + '.png');
  const prof = path.join(os.tmpdir(), 'gde-hoofdmenu-prof-' + process.pid);
  const args = ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--no-first-run', '--user-data-dir=' + prof, `--window-size=${w},${h}`, `--force-device-scale-factor=${dpr}`,
    '--virtual-time-budget=3500', '--screenshot=' + png, '--dump-dom', pathToFileURL(file).href];
  const r = spawnSync(bin, args, { encoding: 'utf8', timeout: 90000, maxBuffer: 64 << 20 });
  try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { /* Chrome geeft het profiel een moment later vrij; het ligt in tmp */ }
  const m = /<title>M=(\{.*?\})<\/title>/.exec(r.stdout || '');
  const meta = m ? JSON.parse(m[1].replace(/&quot;/g, '"')) : null;
  return { meta, png: fs.existsSync(png) ? readPng(fs.readFileSync(png)) : null, pad: png };
}

if (VOOR) { // alleen beelden maken van het oude stijlblad (git show origin/main:game/js/ds-spel.css > bestand), geen controles
  for (const [naam, w, h, staat] of [['voor-1920-foto-mist', 1920, 1080, 'fallback'], ['voor-1920', 1920, 1080, 'foto'], ['voor-1280', 1280, 720, 'foto'], ['voor-telefoon', 390, 844, 'foto']]) console.log(run({ naam, w, h, staat, css: path.resolve(VOOR) }).pad);
  process.exit(0);
}
const formaten = [
  { naam: 'desktop-1920', w: 1920, h: 1080 },
  { naam: 'desktop-1920-dpr2', w: 1920, h: 1080, dpr: 2 },
  { naam: 'laptop-1280', w: 1280, h: 720 },
  { naam: 'laptop-1280-dpr2', w: 1280, h: 720, dpr: 2 },
];
for (const f of formaten) {
  const r = run(f);
  ok(!!r.meta && !!r.png, `${f.naam}: de pagina rendert (${r.pad})`);
  if (!r.meta || !r.png) continue;
  // UI versie 2 (ADR 0096): geen paneel links meer, maar een rij kaarten onderin; de stad houdt de bovenkant van het beeld
  ok(r.meta.bovenkant / r.meta.ih >= 0.4, `${f.naam}: de kaarten beginnen op ${(r.meta.bovenkant / r.meta.ih * 100).toFixed(0)}% van de hoogte (de stad blijft erboven in beeld, minstens 40%)`);
  ok(r.meta.buiten === 0, `${f.naam}: geen knop of regel buiten beeld (${r.meta.buiten})`);
  const cH = contrast(r.meta.hintCol, r.meta.bg), cV = contrast(r.meta.voetCol, r.meta.voetBg);
  ok(cH >= 4.5, `${f.naam}: de hints hebben contrast ${cH.toFixed(1)}:1 (AA: 4,5)`);
  ok(cV >= 4.5, `${f.naam}: de voetregel heeft contrast ${cV.toFixed(1)}:1 (AA: 4,5)`);
  ok(r.meta.hintPx >= 18 && r.meta.voetPx >= 14, `${f.naam}: hints ${r.meta.hintPx} px, voetregel ${r.meta.voetPx} px`);
  const rechts = meanLuma(r.png, 0.55, 0.05, 0.98, 0.95);
  ok(rechts > 0.04, `${f.naam}: de rechterhelft (de wereld) is niet zwart: luminantie ${rechts.toFixed(3)} (boven 0,04)`);
}
// de foto ontbreekt: de warme lucht en het silhouet zijn er, geen donkergroen vlak
{
  const r = run({ naam: 'fallback-1920', w: 1920, h: 1080, staat: 'fallback' });
  ok(!!r.png, 'zonder luchtfoto rendert de pagina');
  if (r.png) {
    const boven = meanLuma(r.png, 0.55, 0.05, 0.98, 0.5);
    ok(boven > 0.15, `zonder luchtfoto is de lucht rechts licht genoeg: luminantie ${boven.toFixed(3)} (boven 0,15)`);
    ok(meanLuma(r.png, 0.55, 0.05, 0.98, 0.95) > 0.1, 'zonder luchtfoto is de hele rechterhelft niet zwart');
  }
}
// een telefoon in portret: het paneel vult de breedte en staat niet buiten beeld
{
  const r = run({ naam: 'telefoon-390', w: 390, h: 844 });
  ok(!!r.meta, 'telefoon: de pagina rendert');
  if (r.meta) ok(r.meta.menu.w >= r.meta.iw * 0.85 && r.meta.menu.x >= 0 && r.meta.menu.x + r.meta.menu.w <= r.meta.iw, `telefoon: het paneel (${Math.round(r.meta.menu.w)} px) past in ${r.meta.iw} px breed`);
  if (r.meta) ok(r.meta.menu.y >= r.meta.ih * 0.15 && r.meta.menu.h <= r.meta.ih * 0.75, `telefoon: het paneel zit onderaan en is ${(r.meta.menu.h / r.meta.ih * 100).toFixed(0)}% van de hoogte (de stad blijft erboven in beeld)`);
}
// een telefoon op de echte afmetingen (390x844 staand, 844x390 liggend, #1425): Chrome heeft een minimale vensterbreedte van 500, dus de pagina staat in
// een iframe van precies die maat (de mediaquery's gelden voor het iframe). Gemeten: niets buiten beeld, geen horizontale scroll, de omschrijving onder
// Nieuw spel wordt niet afgeknipt, elke knop is minstens 44 px, en bij aanraakbediening (pointer: coarse) verdwijnen het ENTER-plaatje en de pijltjeshint.
function runFrame({ naam, w, h, coarse = false }) {
  let css = fs.readFileSync(path.join(root, 'game', 'js', 'ds-spel.css'), 'utf8');
  css = css.split("url('../img/").join(`url('${base}img/`);
  const items = menuItems({ heeftSave: false, desktop: false, aantal: 0 });
  const markup = hoofdmenuHtml({ items, summary: null, thumb: '', versie: versionLabel('0.66.0', true) });
  const binnen = html.replace('<head>', `<head><base href="${base}">`).replace('</body>', `<style>${css}</style><script>
const el = document.createElement('div'); el.id = 'online-start'; el.className = 'os-overlay sp-hm'; el.innerHTML = ${JSON.stringify(markup)}; document.body.appendChild(el);
document.getElementById('loading') && (document.getElementById('loading').style.display = 'none');
setTimeout(() => {
  const r = (e) => { const x = e.getBoundingClientRect(); return { x: x.x, y: x.y, r: x.right, b: x.bottom, w: x.width, h: x.height }; };
  const menu = document.querySelector('.sp-menu');
  const knoppen = [...document.querySelectorAll('.sp-menu button')].filter((b) => b.offsetParent).map((b) => ({ t: (b.textContent || '').trim().slice(0, 20), ...r(b) }));
  const regel = document.querySelector('.sp-doorgaan__regel');
  const held = document.querySelector('.sp-doorgaan');
  const vis = (s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none'; };
  parent.document.title = 'M=' + JSON.stringify({ iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth, menu: r(menu), knoppen, regel: regel && { ...r(regel), sh: regel.scrollHeight, ch: regel.clientHeight }, held: held && r(held),
    enter: vis('.sp-doorgaan__kop .ds-z-knop__toets'), hints: vis('.sp-menu__hints'), coarse: matchMedia('(pointer: coarse)').matches });
}, 1500);
</script></body>`);
  const fileIn = path.join(out, naam + '-binnen.html'); fs.writeFileSync(fileIn, binnen);
  const buiten = `<!doctype html><body style="margin:0"><iframe src="${pathToFileURL(fileIn).href}" width="${w}" height="${h}" style="border:0"></iframe></body>`;
  const file = path.join(out, naam + '.html'); fs.writeFileSync(file, buiten);
  const png = path.join(out, naam + '.png');
  const prof = path.join(os.tmpdir(), 'gde-hoofdmenu-prof-' + process.pid);
  const args = ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--no-first-run', '--user-data-dir=' + prof, `--window-size=${Math.max(w, 500) + 20},${h + 20}`,
    '--virtual-time-budget=3500', '--screenshot=' + png, '--dump-dom', ...(coarse ? ['--blink-settings=primaryPointerType=2,availablePointerTypes=2'] : []), pathToFileURL(file).href];
  const res = spawnSync(bin, args, { encoding: 'utf8', timeout: 90000, maxBuffer: 64 << 20 });
  try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { /* het profiel ligt in tmp */ }
  const m = /<title>M=(\{.*?\})<\/title>/.exec(res.stdout || '');
  return m ? JSON.parse(m[1].replace(/&quot;/g, '"')) : null;
}
for (const [naam, w, h] of [['tel-staand-390x844', 390, 844], ['tel-liggend-844x390', 844, 390]]) {
  const m = runFrame({ naam, w, h, coarse: true });
  ok(!!m, `${naam}: de pagina rendert`);
  if (!m) continue;
  ok(m.iw === w && m.ih === h, `${naam}: het venster is ${m.iw}x${m.ih}`);
  ok(m.sw <= m.iw, `${naam}: geen horizontale scroll (${m.sw} px in ${m.iw})`);
  ok(m.menu.x >= 0 && m.menu.r <= m.iw && m.menu.y >= 0 && m.menu.b <= m.ih, `${naam}: de kaart (${Math.round(m.menu.x)}..${Math.round(m.menu.r)}) ligt binnen het scherm`);
  ok(m.knoppen.length >= 4 && m.knoppen.every((k) => k.x >= 0 && k.r <= m.iw), `${naam}: alle ${m.knoppen.length} knoppen liggen binnen de breedte`);
  ok(m.knoppen.every((k) => k.h >= 43.5), `${naam}: elke knop is minstens 44 px hoog (te laag: ${m.knoppen.filter((k) => k.h < 43.5).map((k) => k.t + " " + Math.round(k.h)).join(", ") || "geen"})`);
  ok(!!m.regel && m.regel.sh <= m.regel.ch + 1, `${naam}: de omschrijving onder Nieuw spel wordt niet afgeknipt (${m.regel && m.regel.sh} van ${m.regel && m.regel.ch} px)`);
  ok(!!m.regel && !!m.held && m.regel.b <= m.held.b + 1, `${naam}: de omschrijving ligt binnen de knop Nieuw spel`);
  if (m.coarse) ok(!m.enter && !m.hints, `${naam}: bij aanraakbediening geen ENTER-plaatje en geen pijltjeshint`);
  else console.log('      (pointer: coarse is in deze Chrome niet na te bootsen: de aanrakingsregel is niet gemeten)');
}
console.log(fails ? `${fails} mislukt` : 'hoofdmenu_beeld_test: alles ok');
process.exit(fails ? 1 : 0);
