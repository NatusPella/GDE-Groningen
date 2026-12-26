// De laadarm van de laadmachine: hoe hoog de arm staat en hoe de bak gekanteld is. Puur, zonder three.js.
// Z heft de arm, X laat hem zakken; komma kantelt de bak naar je toe, punt kiept hem uit.
export const ARM_MAX = 0.75;            // radialen omhoog vanaf de rijstand
export const BAK_MIN = -0.9;            // uitgekiept
export const BAK_MAX = 0.45;            // naar achteren gekanteld
const ARM_SNELHEID = 0.45, BAK_SNELHEID = 1.0; // radialen per seconde: rustig, zoals hydrauliek

const klem = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function armInvoer(input) {
  const d = (k) => (input?.isDown?.(k) ? 1 : 0);
  return { arm: d('z') - d('x'), bak: d(',') - d('.') };
}

export function stapArm(stand, invoer, dt) {
  const s = stand || { arm: 0, bak: 0 };
  if (!invoer.arm && !invoer.bak) return s;
  return {
    arm: klem(s.arm + invoer.arm * ARM_SNELHEID * dt, 0, ARM_MAX),
    bak: klem(s.bak + invoer.bak * BAK_SNELHEID * dt, BAK_MIN, BAK_MAX),
  };
}
