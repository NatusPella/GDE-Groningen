# Anonieme paginatelling van de webversie (29-11, ADR 0055)

Besluit van de eigenaar (29-11): bijhouden hoeveel mensen de webversie openen, zonder cookies, zonder account en zonder dat wij een IP-adres opslaan.
Zie [ADR 0055](../.specs-fire/standards/adr/0055-anonieme-paginatelling-webversie.md) voor de afweging en de afgewezen alternatieven.

## Wat wordt geteld, wat niet

- **Geteld:** dat de pagina is geopend. Eén pixelverzoek per sessie naar `https://<CODE>.goatcounter.com/count?p=/web&t=GDE%20Groningen`. Het pad is het kanaal (zie "Routes").
- **Niet:** versie, instellingen, save, naam, kleur, wat je speelt, hoe lang, welke scène. Geen cookies, geen id in localStorage, geen script van een derde, geen referrer.
- **Apptelling (3-12, [ADR 0059](../.specs-fire/standards/adr/0059-anonieme-apptelling.md)):** de gedownloade app (desktop, Android) stuurt één pixel per start met een kanaalpad (`/desktop/windows`, `/desktop/macos`, `/desktop/linux` of `/android`), via dezelfde GoatCounter-site (`natuspella`), met dezelfde schakelaar. Niet in dev, trailer of de testruns.
- **Nooit geteld in de webtelling:** de desktop-app, Android, localhost, `file://`, bezoekers met Do-Not-Track of Global Privacy Control, en wie de schakelaar uitzet.
- **De dienst:** GoatCounter ziet het IP-adres op het verbindingsmoment, zoals elke website, en slaat het volgens de eigen documentatie niet op (https://www.goatcounter.com/help/privacy). Het cijfer is "paginaladingen", niet "unieke spelers".

## Routes: via welk kanaal wordt er gespeeld

Alleen het pad verandert per kanaal; de titel blijft `GDE Groningen`. Geen versie, geen id, geen cookies, geen extra velden of querygegevens (de tests `webcount_test` en `appcount_test` leggen dat vast).

| Pad in GoatCounter | Kanaal | Hoe het kanaal bepaald wordt |
|---|---|---|
| `/web` | webversie op GitHub Pages | de webbouw (`webcount.js`, alleen op `*.github.io`) |
| `/desktop/windows` | Windows-app | `process.platform === 'win32'` in het main-proces |
| `/desktop/macos` | macOS-app | `process.platform === 'darwin'` |
| `/desktop/linux` | Linux-app | `process.platform === 'linux'` |
| `/android` | Android-app | Capacitor-detectie in `appcount.js` |
| `/` | oude webbouw (voor 0.77) | alleen zichtbaar in oude cijfers; nieuwe bouwen sturen `/web` |
| `/desktop` | oude desktop-app (voor 0.77) | idem; tel bij `/desktop*` alles op voor het totaal van de app |

Steam: er is geen apart pad. `release.sh --steam` kopieert dezelfde Windows-bouw naar `steam/content/` en de bouw zelf markeert niets; een Steam-start telt dus als `/desktop/windows`. Een eigen pad zou een stagevlag in de bouw vragen (nieuwe, bewust apart te beslissen stap).

Bekijken: in GoatCounter, Pagina's, kolom Paden (de lijst met paden); filter op `/desktop` om alle desktopkanalen samen te zien. Een onbekend besturingssysteem (bijvoorbeeld FreeBSD) telt niet.

## Uitzetten (speler)

Instellingen, tabblad Spelregels, onder Privacy: "Anoniem tellen". Standaard aan. Een bewaarde keuze staat in `gde-settings` (`webTelling`).

## Stappen voor de eigenaar

Zonder deze stappen gebeurt er niets: de standaard is geen code, dus geen telling.

1. Maak zelf een account aan op https://www.goatcounter.com (gratis voor niet-commercieel gebruik; wachtwoord en e-mailadres voer je zelf in). Kies een site-code, bijvoorbeeld `gde-groningen`. Alleen kleine letters, cijfers en streepjes, 3 tot 32 tekens. De teller komt dan op `https://gde-groningen.goatcounter.com`.
2. Zet de code in GitHub: de repo, Settings, Secrets and variables, Actions, tabblad Variables, New repository variable: naam `GDE_COUNTER_CODE`, waarde de code (alleen de code, niet het hele adres). Het is een variabele, geen geheim: de code staat toch in de gebouwde pagina.
3. Deploy de Pages-versie opnieuw (`gh workflow run pages-deploy.yml -f ref=main`). De bouw leest de variabele; een ongeldige waarde wordt stil genegeerd (geen telling).
4. Bekijk de teller op `https://<CODE>.goatcounter.com`. De eerste bezoeken verschijnen binnen een paar minuten.
5. Stoppen: maak de variabele leeg (of verwijder hem) en deploy opnieuw. Alle oude bezoekers houden de oude bouw tot dan; wie de schakelaar uit had, werd nooit geteld.

De lokale webzip (`desktop/release.sh --web`, ook `npm run release -- ... --web`) zet `GDE_COUNTER_CODE` standaard op `natuspella`, dezelfde code als de Pages-variabele, zodat die bouw net zo telt (alleen op een host die eindigt op `.github.io`, zie hierboven). Uitzetten voor één bouw: geef een lege waarde mee (`GDE_COUNTER_CODE= npm run release -- patch --web`). De desktop-app en Android tellen al via de apptelling; hun workflows bouwen geen webzip. `scripts/release_workflow_test.mjs` bewaakt de standaardwaarde.

Lokaal proberen kan zonder echte dienst: `GDE_COUNTER_CODE=gde-test node web/build.mjs` en dan telt de bouw alleen op een host die eindigt op `.github.io`; op localhost gaat niets weg.

## Samen spelen

Geen onderdeel van een sessie: een bezoeker telt lokaal, in zijn eigen browser, vóór en onafhankelijk van Samen spelen. Gasten en host zien niets van elkaars telling; er is geen beloning of voortgang; bij wegvallen of later aansluiten verandert er niets.

## Controle

`node scripts/webcount_test.mjs` (de beslislogica, de URL, de uitvoerder en oude instellingen) en `node scripts/webcount_netwerk_proef.mjs` (headless Chrome tegen een lokale nep-host: zonder code niets, met nepcode precies één verzoek).
