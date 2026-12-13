// De rem bij een trage gast (#1669, aspecten-I I093): een gast waarvan de betrouwbare wachtrij vol zit of die al langer dan LAG_AFTER
// niets bevestigt, krijgt de helft van de snapshots (de rest van de verbinding zit dan al vol), zodat zijn lijn niet nog dieper
// vastloopt. Per gast: een snelle gast merkt er niets van. Alleen voor een gast die 'snaptijd' kent (de tijd staat dan in de kop van
// elk snapshot); een oudere gast rekent met seq / SNAP_HZ en houdt de volle snelheid. Puur, Node-safe.
export const REM_FACTOR = 0.5;

// status: 'ok' | 'lag' | 'lost' | 'verbinden'; vol: zit de betrouwbare wachtrij vol; kentSnaptijd: kent de gast de tijd in de kop.
export function snapHz(basis, { status = 'ok', vol = false, kentSnaptijd = false } = {}) {
  if (!kentSnaptijd) return basis;
  return status === 'lag' || vol ? basis * REM_FACTOR : basis;
}
