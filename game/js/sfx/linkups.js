import { hoofdspeler } from '../players.js';
// Linkups (issue #173): which game events trigger which effect of fxbank.js,
// for the events that carry no audio event of their own. Each rule watches
// state the game already keeps (bridges, trains, the player) and emits one
// { kind: 'fx', name, x, y } audio event on a change, never every frame. No
// Web Audio here and no timers: the events go through world.audioEvents like
// all others, so the voice budget and the per-effect gap in audio.js apply,
// and nothing is allocated that would have to be released. Pure, so
// scripts/sfx_linkups_test.mjs can run it on fake worlds.
//
// Not in this table because the game already pushes an audio event for them:
// door_open/door_close, splash, crossing_bell, train_horn, carbid, explosion
// (audio.js plays those), and the shop bell and the fairground bump, which
// shops.js and kermis.js push themselves (SELF_PUSHED below).

export const SELF_PUSHED = [
  // de hengel (hengelen.js: uitwerpen, beet, vangst, ontsnapt of te vroeg) en een hapje (horeca.js); de basisnaam, de bank heeft varianten
  { fx: 'hengel_uitwerp', where: 'hengelen.js (cast: de lijn gaat uit en het dobbertje plopt)' },
  { fx: 'hengel_beet', where: 'hengelen.js (bite: een vis zit aan de haak)' },
  { fx: 'hengel_vangst', where: 'hengelen.js (catch: de vis wordt binnengehaald)' },
  { fx: 'hengel_los', where: 'hengelen.js (lost of early: de vis ontsnapt)' },
  { fx: 'horeca_hap', where: 'horeca.js (tryHorecaInteract: een hapje en een drankje)' },
  // het stadion (29-11): arenalive.js speelt ze via haakFx na een wedstrijdevent; de keuze per event staat in sfx/arenasound.js (cuesFor)
  { fx: 'stadion_fluit_kort', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_fluit_lang', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_fluit_drie', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_fluit_overtreding', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_trap_zacht', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_trap_hard', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_stuit_gras', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_paal', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_lat', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_net', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_keeper', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_kopbal', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_stap_gras', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_slide', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_juich', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_ooh', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_boe', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_golf', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_klap', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_trommel', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_toeter', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  { fx: 'stadion_omroep', where: 'arenalive.js (arenaEvent of arenaTick, regels in sfx/arenasound.js)' },
  // de UI-geluidstaal: sfx/ui.js speelt ze op de UI-bus (uiFx), de keuze per melding staat in sfx/uitaal.js
  { fx: 'ui_tab', where: 'sfx/ui.js (een tab van een menu: menunav.js geeft sound tab)' },
  { fx: 'ui_weiger', where: 'sfx/ui.js (melding: te weinig geld, kan niet)' },
  { fx: 'ui_toast', where: 'sfx/ui.js (melding van soort tip, missie of reis)' },
  { fx: 'ui_kaart_open', where: 'sfx/ui.js (de kaart gaat open)' },
  { fx: 'ui_kaart_dicht', where: 'sfx/ui.js (de kaart gaat dicht)' },
  { fx: 'ui_ontdek', where: 'sfx/ui.js (nieuwe streek, nieuwe vissoort)' },
  { fx: 'ui_uitkijk', where: 'sfx/ui.js (een uitkijkpunt gebruikt)' },
  { fx: 'ui_verzameld', where: 'sfx/ui.js (verzamelen)' },
  { fx: 'ui_loopbaan', where: 'sfx/ui.js (loopbaan: een niveau omhoog)' },
  { fx: 'ui_uitgave', where: 'sfx/ui.js (het geld daalt met 2 euro of meer)' },
  { fx: 'ui_gevaar', where: 'sfx/ui.js (melding van soort politie of gevaar)' },
  { fx: 'ui_speler_binnen', where: 'sfx/ui.js (melding "<naam> doet mee." van coopnet.js: een speler komt binnen)' },
  { fx: 'ui_speler_weg', where: 'sfx/ui.js (melding "heeft het spel verlaten" of "is weggevallen" van coopnet.js)' },
  { fx: 'ui_uitnodiging', where: 'sfx/ui.js (melding van een uitnodiging voor een opdracht, coopmeedoen.js uitnodigingTekst)' },
  // de missie-stings (sfx/stingen.js, soort 'missiesting' in world.audioEvents) en de kassa van een aankoop (shops.js zet world.kassaKlik, ui.js speelt hem)
  { fx: 'missie_start', where: 'audio.js (de missiefase wordt active) en stingen.push(world, "start")' },
  { fx: 'missie_stap', where: 'stingen.push(world, "stap"): de missie-runner bij een voltooide tussenstap' },
  { fx: 'missie_bijna', where: 'stingen.push(world, "bijna"): de runner bij bijna mislukken (argwaan, schade, de klok)' },
  { fx: 'missie_mislukt', where: 'sfx/ui.js (een melding met mislukt) en stingen.push(world, "mislukt")' },
  { fx: 'missie_geslaagd', where: 'audio.js (de melding geklaard) en stingen.push(world, "geslaagd")' },
  { fx: 'missie_geslaagd_groot', where: 'stingen.push(world, "geslaagd_groot"): het slot van een akte' },
  { fx: 'medaille_brons', where: 'audio.js (recordChallengeResult geeft medaille 1 mee)' },
  { fx: 'medaille_zilver', where: 'audio.js (recordChallengeResult geeft medaille 2 mee)' },
  { fx: 'medaille_goud', where: 'audio.js (recordChallengeResult geeft medaille 3 mee)' },
  { fx: 'scene_in', where: 'stingen.push(world, "scene_in"): de cutscene-runner bij het begin van een scene' },
  { fx: 'scene_uit', where: 'stingen.push(world, "scene_uit"): de cutscene-runner bij het einde van een scene' },
  { fx: 'winkel_kassa', where: 'shops.js (pay: world.kassaKlik) en sfx/ui.js (het geld daalt na een aankoop)' },
  { fx: 'shop_bell', where: 'shops.js (interact: de winkel gaat open)' },
  { fx: 'kermis_ding', where: 'kermis.js (botsauto raakt een ander)' },
];

const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const ev = (name, x, y, extra = {}) => ({ kind: 'fx', name, x, y, ...extra });

// Each rule: { id, fx, source, init() -> state, step(state, world, env, out) }.
export const LINK_RULES = [
  {
    id: 'brug-lift',
    fx: 'bridge_clunk',
    source: 'movablebridges.js: b.state naar opening (de brug komt los) en naar up (het dek valt in het slot)',
    init: () => new WeakMap(),
    step(seen, world, env, out) {
      for (const b of env.bridges()) {
        const was = seen.get(b);
        seen.set(b, b.state);
        if (was === undefined || was === b.state) continue;
        if (b.state === 'opening') out.push(ev('bridge_clunk', b.x, b.y));
        else if (b.state === 'up') out.push(ev('bridge_clunk', b.x, b.y, { gain: 0.8, rate: 0.9 }));
      }
    },
  },
  {
    id: 'brug-schip',
    fx: 'ship_horn',
    source: 'movablebridges.js: b.state naar warn (een schip vraagt de brug open)',
    init: () => new WeakMap(),
    step(seen, world, env, out) {
      for (const b of env.bridges()) {
        const was = seen.get(b);
        seen.set(b, b.state);
        if (was === undefined || was === b.state || b.state !== 'warn') continue;
        const boat = b.boats && b.boats.size ? [...b.boats.keys()].find((k) => k && Number.isFinite(k.x)) : null;
        out.push(boat ? ev('ship_horn', boat.x, boat.y) : ev('ship_horn', b.x, b.y, { gain: 0.7 }));
      }
    },
  },
  {
    id: 'trein-voorbij',
    fx: 'train_pass',
    source: 'railway.js: getTrains(), een trein die op de luisteraar af komt en over ~2 s voorbij is',
    init: () => new WeakMap(),
    step(seen, world, env, out) {
      const L = env.listener();
      for (const t of env.trains()) {
        const c = t.cars && t.cars[Math.floor(t.cars.length / 2)];
        if (!c) continue;
        const d = dist(c.x, c.y, L.x, L.y);
        let s = seen.get(t);
        if (!s) { s = { d, t: world.time, fired: -1e9 }; seen.set(t, s); continue; }
        const dt = world.time - s.t;
        if (dt <= 0) continue;
        const closing = (s.d - d) / dt;
        s.d = d; s.t = world.time;
        if (closing > 6 && d < 260 && d / closing < 2.3 && world.time - s.fired > 25) {
          s.fired = world.time;
          out.push(ev('train_pass', c.x, c.y));
        }
      }
    },
  },
  {
    id: 'trein-remmen',
    fx: 'rail_squeal',
    source: 'railway.js: een rijdende trein (> 5 m/s) komt tot stilstand',
    init: () => new WeakMap(),
    step(seen, world, env, out) {
      for (const t of env.trains()) {
        const c = t.cars && t.cars[0];
        if (!c) continue;
        const v = Math.abs(t.pv || 0);
        let s = seen.get(t);
        if (!s) { s = { moving: v > 5 }; seen.set(t, s); continue; }
        if (v > 5) s.moving = true;
        else if (v < 0.4 && s.moving) { s.moving = false; out.push(ev('rail_squeal', c.x, c.y)); }
      }
    },
  },
  {
    id: 'voertuigdelen',
    fx: 'part_rip',
    also: ['hood_thump', 'bus_door_hiss'],
    source: 'vehicledoors.js: v.doors.loose krijgt een deel erbij (scheurt los), kap/klep/laadklep komt dicht, een busdeur (schuif) gaat open of dicht',
    init: () => new WeakMap(),
    step(seen, world, env, out) {
      if (!env.vehicles) return;
      const L = env.listener();
      for (const v of env.vehicles()) {
        const st = v && v.doors;
        if (!st || dist(v.x, v.y, L.x, L.y) > 120) continue;
        let s = seen.get(v);
        const loose = st.loose ? Object.keys(st.loose).length : 0;
        const o = st.open || {};
        const open = {};
        for (const id of Object.keys(o)) open[id] = o[id] > 0.5;
        if (!s) { seen.set(v, { loose, open }); continue; }
        if (loose > s.loose) out.push(ev('part_rip', v.x, v.y));
        for (const id of new Set([...Object.keys(open), ...Object.keys(s.open)])) {
          if (!!open[id] === !!s.open[id]) continue;
          if (id === 'kap' || id === 'klep') { if (!open[id]) out.push(ev('hood_thump', v.x, v.y)); }
          else if ((v.isBus || v.isTram || v.isTrain) && /^d[0-9]a$/.test(id)) out.push(ev('bus_door_hiss', v.x, v.y));
        }
        seen.set(v, { loose, open });
      }
    },
  },
  {
    id: 'sluis',
    fx: 'sluis_poort',
    also: ['sluis_stroom'],
    source: 'sluizen.js: lock.state naar closing/opening (poort beweegt, klinkt aan het eind) en naar levelling (water stroomt)',
    init: () => new WeakMap(),
    step(seen, world, env, out) {
      if (!env.locks) return;
      for (const k of env.locks()) {
        const was = seen.get(k);
        seen.set(k, k.state);
        if (was === undefined || was === k.state) continue;
        if (k.state === 'closing' || k.state === 'opening') out.push(ev('sluis_poort', k.x, k.y));
        else if (k.state === 'levelling') out.push(ev('sluis_stroom', k.x, k.y));
      }
    },
  },
  {
    id: 'ov-vertrek',
    fx: 'tram_bel',
    also: ['bus_bel'],
    source: 'vehicledoors.js: een tram of bus waarvan de deuren open waren, rijdt weer weg (de bel bij het vertrek van een halte)',
    init: () => new WeakMap(),
    step(seen, world, env, out) {
      if (!env.vehicles) return;
      const L = env.listener();
      for (const v of env.vehicles()) {
        if (!v || !(v.isTram || v.isBus) || dist(v.x, v.y, L.x, L.y) > 100) continue;
        const o = (v.doors && v.doors.open) || {};
        const deurOpen = Object.keys(o).some((id) => /^d[0-9]a$/.test(id) && o[id] > 0.5);
        const snel = Math.abs(v.speed || 0);
        let s = seen.get(v);
        if (!s) { s = { stil: snel < 0.3, deur: deurOpen }; seen.set(v, s); continue; }
        if (snel < 0.3) { s.stil = true; if (deurOpen) s.deur = true; }
        else if (snel > 1.2 && s.stil && s.deur) { s.stil = false; s.deur = false; out.push(ev(v.isTram ? 'tram_bel' : 'bus_bel', v.x, v.y)); }
        else if (snel > 1.2) { s.stil = false; s.deur = false; }
      }
    },
  },
  {
    id: 'water-uit',
    fx: 'water_uit',
    source: 'player.js: swimming wordt weer false terwijl de speler niet respawnt (uit het water klimmen, in een boot of op de kant)',
    init: () => ({ was: null, x: 0, y: 0 }),
    step(s, world, env, out) {
      const p = hoofdspeler(world);
      const now = !!p.swimming;
      // een sprong van meer dan 6 m in een beeld is een teleport (reizen, missie, respawn), geen klim
      const sprong = Math.hypot(p.x - s.x, p.y - s.y) > 6;
      if (s.was === true && !now && !sprong && !world.pendingRespawn && !p.dead) out.push(ev('water_uit', p.x, p.y));
      s.was = now; s.x = p.x; s.y = p.y;
    },
  },
  {
    id: 'plons-groot',
    fx: 'splash_big',
    source: 'player.js: swimming wordt true (de speler valt in het water)',
    init: () => ({ was: null }),
    step(s, world, env, out) {
      const p = hoofdspeler(world);
      const now = !!p.swimming;
      if (s.was === false && now) out.push(ev('splash_big', p.x, p.y));
      s.was = now;
    },
  },
];

export function createLinkups() {
  const states = LINK_RULES.map((r) => r.init());
  const out = [];
  return {
    // events this frame (a reused array: copy it if you keep it)
    step(world, env) {
      out.length = 0;
      LINK_RULES.forEach((r, i) => r.step(states[i], world, env, out));
      return out;
    },
  };
}

