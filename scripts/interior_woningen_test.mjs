// Meer huizen betreedbaar (#1357, wens van de eigenaar 28-11): het aandeel open woningen, de soort woning per bouwtype (rij, hoek, half, vrij,
// boerderij), de eigen details en bewoners per soort, deterministisch per pand, binnen het prestatiebudget, en de teksten.
// Puur, geen wereld; THREE via de vendor-cache voor de driehoeken. Draai: node scripts/interior_woningen_test.mjs
import './node3d.mjs';
const B3 = await import('../game/js/interiorbuild3d.js');
const { planInterior, doorState } = await import('../game/js/interiorrules.js');
const { homeStyleOf, homeOpen, HOME_OPEN_SHARE, HOME_STYLES, KINDS } = await import('../game/js/interiorkinds.js');
const { validateLayout, ITEM_TYPES } = await import('../game/js/interiorlayout.js');
const { homeLine, HOME_LOOK_STYLE, HOME_TALK, LOCKED_HOME } = await import('../game/js/interiortexts.js');
const { SCRIPTS } = await import('../game/js/interioractivity.js');
const { ROLES, CLOTHING_ROLE } = await import('../game/js/interiornpc.js');
const { building } = await import('./interior_fixtures.mjs');
const { mulberry32 } = await import('../game/js/rng.js');

let bad = 0, n = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ` (${info})` : '')); } };

// --- het aandeel open woningen ---
ok(HOME_OPEN_SHARE >= 0.7 && HOME_OPEN_SHARE < 1, 'de meeste woningen staan open, een paar niet', String(HOME_OPEN_SHARE));
{
  let open = 0;
  const N = 20000;
  for (let i = 0; i < N; i++) if (homeOpen(i / N)) open++;
  ok(Math.abs(open / N - HOME_OPEN_SHARE) < 0.01, 'homeOpen volgt het aandeel', String(open / N));
  ok(homeOpen(0.999, true) && !homeOpen(0.999, false), 'een eigen woning staat altijd open, een dichte niet');
}
// op een echt plan: de deur van een woning volgt het zaad, een winkel staat altijd open; dichte deuren hebben een regel
{
  const rnd = mulberry32(2811);
  let open = 0, shut = 0;
  for (let i = 0; i < 400; i++) {
    const r = building('woning', null, 5 + rnd() * 5, 7 + rnd() * 5, rnd);
    const p = planInterior(r.b, { spot: null, upper: false });
    if (!p.ok) continue;
    if (doorState(p, 12).open) open++; else shut++;
    ok(doorState(p, 12, true).open, 'eigen woning is open op elk plan');
  }
  ok(open / (open + shut) > 0.75 && shut > 0, 'op echte plannen staat het merendeel open en niet alles', `${open} open, ${shut} dicht`);
  ok(LOCKED_HOME.length >= 3, 'een dichte deur heeft een eigen regel');
}

// --- de soort woning per bouwtype en maat ---
ok(homeStyleOf('terrace', 7) === 'rij' && homeStyleOf('semidetached_house', 5) === 'half' && homeStyleOf('detached', 5) === 'vrij', 'terrace, semidetached en detached');
ok(homeStyleOf('villa', 5) === 'vrij' && homeStyleOf('bungalow', 5) === 'vrij' && homeStyleOf('farm', 10) === 'boerderij', 'villa, bungalow en boerderij');
ok(homeStyleOf('house', 4.2) === 'rij' && homeStyleOf('house', 5.6) === 'hoek' && homeStyleOf('house', 6.8) === 'huis' && homeStyleOf('house', 8.2) === 'vrij', 'een gewoon huis: de breedte van de hal bepaalt rij, hoek, huis of vrij');
ok(homeStyleOf('apartments', 9) === 'huis' && homeStyleOf('dormitory', 4) === 'huis', 'een appartementengebouw is geen vrijstaand huis, hoe breed de hal ook is');
ok(HOME_STYLES.every((s) => HOME_LOOK_STYLE[s]), 'elke soort woning heeft zijn eigen sfeerregels');

// --- plannen per bouwtype: soort, geldigheid, details, bewoners, determinisme ---
const mk = (type, w, d, seed) => { const rnd = mulberry32(seed); const r = building('woning', null, w, d, rnd); return planInterior({ ...r.b, type }, { spot: null, upper: false }); };
const CASES = [
  { type: 'terrace', w: 4.2, d: 9, style: 'rij', detail: ['bike', 'bootrack'] },
  { type: 'house', w: 5.6, d: 9, style: 'hoek', detail: ['desk'] },
  { type: 'semidetached_house', w: 6.4, d: 10, style: 'half', detail: ['piano'] },
  { type: 'detached', w: 8.5, d: 11, style: 'vrij', detail: ['piano', 'desk'] },
  { type: 'farm', w: 9, d: 12, style: 'boerderij', detail: ['stove', 'bootrack'] },
];
const SEEDS = 60;
const sigs = {};
let peopleHomes = 0, homesTotal = 0, grandmas = 0, farmers = 0, maxTri = 0;
for (const c of CASES) {
  let seenDetail = new Set(), good = 0;
  sigs[c.style] = new Set();
  for (let s = 0; s < SEEDS; s++) {
    const p = mk(c.type, c.w + (s % 5) * 0.1, c.d + (s % 7) * 0.2, 2811 + s * 17);
    if (!p.ok) continue;
    good++;
    ok(p.kind === 'woning' && p.style === c.style, `${c.type}: soort ${c.style}`, String(p.style));
    ok(p.layout.style === c.style, 'de indeling kent de soort');
    const bads = validateLayout(p.layout);
    ok(bads.length === 0, `${c.type}: geldige indeling`, bads.join(';'));
    for (const it of p.layout.items) if (c.detail.includes(it.type)) seenDetail.add(it.type);
    for (const q of p.layout.npc) { if (q.role === 'oma') grandmas++; if (q.role === 'boer') farmers++; }
    homesTotal++; if (p.layout.npc.length) peopleHomes++;
    ok(p.layout.items.length >= 5, `${c.type}: niet leeg (${p.layout.items.length} voorwerpen)`);
    sigs[c.style].add(JSON.stringify(p.layout.items.map((i) => [i.type, Math.round(i.u * 10), Math.round(i.v * 10)])));
    // determinisme: hetzelfde pand geeft dezelfde indeling
    if (s < 10) {
      const q = mk(c.type, c.w + (s % 5) * 0.1, c.d + (s % 7) * 0.2, 2811 + s * 17);
      ok(JSON.stringify(q.layout) === JSON.stringify(p.layout), `${c.type}: zelfde pand, zelfde indeling (host en gast)`);
    }
    if (s < 6) { const { geometry, triangles } = B3.buildInteriorGeometry(p, 0, { x: 0, y: 0 }); maxTri = Math.max(maxTri, triangles); ok(triangles <= B3.MAX_TRIANGLES, `${c.type}: driehoeken binnen budget`, String(triangles)); geometry.dispose(); }
  }
  ok(good >= SEEDS * 0.9, `${c.type}: de meeste maten slagen`, `${good}/${SEEDS}`);
  for (const d of c.detail) ok(seenDetail.has(d), `${c.type} (${c.style}): heeft het eigen detail ${d}`, [...seenDetail].join());
  ok(sigs[c.style].size >= SEEDS * 0.8, `${c.style}: geen twee dezelfde kamers (${sigs[c.style].size} van ${SEEDS})`);
}
ok(peopleHomes / homesTotal > 0.6, 'de meeste woningen hebben een bewoner', `${peopleHomes}/${homesTotal}`);
ok(grandmas > 10 && farmers > 5, 'een oma in de stoel en een boer bij het fornuis komen voor', `oma ${grandmas}, boer ${farmers}`);
ok(maxTri < 5000, 'een woning met details blijft ruim onder het driehoeksbudget', String(maxTri));
// de soorten verschillen echt van elkaar
{
  const itemsOf = (st) => new Set(CASES.filter((c) => c.style === st).flatMap((c) => { const p = mk(c.type, c.w, c.d, 5); return p.ok ? p.layout.items.map((i) => i.type) : []; }));
  ok(itemsOf('boerderij').has('stove') && !itemsOf('rij').has('stove'), 'alleen een boerderij heeft een fornuis');
}

// --- de nieuwe voorwerpen en rollen zijn compleet ---
ok(['stove', 'piano', 'bootrack'].every((t) => ITEM_TYPES.includes(t) && B3.DRAWN_TYPES.includes(t)), 'fornuis, piano en laarzenrek zijn voorwerpen met een tekenaar');
ok(KINDS.woning.roles.includes('oma') && KINDS.woning.roles.includes('boer') && ROLES.oma && CLOTHING_ROLE.oma && SCRIPTS.oma && SCRIPTS.oma.length >= 3, 'de oma heeft een rol, kleding en een schema');

// de oma is altijd een oudere vrouw met grijs haar, op elk zaad
{
  const { npcLook } = await import('../game/js/interiornpc.js');
  let alleen = true;
  for (let i = 0; i < 50; i++) { const l = npcLook('oma', 1000 + i * 37, i); if (l.opts.variant !== 'female' || l.opts.hair !== 0xd8d4cc) alleen = false; }
  ok(alleen, 'de oma is een vrouw met grijs haar');
}

// --- de teksten ---
{
  const all = [...Object.values(HOME_LOOK_STYLE).flat(), ...Object.values(HOME_TALK).flat(), ...LOCKED_HOME];
  ok(all.every((t) => t.length > 8 && !/[\u{1F300}-\u{1FAFF}]/u.test(t)), 'teksten zijn gewone Nederlandse regels zonder emoji');
  ok(!all.some((t) => /sneeuw|winter|ijs\b/i.test(t)), 'altijd zomer');
  ok(homeLine('rij', 'oma', 77, 1) === homeLine('rij', 'oma', 77, 1) && HOME_TALK.oma.includes(homeLine('rij', 'oma', 77, 1)), 'een bewoner praat bij oneven n, en altijd dezelfde regel voor hetzelfde zaad');
  ok(HOME_LOOK_STYLE.boerderij.includes(homeLine('boerderij', 'boer', 3, 4)) || homeLine('boerderij', 'boer', 3, 4).length > 5, 'een lege kamer geeft een sfeerregel');
  ok(typeof homeLine('onbekend', null, 1, 0) === 'string', 'een onbekende soort valt terug op de gewone regels');
}

console.log(bad ? `interior_woningen_test: ${bad} van ${n} mislukt` : `interior_woningen_test: ${n} controles ok (zwaarste woning ${maxTri} driehoeken)`);
process.exit(bad ? 1 : 0);
