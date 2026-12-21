// Far-LOD material choice per quality (21-12, #1759, docs/PERF-RENDER-21-12.md). Pure data and rules (no imports, no DOM).
//
// The far buildings of farlod.js drew with MeshStandardMaterial (PBR plus the sky as light) at every level. Beyond the detail ring a
// building is a few pixels of flat colour, so the PBR lobe and the sky light add little there; on a weak GPU they are a real share of
// the fragment cost (Muse: Standard 4 to 6x Basic, Lambert ~1.5x; on an RTX only 0.05 to 0.2 ms, on a Deck or iGPU 0.4 to 1.8 ms).
//   hoog   (Hoog and Ultra, the default): 'standard', exactly as before: the picture does not change.
//   middel, laag: 'lambert': same facade shader patch, no PBR lobe. Lambert gets no light from scene.environment, so the diffuse
//                 colour is lifted by FAR_LAMBERT_LIFT to stand in for that sky light (an estimate, not yet looked at: beeldcheck).
// The choice is made when a tile is built; a change of quality builds the tiles again (farlod.js), it is never a governor step
// (a material switch recompiles the program).
export const FAR_BUILDING_KIND = { laag: 'lambert', middel: 'lambert', hoog: 'standard' };
export const FAR_LAMBERT_LIFT = 1.12;
export const farBuildingKind = (quality) => FAR_BUILDING_KIND[quality] || 'standard';
