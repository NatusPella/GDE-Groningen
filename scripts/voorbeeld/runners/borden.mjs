// Runner (cwd = uitgepakte v077-g-borden): lettertype-controle van de bordenletter. De breedtes die de pure laag (signfont.js) uit de TTF
// leest, en de uitkomst van `roadsigns_font.mjs --check`. De pagina meet dezelfde woorden met het ingebedde lettertype in de browser.
import { spawnSync } from 'node:child_process';
import { bron, schrijf } from './lib.mjs';
const F = await bron('game/js/roadsigns/signfont.js');
const r = spawnSync(process.execPath, ['scripts/roadsigns_font.mjs', '--check'], { encoding: 'utf8' });
const woorden = ['Groningen', 'Hoogezand', 'Winschoten', 'Appingedam', 'Delfzijl', 'Zuidhorn', 'Ten Boer', 'Stadskanaal', 'Oude Pekela', 'Leek', 'Haren', 'Zuidlaren', 'N7', 'A28', 'Ring Zuid'];
schrijf({ check: { ok: r.status === 0, tekst: ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-2).join(' ') }, familie: F.SIGN_FONT_FAMILY, gewicht: F.SIGN_FONT_WEIGHT, woorden: woorden.map((w) => ({ w, px100: F.signTextWidth(w, 100) })) });
