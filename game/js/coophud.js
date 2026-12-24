// Samen spelen (#95): de kleine stukjes beeld rond een sessie. Een korte fade als de gast binnenkomt of vertrekt;
// de spelerslijst staat niet permanent in beeld maar bij Tab en in het pauzemenu (coopspelersui.js, #377).
// Niet in beeld bekeken.
import { updateSpelersOverlay } from './coopspelersui.js';
import { updatePhrasesRadial } from './multiplayerphrasesradial.js';
import { uitnodigingVorm, vormSleutel, MEEDOEN_WACHT } from './coopmeedoen.js';
import { beloningHtml } from './samenbeloning.js';
import { sendKey } from './input.js';
import { glyphHtml } from './keycap.js';
import { updateSamenHints } from './contexthints.js';
import { KICK_TEKST } from './multiplayerkick.js';
import { uitnodigingKaart } from './samenoverzicht.js';
import { activeCoopPrompt, COOP_PROMPT_PRIORITY } from './jnvraag.js';

export { activeCoopPrompt, COOP_PROMPT_PRIORITY };

let fadeEl = null;

// richting: 'in' (zwart naar beeld) of 'uit'
export function fadeFlash(richting = 'in') {
  if (typeof document === 'undefined') return;
  if (!fadeEl) {
    fadeEl = document.createElement('div');
    fadeEl.className = 'cp-fade';
    document.body.appendChild(fadeEl);
  }
  fadeEl.style.opacity = '1';
  setTimeout(() => { if (fadeEl) fadeEl.style.opacity = '0'; }, richting === 'in' ? 450 : 350);
}

// Elke frame vanuit main.js, alleen als er een sessie is: de lijst met spelers zolang Tab wordt ingedrukt.
export function updatePartnerChip(world) { updateSpelersOverlay(world); updatePhrasesRadial(world); updatePromptCard(world); updateSamenHints(world); }

// Single prioritized bottom-center prompt slot (.cp-meedoen): renders at most one card at a time
// in deterministic priority order (wacht > stem > meedoen > nodig).
let promptEl = null, promptWorld = null, stemId = null, stemT0 = 0;

function ensurePromptEl() {
  if (promptEl) return promptEl;
  promptEl = document.createElement('div');
  promptEl.className = 'cp-meedoen';
  promptEl.setAttribute('role', 'status');
  // de knoppen sturen dezelfde toets als het toetsenbord (J of N), zodat touch en muis ook kunnen antwoorden
  promptEl.addEventListener('click', (e) => {
    const wacht = e.target.closest && e.target.closest('[data-wacht-verder]');
    if (wacht) {
      if (promptWorld && promptWorld.coopWachtVerder) { promptWorld.coopWachtVerder(); promptEl.style.display = 'none'; }
      return;
    }
    const k = e.target.closest && e.target.closest('button[data-k]');
    if (!k) return;
    k.blur(); sendKey('keydown', k.dataset.k, 'touch'); sendKey('keyup', k.dataset.k, 'touch');
  });
  document.body.appendChild(promptEl);
  return promptEl;
}

function appendKeyButtons(parent, knoppen) {
  const rij = document.createElement('div');
  rij.className = 'cp-meedoen-knoppen';
  for (const kn of knoppen) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ds-z-knop cp-meedoen-knop' + (kn.toets === 'n' ? ' ds-z-knop--secundair' : ''); // #1001: één gele knop (Ja), Nee is secundair
    b.dataset.k = kn.toets;
    const toets = document.createElement('span');
    toets.className = 'ds-z-knop__toets';
    toets.setAttribute('aria-hidden', 'true');
    toets.innerHTML = glyphHtml(kn.letter); // P28: een toets-token, volgt het apparaat (A en B op een controller)
    b.append(toets, ' ' + kn.label);
    b.setAttribute('aria-keyshortcuts', kn.letter);
    rij.appendChild(b);
  }
  parent.appendChild(rij);
}

function updatePromptCard(world) {
  if (typeof document === 'undefined') return;
  promptWorld = world;
  if (!world || !world.coopStem) stemId = null;
  const active = activeCoopPrompt(world);
  if (!active) {
    if (promptEl) { promptEl.style.display = 'none'; promptEl.dataset.prompt = ''; }
    return;
  }
  const el = ensurePromptEl();
  el.dataset.prompt = active;

  if (active === 'wacht') {
    const w = world.coopWachtOp;
    el.className = 'cp-meedoen cp-meedoen--vraag cp-wacht';
    const sig = `wacht:${w.slot}:${w.naam || ''}`;
    if (el.dataset.sig !== sig) {
      el.dataset.sig = sig;
      el.textContent = '';
      const kop = document.createElement('div'); kop.className = 'cp-meedoen-kop'; kop.textContent = `Wachten op ${w.naam}`;
      const t = document.createElement('span'); t.className = 'cp-meedoen-tekst'; t.textContent = `${w.naam} is weggevallen. Het spel wacht even tot de verbinding terug is.`;
      const u = document.createElement('span'); u.className = 'cp-meedoen-uitleg'; u.textContent = `${w.naam} blijft in de sessie en kan terugkomen. Niemand wordt verwijderd.`;
      const rij = document.createElement('div'); rij.className = 'cp-meedoen-knoppen';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ds-z-knop ds-z-knop--secundair cp-meedoen-knop'; b.dataset.wachtVerder = '1'; b.textContent = `Nu zonder ${w.naam} verder`; rij.appendChild(b);
      el.append(kop, t, u, rij);
    }
    el.style.display = '';
    return;
  }

  if (active === 'stem') {
    const q = world.coopStem;
    el.className = 'cp-meedoen cp-meedoen--vraag cp-stem';
    if (stemId !== q.id) { stemId = q.id; stemT0 = Date.now(); }
    const sig = `stem:${q.id}:${q.soort || ''}:${q.tekst || ''}`;
    if (el.dataset.sig !== sig) {
      el.dataset.sig = sig;
      el.textContent = '';
      const kick = q.soort === 'kick'; // #1569: een kickstemming is geen eenstemmige keuze: een meerderheid van de anderen beslist
      const kop = document.createElement('div'); kop.className = 'cp-meedoen-kop'; kop.textContent = kick ? KICK_TEKST.kop : 'Samen kiezen';
      const tekst = document.createElement('span'); tekst.className = 'cp-meedoen-tekst'; tekst.textContent = q.tekst;
      const uitleg = document.createElement('span'); uitleg.className = 'cp-meedoen-uitleg'; uitleg.textContent = kick ? KICK_TEKST.uitleg : 'Een meerderheid beslist; bij gelijk wint de voorsteller. Geen antwoord is nee.';
      const bar = document.createElement('div'); bar.className = 'cp-meedoen-tijd'; bar.setAttribute('aria-hidden', 'true'); bar.appendChild(document.createElement('b'));
      el.append(kop, tekst, uitleg, bar);
      appendKeyButtons(el, uitnodigingVorm({ label: '' }).knoppen);
    }
    const rest = Number(q.rest) || 10, over = Math.max(0, 1 - (Date.now() - stemT0) / 1000 / rest);
    const balk = el.querySelector('.cp-meedoen-tijd b'); if (balk) balk.style.width = (over * 100) + '%';
    el.style.display = '';
    return;
  }

  if (active === 'meedoen') {
    const u = world.coopUitnodiging;
    const v = uitnodigingVorm(u);
    el.className = 'cp-meedoen' + (v.knoppen.length > 0 ? ' cp-meedoen--vraag' : '');
    const sig = 'meedoen:' + vormSleutel(v); // #1592: geen JSON.stringify per beeld
    if (el.dataset.sig !== sig) {
      el.dataset.sig = sig;
      el.textContent = '';
      if (v.titel) { const k = document.createElement('div'); k.className = 'cp-meedoen-kop'; k.textContent = v.titel; el.appendChild(k); }
      const t = document.createElement('span'); t.className = 'cp-meedoen-tekst'; t.textContent = v.tekst; el.appendChild(t);
      if (v.uitleg) { const x = document.createElement('span'); x.className = 'cp-meedoen-uitleg'; x.textContent = v.uitleg; el.appendChild(x); }
      if (v.knoppen.length) { // de aftelling: een balk die leegloopt, zodat de speler ziet hoeveel tijd er is (geen antwoord is nee)
        const b = document.createElement('div'); b.className = 'cp-meedoen-tijd'; b.setAttribute('aria-hidden', 'true');
        b.appendChild(document.createElement('b')); el.appendChild(b);
        appendKeyButtons(el, v.knoppen);
      }
    }
    const balk = el.querySelector('.cp-meedoen-tijd b');
    if (balk) balk.style.width = Math.max(0, Math.min(100, (Number(u.rest) / MEEDOEN_WACHT) * 100)) + '%';
    el.style.display = ''; // het blad (samenspelen.css) bepaalt de weergave
    return;
  }

  if (active === 'nodig') {
    const k = uitnodigingKaart(world.verhaalNodig);
    if (!k) { el.style.display = 'none'; el.dataset.prompt = ''; return; }
    el.className = 'cp-meedoen cp-meedoen--vraag';
    const sig = 'nodig:' + k.tekst;
    if (el.dataset.sig !== sig) {
      el.dataset.sig = sig;
      el.textContent = '';
      const kop = document.createElement('div'); kop.className = 'cp-meedoen-kop'; kop.textContent = k.titel;
      const t = document.createElement('span'); t.className = 'cp-meedoen-tekst'; t.textContent = k.tekst;
      const x = document.createElement('span'); x.className = 'cp-meedoen-uitleg'; x.textContent = k.uitleg;
      const b = document.createElement('div'); b.className = 'cp-meedoen-tijd'; b.setAttribute('aria-hidden', 'true'); b.appendChild(document.createElement('b'));
      el.append(kop, t, x, b);
      appendKeyButtons(el, k.knoppen);
    }
    const balk = el.querySelector('.cp-meedoen-tijd b');
    if (balk) balk.style.width = Math.max(0, Math.min(100, (k.rest / k.sec) * 100)) + '%';
    el.style.display = '';
  }
}

// De beloningskaart na een gezamenlijke activiteit (samenbeloning.js): één kaart, Doorgaan (Enter) of Esc sluit hem. Alleen een weergave; de betaling is al gebeurd.
let beloningEl = null, beloningSluit = null, beloningTimer = null;
export function toonBeloningKaart(gegevens) {
  if (typeof document === 'undefined' || !gegevens) return false;
  if (beloningSluit) beloningSluit();
  const el = document.createElement('div');
  beloningEl = el;
  el.className = 'sb-scherm';
  el.innerHTML = beloningHtml(gegevens);
  const toets = (e) => { if (el.classList && el.classList.contains('ov-hold')) return; if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sluit(); } };
  const sluit = () => {
    if (beloningEl !== el) return;
    clearTimeout(beloningTimer); beloningTimer = null;
    el.remove(); beloningEl = null; beloningSluit = null;
    document.removeEventListener('keydown', toets, true);
  };
  el.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-beloning-door]')) sluit(); });
  document.addEventListener('keydown', toets, true);
  document.body.appendChild(el);
  const b = el.querySelector('[data-beloning-door]'); if (b && b.focus) b.focus({ preventScroll: true });
  beloningSluit = sluit;
  const verloop = () => { // weggehouden achter een hoger scherm (ov-hold) telt niet: anders verdween het venster ongezien
    if (el.classList && el.classList.contains('ov-hold')) { beloningTimer = setTimeout(verloop, 1000); return; }
    sluit();
  };
  beloningTimer = setTimeout(verloop, 20000);
  if (beloningTimer && beloningTimer.unref) beloningTimer.unref();
  return true;
}

// Het hervatvenster (ontwerp 24-11): je bent weer verbonden. Hoe lang je weg was, dat je eigen spel niet veranderde, en de gele Verder spelen.
let hervatEl = null, hervatSluit = null, hervatTimer = null;
export function toonHervatKaart({ seconden = 0, naam = 'de ander' } = {}) {
  if (typeof document === 'undefined') return false;
  if (hervatSluit) hervatSluit();
  const min = Math.floor(seconden / 60), sec = Math.round(seconden % 60);
  const duur = min > 0 ? `${min} minuut en ${sec} seconden` : `${sec} seconden`;
  const el = document.createElement('div');
  hervatEl = el;
  el.className = 'sb-scherm';
  el.innerHTML = `<section class="sb-kaart" role="dialog" aria-modal="true" aria-label="Je bent weer verbonden"><div class="sb-kop">Je bent weer verbonden</div><div class="sb-kol" style="margin:0 var(--ds-s-5)"><h3 class="ds-z-tussenkop">Welkom terug in het spel van ${naam.replace(/[<>&"]/g, '')}</h3><p>Je was ${duur} weg. Je eigen spel is niet veranderd: je geld en je voortgang zijn bewaard. Wat de anderen deden, heb je gemist; waar je niet bij hoefde te zijn, kostte je niets.</p></div><div class="sb-acties"><button type="button" class="ds-z-knop" data-hervat-door>Verder spelen</button></div></section>`;
  const toets = (e) => { if (el.classList && el.classList.contains('ov-hold')) return; if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sluit(); } };
  const sluit = () => {
    if (hervatEl !== el) return;
    clearTimeout(hervatTimer); hervatTimer = null;
    el.remove(); hervatEl = null; hervatSluit = null;
    document.removeEventListener('keydown', toets, true);
  };
  el.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-hervat-door]')) sluit(); });
  document.addEventListener('keydown', toets, true);
  document.body.appendChild(el);
  const b = el.querySelector('[data-hervat-door]'); if (b && b.focus) b.focus({ preventScroll: true });
  hervatSluit = sluit;
  const verloop = () => { // weggehouden achter een hoger scherm (ov-hold) telt niet: anders verdween het venster ongezien
    if (el.classList && el.classList.contains('ov-hold')) { hervatTimer = setTimeout(verloop, 1000); return; }
    sluit();
  };
  hervatTimer = setTimeout(verloop, 15000);
  if (hervatTimer && hervatTimer.unref) hervatTimer.unref();
  return true;
}
