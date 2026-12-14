// De dienstboot van de Kadedienst (#1563, golf12): bij elke jachthaven ligt een vrije rondvaartboot klaar voor wie de dienst wil varen.
// Pure regels, zonder three.js of wereld, zodat ze testbaar zijn. Samen spelen: de boot ligt klaar voor ELKE speler die bij de haven staat,
// niet alleen voor wie het spel opende; hij blijft liggen zolang er een speler in de buurt is.

export const DIENSTBOOT_WEG = 600; // m: een ongebruikte dienstboot verdwijnt als alle spelers zo ver weg zijn
export const HAVEN_NABIJ = 120;    // m: een speler die zo dichtbij staat krijgt een boot klaar
export const BOOT_NABIJ = 200;     // m: een rondvaartboot zo dichtbij de kade telt als "er ligt er al een"

const afstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// De ongebruikte dienstboot die weg mag: niemand zit erin, geen enkele speler is binnen DIENSTBOOT_WEG en hij ligt niet bij de haven
// die een speler nu gebruikt. lichamen: alle spelers van deze wereld (host en gasten); haven: { x, y } of null (de haven bij de host).
export function dienstBootWeg(lichamen, voertuigen, haven) {
  for (const v of voertuigen || []) {
    if (!v || !v.dienstBoot || v.driver || v.passenger) continue;
    const dichtbij = (lichamen || []).some((l) => l && afstand(v, l) <= DIENSTBOOT_WEG);
    if (!dichtbij && !(haven && afstand(v, haven) < BOOT_NABIJ)) return v;
  }
  return null;
}

// Moet er voor deze speler een dienstboot bij deze haven komen? Niet als hij in een voertuig zit, te ver van de haven staat of er al een
// bruikbare rondvaartboot (dienstboot of eigen boot) bij de kade ligt.
export function dienstBootNodig(lichaam, haven, voertuigen, isRondvaartboot) {
  if (!lichaam || !haven) return false;
  if (lichaam.inVehicle || lichaam.inVeh) return false;
  if (afstand(lichaam, haven) > HAVEN_NABIJ) return false;
  return !(voertuigen || []).some((v) => isRondvaartboot(v) && !v.wrecked && !v.sinking && afstand(v, haven) < BOOT_NABIJ && (v.dienstBoot || v.playerOwned));
}
