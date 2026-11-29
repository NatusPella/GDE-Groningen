# Nieuwe luchtverkeersleiding-regels voor stem (29-11): de toren en de verkeersinformatie

Door de bouw genoteerd, niet ingesproken: er is geen audio gegenereerd. De regels staan in `game/js/atcdata.js`; de planner is `game/js/atcflow.js`, de koppeling met het spel `game/js/atc.js`, de test `scripts/atc_test.mjs`. Zonder opname toont het spel de regel als ondertitel met een korte radiopiep: nooit stilte of een fout.

**Invoer voor de coördinator:** `scripts/tts_atc_nieuw_29_11.json` (zelfde vorm als `scripts/tts_radio_nieuw_29_11.json`: file, speaker, cast, text, tag, voice, who, lang, style; plus `id` en `prio`). De bank zoekt een regel op `speaker|text`: neem de regel op onder precies de spreker en de tekst hieronder. Pas de tekst NIET aan na de opname. Taal: standaard Nederlands (`lang: nl`), geen Gronings; de stijlregel vraagt om een lichte radioklank (geen aparte ruisbestanden: het spel legt geen filter over deze regels).

Opnemen doet de coördinator met `node scripts/tts_opnameronde.mjs`. Regenereren van deze lijst: `node scripts/atc_tts_list.mjs`.

## Stemmen (voorstel, nog geen opname)

| Spreker | Voorgestelde stem | Rol | Opmerking |
|---|---|---|---|
| Verkeersleider Wessel | Charon | Groningen Toren (Eelde), het UMCG-dek, ballonjacht | rustig, droog, mannelijk; Charon wordt al door andere rollen gebruikt, onderscheid door de radiostijl |
| Verkeersleidster Marit | Sulafat | Groningen Informatie (onderweg), de grasstrips, Lauwersoog, Eemshaven, de ballon | warm en helder, vrouwelijk; Sulafat wordt al gedeeld |

Totaal: 156 regels, geschat 15 minuten audio (5.8 s gemiddeld; schatting 2,4 woorden per seconde). Prioriteit 1: de noodmeldingen (te laag, overtrek, te snel, onweer), prioriteit 2: de rest.

## Regels

| Id | Spreker | Tekst | Toon | Duur (s) | Prio |
|---|---|---|---|---|---|
| atc_eelde_klaar_1 | Verkeersleider Wessel | Groningen Toren, hallo Kist Kees. Motor goed gehoord. Meld je als je klaar bent voor vertrek. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 7.2 | 2 |
| atc_eelde_klaar_2 | Verkeersleider Wessel | Kist Kees, Groningen Toren. Wind nul-twee-nul, vijf knopen. Neem de tijd, het gras groeit niet harder. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 7.2 | 2 |
| atc_eelde_klaar_3 | Verkeersleider Wessel | Hallo Kist Kees, dit is Groningen Toren. Alles rustig, geen ander verkeer. Jij mag als eerste. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 7.2 | 2 |
| atc_eelde_klaar_4 | Verkeersleider Wessel | Kist Kees, Groningen Toren. Rij rustig naar de baan en houd de neus recht. Koffie staat klaar bij terugkomst. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 8.4 | 2 |
| atc_eelde_klaar_5 | Verkeersleider Wessel | Groningen Toren voor Kist Kees: ik zie je staan. Luchtruim vrij, de zon schijnt. Zeg het maar. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 7.6 | 2 |
| atc_eelde_vrij_1 | Verkeersleider Wessel | Kist Kees, wind drie-vijf-nul, zes knopen. Baan twee-drie, vrij voor opstijgen. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.1 | 2 |
| atc_eelde_vrij_2 | Verkeersleider Wessel | Kist Kees, baan nul-vijf, wind uit het oosten, vrij voor opstijgen. Geef gas en trek rustig. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 7.2 | 2 |
| atc_eelde_vrij_3 | Verkeersleider Wessel | Groningen Toren: baan vrij, geen verkeer. Kist Kees, vrij voor opstijgen. Veel plezier. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.9 | 2 |
| atc_eelde_vrij_4 | Verkeersleider Wessel | Kist Kees, de baan is helemaal van jou. Vrij voor opstijgen, wind zwak en veranderlijk. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.8 | 2 |
| atc_eelde_vrij_5 | Verkeersleider Wessel | Kist Kees, vrij voor opstijgen. Let op de koeien langs de baan: zij hebben voorrang. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.8 | 2 |
| atc_eelde_opstijgen_1 | Verkeersleider Wessel | Kist Kees, ik zie je los van de grond. Houd koers en klim naar duizend voet. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 7.2 | 2 |
| atc_eelde_opstijgen_2 | Verkeersleider Wessel | Mooie start, Kist Kees. Klim naar duizend voet en houd de neus rustig omhoog. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.3 | 2 |
| atc_eelde_opstijgen_3 | Verkeersleider Wessel | Kist Kees, in de lucht. Houd koers en klim naar duizend voet. Eelde wordt al kleiner. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 7.2 | 2 |
| atc_eelde_opstijgen_4 | Verkeersleider Wessel | Kist Kees verlaat de baan. Geen verkeer, klim vrij naar duizend voet. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.5 | 2 |
| atc_eelde_opstijgen_5 | Verkeersleider Wessel | Goed zo, Kist Kees. Even klimmen en dan lekker rondkijken. Groningen ligt aan je voeten. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.8 | 2 |
| atc_eelde_naderen_1 | Verkeersleider Wessel | Kist Kees, Groningen Toren. Je nadert Eelde. Baan twee-drie is in gebruik, meld je op het zijwindbeen. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 7.6 | 2 |
| atc_eelde_naderen_2 | Verkeersleider Wessel | Kist Kees, welkom bij Eelde. Zakken naar vijfhonderd voet, wind drie-vijf-nul, vijf knopen. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.9 | 2 |
| atc_eelde_naderen_3 | Verkeersleider Wessel | Groningen Toren voor Kist Kees: ik zie je komen. Zak rustig en lijn uit op de baan. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 7.6 | 2 |
| atc_eelde_naderen_4 | Verkeersleider Wessel | Kist Kees, het luchtruim is vrij. Je mag recht aanvliegen, geen ander verkeer. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.9 | 2 |
| atc_eelde_landing_1 | Verkeersleider Wessel | Kist Kees, baan vrij voor landing. Gas terug en zakken. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 4.7 | 2 |
| atc_eelde_landing_2 | Verkeersleider Wessel | Kist Kees, vrij voor landing op baan twee-drie, wind zes knopen. Rustig met de neus. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.8 | 2 |
| atc_eelde_landing_3 | Verkeersleider Wessel | Baan vrij, Kist Kees. Lijn uit, snelheid eraf, wielen naar de baan. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.5 | 2 |
| atc_eelde_landing_4 | Verkeersleider Wessel | Kist Kees, landing vrij. Zachtjes, de baan is niet van rubber. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.1 | 2 |
| atc_eelde_landing_5 | Verkeersleider Wessel | Vrij voor landing, Kist Kees. Houd de lijn en neem de tijd. Ik kijk mee. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.8 | 2 |
| atc_eelde_afronden_1 | Verkeersleider Wessel | Gas terug, Kist Kees. Neus iets op. Rustig. Rustig. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 4.3 | 2 |
| atc_eelde_afronden_2 | Verkeersleider Wessel | Trek hem recht en laat hem zakken. Nu het gas helemaal terug. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.5 | 2 |
| atc_eelde_afronden_3 | Verkeersleider Wessel | Kist Kees, bijna. Neus op, gas dicht, en laat de baan het werk doen. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.3 | 2 |
| atc_eelde_geland_1 | Verkeersleider Wessel | Welkom terug, Kist Kees. Verlaat de baan links en rij naar het platform. | droog, met een knipoog, als een verkeersleider op de radio | 5.9 | 2 |
| atc_eelde_geland_2 | Verkeersleider Wessel | Mooie landing, Kist Kees. Verlaat de baan links, de koffie staat klaar. | droog, met een knipoog, als een verkeersleider op de radio | 5.5 | 2 |
| atc_eelde_geland_3 | Verkeersleider Wessel | Kist Kees, goed geland. Baan links verlaten, en nog een mooie dag in Groningen. | droog, met een knipoog, als een verkeersleider op de radio | 6.3 | 2 |
| atc_eelde_geland_4 | Verkeersleider Wessel | Groningen Toren: geland. Dat zag er netjes uit. Rij naar het platform, tot de volgende keer. | droog, met een knipoog, als een verkeersleider op de radio | 7.2 | 2 |
| atc_eelde_geland_5 | Verkeersleider Wessel | Kist Kees, op de grond. Wielen heel, vleugels heel, piloot hopelijk ook. Verlaat de baan links. | droog, met een knipoog, als een verkeersleider op de radio | 7.2 | 2 |
| atc_eelde_heli_klaar_1 | Verkeersleider Wessel | Heli bij Groningen Toren, ik hoor de rotor. Je staat op het pad bij Eelde. Meld je als je omhoog wilt. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 9.3 | 2 |
| atc_eelde_heli_klaar_2 | Verkeersleider Wessel | Groningen Toren aan de heli op het platform: luchtruim vrij, wind rustig. Vertrek vrij wanneer je wilt. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 7.6 | 2 |
| atc_eelde_heli_klaar_3 | Verkeersleider Wessel | Heli, Groningen Toren. Vertrek vanaf het platform toegestaan. Houd de neus naar het noorden. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.3 | 2 |
| atc_eelde_heli_klaar_4 | Verkeersleider Wessel | Heli op het pad: wind nul-twee-nul, vier knopen. Vertrek vrij, klim naar driehonderd voet. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.3 | 2 |
| atc_eelde_heli_geland_1 | Verkeersleider Wessel | Heli, landing bij Eelde gezien. Zet hem rustig neer, het pad wacht op je. | droog, met een knipoog, als een verkeersleider op de radio | 6.3 | 2 |
| atc_eelde_heli_geland_2 | Verkeersleider Wessel | Heli op het platform. Rotor uit wanneer je klaar bent, en bedankt voor het vliegen. | droog, met een knipoog, als een verkeersleider op de radio | 6.8 | 2 |
| atc_eelde_heli_geland_3 | Verkeersleider Wessel | Goed gedaan, heli. Je staat precies waar je hoort te staan. | droog, met een knipoog, als een verkeersleider op de radio | 5.1 | 2 |
| atc_route_koers_1 | Verkeersleidster Marit | Groningen Informatie. Houd je hoogte rond zeshonderd voet, daar is het lekker rustig. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.9 | 2 |
| atc_route_koers_2 | Verkeersleidster Marit | Kist Kees, je koers wijkt een beetje af. Een kleine bocht en je zit weer goed. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 7.2 | 2 |
| atc_route_koers_3 | Verkeersleidster Marit | Let op je hoogte. Te laag is vervelend, te hoog is koud. Houd het midden. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 6.8 | 2 |
| atc_route_koers_4 | Verkeersleidster Marit | Groningen Informatie: alles ziet er goed uit. Rustig vliegen, het is geen race. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.9 | 2 |
| atc_route_koers_5 | Verkeersleidster Marit | Controleer je snelheid en je hoogte. Een goede vlieger kijkt vaak naar zijn meters en nog vaker naar buiten. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 8.4 | 2 |
| atc_route_koers_heli_1 | Verkeersleidster Marit | Heli, Groningen Informatie. Je zit netjes op hoogte. Houd koers en kijk goed om je heen. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 7.2 | 2 |
| atc_route_koers_heli_2 | Verkeersleidster Marit | Heli, laag vliegen mag, maar let op de hoge gebouwen. Stad heeft veel dakranden. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 6.3 | 2 |
| atc_route_koers_heli_3 | Verkeersleidster Marit | Groningen Informatie aan de heli: rustig vliegen, geen haast. De daken blijven wel staan. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 6.3 | 2 |
| atc_route_weer_goed_1 | Verkeersleidster Marit | Weer boven Groningen: zicht goed, weinig wind, zon op de rug. Echt vliegweer. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.9 | 2 |
| atc_route_weer_goed_2 | Verkeersleidster Marit | Zicht tien kilometer, wolken hoog en schaars. Een zomerse dag om te vliegen. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.9 | 2 |
| atc_route_weer_goed_3 | Verkeersleidster Marit | Het weer is rustig. Een zacht briesje uit het westen en verder alleen uitzicht. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 6.3 | 2 |
| atc_route_weer_goed_4 | Verkeersleidster Marit | Zicht ruim, wind licht. Vlieg door en geniet van het landschap. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.1 | 2 |
| atc_route_weer_buien_1 | Verkeersleidster Marit | Let op: zomerse buien in het oosten. Zicht daar wisselend, ruim eromheen vliegen kan geen kwaad. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 7.2 | 2 |
| atc_route_weer_buien_2 | Verkeersleidster Marit | Er trekt een bui over. Het zicht daalt, vliegen kan, maar kijk goed uit. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 6.3 | 2 |
| atc_route_weer_buien_3 | Verkeersleidster Marit | Buien boven het Hogeland. Wil je droog blijven, vlieg dan naar het zuiden. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.9 | 2 |
| atc_route_weer_buien_4 | Verkeersleidster Marit | Regen op komst. Een vliegtuig heeft er geen last van, de piloot wel. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.9 | 2 |
| atc_route_verkeer_ballon_1 | Verkeersleidster Marit | Let op, ballon op drie uur, lage hoogte. Houd ruim afstand. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.1 | 2 |
| atc_route_verkeer_ballon_2 | Verkeersleidster Marit | Verkeer: een ballon vlak voor je, drijvend. Hij kan niet uitwijken, jij wel. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.9 | 2 |
| atc_route_verkeer_ballon_3 | Verkeersleidster Marit | Ballon in de buurt, lage hoogte. Hij gaat waar de wind hem brengt. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.9 | 2 |
| atc_route_verkeer_ballon_4 | Verkeersleidster Marit | Pas op voor de ballon bij je. Mooie mand, maar liever niet aanraken. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.9 | 2 |
| atc_route_verkeer_heli_1 | Verkeersleidster Marit | Verkeer: een heli op negen uur, gelijke hoogte. Kijk uit en houd afstand. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.9 | 2 |
| atc_route_verkeer_heli_2 | Verkeersleidster Marit | Let op, rotorverkeer vlak bij je. Hij heeft het druk, jij ook. Ruim uitwijken. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 6.3 | 2 |
| atc_route_verkeer_heli_3 | Verkeersleidster Marit | Heli in de buurt, laag en langzaam. Houd je afstand. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 4.7 | 2 |
| atc_route_verkeer_heli_4 | Verkeersleidster Marit | Een helikopter kruist je koers. Houd afstand en blijf kalm. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 4.7 | 2 |
| atc_route_verkeer_vliegtuig_1 | Verkeersleidster Marit | Verkeer: Noordwind Een-Twee, een lichte tweezitter, op twaalf uur. Hij vliegt hoger dan jij. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 6.3 | 2 |
| atc_route_verkeer_vliegtuig_2 | Verkeersleidster Marit | Let op, Kiezel Zeven kruist van links naar rechts. Houd afstand en kijk goed. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 6.3 | 2 |
| atc_route_verkeer_vliegtuig_3 | Verkeersleidster Marit | Zeelucht Vier-Drie meldt zich bij Eelde. Geen gevaar, maar wel aandacht graag. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.5 | 2 |
| atc_route_verkeer_vliegtuig_4 | Verkeersleidster Marit | Wierde Negen vliegt in de buurt van het zweefveld. Kijk uit voor langzaam verkeer. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 6.3 | 2 |
| atc_route_verlaten_1 | Verkeersleidster Marit | Je verlaat mijn gebied. Groningen Informatie bedankt, goede vlucht en een veilige terugkomst. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.9 | 2 |
| atc_route_verlaten_2 | Verkeersleidster Marit | Je gaat uit mijn gebied. Succes, en vergeet niet: Eelde blijft op je wachten. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.3 | 2 |
| atc_route_verlaten_3 | Verkeersleidster Marit | Tot ziens, je verlaat het luchtruim van Groningen. Voor vragen: Eelde, kanaal één. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.9 | 2 |
| atc_route_terug_1 | Verkeersleidster Marit | Welkom terug in het gebied van Groningen. Meld je bij de toren als je naar Eelde wilt. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 7.6 | 2 |
| atc_route_terug_2 | Verkeersleidster Marit | Groningen Informatie: je bent weer in ons luchtruim. Prettig dat je terug bent. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.9 | 2 |
| atc_route_terug_3 | Verkeersleidster Marit | Je komt Groningen weer binnen. Alles rustig, geen bijzonderheden. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 4.3 | 2 |
| atc_nood_te_laag_1 | Verkeersleider Wessel | Te laag! Trek op! | dringend en scherp, maar beheerst, als een verkeersleider in nood | 2.2 | 1 |
| atc_nood_te_laag_2 | Verkeersleider Wessel | Hoogte, hoogte! Trek omhoog, nu! | dringend en scherp, maar beheerst, als een verkeersleider in nood | 2.6 | 1 |
| atc_nood_te_laag_3 | Verkeersleider Wessel | Kist Kees, je zit te laag. Neus omhoog, meer gas! | dringend en scherp, maar beheerst, als een verkeersleider in nood | 4.7 | 1 |
| atc_nood_te_laag_4 | Verkeersleider Wessel | Waarschuwing grond: te laag. Klim direct. | dringend en scherp, maar beheerst, als een verkeersleider in nood | 3 | 1 |
| atc_nood_te_laag_5 | Verkeersleider Wessel | Pas op, de grond komt dichterbij! Trek op! | dringend en scherp, maar beheerst, als een verkeersleider in nood | 3.8 | 1 |
| atc_nood_stall_1 | Verkeersleider Wessel | Overtrek! Neus omlaag en geef gas! | dringend en scherp, maar beheerst, als een verkeersleider in nood | 3 | 1 |
| atc_nood_stall_2 | Verkeersleider Wessel | Kist Kees, je snelheid is te laag. Neus omlaag, vol gas! | dringend en scherp, maar beheerst, als een verkeersleider in nood | 5.1 | 1 |
| atc_nood_stall_3 | Verkeersleider Wessel | Je valt uit de lucht. Neus omlaag, gas erop, en vlieg weer! | dringend en scherp, maar beheerst, als een verkeersleider in nood | 5.5 | 1 |
| atc_nood_stall_4 | Verkeersleider Wessel | Snelheid! Je stalt. Duw de neus naar beneden. | dringend en scherp, maar beheerst, als een verkeersleider in nood | 3.8 | 1 |
| atc_nood_stall_5 | Verkeersleider Wessel | Overtrekwaarschuwing! Gas bij en neus omlaag. Rustig blijven. | dringend en scherp, maar beheerst, als een verkeersleider in nood | 3.8 | 1 |
| atc_nood_te_snel_1 | Verkeersleider Wessel | Je vliegt te snel. Gas terug, anders komen de vleugels los. | dringend en scherp, maar beheerst, als een verkeersleider in nood | 5.1 | 1 |
| atc_nood_te_snel_2 | Verkeersleider Wessel | Kist Kees, snelheid boven de limiet. Haal het gas terug. | dringend en scherp, maar beheerst, als een verkeersleider in nood | 4.7 | 1 |
| atc_nood_te_snel_3 | Verkeersleider Wessel | Waarschuwing: te hoge snelheid. De vleugels willen graag blijven zitten. | dringend en scherp, maar beheerst, als een verkeersleider in nood | 4.7 | 1 |
| atc_nood_te_snel_4 | Verkeersleider Wessel | Gas terug, Kist Kees. Dit is geen raceauto. | dringend en scherp, maar beheerst, als een verkeersleider in nood | 3.8 | 1 |
| atc_nood_storm_1 | Verkeersleidster Marit | Waarschuwing, onweer vlakbij. Vlieg weg van de wolken en land zo snel mogelijk. | dringend en scherp, maar beheerst, als een verkeersleider in nood | 5.9 | 1 |
| atc_nood_storm_2 | Verkeersleidster Marit | Onweer op je koers. Draai bij en zoek een veld, dit is geen goed idee. | dringend en scherp, maar beheerst, als een verkeersleider in nood | 6.8 | 1 |
| atc_nood_storm_3 | Verkeersleidster Marit | Dringend: zware bui met bliksem. Daal veilig en land bij het eerstvolgende veld. | dringend en scherp, maar beheerst, als een verkeersleider in nood | 5.9 | 1 |
| atc_nood_storm_4 | Verkeersleidster Marit | Onweersbui in aantocht. Ga niet de wolken in. Het gras is veiliger dan de lucht. | dringend en scherp, maar beheerst, als een verkeersleider in nood | 6.8 | 1 |
| atc_neerwold_nadert_1 | Verkeersleidster Marit | Zweefveld Neerwold: geen toren, meld je zelf. Gras, let op de koeien. | luchtig en kort, als een automatische veldmelding met een glimlach | 5.5 | 2 |
| atc_neerwold_nadert_2 | Verkeersleidster Marit | Neerwold, geen verkeersleiding. Wind en baan kies je zelf. Veel zweefvliegers, dus kijk goed. | luchtig en kort, als een automatische veldmelding met een glimlach | 6.3 | 2 |
| atc_neerwold_nadert_3 | Verkeersleidster Marit | Je nadert Neerwold, een ongecontroleerd veld. Meld je zelf en land op eigen risico. | luchtig en kort, als een automatische veldmelding met een glimlach | 6.3 | 2 |
| atc_neerwold_geland_1 | Verkeersleidster Marit | Geland op Neerwold. Niemand om je uit te zwaaien, behalve een koe. | luchtig en kort, als een automatische veldmelding met een glimlach | 5.5 | 2 |
| atc_neerwold_geland_2 | Verkeersleidster Marit | Neerwold: welkom op het gras. Er is geen toren, maar wel een bankje. | luchtig en kort, als een automatische veldmelding met een glimlach | 5.9 | 2 |
| atc_neerwold_geland_3 | Verkeersleidster Marit | Neerwold: veilig aan de grond. Zeg het niet tegen de koeien, die vonden het spannend. | luchtig en kort, als een automatische veldmelding met een glimlach | 6.8 | 2 |
| atc_glimmen_nadert_1 | Verkeersleidster Marit | Glimmen, grasstrip, geen toren. Meld je zelf en kijk goed uit naar ander verkeer. | luchtig en kort, als een automatische veldmelding met een glimlach | 6.3 | 2 |
| atc_glimmen_nadert_2 | Verkeersleidster Marit | Je nadert de strip bij Glimmen. Geen verkeersleider, wel een mooie weide. | luchtig en kort, als een automatische veldmelding met een glimlach | 5.5 | 2 |
| atc_glimmen_nadert_3 | Verkeersleidster Marit | Glimmen voor je: ongecontroleerd. Zelf melden, zelf beslissen, zelf genieten. | luchtig en kort, als een automatische veldmelding met een glimlach | 4.7 | 2 |
| atc_glimmen_geland_1 | Verkeersleidster Marit | Geland op Glimmen. De wind is gelukkig niet boos. | luchtig en kort, als een automatische veldmelding met een glimlach | 4.3 | 2 |
| atc_glimmen_geland_2 | Verkeersleidster Marit | Glimmen: strip gehaald. Zet hem stil, het gras is zacht. | luchtig en kort, als een automatische veldmelding met een glimlach | 4.7 | 2 |
| atc_glimmen_geland_3 | Verkeersleidster Marit | Glimmen aan de grond. Geen toren, geen papierwerk, alleen een prachtig uitzicht. | luchtig en kort, als een automatische veldmelding met een glimlach | 5.5 | 2 |
| atc_tupi_nadert_1 | Verkeersleidster Marit | Tupi, grasstrip bij het weiland. Geen toren, meld je zelf. | luchtig en kort, als een automatische veldmelding met een glimlach | 4.7 | 2 |
| atc_tupi_nadert_2 | Verkeersleidster Marit | Strip bij Tupi voor je. Geen verkeersleiding, vlieg op zicht. | luchtig en kort, als een automatische veldmelding met een glimlach | 4.7 | 2 |
| atc_tupi_nadert_3 | Verkeersleidster Marit | Tupi: ongecontroleerd veld, wind wisselend. Kies zelf je kant. | luchtig en kort, als een automatische veldmelding met een glimlach | 4.3 | 2 |
| atc_tupi_geland_1 | Verkeersleidster Marit | Geland bij Tupi. Als iemand het vraagt: het ging perfect. | luchtig en kort, als een automatische veldmelding met een glimlach | 4.7 | 2 |
| atc_tupi_geland_2 | Verkeersleidster Marit | Tupi: gras onder de wielen. Welkom en bedankt. | luchtig en kort, als een automatische veldmelding met een glimlach | 3.8 | 2 |
| atc_tupi_geland_3 | Verkeersleidster Marit | Tupi: veilig geland. Laat het gas dicht en kijk eens rond. | luchtig en kort, als een automatische veldmelding met een glimlach | 5.1 | 2 |
| atc_noordlaren_nadert_1 | Verkeersleidster Marit | Noordlaren, graslandingsstrip. Geen toren, meld je zelf. Houd afstand tot de bomenrij. | luchtig en kort, als een automatische veldmelding met een glimlach | 5.5 | 2 |
| atc_noordlaren_nadert_2 | Verkeersleidster Marit | Je nadert Noordlaren. Geen verkeersleiding, wel een mooie strip. | luchtig en kort, als een automatische veldmelding met een glimlach | 4.3 | 2 |
| atc_noordlaren_nadert_3 | Verkeersleidster Marit | Noordlaren voor je: zelf melden en rustig aanvliegen. | luchtig en kort, als een automatische veldmelding met een glimlach | 3.8 | 2 |
| atc_noordlaren_geland_1 | Verkeersleidster Marit | Geland op Noordlaren. De bomenrij staat er nog, dat is mooi. | luchtig en kort, als een automatische veldmelding met een glimlach | 5.1 | 2 |
| atc_noordlaren_geland_2 | Verkeersleidster Marit | Noordlaren: goed geland. Het gras buigt voor je. | luchtig en kort, als een automatische veldmelding met een glimlach | 3.8 | 2 |
| atc_noordlaren_geland_3 | Verkeersleidster Marit | Noordlaren: netjes geland. De wind klapt zachtjes mee. | luchtig en kort, als een automatische veldmelding met een glimlach | 3.8 | 2 |
| atc_veld_vertrek_1 | Verkeersleidster Marit | Je vertrekt van een ongecontroleerd veld. Kijk rond, geef gas en meld je zelf. | luchtig en kort, als een automatische veldmelding met een glimlach | 6.3 | 2 |
| atc_veld_vertrek_2 | Verkeersleidster Marit | Geen toren, dus geen toestemming nodig. Kijk goed rond en vlieg weg. | luchtig en kort, als een automatische veldmelding met een glimlach | 5.5 | 2 |
| atc_veld_vertrek_3 | Verkeersleidster Marit | Veld vrij, niemand die je tegenhoudt. Veilige vlucht. | luchtig en kort, als een automatische veldmelding met een glimlach | 3.8 | 2 |
| atc_lauwersoog_nadert_1 | Verkeersleidster Marit | Heli bij Lauwersoog, landingsplek bij de haven. Geen toren, wind uit het noordwesten. Zet hem rustig neer. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 7.6 | 2 |
| atc_lauwersoog_nadert_2 | Verkeersleidster Marit | Lauwersoog voor je: het platform bij de haven. Houd afstand tot de kade en de meeuwen. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 7.2 | 2 |
| atc_lauwersoog_nadert_3 | Verkeersleidster Marit | Heli, Lauwersoog is vrij. Zakken op het platform, de zee kijkt mee. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.5 | 2 |
| atc_lauwersoog_geland_1 | Verkeersleidster Marit | Geland bij Lauwersoog. Frisse lucht, zout op de ruiten. Welkom aan de kust. | droog, met een knipoog, als een verkeersleider op de radio | 5.9 | 2 |
| atc_lauwersoog_geland_2 | Verkeersleidster Marit | Heli op het platform van Lauwersoog. Netjes neergezet, de vissers klappen. | droog, met een knipoog, als een verkeersleider op de radio | 5.1 | 2 |
| atc_lauwersoog_geland_3 | Verkeersleidster Marit | Lauwersoog: veilig aan de grond. De zeemeeuwen keuren het goed. | droog, met een knipoog, als een verkeersleider op de radio | 4.7 | 2 |
| atc_lauwersoog_vertrek_1 | Verkeersleidster Marit | Vertrek vanaf Lauwersoog, geen verkeer. Houd koers en kijk naar de Wadden. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.5 | 2 |
| atc_lauwersoog_vertrek_2 | Verkeersleidster Marit | Heli, Lauwersoog vrij voor vertrek. Veilige vlucht langs de kust. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 4.7 | 2 |
| atc_lauwersoog_vertrek_3 | Verkeersleidster Marit | Lauwersoog is vrij. Houd de kust links en geniet van de dijk. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.5 | 2 |
| atc_eemshaven_nadert_1 | Verkeersleidster Marit | Eemshaven voor je. De kade is vrij, wind uit het westen. Landen waar de kade breed is. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 7.6 | 2 |
| atc_eemshaven_nadert_2 | Verkeersleidster Marit | Heli, Eemshaven vrij voor landing. Let op de kranen, die staan overal. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 5.5 | 2 |
| atc_eemshaven_nadert_3 | Verkeersleidster Marit | Eemshaven in zicht: kade vrij. Zakken en zachtjes neerzetten. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 4.3 | 2 |
| atc_eemshaven_geland_1 | Verkeersleidster Marit | Geland op de kade van de Eemshaven. Bedankt voor de vlucht, rotor uit als je klaar bent. | droog, met een knipoog, als een verkeersleider op de radio | 7.6 | 2 |
| atc_eemshaven_geland_2 | Verkeersleidster Marit | Heli veilig op de kade. Het was een lange reis, nu even uitrusten. | droog, met een knipoog, als een verkeersleider op de radio | 5.9 | 2 |
| atc_eemshaven_geland_3 | Verkeersleidster Marit | Eemshaven: kade onder de landingsstoelen. Mooi gedaan. | droog, met een knipoog, als een verkeersleider op de radio | 3.4 | 2 |
| atc_eemshaven_vertrek_1 | Verkeersleidster Marit | Heli, vertrek vanaf de Eemshaven vrij. Pas op voor de windmolens langs de dijk. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 6.3 | 2 |
| atc_eemshaven_vertrek_2 | Verkeersleidster Marit | Kade vrij, geen verkeer. Veilige vlucht vanaf de Eemshaven. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 4.3 | 2 |
| atc_eemshaven_vertrek_3 | Verkeersleidster Marit | Eemshaven vrij. Houd de zee rechts en vlieg rustig verder. | zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft | 4.7 | 2 |
| atc_umcg_nadert_1 | Verkeersleider Wessel | Het UMCG-dek is vrij. Heli, landing toegestaan, wind noordwest, vier knopen. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.1 | 2 |
| atc_umcg_nadert_2 | Verkeersleider Wessel | UMCG, helidek vrij voor landing. Zak rustig en let op de ambulance bij de ingang. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.8 | 2 |
| atc_umcg_nadert_3 | Verkeersleider Wessel | Heli, het UMCG-dek wacht op je. Geen ander verkeer, landing vrij. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.1 | 2 |
| atc_umcg_nadert_4 | Verkeersleider Wessel | Dek vrij bij het UMCG. Zet hem recht boven het kruis en zak rustig. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.3 | 2 |
| atc_umcg_geland_1 | Verkeersleider Wessel | Geland op het UMCG-dek. Netjes, de dokters zijn er blij mee. | droog, met een knipoog, als een verkeersleider op de radio | 5.1 | 2 |
| atc_umcg_geland_2 | Verkeersleider Wessel | Heli op het UMCG-dek. Laat de rotor rustig uitlopen, en bedankt. | droog, met een knipoog, als een verkeersleider op de radio | 5.1 | 2 |
| atc_umcg_geland_3 | Verkeersleider Wessel | Veilig neergezet op het dek. Welkom bij het UMCG. | droog, met een knipoog, als een verkeersleider op de radio | 4.3 | 2 |
| atc_ballonjacht_start_1 | Verkeersleider Wessel | Er is een ballon los boven de stad. Groningen Toren volgt hem op de radar. Succes met de jacht. | droog, met een knipoog, als een verkeersleider op de radio | 8.4 | 2 |
| atc_ballonjacht_start_2 | Verkeersleider Wessel | Heli, de ballon drijft langzaam naar het noordoosten. Houd afstand tot de mand. | droog, met een knipoog, als een verkeersleider op de radio | 5.9 | 2 |
| atc_ballonjacht_start_3 | Verkeersleider Wessel | Ballonjacht gemeld. Al het verkeer is gewaarschuwd. Jij mag erop af. | droog, met een knipoog, als een verkeersleider op de radio | 5.1 | 2 |
| atc_ballonjacht_start_4 | Verkeersleider Wessel | Groningen Toren aan de heli: ballon op lage hoogte voor je. Vlieg er voorzichtig naartoe. | droog, met een knipoog, als een verkeersleider op de radio | 6.8 | 2 |
| atc_ballonjacht_tijdens_1 | Verkeersleider Wessel | De ballon is nog zichtbaar op de radar. Houd koers en blijf in de buurt. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.8 | 2 |
| atc_ballonjacht_tijdens_2 | Verkeersleider Wessel | Heli, je zit er goed bij. De ballon drijft rustig verder. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.1 | 2 |
| atc_ballonjacht_tijdens_3 | Verkeersleider Wessel | Kijk uit voor de ballon. Een mand is zachter dan een rotor, maar je wilt hem niet raken. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 8 | 2 |
| atc_ballon_start_1 | Verkeersleidster Marit | Ballon, Groningen Informatie. Je mag omhoog, de wind is rustig. Laat je maar drijven. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.3 | 2 |
| atc_ballon_start_2 | Verkeersleidster Marit | Ballonvaart gemeld. Geen haast, geen verkeer. Geniet van het uitzicht. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 4.7 | 2 |
| atc_ballon_start_3 | Verkeersleidster Marit | Mand vrij voor vertrek. Wind zacht, zicht goed. Een perfecte dag om te zweven. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.3 | 2 |
| atc_ballon_tijdens_1 | Verkeersleidster Marit | Groningen Informatie aan de ballon: alles rustig. Je drijft prachtig. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 4.7 | 2 |
| atc_ballon_tijdens_2 | Verkeersleidster Marit | Let op, de wind draait een beetje. Een ballon kiest zijn route niet zelf. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 6.3 | 2 |
| atc_ballon_tijdens_3 | Verkeersleidster Marit | Verkeer in de buurt is gewaarschuwd. Niemand komt in jouw buurt. | rustig en vriendelijk, als een ontspannen verkeersleider op de radio | 5.1 | 2 |
