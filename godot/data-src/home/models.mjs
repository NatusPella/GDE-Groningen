// Writes models.bin.gz: the insides of the farm and the museum as buildHomePlan3D (game/js/home3d.js) builds them,
// flattened to coloured triangles in plan coordinates.
// Run: GDE_VENDOR_CACHE=<vendor-cache> node godot/data-src/home/models.mjs
// Format (gzip, little endian): int32 plans; per plan a short string id, int32 vertices, then per vertex int16 x, y, z
// in millimetres and uint8 r, g, b.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import '../../../scripts/node3d.mjs';

const THREE = await import('three');
const { buildHomePlan3D } = await import('../../../game/js/home3d.js');
const { makeHoevePlan, makeMuseumPlan } = await import('../../../game/js/homeplans.js');

function triangles(group) {
  const out = [];
  const v = new THREE.Vector3();
  group.updateMatrixWorld(true);
  group.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.visible) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const geometry = mesh.geometry;
    const position = geometry.attributes.position;
    const colour = geometry.attributes.color;
    const index = geometry.index;
    const count = index ? index.count : position.count;
    const instances = mesh.isInstancedMesh ? mesh.count : 1;
    const instance = new THREE.Matrix4();
    const world = new THREE.Matrix4();
    for (let k = 0; k < instances; k++) {
      world.copy(mesh.matrixWorld);
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(k, instance);
        world.multiply(instance);
      }
      for (let i = 0; i < count; i++) {
        const at = index ? index.getX(i) : i;
        const group = geometry.groups.find((g) => i >= g.start && i < g.start + g.count);
        const material = materials[group ? group.materialIndex : 0] || materials[0];
        const c = material.color ? material.color.clone() : new THREE.Color(0xffffff);
        if (colour && material.vertexColors) c.multiply(new THREE.Color(colour.getX(at), colour.getY(at), colour.getZ(at)));
        c.convertLinearToSRGB();
        v.fromBufferAttribute(position, at).applyMatrix4(world);
        out.push([v.x, v.y, v.z, c.r, c.g, c.b]);
      }
    }
  });
  return out;
}

const plans = { hoeve: makeHoevePlan(), museum: makeMuseumPlan() };
const parts = [Buffer.alloc(4)];
parts[0].writeInt32LE(Object.keys(plans).length);
for (const [id, plan] of Object.entries(plans)) {
  const vertices = triangles(buildHomePlan3D(plan));
  const head = Buffer.alloc(5 + id.length);
  head.writeUInt8(id.length, 0);
  head.write(id, 1);
  head.writeInt32LE(vertices.length, 1 + id.length);
  const body = Buffer.alloc(vertices.length * 9);
  vertices.forEach(([x, y, z, r, g, b], i) => {
    const o = i * 9;
    [x, y, z].forEach((m, j) => body.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(m * 1000))), o + j * 2));
    [r, g, b].forEach((c, j) => body.writeUInt8(Math.max(0, Math.min(255, Math.round(c * 255))), o + 6 + j));
  });
  parts.push(head, body);
  console.log(id, vertices.length / 3, 'triangles');
}
writeFileSync(new URL('models.bin.gz', import.meta.url), gzipSync(Buffer.concat(parts), { level: 9 }));
