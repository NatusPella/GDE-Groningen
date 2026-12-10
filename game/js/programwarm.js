// Laadscherm-hulp voor de shaderprogramma's (#985): hoeveel programma's van de renderer nog linken. De opening
// van een nieuw spel compileert de scène ook in de filmlichtstand (scene3d.js precompilePrograms({ filmLicht })) en
// het laadscherm wacht tot dat gelinkt is, zodat de cuts van de film niet synchroon linken (haperingen van 360 tot
// 1133 ms). Eigen module: scene3d.js blijft onder de omvangsgrens van #497.
// Krijgt de renderer als argument en importeert scene3d.js niet: scene3d.js importeert dit bestand, dus een import terug was een cyclus (import_cycles_test).

let linkExt;

// Het aantal programma's dat nog niet gelinkt is (de niet-blokkerende COMPLETION_STATUS van KHR_parallel_shader_compile;
// zonder de extensie isReady()). Zonder de 25 ms-rem van scene3d.js programLinked: dit loopt alleen op het laadscherm,
// waar de vraag niets in beeld vertraagt. Een gelinkt programma krijgt `_linked`, zoals scene3d.js het onthoudt.
// maxAgeMs (F4b): een programma dat al zo lang niet klaar meldt, telt niet meer (een driver die een nooit getekend programma niet afmaakt hield een
// cutscene 8 s onder zwart, tot de time-out van de poort). `now` voor de test.
export function programsPending(renderer, maxAgeMs = Infinity, now = (typeof performance !== 'undefined' ? performance.now() : Date.now())) {
  try {
    const list = renderer && renderer.info.programs ? renderer.info.programs : [];
    const gl = renderer.getContext();
    if (linkExt === undefined) { try { linkExt = gl.getExtension('KHR_parallel_shader_compile'); } catch (e) { linkExt = null; } }
    let n = 0;
    for (const p of list) {
      if (p._linked) continue;
      let ready;
      try { ready = linkExt ? !!gl.getProgramParameter(p.program, linkExt.COMPLETION_STATUS_KHR) : p.isReady(); } catch (e) { ready = true; }
      if (ready) { p._linked = true; continue; }
      if (p._seenAt === undefined) p._seenAt = now;
      if (now - p._seenAt <= maxAgeMs) n++;
    }
    return n;
  } catch (e) { return 0; }
}

// Het aantal programma's dat de renderer nu kent (de noemer van programsPending() voor de voortgang van het laadscherm).
export function programsTotal(renderer) {
  try {
    return renderer && renderer.info.programs ? renderer.info.programs.length : 0;
  } catch (e) { return 0; }
}
