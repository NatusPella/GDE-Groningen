// Loopbaan-keuzemomenten: UI - keuzekaart en Overzicht-sectie (#1393, 29-11).
//
// De keuzekaart: een kaart in de huisstijl (DESIGN_SYSTEM.md) met twee opties (#1531): nu beginnen (hoofdkeuze) of straks.
// De Overzicht-sectie: nieuw tabblad in het Voortgang-menu met per loopbaan de stand.
//
// Pure DOM (geen THREE), gebruikt ds-tokens.css en ds-components.css.

import { vakInfo } from './loopbaan.js';
import { careerChoiceOptions } from './career_choice.js';
import { recordChoice, saveCareerChoiceProfile } from './career_choice_save.js';

// Maak de keuzekaart-HTML
function buildCareerChoiceCard(moment, options = {}) {
  if (!moment) return null;

  const info = vakInfo(moment.loopbaan);
  if (!info) return null;

  const { onChoice = null } = options;

  // De container
  const container = document.createElement('div');
  container.className = 'career-choice-card';

  // De kaart zelf
  const card = document.createElement('div');
  card.className = 'career-choice-inner';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'career-choice-title');

  // Titel
  const title = document.createElement('div');
  title.className = 'career-choice-title';
  title.id = 'career-choice-title';

  const titleText = getMomentTitle(moment);
  title.textContent = titleText;

  // Vraag: één zin die zegt wat er te kiezen valt (#1531)
  const question = document.createElement('div');
  question.className = 'career-choice-question';
  question.textContent = getMomentQuestion(moment, info);

  // Opties: twee echte keuzes; de hoofdkeuze valt op, de tweede is rustig (#1531)
  const optionsContainer = document.createElement('div');
  optionsContainer.className = 'career-choice-options';

  const buttons = careerChoiceOptions(moment, getDeeperExplanation(moment, info)).map((o) => makeChoiceButton(o));

  // Klik-afhandeling
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const keuze = btn.dataset.keuze;
      if (onChoice) onChoice(moment, keuze);
      closeCareerChoiceCard(container);
    });
  });

  for (const b of buttons) optionsContainer.appendChild(b);

  for (const kind of [title, question, optionsContainer]) card.appendChild(kind);
  container.appendChild(card);

  // Toetsenbord: 1 = nu beginnen, 2 of Escape = straks
  const keyHandler = (e) => {
    const keuze = e.key === '1' ? 'dieper' : (e.key === '2' || e.key === 'Escape') ? 'later' : null;
    if (!keuze) return;
    if (onChoice) onChoice(moment, keuze);
    closeCareerChoiceCard(container);
  };

  container.addEventListener('keydown', keyHandler);
  container.dataset.keyHandler = 'attached';

  return container;
}

function makeChoiceButton({ keuze, label, uitleg, hotkey, primair }) {
  const btn = document.createElement('button');
  btn.className = primair ? 'career-choice-btn' : 'career-choice-btn career-choice-btn--rustig';
  btn.dataset.keuze = keuze;
  btn.type = 'button';

  // Hotkey badge
  const badge = document.createElement('span');
  badge.className = 'career-choice-hotkey';
  badge.textContent = hotkey;

  // Label
  const labelSpan = document.createElement('span');
  labelSpan.className = 'career-choice-label';
  labelSpan.textContent = label;

  // Uitleg
  const uitlegSpan = document.createElement('span');
  uitlegSpan.className = 'career-choice-uitleg';
  uitlegSpan.textContent = uitleg;

  for (const kind of [badge, labelSpan, uitlegSpan]) btn.appendChild(kind);

  return btn;
}

// Eén korte zin met wat dit vak is, zodat de speler kan kiezen zonder eerst het Overzicht te openen (#1531).
function getMomentQuestion(moment, info) {
  const wat = String(info.wat || '').replace(/\.$/, '');
  return wat ? `${info.naam}: ${wat}.` : 'Wat nu?';
}

function getMomentTitle(moment) {
  const info = vakInfo(moment.loopbaan);
  if (!info) return 'Loopbaan-keuze';

  if (moment.moment === 'intro') {
    return `Je hebt zojuist ${info.naam} ontgrendeld.`;
  } else if (moment.moment === 'rang') {
    const titel = info.titels && info.titels[moment.rang] ? info.titels[moment.rang] : `rang ${moment.rang}`;
    return `Je hebt ${titel} gehaald.`;
  } else if (moment.moment === 'hoofdstuk') {
    return `Dit hoofdstuk is rond.`;
  }

  return 'Loopbaan-keuze';
}

function getDeeperExplanation(moment, info) {
  const duur = moment.duurTyp || 0;
  const uren = !duur ? 'een eerste bijbaan' : duur >= 60 ? `ca. ${Math.round(duur / 60 * 10) / 10} uur` : `ca. ${duur} min`;

  if (moment.moment === 'intro') {
    return `Start de eerste stappen van ${info.naam} (${uren}).`;
  } else if (moment.moment === 'rang') {
    const volgendeTitel = info.titels && info.titels[moment.rang + 1] ? info.titels[moment.rang + 1] : 'de volgende rang';
    return `Werk naar ${volgendeTitel} (${uren}).`;
  }

  return `Verdiep je in ${info.naam} (${uren}).`;
}

function closeCareerChoiceCard(container) {
  if (!container || !container.parentNode) return;

  // Fade-out animatie (optioneel, kan later toegevoegd)
  container.style.opacity = '0';

  setTimeout(() => {
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }, 300);
}

// Toon de keuzekaart (voeg toe aan body of een container)
export function showCareerChoiceCard(moment, options = {}) {
  if (!moment) return null;

  const card = buildCareerChoiceCard(moment, options);
  if (!card) return null;

  // Voeg toe aan body
  document.body.appendChild(card);

  // Focus op de eerste knop
  const firstBtn = card.querySelector('.career-choice-btn');
  if (firstBtn) firstBtn.focus();

  return card;
}

// CSS voor de keuzekaart (inject in de pagina)
export function injectCareerChoiceStyles() {
  if (document.getElementById('career-choice-styles')) return;

  }
