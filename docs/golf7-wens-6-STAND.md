# golf7-wens-6: stand

Per issue: status, commit, test, wat niet gezien is.

| Issue | Status | Test | Niet gezien |
|---|---|---|---|
| #1619 | gedeeltelijk: pauze 150 s en prestatie "Erbij geweest" | scripts/streetevents_test.mjs | alles in beeld; handelingen per scène, vervolg via echo en zijverhaal-start open |
| #1620 | gedeeltelijk: "Als je wilt:" voor kan-stappen | scripts/todokan_test.mjs | beeld; doelzinnen, wachtstappen M27/M29/M18/M22, bedragen, stap-tips, speelvolgorde-tests open (schrijfwerk aan canon-tekst en meting nodig) |
| #1623 | gedeeltelijk: ochtendkaart gebouwd en bedraad, Thuis (meubel) als spaardoel, dagstaat als pure functie | scripts/ochtendkaart_test.mjs, spaardoelakten_test.mjs, calendar_test.mjs | beeld; dagstaat niet aan het bed gekoppeld; safehouse als spaardoel; bevriezen van dagelijkse dingen niet onderzocht (vraagt spel) |
| #1624 | gedeeltelijk: één snelheidsmarge (20 km/u) voor flitspaal en verkeersbureau | offences_test, flitspaal_test, coop_flits_omver_test | beeld; zichtkegels, politie te voet, getuigen (eigenaarsbesluit), politieboot, boete ter plekke, ambulance open; limiet in beeld niet gedaan |
| #1629 | gedeeltelijk: FOV doorgetrokken boven 130 km/u | scripts/gamefeel_test.mjs | rijgevoel in beeld; herstart, flitsrecord, rollenbank, sterren, spookrijder, driftzones, balans open |
| #1630 | gedeeltelijk: urgentie in de ritregel; etappes als pure regel | scripts/freighthud_test.mjs | beeld; ritkaartje, afleverstaat, insteken met cijfer, geluid, losse waarnemingen (addDamage e.d.) open; etappes niet gekoppeld |
| #1634 | gedeeltelijk: indeling Klassiek (J K L) met hints en instelling | scripts/voetbalindeling_test.mjs, voetbal_controls_test, instellingen_audit_test | beeld; gedeelde knoppen en trilling, doorsteekpass, schothoogte, voordeelregel, wisselaanwijzer, gastpijl, docs-tegenstrijdigheid #1567 open; instellingen_test faalt op 'Cheats staat als eigen onderdeel in de rail' (niet door deze wijziging) |
| #1637 | gedeeltelijk: adem-waarschuwingen en meterdata (duikstatus.js) | scripts/duikstatus_test.mjs, dive_test | beeld en geluid; meter in hud_panel (na golf3-f6), geluid onder water, caustics, wrakken opduiken, vissen open; of f.dive.air in de snapshot zit is niet nagekeken |
| #1638 | gedeeltelijk: avondoverzicht (log + regels) bedraad op de beloningskaart | scripts/avondoverzicht_test.mjs | beeld; overzicht bij sessie-einde niet getoond (coopnet.js stopCoopNet), Moi-toets en contextping (eigenaarsbesluit: groet buiten opt-in?), reizen naar speler, stemmen als moment open |
| #1621 | wacht op: schrijfwerk (omkering, hart, tekst zonder stem of TTS-ronde: eigenaarsbesluit) en p29-merge | n.v.t. | alles |
| #1626 | gedeeltelijk: afleverprijs naar afstand bij het safehuis | scripts/afleverprijs_test.mjs, safehuis_garage_test | beeld; telefoondiensten (contacten), boot en heli laten brengen, foto als speldoel (na Fotomodus), omstanders filmen open; kan botsen met golf4-g1-voertuigen (afleveren) |
| #1633 | niet gebouwd: cruise control raakt gamepad.js na golf4-g1; stof, werkgeluid, gidslijn en akkerrand zijn beeld | n.v.t. | alles |

Vervolgissues: #1681 (1619), #1682 (1620), #1683 (1623), #1684 (1624), #1685 (1626), #1686 (1629), #1687 (1630), #1688 (1634), #1689 (1637), #1690 (1638). #1621 en #1633 hebben een onderzoekscomment en blijven open. Geen enkel issue is af: alles staat met Refs, niets met Closes.
