// Het wachtscherm van Samen spelen (coophold.js) wacht op een speler; bestaat zijn plek niet meer in het speleroverzicht van de host
// (verwijderd of vervallen), dan komt niemand terug en moet het scherm vanzelf dicht (#1603 bevinding 29). Pure regel, node-veilig.
export const wachtPlekWeg = (wacht, n) => !!(wacht && wacht.rol === 'host' && n && n.hub && n.hub.roster && Array.isArray(n.hub.roster.spelers) && wacht.slot > 0 && !n.hub.roster.spelers.some((s) => s && s.slot === wacht.slot));
