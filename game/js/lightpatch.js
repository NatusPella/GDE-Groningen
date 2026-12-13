// De nachtlichtenpool houdt in elke belichte shader een vast aantal punt- en spotlichten. Een licht dat uit staat (overdag) of buiten bereik valt
// draagt precies nul bij, dus slaan we de BRDF-berekening per fragment over in plaats van hem op te tellen. Een bijwerking bij het laden:
// scene3d.js importeert deze module voor de eerste shader gebouwd wordt (verplaatst uit scene3d.js, #1534: dat bestand zit op de regelgrens).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

(() => {
  const call = '\t\tRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
  const parts = THREE.ShaderChunk.lights_fragment_begin.split(call);
  if (parts.length !== 4) return; // point, spot, directional
  THREE.ShaderChunk.lights_fragment_begin = parts[0] + '\t\tif ( directLight.visible )\n' + call
    + parts[1] + '\t\tif ( directLight.visible )\n' + call + parts[2] + call + parts[3];
})();
