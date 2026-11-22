// De keuring van de testbankstappen tuning, radio, muggings, voetbal en interieur (suite 'alles', 22-11): wat elk venster zag, als lijst fouten.
// Puur: geen Electron, geen netwerk. De stappen zelf staan in scripts/coop/coop.page.js (allesstap); de testbank (scripts/coop/testbank.mjs) roept keurSpelregelStappen aan.
// L = { tuning: { host, gast, gast2 }, radio: { ... }, ... }: per stap het 'alles-<stap>'-logbericht van elk venster (null = niets gelogd).
// Een venster dat zich overslaat ({ skip }) of een fout meldt ({ fout }) telt hier niet mee; dat melden de aanroeper.
export const SPELREGEL_STAPPEN = ['tuning', 'radio', 'muggings', 'voetbal', 'interieur'];
export const RADIO_KEUZE = { host: 'wierde', gast: 'nachtstreek' };      // wie welke zender kiest (de stap zet ze; gast2 kiest niets)
export const BEROOFD = 'gast';                                         // wie in de stap muggings wordt beroofd
export const MIN_GELD_BEROVING = 60;                                   // met minder geld kan een gast niet beroofd worden (muggingrules.stolenAmount)

const meetellen = (e) => !!e && !e.skip && !e.fout;
const vensters = (E) => Object.entries(E || {}).filter(([, e]) => meetellen(e));

export function keurTuning(E) {
  const f = [];
  for (const [n, e] of vensters(E)) {
    if (e.veld !== 'tuning') f.push(`tuning: ${n} kent het veld tuning niet in het bezorg-bericht (${e.veld})`);
    if (!(e.behouden && e.behouden.look && e.behouden.onderdeel)) f.push(`tuning: ${n} verloor de look-code of een onderdeel op weg naar de host (${JSON.stringify(e.behouden)})`);
    if (!e.onzinWeg) f.push(`tuning: ${n} liet onzin in de tuning door (een verzonnen onderdeel of een te lange code)`);
    if (n !== 'host' && !e.vraagHaak) f.push(`tuning: ${n} heeft geen haak om een eigen voertuig bij de host te laten bezorgen`);
  }
  return f;
}

export function keurRadio(E) {
  const f = [];
  for (const [n, e] of vensters(E)) {
    if (e.na !== e.eerder) f.push(`radio: ${n} kreeg een andere zender dan hij koos (${e.eerder} -> ${e.na}): de zender is lokaal per speler`);
    if (RADIO_KEUZE[n] && e.gekozen === true && e.na !== RADIO_KEUZE[n]) f.push(`radio: ${n} koos ${RADIO_KEUZE[n]} maar speelt ${e.na}`);
    if (!e.geenRadioInLijst) f.push(`radio: ${n} ziet een radio- of zenderveld in de spelerslijst (er hoort niets over het net)`);
    if (!e.volgt) f.push(`radio: ${n}: een passagier die volgt kreeg niet de zender van de bestuurder`);
  }
  const h = E && E.host, g = E && E.gast;
  if (meetellen(h) && meetellen(g) && h.gekozen === true && g.gekozen === true && h.na === g.na) f.push('radio: host en gast kozen een andere zender maar spelen dezelfde: de keuze van de een gaat door naar de ander');
  return f;
}

export function keurMuggings(E) {
  const f = [];
  for (const [n, e] of vensters(E)) {
    if (e.beroofd) {
      if (typeof e.mug === 'string') f.push(`muggings: ${n}: de beroving gaf een fout (${e.mug})`);
      else if (e.mug === true) {
        if (!(e.na < e.voor)) f.push(`muggings: ${n} werd beroofd maar zijn geld ging niet omlaag (${e.voor} -> ${e.na})`);
        if (!e.plek) f.push(`muggings: ${n}: de portemonnee ligt nergens op de kaart`);
      } else if (e.voor >= MIN_GELD_BEROVING) f.push(`muggings: ${n} had ${e.voor} euro maar kon niet beroofd worden (mug ${e.mug})`);
    } else if (e.na < e.voor - 1) f.push(`muggings: ${n} verloor geld (${e.voor} -> ${e.na}) terwijl alleen ${BEROOFD} beroofd werd: berovingen zijn lokaal tegen eigen geld`);
  }
  return f;
}

export function keurVoetbal(E) {
  const f = [];
  for (const [n, e] of vensters(E)) {
    if (!e.registreerd) f.push(`voetbal: ${n} heeft de wedstrijd voetbal niet geregistreerd`);
    if (e.blokGeldig === false) f.push(`voetbal: ${n} stuurt een ongeldig ratingblok mee (${String(e.blok).slice(0, 40)}): alleen een kort hexblok mag over het net`);
  }
  return f;
}

// Elk venster bouwt dezelfde kamer uit hetzelfde gebouw: wat twee vensters beide kennen (op de zaadwaarde van het gebouw) heeft dezelfde uitkomst.
export function keurInterieur(E) {
  const f = [];
  const lijsten = vensters(E).map(([n, e]) => [n, Array.isArray(e.gebouwen) ? e.gebouwen : []]);
  let gemeenschappelijk = 0;
  for (let i = 0; i < lijsten.length; i++) for (let j = i + 1; j < lijsten.length; j++) {
    const [na, la] = lijsten[i], [nb, lb] = lijsten[j];
    for (const x of la) {
      const y = lb.find((q) => q.seed === x.seed);
      if (!y) continue;
      gemeenschappelijk++;
      if (x.ok !== y.ok || x.hash !== y.hash) f.push(`interieur: ${na} en ${nb} bouwen uit gebouw ${x.seed} een andere kamer (${x.hash} tegen ${y.hash})`);
    }
  }
  if (lijsten.length >= 2 && !gemeenschappelijk) f.push('interieur: geen enkel gebouw kwam bij twee vensters voor; de vergelijking zegt niets (de spelers staan te ver uit elkaar of de gebouwen laden niet)');
  return f;
}

export const SPELREGEL_KEURINGEN = { tuning: keurTuning, radio: keurRadio, muggings: keurMuggings, voetbal: keurVoetbal, interieur: keurInterieur };

export function keurSpelregelStappen(L) {
  const f = [];
  for (const stap of SPELREGEL_STAPPEN) f.push(...SPELREGEL_KEURINGEN[stap]((L && L[stap]) || {}));
  return f;
}
