// Text matcher for CLI filter options. Deliberately not a RegExp: user input never becomes a pattern.
// Supports a leading ^ (starts with) and a trailing $ (ends with); anything else is a plain substring.
export function textMatcher(pattern) {
  let s = String(pattern);
  const start = s.startsWith('^');
  if (start) s = s.slice(1);
  const end = s.endsWith('$');
  if (end) s = s.slice(0, -1);
  return {
    test: (t) => {
      const x = String(t);
      if (start && end) return x === s;
      if (start) return x.startsWith(s);
      if (end) return x.endsWith(s);
      return x.includes(s);
    },
  };
}
