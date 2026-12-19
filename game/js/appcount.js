// Anonymous start count for the downloadable app (ADR 0059, owner decision 03-12; the web version has webcount.js, ADR 0055).
// One pixel request per app start: only the channel path ("/desktop/windows", "/desktop/macos", "/desktop/linux" or "/android") and the fixed title go over the line. No cookies, no id,
// no version, settings or save. Desktop: the Electron main process does the GET (gdeDesktop.appTelling, fixed urls in desktop/appcount.cjs; the OS comes from process.platform there);
// Android: an Image pixel without referrer. Nothing in the web version (that has its own count), dev, trailer or test runs,
// or with the switch off in Instellingen (webTelling, the same switch as the web count).
// decideAppCount and appCountUrl are pure; runAppCount is the thin executor.
import { cleanCounterCode, COUNT_TITLE } from './webcount.js';

// The site code of the owner's counter; it is public anyway (the Pages build stamps the same code into the page).
export const APP_COUNTER_CODE = 'natuspella';
// The desktop OS is chosen in the main process (process.platform); the renderer only knows 'desktop'.
export const DESKTOP_PATHS = { windows: '/desktop/windows', macos: '/desktop/macos', linux: '/desktop/linux' };
export const APP_PATHS = { ...DESKTOP_PATHS, android: '/android' };

/** The pixel URL for a channel ('windows', 'macos', 'linux' or 'android'); null for anything else. Same urls as desktop/appcount.cjs. */
export function appCountUrl(platform, code = APP_COUNTER_CODE) {
  const c = cleanCounterCode(code);
  const p = APP_PATHS[platform];
  if (!c || !p) return null;
  return `https://${c}.goatcounter.com/count?p=${p}&t=${encodeURIComponent(COUNT_TITLE)}`;
}

/** env: { platform, dev, trailer, web, setting, alreadySent } */
export function decideAppCount(env = {}) {
  const no = (reden) => ({ send: false, reden });
  if (env.platform !== 'desktop' && !APP_PATHS[env.platform]) return no('geen-app');
  if (env.web) return no('web');
  if (env.dev) return no('dev');
  if (env.trailer) return no('trailer');
  if (env.setting === false) return no('uit-in-instellingen');
  if (env.alreadySent) return no('al-geteld');
  return { send: true, reden: 'ok' };
}

let sentThisStart = false;

export function appPlatform(win) {
  if (win && win.gdeDesktop && typeof win.gdeDesktop.appTelling === 'function') return 'desktop';
  if (win && (win.Capacitor || win.gdeAndroid) && typeof win.Image === 'function') return 'android';
  return '';
}

/** Sends the one count when allowed. `opts`: { dev, trailer, web }, `settings` is what getSettings() returns. */
export function runAppCount(win, settings, opts = {}) {
  try {
    const platform = appPlatform(win);
    const d = decideAppCount({ platform, dev: opts.dev, trailer: opts.trailer, web: opts.web, setting: settings ? settings.webTelling : undefined, alreadySent: sentThisStart });
    if (!d.send) return d;
    sentThisStart = true;
    if (platform === 'desktop') {
      Promise.resolve(win.gdeDesktop.appTelling()).catch(() => {});
      return { ...d, platform };
    }
    const url = appCountUrl('android');
    const img = new win.Image();
    img.referrerPolicy = 'no-referrer';
    img.src = url;
    return { ...d, platform, url };
  } catch (e) {
    return { send: false, reden: 'fout' };
  }
}

/** Test hook: forget that this start already counted. */
export function resetAppCountForTest() { sentThisStart = false; }
