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
  farm: [
    // ripe grain on day 51: the farmer's combine of the countryside, followed by the camera
    ride('veld-voor', 5, 10, [-9029, -10700], [], { mover: -1, eye: [17, 8, 2.6], eyeTo: [12, 10, 3.2], look: [0, 0, 2], fov: 45 }, { day: 51 }),
    ride('veld-achter', 5, 10, [-9029, -10700], [], { mover: -1, eye: [-17, 9, 7], eyeTo: [-13, 12, 9], look: [3, 0, 1], fov: 55 }, { day: 51 }),
    ride('veld-boer', 5, 10, [-9029, -10700], [], { mover: -1, eye: [9, 4.5, 3.4], eyeTo: [7.5, 5, 3.3], look: [1.5, 0, 2.9], fov: 40 }, { day: 51 }),
  ],
  city: [
    fly('martini', 7, 7.9, martini, orbit(7, martini, 200, 165, 105, 62, 46, 46, 125, 55)),
    fly('grotemarkt', 5, 17.5, [250, 40], line(5, [120, 70, 30], [230, 25, 10], [175, 55, 14], [255, 30, 9])),
    fly('forum', 5, 18.2, forum, orbit(5, forum, 125, 135, 100, 36, 22, 55, 105, 40)),
    fly('vismarkt', 5, 12.5, [40, 230], line(5, [-12, 268, 13], [55, 226, 2], [3, 258, 7], [65, 224, 3])),
    fly('museum', 5, 19.4, [83, 802], line(5, [-20, 885, 12], [83, 802, 9], [65, 915, 24], [83, 802, 8], 52)),
    fly('avond', 10, 18.6, martini, orbit(10, martini, 330, 100, 75, 45, 40, 45, 290, 70)),
  ],
  province: [
    fly('bourtange', 6, 18.4, [42469, 22888], orbit(6, [42469, 22888], 270, 40, 85, 150, 0, 55, 210, 110)),
    fly(
      'winsum',
      5,
      17,
      [-3652, -12242],
      line(5, [-3800, -12120, 40], [-3652, -12242, 5], [-3720, -12150, 24], [-3600, -12300, 5]),
    ),
    fly('lauwersoog', 5, 18.5, [-24420, -20620], line(5, [-24250, -20480, 55], [-24420, -20640, 3], [-24320, -20530, 34], [-24470, -20660, 3])),
    fly('appingedam', 5, 10.5, [19387, -11833], orbit(5, [19387, -11833], 110, 200, 245, 38, 3)),
    fly('zoutkamp', 5, 15, [-17790, -12815], orbit(5, [-17790, -12815], 140, 40, 90, 40, 3)),
  ],
  // the arrival at the flat and two lines of opening-4; record these again after the opening films are reworked
  films: [
    { id: 'aankomst', seconds: 5, hour: 11, focus: [-1150, -980], film: { id: 'opening-4', from: 1.0 } },
    { id: 'krentenbol', seconds: 6, hour: 11, focus: [-1150, -980], film: { id: 'opening-4', from: 5.4 } },
    { id: 'nulbanen', seconds: 9, hour: 11, focus: [-1150, -980], film: { id: 'opening-4', from: 31.8 } },
  ],
  road: [
    ride(
      'chase',
      7,
      18.6,
      ringFrom,
      [
        { model: 'escapade', route: [...ringFrom, ...ringTo], speed: 24, start: 46 },
        { model: 'politie', route: [...ringFrom, ...ringTo], speed: 27, start: 34, siren: true },
        { model: 'politie', route: [...ringFrom, ...ringTo], speed: 26, start: 22, siren: true },
      ],
      { mover: 0, eye: [13, -4, 1.3], eyeTo: [5, 3.5, 2.4], look: [-10, 0, 0.7], fov: 68 },
      { traffic: false },
    ),
    ride('auto', 5, 12.5, [575, -358], [{ model: 'escapade', route: [575, -358, 229, -31], speed: 13, start: 75 }], {
      mover: 0,
      eye: [-9, -2, 3.2],
      eyeTo: [-6, 3, 2],
      look: [6, 0, 1],
      fov: 62,
    }),
    ride('bus', 5, 13, [-23, -492], [{ model: 'stadsbus', route: [-23, -492, 230, 407], speed: 9, start: 60 }], {
      mover: 0,
      eye: [13, 4.5, 2.2],
      eyeTo: [5, 5.5, 2],
      look: [-2, 0, 1.6],
      fov: 50,
    }),
    ride(
      'fietsers',
      6,
      12.5,
      [-111, 47],
      [0, 1, 2, 3, 4].map((i) => ({
        model: i % 2 ? 'omafiets' : 'stadsfiets',
        route: [-111, 47, -443, -805],
        speed: 4.4 + [0.2, 0, 0.4, 0.1, 0.3][i],
        start: [40, 43.6, 45.4, 50.2, 52][i],
        rider: true,
      })),
      { mover: 4, eye: [7, -3.5, 1.9], eyeTo: [5, 3, 1.6], look: [-3, 0, 1], fov: 52 },
    ),
    ride(
      'motor',
      5,
      13,
      [469, 451],
      [{ model: 'klassieker', route: [469, 451, -57, 906], speed: 12, start: 30, rider: true, look: 'tessa' }],
      { mover: 0, eye: [-5, -1.6, 1.9], eyeTo: [-1, -4, 1.4], look: [4, 0, 1], fov: 60 },
    ),
    ride(
      'nachtrit',
      6,
      20.3,
      [30, 741],
      [{ model: 'taxi', route: [29, 741, -44, 897], speed: 9, start: 20 }],
      { mover: 0, eye: [-7, -0.5, 4.4], eyeTo: [-6, 0.5, 3.6], look: [8, 0, 0.5], fov: 56 },
      { weather: 'Regenbui' },
    ),
    ride(
      'onweer',
      5,
      17,
      [224, 404],
      [{ model: 'ambulance', route: [224, 404, 626, 758], speed: 15, start: 30, siren: true }],
      { mover: 0, eye: [9, 1.5, 3.2], look: [-4, 0, 1.2], fov: 55 },
      { weather: 'Onweer' },
    ),
  ],
  work: [
    ride(
      'trekker',
      6,
      17.8,
      [-8448, -6399],
      [
        {
          model: 'trekker',
          path: [
            [-8560, -6400],
            [-8340, -6400],
          ],
          speed: 4.5,
          start: 24,
        },
        {
          model: 'kipper',
          path: [
            [-8560, -6400],
            [-8340, -6400],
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
      [-8448, -6399],
      [
        {
          model: 'maaidorser',
          path: [
            [-8540, -6430],
            [-8340, -6430],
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
      13,
      [150, 880],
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
          model: 'wiekenwubbo',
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
        model: 'snorscooter',
        route: [-1298, -1104, -470, -435],
        speed: 9,
        start: 60 - i * 5,
        rider: true,
        player: i + 1,
        name,
      })),
      { mover: 1, eye: [7, -7, 3.4], eyeTo: [8, -4, 2.4], look: [-2.5, 0, 1], fov: 50 },
      // no stranger's car in front of the four
      { traffic: false },
    ),
    fly('plein', 6, 17.2, [200, 40], line(6, [197, 50.5, 2], [198, 40, 1.2], [199, 47.5, 1.7], [198, 40, 1.2], 48), {
      sharp: 6,
      people: [
        { look: 'tammo', path: [[195, 45, 0, 1.57]], speed: 0, action: 'Wave', name: 'Tammo' },
        { look: 'tessa', path: [[197, 45, 0, 1.57]], speed: 0, action: 'Dance', name: 'Tessa' },
        { look: '31', path: [[199, 45, 0, 1.57]], speed: 0, action: 'Photo', name: 'Sjoerd' },
        { look: '87', path: [[201, 45, 0, 1.57]], speed: 0, action: 'Clap', name: 'Noor' },
      ],
    }),
  ],
};
