// Veilige updatelus (#1065): een uitzondering in een systeem (een auto met een rare waarde, een missie met een ontbrekend veld)
// mag niet de rest van het beeld stilleggen. main.js draait updateGameplay, update3D, updateHud en updateSafety elk in
// frameGuard.run(naam, fn): bij een fout gaat de rest van het beeld gewoon door en komt er een teller per naam in de technische info
// (Ctrl+Shift+G, gpudiag.js). De console krijgt de eerste fout en daarna elke 600e, niet elk beeld (60 per seconde met een stack is zelf een last).
// Zuiver en zonder DOM; scripts/framesafe_test.mjs bewaakt het.

import { devWarn } from './devwarn.js';

// escalate: { after, fn(naam, aantal) }: valt hetzelfde systeem `after` beelden achter elkaar uit, dan roept de guard fn één keer aan
// (P28, B5): een systeem dat elk beeld faalt wordt anders alleen geteld, en updateMissions of updateStory die elk beeld gooien betekenen
// een missie die nooit verder komt met één kaart in beeld.
export function createFrameGuard({ onFirst = null, log = null, every = 600, keep = 12, escalate = null } = {}) {
  const by = new Map(); // naam -> { n, last, at }
  let total = 0;
  return {
    // meetpunt (#1758, scripts/perf/hook.js): zet de hook hier een functie (naam, ms), dan telt elke run zijn eigen tijd; anders kost het niets
    probe: null,
    // Draait fn; geeft het resultaat terug, of undefined als fn een fout gooide.
    // drie argumenten: main.js geeft de invariantcontrole (dt, world, schermen) mee; met twee viel de derde stil weg en zag de controle nooit het pauzemenu (#1729)
    run(name, fn, a, b, c) {
      const pr = this.probe, t0 = pr ? performance.now() : 0;
      try {
        const out = fn(a, b, c);
        if (escalate && by.size) { const e = by.get(name); if (e && e.streak) e.streak = 0; }
        return out;
      } catch (err) { this.fail(name, err); return undefined; } finally { if (pr) pr(name, performance.now() - t0); }
    },
    // quiet: een geval dat het systeem zelf heeft opgevangen (geen melding in beeld), alleen geteld voor de technische info
    fail(name, err, quiet = false) {
      total++;
      let e = by.get(name);
      if (!e) {
        if (by.size >= keep) { name = '(overig)'; e = by.get(name); }
        if (!e) { e = { n: 0, last: '', first: true }; by.set(name, e); }
      }
      e.n++;
      if (escalate && !quiet) {
        e.streak = (e.streak || 0) + 1;
        if (e.streak >= escalate.after && !e.escalated) { e.escalated = true; try { escalate.fn(name, e.streak); } catch (e2) { devWarn('framesafe', e2); /* de escalatie mag niet zelf falen */ } }
      }
      e.last = String((err && err.message) || err).slice(0, 160);
      if (e.first) { e.first = false; if (onFirst && !quiet) { try { onFirst(err, name); } catch (e2) { /* het melden mag niet zelf falen */ } } }
      if (log && !quiet && (e.n === 1 || e.n % every === 0)) { try { log(name, err, e.n); } catch (e2) { /* idem */ } }
    },
    snapshot() {
      return { total, by: [...by.entries()].map(([name, e]) => ({ name, n: e.n, last: e.last })).sort((a, b) => b.n - a.n) };
    },
    reset() { by.clear(); total = 0; },
  };
}
