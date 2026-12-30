// Eigenaar-review: 20 screenshots (de laatste stap vóór desktop/release.sh, docs/RELEASEGATE.md).
// De coördinator maakt met één Electron-instantie 20 echte in-game screenshots van afgerond UI/UX-werk, de eigenaar geeft
// feedback en blokkerende feedback wordt eerst verwerkt. Daarna schrijft de coördinator het bewijsbestand
// release/owner-review.json: { "datum": "2026-11-21", "aantal": 20, "status": "akkoord" | "feedback verwerkt", "bestanden": [..] }.
// Delegatie (alleen "doel": "godot"): status "gedelegeerd" als de eigenaar het beoordelen heeft overgedragen. Dan zegt het
// bewijs dat de eigenaar niet heeft gekeken: "delegatie": { "citaat": "<woorden van de eigenaar>", "datum": "JJJJ-MM-DD" },
// "beoordeling": { "door": "coördinator (AI)", "eigenaarGekeken": false } en "nietBeoordeeld": ["..."].
// `release_gate.mjs --verify` keurt een release pas met dat bewijs. Nooduitgang: GDE_RELEASE_SKIP_OWNERREVIEW=1, alleen met akkoord van de eigenaar.
// Puur: geen bestandstoegang; de CLI geeft de ingelezen JSON door.
export const OWNER_REVIEW_FILE = 'release/owner-review.json';
export const MIN_SCREENSHOTS = 20;
export const DELEGATED = 'gedelegeerd';
export const OWNER_REVIEW_STATUS = ['akkoord', 'feedback verwerkt', DELEGATED];

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const filled = (s) => typeof s === 'string' && s.trim().length > 0;

function checkDelegation(bewijs, vandaag) {
  const p = [];
  if (bewijs.doel !== 'godot') p.push('owner-review.json: "gedelegeerd" geldt alleen met "doel": "godot"');
  const d = bewijs.delegatie || {};
  if (!filled(d.citaat)) p.push('owner-review.json: delegatie.citaat (de woorden van de eigenaar) ontbreekt');
  if (!DATE.test(String(d.datum || '')) || d.datum > vandaag) p.push('owner-review.json: delegatie.datum ontbreekt, is geen JJJJ-MM-DD of ligt in de toekomst');
  const b = bewijs.beoordeling || {};
  if (!filled(b.door) || !/coördinator/i.test(b.door) || !/\bAI\b/.test(b.door)) p.push('owner-review.json: beoordeling.door moet zeggen wie oordeelde: de coördinator, een AI');
  if (b.eigenaarGekeken !== false) p.push('owner-review.json: beoordeling.eigenaarGekeken moet false zijn; heeft de eigenaar gekeken, dan is de status niet "gedelegeerd"');
  if (!Array.isArray(bewijs.nietBeoordeeld) || !bewijs.nietBeoordeeld.length || !bewijs.nietBeoordeeld.every(filled)) p.push('owner-review.json: nietBeoordeeld (lijst van wat niet is beoordeeld) ontbreekt');
  return p;
}

// -> { ok, problemen, skipped, samenvatting }
export function checkOwnerReview(bewijs, { skip = false, vandaag = new Date().toISOString().slice(0, 10) } = {}) {
  if (skip) return { ok: true, skipped: true, problemen: [], samenvatting: 'owner_review: OVERGESLAGEN (GDE_RELEASE_SKIP_OWNERREVIEW=1, alleen met akkoord van de eigenaar)' };
  const problemen = [];
  if (!bewijs || typeof bewijs !== 'object') {
    return { ok: false, skipped: false, problemen: [`geen eigenaar-review: ${OWNER_REVIEW_FILE} ontbreekt of is onleesbaar (20 screenshots, feedback, daarna dit bewijs)`], samenvatting: 'owner_review: ontbreekt' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(bewijs.datum || ''))) problemen.push('owner-review.json: datum ontbreekt of is geen JJJJ-MM-DD');
  else if (bewijs.datum > vandaag) problemen.push('owner-review.json: datum ligt in de toekomst');
  if (!Number.isInteger(bewijs.aantal) || bewijs.aantal < MIN_SCREENSHOTS) problemen.push(`owner-review.json: aantal screenshots ${bewijs.aantal} is minder dan ${MIN_SCREENSHOTS}`);
  if (!OWNER_REVIEW_STATUS.includes(bewijs.status)) problemen.push(`owner-review.json: status "${bewijs.status}" moet een van ${OWNER_REVIEW_STATUS.map((s) => `"${s}"`).join(', ')} zijn (openstaande blokkerende feedback is nog niet verwerkt)`);
  if (!Array.isArray(bewijs.bestanden) || !bewijs.bestanden.length) problemen.push('owner-review.json: de lijst met bestanden ontbreekt');
  else if (Number.isInteger(bewijs.aantal) && bewijs.bestanden.length < bewijs.aantal) problemen.push(`owner-review.json: ${bewijs.bestanden.length} bestanden genoemd voor ${bewijs.aantal} screenshots`);
  if (bewijs.status === DELEGATED) problemen.push(...checkDelegation(bewijs, vandaag));
  const ok = problemen.length === 0;
  if (!ok) return { ok, skipped: false, problemen, samenvatting: 'owner_review: niet groen' };
  const samenvatting = bewijs.status === DELEGATED
    ? `owner_review: GEDELEGEERD, de eigenaar heeft NIET gekeken. Beoordeeld door ${bewijs.beoordeling.door}, ${bewijs.aantal} screenshots, ${bewijs.datum}. Delegatie van ${bewijs.delegatie.datum}: "${bewijs.delegatie.citaat}". Niet beoordeeld: ${bewijs.nietBeoordeeld.join('; ')}`
    : `owner_review: ${bewijs.status}, ${bewijs.aantal} screenshots, ${bewijs.datum}`;
  return { ok, skipped: false, problemen, samenvatting };
}
