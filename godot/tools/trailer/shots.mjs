// The shots of the Steam/YouTube trailer (docs/TRAILER-GODOT-28-12.md). Map metres: x east, y south.
// record.mjs records a chosen group of them with the game; the edit is in edit.mjs.
const key = (t, eye, look, fov = 55) => ({ t, eye, look, fov });
// a slow arc around a point: degrees 0 is east of it, 90 south
function orbit(seconds, centre, radius, from, to, eyeUp, lookUp, fov = 52, radiusTo = radius, eyeUpTo = eyeUp) {
  return [0, 1, 2, 3].map((i) => {
    const u = i / 3;
    const a = ((from + (to - from) * u) * Math.PI) / 180;
    const r = radius + (radiusTo - radius) * u;
    return key(
      +(seconds * u).toFixed(3),
      [
        +(centre[0] + Math.cos(a) * r).toFixed(1),
        +(centre[1] + Math.sin(a) * r).toFixed(1),
        eyeUp + (eyeUpTo - eyeUp) * u,
      ],
      [centre[0], centre[1], lookUp],
      fov,
    );
  });
}
const line = (seconds, eye0, look0, eye1, look1, fov = 55) => [
  key(0, eye0, look0, fov),
  key(seconds, eye1, look1, fov),
];
const fly = (id, seconds, hour, focus, camera, more = {}) => ({ id, seconds, hour, focus, camera, ...more });
const ride = (id, seconds, hour, focus, movers, follow, more = {}) => ({
  id,
  seconds,
  hour,
  focus,
  movers,
  follow,
  ...more,
});

const martini = [214, 10];
const forum = [356, 58];
const ringFrom = [-1204, 1040];
const ringTo = [-1689, 69];

export const groups = {
  city: [
    fly('martini', 7, 6.9, martini, orbit(7, martini, 230, 165, 105, 62, 44, 50, 150, 55)),
    fly('grotemarkt', 5, 17.5, [250, 40], line(5, [120, 70, 30], [230, 25, 10], [175, 55, 14], [255, 30, 9])),
    fly('forum', 5, 18.2, forum, orbit(5, forum, 130, 140, 100, 24, 24, 55, 105, 36)),
    fly('vismarkt', 5, 12.5, [40, 230], line(5, [-30, 300, 22], [35, 232, 3], [-5, 262, 7], [60, 225, 3])),
    fly('museum', 5, 19.4, [83, 802], line(5, [-20, 885, 12], [83, 802, 9], [65, 915, 24], [83, 802, 8], 52)),
    fly('plantsoen', 5, 16, [-520, -700], line(5, [-470, -640, 9], [-520, -690, 2], [-545, -700, 6], [-600, -760, 2])),
    fly('euroborg', 5, 19, [1797, 1457], orbit(5, [1797, 1457], 210, 60, 115, 60, 8)),
    fly('avond', 10, 20.6, martini, orbit(10, martini, 330, 100, 75, 45, 40, 45, 290, 70)),
  ],
  province: [
    fly('bourtange', 6, 18.4, [42013, 22576], orbit(6, [42013, 22576], 250, 30, 75, 130, 0, 55, 190, 95)),
    fly(
      'winsum',
      5,
      17,
      [-3652, -12242],
      line(5, [-3800, -12120, 40], [-3652, -12242, 5], [-3720, -12150, 24], [-3600, -12300, 5]),
    ),
    fly(
      'lauwersoog',
      5,
      19.2,
      [-22203, -18582],
      line(5, [-22050, -18450, 30], [-22250, -18650, 3], [-22200, -18520, 18], [-22400, -18700, 3]),
    ),
    fly('appingedam', 5, 10.5, [18783, -11212], orbit(5, [18783, -11212], 130, 200, 245, 40, 3)),
    fly('zoutkamp', 5, 15, [-18135, -13549], orbit(5, [-18135, -13549], 160, 40, 90, 36, 3)),
  ],
  films: [
    { id: 'bank', seconds: 9, hour: 9, focus: [-1298, -1104], film: { id: 'opening-2', from: 4.3 } },
    { id: 'nulbanen', seconds: 10, hour: 9, focus: [-1298, -1104], film: { id: 'opening-2', from: 38.8 } },
    { id: 'elfhoog', seconds: 9, hour: 11, focus: [-1298, -1104], film: { id: 'opening-3', from: 1.9 } },
  ],
  road: [
    ride(
      'chase',
      7,
      19.6,
      ringFrom,
      [
        { model: 'escapade', route: [...ringFrom, ...ringTo], speed: 24, start: 46 },
        { model: 'politie', route: [...ringFrom, ...ringTo], speed: 24, start: 30, siren: true },
        { model: 'politie', route: [...ringFrom, ...ringTo], speed: 24, start: 14, siren: true },
      ],
      { mover: 0, eye: [10, -3.4, 1.7], eyeTo: [8, 3, 1.3], look: [-8, 0, 0.8], fov: 58 },
      { traffic: false },
    ),
    ride('auto', 5, 8.5, [575, -358], [{ model: 'escapade', route: [575, -358, 229, -31], speed: 13, start: 40 }], {
      mover: 0,
      eye: [-9, -2, 3.2],
      eyeTo: [-6, 3, 2],
      look: [6, 0, 1],
      fov: 62,
    }),
    ride('bus', 5, 13, [-23, -492], [{ model: 'stadsbus', route: [-23, -492, 230, 407], speed: 9, start: 60 }], {
      mover: 0,
      eye: [13, -6, 2.4],
      eyeTo: [4, -8, 2],
      look: [-2, 0, 1.6],
      fov: 50,
    }),
    ride(
      'fietsers',
      6,
      9,
      [-111, 47],
      [0, 1, 2, 3, 4].map((i) => ({
        model: i % 2 ? 'omafiets' : 'stadsfiets',
        route: [-111, 47, -443, -805],
        speed: 4.6,
        start: 40 + i * 2.6,
        rider: true,
      })),
      { mover: 2, eye: [8, -3.5, 1.9], eyeTo: [6, 3, 1.6], look: [-1, 0, 1], fov: 52 },
    ),
    ride(
      'motor',
      5,
      15.5,
      [469, 451],
      [{ model: 'brommer', route: [469, 451, -57, 906], speed: 12, start: 30, rider: true }],
      { mover: 0, eye: [-5, -1.6, 1.9], eyeTo: [-1, -4, 1.4], look: [4, 0, 1], fov: 60 },
    ),
    ride(
      'nachtrit',
      6,
      23,
      [30, 741],
      [{ model: 'taxi', route: [29, 741, -44, 897], speed: 9, start: 20 }],
      { mover: 0, eye: [-8, -2.5, 2.6], eyeTo: [-6, 2, 2], look: [8, 0, 0.8], fov: 62 },
      { weather: 'Regenbui' },
    ),
    ride(
      'onweer',
      5,
      17,
      [224, 404],
      [{ model: 'ambulance', route: [224, 404, 626, 758], speed: 15, start: 30, siren: true }],
      { mover: 0, eye: [11, -3, 2.2], look: [-4, 0, 1.4], fov: 58 },
      { weather: 'Onweer' },
    ),
  ],
  work: [
    ride(
      'trekker',
      6,
      17.8,
      [-4520, -1497],
      [
        {
          model: 'trekker',
          path: [
            [-4560, -1520],
            [-4440, -1470],
          ],
          speed: 4.5,
          start: 24,
        },
        {
          model: 'kipper',
          path: [
            [-4560, -1520],
            [-4440, -1470],
          ],
          speed: 4.5,
          start: 17.4,
        },
      ],
      { mover: 0, eye: [9, -7, 3], eyeTo: [2, -11, 4], look: [-2, 0, 1.5], fov: 50 },
    ),
    ride(
      'oogst',
      5,
      14,
      [-4700, -1700],
      [
        {
          model: 'maaidorser',
          path: [
            [-4760, -1720],
            [-4640, -1680],
          ],
          speed: 3.5,
          start: 40,
        },
      ],
      { mover: 0, eye: [10, 8, 3], eyeTo: [-2, 12, 7], look: [0, 0, 1.5], fov: 52 },
    ),
    ride(
      'rondvaart',
      6,
      16.5,
      [73, 841],
      [
        {
          model: 'rondvaartboot',
          path: [
            [73, 841],
            [-197, 782],
            [-373, 325],
          ],
          speed: 5,
          start: 20,
          water: true,
        },
      ],
      { mover: 0, eye: [14, -9, 4], eyeTo: [-4, -11, 3], look: [-1, 0, 1.2], fov: 55 },
    ),
    ride(
      'speedboot',
      5,
      19,
      [-22300, -18700],
      [
        {
          model: 'speedboot',
          path: [
            [-22250, -18750],
            [-22600, -18850],
          ],
          speed: 16,
          water: true,
        },
      ],
      { mover: 0, eye: [-11, -5, 3.2], eyeTo: [4, -9, 2], look: [3, 0, 0.8], fov: 58 },
    ),
    ride(
      'heli',
      6,
      19.8,
      [200, 150],
      [
        {
          model: 'traumaheli',
          path: [
            [420, 260, 70],
            [230, 120, 62],
            [60, 40, 72],
          ],
          speed: 26,
        },
      ],
      { mover: 0, eye: [-16, 7, 4], eyeTo: [-6, 15, 1], look: [6, -2, -2], fov: 55 },
    ),
  ],
  samen: [
    ride(
      'scooters',
      6,
      18,
      [-1298, -1104],
      ['Tammo', 'Tessa', 'Sjoerd', 'Noor'].map((name, i) => ({
        model: i % 2 ? 'snorscooter' : 'brommer',
        route: [-1298, -1104, -470, -435],
        speed: 9,
        start: 60 - i * 3.4,
        rider: true,
        player: i + 1,
        name,
      })),
      { mover: 1, eye: [9, -3, 2.4], eyeTo: [8, 3.5, 2], look: [-2, 0, 1], fov: 52 },
    ),
    fly('plein', 6, 17.2, [200, 40], line(6, [206, 52, 2.6], [197, 40, 1.2], [199, 55, 3.4], [199, 40, 1.1], 50), {
      people: [
        {
          look: 'tammo',
          path: [
            [192, 36],
            [197, 43],
          ],
          speed: 1.2,
          name: 'Tammo',
        },
        {
          look: 'tessa',
          path: [
            [194, 35],
            [199, 42],
          ],
          speed: 1.2,
          name: 'Tessa',
        },
        {
          look: '31',
          path: [
            [206, 36],
            [201, 42],
          ],
          speed: 1.3,
          name: 'Sjoerd',
        },
        {
          look: '87',
          path: [
            [189, 41],
            [195, 42],
          ],
          speed: 0.9,
          name: 'Noor',
        },
      ],
    }),
  ],
};
