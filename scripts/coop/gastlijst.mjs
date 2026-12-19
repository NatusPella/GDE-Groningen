// De gastlijst (#1652): welke systemen draait een gast elk beeld, in welke volgorde. Sinds stap 2 staat die lijst niet meer met de
// hand in main.js maar in het systeemregister (game/js/systemregistry.js, de declaraties in game/js/framesystems.js); main.js
// koppelt elk systeem (bindSystem) en draait de lus (runLoop). Dit script vraagt het register; `node scripts/coop/gastlijst.mjs
// --schrijf` zet de basislijn gelijk aan het register. scripts/coop/gastlijst_test.mjs keurt dat een wijziging bewust gebeurt, en
// tests stellen de vraag "staat systeem X in de gastlijst" (staatInGastlijst) in plaats van main.js als tekst te lezen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../../game/js/framesystems.js';
import { systemNames, allSystems } from '../../game/js/systemregistry.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const BASIS_PAD = path.join(root, 'scripts', 'coop', 'gastlijst_basis.json');
export const MAIN_PAD = path.join(root, 'game', 'js', 'main.js');

export function leesLijst() {
  return { frameBody: systemNames('frame', 'guest'), updateGameplay: systemNames('gameplay', 'guest') };
}

// De vraag voor tests: staat dit systeem in de gastlijst (frameBody of updateGameplay)?
export function staatInGastlijst(naam, lijst = leesLijst()) {
  return lijst.frameBody.includes(naam) || lijst.updateGameplay.includes(naam);
}

// Welke geregistreerde systemen koppelt main.js niet (bindSystem('lus', 'naam', ...))? Leeg = alles gekoppeld.
export function ongekoppeld(bron = fs.readFileSync(MAIN_PAD, 'utf8')) {
  return allSystems().filter((s) => !bron.includes(`bindSystem('${s.loop}', '${s.name}'`)).map((s) => `${s.loop}:${s.name}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const l = leesLijst();
  if (process.argv.includes('--schrijf')) {
    fs.writeFileSync(BASIS_PAD, JSON.stringify(l, null, 1) + '\n');
    console.log(`gastlijst_basis.json: ${l.frameBody.length} in frameBody, ${l.updateGameplay.length} in updateGameplay`);
  } else console.log(JSON.stringify(l, null, 1));
}
