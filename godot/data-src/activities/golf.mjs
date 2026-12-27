// Regenerates midget.json from the JavaScript game (node data-src/activities/golf.mjs).
import { writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const js = (m) => import(new URL(`../../../game/js/${m}.js`, here));
const { MIDGET_PLEKKEN } = await js('golfplekken');
const lanes = (p) =>
  p.banen.map((b) => ({
    width: b.breedte,
    length: b.lengte,
    par: b.par,
    cupX: b.kopX,
    obstacles: b.hindernissen.map((h) =>
      h.soort === 'molen'
        ? { mill: true, y: h.y, w: h.b, d: h.d, period: h.periode, range: h.bereik }
        : { x: h.x, y: h.y, w: h.b, d: h.d },
    ),
  }));
writeFileSync(
  new URL('midget.json', here),
  JSON.stringify(Object.fromEntries(MIDGET_PLEKKEN.map((p) => [p.id, lanes(p)]))) + '\n',
);
