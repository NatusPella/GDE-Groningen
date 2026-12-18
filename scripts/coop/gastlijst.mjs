// De gastlijst van main.js (#1652, stap 1: vastleggen zonder gedragswijziging): welke systemen draait een gast elk beeld, in welke volgorde.
// Er zijn twee plekken: het blok in frameBody (fg('naam', ...) voor wereldgegevens van de host) en het blok in updateGameplay
// (updateGastLokaal tot de `return;`). `node scripts/coop/gastlijst.mjs --schrijf` zet de basislijn gelijk aan de code;
// scripts/coop/gastlijst_test.mjs keurt dat een wijziging bewust gebeurt, en geeft tests de vraag "staat systeem X in de gastlijst"
// zodat ze main.js niet meer als tekst hoeven te lezen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const BASIS_PAD = path.join(root, 'scripts', 'coop', 'gastlijst_basis.json');
const TREFWOORDEN = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'function', 'typeof', 'try', 'new', 'else', 'Number', 'Math', 'Boolean', 'String', 'Array', 'Object', 'isInteger', 'isFinite', 'filter', 'now', 'round', 'getRoutes', 'getTrains', 'routePoint', 'calendarToday', 'paceAt', 'gastRijdtMee']);

const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' '); // commentaar telt niet mee

export function leesLijst(bron = fs.readFileSync(path.join(root, 'game', 'js', 'main.js'), 'utf8')) {
  // 1. frameBody: de fg-namen van het gastblok
  const a = bron.indexOf("if (world.coopRole === 'client') { fg(");
  if (a < 0) throw new Error("gastblok in frameBody niet gevonden (if (world.coopRole === 'client') { fg(...)");
  const aEind = bron.indexOf('} else {', a);
  const frame = [...bron.slice(a, aEind).matchAll(/fg\('([A-Za-z0-9_]+)'/g)].map((m) => m[1]);
  // 2. updateGameplay: de aanroepen van het gastblok, tot de return
  const b = bron.indexOf("if (world.coopRole === 'client' && world.coopNet && world.coopNet.joined) { updateGastLokaal");
  if (b < 0) throw new Error('gastblok in updateGameplay niet gevonden (updateGastLokaal)');
  const bEind = bron.indexOf('return; }', b);
  const tekst = strip(bron.slice(b, bEind));
  const gameplay = [];
  for (const m of tekst.matchAll(/(?<![\w.])([A-Za-z_][A-Za-z0-9_]*(?:\.tick)?)\(/g)) {
    const n = m[1];
    if (TREFWOORDEN.has(n) || n === 'devWarn') continue;
    if (!gameplay.includes(n)) gameplay.push(n);
  }
  return { frameBody: frame, updateGameplay: gameplay };
}

// De vraag voor tests: staat dit systeem in de gastlijst (frameBody of updateGameplay)?
export function staatInGastlijst(naam, lijst = leesLijst()) {
  return lijst.frameBody.includes(naam) || lijst.updateGameplay.includes(naam);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const l = leesLijst();
  if (process.argv.includes('--schrijf')) {
    fs.writeFileSync(BASIS_PAD, JSON.stringify(l, null, 1) + '\n');
    console.log(`gastlijst_basis.json: ${l.frameBody.length} in frameBody, ${l.updateGameplay.length} in updateGameplay`);
  } else console.log(JSON.stringify(l, null, 1));
}
