// De minimale cockpit van de ontspannen vliegmodus (29-11): een grote kunstmatige horizon, de snelheid met een gekleurde veilige band,
// de hoogte, het gas als balk, de landingshulp (een stip die je in de ring vliegt) en één regel hint. Geen kompas, geen
// stijgsnelheid, geen wind, geen kleppen of gestel: die doen er in deze modus niet toe. De data komt uit planeassist.js cockpitData();
// de pagina .scr/vliegtuig-besturing/index.html laadt dit bestand los om de kaart te bekijken.
// Alleen DOM en canvas; geen THREE.

const TWEEPI = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
import { markerColors } from './a11y.js';

// de kleuren van de zones volgen het palet van het spel (ook de kleurenblindpaletten van a11y.js)
const kleur = () => { const m = markerColors(); return { rood: m.danger, oranje: m.job, groen: m.ok }; };

const CSS = `body.plane-flying.plane-relaxed #hud .hud-instr{display:none}
body.plane-flying.plane-relaxed #hud .hud-speedo{display:none}
#hud .hud-cockpit{position:absolute;right:var(--hud-edge,46px);bottom:var(--hud-edge,46px);display:none;width:304px;padding:10px 12px;color:var(--ds-c-ink-inkt);background:var(--ds-c-ink-papier);border:var(--ds-lijn-zeef) solid var(--ds-c-ink-inkt);border-left:8px solid var(--ds-c-ink-bord);border-radius:8px;box-shadow:var(--ds-schaduw-hard);font-family:var(--ds-font-zeef-kop);font-weight:600}
body.plane-flying.plane-relaxed #hud .hud-cockpit{display:block}
#hud .hud-cockpit .hc-top{display:flex;gap:12px;align-items:center}
#hud .hud-cockpit canvas{flex:none;width:132px;height:132px}
#hud .hud-cockpit .hc-num{flex:1;min-width:0}
#hud .hud-cockpit .hc-num b{display:block;font-weight:800;font-size:34px;line-height:34px;letter-spacing:1px}
#hud .hud-cockpit .hc-num span{display:block;font-size:14px;color:var(--ds-c-inkt-zacht);margin-bottom:6px}
#hud .hud-cockpit .hc-band{position:relative;height:12px;border:2px solid var(--ds-c-ink-inkt);margin:2px 0 8px;background:var(--ds-c-ink-papier)}
#hud .hud-cockpit .hc-band i{position:absolute;top:0;bottom:0}
#hud .hud-cockpit .hc-band u{position:absolute;top:-5px;width:4px;height:20px;background:var(--ds-c-ink-inkt);margin-left:-2px;text-decoration:none}
#hud .hud-cockpit .hc-row{display:flex;gap:10px;align-items:center;margin-top:8px;font-size:14px}
#hud .hud-cockpit .hc-bar{flex:1;height:12px;border:2px solid var(--ds-c-ink-inkt);background:var(--ds-c-ink-papier)}
#hud .hud-cockpit .hc-bar i{display:block;height:100%;background:var(--ds-c-ink-bord)}
#hud .hud-cockpit .hc-land{display:none;margin-top:8px;align-items:center;gap:10px;font-size:14px}
#hud .hud-cockpit .hc-land.on{display:flex}
#hud .hud-cockpit .hc-land canvas{width:96px;height:64px}
#hud .hud-cockpit .hc-hint{margin-top:8px;font-size:15px;line-height:19px;min-height:40px;font-family:var(--ds-font-zeef-tekst)}`;

// De horizon: een grote bal met lucht en gras, een vaste neuspijl en een kantelhoek die je ziet (begrensd door de hulp).
function tekenHorizon(ctx, d, S = 132) {
  const c = S / 2, r = c - 4;
  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.beginPath(); ctx.arc(c, c, r, 0, TWEEPI); ctx.clip();
  ctx.translate(c, c);
  ctx.rotate(-d.roll);
  const off = clamp(d.pitch * 110, -r, r);   // neus omhoog: de horizon zakt
  const mk = markerColors();
  ctx.fillStyle = mk.police; ctx.fillRect(-S, -S + off, S * 2, S);
  ctx.fillStyle = mk.ok; ctx.fillRect(-S, off, S * 2, S);
  ctx.strokeStyle = 'white'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-S, off); ctx.lineTo(S, off); ctx.stroke();
  ctx.lineWidth = 1.5;
  for (const k of [-1, 1]) { const y = off + k * 22; ctx.beginPath(); ctx.moveTo(-14, y); ctx.lineTo(14, y); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = 'black'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(c, c, r, 0, TWEEPI); ctx.stroke();
  // de neuspijl: het vliegtuigje dat je stuurt
  ctx.strokeStyle = mk.mission; ctx.lineWidth = 4; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(c - 34, c + 2); ctx.lineTo(c - 10, c + 2); ctx.lineTo(c, c - 10); ctx.lineTo(c + 10, c + 2); ctx.lineTo(c + 34, c + 2); ctx.stroke();
}

// De landingshulp: vlieg de stip in de ring. Links/rechts is de richting, boven het midden is te hoog.
function tekenLanding(ctx, g, W = 96, H = 64) {
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2;
  const mk = markerColors();
  ctx.strokeStyle = 'black'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, H - 2);
  ctx.globalAlpha = 0.35; ctx.strokeStyle = 'black'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(cx, 4); ctx.lineTo(cx, H - 4); ctx.moveTo(4, cy); ctx.lineTo(W - 4, cy); ctx.stroke();
  ctx.globalAlpha = 1;
  const goed = g && g.on && Math.abs(g.glide) < 0.5;
  ctx.shadowColor = goed ? mk.ok : 'transparent'; ctx.shadowBlur = goed ? 10 : 0;
  ctx.strokeStyle = goed ? mk.ok : mk.job; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, 11, 0, TWEEPI); ctx.stroke();
  ctx.shadowBlur = 0;
  if (!g) return;
  const x = cx + clamp(g.bar, -1, 1) * (W / 2 - 8), y = cy - clamp(g.glide, -1, 1) * (H / 2 - 8);
  ctx.fillStyle = goed ? mk.ok : 'black';
  ctx.beginPath(); ctx.arc(x, y, 5, 0, TWEEPI); ctx.fill();
}

// De hints bevatten toetstokens ({W}, {SPACE}): textContent zet ze niet om, dus de speler zou 'Gas terug met {S}' lezen. `naam(token)` geeft de toetsnaam
// (planeflight.js geeft de gekozen toets mee); zonder naam blijft alleen het token zelf staan, zonder accolades.
export const toetsTekst = (txt, naam) => String(txt || '').replace(/\{(\w+)\}/g, (m, k) => (naam ? naam(k) : k));

// Het paneel in root (standaard #hud); geeft { el, zet(data, naam), weg() } of null zonder document.
export function maakCockpit(root = typeof document !== 'undefined' ? document.getElementById('hud') : null, { naam = null } = {}) {
  if (typeof document === 'undefined' || !root) return null;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);
  const el = document.createElement('div');
  el.className = 'hud-cockpit';
  el.innerHTML = '<div class="hc-top"><canvas width="132" height="132" data-k="hor"></canvas>'
    + '<div class="hc-num"><b data-k="speed">0</b><span>km/u</span><div class="hc-band" data-k="band"></div><b data-k="alt">0</b><span>m hoogte</span></div></div>'
    + '<div class="hc-row"><span>Gas</span><div class="hc-bar"><i data-k="thr"></i></div><span data-k="thrn">0%</span></div>'
    + '<div class="hc-land" data-k="landrow"><canvas width="96" height="64" data-k="land"></canvas><span data-k="landtxt"></span></div>'
    + '<div class="hc-hint" data-k="hint"></div>';
  root.appendChild(el);
  const q = (k) => el.querySelector(`[data-k="${k}"]`);
  const hor = q('hor').getContext('2d'), land = q('land').getContext('2d');
  const last = {};
  const set = (k, txt) => { if (last[k] !== txt) { last[k] = txt; q(k).textContent = txt; } };
  let bandKey = '';
  return {
    el,
    zet(d) {
      if (!d) return;
      set('speed', String(d.speedKmh)); set('alt', String(d.altM));
      q('thr').style.width = d.throttle + '%'; set('thrn', d.throttle + '%');
      set('hint', toetsTekst(d.hint, naam));
      // de veilige band: rood, oranje, groen, oranje; de wijzer staat op de snelheid
      const b = d.band, key = JSON.stringify(b);
      if (key !== bandKey) {
        bandKey = key;
        const bar = q('band');
        const KLEUR = kleur();
        const stuk = (a, z, kl) => `<i style="left:${a / b.max * 100}%;width:${(z - a) / b.max * 100}%;background:${kl}"></i>`;
        bar.innerHTML = stuk(0, b.rood, KLEUR.rood) + stuk(b.rood, b.oranje, KLEUR.oranje) + stuk(b.oranje, b.hoog, KLEUR.groen) + stuk(b.hoog, b.max, KLEUR.oranje) + '<u></u>';
      }
      q('band').querySelector('u').style.left = clamp(d.speedKmh / b.max, 0, 1) * 100 + '%';
      q('speed').style.color = d.zone !== 'groen' ? kleur()[d.zone] : '';
      const g = d.guide;
      q('landrow').classList.toggle('on', !!g);
      if (g) { set('landtxt', `Baan: ${g.dist} m`); tekenLanding(land, g); }
      tekenHorizon(hor, d);
    },
    weg() { el.remove(); st.remove(); },
  };
}
