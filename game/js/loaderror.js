// The loading-screen text for a failed boot, in Dutch without technical English (webcheck 28-11): a visitor
// without WebGL (graphics card off, old drivers, an empty virtual machine) used to see
// "Fout bij laden: Error creating WebGL context." Pure: no DOM, no THREE.
export const WEBGL_MESSAGE = 'Je browser kan geen 3D-beeld maken (WebGL). Zet hardwareversnelling aan in de instellingen van je browser, werk je browser en je videokaartstuurprogramma bij, of probeer een andere browser.';

// WebGL errors get the friendly explanation; every other error keeps its own message (the boot watchdog and
// the tile limits write theirs in Dutch already).
export function bootErrorText(err) {
  const msg = String((err && err.message) || err || '');
  return /webgl/i.test(msg) ? WEBGL_MESSAGE : msg;
}
