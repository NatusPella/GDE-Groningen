// De tekst bij een boot die faalt, in het Nederlands en zonder technisch Engels (webcheck 28-11): een bezoeker
// zonder WebGL (videokaart uit, oude stuurprogramma's, een lege virtuele machine) kreeg "Fout bij laden: Error
// creating WebGL context." te zien. Puur: geen DOM, geen THREE.
export const WEBGL_MELDING = 'Je browser kan geen 3D-beeld maken (WebGL). Zet hardwareversnelling aan in de instellingen van je browser, werk je browser en je videokaartstuurprogramma bij, of probeer een andere browser.';

// De tekst die het laadscherm toont voor een fout uit de boot: WebGL-fouten krijgen de vriendelijke uitleg,
// de rest houdt zijn eigen melding (de wachter en de tegelgrenzen schrijven die zelf in het Nederlands).
export function bootErrorText(err) {
  const msg = String((err && err.message) || err || '');
  return /webgl/i.test(msg) ? WEBGL_MELDING : msg;
}
