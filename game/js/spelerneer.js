// Is de speler neer (dood, of wachtend op de terugkeer na een dood)? #1605 bevinding 36: p.dead werd op tien plekken gelezen en nergens op de
// speler gezet; de echte toestand is w.pendingRespawn of een gezondheid van nul. Eén helper, pure regel, node-veilig.
export function spelerNeer(w, p) {
  if (p && p.dead) return true;
  if (!w) return false;
  if (w.pendingRespawn) return true;
  return Number.isFinite(w.health) && w.health <= 0;
}
