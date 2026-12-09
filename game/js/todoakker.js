// Te doen kent de akker (landbouw-audit 09-12, S7 #1479): een oogstklaar veld, een volle schuur en een contract dat bijna afloopt
// staan als rij in Te doen, met het perceel als kaartdoel. Tot nu toe stond voor de boerderij alleen het spaardoel er. Puur: de
// boerderijstand komt binnen (boerderijlive.js getBoerderij), de namen en plekken via de meegegeven functies. todo.js zet de rijen
// in de catalogus; scripts/todoakker_test.mjs. Samen spelen: de boerderij is van elke speler zelf (#429), dus elke speler ziet zijn
// eigen rijen; een gast die op de akker van een ander helpt, ziet die van de ander niet.
import { veldenOverzicht, veldPositie, GEWASSEN } from './boerderij.js';
import { perceelDef } from './percelen.js';
import { resterend } from './boerderijcontracten.js';

export const CONTRACT_KRAP_UUR = 24;   // een contract met minder dan een speldag te gaan komt in Te doen

const euroKg = (kg) => `${Math.round(kg).toLocaleString('nl-NL')} kg`;
const gewasNaam = (g) => (GEWASSEN[g] ? GEWASSEN[g].naam : 'je gewas');
const perceelNaam = (id) => { const d = perceelDef(id); return d && d.naam ? d.naam : 'je perceel'; };

// b: de boerderijstand. Geeft Te doen-rijen ({ key, group, icon, title, meta, status, medal, record, x, y, goal, detail }).
export function akkerTodoItems(b) {
  if (!b || !b.bedrijf || !b.bedrijf.percelen) return [];
  const out = [];
  const plek = (id) => { const q = veldPositie(b, id); return q && Number.isFinite(q.x) && Number.isFinite(q.y) ? q : null; };
  const rij = (key, title, meta, id, text, rows) => {
    const q = id ? plek(id) : null;
    out.push({
      key, group: 'loopbanen', icon: 'landmark', title, meta, status: 'nu', medal: null, record: '',
      x: q ? q.x : undefined, y: q ? q.y : undefined,
      goal: q ? { kind: 'place', id: key, name: perceelNaam(id), sub: 'je akker', x: q.x, y: q.y } : null,
      detail: { kicker: 'Je akker', text, rows },
    });
  };
  let velden = [];
  try { velden = veldenOverzicht(b); } catch (e) { velden = []; }
  for (const v of velden) {
    if (v.fase !== 'rijp') continue;
    rij('akker:rijp:' + v.id, `Oogstklaar: ${gewasNaam(v.gewas)}`, `${perceelNaam(v.id)} · oogsten met de maaidorser`, v.id,
      `${gewasNaam(v.gewas)} op ${perceelNaam(v.id)} is rijp. Zoek de lichtkolom en oogst met de maaidorser, of kies Oogst alles in Land en bedrijf.`,
      [['Perceel', perceelNaam(v.id)]]);
  }
  const kg = b.schuur && b.schuur.kg > 0 ? b.schuur.kg : 0;
  if (kg) {
    const id = b.bedrijf.actief && plek(b.bedrijf.actief) ? b.bedrijf.actief : velden.map((v) => v.id).find((q) => plek(q)) || null;
    rij('akker:schuur', 'De schuur is vol: lever af', `${euroKg(kg)} ${gewasNaam(b.schuur.gewas).toLowerCase()} · eerst afleveren, dan weer oogsten`, id,
      'Een volle schuur houdt de volgende oogst tegen. Laad de oogst op de aanhanger bij je erf, of laat de loonwerker afleveren (Land en bedrijf, Perceel).',
      [['In de schuur', `${euroKg(kg)} ${gewasNaam(b.schuur.gewas).toLowerCase()}`]]);
  }
  const actief = (b.contracten && Array.isArray(b.contracten.actief)) ? b.contracten.actief : [];
  for (const c of actief) {
    const uur = resterend(c, b.uren), nog = Math.max(0, (c.kg || 0) - (c.geleverd || 0));
    if (!nog || uur <= 0 || uur > CONTRACT_KRAP_UUR) continue;
    const wanneer = uur <= 1 ? 'binnen een uur' : `over ${uur} uur`;
    const id = velden.map((v) => v.id).find((q) => plek(q)) || null;
    rij('akker:contract:' + c.id, `Contract loopt ${wanneer} af`, `nog ${euroKg(nog)} ${gewasNaam(c.gewas).toLowerCase()} leveren`, id,
      `Je contract voor ${gewasNaam(c.gewas).toLowerCase()} loopt ${wanneer} af en er moet nog ${euroKg(nog)} geleverd worden. Lukt het niet, dan vervalt de bonus.`,
      [['Nog leveren', euroKg(nog)], ['Tijd', wanneer]]);
  }
  return out;
}
