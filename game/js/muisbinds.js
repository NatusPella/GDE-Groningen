// Muisknoppen in de herbindlijst (#1656): schieten, achterom kijken en richten staan op een muisknop of een toets naar keuze, en
// 'Alleen toetsenbord' zet ze alle drie op een toets. Puur, geen DOM (scripts/muisbinds_test.mjs). input.js vertaalt een knop of toets
// naar de handeling; de instelling muisBinds { actie: bron } bewaart alleen wat afwijkt. Bron: 'knop0'..'knop4' of 'toets:<toets>'.
// Lokaal per speler (setting muisBinds); niets in de snapshot of over het net.
import { BIND_CONTEXTS, KEY_ACTIONS, physicalKey } from './controls.js';

export const MUIS_ACTIES = [
  ['schieten', 'Schieten, slaan of gebruiken', 'knop0'],
  ['midden', 'Achterom kijken (houden)', 'knop1'],
  ['richten', 'Richten', 'knop2'],
];
const STANDAARD = Object.fromEntries(MUIS_ACTIES.map(([a, , b]) => [a, b]));
const NAMEN = { knop0: 'Linkerknop', knop1: 'Middelste knop', knop2: 'Rechterknop', knop3: 'Zijknop terug', knop4: 'Zijknop vooruit' };
// toetsen die nooit een muishandeling worden: menu, bevestigen en de systeemtoetsen (zie controls.js FIXED)
const VAST = new Set(['escape', 'enter', 'meta', 'alt', 'altgraph', 'capslock', 'contextmenu', 'dead', 'unidentified', 'process', 'f11', 'f12', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);

export const knopBron = (n) => (Number.isInteger(n) && n >= 0 && n <= 4 ? 'knop' + n : null);
export const toetsBron = (k) => (typeof k === 'string' && k && !VAST.has(k) && !/^f\d+$/.test(k) ? 'toets:' + k : null);
const geldigeBron = (b) => typeof b === 'string' && (/^knop[0-4]$/.test(b) || (b.startsWith('toets:') && toetsBron(b.slice(6)) === b));
export const bronNaam = (b) => (NAMEN[b] || (typeof b === 'string' && b.startsWith('toets:') ? b.slice(6).toUpperCase().replace(' ', 'SPATIE') : '?'));

export function muisBron(binds, actie) {
  const b = binds && binds[actie];
  return geldigeBron(b) ? b : STANDAARD[actie];
}

// Welke actie hoort bij een bron, of null
const actieVan = (binds, bron) => (MUIS_ACTIES.find(([a]) => muisBron(binds, a) === bron) || [null])[0];
export const actieVoorKnop = (binds, n) => actieVan(binds, knopBron(n));
export const actieVoorToets = (binds, k) => { const b = toetsBron(k); return b ? actieVan(binds, b) : null; };

// Een toets die al een toetsactie heeft (algemeen of in een situatie) kan geen muishandeling worden.
export function toetsBezet(keyBinds, k) {
  for (const ctx of BIND_CONTEXTS) {
    const hit = KEY_ACTIONS.find(([c]) => physicalKey(keyBinds, c, ctx) === k);
    if (hit) return hit[0];
  }
  return null;
}

// Bindt een actie aan een bron; een bron die een andere muisactie al had ruilt met de oude bron van deze actie.
// Geeft { binds, swapped, fout } met fout 'bezet' (toets heeft al een toetsactie) of 'vast' (kan niet).
export function bindMuis(binds, keyBinds, actie, bron) {
  const out = { ...(binds || {}) };
  if (!STANDAARD[actie]) return { binds: out, swapped: null, fout: 'vast' };
  if (!geldigeBron(bron)) return { binds: out, swapped: null, fout: 'vast' };
  if (bron.startsWith('toets:') && toetsBezet(keyBinds, bron.slice(6))) return { binds: out, swapped: null, fout: 'bezet', bezetDoor: toetsBezet(keyBinds, bron.slice(6)) };
  const oud = muisBron(out, actie);
  let swapped = null;
  for (const [a] of MUIS_ACTIES) if (a !== actie && muisBron(out, a) === bron) { out[a] = oud; swapped = a; }
  out[actie] = bron;
  return { binds: normalizeMuisBinds(out, keyBinds), swapped, fout: null };
}

// Schoont een bewaarde tabel: onbekende acties en bronnen, standaardwaarden, dubbele bronnen en toetsen die al een toetsactie hebben vallen weg.
export function normalizeMuisBinds(binds, keyBinds = {}) {
  const out = {};
  if (!binds || typeof binds !== 'object') return out;
  const gebruikt = new Set();
  for (const [a] of MUIS_ACTIES) {
    const b = binds[a];
    if (!geldigeBron(b) || b === STANDAARD[a]) continue;
    // '=' was vrij voor de muisacties tot 'snel eten' erbij kwam: een bewaarde muisindeling daarop blijft staan, zolang de speler die actie niet zelf herbond
    if (b.startsWith('toets:') && toetsBezet(keyBinds, b.slice(6)) && !(b === 'toets:=' && !keyBinds['='] && toetsBezet(keyBinds, '=') === '=')) continue;
    out[a] = b;
  }
  for (const [a] of MUIS_ACTIES) { const b = muisBron(out, a); if (gebruikt.has(b)) { delete out[a]; } gebruikt.add(muisBron(out, a)); }
  const alle = MUIS_ACTIES.map(([a]) => muisBron(out, a));
  return new Set(alle).size === alle.length ? out : {};
}

// 'Alleen toetsenbord': alle drie op een toets die geen toetsactie heeft. De vrije toetsen volgen de indeling van de speler (in de browser is B van de dienst-actie).
export function alleenToetsenbord(keyBinds) {
  const vrij = ['b', ';', '/', "'", '\\', '='].filter((k) => !toetsBezet(keyBinds, k));
  const acties = MUIS_ACTIES.map(([a]) => a);
  if (vrij.length < acties.length) return {};
  const out = {};
  acties.forEach((a, i) => { out[a] = 'toets:' + vrij[i]; });
  return normalizeMuisBinds(out, keyBinds);
}

// De opzoektabellen voor input.js: knop -> actie en toets -> actie
export function muisTabel(binds) {
  const knop = new Map(), toets = new Map();
  for (const [a] of MUIS_ACTIES) {
    const b = muisBron(binds, a);
    if (b.startsWith('toets:')) toets.set(b.slice(6), a); else knop.set(Number(b.slice(4)), a);
  }
  return { knop, toets };
}
