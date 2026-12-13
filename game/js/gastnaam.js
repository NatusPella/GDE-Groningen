// De naam van een gast (golf4-g2, audit3 pakket A): wat bij wie het spel opende de ster zelf raakt (getuige, inbraak, agent
// aangevallen: reputationlive.js recordStarSafe), moet ook voor een gast tellen. Zijn niveau komt als gedeelde stand binnen
// (coopclient.js zet world.wanted); elke stijging is een nieuwe ster voor zíjn eigen reputatie, in zijn eigen opslag. Puur: de
// stand wordt meegegeven, de teller is van de aanroeper. Samen spelen: lokaal bij de gast; niets gaat over het net.
export function makeStarWatch() { return { prev: null }; }

// Hoeveel nieuwe sterren sinds de vorige aanroep (0 of 1; een sprong van twee tegelijk is één gebeurtenis). De eerste aanroep zet alleen
// het beginpunt: wie met sterren een sessie in komt, wordt daar niet voor gestraft.
export function starsRisen(watch, wanted) {
  const nu = Number.isFinite(wanted) ? Math.max(0, Math.min(5, Math.floor(wanted))) : 0;
  const was = watch.prev;
  watch.prev = nu;
  return was !== null && nu > was ? 1 : 0;
}
