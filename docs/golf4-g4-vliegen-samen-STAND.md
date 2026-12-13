# Stand golf 4, g4 vliegen en samen spelen

Branch `golf4-g4-vliegen-samen` (vanaf integratie-0.73). Geen push, merge of release.

## Gedaan (met bestand en test)
- Landingskaart met cijfer, record en terugblik: `game/js/landinggrade.js`, `planeflight.js`; `landinggrade_test`.
- Windrichting-fix (het toestel las een nooit gevulde waarde): `instrumenten.js` `windRichting`; `instrumenten_test`.
- Hoogte tegen snelheid en grondeffect: `arcadeplane.js`; `arcadeplane_test`.
- Eigen vlieginstelling (volg, ontspannen, pittig): `planeassist.js`, `settings.js`; `planeassist_test`.
- Loopbaan Lucht ontdubbeld met vijf heli-varianten, ids en volgorde ongewijzigd: `heliwerk.js`, `heliplan.js`, `helirun.js`; `heliwerk_test`.
- Autorotatie-melding die klopt (half stuur, vaart houden, uitzweven met spatie): `heliauto.js`; `heliauto_test`.
- Samen B1 (gast blijft niet hangen): `gastreset.js`; `scripts/coop/gastreset_test.mjs`.
- Samen B4 tot B6 (start kijkt naar de eigen sterren van de gast, host bezig telt als N): `coopmissie.js`, `multiplayerwedstrijd.js`, `busy.js`; `scripts/coop/verzoek_gelijk_test.mjs`.
- Groet Moi en emotes als gebaar: `multiplayerphrases.js`, `coopnet.js`, `coopfigures3d.js`; `multiplayerphrases_test`.
- Scene `g4-landingskaart` in `scripts/beeld/scenes.json`.

## Overgeslagen, met reden
- Audit B2: al opgelost door golf 3 (p26).
- Audit B3 (bijbaanvoortgang per gast) en B7 (strip per toestel): niet gehaald, te groot voor deze ronde.
- Reizen naar een gekozen speler met J/N, elkaar overeind helpen, meerijder-taak, openbare lijst met groepsactiviteit: niet gebouwd. De lijst raakt constitutie 4 (extra openbaar veld) en vraagt akkoord van de eigenaar.
- Thermiek en een aparte examenvlucht: de proefvlucht dekt het examen deels.
- Fotomodus en de S-punten van varen, zwemmen, bezorgen en inbreken: niet aan toegekomen.
- Gesproken tekst: geen nieuwe, dus geen `tts_jobs`-bestand en geen opnames.

## Open
- Een gast in het toestel van de host gebruikt de vlieginstelling van de host.
- Bekende falers die niet van mij zijn: hostwissel_test (fix zit in integratie-0.73, niet in mijn basis), cine_pause, instellingen_test, hud_kleuren, meshloopscan, eerste_uren_gast.

## Nog niet in beeld bekeken
Alles met een zichtbaar resultaat: landingskaart en terugblikcamera, instellingenkeuze, heli-varianten, het zwaaigebaar bij een andere speler en de Moi-pagina in het wiel.

## Samen spelen
Alles is per speler of lokaal; geen hostrecht. Groet en gebaar: alleen een emote-id over het net, de ontvanger speelt het af.
