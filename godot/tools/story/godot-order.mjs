// Godot-only changes to the first hour (#1597, owner 28-12): Beppe's soup comes after 'Even pinnen' and J1, N2 and
// W1 are one evening, at the hours the JavaScript home scenes play. convert.mjs and talk.mjs lay this over game/js.
const ORDER =
  'M00 h1x-flat h1-vismarkt M01 h1x-bakkie h1x-bakkierit N1 h1x-kopieer J1 N2 W1 h2-scooters h2x-slalom h2-bon h2x-stempel h2x-route M02 N3 h1x-verken N4'.split(
    ' ',
  );

/** The steps in the order of the Godot game: the first hour as above, the rest as it was. */
export function godotOrder(steps) {
  const first = ORDER.map((id) => steps.find((s) => s.id === id)).filter(Boolean);
  return [...first, ...steps.filter((s) => !ORDER.includes(s.id))];
}

export const GODOT_CLOCKS = { J1: 17.5, N2: 18.5, W1: 2.5, 'h2-scooters': 9, M01: 18.5, M02: 7.5 };

// The opening (owner 29-12, "eerste kwartier"): what the Godot game does differently with stages, cues and scenes.
export function godotStep(out) {
  const stage = out.stages.find((t) => t.kind === 'goto' || t.kind === 'signal');
  if (out.id === 'M00') out.stages[0].patience = 600;
  if (out.id === 'h1x-flat') {
    // carrying the boxes in is walking in; the texts are those of the arrival action this replaces
    out.stages[0] = {
      kind: 'signal',
      signal: 'home:entered',
      count: 1,
      at: { x: -1285.8, y: -1067.5, radius: 10 },
      label: 'story.arrive.h1x-flat.goal',
    };
    out.done = 'story.arrive.h1x-flat.done';
  }
  if (out.id === 'h1-vismarkt') {
    stage.at.radius = 15;
    stage.stop = 1;
  }
  if (out.id === 'M01') {
    stage.cues = ['M01.3'];
    stage.clockHold = 10;
    // O1 is played by Feedback/Bridges.cs alone
    out.cues = (out.cues || []).filter((c) => c.scene !== 'O1');
    if (!out.cues.length) delete out.cues;
  }
  if (['J1', 'N2', 'W1', 'h2-scooters'].includes(out.id)) stage.breather = 45;
}

/** Parts of a scene that the simulation cues by itself. */
export const GODOT_SCENES = ['M01.4:0-1', 'M01.4:1-3', 'M01.4:3-6', 'M01.4:6-9'];

export const GODOT_TEXTS = { 'story.breather': 'Even op adem komen: zo gaat het hier verder.' };

export const GODOT_LEADS = {
  N2: 'Nu zit er ook nog een duif op de deurmat, en op de gang staat een oude man. Even kijken.',
  W1: 'Midden in de nacht en ik sta nog in de keuken. Het ruikt naar olie: ik wil je iets laten proeven.',
  'h2-scooters':
    'Goedemorgen. Er staan scooters dwars over de stoep voor ons portiek, en een man in een neon gilet bemoeit zich ermee. Even naar buiten.',
  N3: 'Mijn Friese oma Beppe had gebeld: of Tessa meekomt voor soep. De pas is terug, dus nu. Naar haar huis aan de westrand van de Stad. Eerst eten, dan praten.',
};

export const GODOT_OUTROS = {
  M01: 'Pinnen kan pas morgen. Nieuw doel: de bijbaan van Sjabbe in de Herestraat.',
  M02: 'Sjabbe gaf Tessa haar pas terug. De reuzen werken voor Jelle Terpstra, en hij vroeg naar het museum. Nieuw doel: soep eten bij Beppe, daarna naar Het Loket.',
};
