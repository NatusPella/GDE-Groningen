// Snel laden (F9, #1043): de bedrading van snelladenregels.js met het spel. F9 laadt de snelle savegame van dit spel (F5 maakt hem).
// Samen spelen: wie de sessie draait stelt het laden voor en de anderen stemmen (groepAkkoord 'laden', geen hostrecht); een gast verlaat de
// sessie alleen zelf. Per speler: de snelle savegame is van de eigen opslag; niemand krijgt andermans stand.
import { groepAkkoord, meerSpelers } from './coopgroep.js';
import { stopCoopNet } from './coopnet.js';
import { laadSnel, heeftSnel } from './savegame.js';
import { bewaardFoutTekst } from './savebewaard.js';
import { maakSnelLaden } from './snelladenregels.js';

let gebonden = false;
export function initSnelLaden(world) {
  if (gebonden || typeof document === 'undefined') return;
  gebonden = true;
  const l = maakSnelLaden({
    nu: () => Date.now() / 1000,
    samen: () => meerSpelers(world),
    host: () => world.coopRole === 'host',
    bestaat: () => heeftSnel(world),
    laad: () => laadSnel(world),
    stop: () => { try { stopCoopNet(world); return true; } catch (e) { return false; } },
    akkoord: (ga, nee) => { groepAkkoord(world, 'laden', null, ga, nee); },
    melding: (t) => world.addMessage && world.addMessage(t, 4, { key: 'snelladen' }),
    fout: bewaardFoutTekst,
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'F9' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!document.body.classList.contains('game-started')) return;
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, [contenteditable="true"]')) return;
    e.preventDefault();
    e.stopPropagation();
    if (world.paused || world.pendingRespawn || (world.health != null && world.health <= 0)) return;
    l.druk();
  });
}
