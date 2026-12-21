// De platformregel van het foutrapport (#1610, audit2-platforms 15): "browser" zei niet of het Safari op een iPhone of de Android-app was.
// Alleen grove families (besturingssysteem en browser), geen volledige user-agent; het rapport blijft lokaal tot de speler het zelf kopieert.
// Pure functie (win is window of een nep): scripts/platformnaam_test.mjs.
// #1610 (audit2-platforms 13): in de Android-app is Samen spelen niet aangeboden; de knop is grijs en zegt waarom.
export const ANDROID_SAMEN_UITLEG = 'Samen spelen werkt nog niet in de Android-app. Speel samen op de computer of in de browser.';
export const isAndroidApp = (win) => !!(win && (win.gdeAndroid || win.Capacitor));

export function platformNaam(win) {
  if (!win) return 'onbekend';
  if (win.gdeDesktop && win.gdeDesktop.isDesktop) return `desktop (${win.gdeDesktop.platform})`;
  const nav = win.navigator || {};
  const ua = String(nav.userAgent || '');
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac OS X|Macintosh/i.test(ua) ? 'macOS' : /Linux|X11/i.test(ua) ? 'Linux' : 'onbekend systeem';
  if (win.gdeAndroid || win.Capacitor) return 'Android-app';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\/|FxiOS/.test(ua) ? 'Firefox' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'onbekende browser';
  const mobiel = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || Number(nav.maxTouchPoints) > 1 && /Macintosh/.test(ua);
  return `browser (${browser} op ${os}${mobiel ? ', mobiel' : ''})`;
}
