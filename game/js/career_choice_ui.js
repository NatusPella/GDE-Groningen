// Loopbaan-keuzemomenten: UI - keuzekaart en Overzicht-sectie (#1393, 29-11).
//
// De keuzekaart: een kaart in de huisstijl (DESIGN_SYSTEM.md) met twee opties (#1531): nu beginnen (hoofdkeuze) of straks.
// De Overzicht-sectie: nieuw tabblad in het Voortgang-menu met per loopbaan de stand.
//
// Pure DOM (geen THREE), gebruikt ds-tokens.css en ds-components.css.

import { vakInfo } from './loopbaan.js';
import { careerChoiceOptions } from './career_choice.js';
import { recordChoice, saveCareerChoiceProfile } from './career_choice_save.js';
import { openModal, closeModal } from './modaldialog.js';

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
  if (!container) return;
  closeModal(container);
  if (!container.parentNode) return;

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

  openModal(card, {
    role: 'dialog',
    dismissible: true,
    onDismiss: () => {
      if (options.onChoice) options.onChoice(moment, 'later');
      closeCareerChoiceCard(card);
    },
    initialFocus: '.career-choice-btn',
  });

  return card;
}

// CSS voor de keuzekaart (inject in de pagina)
export function injectCareerChoiceStyles() {
  if (document.getElementById('career-choice-styles')) return;

  const style = document.createElement('style');
  style.id = 'career-choice-styles';
  style.textContent = `
/* Loopbaan-keuzekaart (design system: cream paper, Bebas Neue, hard shadow) */
.career-choice-card {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--ds-c-ink-inkt) 75%, transparent);
  opacity: 1;
  transition: opacity 0.3s ease;
}

.career-choice-inner {
  background: var(--ds-bg, #f5efe0);
  border: 3px solid var(--ds-rand, #1d1b17);
  border-radius: 12px;
  box-shadow: 8px 8px 0 var(--ds-c-ink-inkt);
  padding: 32px;
  max-width: 560px;
  width: calc(100% - 48px);
}

.career-choice-title {
  font-family: var(--ds-font-kop);
  font-size: var(--ds-t-kop, 44px);
  font-weight: bold;
  color: var(--ds-tx);
  margin-bottom: 16px;
  letter-spacing: 1px;
  text-transform: uppercase;
}

.career-choice-question {
  font-family: var(--ds-font-kop);
  font-size: var(--ds-t-subkop, 28px);
  color: var(--ds-tx);
  margin-bottom: 24px;
}

.career-choice-options {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.career-choice-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  background: var(--ds-primair, #f9c80e);
  color: var(--ds-primair-tx, #1d1b17);
  border: 3px solid var(--ds-primair-rand, #1d1b17);
  border-radius: 8px;
  padding: 16px 20px;
  font-family: var(--ds-font-tekst);
  font-size: 20px;
  cursor: pointer;
  transition: all 0.15s ease;
  position: relative;
  box-shadow: 4px 4px 0 var(--ds-c-ink-inkt);
}

/* de tweede keuze is rustiger: geen vulling, geen schaduw (#1531: kleurverschil betekent iets) */
.career-choice-btn--rustig {
  background: transparent;
  box-shadow: none;
  border-width: 2px;
}

.career-choice-btn--rustig:hover {
  background: color-mix(in srgb, var(--ds-primair, #f9c80e) 25%, transparent);
  box-shadow: none;
}

.career-choice-btn:hover {
  background: var(--ds-primair-hover, #ffd633);
  transform: translate(-2px, -2px);
  box-shadow: 6px 6px 0 var(--ds-c-ink-inkt);
}

.career-choice-btn:active {
  background: var(--ds-primair-druk, #e0b000);
  transform: translate(0, 0);
  box-shadow: 2px 2px 0 var(--ds-c-ink-inkt);
}

.career-choice-btn:focus {
  outline: 3px solid var(--ds-focus, #1d1b17);
  outline-offset: 2px;
}

.career-choice-hotkey {
  position: absolute;
  top: 12px;
  right: 16px;
  font-family: var(--ds-font-kop);
  font-size: 18px;
  font-weight: bold;
  color: var(--ds-tx-zacht);
  background: var(--ds-bg);
  border: 2px solid var(--ds-rand);
  border-radius: 4px;
  padding: 2px 8px;
  min-width: 24px;
  text-align: center;
}

.career-choice-label {
  font-family: var(--ds-font-kop);
  font-size: 24px;
  font-weight: bold;
  margin-bottom: 8px;
  letter-spacing: 0.5px;
}

.career-choice-uitleg {
  font-family: var(--ds-font-tekst);
  font-size: 18px;
  line-height: 1.4;
  color: var(--ds-tx-zacht);
  max-width: 90%;
}

/* Responsief: past op 390x844 (mobiel) */
@media (max-width: 600px) {
  .career-choice-inner {
    padding: 24px;
    max-width: 100%;
  }

  .career-choice-title {
    font-size: 32px;
  }

  .career-choice-question {
    font-size: 22px;
  }

  .career-choice-label {
    font-size: 20px;
  }

  .career-choice-uitleg {
    font-size: 16px;
  }
}
`;

  document.head.appendChild(style);
}
