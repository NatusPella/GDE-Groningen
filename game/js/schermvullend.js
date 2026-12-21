// #1610 (audit2-platforms 8): volledig scherm in de browser en op de telefoon (de desktop-app heeft zijn eigen weg). Safari op de iPhone
// kent dit niet voor een pagina; daar verschijnt de rij niet en helpt de wenk voor het beginscherm (beginschermwenk.js).
export const webSchermvullendKan = (doc = globalThis.document) => !!(doc && doc.fullscreenEnabled && doc.documentElement && doc.documentElement.requestFullscreen);
export const isWebSchermvullend = (doc = globalThis.document) => !!(doc && doc.fullscreenElement);
// Alleen vanuit een tik of klik; een weigering van de browser is geen fout voor het spel.
export function zetWebSchermvullend(aan, doc = globalThis.document) {
  if (!webSchermvullendKan(doc)) return false;
  const p = aan ? doc.documentElement.requestFullscreen() : doc.fullscreenElement ? doc.exitFullscreen() : null;
  if (p && p.catch) p.catch((e) => console.warn('volledig scherm', e && e.message));
  return true;
}
