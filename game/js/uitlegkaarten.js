// De regelkaart van Even pinnen (M02, #989): drie stappen als iconen in plaats van de zin "Schud de politie af: rij een garage in".
// Puur data in de vorm die regelkaart.js leest (step.kaart); de kaart is alleen beeld en lokaal. De timing-stappen (fierljep, camera's,
// wagons) leggen zichzelf al uit met het toetsplaatje, de druk-lus en de stippen (stagetiming.js), en akte 6 houdt zijn kaarten bewust
// op loop- en houd-stappen (akte6_aaa_test); daar hoort dus geen kaart bij.
// Samen spelen: lokaal per speler, niets over het net, niets in de wereld, de beloning of de voortgang.
//   node scripts/uitlegkaarten_test.mjs

// Even pinnen (M02): eerst de politie kwijt, dan een nieuwe kleur, dan naar Sjabbe.
export const KAART_M02 = {
  doel: 'Breng de pinautomaat naar Sjabbe',
  druk: 'eerst de politie kwijt',
  regels: [
    { type: 'stappen', inv: { label: 'Even pinnen', klaar: 0, stappen: [{ icoon: 'poort', label: 'Garage in' }, { icoon: 'stoepbord', label: 'Nieuwe kleur' }, { icoon: 'pakje', label: 'Naar Pand & Poen' }] }, duur: 8 },
  ],
};
