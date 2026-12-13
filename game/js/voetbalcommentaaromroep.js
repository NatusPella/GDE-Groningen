// De omroep en de humorronde van het voetbalcommentaar (#1179, 13-12): de verzonnen omroep Terpzender Sport en extra droge regels voor Hilbrand (h, verslaggever) en Roelie (r, kleurcommentator).
// De regels komen bij bestaande soorten (voetbalcommentaardata.js voegt ze erbij, dezelfde zakken, hetzelfde geheugen, dezelfde tests). Een regel zonder accolade is vast en kan ingesproken
// worden (stem `Hilbrand|tekst` of `Roelie|tekst`); een regel met {speler}, {team}, {ander} of {stand} blijft ondertitel. Alleen Nederlands, verzonnen omroep, geen echte merken, clubs of personen,
// altijd zomer en nooit getoond leed (constitutie 2, 3 en 6). De humor is droog en nooit gemeen; elke regel hoogstens 22 woorden.
export const OMROEP = { naam: 'Terpzender Sport', slogan: 'Terpzender Sport: vanaf de zijlijn, met de voeten in het gras.' };

export const COMMENTAAR_OMROEP = {
  start: {
    h: ['Hier is Terpzender Sport, live vanuit het groen, met mij Hilbrand en naast mij Roelie.', 'U kijkt naar Terpzender Sport: voetbal met de zon op de rug en de thermosfles binnen handbereik.', 'Terpzender Sport zendt uit, en deze keer zonder storing. Dat is een wedstrijd op zich.'],
    r: ['Terpzender Sport belooft altijd goed beeld. Dat hebben ze bij het dorpsteam ook beloofd, en toen ging het net.', 'Mijn microfoon werkt. Dat is meer dan ik van de keeper kan zeggen.', 'Ik heb koffie, een stoel en een mening. Kan niet misgaan.'],
  },
  tweedeHelft: {
    h: ['Terpzender Sport is er weer bij voor de tweede helft. De koffie is bijgevuld.', 'Een nieuwe helft, een nieuw begin. En dezelfde stoel voor Roelie.'],
    r: ['In de rust heb ik mijn mening bijgewerkt. Hij is nu net zo goed als de vorige.', 'Tweede helft: dan zie je wie in de kleedkamer heeft opgelet.'],
  },
  rust: {
    h: ['Rust bij Terpzender Sport. Zo meteen de herhalingen, als de techniek ze kan vinden.', 'Even adem halen, ook voor ons. Zo terug op Terpzender Sport.'],
    r: ['In de rust gaat de thee rond. Bij het dorpsteam was het soep, en niemand durfde te vragen waarvan.', 'Ik gebruik de pauze om van gedachten te veranderen. Het duurt nooit lang.'],
  },
  eindWinst: {
    h: ['Dat was het, een heerlijke middag. Terpzender Sport sluit af met een glimlach.', 'Winst! Dank voor het kijken naar Terpzender Sport, en geniet van de zomeravond.'],
    r: ['Een overwinning smaakt altijd beter dan de borrelnootjes van de omroep. En die zijn goed.', 'Ik had het van tevoren al gezegd. Niemand heeft het gehoord, maar ik had het gezegd.'],
  },
  eindVerlies: {
    h: ['Een nederlaag, maar de zomer blijft. Tot de volgende keer op Terpzender Sport.', 'Niet de uitslag waar we op hoopten. Morgen is er weer een wedstrijd.'],
    r: ['Verliezen hoort erbij. Vooral bij wie het vaak oefent.', 'Het gras kan er niets aan doen. De bal ook niet. Zoek de schuld bij de wind.'],
  },
  eindGelijk: {
    h: ['Gelijkspel. Iedereen krijgt wat punten, niemand krijgt de bus voor zich alleen.', 'Een verdeelde buit. Terpzender Sport bedankt u voor uw aandacht.'],
    r: ['Een gelijkspel is een compromis met schoenen aan.', 'Bij het dorpsteam noemden we dat een eerlijke uitslag. Meestal zeiden we dat als we verloren hadden moeten staan.'],
  },
  manOfTheMatch: {
    h: ['Terpzender Sport kiest vandaag {speler} als de man van de match.', 'De beker van Terpzender Sport gaat naar {speler}. Hij mag hem een dag houden.'],
    r: ['Ik had hem uitgekozen vóór de aftrap. Dat kan ik alleen niet bewijzen.', 'Een beker voor {speler}: die is bij de omroep altijd net iets kleiner dan op de foto.'],
  },
  geel: {
    h: ['Geel. De scheidsrechter heeft zijn kaartje weer gevonden.', 'Het gele kaartje komt tevoorschijn, en met zoveel gevoel voor drama.'],
    r: ['Een geel kaartje is een ansichtkaart van de scheidsrechter. Met een opmerking erbij.', 'Dat was nodig. Of niet. Maar de scheidsrechter vond van wel.'],
  },
  rood: {
    h: ['Rood. Een lange wandeling terug naar de kleedkamer, door de zomerzon.', 'De scheidsrechter wijst naar de kant. Een man minder, en ineens is de bank interessant.'],
    r: ['Van de kleedkamer naar het veld is kort. Andersom lijkt het altijd een stuk verder.', 'Dat was een duidelijk geval. Zelfs ik kan niet iets bedenken om het mooier te maken.'],
  },
  blessure: {
    h: ['Er ligt iemand even bij te komen. De verzorger komt eraan met de spons.', 'Een speler blijft zitten. Even de tijd om weer op adem te komen.'],
    r: ['De spons doet wonderen. Of het ligt aan het zonnetje, dat weet je nooit.', 'Even liggen is ook een manier om de wedstrijd rustiger te maken.'],
  },
  wissel: {
    h: ['Een wissel. De bank wordt even iets leger en de zijlijn iets drukker.', 'Er staat iemand klaar om in te vallen. Hij heeft zijn warming-up al drie keer gedaan.'],
    r: ['Een goede wissel is als een goede paraplu: hij helpt, maar je weet het pas als het regent.', 'Wie op de bank begint, kent het veld het best. Vanaf de zijkant.'],
  },
  kans: {
    h: ['Wat een kans! En de bal wil nog net niet.', 'Dat had zomaar kunnen! De bal weet het zelf ook niet.'],
    r: ['Een kans is een belofte van de bal. Die houdt zich niet altijd aan afspraken.', 'Vroeger noemden we dat een uitnodiging. Je moest hem alleen aannemen.'],
  },
  hoek: {
    h: ['Hoekschop. Iedereen loopt naar voren, ook de man met de fluit.'],
    r: ['Bij een hoekschop zie je wie een goede plek weet. Meestal zijn dat de grootste jongens.'],
  },
  vulling: {
    h: ['Terpzender Sport brengt u ook de volgende wedstrijden, als de stroom het toelaat.', 'Er staat een briesje op het veld. Het is een goed briesje.'],
    r: ['Ik heb de wedstrijd bijgehouden op een bierviltje. Het is nu vol.', 'Terpzender Sport heeft een nieuwe camera. Hij draait nog net niet de goede kant op.'],
  },
  spanning: {
    h: ['Het wordt spannend, en Terpzender Sport zit op het puntje van de stoel.', 'Nog even en dan weten we het. Of nog even en dan weten we het weer niet.'],
    r: ['Spanning is de naam voor de stilte voor een doelpunt. Of voor een misser.', 'Ik zou nu niets durven zeggen. Dus ik zeg het zachtjes.'],
  },
  laatsteMinuut: {
    h: ['De laatste minuten bij Terpzender Sport. Alles of niets nu.', 'De klok tikt, de zon zakt en de spelers hebben nog één keer tien meter in zich.'],
    r: ['In de laatste minuut wordt iedereen filosoof. Of keeper.', 'Dit is waar het verschil zit tussen dorpsvoetbal en de rest: bij ons duurde het langer.'],
  },
};
