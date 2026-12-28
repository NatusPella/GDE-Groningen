// Regenerates banter.json (lines per activity and moment) and text/activities.banter.nl.json from the
// JavaScript game: node godot/data-src/activities/banter.mjs
import { writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const js = (m) => import(new URL(`../../../game/js/${m}.js`, here));
const [a, b, c, { ACTIVITEIT_SFEER }] = await Promise.all(
  ['minigamelines', 'minigamelines2', 'minigamelines3', 'activiteitensfeer'].map(js),
);

const sets = {
  discgolf: a.DISC_LINES,
  pitchputt: a.PUTT_LINES,
  skate: a.SKATE_LINES,
  race: a.KART_LINES,
  penalty: a.PENALTY_LINES,
  swim: b.POOL_LINES,
  climb: b.CLIMB_LINES,
  ski: b.SKI_LINES,
  carillon: c.CARILLON_LINES,
  pancake: c.PANNENKOEK_LINES,
  fishing: c.HENGEL_LINES,
  walk: c.WANDEL_LINES,
  discext: c.DISCEXT_LINES,
};
const { CARBID_LINES } = await js('funlines');
// two farmers: the speaker is part of the line, the set itself has no name
const carbid = { who: '' };
for (const [who, moments] of Object.entries(CARBID_LINES))
  for (const [moment, list] of Object.entries(moments))
    if (Array.isArray(list)) {
      carbid[moment] ??= [];
      carbid[moment].push(...list.map((t) => `${who}: ${t}`));
    }
sets.carbid = carbid;
// games that had no face of their own yet (issue 1621)
Object.assign(sets, {
  bridges: {
    who: 'Brugwachter',
    start: [
      'Elf bruggen, en ze hangen allemaal laag. Bukken is gratis.',
      'Jelle zegt dat hij wint. Jelle zegt ook dat hij kan zwemmen.',
    ],
    endGood: ['Onder elf bruggen door, en je pet heb je nog. Netjes.'],
    endPoor: ['Brug zes groet je terug. Van heel dichtbij.'],
  },
  bumper: {
    who: 'Botsautobaas',
    start: ['Muntje erin, gordel om, vriendschappen opzij.', 'Ronde begint. Sorry zeggen mag, hoeft niet.'],
    endGood: ['Zoveel tikken uitgedeeld. Je moeder zou trots zijn, een beetje.'],
    endPoor: ['Je hebt vooral heel beleefd stilgestaan.'],
  },
  drift: {
    who: 'Marshal Bolhuis',
    start: ['Dwars is goed. Achterstevoren is te goed.', 'Banden warm? Mooi, de buren zijn al wakker.'],
    endGood: ['Daar hangt nog rook in de vorm van een krul. Die laat ik hangen.'],
    endPoor: ['Keurig rechtdoor gereden. Dat mag ook, ergens anders.'],
  },
  drill: {
    who: 'Trainer Boomsma',
    start: [
      'Pionnen staan klaar. Ze bewegen niet, dat is in jouw voordeel.',
      'Klok loopt. Ik doe net of ik niet kijk.',
    ],
    endGood: ['Geen pion omver. Ik ga ze toch natellen.'],
    endPoor: ['De pionnen hebben gewonnen. Ze vieren het liggend.'],
  },
  dive: {
    who: 'Schipper Mulder',
    start: ['Adem in, niet allemaal tegelijk uit.', 'Wat je beneden vindt is van jou, behalve de winkelwagen.'],
    endGood: ['Boven water, en met iets in je handen dat geen wier is.'],
    endPoor: ['Veel bubbels mee teruggebracht. Die zijn niks waard, maar mooi.'],
  },
  fierljep: {
    who: 'Sprongmeester Haaima',
    start: ['Stok vast, niet nadenken, wel vasthouden.', 'De sloot is warm vandaag. Dat is geen uitnodiging.'],
    endGood: ['Droog aan de overkant. Dat zie ik hier te weinig.'],
    endPoor: ['Je zat er middenin. De kikkers hebben gestemd: een zeven.'],
  },
  fjord: {
    who: 'Frituurbaas Ria',
    start: ['Vet is heet, klant is ongeduldig. Gewone dag.', 'Bakjes staan klaar. Niet zelf opeten, ik tel ze.'],
    endGood: ['Alle klanten weg met een vol bakje. En een vette glimlach.'],
    endPoor: ['Er loopt nog iemand te wachten sinds het begin. Hij woont hier nu.'],
  },
  football: {
    who: 'Scheids Wubbels',
    start: ['Bal in het midden, praatjes aan de kant.', 'Netjes spelen. Of in ieder geval als ik kijk.'],
    endGood: ['Dat was voetbal. Ik zeg dat niet elke zaterdag.'],
    endPoor: ['De bal heeft zich meer verplaatst dan jij.'],
  },
  herd: {
    who: 'Boer Hindriks',
    start: ['Schapen voor, hek achter. Niet andersom.', 'Die met de zwarte neus is de baas. Niet in de ogen kijken.'],
    endGood: ['Allemaal binnen. Zelfs de baas, en die komt voor niemand.'],
    endPoor: ['Ze zijn nu overal. Sommige staan in de rij bij de bakker.'],
  },
  lesson: {
    who: 'Meester Oosterhof',
    start: [
      'Spiegel, spiegel, schouder. In die volgorde, niet alle drie tegelijk.',
      'Ik heb een rempedaal aan mijn kant. Laat me het niet gebruiken.',
    ],
    endGood: ['Geslaagd gereden. Ik hoefde niet één keer te zuchten.'],
    endPoor: ['We doen het nog eens. Mijn voet moet even bijkomen.'],
  },
  midget: {
    who: 'Baanbeheerder Sien',
    start: ['Balletje op het matje. De molen wacht niet.', 'Niet harder dan de molen aankan. Hij is oud.'],
    endGood: ['Zo weinig slagen. Ik ga de baan moeilijker zetten.'],
    endPoor: ['Je balletje heeft meer van de baan gezien dan ik.'],
  },
  padel: {
    who: 'Coach Rachid',
    start: ['Muur telt mee. Die speelt niet voor jou, hij speelt voor iedereen.', 'Racket hoog, ego laag.'],
    endGood: ['Die muur snapte er niks van. Mooi zo.'],
    endPoor: ['De muur heeft gewonnen. Die wint vaak.'],
  },
  range: {
    who: 'Instructeur Vos',
    start: [
      'Eerst richten, dan pas trots zijn.',
      'Kermisgeweer, dus hij trekt naar links. Of naar rechts. Ligt aan de dag.',
    ],
    endGood: ['In de roos. Kies maar een knuffel, niet de grote.'],
    endPoor: ['De schietschijf vraagt of je wel begonnen bent.'],
  },
  regatta: {
    who: 'Wedstrijdleider Aukje',
    start: ['Wind uit het westen, meningen uit alle hoeken.', 'Niet de boei raken. Hij heeft het al moeilijk.'],
    endGood: ['Over de lijn met droge sokken. Kampioenswerk.'],
    endPoor: ['Je bent als laatste binnen, maar wel met het mooiste rondje.'],
  },
  wheel: {
    who: 'Radbeheerder Kees',
    start: ['Draaien maar. Duwen tegen het rad is valsspelen met je heup.', 'Het rad weet niks. Ik ook niet.'],
    endGood: ['Kijk nou, het rad mag je.'],
    endPoor: ['Het rad heeft even niet aan je gedacht.'],
  },
  sjoel: {
    who: 'Kastelein Hillie',
    start: [
      'Dertig stenen, vier poortjes en één bak vol goede bedoelingen.',
      'Niet leunen op de bak. Hij wiebelt al sinds de opening.',
    ],
    endGood: ['Vier vakken netjes vol. Daar krijg je hier respect voor, en een bitterbal.'],
    endPoor: ['Veel stenen net niet. Ze liggen wel gezellig bij elkaar.'],
  },
});
const texts = {},
  counts = {};
for (const [set, lines] of Object.entries(sets)) {
  if (lines.who) texts[`activities.banter.${set}.who`] = lines.who;
  counts[set] = {};
  for (const [moment, list] of Object.entries(lines)) {
    if (!Array.isArray(list)) continue;
    counts[set][moment] = list.length;
    list.forEach((t, i) => {
      texts[`activities.banter.${set}.${moment}.${i}`] = t;
    });
  }
}
for (const [id, s] of Object.entries(ACTIVITEIT_SFEER)) {
  texts[`activities.sfeer.${id}`] = s.naam;
  s.toon.forEach((t, i) => {
    texts[`activities.sfeer.${id}.${i}`] = t;
  });
}
writeFileSync(new URL('banter.json', here), JSON.stringify(counts) + '\n');
writeFileSync(new URL('../../text/activities.banter.nl.json', here), JSON.stringify(texts, null, 2) + '\n');
console.log(
  Object.values(counts)
    .flatMap((s) => Object.values(s))
    .reduce((x, y) => x + y, 0),
  'lines,',
  Object.keys(ACTIVITEIT_SFEER).length,
  'moods',
);
