// Een grove DOM-stub voor tests die de winkelkaart (shopui.js) opbouwen zonder browser: elk element is een proxy die
// elke eigenschap en aanroep accepteert (querySelector geeft weer een stub, lijsten zijn leeg). Alleen voor puur gedrag
// van de winkelmenu's (secties, kopen), niet voor wat je ziet.
export function domStub() {
  const make = () => new Proxy(function () {}, {
    get(t, k) {
      if (typeof k === 'symbol') return k === Symbol.toPrimitive ? () => '' : undefined;
      if (k === 'then') return undefined;
      if (k === 'hidden') return false;
      if (k === 'children' || k === 'childNodes') return [];
      if (k === 'querySelectorAll') return () => [];
      if (k === 'contains') return () => false;
      if (k === 'length') return 0;
      return t[k] !== undefined ? t[k] : make();
    },
    set(t, k, v) { t[k] = v; return true; },
    apply() { return make(); },
  });
  const doc = globalThis.document;
  doc.createElement = () => make();
  doc.body = make();
  doc.activeElement = null;
  doc.pointerLockElement = null;
}
