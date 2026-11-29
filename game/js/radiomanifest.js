// The station list needs the track manifest, not the audio elements (#1432). The elements (audio/radio.js radioTrackEls) only exist once
// initAudio() has run and its manifest fetch resolved: in the main menu, before the first interaction or when the audio context is
// not there yet, the list was empty and every channel showed 'Binnenkort'. This store reads the same manifest once on its own
// (pure: fetch is injected) and the radio falls back to it whenever the live elements are not there.
import { normalizeTrack } from './musicpick.js';

export const MANIFEST_URL = './audio/gmusic/manifest.json';

export const tracksFromManifest = (data) => (data && Array.isArray(data.tracks) ? data.tracks : []).map(normalizeTrack).filter(Boolean);

export function createManifestStore({ fetchFn, url = MANIFEST_URL } = {}) {
  let tracks = [];
  let started = false;
  const listeners = [];
  const load = async () => {
    try {
      if (typeof fetchFn !== 'function') return;
      const res = await fetchFn(url);
      if (!res || !res.ok) return;
      tracks = tracksFromManifest(await res.json());
      for (const fn of listeners) { try { fn(); } catch (e) { /* a listener must not break the others */ } }
    } catch (e) { /* no manifest: the live elements remain the source */ }
  };
  return {
    // start loading once (call as often as you like)
    ensure() { if (!started) { started = true; return load(); } return Promise.resolve(); },
    tracks: () => tracks,
    onReady(fn) { if (typeof fn === 'function') listeners.push(fn); },
  };
}
