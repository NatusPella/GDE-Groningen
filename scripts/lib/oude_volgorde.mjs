// De oude volgorde van de stappen die al vóór de hoofdstuklijn H4 tot en met H6 (28-11, #1382 #1373 #1374) in het verhaal stonden, voor de migratietests:
// N5 stond vóór K1, N6 achter N12 en vóór N7, T2 (de bus naar Zoutkamp) achter D3 en vóór M11, J3 achter A2 en vóór M17, en V1 tot en met V3 (voetbal) achter J6 en vóór T4.
// De rest van de volgorde is gelijk gebleven. Gebruik dit waar een test "een save van vóór de nieuwe volgorde" bouwt uit STEPS (de vier stappen van H4 tot en met H6 die er toen
// niet waren, horen er niet bij: filter ze zelf weg).
export function oudeVolgorde(steps) {
  const verplaatst = new Set(['N5', 'K1', 'N6', 'T2', 'J3', 'V1', 'V2', 'V3']);
  const out = steps.filter((s) => !verplaatst.has(s.id));
  const zet = (ids, voor) => {
    const i = out.findIndex((s) => s.id === voor);
    out.splice(i < 0 ? out.length : i, 0, ...ids.map((id) => steps.find((s) => s.id === id)).filter(Boolean));
  };
  zet(['N5', 'K1'], 'M10');
  zet(['N6'], 'N7');
  zet(['T2'], 'M11');
  zet(['J3'], 'M17');
  zet(['V1', 'V2', 'V3'], 'T4');
  return out;
}
