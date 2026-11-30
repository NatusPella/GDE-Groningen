# Bugtriage 30-11: cluster ui (ronde 4)

Branch `r4-ui-30-11` (vanaf origin/main 116aa2d52, niet gepusht). Alleen Node-tests; geen Electron of Chrome gestart (machine belast), niets in beeld of gehoor gecontroleerd.

| Issue | Oordeel | Bewijs en keuze |
| --- | --- | --- |
| #1433 instellingen uit hoofdmenu | opgelost-bewezen, hertest in beeld nodig | `instellingen_eerste_start_test` 20, `hoofdmenu_instellingen_test` 9 groen op main (oorzaak a604c7ff1). Niets gewijzigd. |
| #1297 omgezette toets met Ctrl, tikstand | opgelost-bewezen, hertest in beeld nodig | `remap_modifier_test` en `holdlatch_dt_test` alles goed, `pad_wegval_test` 3/3. Open blijft vermoeden 2 (missie die de klok >4 uur terugzet telt als nacht): ontwerpkeuze, bewust niet aangepast. |
| #1075 toetsplaatjes | opgelost in code, wacht-beeld | `keycap_maat_test` 3511 controles, `hud_layout_issues_test` 80. De overlap van de toetsregel met de ondertitel uit de hertest van 22-11 is gerepareerd in cb652d57a en 03ccbf246 (na het beeld). Niet opnieuw in beeld gezien. |
| #1198 spraakbubbels | opgelost in code, hertest | `overlap_fixes_test` 73/73, `hud_layout_issues_test` 80. Spreker op een dijk of in een kuil niet in beeld gezien. |
| #990 kaartontdekking | gerepareerd (klein deel), hertest | Nieuw: de naamkaart "Nieuwe streek" staat onder in beeld in plaats van op 18% van boven, waar hij in het hertestbeeld markers en labels afdekte (`mapview.js`, alleen CSS). `kaartontdekking_test` 46/46 en `kaartonthulling_test` 15 groen; geen test voor de plaats zelf, niet in beeld gezien. Niet gedaan: de overlap van het label WESTERKWARTIER met een ander vlak (labelplaatsing), de Hogeland-kaart tijdens een bootscene (vraagt de scene te kennen). |
| #1021 audio-glitches | open (geen nieuwe codeoorzaak) | `audio_mix_test` 513/513, `audio_ketenaudit_test` 0 fouten van 46. Wat resteert (limiter-pompen, lusklikken scenariomuziek) is alleen met luisteren te bevestigen. Niet beluisterd; niets gewijzigd. |

Samen spelen: alleen de kaartnaamkaart veranderd; die is lokaal per speler. Raakvlakken: geen bestanden van andere clusters.
