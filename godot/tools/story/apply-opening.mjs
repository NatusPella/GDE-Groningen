// Lays the opening of opening-lines.mjs over the story data. convert.mjs calls opening() on its own output; run by
// hand (node godot/tools/story/apply-opening.mjs) it rewrites only what the opening owns, in the data as it is.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { OPENING } from './opening-lines.mjs';

export const OPENING_SCENES = ['C00.1', 'C00.1b', 'C00.2', 'C00.3'];
const NAMES = { Gezagvoerder: 'speaker.gezagvoerder', Evert: 'speaker.evert', Tammo: 'speaker.tammo', Tessa: 'speaker.tessa', Rikus: 'speaker.rikus' };
const root = new URL('../../../', import.meta.url);

// seconds of a recording: from the manifest of the lines, else by its length on the page
function seconds(manifest, l, known) {
  const entry = manifest[`${l.voice}|${l.text}`];
  return +(entry?.dur ?? known.get(l.file) ?? 0.6 + l.text.length / 14).toFixed(2);
}

/** Puts the lines into the scenes and texts given; scenes is the list of dialogue.act1.json, text of story.nl.json. */
export function opening(scenes, text) {
  const manifest = JSON.parse(fs.readFileSync(new URL('game/audio/voicelines/lines/manifest.json', root)));
  const known = new Map(Object.values(manifest).map((e) => [e.src, e.dur]));
  for (const [id, lines] of Object.entries(OPENING)) {
    for (const k of Object.keys(text)) if (k.startsWith(`story.scene.${id}.`)) delete text[k];
    const scene = {
      id,
      lines: lines.map((l, i) => {
        text[`story.scene.${id}.${i}`] = l.text;
        text[NAMES[l.speaker]] = l.speaker;
        const trailer = l.file.startsWith('trailer:');
        const clip = trailer ? l.file.slice(8) : `audio/voicelines/lines/${l.file}`;
        const recorded = trailer || fs.existsSync(new URL(`game/${clip}`, root));
        if (!recorded) console.log(`  no recording yet: ${l.voice}: ${l.text}`);
        return {
          speaker: NAMES[l.speaker],
          text: `story.scene.${id}.${i}`,
          channel: l.channel,
          ...(recorded ? { clip } : {}),
          seconds: trailer ? 3.1 : seconds(manifest, l, known),
        };
      }),
    };
    const at = scenes.findIndex((s) => s.id === id);
    if (at >= 0) scenes[at] = scene;
    else scenes.splice(scenes.findIndex((s) => s.id === 'C00.1') + 1, 0, scene);
  }
}

/** The steps: four scenes for M00, and the flat tyre told where it happens, on the Vismarkt. */
export function openingSteps(steps) {
  const m00 = steps.find((s) => s.id === 'M00');
  if (m00) Object.assign(m00.stages[0], { scenes: OPENING_SCENES, patience: 900 });
  const market = steps.find((s) => s.id === 'h1-vismarkt')?.stages.find((s) => s.kind === 'scene');
  if (market && !market.scenes.includes('h1-band')) market.scenes.push('h1-band');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const at = (p) => new URL(`godot/${p}`, root);
  const read = (p) => JSON.parse(fs.readFileSync(at(p)));
  const write = (p, d) => fs.writeFileSync(at(p), JSON.stringify(d, null, 1) + '\n');
  const [steps, talk, text] = [read('data-src/story/act1.json'), read('data-src/story/dialogue.act1.json'), read('text/story.nl.json')];
  openingSteps(steps.steps);
  opening(talk.scenes, text);
  if (process.argv.includes('--dry')) process.exit(0);
  write('data-src/story/act1.json', steps);
  write('data-src/story/dialogue.act1.json', talk);
  write('text/story.nl.json', Object.fromEntries(Object.entries(text).sort(([a], [b]) => a.localeCompare(b))));
}
