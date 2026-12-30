// Finds the owner's Claude API key (ADR 0054) without ever printing it.
// The key lives in the environment or in a .env file; this module only reads lines whose NAME is one
// of KEY_NAMES, so no other secret (such as the OpenRouter TTS key) is ever loaded or held here.
// Callers get the NAME of the variable for messages; the value only goes to the request header.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const KEY_NAMES = ['ANTHROPIC_API_KEY', 'CLAUDE_API_KEY', 'ANTHROPIC_KEY'];

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const NO_KEY_MESSAGE = `Geen Claude-API-sleutel gevonden. Zet ${KEY_NAMES.join(', ')} (een van de drie) in de omgeving of in een .env; `
  + 'GDE_ENV mag naar een .env buiten deze checkout wijzen (zoals bij de TTS-scripts). '
  + 'De TTS-sleutel (OPENROUTER_API_KEY) is een andere sleutel en wordt hier nooit gebruikt.';

// .env files to look at, in order: GDE_ENV, this checkout, and the main clone three levels up
// (an agent works in .claude/worktrees/<naam>, the .env stays in the main clone).
export function envFiles(env = process.env, root = ROOT) {
  return [env.GDE_ENV, path.join(root, '.env'), path.join(root, '..', '..', '..', '.env')].filter(Boolean);
}

function parseValue(raw) {
  let v = String(raw).trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
  return v.trim();
}

// Returns { name, value, source } or null. `source` is 'omgeving' or the file name only.
export function findKey({ env = process.env, files = envFiles(env) } = {}) {
  for (const name of KEY_NAMES) {
    const v = env[name] && String(env[name]).trim();
    if (v) return { name, value: v, source: 'omgeving' };
  }
  for (const file of files) {
    let text;
    try { text = fs.readFileSync(file, 'utf8'); } catch { continue; }
    for (const name of KEY_NAMES) {
      const re = new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=(.*)$`);
      for (const line of text.split(/\r?\n/)) {
        const m = line.match(re);
        if (!m) continue;
        const value = parseValue(m[1]);
        if (value) return { name, value, source: path.basename(file) };
      }
    }
  }
  return null;
}

// Masks the key (and anything shaped like one) in text that may be logged or stored.
export function scrub(text, key) {
  let out = String(text == null ? '' : text);
  if (key && key.length >= 8) out = out.split(key).join('[sleutel]');
  return out.replace(/sk-ant-[A-Za-z0-9_-]{4,}/g, '[sleutel]');
}
