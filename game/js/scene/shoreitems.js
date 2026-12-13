// De oeveritems van een waterpolygoon voor de shoreBatcher (staticbatch3d.js): per polygoon de meshes van zijn oever, als batchbare items.
// Uit scene3d.js gehaald om het bestand onder de regelgrens te houden (gfx_budget_test).
export const shoreItems = new Map();
const shoreOfPoly = new Map();
export function registerShoreItems(poly, shore) {
  if (shoreOfPoly.has(poly)) return;
  const items = [];
  for (const m of shore.children) {
    if (m.userData.noBatch || !m.geometry.attributes.position) continue;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox;
    const it = { mesh: m, bounds: [bb.min.x, bb.min.z, bb.max.x, bb.max.z] };
    // the item's holder stays visible while its mesh is merged (the batcher hides the mesh itself)
    shoreItems.set(it, { mesh: m, parent: shore, visible: true, userData: {} });
    items.push(it);
  }
  shoreOfPoly.set(poly, items);
}
export function dropShoreItems(poly) {
  const items = shoreOfPoly.get(poly);
  if (!items) return;
  for (const it of items) shoreItems.delete(it);
  shoreOfPoly.delete(poly);
}
