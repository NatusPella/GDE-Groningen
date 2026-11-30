// Verhaalclips voor de gameplaytrailer van 30-11: de echte filmpjes van het spel met de regie van de latere akten
// (Jelle Terpstra, Oma Trijntje, Rikus op de radio). Hulpjes (missionStory, playStory, sceneLines) komen uit verhaal.page.js;
// de ondertitels zijn verborgen (c.hud(false, 'verhaal') verbergt #subtitles), de muziek van de trailer ligt eronder.
// Alleen fragmenten die geen kern van het verhaal verklappen (docs/steam/trailer.md: Geen spoilers).
// ankers waar de regie van de eerdere verhaalclips (verhaal.page.js) goed uitviel: open plekken in Stad
const STAD = { markt: { x: 101, y: 77, facing: 0.5 }, vis: { x: 18, y: 258, facing: 1.2 }, plant: { x: 121, y: -725, facing: 0.8 }, forum: { x: 357, y: 58, facing: 0.3 }, straat: { x: -300, y: 100, facing: 1.2 } };

// Jelle Terpstra bij het loket (M03.2): de rivaal, "Zelfs zijn naam klinkt als een fierljepper"
shot('w01-jelle-loket', async (c) => missionStory(c, { name: 'w01-jelle-loket', key: 'M03.2', scene: 'M03.2', anchor: STAD.straat, clock: 12.6, from: 2, to: 9 }));
// Jelle en Durk (M10.1)
shot('w02-jelle-durk', async (c) => missionStory(c, { name: 'w02-jelle-durk', key: 'M10.intro', scene: 'M10.1', anchor: STAD.markt, clock: 17.2, from: 2, to: 9 }));
// Oma Trijntje (M12.1)
shot('w03-oma', async (c) => missionStory(c, { name: 'w03-oma', key: 'M12.intro', scene: 'M12.1', anchor: STAD.vis, clock: 16.4, from: 2, to: 9 }));
// de kermis-scène (M14) en de rechtbank (M16) als reservebeelden voor de akten 3 en 4
shot('w04-akte3', async (c) => missionStory(c, { name: 'w04-akte3', key: 'M14.intro', scene: 'M14.1', anchor: STAD.forum, clock: 15.6, from: 2, to: 9 }));
shot('w05-akte4', async (c) => missionStory(c, { name: 'w05-akte4', key: 'M17.intro', scene: 'M17.2', anchor: STAD.plant, clock: 16.8, from: 2, to: 9 }));
// Tammo en Tessa samen op een kade bij zonsondergang: de speler loopt, Tessa (companion) loopt mee
shot('w06-duo', async (c) => {
  await c.resetUi();
  T30.stand(c, { x: 18, y: 270, a: 0.6, clock: 19.7 });
  c.hud(false);
  c.calmPolice();
  const wd = c.world;
  const comp = wd.companion;
  await c.settle({ label: 'w06-pre', frames: 120, max: 3600 });
  if (comp) { comp.x = c.player.x + 1.2; comp.y = c.player.y - 0.6; }
  const inp = c.M.inp;
  inp.sendKey('keydown', 'w');
  c.camera(c.rig.chase(() => c.player, { dist: 4.2, height: 1.5, lag: 0.15, fov: 52, lookAhead: 3, lookZ: 1.3 }));
  for (let i = 0; i < 40; i++) await c.advance({ capture: false });
  await c.begin('w06-duo');
  await c.play(3.4, null);
  const r = await c.end();
  inp.sendKey('keyup', 'w');
  return { ...r, comp: !!comp };
});

// de keuken van de opening, een kort stuk (Tessa en Tammo, de bank, de frietwagen)
shot('w00-keuken', async (c) => {
  const cs = await import('/js/cutscenes.js');
  const { lines } = await sceneLines(['C00.2'], { start: 1.0 });
  const last = lines[lines.length - 1];
  const dur = last.at + last.dur + 3;
  return playStory(c, { name: 'w00-keuken', def: cs.OPENING_ACTS[1], lines, duration: dur, anchor: { x: 214, y: 60, facing: 0, z: 345 }, clock: 7.2, from: 10, to: 20 });
});
