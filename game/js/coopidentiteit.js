// Samen spelen: één identiteitstabel voor de online-avatar en de partnerlabels (#636).
// De kleuren zijn dezelfde set die de speler in de lobby kiest; de partner-HUD gebruikt
// dezelfde tabel als terugval in plaats van eigen hexen, zodat kleur, naam en vorm per
// speler één waarheid hebben. Geen DOM, geen netwerk.
export const PROFIEL_KLEUREN = [
  { hex: '#4fb3ff', naam: 'Blauw' },
  { hex: '#5bd6a0', naam: 'Groen' },
  { hex: '#f2b134', naam: 'Geel' },
  { hex: '#ff9a62', naam: 'Oranje' },
  { hex: '#ff7ab8', naam: 'Roze' },
  { hex: '#b78cff', naam: 'Paars' },
  { hex: '#e86a6a', naam: 'Rood' },
  { hex: '#6fd3e0', naam: 'Turquoise' },
];
export const STANDAARD_KLEUR = PROFIEL_KLEUREN[0].hex;
const KLEUREN = new Set(PROFIEL_KLEUREN.map((c) => c.hex));

// Een kleur uit de vaste set; alles anders wordt de standaardkleur.
export const isProfielKleur = (kleur) => KLEUREN.has(String(kleur || '').toLowerCase());

// Een vaste kleur per plek, voor een speler zonder (geldige) avatar: deterministisch,
// zodat dezelfde speler in dezelfde sessie dezelfde kleur houdt.
export function identiteitsKleur(slot = 0) {
  const n = PROFIEL_KLEUREN.length, s = Number.isInteger(slot) ? slot : 0;
  return PROFIEL_KLEUREN[((s % n) + n) % n].hex;
}

// De kleur van een speler: de avatar gaat voor, anders de vaste kleur van zijn plek.
export function kleurVoorSpeler(speler = {}) {
  const av = speler && speler.avatar && typeof speler.avatar === 'object' ? speler.avatar : null;
  const kleur = speler && (speler.kleur || (av && av.kleur));
  return isProfielKleur(kleur) ? String(kleur).toLowerCase() : identiteitsKleur(speler && speler.slot);
}

// #985 punt 27: twee spelers kunnen dezelfde naam en kleur kiezen, en in een lijst met twee keer
// "Sanne" is niemand te volgen. Deze functie maakt de weergave uniek zonder iemands profiel aan te
// passen: de eerste houdt zijn naam, een latere krijgt de plek erbij ("Sanne (2)"), en een dubbele
// kleur schuift door naar de eerstvolgende vrije kleur van de vaste set. Puur, zodat de test hem
// met een handmatige lijst kan naspelen.
export function maakUniek(spelers = []) {
  const namen = new Set();
  const kleuren = new Set();
  const uit = [];
  // op plek sorteren: de volgorde waarin de spelers binnenkwamen bepaalt wie zijn naam houdt
  for (const s of [...spelers].sort((a, b) => (a.slot | 0) - (b.slot | 0))) {
    let naam = String((s && s.naam) || '').trim() || `Speler ${(s && s.slot | 0) + 1}`;
    if (namen.has(naam.toLowerCase())) {
      const nummer = (s && s.slot | 0) + 1;
      naam = `${naam} (${nummer})`;
    }
    namen.add(naam.toLowerCase());
    // Een eigen kleur blijft zoals hij is; alleen een botsing wijkt. Anders zou een bewust
    // gekozen kleur buiten de vaste set stilzwijgend vervangen worden.
    let kleur = (s && typeof s.kleur === 'string' && s.kleur) || kleurVoorSpeler(s);
    if (kleuren.has(kleur)) {
      const vrij = PROFIEL_KLEUREN.map((c) => c.hex).find((hex) => !kleuren.has(hex));
      if (vrij) kleur = vrij;
    }
    kleuren.add(kleur);
    uit.push({ ...s, naam, kleur });
  }
  return uit;
}
