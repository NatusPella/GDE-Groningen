// The words and numbers of the goal bar (UI version 2): as few words as possible, a step count as dots and the direction as an angle. Pure, no DOM.

const STEP_AT = /(?:^| · | )\b(stap|controlepunt) (\d+)\/(\d+)\b|\((\d+)\/(\d+)\)$/i;
const MAX_DOTS = 12;

/** "stap 2/4" or "Controlepunt 3/5" becomes dots: { title, sub, done, next, total }. total 0: nothing to show as dots, the text stays. */
export function goalStep(title, sub) {
  const t = String(title || ''),
    s = String(sub || '');
  for (const [field, text] of [
    ['sub', s],
    ['title', t],
  ]) {
    const m = STEP_AT.exec(text);
    if (!m) continue;
    const nr = Number(m[2] ?? m[4]),
      total = Number(m[3] ?? m[5]);
    if (!(total > 1 && total <= MAX_DOTS && nr >= 1 && nr <= total)) continue;
    const rest = (text.slice(0, m.index) + text.slice(m.index + m[0].length)).replace(/^ · | · $/g, '').trim();
    return { title: field === 'title' ? rest : t, sub: field === 'sub' ? rest : s, done: nr - 1, next: 1, total };
  }
  return { title: t, sub: s, done: 0, next: 0, total: 0 };
}

/** With an arrow and a distance next to it, "Ga naar:" says nothing more; "Bezig:" never did. */
export function goalShort(title, hasWay) {
  const t = String(title || '');
  return hasWay
    ? t.replace(/^(?:Bezig|Ga naar|Rij naar|Fiets naar|Vaar naar|Vlieg naar): /, '')
    : t.replace(/^Bezig: /, '');
}

/** The second line without what the bar already shows: the yellow route, the distance, the waiting story and how to drop your own goal. */
export function goalSubShort(sub, hasWay) {
  const s = String(sub || '');
  if (!hasWay) return s;
  return s
    .split(' · ')
    .filter(
      (part) =>
        !/^Volg de gele route$/.test(part) &&
        !/^\d+(?:[.,]\d+)? (?:m|km)$/.test(part) &&
        !/^(?:je verhaalmissie wacht|wissen via)/.test(part),
    )
    .join(' · ');
}

/** Screen angle in degrees (0 is straight ahead) from the player to a point, rounded to 15 degrees so the DOM is rarely written. */
export function goalBearing(from, to, anchor) {
  const up = anchor && Number.isFinite(anchor.upYaw) ? anchor.upYaw : 0;
  const deg = ((Math.atan2(to.y - from.y, to.x - from.x) - up) * 180) / Math.PI;
  const step = Math.round(deg / 15) * 15;
  return ((step % 360) + 360) % 360;
}
