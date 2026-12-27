// Act 1 missions in the Godot stage format, taken over from game/js/missions_defs.js and missions_nieuw.js.
// Positions are world metres (the same frame as the .gdt tiles). Text here is Dutch player text; convert.mjs
// moves it into text/story.nl.json. M06 and the missions of acts 3 to 6 come from defs.mjs.
export function missions({ KEI_ROUTE, KEI_CHECKPOINTS }) {
  const vehicle = (gone, wrecked, left) => [
    { signal: 'vehicle:gone', reason: gone },
    { signal: 'vehicle:wrecked', reason: wrecked },
    { signal: 'vehicle:left', reason: left },
  ];
  const kei = (i) => ({ x: KEI_ROUTE[i][0], y: KEI_ROUTE[i][1] });
  return {
    M01: {
      start: { x: 223.17, y: -30.52, radius: 6 },
      timeLimit: 420,
      lateJoin: 'window',
      damageFine: 0.5,
      timeUp: 'tijd op. Jelmers chat is al naar een kattenfilmpje en Berend wacht nog',
      fails: vehicle(
        'Berends bakkie is foetsie',
        'Berends bakkie is afgeschreven. Hij telde nul krassen, nu telt hij niks meer',
        'je liet Berends bakkie staan. Hij telde nul krassen, geen parkeerbonnen',
      ),
      stages: [
        { kind: 'scene', scenes: ['M01.1', 'M01.2'] },
        {
          kind: 'signal',
          signal: 'stunt-points',
          count: 1500,
          at: { x: 168.69, y: 70.04, radius: 46 },
          label: 'Haal 1.500 stuntpunten op de Grote Markt, zonder krassen',
          cues: ['M01.3', 'M01.4'],
        },
        {
          kind: 'goto',
          at: { x: -22.92, y: -491.56, radius: 8 },
          label: 'Breng het bakkie heel naar het Boterdiep',
          cues: ['M01.5'],
        },
      ],
      outro: ['M01.6'],
    },
    M02: {
      start: { x: 235.26, y: 401.14, radius: 6 },
      lateJoin: 'open',
      fails: vehicle(
        'de auto met de automaat is foetsie, en de pas ook',
        'de auto met de automaat is afgeschreven. Sjabbe kan alleen openen wat heel is',
        'je liet de automaat staan. Zonder automaat geen pas',
      ),
      stages: [
        { kind: 'scene', scenes: ['M02.1'] },
        { kind: 'signal', signal: 'boarded:m02-van', count: 1, label: 'Stap in de auto met de pinautomaat' },
        {
          kind: 'signal',
          signal: 'garage:resprayed',
          count: 1,
          label: 'Schud de politie af: rij een garage in',
          stars: 1,
          cues: ['M02.2'],
        },
        { kind: 'signal', signal: 'arrive:shop:pand', count: 1, label: 'Breng de automaat naar Sjabbe (Pand & Poen)' },
      ],
      outro: ['M02.3', 'M02.5'],
    },
    M03: {
      start: { x: 98, y: 122, radius: 6 },
      lateJoin: 'open',
      stages: [
        { kind: 'scene', scenes: ['M03.1'] },
        {
          kind: 'goto',
          at: { x: 108, y: 108, radius: 5 },
          mode: 'foot',
          stop: 0.8,
          label: 'Ga naar de hal van het Stadhuis',
        },
        { kind: 'hold', at: { x: 108, y: 108, radius: 6 }, seconds: 5, label: 'Wacht in de rij tot je nummer komt' },
        { kind: 'scene', scenes: ['M03.2'] },
        {
          kind: 'choice',
          label: 'Haal formulier 14-B bij loket A',
          cues: ['M03.3'],
          question: 'Welk formulier had u nodig?',
          options: [
            ['Formulier 14-B, in drievoud.', 'In drievoud. Niet vouwen, dat staat er niet voor niets.'],
            ['Formulier 14-B, maar dan gevouwen.', 'Gevouwen? Dan is het formulier 14-C. Dat bestaat niet.'],
            ['Het formulier van de fiets.', 'Dat is loket B. Loket B is vandaag loket A.'],
          ],
        },
        {
          kind: 'choice',
          label: 'Haal de stempel bij loket C',
          question: 'En waar haalt u de stempel?',
          options: [
            [
              'Bij loket C, naast de kopieermachine.',
              'De stempel is vanmiddag bij loket C. De kopieermachine is van niemand.',
            ],
            ['Bij loket B.', 'Loket B is nu loket A. De stempel is bij C. Zo gaat dat hier.'],
            ['Bij de bewaarder van de Gouden Eierbal.', 'Die bewaart de bal, niet de stempel. Loket C.'],
          ],
        },
        { kind: 'hold', at: { x: 108, y: 108, radius: 6 }, seconds: 4, label: 'Haal het werkbewijs bij de balie' },
        { kind: 'pay', amount: 150, reason: 'Leges werkbewijs' },
      ],
      outro: ['M03.4'],
    },
    M05: {
      start: { ...kei(0), radius: 6 },
      timeLimit: 58,
      timeUp: 'tijd op. De eerstejaars zitten al aan de bar',
      fails: [{ signal: 'race:lost', reason: 'als vierde of lager binnen: opnieuw' }],
      lateJoin: 'window',
      checkpoints: false,
      requires: ['owns:bike'],
      stages: [
        { kind: 'scene', scenes: ['M05.1'] },
        {
          kind: 'route',
          radius: 6,
          bonusSeconds: 33,
          mode: 'bike',
          label: 'Eén rondje Kei-race op de fiets',
          cues: ['M05.2'],
          points: [...KEI_CHECKPOINTS.slice(1).map(kei), kei(0)],
        },
        { kind: 'signal', signal: 'race:podium', count: 1, label: 'Alleen het podium telt' },
      ],
      outro: ['M05.3'],
    },
    M04: {
      start: { x: -44.33, y: 896.96, radius: 4 },
      lateJoin: 'open',
      stages: [
        { kind: 'scene', scenes: ['M04.1'] },
        {
          kind: 'signal',
          signal: 'pigeon:photo',
          count: 7,
          distinct: true,
          label: "Fotografeer 3 camera's, 2 bewakers, stroomkast",
          cues: ['M04.2'],
        },
      ],
      outro: ['M04.3'],
    },
  };
}
