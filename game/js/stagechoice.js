// The `choice` stage of a stages mission (missions.js): a conversation puzzle at the top of the screen,
// built on the same panel as the text jobs (choicepanel.js). Used by the new arc's akte 4:
//   M18 Wie draaide de camera's uit?   the intake at Wiebelwerk: a wrong answer makes the account manager suspicious
//   M21 Tessa's wagon                  one round, the car or the ball (the ball is the way out: the wagon rolls away)
//   M26 de jury                       the jury's two questions (a wrong answer costs points, never the mission)
//   M29 de lange tafel                where the long table goes; Willemien answers, nothing else changes (owner 10-12)
//
// #962: een keuze is een kort gesprek, geen verhaal op zich. De verhalende keuzes van M21
// (de vrienden bij Tinus' schuur) zijn een scène geworden; hier blijven de momenten waar de
// speler echt iets kiest. wrongFails is optioneel: zonder die waarde kan een fout antwoord
// de missie niet meer laten mislukken (het kost alleen de argwaan-tags).
// st { kind: 'choice', kicker, rounds: [round], wrongFails, wrongText }
//   round  { who, text, rule, options: [option], hold }   who = the speaker shown above the line
//   option { label, ok, reply, fail }                     ok === false counts as wrong; reply is shown after the pick;
//                                                          fail: ends the mission with that reason (the wrong way out)
//   option.replyWho                                        the reply is a spoken line of that speaker (lines-bank, like the
//                                                          question); it stands in the panel text, so a guest reads it too
// Keys 1-3 pick. Nothing here imports game code but the panel; the stage state lives in S (missions.js).
import { menuSound } from './menusound.js';
import { haakUi } from './sfx/haken.js';
import { createChoicePanel, keycap } from './choicepanel.js';
import { neemPaneelDruk } from './coopgast.js'; // de toets van een gast bij de gastheer (#525)

const REPLY_S = 2.6;
// a spoken reply stays as long as it takes to say it (about 0.4 s a word, at least REPLY_S)
export const replySeconds = (o) => (o.replyWho && o.reply ? Math.max(REPLY_S, 1 + o.reply.split(/\s+/).length * 0.4) : o.reply ? REPLY_S : 0.5);
let panel = null;

const ensure = () => panel || (panel = createChoicePanel('#d9a441'));

export function closeChoice() {
  if (panel) panel.hide();
}

export function enterChoice(S) {
  S.ci = 0;
  S.cphase = 'ask';
  S.wrong = 0;
  S.picks = [];
  S.replyT = 0;
  S.askT = 0;
  S.askSpoken = -1; // #735: de ronde waarvan de vraag al is voorgelezen
  S.coopRonde = -1; // #686: de eerste ronde opent zijn eigen stemming
  S.coopStem = null;
}

// #735: de vraag van de gesprekspartner klinkt (lines-bank, de spreker via SPEAKER_ALIAS in voicebank.js); zonder opname
// of zonder geluid (tests) blijft het stil en staat de tekst er toch. De module laadt lui: dit bestand importeert geen spelcode.
function speakLine(who, text) {
  import('./linevoice.js').then(({ lineVoiceFor }) => {
    const v = lineVoiceFor(who, text);
    return v && import('./audio.js').then(({ playLineVoice }) => playLineVoice(v.src, v.dur, 'job'));
  }).catch(() => {});
}
function speakAsk(S, round) {
  if (!round.who || S.askSpoken === S.ci) return;
  S.askSpoken = S.ci;
  speakLine(round.who, round.text);
}

function paint(st, S, round) {
  const total = st.rounds.length;
  const reply = S.cphase === 'reply' ? S.reply : null;
  ensure().set({
    kicker: `${st.kicker || 'Gesprek'}${total > 1 ? ` · ${Math.min(S.ci + 1, total)} VAN ${total}` : ''}`,
    text: reply && reply.who ? `${reply.who}: ${reply.text}` : (round.who ? `${round.who}: ` : '') + round.text,
    rule: round.time && S.cphase === 'ask' ? `${round.rule ? round.rule + ' · ' : ''}nog ${Math.max(0, Math.ceil(round.time - (S.askT || 0)))} s` : round.rule || '',
    options: round.options.map((o, i) => ({ key: String(i + 1), label: o.label, cls: reply ? (i === S.pickedI ? (o.ok === false ? 'bad' : 'pick') : '') : '' })),
    flash: reply && !reply.who ? reply.text : '',
    bad: !!reply && reply.bad,
    help: reply ? '' : round.options.map((_, i) => keycap(String(i + 1))).join('') + ' kies',
  });
}

// The rules, without the panel: one frame of the stage. `key` is the option key pressed this frame ('1'-'3') or null.
// Returns 'done', { fail: reason } or null; S.cphase is 'ask' or 'reply' (S.reply is the line to show).
export function stepChoice(st, S, key, dt) {
  const round = st.rounds[Math.min(S.ci, st.rounds.length - 1)];
  if (S.cphase === 'ask' && round.time) {
    // an answer under time pressure: the clock picks `timeoutPick` (default the last answer) when it runs out
    S.askT = (S.askT || 0) + dt;
    if (!key && S.askT > round.time) key = String(round.timeoutPick || round.options.length);
  }
  if (S.cphase === 'ask') {
    const i = key ? Number(key) - 1 : -1;
    if (i >= 0 && i < round.options.length) {
      const o = round.options[i];
      S.pickedI = i;
      S.picks.push(i);
      if (o.ok === false) S.wrong++;
      S.reply = { text: o.reply || '', bad: o.ok === false, who: (o.reply && o.replyWho) || null };
      S.cphase = 'reply';
      S.replyT = replySeconds(o);
      S.pendingFail = o.fail || (st.wrongFails && S.wrong >= st.wrongFails ? st.wrongText || 'je viel door de mand' : null);
    }
    return null;
  }
  S.replyT -= dt;
  if (S.replyT > 0) return null;
  if (S.pendingFail) return { fail: S.pendingFail };
  S.ci++;
  S.askT = 0;
  S.cphase = 'ask';
  return S.ci >= st.rounds.length ? 'done' : null;
}

// #686: de groepsstemming van één keuze-ronde, zonder DOM (zo testbaar): de host opent de stemming bij het
// begin van de ronde, telt zijn eigen stem en die van de gasten (die komen via coopnet als paneel-bericht), en
// geeft de toets van de winnende optie terug zodra iedereen stemde of de tijd om is. Zonder gasten start er
// geen stemming en kiest de opener direct, zoals voorheen. Geeft { vote, key }: vote = er loopt/er was een
// stemming deze ronde; key = de gekozen optietoets (of null zolang de stemming loopt).
export function stemStap(world, S, round, dt) {
  const opties = (round.options || []).map((o) => o.label);
  if (!opties.length) return { vote: false, key: null };
  if (S.coopRonde !== S.ci) {
    S.coopRonde = S.ci;
    const fallback = Math.max(0, Math.min(opties.length - 1, Number(round.timeoutPick || opties.length) - 1));
    S.coopStem = typeof world.coopKeuzeBegin === 'function' ? world.coopKeuzeBegin(opties, (round.who ? `${round.who}: ` : '') + (round.text || ''), fallback) : null;
  }
  if (!S.coopStem) return { vote: false, key: null };
  if (typeof world.coopKeuzeAntwoord === 'function' && world.input && typeof world.input.wasPressed === 'function') {
    for (let i = 0; i < opties.length; i++) {
      const k = String(i + 1);
      if (world.input.wasPressed(k)) { if (typeof world.input.consume === 'function') world.input.consume(k); world.coopKeuzeAntwoord(i); }
    }
  }
  const u = typeof world.coopKeuzeTik === 'function' ? world.coopKeuzeTik(dt) : null;
  if (u == null) return { vote: true, key: null };
  S.coopStem = null;
  return { vote: true, key: String(u + 1) };
}

// per frame while the stage runs (missions.js). Returns 'done', { fail: reason } or null.
export function updateChoice(dt, world, st, S) {
  const p = ensure();
  if (!p.open) p.show();
  world.minigameUntil = world.time + 0.25;
  let key = null, stepDt = dt;
  if (S.cphase === 'ask') {
    const round = st.rounds[Math.min(S.ci, st.rounds.length - 1)];
    const geldig = (k) => round.options.some((o, i) => String(i + 1) === k);
    speakAsk(S, round);
    // #686: met meer spelers kiest de groep via een stemming. Loopt die, dan leest niemand hier direct een
    // antwoord: de uitslag komt pas als de stemming klaar is. De eigen tijdslimiet van de ronde staat dan
    // stil; de stemming heeft zijn eigen tijd (coopgroep.js KEUZE_SEC) en valt daarna terug op timeoutPick.
    const stem = stemStap(world, S, round, dt);
    if (stem.vote) {
      key = stem.key;
      if (!key) stepDt = 0;
    } else {
      // Samen spelen (#525): eerst wat een gast bij de gastheer indrukte, dan de toetsen van dit apparaat. De keuze is
      // van de groep; elke meespeler telt. Een register van een heeft geen wachtrij en verandert dus niets.
      key = neemPaneelDruk(world, 'choice').find(geldig) || null;
      if (!key) for (let i = 0; i < round.options.length; i++) {
        const k = String(i + 1);
        if (world.input.wasPressed(k)) { world.input.consume(k); key = k; break; }
      }
    }
  }
  if (key && !haakUi('ui_confirm')) menuSound('select'); // the answer, heard like every menu's choice (#413); SFX ronde 6: a recording of the map, the menu click is the fall-back
  const was = S.cphase;
  const r = stepChoice(st, S, key, stepDt);
  if (was === 'ask' && S.cphase === 'reply' && S.reply && S.reply.who) speakLine(S.reply.who, S.reply.text); // M29: Willemien answers
  if (r) { closeChoice(); if (typeof world.coopKeuzeStop === 'function') world.coopKeuzeStop(); return r; }
  paint(st, S, st.rounds[Math.min(S.ci, st.rounds.length - 1)]);
  return null;
}
