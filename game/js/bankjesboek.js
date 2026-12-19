// Het bankjesboek (#1641, vergelijk-dagritme-thuis 12): rust leidt ergens heen. Wie op een bankje gaat zitten (sitplay.js, E) leest één
// regel uit het gastenboekje van dat bankje, van een verzonnen voorbijganger zonder naam. Per streek drie regels, in de stad een eigen
// reeks; het bankje houdt zijn regel (de keuze volgt de plek, niet het toeval), dus een volgende keer lees je dezelfde.
// Puur: geen DOM, geen wereld. Canon (punt 19 in docs/CANON-BESLUITEN-13-12.md): geen echte namen, geen leed, altijd zomer, algemeen
// Nederlands. Test: scripts/bankjesboek_test.mjs.
//
// Samen spelen: per speler en lokaal. Wie gaat zitten leest zijn eigen regel in zijn eigen spel (de zit zelf loopt via het zit-event, zie
// sitplay.js); er is niets te synchroniseren, want de regel hangt alleen af van de plek. Valt iemand weg of sluit hij later aan, dan
// verandert er niets.

export const BANKJESREGELS = Object.freeze({
  stad: [
    'In het gastenboek: "Hier zat ik toen de fiets het opgaf. Het bankje deed dat niet."',
    'In het gastenboek: "Drie duiven, één boterham. De duiven wonnen. Eerlijk is eerlijk."',
    'In het gastenboek: "Wie hier gaat zitten, hoeft nergens meer te zijn. Even."',
  ],
  eemsdelta: [
    'In het gastenboek: "De kranen bewegen traag. Net als ik op maandag."',
    'In het gastenboek: "Een schip van achttien meter, en iedereen zwaaide. Ik ook."',
    'In het gastenboek: "Het zout in de wind klopt. Het zit nu ook in mijn brood."',
  ],
  veenkolonien: [
    'In het gastenboek: "De vaart ligt er recht bij. Mijn gedachten zijn dat nooit."',
    'In het gastenboek: "Een tractor, een tractor, een fietser. Het drukste uur van de dag."',
    'In het gastenboek: "Hier zat een boer met een thermoskan. Hij deelde zijn koffie en zijn weerbericht."',
  ],
  oldambt: [
    'In het gastenboek: "Bij de boerderij hier kun je zien hoe ver zes ramen kijken."',
    'In het gastenboek: "De lucht is hier groter dan thuis. Ik heb hem gemeten, met mijn duim."',
    'In het gastenboek: "Een hond bracht me een stok. Daarna liep hij door."',
  ],
  westerkwartier: [
    'In het gastenboek: "Het bos hier is klein, maar het weet wat het doet."',
    'In het gastenboek: "Een zandweg, een bank en een eekhoorn die me beoordeelde."',
    'In het gastenboek: "Ik zocht een pad. Het pad zocht mij een bankje."',
  ],
  hogeland: [
    'In het gastenboek: "De kerk staat hoger dan alles. Ik heb het nagemeten, hij staat op een wierde."',
    'In het gastenboek: "Ik zat een uur. Er kwam niemand langs en dat was precies de bedoeling."',
    'In het gastenboek: "Je kunt hier zien wat het weer morgen doet. Het weer ook."',
  ],
  westerwolde: [
    'In het gastenboek: "De beek zegt niet veel, maar hij zegt het de hele dag."',
    'In het gastenboek: "Een specht, ver weg. Daarna was het nog stiller."',
    'In het gastenboek: "Ik kwam voor een wandeling en bleef voor het bankje."',
  ],
  lauwerskust: [
    'In het gastenboek: "Ganzen in V-vorm. Ze weten het beter dan het navigatiesysteem."',
    'In het gastenboek: "Het riet buigt mee met de wind, en ik met het riet."',
    'In het gastenboek: "De horizon is hier gratis. Ik heb hem lang bekeken."',
  ],
  hunsingo: [
    'In het gastenboek: "Het kerkje stond er al voor mijn overgrootouders, en het ziet er nog steeds tevreden uit."',
    'In het gastenboek: "Ik zag een dag vooruit. Het was weer zomer."',
    'In het gastenboek: "Een bank op een wierde: het hoogste punt van mijn week."',
  ],
});

// Een vaste, eenvoudige hash van het bankje, zodat het bankje altijd zijn eigen regel houdt.
function hash(s) { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }

// De regel van een bankje: streekId (of null in de stad of buiten een streek) en de id van de zitplek.
export function bankjesRegel(streekId, zitId) {
  const reeks = BANKJESREGELS[streekId] || BANKJESREGELS.stad;
  return reeks[hash(String(zitId || '')) % reeks.length];
}
