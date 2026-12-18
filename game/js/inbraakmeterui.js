// De meter van de bewoner (DOM, tekening in inbraak.css): een strook boven het lockpickbalkje met gezien, belklok of slaapbalk en een tekst. Pure
// regels staan in inbraakmeter.js; hier alleen de tekening. Kleur is nooit de enige betekenis: de tekst zegt wat er gebeurt.
let meter = null, cssGeladen = false;
export function toonMeter(m) {
  if (typeof document === 'undefined' || !document.body || !document.createElement) return;
  if (!m) { if (meter) meter.hidden = true; return; }
  if (!cssGeladen) { cssGeladen = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./inbraak.css', import.meta.url).href; document.head.appendChild(l); }
  if (!meter) {
    meter = document.createElement('section'); meter.id = 'inbraak-meter'; meter.className = 'ib-meter'; meter.setAttribute('role', 'status');
    meter.innerHTML = '<div class="ib-baan ib-mbaan"><i class="ib-mvul"></i></div><div class="ib-tekst"></div>';
    document.body.appendChild(meter);
  }
  meter.hidden = false;
  const pct = m.bel ? m.bel.pct : m.fase === 'slaap' ? m.slaap : Math.max(m.gezien, m.alert);
  meter.dataset.status = m.status;
  meter.querySelector('.ib-mvul').style.width = (Math.max(0, Math.min(1, pct)) * 100).toFixed(0) + '%';
  meter.querySelector('.ib-tekst').textContent = m.tekst;
}

