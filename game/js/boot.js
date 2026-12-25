// Eerste instap: eerst opslag (storagekeys, oudmigratie, IndexedDB-slotopslag) en per-save voortgang
// gereed maken, daarna pas main.js dynamisch importeren. Zo kan geen enkele spelmodule — ook niet via
// een zuster-import in ES-modules of in een gebundelde bouw — voortgang lezen vóór het wisselen klaar is.
import './storagekeys.js';
import { bootApp } from './savescopeactivate.js';

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  await bootApp(() => import('./main.js'), globalThis.__gdeBootOpts);
}
