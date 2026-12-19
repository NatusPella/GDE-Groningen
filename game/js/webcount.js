// Anonymous page-load count for the web version on GitHub Pages only (ADR 0055, owner decision 29-11).
// One pixel request per page load: only the path "/web" (the channel: GitHub Pages; builds before 0.77 sent "/") and a fixed title go over the line. No cookies, no
// localStorage id, no script from a third party, no version, settings or save. Nothing happens in the desktop
// app, on Android, on localhost or file://, with Do-Not-Track or Global Privacy Control, with the switch off in
// Instellingen (webTelling) or without a counter code (the code is stamped in by web/build.mjs from
// GDE_COUNTER_CODE; empty = no counting at all).
// decideWebCount and countUrl are pure; runWebCount is the thin executor.
import { SESSION_KEYS } from './storagekeys.js';

export const WEB_PATH = '/web';
export const COUNT_TITLE = 'GDE Groningen';
export const PAGES_SUFFIX = '.github.io';
const CODE_RE = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]', '::1'];

/** A valid counter code (a GoatCounter site code) in lower case, or '' for anything else. */
export function cleanCounterCode(v) {
  const s = typeof v === 'string' ? v.trim().toLowerCase() : '';
  return CODE_RE.test(s) ? s : '';
}

/** The pixel URL: the host comes from the config, the path is always "/web", the only other value is the fixed title. */
export function countUrl(code) {
  const c = cleanCounterCode(code);
  if (!c) return null;
  return `https://${c}.goatcounter.com/count?p=/web&t=${encodeURIComponent(COUNT_TITLE)}`;
}

/**
 * Whether to count, and if not why not.
 * env: { code, hostname, protocol, doNotTrack, gpc, desktop, android, setting, alreadySent }
 */
export function decideWebCount(env = {}) {
  const no = (reden) => ({ send: false, reden });
  if (!cleanCounterCode(env.code)) return no('geen-code');
  if (env.desktop) return no('desktop');
  if (env.android) return no('android');
  if (env.protocol === 'file:') return no('file');
  const host = String(env.hostname || '').toLowerCase();
  if (!host || LOCAL_HOSTS.includes(host) || host.endsWith('.localhost')) return no('lokaal');
  if (!host.endsWith(PAGES_SUFFIX)) return no('geen-pages');
  if (env.doNotTrack === '1' || env.doNotTrack === 'yes' || env.gpc === true) return no('dnt-gpc');
  if (env.setting === false) return no('uit-in-instellingen');
  if (env.alreadySent) return no('al-geteld');
  return { send: true, reden: 'ok' };
}

let sentThisLoad = false;

/** Reads the environment from a window-like object. `settings` is what getSettings() returns. */
export function webCountEnv(win, settings) {
  const nav = (win && win.navigator) || {};
  const loc = (win && win.location) || {};
  const code = win && win.__gteWeb ? win.__gteWeb.counter : '';
  let already = sentThisLoad;
  try { if (win.sessionStorage && win.sessionStorage.getItem(SESSION_KEYS.webTellingVerstuurd)) already = true; } catch (e) { /* storage blocked: once per page load */ }
  return {
    code,
    hostname: loc.hostname,
    protocol: loc.protocol,
    doNotTrack: nav.doNotTrack,
    gpc: nav.globalPrivacyControl,
    desktop: !!(win && win.gdeDesktop),
    android: !!(win && (win.Capacitor || win.gdeAndroid)) || /Electron/i.test(String(nav.userAgent || '')),
    setting: settings ? settings.webTelling : undefined,
    alreadySent: already,
  };
}

/** Sends the one pixel when allowed. Returns the decision (with the url when sent). */
export function runWebCount(win, settings) {
  try {
    const env = webCountEnv(win, settings);
    const d = decideWebCount(env);
    if (!d.send) return d;
    sentThisLoad = true;
    try { win.sessionStorage.setItem(SESSION_KEYS.webTellingVerstuurd, '1'); } catch (e) { /* ignore */ }
    const url = countUrl(env.code);
    const img = new win.Image();
    img.referrerPolicy = 'no-referrer';
    img.src = url;
    return { ...d, url };
  } catch (e) {
    return { send: false, reden: 'fout' };
  }
}

/** Test hook: forget that this page load already counted. */
export function resetWebCountForTest() { sentThisLoad = false; }
