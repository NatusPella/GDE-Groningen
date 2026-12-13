// Te doen: een kan-stap (het verhaal gaat ook zonder door, #1460) herkenbaar als vrij, met "Als je wilt:" voor de titel (#1620).
// Pure functie, zonder wereld. Samen spelen: lokale weergave, geen invloed op voortgang of protocol.
export const KAN_VOORVOEGSEL = 'Als je wilt: ';
export const kanTitel = (titel) => {
  const t = String(titel || '').trim();
  if (!t) return t;
  return t.startsWith(KAN_VOORVOEGSEL.trim()) ? t : KAN_VOORVOEGSEL + t;
};
