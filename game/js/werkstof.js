// Stof, kluiten en meeuwen bij veldwerk (#1633): wat een trekker op het land achter zich laat, als pure regel zonder THREE of klok.
// De aanroeper geeft de eigen machine (taak, snelheid, werkt) en een kansfunctie; hij krijgt terug welke stofwolkjes er dit beeld bij komen en of er een
// meeuw roept. fx3d.spawnFxPuff tekent de wolkjes; de roep is een audiogebeurtenis (caw). Alles per speler en op het eigen scherm: elke speler ziet en hoort
// het werk van zijn eigen machine, er gaat niets over het net en niemand krijgt er iets voor. Bij beperkte beweging komt de helft aan wolkjes.

// per taak: wolkjes per seconde bij werksnelheid, kleur (aarde, stro), grootte en de meeuwenkans (meeuwen volgen de ploeg)
export const STOF = Object.freeze({
  ploegen: { rate: 7, kleur: [0.34, 0.26, 0.18], groot: 1.6, meeuw: true },
  cultiveren: { rate: 6, kleur: [0.42, 0.33, 0.22], groot: 1.4, meeuw: true },
  zaaien: { rate: 3, kleur: [0.5, 0.42, 0.3], groot: 1.0, meeuw: false },
  bemesten: { rate: 2, kleur: [0.4, 0.34, 0.2], groot: 1.0, meeuw: false },
  spuiten: { rate: 1.5, kleur: [0.75, 0.78, 0.8], groot: 0.9, meeuw: false },
  oogsten: { rate: 8, kleur: [0.82, 0.72, 0.4], groot: 1.8, meeuw: false },
});
const MEEUW_MIN_S = 7, MEEUW_SPREID_S = 9;     // een roep elke 7 tot 16 seconden zolang je ploegt
const MEEUW_VANAF = 0.04;                        // pas als er een stuk geploegd is (voortgang 0..1)
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const nieuwStof = () => ({ rest: 0, meeuwT: null });

// st: nieuwStof(). i: { taak, speed (m/s), werkt (werktuig staat in de grond en de aftakas draait waar nodig), voortgang (0..1), stil (beperkte beweging) }.
// rand: () => 0..1. Uitkomst: { wolkjes: [{ achter, zij, hoog, snelheid, leven, s0, s1, kleur, alpha }], meeuw } (achter en zij in m vanaf het midden van de machine).
export function stofStap(st, dt, i, rand = Math.random) {
  const uit = { wolkjes: [], meeuw: false, meeuwActief: false };
  const p = i && STOF[i.taak];
  if (!st || !p || !(dt > 0) || !i.werkt) { if (st) st.meeuwT = null; return uit; }
  const v = Math.abs(Number(i.speed) || 0);
  if (v >= 0.8) {
    const rate = p.rate * clamp(v / 4, 0.3, 1.4) * (i.stil ? 0.5 : 1);
    st.rest += rate * dt;
    let n = Math.floor(st.rest); st.rest -= n; n = Math.min(n, 4);
    for (let k = 0; k < n; k++) {
      uit.wolkjes.push({
        achter: 2.5 + rand() * 1.5, zij: (rand() - 0.5) * 2.4, hoog: 0.3 + rand() * 0.5, snelheid: 0.4 + rand() * 0.8, leven: 1.2 + rand() * 1.0,
        s0: 0.5 * p.groot, s1: (1.6 + rand() * 0.8) * p.groot, kleur: p.kleur, alpha: 0.22 + rand() * 0.14,
      });
    }
  }
  uit.meeuwActief = !!(p.meeuw && (Number(i.voortgang) || 0) >= MEEUW_VANAF);   // de zwerm in beeld (meeuwzwerm.js) volgt dezelfde voorwaarde als de roep
  if (p.meeuw && (Number(i.voortgang) || 0) >= MEEUW_VANAF) {
    if (st.meeuwT == null) st.meeuwT = MEEUW_MIN_S + rand() * MEEUW_SPREID_S;
    st.meeuwT -= dt;
    if (st.meeuwT <= 0) { uit.meeuw = true; st.meeuwT = MEEUW_MIN_S + rand() * MEEUW_SPREID_S; }
  }
  return uit;
}
