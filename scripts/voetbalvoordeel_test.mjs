// Voetbal, voordeelregel (#1688): na een overtreding speelt het slachtoffer door zolang zijn team de bal houdt; verliest het hem binnen twee seconden, dan alsnog de vrije bal.
//   node scripts/voetbalvoordeel_test.mjs
// Samen spelen: de regel zit in de sim van de host, dus een gast ziet hem in de momentopname (fase en gebeurtenissen); geen nieuwe invoer, geen verandering per speler.
import assert from 'node:assert/strict';
import { makeMatch, tikWedstrijd } from '../game/js/voetbalmatch.js';
import { voordeelMogelijk, inAanvalshelft, VOORDEEL_S } from '../game/js/voetbalvingers.js';

const DT = 1 / 30;
let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const stap = (m, sec) => { const ev = []; for (let i = 0; i < Math.ceil(sec / DT); i++) ev.push(...tikWedstrijd(m, DT, null)); return ev; };
const tot = (m, fase, max = 60) => { for (let i = 0; i < Math.ceil(max / DT) && m.fase !== fase; i++) tikWedstrijd(m, DT, null); };

t('voordeelMogelijk: alleen een gewone overtreding, bal bij het team en het slachtoffer in de aanvalshelft', () => {
  assert.equal(voordeelMogelijk({}, 0, 0, true), true);
  assert.equal(voordeelMogelijk({}, 1, 0, true), false, 'de tegenstander heeft de bal');
  assert.equal(voordeelMogelijk({}, 0, 0, false), false, 'in de eigen helft gewoon fluiten');
  assert.equal(voordeelMogelijk({ kaart: 'geel' }, 0, 0, true), false, 'een kaart wordt altijd gefloten');
  assert.equal(voordeelMogelijk({ strafschop: true }, 0, 0, true), false);
  assert.equal(voordeelMogelijk({ blessure: true }, 0, 0, true), false);
  assert.ok(inAanvalshelft(0, 5) && !inAanvalshelft(0, -5) && inAanvalshelft(1, -5) && !inAanvalshelft(1, 5), 'team 0 valt aan naar +y, team 1 naar -y');
});

// Een stoot van achteren op de dribbelaar van team 0, op hoogte `y` van het veld.
function opstelling(seed, y) {
  const m = makeMatch([], { duur: 'kort', seed, aiBeide: true, regels: { kaarten: false, blessures: false, strafschoppen: false, wissels: false } });
  tot(m, 'spel', 30);
  const dader = m.spelers.find((p) => p.team === 1 && p.i === 3), slachtoffer = m.spelers.find((p) => p.team === 0 && p.i === 3);
  slachtoffer.x = 0; slachtoffer.y = y; slachtoffer.face = Math.PI / 2; slachtoffer.vx = 0; slachtoffer.vy = 3; slachtoffer.speed = 3;
  m.bal.owner = slachtoffer.id; m.bal.x = 0; m.bal.y = y + 0.6; m.bal.vx = m.bal.vy = 0; m.bal.laatsteTeam = 0;
  dader.x = 0; dader.y = y - 0.45; dader.face = Math.PI / 2; dader.vx = 0; dader.vy = 7.4; dader.speed = 7.4; dader.tackleCd = 9; m.foulCd = 0;
  for (const p of m.spelers) if (p !== dader && p !== slachtoffer) { p.x = p.team === 0 ? -13 : 13; p.y = p.i * 3 - 9; }
  return { m, dader, slachtoffer };
}
// Houdt de bal bij het slachtoffer vast (de computer zou hem anders afpakken), zodat de test alleen de regel meet.
const houdBal = (m, p) => { m.bal.owner = p.id; m.bal.vx = m.bal.vy = 0; };

t('houdt het team de bal in de aanvalshelft, dan geen fluit: voordeel, en na twee seconden "voordeelgespeeld"', () => {
  const { m, slachtoffer } = opstelling(17, 8);
  let ev = stap(m, 0.2);
  assert.ok(ev.some((e) => e.type === 'voordeel' && e.team === 0), JSON.stringify(ev.map((e) => e.type)));
  assert.ok(!ev.some((e) => e.type === 'overtreding'), 'geen fluit zolang het voordeel loopt');
  assert.equal(m.fase, 'spel'); assert.ok(m.voordeel);
  assert.equal(m.stat.overtredingen[1], 1, 'de overtreding telt wel mee in de statistiek');
  const rest = [];
  for (let i = 0; i < Math.ceil((VOORDEEL_S + 0.5) / DT) && m.voordeel; i++) { houdBal(m, slachtoffer); rest.push(...tikWedstrijd(m, DT, null)); }
  assert.ok(rest.some((e) => e.type === 'voordeelgespeeld'), JSON.stringify(rest.map((e) => e.type)));
  assert.ok(!rest.some((e) => e.type === 'overtreding') && m.voordeel === null && m.fase === 'spel');
});

t('verliest het team de bal binnen twee seconden, dan alsnog de overtreding en een vrije bal op de plek van het slachtoffer', () => {
  const { m } = opstelling(17, 8);
  stap(m, 0.2);
  assert.ok(m.voordeel);
  const plek = { x: m.voordeel.x, y: m.voordeel.y };
  const tegen = m.spelers.find((p) => p.team === 1 && p.i === 1);
  m.bal.owner = tegen.id; m.bal.laatsteTeam = 1;
  const ev = stap(m, 0.2);
  assert.ok(ev.some((e) => e.type === 'overtreding' && e.team === 1), JSON.stringify(ev.map((e) => e.type)));
  assert.equal(m.fase, 'hervat'); assert.equal(m.hervat.kind, 'vrij'); assert.equal(m.hervat.team, 0);
  assert.ok(Math.hypot(m.bal.x - plek.x, m.bal.y - plek.y) < 1.5, 'vrije bal waar het slachtoffer viel');
  assert.equal(m.voordeel, null);
});

t('in de eigen helft blijft het een gewone vrije bal (geen voordeel)', () => {
  const { m } = opstelling(17, -8);
  const ev = stap(m, 0.2);
  assert.ok(ev.some((e) => e.type === 'overtreding') && !ev.some((e) => e.type === 'voordeel'), JSON.stringify(ev.map((e) => e.type)));
  assert.equal(m.fase, 'hervat');
});

console.log(`ok: ${n} groepen`);
