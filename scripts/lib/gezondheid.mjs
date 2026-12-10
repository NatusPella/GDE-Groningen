// Pure kant van scripts/gezondheid.mjs (borging, #1460): uitkomsten van de bestaande suites omzetten naar één vorm, vergelijken
// met de laatste goede baseline en alleen de verschillen samenvatten. Geen processen, geen bestanden.
//
// Item: { id, status: PASS|FAIL|TIMEOUT|SKIP, secs, getallen: { naam: getal }, fout: eerste foutregel (genormaliseerd) }
// Baseline: { schema, fase, datum, commit, items: [item] }

export const SCHEMA = 1;
export const isRood = (s) => s === 'FAIL' || s === 'TIMEOUT';

// Marges per getal. richting: 'omlaag' = lager is slechter, 'omhoog' = hoger is slechter, 'beide' = elke afwijking telt.
// abs: toegestane absolute afwijking; rel: toegestane relatieve afwijking (0,2 = 20 procent); min: een afwijking kleiner dan
// dit telt nooit (ruis van korte tijden). Een getal zonder eigen regel valt onder STANDAARD.
export const MARGES = {
  secs: { richting: 'omhoog', rel: 1.0, min: 15 },        // duur: pas bij meer dan het dubbele en minstens 15 s erbij
  ssim: { richting: 'omlaag', abs: 0.02 },
  aandeelSlecht: { richting: 'omhoog', abs: 0.01 },
  wees: { richting: 'omhoog', abs: 0 },
  ongebruikt: { richting: 'omhoog', abs: 0 },
  missies: { richting: 'omlaag', abs: 0 },
  nan: { richting: 'omhoog', abs: 0 },
  consoleFouten: { richting: 'omhoog', abs: 0 },
  fpsP5: { richting: 'omlaag', rel: 0.25, min: 3 },       // fps op een gedeelde machine: ruim
  fpsP50: { richting: 'omlaag', rel: 0.2, min: 3 },
  gameS: { richting: 'omhoog', rel: 0.3, min: 60 },
  wallS: { richting: 'omhoog', rel: 0.5, min: 120 },
  vast: { richting: 'omhoog', abs: 0 },
  vrijRijdenM: { richting: 'omlaag', rel: 0.4, min: 100 }, // meters in de twee minuten vrij rijden van de spelbot-borging: het verkeer verschilt per run
};
export const STANDAARD = { richting: 'beide', rel: 0.1, min: 0 };

/** Ligt `nu` buiten de marge rond `was`? Geeft null (binnen) of { was, nu, delta, slechter }. */
export function buitenMarge(naam, was, nu, marges = MARGES) {
  if (!Number.isFinite(was) || !Number.isFinite(nu)) return null;
  const m = marges[naam] ? { richting: 'beide', min: 0, ...marges[naam] } : STANDAARD; // een eigen regel erft geen rel of abs van de standaard
  const delta = nu - was;
  if (Math.abs(delta) <= (m.min || 0)) return null;
  const toegestaan = Math.max(m.abs ?? 0, m.rel != null ? Math.abs(was) * m.rel : 0);
  if (Math.abs(delta) <= toegestaan + 1e-9) return null;
  const slechter = m.richting === 'beide' ? true : m.richting === 'omhoog' ? delta > 0 : delta < 0;
  const beter = m.richting !== 'beide' && !slechter;
  return { naam, was, nu, delta: Math.round(delta * 1000) / 1000, slechter, beter };
}

/** Normaliseert een foutregel (getallen en paden weg) zodat dezelfde fout dezelfde tekst houdt. */
export function normaliseerFout(s) {
  return String(s || '').split(/\r?\n/).find((l) => l.trim())?.replace(/[A-Za-z]:[\\/][^\s'"]*|\/[\w.-]+(\/[\w.-]+)+/g, '<pad>').replace(/\d+(\.\d+)?/g, '#').trim().slice(0, 160) || '';
}

/** test_all-rapport (rapport.json) -> items van de gevraagde fasen. */
export function itemsUitTestAll(rapport, fasen) {
  const uit = [];
  for (const f of fasen) {
    for (const i of (rapport && rapport.fases && rapport.fases[f] && rapport.fases[f].items) || []) {
      const getallen = { secs: i.secs || 0, ...((i.extra && i.extra.metrics) || i.metrics || {}) };
      uit.push({ id: `${f}:${i.id}`, status: i.status, secs: i.secs || 0, getallen, fout: isRood(i.status) ? normaliseerFout(i.detail) : '' });
    }
  }
  return uit;
}

/** vergelijking.json van scripts/kwaliteit/beeldregressie.mjs -> items (een scène per item). */
export function itemsUitBeeld(vergelijking) {
  const st = { gelijk: 'PASS', afwijking: 'FAIL', ontbreekt: 'FAIL', fout: 'FAIL', 'geen-referentie': 'SKIP', onstabiel: 'SKIP' }; // onstabiel: bekend wisselend beeld, telt niet als rood
  return ((vergelijking && vergelijking.rijen) || []).map((r) => ({
    id: `beeld:${r.id}`, status: st[r.staat] || 'FAIL', secs: 0,
    getallen: Number.isFinite(r.ssim) ? { ssim: r.ssim, aandeelSlecht: r.aandeelSlecht } : {},
    fout: st[r.staat] === 'FAIL' ? normaliseerFout((r.redenen || []).join('; ') || r.staat) : '',
  }));
}

/** borging.json van scripts/bot/borging.mjs -> één item met de getallen van de run. */
export function itemsUitBot(b) {
  if (!b) return [];
  return [{ id: 'bot:borging', status: b.ok ? 'PASS' : 'FAIL', secs: b.wallS || 0, getallen: { ...(b.getallen || {}) }, fout: b.ok ? '' : normaliseerFout((b.redenen || []).join('; ')) }];
}

/**
 * Vergelijkt de items van nu met de baseline.
 * { nieuwRood, nieuwGroen, nieuwOvergeslagen, blijftRood, andereFout, getallen, nieuw, verdwenen, regressies, telling }
 * deel: alleen de ids die nu gedraaid zijn tellen (een --only-run); verdwenen blijft dan leeg.
 */
export function vergelijk(baseItems, nuItems, { marges = MARGES, deel = false } = {}) {
  const base = new Map((baseItems || []).map((i) => [i.id, i]));
  const uit = { nieuwRood: [], nieuwGroen: [], nieuwOvergeslagen: [], blijftRood: [], andereFout: [], getallen: [], nieuw: [], verdwenen: [], telling: { PASS: 0, FAIL: 0, TIMEOUT: 0, SKIP: 0 } };
  for (const i of nuItems) {
    uit.telling[i.status] = (uit.telling[i.status] || 0) + 1;
    const b = base.get(i.id);
    if (!b) { uit.nieuw.push(i.id); if (isRood(i.status)) uit.nieuwRood.push({ id: i.id, fout: i.fout, was: 'nieuw' }); continue; }
    if (isRood(i.status) && !isRood(b.status)) uit.nieuwRood.push({ id: i.id, fout: i.fout, was: b.status });
    else if (isRood(i.status) && isRood(b.status)) (b.fout && i.fout && b.fout !== i.fout ? uit.andereFout : uit.blijftRood).push({ id: i.id, fout: i.fout, oud: b.fout });
    else if (i.status === 'PASS' && b.status !== 'PASS') uit.nieuwGroen.push({ id: i.id, was: b.status });
    else if (i.status === 'SKIP' && b.status === 'PASS') uit.nieuwOvergeslagen.push({ id: i.id });
    if (i.status === 'PASS' && b.status === 'PASS') {
      for (const [k, v] of Object.entries(i.getallen || {})) {
        const r = buitenMarge(k, (b.getallen || {})[k], v, marges);
        if (r) uit.getallen.push({ id: i.id, ...r });
      }
    }
  }
  if (!deel) { const nu = new Set(nuItems.map((i) => i.id)); for (const id of base.keys()) if (!nu.has(id)) uit.verdwenen.push(id); }
  uit.regressies = uit.nieuwRood.length + uit.andereFout.length + uit.getallen.filter((g) => g.slechter).length;
  return uit;
}

/** Mag deze run de nieuwe baseline worden zonder --accepteer? Alleen zonder regressie, zonder nieuw overgeslagen en met iets gemeten. */
export function magBaselineWorden(v) {
  return v.regressies === 0 && v.nieuwOvergeslagen.length === 0 && (v.telling.PASS || 0) > 0;
}

/** Nieuwe baseline: bij een deelrun blijven de oude items van de andere ids staan. */
export function nieuweBaseline(oud, nuItems, { fase, datum, commit, deel = false }) {
  const items = deel && oud ? [...nuItems, ...(oud.items || []).filter((i) => !nuItems.some((n) => n.id === i.id))] : nuItems;
  return { schema: SCHEMA, fase, datum, commit, items: items.map(({ id, status, secs, getallen, fout }) => ({ id, status, secs, getallen, fout })) };
}

const fmt = (x) => (Number.isFinite(x) ? (Math.abs(x) >= 100 ? Math.round(x) : Math.round(x * 1000) / 1000) : x);
const kort = (id) => id.replace(/^(licht|zwaar|electron|beeld|bot):(test:|module:)?/, '');

/**
 * De korte samenvatting voor de console: hooguit `max` regels, elke categorie alleen als er iets in zit.
 * kop: { fase, baseline: { datum, commit } | null, rapport }
 */
export function samenvatting(v, { fase, baseline, rapport, max = 20, baselineBijgewerkt = false } = {}) {
  const r = [];
  const t = v.telling;
  r.push(`gezondheid ${fase}: ${t.PASS || 0} groen, ${(t.FAIL || 0) + (t.TIMEOUT || 0)} rood, ${t.SKIP || 0} overgeslagen; ${baseline ? `vergeleken met baseline ${baseline.datum} (${String(baseline.commit || '?').slice(0, 9)})` : 'geen baseline: deze run is de eerste meting'}`);
  const blok = (titel, lijst, regel, n = 3) => {
    if (!lijst.length) return;
    r.push(`${titel} (${lijst.length}):`);
    for (const x of lijst.slice(0, n)) r.push('  ' + regel(x));
    if (lijst.length > n) r.push(`  ... en ${lijst.length - n} meer (rapport)`);
  };
  blok('NIEUW ROOD', v.nieuwRood, (x) => `${kort(x.id)}${x.fout ? ': ' + x.fout.slice(0, 110) : ''}`, 5);
  blok('ANDERE FOUT', v.andereFout, (x) => `${kort(x.id)}: ${x.fout.slice(0, 110)}`);
  const slechter = v.getallen.filter((g) => g.slechter), beter = v.getallen.filter((g) => g.beter);
  blok('GETAL BUITEN MARGE', slechter, (g) => `${kort(g.id)} ${g.naam}: ${fmt(g.was)} -> ${fmt(g.nu)}`, 4);
  blok('NIEUW OVERGESLAGEN', v.nieuwOvergeslagen, (x) => kort(x.id));
  blok('NIEUW GROEN', v.nieuwGroen, (x) => `${kort(x.id)} (was ${x.was})`, 2);
  if (beter.length) r.push(`beter dan de baseline: ${beter.length} getal(len) (${beter.slice(0, 3).map((g) => `${kort(g.id)} ${g.naam} ${fmt(g.was)} -> ${fmt(g.nu)}`).join('; ')})`);
  const rest = [];
  if (v.blijftRood.length) rest.push(`${v.blijftRood.length} blijft rood met dezelfde fout`);
  if (v.nieuw.length && baseline) rest.push(`${v.nieuw.length} nieuw item(s)`);
  if (v.verdwenen.length) rest.push(`${v.verdwenen.length} verdwenen`);
  if (rest.length) r.push('verder: ' + rest.join(', '));
  r.push(`oordeel: ${v.regressies ? `${v.regressies} regressie(s)` : 'geen regressie'}${baselineBijgewerkt ? '; baseline bijgewerkt' : ''}${rapport ? `; rapport: ${rapport}` : ''}`);
  if (r.length > max) { const eind = r.pop(); r.length = max - 2; r.push(`... (ingekort; alles in het rapport)`); r.push(eind); }
  return r;
}

/** Het volledige rapport als Markdown (alle verschillen, zonder inkorten). */
export function rapportMd(v, { fase, baseline, datum, commit, bronnen = [] } = {}) {
  const r = [`# Gezondheid ${fase}`, '', `- run: ${datum}, commit ${commit}`, `- baseline: ${baseline ? `${baseline.datum}, commit ${baseline.commit}` : 'geen (eerste meting)'}`, `- telling: ${JSON.stringify(v.telling)}`, `- regressies: ${v.regressies}`];
  for (const b of bronnen) r.push(`- bron: ${b}`);
  const sec = (titel, lijst, regel) => { r.push('', `## ${titel} (${lijst.length})`, ''); for (const x of lijst) r.push('- ' + regel(x)); };
  sec('Nieuw rood', v.nieuwRood, (x) => `${x.id} (was ${x.was}): ${x.fout}`);
  sec('Andere fout dan in de baseline', v.andereFout, (x) => `${x.id}: ${x.fout} (was: ${x.oud})`);
  sec('Getallen buiten de marge', v.getallen, (g) => `${g.id} ${g.naam}: ${g.was} -> ${g.nu} (${g.slechter ? 'slechter' : g.beter ? 'beter' : 'anders'})`);
  sec('Nieuw overgeslagen', v.nieuwOvergeslagen, (x) => x.id);
  sec('Nieuw groen', v.nieuwGroen, (x) => `${x.id} (was ${x.was})`);
  sec('Blijft rood (zelfde fout)', v.blijftRood, (x) => `${x.id}: ${x.fout}`);
  sec('Nieuw (niet in de baseline)', v.nieuw, (x) => x);
  sec('Verdwenen (wel in de baseline)', v.verdwenen, (x) => x);
  return r.join('\n') + '\n';
}
