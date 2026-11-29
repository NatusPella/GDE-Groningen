// De score-overlay van het voetbal (29-11): een rij doelpuntenmakers met minuten onder het bord en een korte banner "Doelpunt!" bij een doelpunt. De opmaak (goalMinute, scorerLines, bannerText)
// is puur en getest (scripts/footballhud_test.mjs); createGoalHud tekent het in de HUD-stijl van het ontwerpsysteem (alleen var(--ds-...) in ds-voetbal.css, geen hex) en doet niets
// zonder document. Bij verminderde beweging blijft de banner staan zonder animatie (CSS media). Alles Nederlands: "Doelpunt!", "Tegendoelpunt", "Eigen doelpunt".
// Samen spelen: elke machine bouwt de lijst uit de doelpunt-evenementen die hij zelf ziet (host: de sim; gast: de EXTRA-berichten, voetbalpresentatie.js guestEvents).

// De wedstrijdminuut (1..90) uit de klok van de sim: elke helft telt voor 45 minuten, ongeacht hoe lang hij echt duurt.
export function goalMinute(sim) {
  const dh = sim.duurHelft || 1, gespeeld = (Math.max(1, sim.helft || 1) - 1) * dh + Math.max(0, dh - Math.max(0, sim.klok || 0));
  return Math.max(1, Math.min(90, Math.round(gespeeld / (2 * dh) * 90)));
}
export const MAX_ROWS = 12;
export function makeGoalLog() { return { rows: [] }; }
// e: het goal-evenement ({ team, speler, eigen }); naam: wie scoorde (uit de sim). Geeft de rij.
export function addGoal(log, sim, e) {
  const sp = e.speler >= 0 && sim.spelers[e.speler] ? sim.spelers[e.speler] : null;
  const row = { team: e.team, naam: e.eigen || !sp ? '' : sp.naam, eigen: !!e.eigen || !sp, minuut: goalMinute(sim), stand: sim.score.slice() };
  log.rows.push(row);
  if (log.rows.length > MAX_ROWS) log.rows.shift();
  return row;
}
// Per team een regel: "Tammo 12', 40' · Hinderk 63'" (eigen doelpunten als "eigen doelpunt 27'").
export function scorerLines(log, team) {
  const per = new Map();
  for (const r of log.rows) if (r.team === team) { const k = r.eigen ? 'eigen doelpunt' : r.naam; per.set(k, (per.get(k) || []).concat(`${r.minuut}'`)); }
  return [...per].map(([naam, min]) => `${naam} ${min.join(', ')}`).join(' · ');
}
export function bannerText(row, mijnTeam) {
  const mijn = row.team === mijnTeam;
  return { kop: mijn ? 'Doelpunt!' : 'Tegendoelpunt', sub: row.eigen ? `Eigen doelpunt, ${row.minuut}'` : `${row.naam} ${row.minuut}'`, stand: `${row.stand[0]} - ${row.stand[1]}`, mijn };
}

export function createGoalHud(parent = (typeof document !== 'undefined' ? (document.getElementById('hud') || document.body) : null)) {
  if (!parent || typeof document === 'undefined') return { show() {}, update() {}, dispose() {} };
  const lijst = document.createElement('div'); lijst.className = 'vb-doelpunten'; lijst.setAttribute('aria-live', 'polite');
  const banner = document.createElement('div'); banner.className = 'vb-goal'; banner.setAttribute('aria-live', 'assertive');
  parent.appendChild(lijst); parent.appendChild(banner);
  let timer = 0;
  return {
    show(row, mijnTeam) {
      const b = bannerText(row, mijnTeam);
      banner.className = `vb-goal ${b.mijn ? 'vb-goal--eigen' : 'vb-goal--tegen'}`;
      banner.innerHTML = '';
      for (const [cls, tekst] of [['vb-goal__kop', b.kop], ['vb-goal__sub', b.sub], ['vb-goal__stand', b.stand]]) { const el = document.createElement('div'); el.className = cls; el.textContent = tekst; banner.appendChild(el); }
      void banner.offsetWidth; banner.classList.add('vb-goal--aan');
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => banner.classList.remove('vb-goal--aan'), 3200);
    },
    update(log, namen, mijnTeam) {
      const a = scorerLines(log, 0), b = scorerLines(log, 1);
      lijst.textContent = '';
      for (const [t, tekst] of [[0, a], [1, b]]) { if (!tekst) continue; const el = document.createElement('div'); el.className = `vb-doelpunten__rij${t === mijnTeam ? ' vb-doelpunten__rij--eigen' : ''}`; el.textContent = `${namen[t] || ''}: ${tekst}`; lijst.appendChild(el); }
      lijst.hidden = !lijst.childNodes.length;
    },
    dispose() { if (timer) clearTimeout(timer); lijst.remove(); banner.remove(); },
  };
}
