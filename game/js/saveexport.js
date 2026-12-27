// Spel exporteren buiten de desktop-app (#1610, audit2-platforms 10): een Android-WebView negeert <a download> en kent geen deelblad
// (navigator.share), dus het exporteren deed daar niets. De Android-app gebruikt daarom zijn eigen "opslaan als" (SaveExportPlugin);
// een Android-browser die bestanden kan delen het deelblad; overal anders blijft de gewone download.
// Pure keuze (exportWeg) plus de uitvoering (exporteerBestand); scripts/saveexport_test.mjs. Raakt geen opslag.

const appPlugin = (win) => (win && win.Capacitor && win.Capacitor.Plugins && win.Capacitor.Plugins.SaveExport) || null;

// 'desktop' (hoofdproces schrijft), 'app' (opslaan als in de Android-app), 'delen' (deelblad met bestand) of 'link' (gewone download). win is window of een nep.
export function exportWeg(win) {
  if (!win) return 'link';
  if (win.gdeDesktop && win.gdeDesktop.saveTextFile) return 'desktop';
  if (appPlugin(win)) return 'app';
  const nav = win.navigator || {};
  const android = !!(win.gdeAndroid || win.Capacitor || /Android/i.test(String(nav.userAgent || '')));
  if (android && typeof nav.share === 'function' && typeof nav.canShare === 'function' && typeof win.File === 'function') return 'delen';
  return 'link';
}

// Geeft 'desktop' | 'app' | 'delen' | 'link' terug (waar het bestand heen ging), of 'geannuleerd' als de speler het venster sloot.
// Gooit bij een echte fout.
export async function exporteerBestand(win, filename, text, doc = win && win.document) {
  const weg = exportWeg(win);
  if (weg === 'desktop') return (await win.gdeDesktop.saveTextFile(filename, text)) === false ? 'geannuleerd' : weg;
  if (weg === 'app') {
    const uit = await appPlugin(win).exportText({ filename, text });
    return uit && uit.saved ? weg : 'geannuleerd';
  }
  if (weg === 'delen') {
    const bestand = new win.File([text], filename, { type: 'application/json' });
    if (win.navigator.canShare({ files: [bestand] })) {
      try { await win.navigator.share({ files: [bestand], title: filename }); return weg; } catch (e) { if (e && e.name === 'AbortError') return 'geannuleerd'; /* anders: val terug op de download */ }
    }
  }
  const url = win.URL.createObjectURL(new win.Blob([text], { type: 'application/json' }));
  const a = doc.createElement('a');
  a.href = url; a.download = filename;
  doc.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => win.URL.revokeObjectURL(url), 1000);
  return 'link';
}
