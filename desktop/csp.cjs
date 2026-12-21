'use strict';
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
// Alleen documenten krijgen de kop; scripts, beelden en geluid hebben hem niet nodig.
function cspHeaders(contentType) {
  return /^text\/html\b/i.test(String(contentType || '')) ? { 'content-security-policy': CSP_AFGEDWONGEN, 'content-security-policy-report-only': CSP_REPORT_ONLY } : {};
}
module.exports = { CSP_AFGEDWONGEN, CSP_REPORT_ONLY, cspHeaders };
