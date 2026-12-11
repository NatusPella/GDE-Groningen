// Removes top-level members from a JSON object text by cutting them out, so every other line keeps its own
// layout (#1071). The voice manifests were written by two generators ("dur": 3 next to "dur": 3.0); writing
// the whole object again would touch thousands of lines. Returns null when the result does not parse to
// exactly the original object minus those keys, so a caller can refuse to write.

// [{ key, start, end }] of each top-level member: start at its key's quote, end just after its value.
export function topMembers(raw) {
  const open = raw.indexOf('{');
  const out = [];
  let depth = 0, inStr = false, start = -1, key = '', keyStart = -1, last = -1;
  for (let i = open; i < raw.length; i++) {
    const c = raw[i];
    if (inStr) {
      if (c === '\\') i++;
      else if (c === '"') {
        inStr = false;
        if (depth === 1 && keyStart >= 0 && !key) key = JSON.parse(raw.slice(keyStart, i + 1));
        last = i + 1;
      }
      continue;
    }
    if (c === '"') {
      inStr = true;
      if (depth === 1 && start < 0) { start = i; keyStart = i; key = ''; }
      continue;
    }
    if (c === '{' || c === '[') { depth++; continue; }
    if (c === '}' || c === ']') {
      depth--;
      last = i + 1;
      if (depth === 0) { if (start >= 0) out.push({ key, start, end: lastNonSpace(raw, i) }); break; }
      continue;
    }
    if (depth === 1 && c === ',') { out.push({ key, start, end: lastNonSpace(raw, i) }); start = -1; keyStart = -1; continue; }
    if (!/\s/.test(c)) last = i + 1;
  }
  return out;
}

function lastNonSpace(raw, i) {
  let j = i;
  while (j > 0 && /\s/.test(raw[j - 1])) j--;
  return j;
}

export function dropMembers(raw, gone) {
  const drop = new Set(gone);
  const members = topMembers(raw);
  if (!members.length) return null;
  const first = members[0], lastM = members[members.length - 1];
  const sep = members.length > 1 ? raw.slice(members[0].end, members[1].start) : ',\n';
  const kept = members.filter((m) => !drop.has(m.key));
  const body = kept.map((m) => raw.slice(m.start, m.end)).join(sep);
  const out = raw.slice(0, first.start) + body + raw.slice(lastM.end);
  const want = JSON.parse(raw);
  for (const k of drop) delete want[k];
  try { return JSON.stringify(JSON.parse(out)) === JSON.stringify(want) ? out : null; } catch (e) { return null; }
}
