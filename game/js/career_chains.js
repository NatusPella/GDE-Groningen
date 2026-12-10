// Loopbaanketens (#1393, 29-11): de vlag 'dieper' per speler en de poort die de verhaallijn daarmee ongehinderd houdt.
// Een stap met rol 'keten' (career_chains_data.js) wordt in de hoofdlijn overgeslagen (storyarc.js nextStoryStep) tot de speler voor zijn
// loopbaan 'Dieper de loopbaan in' koos; een stap die al gespeeld is blijft gedaan. De vlag staat in het keuzeprofiel (career_choice_save.js,
// veld `ketens`, per speler en niet in de savegame); een oude save zonder profiel kent geen vlaggen, en wie al een ketenstap van een
// loopbaan speelde (zo'n stap staat dan als gedaan in zijn verhaal) loopt die keten gewoon af.
// Samen spelen: de vlag en de voortgang zijn per speler (#429); de gast kiest voor zichzelf, een host-wissel verandert niets.
import { CHAIN_IDS, chainSteps, isChainStep, chainLoopbaanOf, chainEntry, chainFlagOnly } from './career_chains_data.js';
import { setChainMode } from './storyarc.js';
import { loadCareerChoiceProfile, saveCareerChoiceProfile } from './career_choice_save.js';

export { isChainStep, chainSteps, chainLoopbaanOf, chainEntry };

// de vlag op een profiel (puur): { aan: true, sinds: tijdstip } per ketenloopbaan
export const chainOn = (profiel, loopbaan) => !!(profiel && profiel.ketens && profiel.ketens[loopbaan] && profiel.ketens[loopbaan].aan);
export function startChain(profiel, loopbaan, nu = Date.now()) {
  if (!profiel || !CHAIN_IDS.includes(loopbaan)) return profiel;
  if (!profiel.ketens || typeof profiel.ketens !== 'object') profiel.ketens = {};
  if (!chainOn(profiel, loopbaan)) profiel.ketens[loopbaan] = { aan: true, sinds: nu };
  return profiel;
}
export function stopChain(profiel, loopbaan) {
  if (profiel && profiel.ketens && profiel.ketens[loopbaan]) profiel.ketens[loopbaan] = { aan: false, sinds: profiel.ketens[loopbaan].sinds || 0 };
  return profiel;
}

// de host (story.js): welk profiel is dat van deze speler en welke stappen zijn echt gespeeld
let host = { profile: null, isDone: () => false };
export function registerChainHost({ profile, isDone } = {}) {
  host = { profile: typeof profile === 'function' ? profile : null, isDone: typeof isDone === 'function' ? isDone : () => false };
  setChainMode({ active: chainActive });
}
let lazy = null;
const profileNow = () => (host.profile && host.profile()) || (lazy || (lazy = loadCareerChoiceProfile()));

// Is de keten van deze loopbaan aan? De vlag, of een ketenstap ervan is al gespeeld (een speler die ermee bezig was, loopt hem af).
// De klusjes van V1b (chainFlagOnly) alleen met de vlag: een save die ze speelde toen ze nog verplicht waren, krijgt de rest niet alsnog.
export function chainActive(loopbaan) {
  if (chainOn(profileNow(), loopbaan)) return true;
  if (chainFlagOnly(loopbaan)) return false;
  return chainSteps(loopbaan).some((id) => host.isDone(id));
}
// 'Dieper de loopbaan in' (de trigger en het Overzicht): zet de vlag en bewaar; geeft de eerste open ketenstap terug (of null)
export function startCareerChain(loopbaan, profiel = null) {
  const p = profiel || profileNow();
  startChain(p, loopbaan);
  saveCareerChoiceProfile(p);
  return chainSteps(loopbaan).find((id) => !host.isDone(id)) || null;
}
// voortgang van een keten voor het Overzicht: { totaal, klaar, volgende }
export function chainProgress(loopbaan, isDone = host.isDone) {
  const ids = chainSteps(loopbaan);
  const klaar = ids.filter((id) => isDone(id)).length;
  return { totaal: ids.length, klaar, volgende: ids.find((id) => !isDone(id)) || null };
}
