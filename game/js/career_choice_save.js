// Loopbaan-keuzemomenten: opslag per speler (#1393, 29-11).
//
// Sleutel: KEYS.loopbaankeuze (per speler, niet in de savegame)
// Structuur:
//   v: versie (1)
//   keuzes: { [momentKey]: { keuze, gekozenOp, voltooid } }
//   laterBeslissen: [momentKey, ...]
//   ketens: { [loopbaan]: { aan, sinds } }  (career_chains.js: "Dieper de loopbaan in" per speler)
//   vroeg: { [keten]: { sinds, stap } }     (career_early.js: de speler begon zelf vroeg; een oud profiel heeft het veld niet)
//
// Tolerante migratie: oude profielen laden zonder dit veld, alles blijft werken.

import { KEYS } from './storagekeys.js';
import { CAREER_CHOICE_VERSION } from './career_choice_data.js';
import { momentKey } from './career_choice.js';

const STORAGE_KEY = KEYS.loopbaankeuze;

// Vers profiel
export function freshCareerChoiceProfile() {
  return {
    v: CAREER_CHOICE_VERSION,
    keuzes: {},
    laterBeslissen: [],
    ketens: {},
    vroeg: {},
  };
}

// Laden vanuit localStorage (per speler)
export function loadCareerChoiceProfile() {
  if (typeof localStorage === 'undefined') return freshCareerChoiceProfile();

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return freshCareerChoiceProfile();

    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || data.v !== CAREER_CHOICE_VERSION) {
      // Oude versie of corrupt: begin opnieuw
      return freshCareerChoiceProfile();
    }

    return {
      v: data.v,
      keuzes: data.keuzes || {},
      laterBeslissen: Array.isArray(data.laterBeslissen) ? data.laterBeslissen : [],
      ketens: data.ketens && typeof data.ketens === 'object' ? data.ketens : {},
      vroeg: data.vroeg && typeof data.vroeg === 'object' ? data.vroeg : {},
    };
  } catch (e) {
    console.warn('Fout bij laden loopbaan-keuze profiel:', e);
    return freshCareerChoiceProfile();
  }
}

// Bewaren naar localStorage
export function saveCareerChoiceProfile(profiel) {
  if (typeof localStorage === 'undefined' || !profiel) return false;

  try {
    const data = {
      v: CAREER_CHOICE_VERSION,
      keuzes: profiel.keuzes || {},
      laterBeslissen: profiel.laterBeslissen || [],
      ketens: profiel.ketens || {},
      vroeg: profiel.vroeg || {},
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.warn('Fout bij bewaren loopbaan-keuze profiel:', e);
    return false;
  }
}

// Registreer een keuze
export function recordChoice(profiel, moment, keuze) {
  if (!profiel || !moment || !keuze) return profiel;

  const key = momentKey(moment);
  const nu = Date.now();

  // Update keuzes
  if (!profiel.keuzes) profiel.keuzes = {};
  profiel.keuzes[key] = {
    keuze,
    gekozenOp: nu,
    voltooid: false,  // wordt later bijgewerkt als de keten af is
  };

  // Update laterBeslissen
  if (!profiel.laterBeslissen) profiel.laterBeslissen = [];

  if (keuze === 'later') {
    // Voeg toe aan laterBeslissen als hij er nog niet in staat
    if (!profiel.laterBeslissen.includes(key)) {
      profiel.laterBeslissen.push(key);
    }
  } else {
    // Verwijder uit laterBeslissen als hij er al in staat (definitieve keuze gemaakt)
    profiel.laterBeslissen = profiel.laterBeslissen.filter((k) => k !== key);
  }

  return profiel;
}

// Markeer een loopbaan-keten als voltooid
export function markChainCompleted(profiel, moment) {
  if (!profiel || !moment) return profiel;

  const key = momentKey(moment);

  if (profiel.keuzes && profiel.keuzes[key]) {
    profiel.keuzes[key].voltooid = true;
  }

  return profiel;
}

// Haal alle geziene momenten op (voor shouldShowCareerChoice)
export function getSeenMoments(profiel) {
  if (!profiel || !profiel.keuzes) return new Set();

  return new Set(Object.keys(profiel.keuzes));
}

// Haal laterBeslissen-lijst op
export function getLaterList(profiel) {
  if (!profiel || !Array.isArray(profiel.laterBeslissen)) return [];

  return profiel.laterBeslissen;
}

// Test-helper: reset het profiel (alleen voor tests)
export function resetCareerChoiceProfile() {
  if (typeof localStorage === 'undefined') return;

  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.warn('Fout bij resetten loopbaan-keuze profiel:', e);
  }
}
