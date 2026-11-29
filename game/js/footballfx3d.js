// De deeltjes van footballfx.js in beeld (29-11): één InstancedMesh met vierkante vlakjes die naar de camera kijken (confetti draait in zichzelf), kleur per deeltje, grootte volgt de
// levensduur (stof zwelt op en krimpt weg, de rest krimpt aan het eind). Eén draw call, het aantal is begrensd door de pool (footballquality.js). Geen lichten.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { KINDS } from './footballfx.js';

let geo = null, mat = null;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _r = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1);
const share = (o) => { o.userData = o.userData || {}; o.userData.shared = true; return o; };

export function makeFxMesh(fx) {
  geo = geo || share(new THREE.PlaneGeometry(1, 1));
  mat = mat || share(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, fx.cap));
  mesh.count = 0; mesh.frustumCulled = false; mesh.name = 'voetbal-effecten'; mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return {
    mesh,
    // camQuat: de draaiing van de camera (de vlakjes kijken erheen); t: tijd in s voor de draaiing van confetti
    draw(fxs, camQuat, t = 0) {
      let n = 0;
      for (let i = 0; i < fxs.n; i++) {
        const k = KINDS[fxs.kind[i]], life = fxs.life[i * 2], max = fxs.life[i * 2 + 1], u = 1 - life / max;
        let size = fxs.size[i];
        if (k === 'dust') size *= 0.5 + 1.6 * Math.min(1, u * 2) * (1 - 0.6 * Math.max(0, u - 0.5) * 2);
        else size *= Math.min(1, life * 3);
        _p.set(fxs.pos[i * 3], fxs.pos[i * 3 + 1], fxs.pos[i * 3 + 2]);
        _q.copy(camQuat);
        if (k === 'confetti') { _r.setFromAxisAngle(_z, t * 9 + fxs.seed[i] * 40); _q.multiply(_r); }
        _s.set(size, k === 'confetti' ? size * 0.55 : size, 1);
        _m.compose(_p, _q, _s); mesh.setMatrixAt(n, _m);
        mesh.setColorAt(n, _c.setHex(fxs.color[i]));
        n++;
      }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      return n;
    },
    dispose() { mesh.dispose(); },
  };
}
