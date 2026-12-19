// Een frase per streek (#1641, G6): bij de eerste keer dat een streek op je kaart komt zegt het spel één korte regel over de streek, zodat
// de streek naast een naam ook een toon heeft. Puur: geen DOM, geen wereld. De streken zijn die van regioleven.js (STREKEN).
// Canon (docs/CANON-BESLUITEN-13-12.md, punt 18): algemeen Nederlands, verzonnen en rustig, geen Gronings dialect in de frase
// (Gronings alleen met zorg), geen echte personen of merken, altijd zomer. "Grunn" is de naam van de stad, nooit "de Grunn".
//
// Samen spelen: per speler en lokaal. De ontdekking van een streek is van de eigen verkenstand (explorationlive.js); een gast ziet de
// frase bij zijn eigen eerste keer, de gastheer bij de zijne. Er gaat niets over het net. Test: scripts/streekfrasen_test.mjs.

export const STREEKFRASEN = Object.freeze({
  eemsdelta: 'Hier ruikt de wind naar kade en zout, en elk schip groet met één lange toeter.',
  veenkolonien: 'Lange vaarten, rechte wegen en aardappels die precies weten waar ze vandaan komen.',
  oldambt: 'Grote boerderijen en zo veel ruimte dat de lucht er bijna bij de boer hoort.',
  westerkwartier: 'Kleine bossen en een zandweg die altijd net iets verder loopt dan je dacht.',
  hogeland: 'Ver kijken, zacht praten, en de wierde is het hoogste wat je hier ooit nodig hebt.',
  westerwolde: 'Beken, bos en zo veel stilte dat je er vanzelf zachter gaat lopen.',
  lauwerskust: 'Riet, ganzen en een horizon die elke keer een laagje groter blijkt dan je dacht.',
  hunsingo: 'Kerkjes op hun eigen heuvel, en het land is zo plat dat je een dag vooruit kunt kijken.',
});

export const streekFrase = (id) => STREEKFRASEN[id] || '';
