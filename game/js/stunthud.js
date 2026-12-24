// H3's stunt evening on screen (stuntavond.js drives it): a short brief at the
// start (one sentence with the goal, one line on what counts; #392), then a score panel under the
// top-right block with a progress bar to the target, the combo with its
// window running out, a "nog X punten" line near the end, and a popup per
// action ("+120 parasol", "reeks x2", "-250 iemand geraakt"). Lives in #hud,
// so it fades with the rest of the HUD during cutscenes.
// #987: onder de score staat de puntenlegenda als regelwidget (parasol, kliko, reclamebord met hun punten),
// zodat zonder zin duidelijk is wat punten oplevert.
import { maakWidget } from './regelwidget.js';
import { INTRO_MAX_S } from './missiestart.js';


const BRIEF_TIME = INTRO_MAX_S;
const MAX_POPS = 5;

let els = null;
let state = null;

function ensure() {
  if (els && els.root.isConnected) return els;
  const root = document.getElementById('hud');
  if (!root) return null;
  if (!document.getElementById('stunt-hud-css')) {
      }
  const panel = document.createElement('div');
  panel.className = 'stunt-hud';
  panel.setAttribute('role', 'status');
  panel.hidden = true;
  panel.innerHTML = '<div class="sh-top"><span class="sh-label">Stuntavond · punten</span><span class="sh-combo" data-on="0"></span></div>' +
    '<div class="sh-score"><span class="sh-num">0</span> <small>/ <span class="sh-target"></span></small></div>' +
    '<div class="sh-bar" role="progressbar" aria-label="Punten naar het doel" aria-valuemin="0" aria-valuemax="100"><i></i></div>' +
    '<div class="sh-cw" aria-hidden="true"><i></i></div><div class="sh-left"></div><div class="sh-legenda"></div>';
  const pops = document.createElement('div');
  pops.className = 'stunt-pops';
  pops.setAttribute('aria-hidden', 'true');
  const brief = document.createElement('div');
  brief.className = 'stunt-brief';
  brief.hidden = true;
  root.append(panel, pops, brief);
  els = {
    root, panel, pops, brief,
    num: panel.querySelector('.sh-num'), target: panel.querySelector('.sh-target'), combo: panel.querySelector('.sh-combo'),
    bar: panel.querySelector('.sh-bar'), fill: panel.querySelector('.sh-bar i'), cw: panel.querySelector('.sh-cw i'), left: panel.querySelector('.sh-left'),
    legenda: maakWidget('stappen', panel.querySelector('.sh-legenda'), { modus: 'legenda', label: 'Punten per ding' }),
  };
  return els;
}

// (older callers still pass a rules list and options; the brief no longer lists them)
export function showStuntHud(target, rules, opts) {
  const e = ensure();
  if (!e) return;
  const lg = opts && Array.isArray(opts.legenda) ? opts.legenda : null;
  if (e.legenda && lg) { e.legenda.inv.stappen = lg; e.legenda.ververs(); }
  state = { target, shown: -1, briefT: BRIEF_TIME, briefUp: false, armed: false };
  e.target.textContent = String(target);
  e.brief.classList.remove('out');
  e.brief.innerHTML = `<h3>Stuntavond: ${target} punten</h3>` +
    `<p>Rij over de Grote Markt en sloop spullen voor de tijd om is.</p>` +
    '<div class="sb-foot">Alles wat je omver rijdt telt. Mensen springen opzij en kosten niets.</div>';
  // M01 (stuntscore.js): een eigen briefing, want 'sloop alles' en 'mensen kosten niets' kloppen daar niet
  const b = opts && opts.brief;
  if (b) e.brief.innerHTML = `<h3>${b.kop}: ${target} punten</h3><p>${b.tekst}</p><div class="sb-foot">${b.voet}</div>`;
  e.panel.hidden = true; // pas zichtbaar als de stunt kan beginnen (armStuntHud, missiestart.js)
}

// missiestart.js: het paneel en de introkaart horen bij de actie. Tot de speler in het voertuig zit (on = false) blijven ze weg.
export function armStuntHud(on) {
  if (!state || !els) return;
  state.armed = !!on;
  els.panel.hidden = !state.armed;
  if (!state.armed) els.brief.hidden = true;
}

export function hideStuntHud() {
  state = null;
  if (!els) return;
  els.panel.hidden = true;
  els.brief.hidden = true;
  els.pops.textContent = '';
}

// s: { score, target, combo, comboLeft (0..1), timeLeft }
export function updateStuntHud(dt, s, paused) {
  if (!state || !els) return;
  const e = els;
  // the brief waits for the intro cutscene to end, then stays a while
  if (!state.armed) return;
  if (!paused) {
    if (!state.briefUp && state.briefT > 0) { state.briefUp = true; e.brief.hidden = false; }
    if (state.briefUp && state.briefT > 0) {
      state.briefT -= dt;
      if (state.briefT <= 0.4 && !e.brief.classList.contains('out')) e.brief.classList.add('out');
      if (state.briefT <= 0) e.brief.hidden = true;
    }
  }
  if (s.score !== state.shown) {
    state.shown = s.score;
    e.num.textContent = String(s.score);
    const pct = Math.min(100, Math.round((s.score / s.target) * 100));
    e.fill.style.width = pct + '%';
    e.bar.setAttribute('aria-valuenow', String(pct));
  }
  const on = s.combo > 1 && s.comboLeft > 0;
  const ct = on ? `reeks x${s.combo}` : 'reeks x1';
  if (e.combo.textContent !== ct) { e.combo.textContent = ct; e.combo.dataset.on = on ? '1' : '0'; }
  e.cw.style.width = on ? `${Math.round(s.comboLeft * 100)}%` : '0';
  const left = Math.max(0, s.target - s.score);
  const tl = Number.isFinite(s.timeLeft) ? Math.ceil(s.timeLeft) : null;
  let text, urgent = false;
  if (!left) text = 'Doel gehaald!';
  else if (left <= s.target * 0.35 || (tl != null && tl <= 30)) { text = `Nog ${left} punten${tl != null ? ` · ${tl}s` : ''}`; urgent = true; }
  else text = 'Sloop spullen, stuur duiven op';
  if (e.left.textContent !== text) e.left.textContent = text;
  e.left.dataset.urgent = urgent ? '1' : '0';
  e.left.dataset.done = left ? '0' : '1';
}

// One popup: kind 'pts' ("+120 parasol"), 'combo' ("reeks x3") or 'bad' ("-250 ...").
export function stuntPopup(text, kind = 'pts') {
  if (!state || !els) return;
  popup(text, kind);
}

// Losse chip buiten de stuntavond ("+€8 Rakelings", #216): zelfde popup, geen stuntpaneel nodig.
export function chipPopup(text, kind = 'pts') {
  if (!ensure()) return;
  popup(text, kind);
}

function popup(text, kind) {
  const d = document.createElement('div');
  d.className = 'stunt-pop' + (kind === 'pts' ? '' : ' ' + kind);
  const m = /^([+-]\d+)(.*)$/.exec(text);
  if (m) { const b = document.createElement('b'); b.textContent = m[1]; d.append(b, m[2]); } else d.textContent = text;
  const n = els.pops.children.length;
  d.style.top = `${Math.min(n, MAX_POPS - 1) * 26}px`;
  els.pops.appendChild(d);
  while (els.pops.children.length > MAX_POPS) els.pops.firstChild.remove();
  setTimeout(() => d.remove(), 1600);
}
