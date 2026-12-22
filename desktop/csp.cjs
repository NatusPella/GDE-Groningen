'use strict';
const { createHash } = require('crypto');
// Content-Security-Policy (audit 13-12, veiligheid 5). Het spel heeft veel innerHTML-plekken; de Samen-spelen-schermen escapen, maar een tweede slot
// ontbrak. Het volle beleid staat als REPORT-ONLY: niets wordt geblokkeerd, de browser meldt overtredingen in de console (te lezen met de testbank), zodat de
// regels kunnen worden aangescherpt zonder het spel te breken (inline style= komt veel voor). Pas als de console schoon is, wordt het afdwingen.
//   - object-src 'none' en base-uri 'none' kosten niets en dichten twee klassieke gaten;
//   - script-src 'self': geen inline scripts en geen scripts van elders (three.js komt uit de eigen vendor-map);
//   - media-src 'self' blob: sluit het ophalen van een vreemde opname af (audit 13-12, cutdeel);
//   - connect-src laat https/wss toe voor de openbare leesopvragen en de brokers; aanscherpen per host kan later.
const POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "connect-src 'self' https: wss: blob: data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const CSP_REPORT_ONLY = POLICY;
// Afgedwongen (#1602): alleen de regels die zonder console-meting veilig zijn, omdat het spel geen plug-ins, frames, <base> of formulieren heeft
// (scripts/csp_test.mjs telt dat na). Dezelfde regels staan als meta in game/index.html voor hosts zonder eigen koppen.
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
// Alleen documenten krijgen de kop; scripts, beelden en geluid hebben hem niet nodig. opties.vol (GDE_CSP=vol): het volledige beleid afdwingen,
// voor de controlerun met een schone console; pas daarna wordt dat de standaard.
function cspHeaders(contentType, body, opties) {
  if (!/^text\/html\b/i.test(String(contentType || ''))) return {};
  const vol = body === undefined || body === null ? CSP_REPORT_ONLY : volBeleid(String(body));
  if (opties && opties.vol) return { 'content-security-policy': vol };
  return { 'content-security-policy': CSP_AFGEDWONGEN, 'content-security-policy-report-only': vol };
}
module.exports = { CSP_AFGEDWONGEN, CSP_REPORT_ONLY, inlineHashes, volBeleid, cspHeaders };
