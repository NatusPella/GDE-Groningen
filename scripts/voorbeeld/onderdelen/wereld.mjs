// Wereld: grondkleur en BGT (v077-g-grond), bomen (v077-g-bomen), wegen, markeringen en overwegen (v077-g-wegen). Er is voor deze drie nog geen
// beeldmateriaal in git (geen Electron- of browserrun): de pagina toont wat er is, de gemeten cijfers en wat niet is bekeken.
import { wikkel, esc } from '../schil.mjs';
import { git } from '../bron.mjs';
import { mdNaarHtml } from '../md.mjs';

export const meta = {
  id: 'wereld', titel: 'Wereld: grond, bomen en wegen', ref: 'v077-g-grond', ref2: 'v077-g-bomen', ref3: 'v077-g-wegen',
  wat: 'De naslag van de drie wereldonderdelen met hun gemeten cijfers: grondkleur uit de luchtfoto en de verharding uit de BGT, de bomen uit de hoogtedata, en de wegen met hun markeringen en overwegen. Dit is lezen, nog geen kijken: er is voor deze drie geen beeldmateriaal.',
  mist: 'Geen beelden: geen grondkleur over het terrein, geen bomen, geen wegmarkering en geen overweg in beeld. Die moeten in een Electron-ronde bekeken worden. De cijfers zijn de metingen van de squads (19-12), niet opnieuw berekend.',
};

const DOCS = [
  ['Grond en kaartdetail (luchtfoto, BGT, hoogte)', 'v077-g-grond', 'docs/GROND-REALISME.md'],
  ['Bomen uit de echte data', 'v077-g-bomen', 'docs/BOMEN-REALISME.md'],
  ['Wegen, markeringen en overwegen', 'v077-g-wegen', 'docs/WEGEN-REALISME.md'],
];

export async function bouw(ctx) {
  const css = `<style>.vb-tabel{overflow-x:auto;margin:8px 0}.vb-tabel table{border-collapse:collapse;font-size:13px}.vb-tabel td,.vb-tabel th{border:1px solid #cfc7b2;padding:3px 7px;text-align:left;vertical-align:top}.vb-tabel th{background:#ebe2cb}pre{background:#fff;border:1px solid #cfc7b2;padding:8px;overflow-x:auto;font-size:12px}.vb-doc{max-width:1100px;margin:12px auto;padding:0 12px}.vb-doc h2{border-bottom:2px solid #0e6b3c}</style>`;
  const secties = DOCS.map(([naam, ref, pad]) => {
    let md = git(['show', `${ref}:${pad}`]);
    return `<section class="vb-item vb-doc" data-naam="${esc(naam)}"><h2>${esc(naam)}</h2><p><i>Uit ${esc(pad)} op branch ${esc(ref)} (${esc(ctx.sha(ref))}).</i></p>${mdNaarHtml(md.replace(/^# .*\n/, ''), { kopNiveau: 3 })}</section>`;
  }).join('\n');
  const h = `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Wereld</title><style>body{margin:0;background:#f5efe0;color:#1d1b17;font:15px/1.5 Arial,sans-serif}</style>${css}</head><body>${secties}</body></html>`;
  const html = wikkel(h, { titel: 'Wereld: grond, bomen en wegen', pagina: 'wereld', item: 'section.vb-item', naam: 'h2', bron: `branches ${meta.ref}, ${meta.ref2} en ${meta.ref3}` });
  return { html };
}
