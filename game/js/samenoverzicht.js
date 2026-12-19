// Samen spelen: "wie speelt wat" (docs/COOP-LOBBY-FLOW.md, basis voor de sessiebord-issues #1638 en #1690). Puur: geen DOM, geen netwerk.
// Elke speler volgt zijn eigen verhaal of speelt een deel samen met anderen in een groep (opdracht, bijbaan, wedstrijd); twee of meer groepen
// kunnen tegelijk totaal verschillende dingen doen. Het overzicht zet speler → groep → opdracht op één rij per groep, en wie niet in een groep
// zit staat onder "Eigen verhaal" met wat hij nu doet. De host is alleen het netwerkknooppunt (de verbinding en de doorgifte): hij heeft geen
// plek vooraan en geen recht; hij krijgt hooguit een kleine technische aanduiding (ADR 0069).
//   rijen: spelersRijen() uit coopspelers.js ({ slot, naam, kleur, vorm, jij, doet, verbinding })
//   groepen: groepenVoor() uit coopspelers.js ({ id, label, leider, deelnemers })
//   knooppunt: de plek van wie de sessie opende (het netwerkknooppunt), standaard 0

export const EIGEN_VERHAAL = 'Eigen verhaal';
export const KNOOPPUNT_TEKST = 'opende de sessie'; // kleine aanduiding, geen rol

const bijNaam = (a, b) => String(a.naam).localeCompare(String(b.naam), 'nl', { sensitivity: 'base' }) || a.slot - b.slot;

export function wieSpeeltWat({ rijen = [], groepen = [], knooppunt = 0 } = {}) {
  const lid = (r) => ({ slot: r.slot, naam: r.naam, kleur: r.kleur, vorm: r.vorm, jij: !!r.jij, weg: r.verbinding === 'lost', knooppunt: r.slot === knooppunt, aanduiding: r.slot === knooppunt ? KNOOPPUNT_TEKST : '' });
  const geplaatst = new Set();
  const uit = [];
  for (const g of groepen || []) {
    const leden = (rijen || []).filter((r) => (g.deelnemers || []).includes(r.slot) || g.leider === r.slot);
    if (!leden.length) continue;
    leden.forEach((r) => geplaatst.add(r.slot));
    const namen = leden.slice().sort(bijNaam).map((r) => r.naam);
    uit.push({ soort: 'groep', id: g.id, label: g.label || '', leden: leden.map(lid).sort(bijNaam), kop: `Samen met ${namen.join(', ')}`, regel: g.label ? `${namen.join(', ')}: ${g.label}` : namen.join(', ') });
  }
  uit.sort((a, b) => String(a.label).localeCompare(String(b.label), 'nl') || String(a.id).localeCompare(String(b.id)));
  const eigen = (rijen || []).filter((r) => !geplaatst.has(r.slot)).map((r) => ({ soort: 'eigen', ...lid(r), doet: r.doet || '', kop: EIGEN_VERHAAL, regel: `${r.naam}: ${EIGEN_VERHAAL.toLowerCase()}${r.doet ? ', ' + r.doet : ''}` })).sort(bijNaam);
  return { groepen: uit, eigen, spelers: (rijen || []).length, allemaalSamen: uit.length === 1 && !eigen.length };
}

// Eén zin voor de spelerslijst of een melding: wie doet wat, zonder iemand vooraan te zetten.
export function overzichtRegels(o) {
  return [...o.groepen.map((g) => g.regel), ...o.eigen.map((e) => e.regel)];
}
