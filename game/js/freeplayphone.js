// De ene wachtrij voor telefoontjes en appjes in vrij spel (G41, besluit eigenaar 11-12): af en toe, hooguit eens per paar minuten,
// en nooit tijdens actie. Actie is: sterren (wanted), een achtervolging, een missie (ook de climax), een bijbaan, minigame, activiteit,
// race of film, een respawn, en rijden met hoge snelheid. Na actie wacht de rij eerst even (CALM_S), zodat een appje niet op de
// seconde na het afschudden van de politie binnenkomt.
//
// Wat hier niet langs gaat: verhaalteksten en -gesprekken (`story: true`, die regelt narrative.js met het verhaal) en wat bij de
// handeling van dat moment hoort (`direct: true`: de eis van een missie die je wilde starten, de reactie van de baas op een
// aanrijding, het telefoontje in een minigame). Alle andere meldingen en telefoontjes van phonefeed.js (notifyPhone, startCall,
// world.phoneNotifications) zijn vrij spel en wachten hier op hun beurt.
//
// Puur: geen DOM, geen wereld; phonefeed.js geeft de stand (actionReason) en de tijd. Samen spelen: lokaal per speler, geen
// netwerkverkeer; een gast en de opener houden elk hun eigen rij, met hun eigen actie. Test: scripts/freeplayphone_test.mjs.

export const FREEPLAY_GAP_S = 150;     // hooguit eens per tweeënhalve minuut een telefoontje of appje in vrij spel
export const CALM_S = 8;               // zo lang eerst geen actie voordat er iets binnenkomt
export const FAST_MS = 70 / 3.6;       // harder dan 70 km/h rijden is actie
export const MAX_WAIT_S = 900;         // wat langer wacht, belandt alleen ongelezen in de berichten (niets gaat verloren)
export const MAX_QUEUE = 8;            // meer wachtende: het oudste gaat ongelezen naar de berichten

// Hoort deze melding of dit telefoontje in de vrij-spelrij? (story en direct niet)
export const isFreeplayItem = (n) => !!n && !n.story && !n.direct;

// s: { busy, busyWhy, wanted, speed, cinematic, respawn, paused } -> '' (rustig) of de reden van de actie
export function actionReason(s = {}) {
  if (s.paused) return 'pauze';
  if (s.cinematic) return 'film';
  if (s.respawn) return 'respawn';
  if ((s.wanted | 0) > 0) return 'wanted';
  if (s.busy) return s.busyWhy || 'bezig';
  if (Math.abs(Number(s.speed) || 0) > FAST_MS) return 'snel';
  return '';
}

export const createFreeplayQueue = () => ({ items: [], lastAt: -Infinity, calmT: 0 });

// Een melding of telefoontje aanbieden. `key` (of de tekst) dubbel: het nieuwste vervangt het wachtende. Geeft wat er uit de rij viel.
export function offerFreeplay(q, item, kind, now) {
  const key = item && (item.key || item.text || (item.lines && item.lines.map((l) => l.text).join('|')) || '');
  const dropped = [];
  if (key) {
    const k = q.items.findIndex((e) => e.key === key);
    if (k >= 0) q.items.splice(k, 1);
  }
  q.items.push({ item, kind, key, at: now });
  while (q.items.length > MAX_QUEUE) dropped.push(q.items.shift());
  return dropped;
}

// Elke frame: geeft { release, expired }. release is hooguit één wachtende ({ item, kind }) als het rustig genoeg is en lang genoeg
// geleden; expired zijn de wachtende die te oud werden (phonefeed.js zet ze ongelezen in de berichten).
export function stepFreeplay(q, dt, now, reason) {
  const expired = [];
  for (let i = q.items.length - 1; i >= 0; i--) if (now - q.items[i].at > MAX_WAIT_S) expired.unshift(...q.items.splice(i, 1));
  if (reason) { q.calmT = 0; return { release: null, expired }; }
  q.calmT += Math.max(0, dt || 0);
  if (!q.items.length || q.calmT < CALM_S || now - q.lastAt < FREEPLAY_GAP_S) return { release: null, expired };
  q.lastAt = now;
  return { release: q.items.shift(), expired };
}

// Hoe lang nog tot er iets mag (voor de debug-stand en de test): 0 = nu, Infinity = er wacht niets.
export function freeplayWait(q, now) {
  if (!q.items.length) return Infinity;
  return Math.max(0, CALM_S - q.calmT, FREEPLAY_GAP_S - (now - q.lastAt));
}
