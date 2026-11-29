// Test van de opstelling en de tenuekleuren (29-11): Tammo en Tessa staan altijd in de opstelling, unieke rugnummers, twee teams (en keepers en scheidsrechter) zijn te onderscheiden.
//   node scripts/footballroster_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const R = await import('../game/js/footballroster.js');
const { makeMatch } = await import('../game/js/voetbalmatch.js');
const { TEAMS, opponent, NAMES_HOME } = await import('../game/js/voetbalrules.js');
const clubs = await import('../game/js/voetbalclubs.js');
const { colorDistance } = await import('../game/js/voetbalworld.js');

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const sim = (deeln, o = {}) => makeMatch(deeln, { seed: 11, ...o });

t('solo als Tammo: Tammo is de mens, Tessa speelt als computerteamgenoot in hetzelfde team, elk op een eigen speler', () => {
  for (const formaat of ['klein', 'groot']) for (const char of ['tammo', 'anita']) {
    const s = sim([{ slot: 0, naam: 'Ik', char }], { formaat });
    const rows = R.buildRoster(s, { mijnTeam: 0, numbers: { tammo: 10, anita: 11 } });
    const pr = R.protagonistsPresent(rows, 0);
    assert.ok(pr.tammo >= 0 && pr.anita >= 0 && pr.tammo !== pr.anita, `${formaat} ${char}: ${JSON.stringify(pr)}`);
    assert.equal(rows[pr[char]].kind, 'mens'); assert.equal(rows[pr[char]].id, s.mensen[0].ctl);
    const other = R.otherProtagonist(char); assert.equal(rows[pr[other]].kind, 'partner'); assert.notEqual(rows[pr[other]].rol, 'keeper');
    assert.equal(rows[pr.tammo].female, false); assert.equal(rows[pr.anita].female, true);
    assert.equal(rows[pr.tammo].number, 10); assert.equal(rows[pr.anita].number, 11);
  }
});
t('Samen spelen: twee mensen (Tammo en Tessa) staan allebei als mens; twee keer dezelfde figuur geeft de ander als partner; gasten rekenen hetzelfde', () => {
  const s = sim([{ slot: 0, naam: 'A', char: 'tammo' }, { slot: 1, naam: 'B', char: 'anita' }]);
  const rows = R.buildRoster(s, { mijnTeam: 0 }), pr = R.protagonistsPresent(rows, 0);
  assert.ok(pr.tammo >= 0 && pr.anita >= 0); assert.equal(rows.filter((r) => r.kind === 'partner').length, 0);
  const s2 = sim([{ slot: 0, naam: 'A', char: 'anita' }, { slot: 1, naam: 'B', char: 'anita' }]);
  const r2 = R.buildRoster(s2, { mijnTeam: 0 });
  assert.equal(r2.filter((r) => r.char === 'tammo').length, 1, 'Tammo speelt mee als teamgenoot');
  const a = R.buildRoster(sim([{ slot: 0, naam: 'A', char: 'tammo' }]), { mijnTeam: 0 }), b = R.buildRoster(sim([{ slot: 0, naam: 'A', char: 'tammo' }]), { mijnTeam: 0 });
  assert.deepEqual(a, b, 'deterministisch');
});
t('in een derby (mens in team 1) staan beide personages in team 1', () => {
  const s = sim([{ slot: 0, naam: 'A', char: 'tammo', team: 1 }]);
  const rows = R.buildRoster(s, { mijnTeam: 1 }), pr = R.protagonistsPresent(rows);
  assert.equal(rows[pr.tammo].team, 1); assert.equal(rows[pr.anita].team, 1);
});
t('de carrière: een speler met de naam van de partner krijgt die rol, geen tweede', () => {
  const ctl = sim([{ slot: 0, naam: 'A', char: 'tammo' }]).mensen[0].ctl, ti = [0, 1, 2, 3, 4].find((i) => i !== ctl && i !== 0);
  const s = sim([{ slot: 0, naam: 'A', char: 'tammo' }], { ratings: [Array.from({ length: 5 }, (_, i) => ({ naam: i === ti ? 'Tessa' : `Speler${i}` })), []] });
  const rows = R.buildRoster(s, { mijnTeam: 0 });
  const tess = rows.filter((r) => r.char === 'anita'); assert.equal(tess.length, 1);
  assert.equal(s.spelers[tess[0].id].naam, 'Tessa');
});
t('rugnummers: uniek per team, keeper 1, de hoofdpersonen houden hun nummer, ook bij botsende nummers', () => {
  for (const formaat of ['klein', 'groot']) for (const nums of [{ tammo: 10, anita: 11 }, { tammo: 1, anita: 2 }, { tammo: 7, anita: 7 }, {}]) {
    const s = sim([{ slot: 0, naam: 'A', char: 'anita' }], { formaat }), rows = R.buildRoster(s, { mijnTeam: 0, numbers: nums });
    for (const team of [0, 1]) {
      const l = rows.filter((r) => r.team === team).map((r) => r.number);
      assert.equal(new Set(l).size, l.length, `dubbele nummers ${formaat} ${JSON.stringify(nums)} team ${team}: ${l}`);
      for (const v of l) assert.ok(v >= 1 && v <= 99);
    }
    const k = rows.find((r) => r.team === 1 && r.rol === 'keeper'); assert.equal(k.number, 1);
  }
  assert.deepEqual(R.assignNumbers([{ i: 0, rol: 'keeper' }, { i: 1, rol: 'x' }, { i: 2, rol: 'x' }], { 1: 1 }).slice(), [2, 1, 3]);
});
t('kapselvariatie: figuranten krijgen niet allemaal hetzelfde kapsel; mannen en vrouwen een passende lijst', () => {
  const s = sim([{ slot: 0, naam: 'A', char: 'tammo' }], { formaat: 'groot' }), rows = R.buildRoster(s, { mijnTeam: 0 });
  const styles = new Set(rows.filter((r) => !r.char).map((r) => r.hairStyle));
  assert.ok(styles.size >= 3, [...styles].join());
  for (const r of rows) if (!r.char) assert.ok((r.female ? R.HAIR_FEMALE : R.HAIR_MALE).includes(r.hairStyle));
});
t('kleurcontrast: alle thuis-tegen-uit-combinaties (de standaardteams en alle clubs) geven teams, keepers en scheidsrechter die ver genoeg uit elkaar liggen', () => {
  const all = [];
  for (let i = 0; i < 4; i++) all.push(opponent(i));
  all.push(TEAMS[0]);
  const lijst = clubs.CLUBS || clubs.clubList || clubs.default || [];
  for (const c of Object.values(lijst)) if (c && c.shirt != null) all.push(c);
  assert.ok(all.length >= 5);
  let worst = Infinity;
  for (const a of all) for (const b of all) {
    const plan = R.kitPlan(a, b), d = R.planDistances({ ...plan });
    worst = Math.min(worst, d);
    assert.ok(colorDistance(plan.shirts[0], plan.shirts[1]) >= R.MIN_KIT_DISTANCE, `${a.kort || a.id} - ${b.kort || b.id}: shirts te gelijk`);
    assert.ok(d >= R.MIN_KIT_DISTANCE - 1, `${a.kort || a.id} - ${b.kort || b.id}: kleinste afstand ${d.toFixed(0)}`);
  }
});
t('de scheidsrechter volgt de bal binnen de lijnen en staat nooit stil buiten het veld', () => {
  const P = { B: 26, L: 42 }, ref = { x: 0, y: 0, speed: 0, face: 0 };
  for (let i = 0; i < 600; i++) { const ball = { x: Math.sin(i / 40) * 12, y: Math.cos(i / 90) * 20 }; R.refereeStep(ref, ball, P, 1 / 60); assert.ok(Math.abs(ref.x) <= P.B / 2 && Math.abs(ref.y) <= P.L / 2 && Number.isFinite(ref.face) && ref.speed <= 5.3); }
  assert.equal(R.officialsStart(P).length, 3);
});
console.log(`footballroster_test: ${n} groepen ok`);
