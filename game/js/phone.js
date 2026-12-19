import { devWarn } from './devwarn.js';
import { hoofdspeler } from './players.js';
import { dayState } from './daynight.js';
import { phoneReaction } from './bellenreactie.js'; // golf4-g2: wie je belt noemt eerst je wanted, je naam in de stad of het uur
import { reputationScore } from './reputationlive.js';
import { sfxEvent } from './sfx/haken.js';
// The phone: Tammo and Tessa's foldable, the Pixie Vouw 11. Unfolded it IS
// the pause menu (pausemenu.js draws the frame); this module fills its
// Telefoon section: Contacten (calls with an action or two) and Berichten
// (texts, calls and Kiekdoar news from world.phoneHistory, per sender, with
// unread counts). Incoming calls and texts are phonefeed.js (the folded cover
// screen); Esc while one is up opens its thread here.
import { dualHtml } from './subtitles.js';
import { speakerHtml } from './speakers.js';
import { noteSpoken, CHARACTERS, hasMet } from './characters.js';
import { initCinematics, updateCinematics, cinematicPausesGameplay } from './cinematics.js';
import { getNextMission } from './missions.js';
import { getMissionList } from './missionquery.js';
import { playMission, isPlayAheadOpen } from './todo.js';
import { isHelpOfferOpen } from './assistlive.js';
import { isRecapOpen } from './recapstate.js';
import { loadHeld } from './loadlogic.js';
import { zachtePauze } from './coopgroep.js';
import { checkPhoneWhileMoving } from './trafficlaw.js';
import { isPauseMenuOpen, isPhoneOpen, isPhoneInHand, openPauseMenu, closePauseMenu } from './pausestate.js';
export { isPhoneOpen };
import { setUserWaypoint } from './routing.js';
import { storyFlag } from './storyquery.js';
import { getHeroCar } from './hud_panel.js';
import { getGarageList, deliverOwnedVehicle } from './ownedvehicles.js';
import { taxiAanbod, belTaxi } from './telefoondienstlive.js'; // #1626
import { klussenPerWijk } from './wijkklussen.js'; // #1671
import { rondeAanbod, rondeBezig, startRonde, stopRonde } from './overlastrondelive.js'; // #1671
import { nieuweDeelStaat, rechtVan, zetDeelRecht, wisselRecht, RECHT_TEKST } from './coopbezit.js';
import { initGarageStyles } from './garageui.js';
import { lineVoiceFor } from './linevoice.js';
// phone talk is a call on the speech.js channel
import { playContactVoice as playBanterVoice, stopContactVoice as stopBanterVoice } from './audio.js';
import { HERO_REPLACE_FEE as GARAGE_PRICE } from './economy.js';
import { senderOf, bodyOf, appNaam, LEEG } from './phoneapp.js';
import { dsButtonKey, KNOP_TOETSEN } from './dsbutton.js';
import { escapeHtml as esc } from './htmlescape.js';

const RING_TIME = 0.9;
const MAX_DELIVER = 3;

let world = null;
// the call in progress: { contact, phase: 'ringing' | 'talk', t, line, actions, offer }
let call = null;
let callIdx = -1;
let note = '';
let panelRef = null;
let api = null;

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const initials = (name) => String(name).replace(/\(.*\)/, '').trim().split(/\s+/).map((s) => s[0]).slice(0, 2).join('').toUpperCase();

function buddyName(w) {
  return w.companion && w.companion.character === 'anita' ? 'Tessa' : w.companion ? 'Tammo' : hoofdspeler(w)?.character === 'tammo' ? 'Tessa' : 'Tammo';
}

function contacts(w) {
  return [
    { id: 'buddy', name: buddyName(w), sub: 'Maat', talk: buddyTalk },
    { id: 'berend', name: 'Berend Bos', sub: 'Opdrachtgever', talk: berendTalk },
    { id: 'garage', name: 'Garage Knalpot', speaker: 'Henk', sub: 'Henk, auto’s & excuses', talk: garageTalk },
    { id: 'wacht', name: 'Buurtwacht Grunn', sub: 'De Overlastronde', talk: wachtTalk },
    { id: 'taxi', name: 'Taxicentrale Grunn', sub: 'Een taxi laten komen', talk: taxiTalk },
    { id: 'mam', name: 'Mam', sub: 'Thuis', talk: mamTalk },
    ...(storyFlag('jelle') ? [{ id: 'jelle', name: 'Jelle Terpstra', sub: 'De Fryske Snackkening', talk: jelleTalk }] : []),
  ];
}

function buddyTalk(w) {
  const c = w.companion;
  const near = c && Math.hypot(c.x - hoofdspeler(w).x, c.y - hoofdspeler(w).y) < 15;
  if (near) return { line: pick(['Ik sta letterlijk naast je. Draai je eens om.', 'Waarom bel je mij? Ik zie je gewoon staan, gek.']) };
  return {
    line: pick([
      'Heb je eierballen gehaald? Nee? Waarom bel je dan?',
      'Moi! Kun je niet gewoon appen, net als ieder normaal mens?',
      'Sinds ik jou ken heb ik geen rustige dag meer gehad in Grunn.',
    ]),
    actions: c ? [{ label: 'Zoek op kaart', primary: true, run: () => { setUserWaypoint(c.x, c.y, buddyName(w)); flashAndClose(`${buddyName(w)} staat op Waarzit`); } }] : [],
  };
}

// #1671: het klussenbord per wijk (wijkklussen.js): de dichtstbijzijnde klus in de wijk waar je staat, met de stem van die wijk.
function wijkKlusActie(w, list, idx, c) {
  try {
    const punten = (w.map && w.map.meta && w.map.meta.neighbourhoodPoints) || [];
    const p = hoofdspeler(w);
    const rijen = klussenPerWijk(list.filter((m) => m.start && !m.done).map((m) => ({ id: m.index, x: m.start.x, y: m.start.y })), punten, p);
    const hier = rijen.find((r) => r.hier && r.klussen.length);
    if (!hier || hier.klussen[0].id === idx) return [];
    return [{ label: `Bijbaan in ${hier.wijk}`, run: () => { c.offer = hier.klussen[0].id; talk(c); } }];
  } catch (e) { return []; }
}

function berendTalk(w, c) {
  const next = getNextMission();
  if (!next) return { line: 'Het Klusjesbord is leeg. Zelfs ik heb niks. Kom mor later.' };
  if (next.active) return { line: 'Je bent al bezig. Eerst afmaken.' };
  // Samen spelen (#1565): een gast kiest zijn klus aan de telefoon zoals ieder ander (doel en route); beginnen doet hij bij het startpunt met E (#452).
  const list = getMissionList();
  const idx = c.offer != null ? c.offer : next.index;
  const m = list[idx];
  const done = m.done ? ' Al eens gedaan, dus klusloon. Geld is geld.' : '';
  const needs = m.needs ? ` Maar eerst: ${m.needs}` : '';
  return {
    line: `Nieuw op het Klusjesbord. Kom mor. Klusje: "${m.label}". €${m.pay}, contant.${done}${needs}`,
    actions: [
      // a later story mission asks first (todo.js); the menu closes for that question
      { label: 'Bijbaan aannemen', primary: true, run: () => { closePauseMenu(); playMission(w, idx, () => w.addMessage(`Route naar ${m.label}`, 3)); } },
      ...wijkKlusActie(w, list, idx, c),
      { label: 'Andere bijbaan', run: () => { c.offer = (idx + 1) % list.length; talk(c); } },
    ],
  };
}

// Samen spelen (#449): deel je dit voertuig met de groep waarin je speelt?
// De bezorging zelf gaat via "Breng de ..." en de gastheer zet de kopie neer.
function deelActie(w, id, naam) {
  const staat = w.coopBezit || (w.coopBezit = nieuweDeelStaat());
  const recht = rechtVan(staat, id);
  return {
    label: `Delen: ${RECHT_TEKST[recht] || RECHT_TEKST.iedereen}`,
    run: () => {
      const na = zetDeelRecht(staat, id, wisselRecht(recht));
      flashAndClose(na === 'ik' ? `Je ${naam} is weer alleen van jou` : `Je ${naam} deel je met de groep`);
    },
  };
}

// Henk: the hero car on the map or a new one, and any owned vehicle brought round.
function garageTalk(w) {
  const lijst = getGarageList(w);
  const hero = getHeroCar(w);
  const escapade = lijst.find((x) => x.hero);
  const actions = [];
  let line;
  if (hero && hoofdspeler(w)?.inVehicle === hero) line = 'Je zit er nu in, slimmerik. Hoor ik ’m nou rammelen?';
  else if (hero) {
    line = 'Je Escapade staat nog netjes waar je ’m liet. Zal ik ’m op je kaart zetten?';
    actions.push({ label: 'Zet op kaart', primary: true, run: () => { setUserWaypoint(hero.x, hero.y, 'Jouw auto'); flashAndClose('Je auto staat op Waarzit'); } });
  } else {
    line = `Afgeschreven? Wéér? Voor €${GARAGE_PRICE} zet ik een nieuwe bij je neer.`;
    actions.push({
      label: `Bezorgen (€${GARAGE_PRICE})`, primary: true,
      run: () => {
        if (w.money < GARAGE_PRICE) return say('Geen geld, geen Escapade. Zo werkt dat hier.');
        const res = deliverOwnedVehicle(w, 'hero');
        if (!res.ok) return say(res.text);
        closePauseMenu();
      },
    });
  }
  if (w.coopRole === 'client' && escapade && !escapade.lost) actions.push(deelActie(w, 'hero', 'Escapade'));
  let n = 0;
  for (const e of lijst) {
    if (e.hero || n >= MAX_DELIVER || ['driving', 'locked', 'forsale'].includes(e.status)) continue;
    n++;
    actions.push({
      label: `Breng de ${e.model || e.label} (${e.feeLabel})`,
      run: () => { const res = deliverOwnedVehicle(w, e.id); if (res.ok) closePauseMenu(); else say(res.text); },
    });
    if (w.coopRole === 'client') actions.push(deelActie(w, e.id, e.model || e.label));
  }
  return { line, actions };
}

function jelleTalk() {
  // after the story (postgame.js): the friendly rival wants a rematch
  const pg = world && world.postgame && world.postgameActions;
  if (pg) {
    const offers = pg.offers().filter((o) => o.id !== 'fjord').sort((a, b) => a.dist - b.dist);
    const o = offers[0];
    return {
      line: pick([
        'Moai, Grinzers! Revanche? Elf bruggen, een fierljep of een skûtsje. Kies mar.',
        'Ik heb geoefend, hear. Deze keer win ik. Wis en wrachtich.',
        'Mijn mem zegt: Jelle, laat die Grinzers maar winnen. Maar mijn mem is er niet.',
      ]),
      actions: o ? [{ label: `Zoek ${o.name}`, primary: true, run: () => { setUserWaypoint(o.x, o.y, o.where); flashAndClose(`${o.name} staat op je kaart`); } }] : [],
    };
  }
  return {
    line: pick([
      'Moai! Jullie hebben mijn kaartje gevonden? Tige tank voor het wachten.',
      'Grunn is een aardig groot dorp. Mar wat Grunn kin, kin Fryslân better.',
      'De Eierbal? Nooit van gehoord. Oant sjen op Gronings Ontzet!',
    ]),
  };
}

// #1626: een taxi laten komen (telefoondienstlive.js): voorrijkosten naar de afstand tot de dichtstbijzijnde standplaats, wachttijd erbij.
function taxiTalk(w) {
  const plan = taxiAanbod(w);
  if (!plan.mag) return { line: plan.reden === 'Je taxi is al onderweg' ? `Je taxi is al onderweg, nog zo'n ${plan.wacht} seconden.` : `${plan.reden}. Bel straks nog een keer.` };
  return {
    line: `Taxicentrale Grunn. We sturen er een. ${plan.tekst}. Zal ik hem laten komen?`,
    actions: [{ label: `Taxi laten komen (€${plan.prijs})`, primary: true, run: () => { const r = belTaxi(w); if (r.ok) flashAndClose(r.text); else say(r.text); } }],
  };
}

// #1671: de Overlastronde (overlastrondelive.js): vijf wijken, een kwartier, een boekje met regels die steeds absurder worden.
function wachtTalk(w) {
  const a = rondeAanbod(w);
  if (rondeBezig(w)) return { line: `Je loopt al een ronde. ${a.reden}`, actions: [{ label: 'Ronde stoppen', run: () => { stopRonde(w); flashAndClose('De ronde is gestopt'); } }] };
  if (!a.mag) return { line: `${a.reden}.` };
  return { line: 'Buurtwacht Grunn. Wij melden overlast die er niet is, strikt volgens het boekje. Vijf wijken, een kwartier, €12 per melding. Doe je mee?', actions: [{ label: 'Ronde beginnen', primary: true, run: () => { const r = startRonde(w); if (r.ok) flashAndClose(r.text); else say(r.text); } }] };
}

function mamTalk() {
  return {
    line: pick([
      'Heb je wel een jas aan? Het waait weer flink in Grunn.',
      'Ik zag je op Kiekdoar. Ik zeg niks. Je vader zag het ook.',
      'Kom je zondag eten? Er is hutspot. En neem die Tessa ook mee.',
    ]),
  };
}

function flashAndClose(msg) {
  if (world) world.addMessage(msg, 3);
  hangUp();
  closePauseMenu();
}

function say(text) {
  if (!call) return;
  call.line = text;
  call.actions = call.actions.filter((a) => a.hangup);
  renderDetail(true);
}

function talk(c) {
  const res = c.contact.talk(world, c) || {};
  c.phase = 'talk';
  c.line = res.line || '';
  if (c.line && !c.reageerde && c.contact.id !== 'jelle') { // golf4-g2: één keer per gesprek, de stem van Jelle blijft ongemoeid
    c.reageerde = true;
    try { const r = phoneReaction(c.contact.id, { wanted: world.wanted || 0, score: reputationScore(), hour: dayState(world).hour }); if (r) c.line = `${r} ${c.line}`; } catch (e) { devWarn('phone', e); /* een reactie mag het gesprek niet breken */ }
  }
  c.actions = [...(res.actions || []), { label: 'Ophangen', hangup: true, run: () => { hangUp(); renderDetail(true); } }];
  if (c.line) noteSpoken(world, c.contact.speaker || c.contact.name);
  // Jelle answers in his own voice (the lines manifest)
  const v = c.contact.id === 'jelle' && lineVoiceFor('Jelle Terpstra', c.line);
  if (v) playBanterVoice(v.src);
  renderDetail(true);
}

function hangUp() {
  if (call) stopBanterVoice();
  call = null;
}

// --- Berichten: world.phoneHistory per sender ----------------------------------------------

export function phoneUnread(w = world) {
  return ((w && w.phoneHistory) || []).filter((e) => !e.read).length;
}

// Alles wat nog ongelezen is, met de afzender erbij (#603): één lijst bovenaan Verhaal >
// Personages, zodat een gemist bericht niet per personage gezocht hoeft te worden.
export function unreadInbox(w = world) {
  return ((w && w.phoneHistory) || []).filter((e) => !e.read).map((e) => {
    const from = senderOf(e);
    return { from, id: characterForSender(from), at: e.at || '', body: bodyOf(e) };
  });
}

// --- Verhaal > Personages (#430): de berichten, sms's, app-teksten en gesprekken staan bij het personage zelf; wat van niemand
// is (nieuws, meldingen, een contact dat geen personage is) staat onder Overig. De telefoon is geen eigen onderdeel meer.
export const OVERIG = '__overig';

function callHtml() {
  const c = call;
  const name = c.contact.name;
  // Eén gele hoofdknop per scherm: alleen de eerste primaire actie is geel, de rest is papier of gevaar.
  let geel = false;
  const knop = (a) => {
    if (a.hangup) return 'ds-z-knop ds-z-knop--gevaar';
    if (a.primary && !geel) { geel = true; return 'ds-z-knop'; }
    return 'ds-z-knop ds-z-knop--secundair';
  };
  const acts = c.phase === 'talk' ? c.actions.map((a, i) => `<button type="button" class="${knop(a)}" data-ph-act="${i}">${esc(a.label)}</button>`).join('') : '';
  return `<div class="pt-kaart ds-zeef"><div class="pt-kop"><span class="pt-av">${esc(initials(name))}</span><div class="pt-wie"><span class="ds-z-chip ${c.phase === 'ringing' ? 'ds-z-chip--primair' : 'ds-z-chip--succes'}">${c.phase === 'ringing' ? `${esc(appNaam('bel'))} rinkelt…` : 'Aan de lijn'}</span><h2 class="pt-naam">${esc(name)}</h2></div></div>` +
    (c.phase === 'talk' && c.line ? `<p class="pt-bubbel ds-z-kaart ds-z-kaart--recht">${speakerHtml(c.contact.speaker || name)}${dualHtml(c.line)}</p>` : '') +
    (acts ? `<div class="pt-acts">${acts}</div>` : '') + '</div>';
}

function renderDetail(focusActs = false) {
  const panel = panelRef;
  if (!panel || !panel.isConnected) return;
  const aside = panel.querySelector('.td-detail');
  if (!aside) return;
  aside.innerHTML = call ? callHtml() : note ? `<p class="pt-hulp">${esc(note)}</p>` : '';
  for (const b of panel.querySelectorAll('[data-ph-contact]')) {
    const on = !!call && Number(b.dataset.phContact) === callIdx;
    if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  }
  if (focusActs && call && call.phase === 'talk') {
    const active = document.activeElement;
    const keep = active && panel.contains(active) && !active.closest('.td-detail') && !active.dataset.phContact;
    const first = aside.querySelector('[data-ph-act]');
    if (first && !keep) first.focus({ preventScroll: true });
  }
}

const lc = (x) => String(x || '').toLowerCase();
// het personage (dat je kent) bij een afzender of contactnaam, of null
function characterOf(name) {
  const n = lc(name);
  const c = CHARACTERS.find((ch) => lc(ch.name) === n || ch.speakers.some((sp) => lc(sp) === n) || lc(ch.name).split(' ')[0] === n);
  return c && hasMet(c.id) ? c.id : null;
}
export const characterForSender = (name) => characterOf(name) || OVERIG;
export function phoneUnreadFor(w, id) {
  return ((w && w.phoneHistory) || []).filter((e) => !e.read && characterForSender(senderOf(e)) === id).length;
}
function markReadFor(id) {
  for (const e of (world && world.phoneHistory) || []) if (characterForSender(senderOf(e)) === id) e.read = true;
}
// Alleen de nieuwste regel per afzender, niet de hele geschiedenis: het teruglezen van alles
// wat je ooit kreeg voegde niets toe en maakte het personagescherm een muur van tekst. Wat je
// miste staat in de ongelezen-teller; wat je las hoeft niet bewaard te blijven in het menu.
function messagesHtml(id) {
  const all = (world && world.phoneHistory) || [];
  const items = all.filter((e) => characterForSender(senderOf(e)) === id);
  if (!items.length) return '';
  const laatste = items[0]; // phoneHistory is nieuwste-eerst (phonefeed.js)
  const from = senderOf(laatste);
  const app = appNaam(laatste.app || (from === 'Kiekdoar' ? 'sikkom' : 'bericht'));
  const kop = id === OVERIG ? `<h4 class="pt-van">${esc(from === 'Kiekdoar' ? 'Nieuws (Kiekdoar)' : from)}</h4>` : '';
  return '<div class="pt-draad ds-zeef">' + kop + `<div class="pt-bericht ds-z-kaart ds-z-kaart--recht"><span class="pt-tijd">${esc(app)}${laatste.at ? ' · ' + esc(laatste.at) : ''}</span><p class="ds-z-kaart__tekst">${dualHtml(bodyOf(laatste))}</p></div></div>`;
}
// Lege staat met persoonlijkheid (#998): alleen onder Overig, waar anders niets zou staan.
const leegHtml = (l) => `<div class="pt-draad ds-zeef"><div class="ds-z-leeg"><div class="ds-z-leeg__beeld" aria-hidden="true"></div><h4 class="ds-z-leeg__kop">${l.kop}</h4><p class="ds-z-leeg__tekst">${l.tekst}</p></div></div>`;
// Het blok onder een personage: bellen (als het een contact is) en het laatste bericht.
// De volledige geschiedenis wordt niet meer getoond (zie messagesHtml).
export function renderCharacterPhone(block, w, id) {
  if (!block) return;
  world = w;
  panelRef = block;
  block.dataset.phSub = 'personage';
  block.dataset.phChar = id;
  markReadFor(id);
  const bel = contacts(w).map((c, i) => ({ c, i })).filter(({ c }) => characterForSender(c.speaker || c.name) === id)
    .map(({ c, i }) => dsButtonKey({ label: id === OVERIG ? `Praat met ${c.name}` : 'Praat', toets: KNOP_TOETSEN.bevestig, klasse: 'ds-z-knop ds-z-knop--secundair pt-bel', attrs: `data-ph-contact="${i}" aria-label="Bel ${esc(c.name)}"${callIdx === i && call ? ' aria-current="true"' : ''}` })).join('');
  block.innerHTML = `<h3 class="pt-titel">${id === OVERIG ? 'Kletsmaar en contacten' : 'Kletsmaar'}</h3>${bel ? `<div class="pt-acts ds-zeef">${bel}</div>` : ''}<div class="td-detail ph-detail" aria-live="polite"></div>${messagesHtml(id) || (id === OVERIG && !bel ? leegHtml(LEEG.berichten) : '')}`;
  renderDetail();
}

// Clicks in the section; a: { rerender(keep) }.
export function phoneClick(e, w, panel, a) {
  world = w;
  api = a;
  const t = e.target;
  const ct = t.closest('[data-ph-contact]');
  if (ct) {
    const i = Number(ct.dataset.phContact);
    const c = contacts(w)[i];
    if (!c) return true;
    if (call && callIdx === i) { renderDetail(true); return true; }
    hangUp();
    note = '';
    callIdx = i;
    call = { contact: c, phase: 'ringing', t: 0, line: '', actions: [] };
    sfxEvent(w, 'phone_ringtone');   // SFX ronde 5: het rinkelen (UI-bus, alleen op je eigen scherm)
    renderDetail();
    for (const b of panel.querySelectorAll('[data-ph-contact]')) { if (b === ct) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
    return true;
  }
  const act = t.closest('[data-ph-act]');
  if (act) {
    const x = call && call.actions[Number(act.dataset.phAct)];
    if (x) x.run();
    if (!call && isPauseMenuOpen()) { const b = panel.querySelector(`[data-ph-contact="${callIdx}"]`); if (b) b.focus({ preventScroll: true }); }
    return true;
  }
  return false;
}

// The Steam trailer (trailer.js) showed the phone over a gameplay shot: now
// the unfolded phone on Te doen's nearby list (null closes it again).
export function trailerPhone(app) {
  if (!app) { closePauseMenu(); return; }
  openPauseMenu(app === 'berichten' ? 'telefoon' : 'todo', app === 'berichten' ? { sub: 'berichten' } : { view: 'dichtbij' });
}

export function initPhone(w) {
  world = w;
  initCinematics(w);
  initGarageStyles();
}

function refreshPause() {
  if (!world) return;
  // een filmpje dat iedereen ziet pauzeert voor iedereen (uiHard); de dialogen en andere schermen alleen voor jou (#452, coopgroep.js)
  const hard = cinematicPausesGameplay();
  world.uiHard = hard;
  zachtePauze(world, 'afspeelvooruit', isPlayAheadOpen());
  zachtePauze(world, 'hulpaanbod', isHelpOfferOpen());
  // loadHolds: screens that pause the world for as long as they are open; without it the pause lasted one frame (#1292)
  world.uiPaused = hard || isPlayAheadOpen() || isHelpOfferOpen() || isRecapOpen() || loadHeld(world); // loadHeld: the load screen, the travel scene and the tuning workshop (loadlogic.js)
}

let phoneWasOpen = false;
export function updatePhone(dt, w) {
  world = w;
  const open = isPhoneInHand(); // #1460: alleen Personages, niet de opdrachtenlijst of het dagboek
  if (open && !phoneWasOpen) checkPhoneWhileMoving(w);
  phoneWasOpen = open;
  updateCinematics(dt, w);
  refreshPause();
  if (call && !isPauseMenuOpen()) hangUp();
  if (call && call.phase === 'ringing') {
    call.t += dt;
    if (call.t >= RING_TIME) talk(call);
  }
}