// Vastgehouden pose van een modulaire mens (verre voetgangers lopen op een lagere kloksnelheid, scene3d.js pedTier): geen huidupdate en geen botten in de matrixwandeling.
import { perfOff } from './devflags.js';

// a held pose is not worked out again by three.js (Skeleton.update) and not uploaded: the bone texture stays as it was
export function holdSkeleton(mesh, hold) {
  const body = mesh.userData.body;
  const sk = body && body.skeleton;
  if (!sk) return;
  if (!sk.__held) {
    sk.__held = { hold: false, real: sk.update };
    sk.update = function () { if (!this.__held.hold) this.__held.real.call(this); };
  }
  sk.__held.hold = hold;
  // De botten (~36 knopen per modulaire mens) lopen ook niet meer mee in de matrixwandeling zolang de pose vasthangt: de huid gebruikt
  // toch de botmatrices van de laatste echte update (zelfde achterstand als de vastgehouden pose), dus het beeld verandert niet.
  // Een vlag (matrixWorldAutoUpdate) helpt hier niet: three.js geeft `force` door zodra de mens zelf beweegt. Daarom hangt de armatuur
  // uit de kinderlijst van de mens zolang de pose vasthangt (arm.parent blijft staan) en komt er bij de eerstvolgende echte update terug.
  const arm = sk.bones[0] && sk.bones[0].parent;
  if (!arm || perfOff('botmatrix')) return;
  const home = arm.parent;
  if (!home) return;
  const at = home.children.indexOf(arm);
  if (hold && at >= 0) home.children.splice(at, 1);
  else if (!hold && at < 0) home.children.unshift(arm);
}

// Een figuur die verborgen in een voertuig zit (de bestuurder en de voorpassagier verder dan ~70 m, scene3d.js; v077 #1460): de auto
// beweegt, dus three geeft `force` door en de ~36 botten liepen elk frame mee terwijl er niets van getekend wordt. Zolang hij verborgen
// is, hangt zijn pose vast; wordt hij weer zichtbaar (in de voertuiglus, vóór de render), dan laat dezelfde aanroep hem los en rekent de
// wandeling van die frame de botten door: het beeld is gelijk. ?perfoff=figuurvast laat hem altijd los (de oude stand).
export function holdHiddenFigure(fig) {
  holdSkeleton(fig, !fig.visible && !perfOff('figuurvast'));
}
