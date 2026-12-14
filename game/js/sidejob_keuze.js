import { hoofdspeler } from './players.js';
// Zijmissies "Het Loket", "StudieStaat-balie" en "Borrel bij Vigilantia" (refs
// #26): walk to the named building, answer three multiple-choice questions at
// the desk. One factory, three jobs; the rules and all text live in
// keuzewerk.js. No timer: a wrong answer pays a little less, Backspace leaves.
// Text only, no recordings. Every name is invented.
import { namedBuildingSpot, randomStreetPoint, pick, euro } from './sidejobkit.js';
import { createChoicePanel, keycap } from './choicepanel.js';
import { KEUZE_JOBS, KEUZE_NEXT_DIST, keuzeVisitSay, pickKeuzeRound, keuzePay } from './keuzewerk.js';
import { hulpStap, hulpTip } from './bijbaanhulp.js';
import { bijbaanStemStap, bijbaanStemStop } from './bijbaanstem.js';
import { sidejobProfiel } from './sidejobprofiel.js';
import { dist } from './util.js';
import { wgsToWorld } from './rdnew.js';

const ARRIVE_R = 5.5;
const RESULT_S = 3;

const GOOD_SAY = ['Juist.', 'Dat klopt.', 'Netjes.'];
const BAD_SAY = ['Dat staat er net niet.', 'Helaas, de volgende.', 'Bijna.'];

function makeJob(spec) {
  let panel = null;
  const ensurePanel = () => panel || (panel = createChoicePanel(sidejobProfiel(spec.id).accent || spec.color));
  const closePanel = (c) => { if (panel) panel.hide(); if (c) c.data.open = false; };
  const spot = (map) => {
    const s = namedBuildingSpot(map, spec.osmName || spec.building);
    if (s) return { x: s.x, y: s.y, name: spec.building };
    // the building is not in the loaded tiles by name: its approximate real spot (keuzewerk.js wgs), not the Grote Markt for every job
    const [fx, fy] = spec.wgs ? wgsToWorld(spec.wgs[0], spec.wgs[1]) : [100, 76];
    const o = map.findOpenSpawn(fx, fy, 80);
    return { x: o ? o.x : fx, y: o ? o.y : fy, name: spec.building };
  };
  // S1 (#1468): de eerste ronde is aan de balie; daarna wacht elke bezoeker op een eigen plek in de straten eromheen, 150-260 m van de
  // vorige. Lukt dat niet (geen straat met een naam in de buurt), dan is het weer de balie, als die ver genoeg is; anders de verste
  // straat die wel gevonden is.
  const nextSpot = (c, prev) => {
    const map = c.world.map;
    const [r0, r1] = KEUZE_NEXT_DIST;
    for (const [a, b] of [[r0, r1], [r0, r1 * 1.4]]) {
      const rp = randomStreetPoint(map, prev.x, prev.y, a, b, { cats: ['normal', 'minor', 'major'] });
      if (rp && dist(rp.x, rp.y, prev.x, prev.y) >= r0 * 0.95) return { x: rp.x, y: rp.y, name: rp.name, visit: true };
    }
    return spot(map);
  };
  const paintQuestion = (c) => {
    const d = c.data;
    const q = d.questions[Math.min(d.qi, d.questions.length - 1)];
    const shown = d.phase === 'answered';
    ensurePanel().set({
      kicker: `${spec.say.deskTitle} · VRAAG ${Math.min(d.qi + 1, d.questions.length)} VAN ${d.questions.length}`,
      text: q.q,
      options: q.options.map((o, i) => ({ key: String(i + 1), label: o.text, cls: shown ? (o.ok ? 'good' : d.picked === i ? 'bad' : '') : '' })),
      flash: shown ? (q.options[d.picked].ok ? pick(GOOD_SAY) : pick(BAD_SAY)) : '',
      bad: shown && !q.options[d.picked].ok,
      help: `${keycap('1')}${keycap('2')}${keycap('3')} antwoord · ${keycap('BACKSPACE')} weglopen`,
    });
  };
  const paintResult = (c) => {
    const d = c.data;
    ensurePanel().set({
      kicker: `${spec.say.deskTitle} · KLAAR`,
      text: `${d.right} van ${d.questions.length} vragen goed`,
      flash: d.pay.verdict,
      bad: d.right < d.questions.length,
      help: '',
    });
  };

  return {
    id: spec.id,
    name: spec.name,
    color: spec.color,
    glyph: spec.id,
    boss: spec.boss,
    kicker: 'Zijmissie',
    noIntro: false,
    allowWanted: false,
    blurb: spec.blurb,
    tagline: spec.tagline,
    intro: spec.intro,

    anchor(map) { const s = spot(map); return { x: s.x, y: s.y }; },

    start(c) { c.data.lastQs = []; return true; },

    round(c) {
      const d = c.data;
      closePanel(c);
      d.questions = pickKeuzeRound(spec.id, Math.random, d.lastQs);
      d.lastQs = d.questions.map((q) => q.q);
      d.dest = c.round > 0 && d.dest ? nextSpot(c, d.dest) : spot(c.world.map);
      if (d.dest.visit) c.msg(`Volgende bezoeker: ${d.dest.name}.`, 3);
      d.phase = 'carry';
      d.qi = 0; d.right = 0; d.picked = null; d.resultT = 0; d.help = 0;
    },

    update(dt, c) {
      const { world } = c;
      const d = c.data, p = hoofdspeler(world), input = world.input;
      if (d.phase !== 'carry') world.minigameUntil = world.time + 0.25;
      if (d.phase === 'carry') {
        if (input.wasPressed('backspace')) { input.consume('backspace'); c.skip('Je laat het even liggen. Een nieuwe ronde komt eraan.'); return; }
        if (dist(p.x, p.y, d.dest.x, d.dest.y) <= ARRIVE_R && !p.inVehicle) {
          d.phase = 'ask';
          c.msg(d.dest.visit ? keuzeVisitSay(spec) : spec.say.arrive, 4.5);
          ensurePanel().show();
          d.open = true;
          paintQuestion(c);
        }
        return;
      }
      if (d.phase === 'ask') {
        if (input.wasPressed('backspace')) { input.consume('backspace'); bijbaanStemStop(c); closePanel(c); c.skip('Je loopt weg. Het gesprek wordt later voortgezet.'); return; }
        const q = d.questions[d.qi];
        // Samen spelen (G17, #1460): wie J zei stemt mee over het antwoord (bijbaanstem.js); zonder meespelers kies je zelf, zoals altijd
        const stem = bijbaanStemStap(c, `${c.round}|${d.qi}`, q.options.map((o) => o.text), q.q, dt);
        let gekozen = stem.vote ? stem.index : null;
        if (!stem.vote) for (let i = 0; i < q.options.length; i++) {
          const k = String(i + 1);
          if (input.wasPressed(k)) { input.consume(k); gekozen = i; break; }
        }
        if (gekozen != null) {
          d.picked = gekozen;
          if (q.options[gekozen].ok) d.right++;
          d.phase = 'answered';
          d.resultT = 1.4;
          paintQuestion(c);
          return;
        }
        if (dist(p.x, p.y, d.dest.x, d.dest.y) > ARRIVE_R + 12 || p.inVehicle) { bijbaanStemStop(c); closePanel(c); d.phase = 'carry'; }
        return;
      }
      if (d.phase === 'answered') {
        d.resultT -= dt;
        paintQuestion(c);
        if (d.resultT <= 0) {
          d.qi++;
          d.picked = null;
          if (d.qi >= d.questions.length) { d.phase = 'result'; d.resultT = RESULT_S; d.pay = keuzePay(spec.id, d.right, d.questions.length); paintResult(c); }
          else { d.phase = 'ask'; paintQuestion(c); }
        }
        return;
      }
      if (d.phase === 'result') {
        d.resultT -= dt;
        paintResult(c);
        if (d.resultT <= 0) {
          closePanel(c);
          const pay = d.pay;
          c.complete({ base: pay.base, tip: pay.tip + hulpTip('balie', d.help), flawless: pay.flawless, text: pay.verdict });
        }
      }
    },

    // Samen spelen (#683): de tweede balie neemt een klant over (E), elke klant is extra fooi voor beiden. Sinds S4b (#1481) geldt
    // dit voor alle tien de kantoorklussen, en alleen voor een helper die bij de bezoeker staat (niet van overal in de stad).
    helperActie(c, h) {
      const d = c.data;
      if (d.phase !== 'ask' && d.phase !== 'answered') return false;
      if (h && Number.isFinite(h.x) && Number.isFinite(h.y) && d.dest && dist(h.x, h.y, d.dest.x, d.dest.y) > ARRIVE_R + 12) {
        if (h.slot >= 1 && c.world.coopMeld) c.world.coopMeld(h.slot, `Loop eerst naar ${d.dest.visit ? 'de bezoeker' : d.dest.name}.`);
        return false;
      }
      const r = hulpStap(d.help);
      if (!r.ok) return false;
      d.help = r.help;
      c.msg('De tweede balie neemt een klant over. Extra fooi: €' + hulpTip('balie', r.help) + '.', 3);
      return true;
    },

    view(c) {
      const d = c.data;
      if (!d.dest) return {};
      return {
        marker: d.phase !== 'result' ? { x: d.dest.x, y: d.dest.y } : null,
        help: d.phase === 'ask',
        progress: `Ronde ${c.streak + 1}${c.earned ? ` · verdiend ${euro(c.earned)}` : ''}`,
        goal: { label: d.dest.visit ? `Bezoeker: ${d.dest.name}` : d.dest.name, desc: d.phase === 'ask' || d.phase === 'answered' ? 'Beantwoord de vragen' : d.dest.visit ? 'Loop naar de bezoeker' : `Loop naar ${d.dest.name}` },
      };
    },

    stop(c) {
      bijbaanStemStop(c);
      closePanel(c);
      c.msg(spec.say.quit, 3);
    },
  };
}

export const loket = makeJob(KEUZE_JOBS.loket);
export const studiestaat = makeJob(KEUZE_JOBS.studiestaat);
export const vigilantia = makeJob(KEUZE_JOBS.vigilantia);
export const promotie = makeJob(KEUZE_JOBS.promotie);
export const kamerkoning = makeJob(KEUZE_JOBS.kamerkoning);
export const wolkenhal = makeJob(KEUZE_JOBS.wolkenhal);
export const helix = makeJob(KEUZE_JOBS.helix);
export const niemeyer = makeJob(KEUZE_JOBS.niemeyer);
export const bernard = makeJob(KEUZE_JOBS.bernard);
export const energielabel = makeJob(KEUZE_JOBS.energielabel);

