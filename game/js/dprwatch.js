// Het venster naar een ander beeldscherm slepen verandert devicePixelRatio (#1459: "op beeldscherm 1 speelt het prima,
// op beeldscherm 2 moet het spel meer laden"). De renderschaal (scene3d.js renderPixelRatio) las de verhouding alleen
// bij de start en bij een wijziging in Instellingen: een spel dat op een scherm met 150 % begon, tekende op een scherm
// met 100 % nog steeds 1,5 x 1,5 = 2,25 keer zoveel pixels, en andersom bleef het beeld wazig. Een gewone resize komt
// niet altijd: twee schermen met dezelfde CSS-maat (1080p op 100 % en 4K op 200 %) geven geen resize.
// matchMedia('(resolution: Xdppx)') vuurt wel bij elke verandering van de verhouding; na elke wissel opnieuw
// gewapend met de nieuwe waarde. Geeft een functie die het kijken stopt.
export function watchDevicePixelRatio(win, onChange) {
  if (!win || typeof win.matchMedia !== 'function' || typeof onChange !== 'function') return () => {};
  let mq = null;
  let stopped = false;
  const off = () => {
    if (!mq) return;
    if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', fire);
    else if (typeof mq.removeListener === 'function') mq.removeListener(fire);
    mq = null;
  };
  const arm = () => {
    off();
    if (stopped) return;
    mq = win.matchMedia(`(resolution: ${win.devicePixelRatio || 1}dppx)`);
    if (!mq) return;
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', fire);
    else if (typeof mq.addListener === 'function') mq.addListener(fire); // oudere Safari (webversie)
  };
  function fire() {
    if (stopped) return;
    arm();
    onChange(win.devicePixelRatio || 1);
  }
  arm();
  return () => { stopped = true; off(); };
}
