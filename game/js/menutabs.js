// The seven tabs of the pause menu and their parts (ADR 0096, ui-taal.md "Menu's"). Pure, no DOM.
// The stored section ids of the menu (pausemenu.js SECTIONS) and sub tab names stay what they were; this table only says
// where each (section, sub) lives: which tab, and which part in the list on the left.
// Tested in scripts/menutabs_test.mjs. Co-op: the menu is local, per player.

/** A tab: a sign with one word. */
export const TABS = [
  ['nu', 'Nu', 'home'],
  ['kaart', 'Kaart', 'map'],
  ['spelen', 'Spelen', 'resume'],
  ['bedrijven', 'Bedrijven', 'koffer'],
  ['bezit', 'Spullen', 'spullen'],
  ['samen', 'Samen', 'samen'],
  ['systeem', 'Systeem', 'settings'],
];

// A part: { id, label, icon (name in the menu's icon set), section, sub?, deel? (chip in Spullen), own? (needs ownership) }
const part = (id, label, icon, section, sub = null, extra = {}) => ({ id, label, icon, section, sub, ...extra });

export const PARTS = {
  nu: [part('nu', 'Nu', 'home', 'spel', 'overzicht')],
  kaart: [part('kaart', 'Kaart', 'map', 'map')],
  spelen: [
    part('alles', 'Alles', 'overzicht', 'spelen', 'alles'),
    part('verhaal', 'Verhaal', 'verhaal', 'verhaal', 'opdrachten'),
    part('vervoer', 'Vervoer', 'vervoer', 'spelen', 'vervoer'),
    part('werk', 'Werk', 'werk', 'spelen', 'werk'),
    part('sport', 'Sport', 'voetbal', 'spelen', 'sport'),
    part('album', 'Album', 'fotos', 'prestaties'),
  ],
  bedrijven: [
    part('overzicht', 'Overzicht', 'overzicht', 'boerderij', 'overzicht', { own: 'iets' }),
    part('boerderij', 'Boerderij', 'tractor', 'boerderij', 'boerderij', { own: 'boerderij' }),
    part('horeca', 'Snackwagen', 'burger', 'boerderij', 'snack', { own: 'snack' }),
    part('winkels', 'Winkels', 'winkel', 'boerderij', 'bedrijven', { own: 'winkels' }),
    part('woningen', 'Woningen', 'woningen', 'boerderij', 'woningen', { own: 'woningen' }),
    part('club', 'Club', 'voetbal', 'boerderij', 'club', { own: 'club' }),
    part('tekoop', 'Te koop', 'tekoop', 'boerderij', 'tekoop'),
  ],
  bezit: [
    part('spullen', 'Bij je', 'spullen', 'spullen', null, { deel: 'alles' }),
    part('kleding', 'Kleding', 'kleding', 'spullen', null, { deel: 'kleding' }),
    part('garage', 'Garage', 'garage', 'garage'),
  ],
  samen: [
    part('samen', 'Samen', 'samen', 'spel', 'samen', { coop: false }),
    part('spelers', 'Spelers', 'spelers', 'spel', 'spelers', { coop: true }),
    part('uitnodigen', 'Uitnodigen', 'new', 'spel', 'uitnodigen', { coop: true }),
    part('sessie', 'Sessie', 'news', 'spel', 'sessie', { coop: true }),
  ],
  systeem: [
    part('opslaan', 'Opslaan', 'save', 'spel', 'acties'),
    part('instellingen', 'Instellingen', 'settings', 'settings'),
    part('besturing', 'Besturing', 'controls', 'controls'),
    part('cheats', 'Cheats', 'streken', 'streken'),
    part('over', 'Over', 'about', 'over'),
  ],
};

// Sections that have no part of their own: they are shown under one of the parts.
const UNDER = {
  todo: ['spelen', 'alles'],
  loopbaan: ['spelen', 'werk'],
  voetbal: ['spelen', 'sport'],
  visboek: ['spelen', 'sport'],
  veroverd: ['spelen', 'album'],
  prestaties: ['spelen', 'album'],
  fotos: ['spelen', 'album'],
};

/** The segment bar of Album: [section, label, sub]. Dagboek is the sub tab of Verhaal. */
export const ALBUM = [
  ['prestaties', 'Prestaties'],
  ['veroverd', 'Buurten'],
  ['verhaal', 'Dagboek', 'dagboek'],
  ['fotos', "Foto's"],
];

/** Where does (section, sub) live? Returns { tab, part }. deel: the chip of Spullen. */
export function locate(section, sub = null, { deel = null } = {}) {
  if (UNDER[section]) return { tab: UNDER[section][0], part: UNDER[section][1] };
  if (section === 'verhaal') return { tab: 'spelen', part: sub === 'dagboek' ? 'album' : 'verhaal' };
  if (section === 'spel') {
    if (sub === 'acties') return { tab: 'systeem', part: 'opslaan' };
    if (['samen', 'spelers', 'uitnodigen', 'sessie'].includes(sub)) return { tab: 'samen', part: sub };
    return { tab: 'nu', part: 'nu' };
  }
  if (section === 'spullen') return { tab: 'bezit', part: deel === 'kleding' ? 'kleding' : 'spullen' };
  for (const [tab, parts] of Object.entries(PARTS)) {
    const p =
      parts.find((x) => x.section === section && (x.sub === null || x.sub === sub)) ||
      parts.find((x) => x.section === section);
    if (p) return { tab, part: p.id };
  }
  return { tab: 'nu', part: 'nu' };
}

export const partOf = (tab, id) => (PARTS[tab] || []).find((p) => p.id === id) || null;

/**
 * The parts of a tab that are in the list now.
 * sections: the section ids that are open (featurereveal / prestart); subShown(section, sub): sub tab open;
 * owned: { boerderij, winkels, snack, woningen, club }; coop: a real session runs.
 */
export function visibleParts(tab, { sections = null, subShown = () => true, owned = {}, coop = false } = {}) {
  const any = Object.values(owned).some(Boolean);
  return (PARTS[tab] || []).filter((p) => {
    // 'spelen' is not a section of the rail: it follows the menu of a running game
    if (sections && p.section !== 'spelen' && !sections.includes(p.section)) return false;
    if (sections && p.section === 'spelen' && !sections.includes('spel')) return false;
    if (p.sub && p.section === 'boerderij' && !subShown(p.section, p.sub)) return false;
    if (p.own === 'iets' && !any) return false;
    if (p.own && p.own !== 'iets' && !owned[p.own]) return false;
    if (p.coop === true && !coop) return false;
    if (p.coop === false && coop) return false;
    return true;
  });
}

/** The next tab or part when stepping with Q/E or [ ] (wraps around). */
export function step(list, current, dir) {
  if (!list.length) return null;
  const i = list.indexOf(current);
  return list[((i < 0 ? 0 : i + dir) + list.length) % list.length];
}
