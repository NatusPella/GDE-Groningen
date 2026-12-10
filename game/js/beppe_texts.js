// Player-facing text for the Beppe tribute: a fictional Frisian grandmother
// ("beppe" is the Frisian word for grandmother, a role name, not a real
// person). No real name, address, date or illness appears here (constitution
// 2 and 4). Frisian lines always carry their Dutch on the same card; spoken
// lines get their Dutch through subtitles.js while they are voiced
// (constitution 1).

export const BEPPE_SIGN = 'Beppe';
export const ROAD_SIGN = 'Kollum';
// The second line on the direction sign and the card that comes on the way to
// it (#916): a player who does not know the place finds it from the road.
export const ROAD_SIGN_SUB = 'Beppe: vlak voor de grens';
export const SIGN_HINT = {
  title: 'Richting Kollum',
  body: 'Het laatste bankje van Grunn staat hier vlakbij. Beppe woont in het laatste huis voor de grens.',
};

// The last bench of Grunn, on the last Groningen spot of the western road.
export const LAST_BENCH = {
  plaque: 'Goed ite!',
  plaqueNl: 'Eet goed.',
  cardTitle: 'Goed ite!',
  cardBody: 'Met een lange oe. En er was altijd een bordje extra.',
  promptLabel: 'Plaatje lezen',
  promptSub: 'Er zit een koperen plaatje op dit bankje.',
};

// The fictional house at the western edge of the province, the last one before the border (V5c):
// in the game it is the house of Tammo's beppe (owner, 13-11).
export const HOUSE_ARRIVAL = {
  title: 'Beppes huis',
  body: "Aan het einde van de weg, het laatste huis voor de grens. Het huis van Tammo's beppe. De vogels weten het al.",
};

// "Te doen" entry (group Ommeland) and the waypoint the map marker offers.
export const TODO = {
  key: 'om:beppe',
  title: HOUSE_ARRIVAL.title,
  sub: 'Aan de westgrens',
  meta: "Aan de westgrens, bij Visvliet · het huis van Tammo's beppe, tussen de tuin en de duiven",
  kicker: 'Ommeland · eerbetoon',
  text: "Volg de weg naar Kollum (de N355) tot de brug bij Visvliet, waar de weg de provincie verlaat. Daar staat het laatste bankje van Grunn en een bord naar Kollum. Vlak ervoor, nog in de provincie, het huis van Tammo's beppe, tussen de tuin en de vogels. Kies Zet als doel voor de route, ga erheen en lees het plaatje.",
  done: 'Gevonden aan de westgrens.',
};

// The quiet layer: her hope in Frisian, the maker's answer in Dutch — glad she
// finds support, without claiming or denying her hope (owner, 13-11).
export const REMEMBRANCE = {
  title: 'In herinnering',
  body: 'Aan wie altijd een bordje extra had.',
  her: { fries: 'Ik hoopje dat der in himel is.', nl: 'Ik hoop dat er een hemel is.' },
  hope: 'Ik ben blij voor je dat je daar steun uit haalt.',
  certain: 'En dit weet ik zeker: je hebt nooit iemand met honger laten zitten.',
  closing: { fries: 'Goed ite!', nl: 'Eet goed.' },
  promptLabel: 'Even lezen',
  promptSub: 'In herinnering',
  // The bench as a rest stop: Beppe makes sure you want for nothing.
  gift: 'Beppe zorgt dat je niets tekortkomt: je gezondheid is weer vol, al je voertuigen zijn heel en je hebt al je wapens.',
  giftShort: 'Goed eten. Je bent weer helemaal fit.',
};

// The post-game nudge: after the story the automatic route points here once,
// before the post-game challenges (postgame.js). Tammo's line is understated;
// nothing here is voiced, so no TTS round is needed.
export const FAREWELL = {
  guideName: HOUSE_ARRIVAL.title,
  hint: 'Ik moet nog even langs mijn beppe.',
  title: 'Naar Beppe',
  body: "Tammo zegt er weinig over, maar hij wil nog één keer langs het huis van zijn beppe, aan de westgrens.",
};

// Spoken lines for the character (phase 2, recorded by the owner in the TTS
// round); subtitles.js carries the Dutch while they are being voiced.
export const HOUSE_LINES = [
  { fries: 'Goed ite, jonge!', nl: 'Eet goed, jongen.' },
  { fries: 'Kom mar yn.', nl: 'Kom maar binnen.' },
  { fries: 'De fûgels binne der al.', nl: 'De vogels zijn er al.' },
];
