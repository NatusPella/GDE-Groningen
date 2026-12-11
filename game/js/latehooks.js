// Leaf: late-bound links between modules that must not import each other (import cycles, #108).
// The module that has the real function assigns it when it loads; the module that needs it calls it
// through here. The slots live in this leaf, so assigning is safe whatever order the modules evaluate
// in, and without the provider a slot does nothing (or answers empty).
export const walkPathHook = { find: () => null };              // routing.js -> pedroutes.js (findWalkPath)
export const throwablesHook = { update3D: () => {} };          // throwables.js -> gunfx3d.js (updateThrowables3D)
export const furnitureShopHook = { items: () => [], note: () => '' }; // furniture.js -> shops.js (Woonafdeling)
export const jobBonusHook = { get: () => 1 };                  // furniture.js -> sidejobs.js (Bureau bonus)
export const furnitureNightHook = { slept: () => {} };          // furniture.js -> safehuizen.js (a night in a safe house, #1297)
// collectrewardslive.js -> shops.js, tuningoffer.js, furniture.js (G38): what collecting unlocked (a locked sticker or paint says where to find it,
// the souvenirs on the shelf in the flat); furniture.js fills souvenirsChanged to rebuild the shelf. Without the provider nothing is locked.
export const collectHook = { lookLock: () => '', paintLock: () => '', souvenirs: () => [], summary: () => [], souvenirsChanged: null };
// cinematics.js asks respawn.js and scene3d.js through this (respawn.js and main.js fill it via setCinematicLinks)
// getGrenzen: the real wijk boundaries (gebiedenbronnen.js), for the wijk card's highlights (#725)
export const cinematicLinks = { startRespawnScene: () => false, respawnFade: () => {}, getFollowPose: () => null, prewarmStreamAt: () => {}, prewarmPending: () => 0, readyCounts: () => null, streamPending: () => null, getGrenzen: () => null };
// sfx/ambience.js and sfx/ui.js ask scene3d.js and mapview.js through this (they fill it when they load)
export const sfxLinks = { getScene: () => null, mapStats: () => null, uiFx: () => false, kermisPunt: () => null }; // uiFx: sfx/ui.js, voor de kaart (de onthulling van een streek); kermisPunt: kermis.js, het midden van de kermis zolang hij open is (sfx/ambience.js)
// coopnet.js asks boerderijwereld.js through this (G11, #1460): pay a guest's open field wage (half a strip) before the host stops or hands over,
// and forget a slot that left. boerderijwereld.js fills it when it loads; without it nothing is open.
export const farmWageHook = { payOpen: () => 0, forget: () => {} };
