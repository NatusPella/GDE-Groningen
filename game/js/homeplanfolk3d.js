// De bewoners van een thuisplan in beeld (#1162, #1185; de regels zijn homeplanfolk.js): een figuur per bewoner uit het persoonssysteem
// (models3d_people.js), lokaal gebouwd bij het binnengaan en weer opgeruimd bij het verlaten. Niets over het net, geen voortgang.
import { buildPersonMesh, animatePersonWalk } from './models3d_people.js';
import { npcLook } from './interiornpc.js';
import { makeFolk, stepFolk } from './homeplanfolk.js';
import { devWarn } from './devwarn.js';

// Zet de bewoners in de groep van het plan (plan-assen: x langs de voorkant, z naar achteren). Geeft { folk, figs } of null.
export function addFolk(group, plan, seed = 1) {
  const folk = makeFolk(plan, seed);
  if (!folk.length) return null;
  const figs = [];
  folk.forEach((f, i) => {
    const look = npcLook(f.role, 4242 + seed, i);
    let fig;
    try { fig = buildPersonMesh(look.shirt, look.skin, look.opts); } catch (e) { return; }
    fig.name = 'bewoner:' + f.id;
    fig.position.set(f.w.u, 0.02, f.w.v);
    group.add(fig);
    figs.push({ f, fig });
  });
  return { folk, figs };
}
export function updateFolk(state, dt) {
  if (!state) return;
  stepFolk(state.folk, dt);
  for (const { f, fig } of state.figs) {
    fig.position.set(f.u, 0.02, f.v);
    fig.rotation.y = f.yaw;
    try { animatePersonWalk(fig, f.moving ? 1.1 : 0, dt); } catch (e) { devWarn('homeplanfolk3d: animatie', e); }
  }
}
