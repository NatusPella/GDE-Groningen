// UI-kritiekharnas zonder browser (#1260, #1236, #1213): de schermen die hun HTML als pure functie teruggeven (simhud, golfhud, standplaats-
// en te-koopkaart, kaartuitleg, reispopup, vertrektijdlijn) worden met een fixture opgebouwd en gecontroleerd tegen de eigen CSS van het spel.
// Geen jsdom: een kleine HTML-lezer (tags, klassen, tekst) is genoeg voor wat een tripwire hier moet vangen: kapotte structuur,
// 'undefined' of 'NaN' in de tekst, een klasse die in geen enkele CSS bestaat (een kaart zonder opmaak) en een leeg scherm.
// De opmaak in beeld (contrast, overlap, afkapping) blijft het werk van de echte browser-run (render.mjs); dit is de poort die zonder browser draait.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'use', 'stop']);

// Leest HTML in een lijst knopen en geeft { tags, klassen, tekst, fouten }. Gesloten en niet-gesloten tags worden gecontroleerd.
export function leesHtml(html) {
  const out = { tags: 0, klassen: new Set(), tekst: '', fouten: [], ids: [] };
  const stack = [];
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(String(html || '')))) {
    if (m[1]) {
      const naam = m[1].toLowerCase();
      if (!stack.length || stack[stack.length - 1] !== naam) out.fouten.push(`sluit </${naam}> zonder passende open tag`);
      else stack.pop();
    } else if (m[2]) {
      const naam = m[2].toLowerCase();
      out.tags++;
      const attr = m[3] || '';
      const c = /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(attr);
      if (c) for (const k of (c[1] ?? c[2]).split(/\s+/).filter(Boolean)) out.klassen.add(k);
      const id = /\sid\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(attr);
      if (id) out.ids.push(id[1] ?? id[2]);
      if (!m[4] && !VOID.has(naam)) stack.push(naam);
    } else if (m[5]) out.tekst += m[5];
  }
  if (stack.length) out.fouten.push('niet gesloten: ' + stack.join(' > '));
  const dubbel = out.ids.filter((x, i) => out.ids.indexOf(x) !== i);
  if (dubbel.length) out.fouten.push('dubbele id: ' + [...new Set(dubbel)].join(', '));
  out.tekst = out.tekst.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
  return out;
}

// Alle CSS van het spel (index.html-volgorde plus game/js/*.css, zoals pagina.mjs) als een tekst, voor de klassencontrole
export function allCss(gameDir) {
  const html = readFileSync(join(gameDir, 'index.html'), 'utf8');
  const files = new Set([...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]));
  for (const f of readdirSync(join(gameDir, 'js'))) if (f.endsWith('.css')) files.add('js/' + f);
  let css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
  for (const f of files) { try { css += '\n' + readFileSync(join(gameDir, f), 'utf8'); } catch (e) { /* een ontbrekend bestand valt in de test op */ } }
  return css;
}
export const klassenInCss = (css) => new Set([...css.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]));
// Een deel van de opmaak staat als tekst in de JS-module zelf (ensureGolfCss, ensureSimCss: een <style> die de module aanmaakt): daar telt
// elke klasse met een streepje in een selector als regel.
export function klassenInJs(gameDir) {
  const out = new Set();
  for (const f of readdirSync(join(gameDir, 'js'))) {
    if (!f.endsWith('.js')) continue;
    const src = readFileSync(join(gameDir, 'js', f), 'utf8');
    for (const blok of src.matchAll(/`([^`]*\{[^`]*\}[^`]*)`|'([^'\n]*\{[^'\n]*\}[^'\n]*)'/g)) for (const m of (blok[1] || blok[2]).matchAll(/\.([a-z][a-z0-9]*-[\w-]+)/g)) out.add(m[1]);
  }
  return out;
}

// Wat de controle vangt. toegestaan: klassen die geen eigen regel hoeven (toestandsvlaggen die in JS blijven)
export function controleer(html, { cssKlassen, toegestaan = [], minTekst = 3 } = {}) {
  const r = leesHtml(html);
  const fouten = [...r.fouten];
  if (r.tekst.length < minTekst) fouten.push('leeg scherm: bijna geen tekst');
  if (/\b(undefined|NaN|null|\[object)/.test(r.tekst)) fouten.push('code in de tekst: ' + (r.tekst.match(/.{0,20}\b(undefined|NaN|null|\[object).{0,10}/) || [''])[0]);
  const ok = new Set(toegestaan);
  const zonderRegel = cssKlassen ? [...r.klassen].filter((k) => !cssKlassen.has(k) && !ok.has(k)) : [];
  // een klasse zonder regel is vaak een haak voor een test of een script (sh-titel): pas als een groot deel van de klassen geen regel heeft is het scherm onopgemaakt
  return { fouten, zonderRegel, klassen: r.klassen.size, onopgemaakt: r.klassen.size > 0 && zonderRegel.length / r.klassen.size > 0.4, tekst: r.tekst, tags: r.tags };
}

// De fixtures: elk bouwt de HTML van een echt scherm met verzonnen data. imp(naam) laadt een module uit game/js.
export const FIXTURES = [
  { id: 'hud-sim', bron: 'simhud.js', categorie: 'hud', bouw: async (imp) => '<section class="sh-hud ds-z-kaart"><div class="sh-inhoud">' + (await imp('simhud')).simHudHtml({ titel: 'Brood bakken', primair: { icoon: 'klok', waarde: '02:15', naam: 'Tijd' }, cijfers: [{ label: 'Geld', waarde: 'EUR 40' }], stappen: [{ tekst: 'Deeg', stand: 'klaar' }, { tekst: 'Oven', stand: 'nu' }, { tekst: 'Verkopen', stand: 'straks' }] }) + '</div></section>' },
  { id: 'hud-golf', bron: 'golfhud.js', categorie: 'hud', bouw: async (imp) => '<div class="mg-board">' + (await imp('golfhud')).scoreTabel({ spelers: [{ naam: 'Tammo', cellen: [{ t: '3', cls: 'good' }, { t: '4', cls: 'bad' }], totaal: '7', aanDeBeurt: true }, { naam: 'Tessa', cellen: [{ t: '4', cls: 'bad' }, { t: '-', cls: 'leeg' }], totaal: '4' }], nummers: [1, 2], huidigeBaan: 1 }) + '</div>' },
  { id: 'kaart-pitch', bron: 'pitchcard.js', categorie: 'kaarten', bouw: async (imp) => '<div class="m-pane">' + (await imp('pitchcard')).spotCardHtml({ id: 1, status: 'vrij', price: 450, place: 'Vismarkt', foot: 1.2, ask: 900, renew: 200, daysLeft: 12, claim: null }, { money: 1840 }) + '</div>' },
  { id: 'kaart-tekoop', bron: 'forsalecard.js', categorie: 'kaarten', bouw: async (imp) => '<div class="m-pane">' + (await imp('forsalecard')).offerCardHtml({ id: 1, parcel: { kind: 'w' }, kindName: 'Weiland', soilWord: 'goed', ha: 12.4, price: 98000, sellValue: 73500, soil: 0.7, access: 'weg', place: 'Haren', seller: 'Familie Wiersma', mine: false, claim: null }, { money: 1840 }) + '</div>' },
  { id: 'kaart-kaartuitleg', bron: 'kaartactieui.js', categorie: 'kaarten', bouw: async (imp) => (await imp('kaartactieui')).uitlegHtml({ gast: false }) },
  { id: 'kaart-kaartuitleg-gast', bron: 'kaartactieui.js', categorie: 'kaarten', bouw: async (imp) => (await imp('kaartactieui')).uitlegHtml({ gast: true }) },
  { id: 'kaart-reispopup', bron: 'kaartactieui.js', categorie: 'kaarten', bouw: async (imp) => (await imp('kaartactieui')).reisPopupHtml({ naam: 'Station Groningen', afstand: '3,2 km', gekozen: 'trein', rijen: [{ id: 'trein', label: 'Trein', kosten: 12, duur: '6 min', toets: '1' }, { id: 'bus', label: 'Bus', kosten: 4, duur: '14 min', toets: '2' }], reis: { label: 'Reis nu' } }) },
  { id: 'hud-vertrekbord', bron: 'departuretimelineui.js', categorie: 'hud', bouw: async (imp) => {
    const D = await imp('departuretimeline'); const U = await imp('departuretimelineui'); const nu = 12 * 3600 + 5 * 60;
    const m = D.buildTimeline({ name: 'Groningen', nu, bord: [{ tijd: nu + 120, richting: 'Leeuwarden', lijn: 'IC', spoor: 4, live: true, k: 1 }, { tijd: nu + 600, plan: nu + 480, vertraging: 120, richting: 'Zwolle', lijn: 'SPR', spoor: 2, k: 2 }, { tijd: nu + 1800, vervallen: true, richting: 'Veendam', lijn: 'SPR', spoor: 1, k: 4 }] });
    return U.timelineHtml(m);
  } },
];
