// Aircraft lights (29-11): the L key and the small lamp on the HUD. In a plane or helicopter L flips the landing
// light (a car's L is the siren, emergency.js leaves aircraft alone); a small lamp row on the HUD shows what burns.
// Reads the state only: planeassist.js and planecontrol.js stay as they are.
import { hoofdspeler } from './players.js';
import { airKind } from './aircraftdamage.js';
import { aircraftLightState, toggleLandingLight } from './aircraftlights.js';
import { braceKeysHtml } from './keycap.js';

const AIR_LIGHT_CSS = `#hud .hud-airlight{position:absolute;right:var(--hud-edge,46px);bottom:calc(var(--hud-edge,46px) + 150px);display:none;gap:8px;padding:4px 8px;font-size:13px;line-height:1.2;color:var(--ds-c-creme);text-shadow:var(--hud-shadow);background:color-mix(in srgb, var(--ds-c-inkt) 66%, transparent);border-radius:8px;pointer-events:none}
body.plane-flying #hud .hud-airlight,body.heli-flying #hud .hud-airlight{display:flex}
#hud .hud-airlight i{display:inline-block;width:9px;height:9px;margin-right:4px;border-radius:50%;background:color-mix(in srgb, var(--ds-c-creme) 25%, transparent);vertical-align:baseline}
#hud .hud-airlight .on i{background:var(--ds-c-geel);box-shadow:0 0 6px var(--ds-c-geel)}`;

let el = null, sig = '';

function build() {
  const hud = typeof document !== 'undefined' ? document.getElementById('hud') : null;
  if (!hud) return null;
  if (!document.getElementById('airlight-css')) {
    const st = document.createElement('style');
    st.id = 'airlight-css';
    st.textContent = AIR_LIGHT_CSS;
    document.head.appendChild(st);
  }
  const d = document.createElement('div');
  d.className = 'hud-airlight';
  d.setAttribute('role', 'status');
  d.innerHTML = braceKeysHtml('<span data-l="nav"><i></i>Navigatie</span><span data-l="landing"><i></i>Landing ({L})</span>');
  hud.appendChild(d);
  return d;
}

function lampSig(s) {
  return (s.nav ? 'n' : '-') + (s.landing ? 'l' : '-');
}

function tickLights(dt, w) {
  const pv = hoofdspeler(w).inVehicle;
  const v = pv && airKind(pv) && !pv.wrecked ? pv : null;
  const night = w.dayNight ? w.dayNight.night : 0;
  if (v && v.driver === 'player' && w.input && w.input.wasPressed('l')) {
    const on = toggleLandingLight(v, night);
    w.input.consume('l');
    w.addMessage(on ? 'Landingslicht aan' : 'Landingslicht uit', 2, { key: 'airlight' });
  }
  if (typeof document === 'undefined' || !v) return;
  if (!el) el = build();
  if (!el) return;
  const s = aircraftLightState(v, night);
  const k = lampSig(s);
  if (k !== sig) {
    sig = k;
    el.querySelector('[data-l="nav"]').classList.toggle('on', s.nav);
    el.querySelector('[data-l="landing"]').classList.toggle('on', s.landing);
  }
}

export const aircraftLightKind = { id: 'aircraftlights', tickPhase: 'world', tick: tickLights };
