// Shared static JSON promise cache: deduplicates in-flight and resolved fetches
// for local game data files (waterplekken.json, marinas.json, sluizen.json,
// vliegplekken.json, vaarnet_fixes.json, etc.) by resolved relative path.
// Failed fetches are evicted from the cache so transient errors do not poison
// subsequent callers, and resolve to null just as direct callers expect.

const cache = new Map();

export function fetchJsonCached(path) {
  if (typeof fetch === 'undefined' || typeof location === 'undefined') return Promise.resolve(null);
  let url;
  try {
    url = new URL(path, location.href).href;
  } catch {
    return Promise.resolve(null);
  }
  if (cache.has(url)) return cache.get(url);
  const promise = fetch(url)
    .then((r) => (r && r.ok ? r.json() : null))
    .then((data) => {
      if (data === null) cache.delete(url);
      return data;
    })
    .catch(() => {
      cache.delete(url);
      return null;
    });
  cache.set(url, promise);
  return promise;
}

export function clearJsonCache() {
  cache.clear();
}
