# 0055 - Anonieme paginatelling voor alleen de webversie

- **Status:** besloten
- **Datum:** 2026-11-29
- **Spec:** `.specs-fire/standards/publicatie.md`; constitution 4 in [AGENTS.md](../../../AGENTS.md); uitvoering in `game/js/webcount.js`, opzet voor de eigenaar in [docs/TELLING-29-11.md](../../../docs/TELLING-29-11.md)

## Context

De eigenaar wil weten hoeveel mensen het spel spelen (besluit eigenaar, 29-11). Constitution 4 verbiedt verbindingen naar
externe diensten, behalve de goedgekeurde uitzonderingen. Dit is een nieuwe uitzondering, door de eigenaar zelf gekozen, en
**alleen voor deze vorm**: een anonieme paginatelling van de webversie op GitHub Pages. Niet voor de desktop-app, niet voor
Android, niet voor spelgegevens.

## Besluit

Een pixelverzoek (`https://<CODE>.goatcounter.com/count?p=/&t=GDE%20Groningen`) bij het openen van de webpagina, naar een
GoatCounter-site van de eigenaar.

Wat over de lijn gaat: alleen het pad `/` en de vaste titel. Geen versie, instellingen, save, naam of identifier van ons. Geen
cookies, geen localStorage-id, geen script van derden: het is een plaatje (`Image`) zonder referrer. De dienst ziet technisch
wel het IP-adres op het verbindingsmoment, zoals elke website die je opent; GoatCounter slaat het niet op. Bron (officiële
documentatie, op 29-11 gelezen): https://www.goatcounter.com/help/privacy zegt: "GoatCounter doesn't store IP addresses, the full
User-Agent header, or any tracker ID" (ook: cookies alleen voor de login van de accounthouder). De pixel-methode staat
beschreven op https://www.goatcounter.com/help/pixel (een GET op `/count`, zonder JavaScript of cookies; een pixel kan
referrer en schermgrootte niet meesturen, en dat doen wij ook niet).

Wanneer er geteld wordt (alle voorwaarden tegelijk, puur beslist in `decideWebCount`):

- de webbouw op een host die eindigt op `.github.io`; niet op localhost, `127.0.0.1`, `::1`, `*.localhost` of `file://`;
- niet in Electron en niet in Android (Capacitor);
- de tellercode is niet leeg: de Pages-bouw vult hem uit de GitHub-variabele `GDE_COUNTER_CODE` (leeg = niets, de standaard);
- niet bij Do-Not-Track (`navigator.doNotTrack` is `1` of `yes`) of Global Privacy Control (`navigator.globalPrivacyControl`);
- de schakelaar "Anoniem bezoek tellen (webversie)" in Instellingen, Spelregels, staat aan (standaard aan, veld `webTelling` in `gde-settings`);
  de pixel gaat pas weg nadat de instellingen geladen zijn;
- één keer per sessie: een vlag in `sessionStorage` (`gde-webtelling-verstuurd`, waarde `1`, geen id), en hoogstens één keer per paginalading als
  opslag geblokkeerd is. Niet bij elke scène.

Het adres staat niet als vaste URL in de bundel: de host wordt uit de config samengesteld. De tellercode komt als
`window.__gteWeb.counter` uit `web/build.mjs` (placeholder `__GDE_COUNTER__` in `web/web.js`); de desktop-app heeft die sleutel niet.

## Afgewezen

- **Telling van de desktop-app:** buiten de afspraak; de eigenaar wil dit niet en de app praat al bijna nergens mee. Een telling daar zou het "geen netwerk"-verhaal van Alleen spelen breken.
- **Een start-ping met identifier** (uniek id per installatie, versie, platform): geeft betere cijfers (unieke spelers, retentie) maar is een identifier van de speler; dat is precies wat constitution 4 en 10 uitsluiten.
- **Google Analytics of andere diensten met cookies of scripts van derden:** cookies, een extern script en profilering; toestemmingsbanner nodig. Afgewezen op privacy en op de offline-controle van de bouw.
- **Een eigen server:** de repo en het spel zijn statisch; een server betekent hosting, beheer, logs met IP-adressen en een eigen verwerkersplicht. Meer risico dan een dienst die per ontwerp niets bewaart.
- **Geen telling:** blijft de standaard zolang de eigenaar geen code instelt (`GDE_COUNTER_CODE` leeg); de eigenaar koos zelf voor wel tellen.
- **GoatCounter-script (`count.js`):** laadt code van een derde; de pixel doet voor een paginalading hetzelfde en is minimaal.

## Gevolgen

- Constitution 4 krijgt één zin die deze uitzondering noemt (eigenaar, 29-11, ADR 0055).
- `scripts/release/rules_audit.mjs` kent het bestand `game/js/webcount.js` als goedgekeurd (`NETWERK_GOEDGEKEURD`, met reden); een andere nieuwe verbinding blijft blokkerend.
- De bouw-controle op externe load-time-URL's blijft ongewijzigd: het adres wordt pas bij het uitvoeren samengesteld en staat niet achter `src=`, `href=` of `from`.
- De eigenaar maakt zelf het GoatCounter-account (met e-mailadres bij GoatCounter) en zet de variabele; zie docs/TELLING-29-11.md. Zonder die stap gebeurt er niets.
- GoatCounter telt grof (geen unieke identiteit): het cijfer is "paginaladingen", niet "spelers". Ook mensen zonder script of met een blokkeerlijst vallen weg.
- Samen spelen: de telling staat los van sessies; elke bezoeker beslist lokaal en niemand ziet of de ander telt.
