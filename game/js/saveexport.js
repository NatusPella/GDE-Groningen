// Spel exporteren buiten de desktop-app (#1610, audit2-platforms 10): een Android-WebView negeert <a download>, dus het exporteren deed daar niets.
// Op Android (en waar het deelblad bestanden kan delen) gaat het bestand via het deelblad van het toestel; overal anders blijft de gewone download.
// Pure keuze (exportWeg) plus de uitvoering (exporteerBestand); scripts/saveexport_test.mjs. Raakt geen opslag.

// 'desktop' (hoofdproces schrijft), 'delen' (deelblad met bestand) of 'link' (gewone download). win is window of een nep.
export function exportWeg(win) {
  if (!win) return 'link';
  if (win.gdeDesktop && win.gdeDesktop.saveTextFile) return 'desktop';
  const nav = win.navigator || {};
  const android = !!(win.gdeAndroid || win.Capacitor || /Android/i.test(String(nav.userAgent || '')));
  if (android && typeof nav.share === 'function' && typeof nav.canShare === 'function' && typeof win.File === 'function') return 'delen';
  return 'link';
}

// Geeft 'desktop' | 'delen' | 'link' terug (waar het bestand heen ging). Gooit bij een echte fout; een geannuleerd deelblad is geen fout.
export async function exporteerBestand(win, filename, text, doc = win && win.document) {
  const weg = exportWeg(win);
  if (weg === 'desktop') { win.gdeDesktop.saveTextFile(filename, text); return weg; }
  if (weg === 'delen') {
    const bestand = new win.File([text], filename, { type: 'application/json' });
    if (win.navigator.canShare({ files: [bestand] })) {
      try { await win.navigator.share({ files: [bestand], title: filename }); return weg; } catch (e) { if (e && e.name === 'AbortError') return weg; /* anders: val terug op de download */ }
    }
  }
  const url = win.URL.createObjectURL(new win.Blob([text], { type: 'application/json' }));
  const a = doc.createElement('a');
  a.href = url; a.download = filename;
  doc.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => win.URL.revokeObjectURL(url), 1000);
  return 'link';
}
