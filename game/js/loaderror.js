// The loading-screen text for a failed boot, in Dutch without technical English (webcheck 28-11): a visitor
// without WebGL (graphics card off, old drivers, an empty virtual machine) used to see
// "Fout bij laden: Error creating WebGL context." Pure: no DOM, no THREE.
export const WEBGL_MESSAGE = 'Je browser kan geen 3D-beeld maken (WebGL). Zet hardwareversnelling aan of probeer een andere browser.';

// WebGL errors get the friendly explanation; every other error keeps its own message (the boot watchdog and
// the tile limits write theirs in Dutch already).
export function bootErrorText(err) {
  const msg = String((err && err.message) || err || '');
  return /webgl/i.test(msg) ? WEBGL_MESSAGE : msg;
}

// P28: de foutregel op het laadscherm noemt de oorzaak en de vervolgstap (DESIGN_SYSTEM.md, Tone: een weigering zegt waarom)
export function loadErrorLine(msg) {
  const oorzaak = String(msg || 'er ging iets mis bij het starten.').trim();
  const punt = /[.!?]$/.test(oorzaak) ? oorzaak : oorzaak + '.';
  return `Het laden is mislukt: ${punt} Opnieuw laden lost het meestal op. Blijft het misgaan, meld het dan met deze tekst erbij.`;
}
