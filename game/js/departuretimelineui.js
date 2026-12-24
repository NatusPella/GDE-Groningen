// De tijdlijn op het vertrekbord tekenen (#1085, 21-11). Alle regels (volgorde, posities, labels, toon, vorm, schermlezertekst)
// komen uit departuretimeline.js; dit bestand maakt er HTML en DOM van. De HTML-functies zijn puur (mock en test), createTimeline
// houdt de rows per trein vast (sleutel = trein-id), zodat alleen een NIEUWE trein inschuift en alleen een veranderde minuut tikt.
// Beweging: alleen de DS3-klassen (ds-m-rij, ds-m-tik, ds-m-vul, ds-m-stip--live); onder "Beweging beperken" doen die niets.
import { afterFrame, rijenKlaar, staffelNa, calmState } from './dsmicro.js';
import { escapeHtml as esc } from './htmlescape.js';


// Het hoofd van de lijst: het "nu"-punt met de spelkloktijd en de streepjes van de as.
export function nowHtml(m) {
  const ticks = m.axis.map((a) => `<i class="stl-tick" style="left:${(a.pos * 100).toFixed(1)}%"><span>${esc(a.label)}</span></i>`).join('');
  return `<span class="stl-pin stl-shape-now" aria-hidden="true"></span><span class="stl-nowtxt"><b>NU</b> <span class="stl-nowtime">${esc(m.nowLabel)}</span></span><span class="stl-axis" aria-hidden="true">${ticks}</span>`;
}

// De inhoud van één rij. tick: de minuut is net veranderd (de teller krijgt één hartslag).
export function rowHtml(x, { tick = false } = {}) {
  const pip = x.first ? ' ds-m-stip ds-m-stip--live aan' : '';
  const plan = x.shifted || x.cancelled ? `<s class="stl-plan">${esc(x.plan)}</s>` : '';
  const badge = `<i class="stl-chip stl-${x.badge === 'Live' ? 'live' : 'schedule'}">${x.badge}</i>`;
  const plus = x.delayLabel ? `<i class="stl-chip stl-plus${x.high ? ' stl-high' : ''}">${esc(x.delayLabel)}</i>` : '';
  const track = x.trackLabel ? `<span class="stl-track">${esc(x.trackLabel)}</span>` : '<span class="stl-track stl-none"></span>';
  const dist = x.cancelled
    ? '<span class="stl-dist"><span class="stl-min stl-cancelled">Vervalt</span></span>'
    : `<span class="stl-dist"><span class="stl-min ds-m-tik${tick ? ' ds-m-tikt' : ''}">${esc(x.distance)}</span><span class="stl-bar"><i class="stl-fill ds-m-vul" style="--ds-m-p:${Math.max(0.03, x.pos).toFixed(3)}"></i></span></span>`;
  return `<span class="stl-pin stl-shape-${x.shape}${pip}" aria-hidden="true"></span>`
    + `<span class="stl-time"><b class="${x.cancelled ? 'stl-strike' : ''}">${esc(x.shifted ? x.time : x.cancelled ? x.plan : x.time)}</b>${plan && !x.cancelled ? plan : ''}</span>`
    + `<span class="stl-who"><b class="stl-dest">${esc(x.destination)}</b><span class="stl-meta">${x.line ? `<span class="stl-line">${esc(x.line)}</span>` : ''}${badge}${plus}</span></span>`
    + track + dist;
}

// De hele tijdlijn als één string (de mock en tests; het bord zelf patcht per rij).
export function timelineHtml(m) {
  const rows = m.items.map((x, i) => `<li class="stl-row" data-id="${esc(x.id)}" data-tone="${x.tone}" data-status="${x.status}"${x.first ? ' data-first="1"' : ''} style="--ds-m-i:${i}">${rowHtml(x)}</li>`).join('');
  const core = m.empty ? `<p class="stl-empty">${esc(m.emptyText)}</p>` : `<ol class="stl-list" aria-hidden="true"><li class="stl-row stl-now">${nowHtml(m)}</li>${rows}</ol>`;
  return `<div class="stl" data-count="${m.items.length}"><p class="stl-sr">${esc(m.aria)}</p>${core}</div>`;
}


let cssDone = false;
function injectCss(doc) {
  if (cssDone || !doc || !doc.head) return;
    cssDone = true;
}

// Een tijdlijn in `parent` (vóór `before`, optioneel). set(model) patcht: nieuwe treinen schuiven in (gestaffeld, ds-m-rij),
// vertrokken treinen verdwijnen, een veranderde minuut krijgt één hartslag (ds-m-tikt), de rest blijft staan.
export function createTimeline(parent, { doc = (typeof document !== 'undefined' ? document : null), before = null } = {}) {
  injectCss(doc);
  const mk = (tag, cls) => { const e = doc.createElement(tag); if (cls) e.className = cls; return e; };
  const root = mk('div', 'stl');
  const sr = mk('p', 'stl-sr');
  const list = mk('ol', 'stl-list'); list.setAttribute('aria-hidden', 'true');
  const nowEl = mk('li', 'stl-row stl-now');
  const emptyEl = mk('p', 'stl-empty'); emptyEl.hidden = true;
  list.appendChild(nowEl);
  root.appendChild(sr); root.appendChild(list); root.appendChild(emptyEl);
  if (before) parent.insertBefore(root, before); else parent.appendChild(root);
  const rows = new Map(); // id -> { li, core, distance }
  let last = '', nowStr = '';
  return {
    root,
    set(m) {
      if (!m || m.sig === last) return;
      last = m.sig;
      sr.textContent = m.aria;
      emptyEl.hidden = !m.empty; list.hidden = !!m.empty;
      emptyEl.textContent = m.emptyText;
      if (m.empty) { for (const [, r] of rows) list.removeChild(r.li); rows.clear(); return; }
      const h = nowHtml(m);
      if (h !== nowStr) { nowStr = h; nowEl.innerHTML = h; }
      const created = [];
      const ids = new Set(m.items.map((x) => x.id));
      for (const [id, r] of [...rows]) if (!ids.has(id)) { list.removeChild(r.li); rows.delete(id); }
      m.items.forEach((x, i) => {
        const core = rowHtml(x);
        let r = rows.get(x.id);
        if (!r) {
          const li = mk('li', 'stl-row');
          li.setAttribute('data-id', x.id);
          li.style.setProperty('--ds-m-i', String(i));
          r = { li, core: null, distance: x.distance };
          rows.set(x.id, r);
          created.push(r);
        }
        const tick = r.core !== null && r.distance !== x.distance;
        if (core !== r.core) { r.li.innerHTML = tick ? rowHtml(x, { tick: true }) : core; r.core = core; }
        r.distance = x.distance;
        r.li.setAttribute('data-tone', x.tone); r.li.setAttribute('data-status', x.status);
        if (x.first) r.li.setAttribute('data-first', '1'); else r.li.removeAttribute('data-first');
        if (list.children[i + 1] !== r.li) list.insertBefore(r.li, list.children[i + 1] || null);
      });
      if (created.length && !calmState()) {
        const lis = created.map((r) => r.li);
        for (const li of lis) li.classList.add('ds-m-rij');
        afterFrame(lis);
        rijenKlaar(lis, staffelNa(lis.length) + 250);
      }
    },
    destroy() { if (root.parentNode) root.parentNode.removeChild(root); rows.clear(); last = ''; },
  };
}
