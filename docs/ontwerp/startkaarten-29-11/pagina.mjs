// Gedeelde paginaschil voor de mockups en de voor/na-beelden: de echte DS3-CSS van het spel, de kaart in #online-start.
// De toetsplaatjes zijn in het spel een lettertekenset; in een losse pagina zetten we de toetsnaam erin.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(HERE, '..', '..', '..');
const CSS = ['fonts/fonts.css', 'js/menu.css', 'js/ds-tokens.css', 'js/ds-components.css', 'js/ds-keycap.css', 'js/a11y.css', 'js/ds-micro.css', 'js/ds-schermen.css', 'js/ds-menu-zeef.css', 'js/ds-spel.css', 'js/startscreen.css', 'js/onlineconsent.css'];
export const toetsTekst = (html) => html.replace(/<span class="pad-g[^>]*aria-label="([^"]*)"[^>]*><\/span>/g, '$1');
export function pagina(titel, body, { css = '', gameRel = '../../../game', overlay = true } = {}) {
  const links = CSS.map((c) => `<link rel="stylesheet" href="${gameRel}/${c}">`).join('\n');
  const inhoud = overlay ? `<div id="online-start" class="os-overlay">${toetsTekst(body)}</div>` : toetsTekst(body);
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><title>${titel}</title><meta name="viewport" content="width=device-width, initial-scale=1">\n${links}\n<style>html,body{margin:0;height:100%;background:#2a2a24}${css}</style></head><body>${inhoud}</body></html>`;
}
