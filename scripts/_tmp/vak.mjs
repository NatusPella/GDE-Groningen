import * as L from '../../game/js/loopbaan.js';
const m={}; for (const b of L.BAAN_IDS){ (m[L.vakVanBaan(b)] ||= []).push(b);} for (const k in m) console.log(k, m[k].join(','));
