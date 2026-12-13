// Een tastbaar aandenken bij een scènestap (golf 3, pakket 29, audit "fun" bevinding 6): de verhaalstappen "ga naar een plek en kijk een scène" gaven
// niets mee. Nu laat een deel van de reisstappen iets achter in je verzameling: een voorwerp voor in de flat, een foto, een recept of een
// contact. Geen geld en geen nieuwe economie (de geldkromme van het verhaal verandert niet); de vlag staat in de verhaalstand van de speler en
// valt dus mee in de save. Alleen bij echt afronden, niet bij overslaan of een migratie (story.js markDone).
//
// Puur: geen DOM, geen wereld. Samen spelen: per speler (#429): een aandenken hoort bij wie de stap speelde; een gast die de stap in zijn eigen
// spel haalt krijgt het in zijn eigen verzameling, er gaat niets over het net. Test: scripts/souvenirs_test.mjs.

export const SOORTEN = Object.freeze({ voorwerp: 'Voorwerp', foto: 'Foto', recept: 'Recept', contact: 'Contact' });

// stap-id -> { soort, naam, regel }. Verzonnen spullen bij bestaande stappen; alleen toevoegen, de vlag staat in saves.
export const SOUVENIRS = Object.freeze({
  'h5-loonwerker': { soort: 'voorwerp', naam: 'Een pet van het loonbedrijf', regel: 'Eelko gaf hem mee bij het hek. Hij past, bijna.' },
  'h5-oogstfeest': { soort: 'foto', naam: 'De bietenkoningin met kroon', regel: 'Iemand maakte een foto voordat de kroon scheef zakte.' },
  'h5d-sleutel': { soort: 'voorwerp', naam: 'Een sleutel van de rode auto', regel: 'Hij hangt nu aan de haak in de flat, naast de deur.' },
  'h6-bord': { soort: 'foto', naam: 'Het bord dat er niet stond', regel: 'Een foto van een lege paal langs de weg. Dat was het hele punt.' },
  'h6-scheids': { soort: 'voorwerp', naam: 'Een gele kaart, nooit gebruikt', regel: 'De scheidsrechter vond dat hij hem ook wel kon houden.' },
  V2: { soort: 'voorwerp', naam: 'Een trainingsshirt met nummer', regel: 'Een tikje te groot, en al een beetje van jou.' },
  'h6d-handschoen': { soort: 'voorwerp', naam: 'De handschoen van Femke', regel: 'Hij ligt op de vensterbank en wacht op de volgende training.' },
  'h6-cafe': { soort: 'recept', naam: 'De borrelplank van café De Wierde', regel: 'Kaas, worst, mosterd. Het recept is vooral: niet te veel nadenken.' },
  N11: { soort: 'voorwerp', naam: 'Een zak uien uit Bedum', regel: 'Je huilt van het afwegen. Ze zijn goed voor een week soep.' },
  D1: { soort: 'foto', naam: 'De laatste bus, door het raam', regel: 'Een foto van een lege weg met twee rode achterlichten.' },
  D2: { soort: 'contact', naam: 'Dries van de bus', regel: 'Een chauffeur met een mening over de centrale. Bellen mag, antwoorden niet verplicht.' },
  'h7-wijziging': { soort: 'voorwerp', naam: 'Een gewijzigde dienstregeling', regel: 'Twee keer doorgestreept. De derde versie hangt in de keuken.' },
  'd7x-wassink': { soort: 'recept', naam: 'Pannenkoeken van mevrouw Wassink', regel: 'Eerst de pan, dan de rest, en nooit zeggen dat het de eerste is.' },
  'd7x-rooster': { soort: 'voorwerp', naam: 'Het nieuwe rooster, met koffievlek', regel: 'De vlek zit precies op dinsdag. Dat klopt wel een beetje.' },
  D3: { soort: 'foto', naam: 'Perron 1 in de ochtend', regel: 'Jochem zwaait, de trein is net weg. Het licht is prachtig.' },
  K2: { soort: 'foto', naam: 'De kade van Zoutkamp om zes uur', regel: 'Mist boven het water. De eerste kotter komt binnen.' },
  Z1: { soort: 'voorwerp', naam: 'Het petje van Wiebe', regel: 'Hij liet het liggen toen hij werd weggebracht. Je bewaart het voor hem.' },
  Z2: { soort: 'foto', naam: 'De Drie Zusters, alle drie', regel: 'Drie boten naast elkaar, drie verschillende kleuren verf.' },
  Z3: { soort: 'voorwerp', naam: 'Een stuk touw uit de sluis', regel: 'Een halve meter, met een knoop die je zelf nog niet kon.' },
  'h8-rubberboot': { soort: 'voorwerp', naam: 'Een zwemvestje, een maat te klein', regel: 'Je droeg het met trots. Het hangt nu te drogen aan de douchekop.' },
  'd8x-touwtje': { soort: 'voorwerp', naam: 'Een knoop die je zelf legt', regel: 'Een stukje touw als bewijs dat het nu wel lukte.' },
});

export const souvenirVoor = (stapId) => SOUVENIRS[stapId] || null;
export const souvenirVlag = (stapId) => 'aandenken:' + stapId;

// De verzameling van een speler uit zijn verhaalvlaggen (een Set of een functie vlag => bool).
export function verzameling(heeft) {
  const check = typeof heeft === 'function' ? heeft : (v) => !!heeft && heeft.has(v);
  const items = Object.entries(SOUVENIRS).filter(([id]) => check(souvenirVlag(id))).map(([id, s]) => ({ id, ...s }));
  return { n: items.length, totaal: Object.keys(SOUVENIRS).length, items };
}
