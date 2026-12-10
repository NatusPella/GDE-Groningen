import './scripts/node3d.mjs';
const PM = await import('./game/js/pigeonmode.js');
console.log('exports', Object.keys(PM).join(','));
