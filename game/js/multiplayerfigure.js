// Samen spelen (G48, besluit eigenaar 11-12): every player picks his own figure: Tammo, Tessa or his own figure
// (the online avatar of #455: name, colour and clothing). Nobody is in view twice: Tammo and Tessa each belong to
// at most one player of the session; whoever joins later gets a free one, and switching to a figure that is taken
// is refused with a reason. Pure: the roster entries in, a figure or a Dutch reason out. No DOM, no network, no THREE.
//
// Wire: the figure travels as the optional field `fig` of the avatar record in the hello and the player list
// (coopplayers.js zetAvatar, lijstEvent, leesLijstEvent); an old client never sends it and is drawn as his own figure,
// exactly as before (#455). PROTO stays 2.
//
// The story rule in a session (docs/COOP-GAST.md, voorstel G48): the story never swaps a body in Samen spelen
// (coop.fixedChars). Your figure is yours, also in a mission. A step that names Tammo or Tessa (step.player) you play
// as your own figure; a scene draws the two story roles once in your own view (coopcut.js cutsceneVerdeling) and hides
// the other players. With your own figure you play the story as the story role of your save (voice, lines, bonus).
// Test: scripts/multiplayerfigure_test.mjs.

export const STORY_FIGURES = Object.freeze(['tammo', 'anita']); // 'anita' is Tessa's id in the story
export const OWN_FIGURE = 'own';
export const FIGURES = Object.freeze([...STORY_FIGURES, OWN_FIGURE]);

export const isStoryFigure = (f) => STORY_FIGURES.includes(f);
export const cleanFigure = (f) => (FIGURES.includes(f) ? f : null);
export const figureName = (f) => (f === 'tammo' ? 'Tammo' : f === 'anita' ? 'Tessa' : 'Eigen figuur');

// The figure of a roster entry (or of a figure in the world): without a field, the own figure (an old client, #455).
export function figureOf(entry) {
  if (!entry || typeof entry !== 'object') return OWN_FIGURE;
  const av = entry.avatar && typeof entry.avatar === 'object' ? entry.avatar : null;
  return cleanFigure(av && av.fig) || cleanFigure(entry.fig) || OWN_FIGURE;
}

const nameOf = (entry) => {
  const av = entry && entry.avatar && typeof entry.avatar === 'object' ? entry.avatar : null;
  const n = (av && av.naam) || (entry && entry.naam) || '';
  return typeof n === 'string' && n.trim() ? n.trim().slice(0, 24) : 'een medespeler';
};

// Who holds this figure, apart from `exceptSlot`? Only Tammo and Tessa are exclusive; every own figure is different
// already (each player has his own avatar). Returns the roster entry or null.
export function holderOf(players, fig, exceptSlot = null) {
  if (!isStoryFigure(fig)) return null;
  return (players || []).find((p) => p && p.slot !== exceptSlot && figureOf(p) === fig) || null;
}

// May this player switch to `want` now? '' = yes, otherwise a short Dutch reason. ctx: { mission, busy } of that player.
export function figureBlock(players, slot, want, ctx = {}) {
  const f = cleanFigure(want);
  if (!f) return 'Die figuur bestaat niet.';
  const me = (players || []).find((p) => p && p.slot === slot);
  if (me && figureOf(me) === f) return '';
  if (ctx.mission) return 'Je figuur wisselen kan niet tijdens een missie.';
  if (ctx.busy) return 'Je figuur wisselen kan nu niet: maak eerst af waar je mee bezig bent.';
  const h = holderOf(players, f, slot);
  if (h) return takenReason(f, h);
  return '';
}
// The reason for a figure that belongs to this roster entry (also for a refusal that arrives before the new list).
export const takenReason = (fig, holder) => `${figureName(fig)} is al van ${nameOf(holder)}. Kies een andere figuur.`;

// The figure a joining player gets: his wish if it is free, otherwise the other story role if that is free,
// otherwise his own figure (always free). Never refuses: whoever joins later still gets a free choice.
export function freeFigure(players, slot, want) {
  const f = cleanFigure(want) || OWN_FIGURE;
  if (!holderOf(players, f, slot)) return f;
  const other = f === 'tammo' ? 'anita' : 'tammo';
  if (isStoryFigure(f) && !holderOf(players, other, slot)) return other;
  return OWN_FIGURE;
}

// The three buttons of the picker (Pauzemenu > Spelers): which one is yours, which are free, and why not.
export function figureChoices(players, slot, ctx = {}) {
  const me = (players || []).find((p) => p && p.slot === slot);
  const mine = me ? figureOf(me) : null;
  return FIGURES.map((f) => {
    const reason = mine === f ? '' : figureBlock(players, slot, f, ctx);
    return { fig: f, name: figureName(f), chosen: mine === f, free: !reason, reason };
  });
}

// In your own view the story companion (the other story role, a computer figure on the opener's screen) steps out
// when another player is that figure: otherwise Tessa would stand there twice.
export const companionHidden = (players, mySlot, role) => !!holderOf(players, role, mySlot);

// What this device asks for when it opens or joins a session: a story figure picked in the lobby, else the setting
// (Pauzemenu > Spelers), else the character of the own save. An own-figure wish from the lobby (Rik, Sanne, ...) is 'own'.
export function figureWish({ lobbyWish = null, setting = '', character = null } = {}) {
  if (isStoryFigure(lobbyWish)) return lobbyWish;
  if (typeof lobbyWish === 'string' && lobbyWish) return OWN_FIGURE;
  const s = cleanFigure(setting);
  if (s) return s;
  return isStoryFigure(character) ? character : 'tammo';
}

// The line for a joining player whose wish was taken ('' when he got what he asked for).
export function joinNotice(want, got, players = [], slot = null) {
  const w = cleanFigure(want), g = cleanFigure(got);
  if (!w || !g || w === g) return '';
  const h = holderOf(players, w, slot);
  return `${figureName(w)} is al van ${h ? nameOf(h) : 'een medespeler'}: je speelt als ${g === OWN_FIGURE ? 'je eigen figuur' : figureName(g)}.`;
}

// The body character in a session: a story figure is that role; with the own figure you keep the story role of your save.
export const bodyCharacter = (fig, ownRole) => (isStoryFigure(fig) ? fig : isStoryFigure(ownRole) ? ownRole : 'tammo');

// The key on which a 3D view rebuilds a player's model: another figure or other clothes is another model.
export function figureKey(av) {
  if (!av || typeof av !== 'object') return '';
  const f = cleanFigure(av.fig) || OWN_FIGURE;
  const ui = av.ui ? `:${av.ui}` : ''; // karaktermaker: ander uiterlijk is een ander model (zonder code blijft de sleutel gelijk)
  return isStoryFigure(f) ? `fig:${f}:${av.outfit || ''}${ui}` : `avatar:${av.char || ''}:${av.naam || ''}:${av.kleur || ''}:${av.outfit || ''}${ui}`;
}

// Make a received list safe: a story figure held twice (an old or broken host) stays with the first, the rest is 'own'.
export function dedupeFigures(players) {
  const seen = new Set();
  return (players || []).map((p) => {
    const f = figureOf(p);
    if (!isStoryFigure(f)) return p;
    if (!seen.has(f)) { seen.add(f); return p; }
    return { ...p, avatar: { ...(p.avatar || {}), fig: OWN_FIGURE } };
  });
}
