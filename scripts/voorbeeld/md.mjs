// Een klein markdown-naar-HTML voor de naslagdocumenten (kopjes, tabellen, lijsten, codeblokken, alinea's). Alleen wat die docs gebruiken;
// links worden gewone tekst (de pagina's werken zonder de repo).
import { esc } from './schil.mjs';

const inline = (t) => esc(t)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
  .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\w)/g, '$1<i>$2</i>')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

export function mdNaarHtml(md, { kopNiveau = 2 } = {}) {
  const regels = md.replace(/\r\n/g, '\n').split('\n');
  const uit = [];
  let i = 0;
  const kop = (n) => Math.min(6, n + kopNiveau - 1);
  while (i < regels.length) {
    const l = regels[i];
    if (/^```/.test(l)) {
      const blok = []; i++;
      while (i < regels.length && !/^```/.test(regels[i])) blok.push(regels[i++]);
      i++;
      uit.push(`<pre>${esc(blok.join('\n'))}</pre>`);
      continue;
    }
    const m = l.match(/^(#{1,4}) (.*)$/);
    if (m) { uit.push(`<h${kop(m[1].length)}>${inline(m[2])}</h${kop(m[1].length)}>`); i++; continue; }
    if (/^\|.*\|\s*$/.test(l)) {
      const rijen = [];
      while (i < regels.length && /^\|.*\|\s*$/.test(regels[i])) rijen.push(regels[i++]);
      const cel = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const kopRij = cel(rijen[0]), data = rijen.slice(/^[|\s:-]+$/.test(rijen[1] || '') ? 2 : 1).map(cel);
      uit.push(`<div class="vb-tabel"><table><tr>${kopRij.map((c) => `<th>${inline(c)}</th>`).join('')}</tr>${data.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</table></div>`);
      continue;
    }
    if (/^(\s*)([-*]|\d+\.) /.test(l)) {
      const ord = /^\s*\d+\./.test(l), items = [];
      while (i < regels.length && (/^\s*([-*]|\d+\.) /.test(regels[i]) || (/^\s+\S/.test(regels[i]) && items.length))) {
        if (/^\s*([-*]|\d+\.) /.test(regels[i])) items.push(regels[i].replace(/^\s*([-*]|\d+\.) /, ''));
        else items[items.length - 1] += ' ' + regels[i].trim();
        i++;
      }
      uit.push(`<${ord ? 'ol' : 'ul'}>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</${ord ? 'ol' : 'ul'}>`);
      continue;
    }
    if (!l.trim()) { i++; continue; }
    const par = [];
    while (i < regels.length && regels[i].trim() && !/^(#{1,4} |```|\|.*\|\s*$|\s*([-*]|\d+\.) )/.test(regels[i])) par.push(regels[i++]);
    uit.push(`<p>${inline(par.join(' '))}</p>`);
  }
  return uit.join('\n');
}
