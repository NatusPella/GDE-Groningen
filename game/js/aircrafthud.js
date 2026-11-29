// Schade-indicator voor helikopter en vliegtuig (29-11): een klein silhouet met per zone groen, geel of rood,
// en de bijhouder van het schademodel voor elk toestel in de wereld (aircraftdamage.js).
// Het silhouet staat boven het instrumentenpaneel, alleen zolang er iets mankeert en je zelf vliegt: een heel
// toestel toont niets. Geen getallen: een kleur en een woord, dus ook te lezen zonder kleur te zien.
import { hoofdspeler } from './players.js';
import { airKind, syncAir, extendBurn, hudData, hudHint, tickAir } from './aircraftdamage.js';

const SVG = {
  plane: `<path class="ah-body" d="M8 30 L30 26 L80 26 L96 29 L96 31 L80 34 L30 34 Z"/><path class="ah-wing" d="M40 30 L52 6 L58 6 L56 30 L58 54 L52 54 Z"/><path class="ah-tail" d="M8 30 L4 20 L10 20 L16 29 L10 40 L4 40 Z"/>`,
  heli: `<path class="ah-body" d="M30 28 Q40 20 60 24 Q72 28 66 38 Q52 46 36 40 Z"/><path class="ah-boom" d="M30 31 L8 29 L8 33 L30 35 Z"/><path class="ah-wing" d="M20 14 L80 14 L80 17 L20 17 Z"/>`,
};
export const AIR_HUD_CSS = `#hud .hud-airdmg{position:absolute;right:var(--hud-edge,46px);bottom:calc(var(--hud-edge,46px) + 196px);display:none;width:150px;padding:6px 8px;color:var(--ds-c-creme);text-shadow:var(--hud-shadow);background:color-mix(in srgb, var(--ds-c-inkt) 66%, transparent);border-radius:8px;pointer-events:none}
body.plane-flying #hud .hud-airdmg.on,body.heli-flying #hud .hud-airdmg.on{display:block}
#hud .hud-airdmg svg{width:100%;height:auto;display:block}
#hud .hud-airdmg .ah-body,#hud .hud-airdmg .ah-wing,#hud .hud-airdmg .ah-tail,#hud .hud-airdmg .ah-boom{fill:color-mix(in srgb, var(--ds-c-creme) 14%, transparent);stroke:color-mix(in srgb, var(--ds-c-creme) 40%, transparent);stroke-width:1}
#hud .hud-airdmg circle{stroke:color-mix(in srgb, var(--ds-c-inkt) 70%, transparent);stroke-width:1.5}
#hud .hud-airdmg circle.heel{fill:var(--mk-ok)}#hud .hud-airdmg circle.geel{fill:var(--ds-c-geel)}#hud .hud-airdmg circle.rood{fill:var(--ds-c-rood)}#hud .hud-airdmg circle.weg{fill:var(--ds-c-rood);stroke:var(--ds-c-creme)}
#hud .hud-airdmg circle.rood,#hud .hud-airdmg circle.weg{animation:ahPuls 1.2s ease-in-out infinite}
@keyframes ahPuls{50%{opacity:.55}}
#hud .hud-airdmg .ah-tekst{display:block;margin-top:2px;font-size:13px;line-height:1.25}
@media (prefers-reduced-motion: reduce){#hud .hud-airdmg circle{animation:none!important}}`;

let el = null, sig = '';

function build() {
  const hud = typeof document !== 'undefined' ? document.getElementById('hud') : null;
  if (!hud) return null;
  if (!document.getElementById('airdmg-css')) {
    const st = document.createElement('style');
    st.id = 'airdmg-css';
    st.textContent = AIR_HUD_CSS;
    document.head.appendChild(st);
  }
  const d = document.createElement('div');
  d.className = 'hud-airdmg';
  d.setAttribute('role', 'status');
  d.setAttribute('aria-live', 'polite');
  d.innerHTML = '<svg viewBox="0 0 100 60" aria-hidden="true"></svg><span class="ah-tekst"></span>';
  hud.appendChild(d);
  return d;
}

// Het silhouet tekenen als de staat verandert (alleen dan: geen werk per beeld).
export function renderAirHud(d) {
  if (!d || !d.any) return null;
  const s = d.kind + '|' + d.zones.map((z) => z.status).join(',');
  return { sig: s, svg: (SVG[d.kind] || '') + d.zones.map((z) => `<circle class="${z.status}" cx="${z.at[0]}" cy="${z.at[1]}" r="${z.status === 'heel' ? 4 : 6}"><title>${z.label}</title></circle>`).join('') };
}

function updateHud(w) {
  const pv = hoofdspeler(w).inVehicle;
  const v = pv && airKind(pv) && !pv.wrecked ? pv : null;
  const d = v ? hudData(v) : null;
  if (!d || !d.any) {
    if (el && sig !== '') { el.classList.remove('on'); sig = ''; }
    return;
  }
  if (!el) el = build();
  if (!el) return;
  const r = renderAirHud(d);
  const hint = hudHint(v);
  if (r.sig + hint !== sig) {
    sig = r.sig + hint;
    el.firstChild.innerHTML = r.svg;
    el.lastChild.textContent = hint;
  }
  el.classList.add('on');
}

function tickAircraft(dt, w) {
  for (const v of w.vehicles) {
    if (!airKind(v)) continue;
    syncAir(v);
    if (v.isHeli) tickAir(v, dt);
    extendBurn(v);
  }
  if (typeof document !== 'undefined') updateHud(w);
}

export const aircraftDamageKind = { id: 'aircraftdamage', tickPhase: 'world', tick: tickAircraft };
