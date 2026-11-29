// Story buildings with a facade of their own: the invented web agency Wiebelwerk sits in a real building (interiorkinds.js
// STORY_BUILDINGS, gid 20095387, Laan Corpus den Hoorn 200). The OSM data gives that building a butcher's shop front, so without this
// table it had the look of a slagerij and no name. Here it gets a glass front of the electronics kind (a tech office), the invented
// name on the sign band and the green of the Wiebelwerk house style (the logo and the carpet of office3d.js use the same green).
// Pure data, no THREE: models3d_buildings.js reads it while it builds the facade, shopsigns3d.js hangs the name on it.
// Samen spelen: the facade is world state (a pure function of the building), the same for host and guest.

export const WIEBELWERK_GID = 20095387;
export const WIEBELWERK_GREEN = 0x1e9e56;      // the sign band and the logo (office3d.js signTex)
export const WIEBELWERK_DARK = 0x0f5c30;       // the letters on the sign

export const STORY_FACADES = {
  [WIEBELWERK_GID]: { shop: 'elektronica', name: 'Wiebelwerk', sign: WIEBELWERK_GREEN, emblem: 'w' },
};

export const storyFacadeOf = (b) => (b && Number.isFinite(b.gid) ? STORY_FACADES[b.gid] || null : null);
