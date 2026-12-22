// Spelen (ADR 0096), a simple first version: tiles to the existing screens. Part B of the new UI brings the real one with
// the same contract: renderSpelen(host, part, ctx), part 'alles'|'vervoer'|'werk'|'sport', ctx = { world, open(sectionId, subId), close() }.
// May be called again and only rewrites when something changed. Co-op: the menu is per player.
import { tile } from './dsvisual.js';

const TILES = {
  alles: [['verhaal', '', 'verhaal', 'Verhaal'], ['todo', '', 'todo', 'Activiteiten'], ['loopbaan', '', 'loopbaan', 'Loopbanen'], ['map', '', 'kaart', 'Kaart']],
  vervoer: [['todo', '', 'todo', 'Activiteiten'], ['map', '', 'kaart', 'Kaart'], ['garage', '', 'auto', 'Garage']],
  werk: [['loopbaan', '', 'loopbaan', 'Loopbanen'], ['boerderij', 'boerderij', 'boerderij', 'Boerderij'], ['todo', '', 'todo', 'Bijbanen']],
  sport: [['voetbal', '', 'voetbal', 'Voetbal'], ['visboek', '', 'vis', 'Vissen'], ['todo', '', 'todo', 'Spelletjes']],
};
const SHOWN = new WeakMap();

export function renderSpelen(host, part, ctx) {
  if (!host) return;
  const list = TILES[part] || TILES.alles;
  const html = `<div class="pm-spelen">${list.map(([sec, sub, icon, label]) => tile({ icon, label, attrs: `data-spelen="${sec}:${sub}"` })).join('')}</div>`;
  if (SHOWN.get(host) === html && host.firstElementChild) return;
  SHOWN.set(host, html);
  host.innerHTML = html;
  host.onclick = (e) => {
    const b = e.target.closest('[data-spelen]');
    if (!b) return;
    e.stopPropagation();
    const [sec, sub] = b.dataset.spelen.split(':');
    ctx.open(sec, sub || undefined);
  };
}
