'use strict';
const { createHash } = require('crypto');
// Content-Security-Policy (audit 13-12, veiligheid 5; #1602). Het spel heeft veel innerHTML-plekken; de Samen-spelen-schermen escapen, maar een tweede slot
// ontbrak. Het volle beleid wordt afgedwongen sinds een controlerun zonder meldingen (menu, instellingen, Samen spelen lokaal, webversie).
//   - object-src 'none' en base-uri 'none' dichten twee klassieke gaten;
//   - script-src 'self': geen inline scripts (behalve op hash) en geen scripts van elders (three.js komt uit de eigen vendor-map);
//   - media-src 'self' blob: sluit het ophalen van een vreemde opname af (audit 13-12, cutdeel);
//   - connect-src laat https/wss toe voor de openbare leesopvragen en de brokers; aanscherpen per host kan later.
const POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.goatcounter.com", // de anonieme bezoektelling van de webversie (webcount.js)
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "connect-src 'self' https: wss: blob: data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

// De regels die ook als meta in game/index.html staan (scripts/csp_test.mjs telt dat na): de Android-app houdt het daarbij, die is niet gemeten.
const CSP_AFGEDWONGEN = "object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'";
// De inline scripts van een document (--ui, importmap, laadwachter) mogen via hun sha256, niet via 'unsafe-inline' (#1602). De browser rekent de
// hash over de tekst na de HTML-parser, dus met LF. De webbouw herschrijft de importmap, daarom gebeurt dit op de pagina die echt wordt geleverd.
function inlineHashes(html) {
  const uit = [];
  for (const m of String(html).replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\ssrc\s*=/i.test(m[1])) continue;
    const h = `'sha256-${createHash('sha256').update(m[2], 'utf8').digest('base64')}'`;
    if (!uit.includes(h)) uit.push(h);
  }
  return uit;
}
// het volledige beleid voor precies deze pagina's (de regels van POLICY, plus de hashes en de afgedwongen regels die daar niet in staan)
function volBeleid(...paginas) {
  const hashes = [...new Set(paginas.flatMap(inlineHashes))];
  return POLICY.replace("script-src 'self' 'wasm-unsafe-eval'", ["script-src 'self' 'wasm-unsafe-eval'", ...hashes].join(' ')) + "; frame-src 'none'";
}
// Alleen documenten krijgen de kop; scripts, beelden en geluid hebben hem niet nodig.
function cspHeaders(contentType, body) {
  if (!/^text\/html\b/i.test(String(contentType || ''))) return {};
  return { 'content-security-policy': volBeleid(String(body === undefined || body === null ? '' : body)) };
}
// De webversie op GitHub Pages krijgt geen eigen koppen: daar komt het volle beleid in de meta van de spelpagina (web/build.mjs). Een pagina
// zonder die meta blijft zoals ze is.
const META = (beleid) => `<meta http-equiv="Content-Security-Policy" content="${beleid}">`;
const metVolleMeta = (html) => String(html).replace(META(CSP_AFGEDWONGEN), () => META(volBeleid(String(html))));
module.exports = { CSP_AFGEDWONGEN, POLICY, inlineHashes, volBeleid, cspHeaders, metVolleMeta };
