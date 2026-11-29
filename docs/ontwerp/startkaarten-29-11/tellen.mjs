// Telt de zichtbare woorden van de startkaarten voor en na het tekstdieet (29-11): node tellen.mjs  (na kaarten.mjs voor en na)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './pagina.mjs';

const woorden = (s) => s.split(/\s+/).filter(Boolean).length;
const zicht = (html) => html.replace(/<style[\s\S]*?<\/style>|<head[\s\S]*?<\/head>/g, ' ').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const lees = (tag, n) => { try { return zicht(fs.readFileSync(path.join(ROOT, '.scr', 'startkaarten', tag, n + '.html'), 'utf8')); } catch { return null; } };
const rijen = [];
for (const [n, naam] of [['moeilijkheid', 'Hoe pittig moet het zijn? (niveaus)'], ['moeilijkheid-opties', 'Zelf aanpassen (opties)'], ['hoofdmenu-nieuw', 'Hoofdmenu, zonder save'], ['hoofdmenu-save', 'Hoofdmenu, met save']]) {
  const v = lees('voor', n);
  let a = lees('na', n);
  if (n === 'moeilijkheid-opties' && a) { // de uitleg per optie staat alleen bij de rij met focus: min alle uitleg, plus de langste (één rij)
    const u = [...fs.readFileSync(path.join(ROOT, '.scr', 'startkaarten', 'na', n + '.html'), 'utf8').matchAll(/class="dk-rij-u"[^>]*>([^<]*)</g)].map((m) => woorden(m[1]));
    a = a.split(/[ ]+/).slice(0, woorden(a) - u.reduce((x, y) => x + y, 0) + Math.max(...u)).join(' ');
  }
  rijen.push([naam, v ? woorden(v) : '?', a ? woorden(a) : '?']);
}
const hintVoor = 'Open je het spel? Dan spelen de anderen mee in de wereld die je hier kiest. Doe je mee met een code? Dan bewaart dit spel jouw eigen geld, voortgang en kleding. Er wordt niets overschreven: een nieuw spel krijgt een lege plek.';
const { samenKeuzePlan } = await import('../../../game/js/hoofdmenu.js');
rijen.push(['Samen spelen: opslagkeuze (hint)', woorden(hintVoor), woorden(samenKeuzePlan({ aantal: 2, rol: 'host' }).hint)]);
console.log(rijen.map((r) => r.join(' | ')).join('\n'));
