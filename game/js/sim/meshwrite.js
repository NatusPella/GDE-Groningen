// Sim-kern (#1460, v077-b): de dunne laag van sim naar mesh. Schrijft instantiematrices (THREE column-major 4x4, Float32Array) uit de SoA
// van de kern: wereld (x, y, z-hoogte) naar THREE (x, z, y) met rotation.y = -hoek, zoals scene3d.js het per mesh doet. Importeert THREE niet:
// de beller geeft het `instanceMatrix.array` van zijn InstancedMesh (of een andere Float32Array) en zet daarna needsUpdate.
/**
 * @param {Float32Array} out matrixarray (16 floats per instantie)
 * @param {Float64Array} xs @param {Float64Array} ys @param {Float64Array|null} zs hoogte (m) of null = 0
 * @param {Float64Array} angles hoek in rad  @param {number} n aantal  @param {number} first eerste instantie in out
 * @param {Float64Array|number} scale schaal per stuk of een getal  @param {Uint8Array|null} hide 1 = verbergen (nulmatrix, geen draw)
 * @returns {number} aantal geschreven instanties
 */
export function writeInstanceMatrices(out, xs, ys, zs, angles, n, first = 0, scale = 1, hide = null) {
  for (let i = 0; i < n; i++) {
    const o = (first + i) * 16;
    if (hide && hide[i]) { out.fill(0, o, o + 16); continue; }
    const c = Math.cos(angles[i]), s = Math.sin(angles[i]), k = typeof scale === 'number' ? scale : scale[i];
    out[o] = c * k; out[o + 1] = 0; out[o + 2] = s * k; out[o + 3] = 0;
    out[o + 4] = 0; out[o + 5] = k; out[o + 6] = 0; out[o + 7] = 0;
    out[o + 8] = -s * k; out[o + 9] = 0; out[o + 10] = c * k; out[o + 11] = 0;
    out[o + 12] = xs[i]; out[o + 13] = zs ? zs[i] : 0; out[o + 14] = ys[i]; out[o + 15] = 1;
  }
  return n;
}

/**
 * Eén instantiematrix op plek `index` (wereld x, y en hoogte z, hoek in rad, gelijkmatige schaal): THREE compose(position (x, z, y), rotatie Y -hoek, schaal).
 * Dezelfde uitkomst als Matrix4.compose tot op float-afronding.
 */
export function writeInstanceMatrix(out, index, x, z, y, angle, scale = 1) {
  const o = index * 16, c = Math.cos(angle), s = Math.sin(angle);
  out[o] = c * scale; out[o + 1] = 0; out[o + 2] = s * scale; out[o + 3] = 0;
  out[o + 4] = 0; out[o + 5] = scale; out[o + 6] = 0; out[o + 7] = 0;
  out[o + 8] = -s * scale; out[o + 9] = 0; out[o + 10] = c * scale; out[o + 11] = 0;
  out[o + 12] = x; out[o + 13] = z; out[o + 14] = y; out[o + 15] = 1;
}
