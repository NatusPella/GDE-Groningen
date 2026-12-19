// Een reisstap eindigt met een kleine handeling (fun-audit #1597): na de aankomst en het gesprek doet de speler zelf iets kleins
// op de plek (de dozen naar binnen, een affiche ophangen, een tafel in de tent zetten), zodat een reisstap niet alleen "rij ernaartoe en
// luister" is. Uit de bestaande soort 'hold' van de missies: te voet binnen de straal van het doel blijven tot de balk vol is; buiten de
// straal loopt hij langzaam terug. Geen geld, geen nieuwe engine, geen vlag: alleen deze lijst en de fase 'act' in storyreis.js.
// Elke handeling volgt de regie van de scène van de stap (wat er aan het eind gebeurt), nooit iets wat de scène al liet zien.
// Samen spelen: de stap is per speler (#429); de handeling doet de speler die de stap speelt, in zijn eigen spel; een gast ziet niets
// extra's en krijgt niets dubbel. Wie de stap overslaat (storyskip) of een oude save laadt, slaat ook de handeling over.

// label: het doel in de balk (een werkwoord vooraan, kort); secs: hoe lang; klaar: de melding na afloop
export const REIS_HANDELINGEN = {
  'h1x-flat': { label: 'Draag de laatste dozen naar binnen', secs: 4, klaar: 'De dozen staan binnen. De mosterd ook.' },
  'h3-concierge': { label: 'Hang het affiche op het prikbord', secs: 3, klaar: 'Het affiche hangt. Recht, met vier punaises.' },
  'h3-plantsoen': { label: 'Vouw de deken op', secs: 3, klaar: 'De deken is opgevouwen. De friet is op.' },
  'h3-fiets': { label: 'Zet de kromme fiets in het rek van Hidde', secs: 3, klaar: 'De fiets staat bij Hidde. Scheef, maar hij staat.' },
  'h3x-pakketten': { label: 'Laad de pakketten in de bak', secs: 4, klaar: 'De pakketten liggen in de bak. Rij rustig.' },
  'h3x-soep': { label: 'Zet de soeppannen in de fietstas', secs: 3, klaar: 'De pannen staan in de tas. Deksels erop.' },
  'h3x-krant': { label: 'Pak de stapel wijkkranten op', secs: 3, klaar: 'De wijkkranten liggen klaar.' },
  'h3x-verhuizing': { label: 'Pak de eerste verhuisdoos aan', secs: 3, klaar: 'De eerste doos. Er rammelt iets.' },
  N8: { label: 'Prik jullie kaartje op het prikbord van Oma', secs: 3, klaar: 'Het kaartje hangt tussen de namen.' },
  N10: { label: 'Breng het dienblad naar het tafeltje', secs: 4, klaar: 'Vier glazen, niets gemorst.' },
  'h4y-markt': { label: 'Weeg een bakje bessen af', secs: 4, klaar: 'Tweehonderdvijftig gram. Tante Aaltje knikt.' },
  N11: { label: 'Laad het vat vet en de mosterd uit', secs: 4, klaar: 'Het vat vet staat binnen. Voor wie, zegt niemand.' },
  'h5-oogstfeest': { label: 'Zet een tafel in de tent', secs: 4, klaar: 'De tafel staat. Mintje telt de stoelen.' },
  'h6-bord': { label: 'Hang het bord van De Hoekers aan het hek', secs: 4, klaar: 'Het bord hangt: DE HOEKERS, WELKOM.' },
  'h11y-proef': { label: 'Zet een streep op de proeflijst', secs: 2, klaar: 'Een streep erbij. Nog niet goed genoeg.' },
  'h12d-plattegrond': { label: 'Bekijk de plattegrond van het museum', secs: 4, klaar: 'De gangen zitten in je hoofd.' },
  'h14-kanaal': { label: 'Zet een krat bieten op de weegbrug', secs: 3, klaar: 'De naald staat stil. Jurrien schrijft het op.' },
  'h15-jas': { label: 'Draag de soeppan van Beppe naar de auto', secs: 3, klaar: 'De pan staat veilig. Hij gaat mee.' },
  'd15x-tamtes': { label: 'Houd het bord voor Henk vast', secs: 3, klaar: 'Henk schildert verder. De naam is bijna af.' },
  'd16x-hindrik': { label: 'Zet de klapstoel van Tante Aaltje neer', secs: 3, klaar: 'De stoel staat. Achteraan, zoals Oom Hindrik wil.' },
};

export const MAX_HANDELING_LABEL = 44;

export const handelingVan = (st) => (st && st.id && REIS_HANDELINGEN[st.id]) || null;

// Eén tik van de handeling. sp = de eigen speler, d = de plek, r = de straal; geeft de nieuwe stand terug ({ t, klaar }).
// Te voet binnen r: de tijd loopt op; buiten r loopt hij half zo snel terug (zoals 'hold' in missions.js). In een voertuig binnen r staat hij
// stil, tot het vangnet: wie na VANGNET_S nog in het voertuig op de plek staat (de spelbot, een boot aan de kant) doet het toch, nooit een softlock.
export const VANGNET_S = 20;
export function tikHandeling(h, stand, { inVehicle, dist, r, dt }) {
  const t0 = stand && stand.t > 0 ? stand.t : 0;
  const d = Math.max(0, Math.min(dt, 0.5));   // een haperend beeld telt niet als vier seconden werk
  const binnen = dist <= r;
  const wacht = binnen && inVehicle ? ((stand && stand.wacht) || 0) + d : 0;
  const t = binnen && (!inVehicle || wacht >= VANGNET_S) ? t0 + d : binnen ? t0 : Math.max(0, t0 - d * 0.5);
  return { t, wacht, klaar: t >= h.secs };
}

// De tekst in de balk tijdens de handeling: eerst uitstappen, dan het werkwoord met de voortgang.
export function handelingDoel(h, stand, inVehicle) {
  if (inVehicle) return `Stap uit: ${h.label.charAt(0).toLowerCase()}${h.label.slice(1)}`;
  const pct = Math.min(100, Math.round(((stand && stand.t) || 0) / h.secs * 100));
  return pct > 0 ? `${h.label} · ${pct}%` : h.label;
}
