// Over een hek of hindernis: de sprongstand uit bewegingrules.js (#207) op de botten van de speler.
// De aanroeper levert de pose aan, die elk beeld wordt hergebruikt (geen nieuwe objecten per beeld).
import { applyPose } from './actoranim.js';
import { sprongStand, klimStand } from './bewegingrules.js';

export function vaultPose(mesh, u, climb, t, pose) {
  if (climb) klimStand(t, pose); else sprongStand(u, pose);
  applyPose(mesh.userData, pose);
}
