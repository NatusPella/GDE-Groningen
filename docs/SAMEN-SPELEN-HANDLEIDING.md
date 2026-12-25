# Samen spelen: handleiding voor een groep

> Canonieke regels: [.specs-fire/standards/multiplayer.md](../.specs-fire/standards/multiplayer.md). Dit document beschrijft de kant van de spelers; bij tegenspraak wint de spec.

Voor wie met 4 tot 16 mensen op verschillende computers wil spelen (Windows of macOS, thuis of op kantoor, niet op hetzelfde netwerk). De host kiest hoeveel plekken er zijn; standaard 8.
Je hoeft niets technisch te kunnen. Lukt iets niet, ga dan naar [Als het niet lukt](#als-het-niet-lukt).

## Wat je nodig hebt

- Iedereen **dezelfde versie** van het spel, het liefst de nieuwste. Kijk in het pauzemenu (Esc) bij *Instellingen* welke versie je hebt.
- Internet bij iedereen. Een VPN uit te zetten kan helpen.
- Eén iemand die de sessie opent (de host: die draait de wereld) en de anderen die meedoen. Iedereen speelt lokaal **zijn eigen hoofdrol** (Tammo of Tessa) en houdt zijn eigen geld, verhaal en bezit; de wereld en de klok zijn van de sessie, en tijd, reizen, slapen en pauzeren zijn keuzes van de groep, niet van de host alleen.
- Bij de eerste start vraagt het spel één keer je naam en of je meedoet met andere spelers. Zonder antwoord zoekt het spel geen contact; je kunt het later bij **Instellingen › Samen spelen** aanpassen.

## Stap voor stap

### 1. Allemaal: dezelfde versie

Start het spel. Komt er bij het koppelen "Andere versie", dan hebben jullie niet allemaal dezelfde versie. Installeer allemaal de nieuwste en probeer het opnieuw.

### 2. De host opent de sessie

1. Druk op Esc en kies **Spel › Samen spelen**. De hub opent met drie keuzes: **Meedoen**, **Zelf een sessie openen** of **Besloten spelen**.
2. Kies **Zelf een sessie openen**. Kies eventueel het aantal plekken (4, 8, 12 of 16) en of de sessie in de openbare lijst mag staan. Standaard is de sessie besloten; openbaar maken is een eigen keuze, en het spel waarschuwt daarbij wat er in de lijst komt (naam, aantal spelers, versie en een publieke sleutel van de sessie; nooit je IP-adres of de kamercode).
3. Lees het toestemmingsscherm en kies **Akkoord en verbinden**. Je IP-adres gaat naar je medespelers; er worden openbare servers gebruikt om elkaar te vinden. Wat daarover gaat is versleuteld.
4. Er verschijnt een **kamercode**. Stuur die naar de anderen (bijvoorbeeld in jullie groepsapp). Dezelfde code werkt voor iedereen.
5. Zodra er genoeg spelers bij zijn, kun je **Spel starten**. De wachtkamer laat zien wie er is.

### 3. De anderen doen mee

1. Druk op Esc en kies **Spel › Samen spelen** › **Meedoen**.
2. Kies de sessie uit de openbare lijst, of typ of plak de **kamercode** en kies **Verder**.
3. Lees het toestemmingsscherm en kies **Akkoord en verbinden**.
4. Je komt in de wachtkamer. Wacht tot de host het spel start.
5. Je krijgt een eigen figuur uit de vaste lijst; je rol (Tammo of Tessa) is de hoofdrol uit je eigen spel.

### 4. De Windows-firewall

De eerste keer dat het spel het netwerk gebruikt, kan Windows vragen of "GDE Groningen" het netwerk mag gebruiken. Kies **Toestaan** voor **privé netwerken**. Per ongeluk op Annuleren gedrukt? Zoek in Windows naar *Een app toestaan via Windows Firewall*, zet GDE Groningen aan voor *Privé* en probeer opnieuw. Op een Mac vraagt het systeem om "inkomende verbindingen toe te staan": kies **Sta toe**.

### 5. Tijdens het spelen

- **Wie speelt er mee?** Houd **Tab** ingedrukt voor de lijst met spelers (naam, wat ze doen, verbinding en afstand). In het pauzemenu staat daarvoor **Spelers**, met de roepknoppen *Kom hier*, *Help!* en *Kijk daar* (ook op de toetsen 7, 8 en 9). De lijst staat niet de hele tijd in beeld, zodat de kaart vrij blijft.
- **Meedoen met een opdracht?** Krijg je een kaart "Meedoen met X?" druk dan **J** (ja) of **N** (nee). Zonder antwoord kijk je mee: je loopt vrij rond en krijgt geen deel van die beloning. Waar het verhaal je nodig heeft, zegt de kaart dat en is er geen keuze.
- **Valt iemand weg?** Die speler ziet "Verbinding weg" en kan opnieuw verbinden; de rest speelt door. Valt de host weg, dan neemt een andere speler de wereld over; niemand hoeft een code te typen.
- **Zelf vliegen en varen?** Elke speler mag een vrij voertuig besturen, ook een helikopter of vliegtuig als het vrij staat (#525). Een opdracht-, politie- of busvoertuig blijft van de wereld; de trein bestuur je alleen in je eigen spel. Een voertuig van een andere speler mag je niet zomaar nemen.
- **Stoppen.** Kies in het pauzemenu **Samen spelen** en dan **Spel verlaten** (of, voor de host, **Iedereen stoppen**). Je komt terug waar je was in je eigen spel.
- **Later bijkomen** kan altijd: geef de code, tot het maximum van de sessie.
- **Iemand eruit zetten?** Wie het spel opende kan in de wachtkamer of via **Spelers** iemand verwijderen. Daarna rolt de kamercode: hij krijgt een nieuwe code en de oude werkt niet meer, dus deel de nieuwe code opnieuw met wie nog wil aankomen.

## Als het niet lukt

Kies in de wachtkamer **Verbinding testen** en dan **Test starten**. Na ongeveer tien seconden staat er in gewone taal wat er mis is en wat je kunt doen. De test neemt contact op met dezelfde openbare servers als de kamercode en stuurt niets van jou mee.

| Wat je ziet | Wat het betekent | Wat je kunt doen |
|---|---|---|
| *Andere versie* | Jullie hebben niet dezelfde versie | Installeer allemaal de nieuwste |
| *Er kwam geen enkel antwoord van de testservers* | Geen internet, of een VPN, firewall of werknetwerk blokkeert het | Zet een VPN uit, probeer de hotspot van je telefoon |
| *Servers voor de kamercode: mis* | De kamercode kan niet worden doorgegeven | Probeer later opnieuw |
| *Streng NAT* (Soort thuisnetwerk) | Je router maakt rechtstreeks verbinden moeilijk | Probeer de hotspot van je telefoon, of laat iemand anders de sessie openen |
| *Geen verbinding met de ander na de kamercode* | Meestal een firewall of streng NAT | Controleer de Windows-firewall (hierboven), probeer een andere speler als host |
| *De verbinding lukte niet* op een Mac | macOS houdt het lokale netwerk tegen | Systeeminstellingen > Privacy en beveiliging > Lokaal netwerk: zet het spel aan en start het opnieuw |
| *De sessie zit al vol* | Er zijn al evenveel spelers als het maximum | Eén speler stopt, of de host opent een sessie met meer plekken (tot 16) |
| *Geen kamercode, een verkeerde code* | Typfout of de code is verlopen | Vraag een nieuwe code aan de host; een code verloopt als die stopt |

Blijft het mis? Kies na de test **Foutrapport kopiëren** en plak het in een bericht aan degene die het spel beheert, of kies **Logbestand opslaan** (in de app). Het rapport bevat de versie, wat de test vond en het verloop van de verbinding. Er staan geen IP-adressen of codes in.

### Zonder het spel te starten: de snelle controle

Op een computer met de broncode (of voor wie de beheerder het zo wil): `node scripts/coop/preflight.mjs` test in ongeveer tien seconden internet, de openbare servers, UPnP en een vrije poort en schrijft een rapport. Met `--out=rapport.txt` bewaart het dat.

## Checklist voor vrijdag

Doe dit een uur van tevoren, elk voor zich:

- [ ] Dezelfde versie geïnstalleerd (kijk onderaan het pauzemenu bij de versie).
- [ ] Spel gestart en de oefenronde of een bestaand spel werkt.
- [ ] Internet stabiel; geen VPN aan; liefst een kabel of goed wifi.
- [ ] **Verbinding testen** gedaan en alles op *Goed* of een begrijpelijk *Let op*. Zo niet, los dat nu op.
- [ ] Windows-firewall: Toestaan voor privé netwerken bij de eerste melding.
- [ ] De host: een sessie geopend (bij voorkeur besloten, of bewust openbaar), de kamercode gedeeld.
- [ ] Een groepsapp klaar om codes te delen en te melden als iemand wegvalt.
- [ ] Iemand houdt de spelerslijst in de gaten: wie weg is, ziet het zelf en kan opnieuw verbinden.
- [ ] Een plan B: lukt de kamercode niet, probeer dan een andere speler als host of de hotspot van een telefoon.

## Eerlijk over wat niet getest is

Deze handleiding is geschreven op basis van tests op één computer met meerdere exemplaren van het spel, een nagebootst slecht netwerk (vertraging en pakketverlies) en de echte openbare servers vanaf één internetverbinding. Verbinden tussen veel echte computers op verschillende netwerken, via routers van verschillende merken en met verschillende firewalls, is nog niet op grote schaal geprobeerd. De uitkomst van **Verbinding testen** is een indicatie, geen garantie.
