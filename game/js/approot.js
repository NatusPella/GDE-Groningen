// The app root (the folder with index.html), seen from this module: the same on the main thread and in a worker, where
// location.href points at the worker's own script under js/. One place, so the loaders need no import.meta.url of their own.
export const APP_ROOT = new URL('../', import.meta.url).href;
export const TILE_WORKER_URL = new URL('./tileworker.js', import.meta.url);
export const VAARNET_WORKER_URL = new URL('./vaarnetworker.js', import.meta.url);
