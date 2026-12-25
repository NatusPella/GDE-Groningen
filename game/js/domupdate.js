// Update a panel to new HTML while keeping the nodes that did not change (ADR 0096 rule 8): focus, scroll, open <details> and running
// animations stay. Nodes are matched by position and tag; a different tag replaces the node. Without a real DOM (node tests) it sets innerHTML.
export function updateDom(el, html) {
  if (typeof document === 'undefined' || !el.childNodes || !el.childNodes.length) {
    el.innerHTML = html;
    return;
  }
  const next = document.createElement(el.tagName || 'div');
  next.innerHTML = html;
  children(el, next);
}

function children(from, to) {
  const a = [...from.childNodes],
    b = [...to.childNodes];
  for (let i = 0; i < b.length; i++) {
    const x = a[i],
      y = b[i];
    if (!x) from.appendChild(y);
    else if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) from.replaceChild(y, x);
    else if (x.nodeType !== 1) {
      if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue;
    } else {
      attributes(x, y);
      children(x, y);
    }
  }
  for (let i = b.length; i < a.length; i++) from.removeChild(a[i]);
}

function attributes(x, y) {
  const keep = x.nodeName === 'DETAILS' ? 'open' : ''; // what the player opened stays open
  for (const { name } of [...x.attributes]) if (!y.hasAttribute(name) && name !== keep) x.removeAttribute(name);
  for (const { name, value } of [...y.attributes]) if (x.getAttribute(name) !== value) x.setAttribute(name, value);
}
