// De bakronde in het wagenscherm (#1378): vijf keer op de maat een portie uit de pan halen. Het scherm meet per slag hoe ver je van de maat zat (milliseconden, + te laat, - te vroeg)
// en geeft die lijst hier af; dit bestand maakt er een score en een omzetbonus van voor de dag. Puur: geen DOM, geen klok, geen Math.random (scripts/snackbakronde_test.mjs).
// Samen spelen: lokaal per speler; er gaat niets over het netwerk. Een gast die meewerkt (snacklive.workAlong) bakt in zijn eigen scherm niet voor jouw wagen.
export const SLAGEN = 5;
export const MAAT_MS = 700;           // de tijd tussen twee slagen
export const PERFECT_MS = 90, GOED_MS = 220, OK_MS = 420;
export const MAX_BONUS = 0.12;        // hoogstens 12% meer omzet die dag
const PUNTEN = [[PERFECT_MS, 1], [GOED_MS, 0.6], [OK_MS, 0.3]];

export const maat = () => Array.from({ length: SLAGEN }, (_, i) => (i + 1) * MAAT_MS);   // het moment van elke slag, vanaf de start van de ronde

// Een slag beoordelen: 1 (perfect), 0.6, 0.3 of 0.
export function slagPunten(afwijkingMs) {
  const a = Math.abs(Number(afwijkingMs));
  if (!Number.isFinite(a)) return 0;
  for (const [grens, p] of PUNTEN) if (a <= grens) return p;
  return 0;
}
// De hele ronde: score 0 tot 100 (ontbrekende slagen tellen als gemist), een bonus en een regel voor de speler.
export function beoordeel(slagen) {
  const lijst = Array.isArray(slagen) ? slagen.slice(0, SLAGEN) : [];
  let som = 0;
  for (let i = 0; i < SLAGEN; i++) som += slagPunten(lijst[i]);
  const score = Math.round((som / SLAGEN) * 100);
  const bonus = Math.round((score / 100) * MAX_BONUS * 1000) / 1000;
  const tekst = score >= 90 ? 'Een perfecte bakronde: de rij staat tot op de stoep.' : score >= 60 ? 'Een nette bakronde, de porties vliegen eruit.' : score > 0 ? 'Het ging wat rommelig, maar de klanten merken het nauwelijks.' : 'Alles verbrand. Morgen beter.';
  return { score, bonus, tekst };
}
