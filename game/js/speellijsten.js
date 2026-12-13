// Zomerprogramma, speellijsten (#1672): vier lijsten van bestaande uitdagingen (prestaties) met een omroeper en een eindbeloning.
// Pure data en regels, geen DOM, geen imports; speellijstenlive.js koppelt ze aan de prestaties en het geld.
// De omroeper is verzonnen en heet gewoon "de omroeper" (geen echte naam of zender).
//
// Samen spelen: een speellijst is van de speler zelf. De prestaties zijn per apparaat, dus de voortgang en de eindbeloning ook;
// een gast die een uitdaging haalt telt hem voor zijn eigen lijst. Niets in de snapshot en geen hostrecht.

export const SPEELLIJST_BELONING = 400;

export const SPEELLIJSTEN = Object.freeze([
  { id: 'rondje_snelheid', titel: 'Gas en rubber', items: ['kart_klaar', 'kart_snel', 'ringrace_klaar', 'ringrace_goud'],
    start: 'Welkom bij Gas en rubber. Vier ronden, één bakkie koffie, en je gaat er flink van zweten.',
    half: 'De helft zit erop. De banden zijn warm en de omroeper ook.',
    klaar: 'Gas en rubber is klaar. De omroeper klapt in zijn eentje, en dat is al heel wat.' },
  { id: 'op_het_water', titel: 'Op het water', items: ['hengel_klaar', 'ski_klaar', 'bruggen_klaar', 'skutsje_klaar'],
    start: 'Op het water: vier keer nat worden, vier keer plezier. Neem een handdoek mee.',
    half: 'Halverwege. Het water is koud, maar de zomer houdt het gezellig.',
    klaar: 'Op het water is volbracht. Je bent officieel een natte zomerkampioen.' },
  { id: 'hoog_in_de_lucht', titel: 'Hoog in de lucht', items: ['vlieg_geslaagd', 'eigen_vleugels', 'weiland', 'ballonjacht'],
    start: 'Hoog in de lucht: vier keer omhoog en altijd weer naar beneden. Liefst in één stuk.',
    half: 'De helft hoog en droog. Het weiland dankt je voor het bezoek.',
    klaar: 'Hoog in de lucht is afgerond. De omroeper zwaait met beide armen.' },
  { id: 'dorp_en_kermis', titel: 'Dorp en kermis', items: ['botsauto_klaar', 'discgolf_klaar', 'skate_klaar', 'sj_eerste'],
    start: 'Dorp en kermis: botsen, gooien, rollen en een dag werken. Zo zomert Grunn.',
    half: 'Halverwege de kermis. De suikerspin is nog vers.',
    klaar: 'Dorp en kermis is klaar. Het loonstrookje en de plank mogen mee naar huis.' },
]);

export const speellijstById = (id) => SPEELLIJSTEN.find((l) => l.id === id) || null;

// unlocked: (id) => bool. Geeft { gedaan, totaal, volgende, klaar } voor een lijst.
export function voortgang(lijst, unlocked) {
  const gedaan = lijst.items.filter((i) => !!unlocked(i)).length;
  return { gedaan, totaal: lijst.items.length, klaar: gedaan >= lijst.items.length, volgende: lijst.items.find((i) => !unlocked(i)) || null };
}

// De lijsten waar een zojuist behaalde prestatie in zit.
export const lijstenMet = (prestatieId) => SPEELLIJSTEN.filter((l) => l.items.includes(prestatieId));

// Wat er gezegd en gegeven wordt na het behalen van een prestatie. al: de al afgeronde lijsten (ids) van deze speler.
// Geeft per geraakte lijst { lijst, soort: 'start'|'half'|'klaar', tekst, geld }; een afgeronde lijst betaalt maar één keer.
export function naPrestatie(prestatieId, unlocked, al = []) {
  const uit = [];
  for (const lijst of lijstenMet(prestatieId)) {
    if (al.includes(lijst.id)) continue;
    const v = voortgang(lijst, unlocked);
    const half = Math.ceil(lijst.items.length / 2);
    if (v.klaar) uit.push({ lijst, soort: 'klaar', tekst: `${lijst.titel}: ${lijst.klaar} (€${SPEELLIJST_BELONING})`, geld: SPEELLIJST_BELONING });
    else if (v.gedaan === half) uit.push({ lijst, soort: 'half', tekst: `${lijst.titel}: ${lijst.half}`, geld: 0 });
    else if (v.gedaan === 1) uit.push({ lijst, soort: 'start', tekst: `${lijst.titel}: ${lijst.start}`, geld: 0 });
  }
  return uit;
}

export const lijstRegel = (lijst, v) => `${lijst.titel}: ${v.gedaan} van ${v.totaal}${v.klaar ? ', klaar' : ''}`;
