// Samen spelen (#683): de hulpjes van een meespeler bij de vijf herhaalbare banen die nu een helper-rol hebben:
// cabaret (mede-optreder), loket (tweede balie), snackoverlast (handhaver), tjalke (bemanning) en bietenoogst
// (helper). Puur: alleen kleine beslissingen en bedragen, zodat de baan en de test dezelfde regel gebruiken.
// De baan bepaalt zelf of de hulp nu kan (fase, afstand); dit bestand bepaalt wat één hulp oplevert.

export const HULP_MAX = 3;

// Dezelfde timingregels als de hoofdspeler (casework.heckleTiming): een meespeler die op de maat terugroept,
// levert de helft van de punten van een eigen grapje. Eén keer per grap.
export function medeGrapje(cueAt, t, gedaan = false) {
  if (gedaan) return { ok: false, soort: 'gedaan', punten: 0 };
  if (!Number.isFinite(cueAt) || !Number.isFinite(t)) return { ok: false, soort: 'geen', punten: 0 };
  const d = t - cueAt;
  if (d < 0) return { ok: false, soort: 'te-vroeg', punten: 0 };
  if (d <= 0.4) return { ok: true, soort: 'perfect', punten: 15 };
  if (d <= 0.9) return { ok: true, soort: 'ok', punten: 8 };
  return { ok: false, soort: 'te-laat', punten: 0 };
}

// Eén hulpstap erbij (tweede balie, bemanning, oogst): nooit boven HULP_MAX.
export function hulpStap(help) {
  const n = Math.min(HULP_MAX, Math.max(0, (help | 0) + 1));
  return n > (help | 0) ? { ok: true, help: n } : { ok: false, help: n };
}

// De extra fooi per hulpje, bovenop de gewone rondebeloning. De gast krijgt die via de gedeelde beloning;
// de host ziet hem in zijn eigen loon terug omdat de basis met dezelfde tip omhoog gaat (sidejobs.js).
const HULP_TIP = { kabaret: 0, balie: 10, handhaver: 15, bemanning: 10, oogst: 12, bar: 8, kraam: 8, gids: 10, instap: 5, frituur: 1 }; // frituur: de tweede frituurder bij de snackwagen (G42), een euro per geschepte snack bovenop de fooi van de klant // bar, kraam en gids: het bijbanenpakket van 22-11 (sidejob_pack.js)

// Samen spelen op de eigen boerderij (S4b, #1481, sidejob_boerderij.js): een bijrijder op de trekker stelt één keer per klus de machine
// bij (de rij wordt BOER_HULP.rijRuimte m ruimer) of laadt mee bij het perceel (laden twee keer zo snel). De opbrengst van het land is
// van de boer; de bijrijder krijgt loonwerk per afgeronde klus: BOER_HULP.loon keer hoe netjes de klus ging (0..1), vóór zijn eigen loonfactor.
export const BOER_HULP = { rijRuimte: 0.6, laadK: 2, loon: { rijen: 36, rit: 30 }, bereik: 12 };
export function boerLoonwerk(soort, netjes) {
  const basis = BOER_HULP.loon[soort] || 0;
  const k = Number.isFinite(netjes) ? Math.max(0, Math.min(1, netjes)) : 0;
  return Math.round(basis * (0.4 + 0.6 * k));
}
// Waarom de bijrijder nu niets kan doen (tekst), of null. st = { soort, laden, bijgesteld, meeLaden, speed, naast }
export function boerHulpWaarom(st = {}) {
  if (!((st.naast ?? 99) <= BOER_HULP.bereik)) return 'Rijd mee op de trekker om te helpen.';
  if (st.soort === 'rit') return !st.laden ? 'De kar is geladen: rij mee naar de afnemer.' : st.meeLaden ? 'Je laadt al mee.' : null;
  if (st.soort === 'rijen') return st.bijgesteld ? 'De machine staat voor deze ronde al goed.' : null;
  return 'Er is nu niets te helpen.';
}

export function hulpTip(soort, help) {
  const n = Math.min(HULP_MAX, Math.max(0, help | 0));
  if (soort === 'handhaver') return n > 0 ? HULP_TIP.handhaver : 0;
  return n * (HULP_TIP[soort] || 0);
}

// Samen spelen in stadsbus lijn 3 (G17, #1460): het hulpje rijdt mee en helpt bij een halte met E de wachtende reizigers instappen. Dan
// is de bus meteen klaar om te vertrekken en komt er een fooi bij (hulpTip 'instap', hooguit HULP_MAX keer per rondje). Eén keer per
// halte. st = { naast: m van het hulpje tot de bus, halte: de deuren staan open bij een halte, gedaan: deze halte al geholpen,
// wachtend: hoeveel reizigers er nog instappen }. Geeft waarom het nu niet kan (tekst), of null.
export const LIJN_HULP_R = 12;
export function lijnHulpWaarom(st = {}) {
  if (!((st.naast ?? 99) <= LIJN_HULP_R)) return 'Rijd mee in de bus om te helpen.';
  if (!st.halte) return 'Help bij een halte, als de deuren open zijn.';
  if (st.gedaan) return 'Je helpt bij deze halte al.';
  if (!((st.wachtend | 0) > 0)) return 'Er wacht niemand meer op de bus.';
  return null;
}
