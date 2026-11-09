// De selectie en het datumodel voor de herkenningspunten (#820): één bron voor
// de generator (scripts/gen_herkenningspunten.mjs) en de sync-test
// (scripts/herkenningspunten_test.mjs). Puur; leest zelf geen bestanden.
export const SOORT_LABEL = {
  church: 'kerk', mill: 'molen', castle: 'borg', tower: 'toren', museum: 'museum', chapel: 'kapel',
  lighthouse: 'vuurtoren', watertower: 'watertoren', factory: 'fabriek', school: 'school',
  farm: 'boerderij', station: 'station', silo: 'silo', flat: 'flat',
};

export const SOORT_VOLGORDE = [
  'kerk', 'molen', 'borg', 'toren', 'museum', 'kapel', 'vuurtoren', 'watertoren',
  'fabriek', 'school', 'boerderij', 'station', 'silo', 'flat',
];

const slug = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'punt';

// Alleen punten met een naam en geldige coördinaten zijn een herkenningspunt:
// de speler moet de melding ("Martinitoren gezien") kunnen begrijpen.
export function selecteer(items = []) {
  return items
    .filter((i) => i && String(i.n || '').trim() && Number.isFinite(i.x) && Number.isFinite(i.y))
    .map((i) => {
      const soort = SOORT_LABEL[i.k] || 'overig';
      return {
        id: `${i.k || 'punt'}:${slug(i.n)}:${i.x.toFixed(1)},${i.y.toFixed(1)}`,
        naam: String(i.n).trim(),
        soort,
        k: i.k || 'punt',
        x: i.x,
        y: i.y,
      };
    });
}
