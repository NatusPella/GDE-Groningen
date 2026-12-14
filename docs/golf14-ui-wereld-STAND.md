# Golf 14, ui-wereld: stand (#1552 #1554 #1509 #1201 #1076 #917)

Overdracht. Branch golf14-ui-wereld, vanaf integratie-0.73. Zonder Electron, beeld of meting; alleen gerichte node-tests.

## Bevinding

Per issue de code en de issuecomments naast integratie-0.73 gelegd. Wat zonder beeld kan, staat er al; er is in deze ronde geen code gewijzigd,
omdat elke gevonden aanvulling een beeldrender of een meting nodig heeft. Alle pure tests hieronder zijn hier groen gedraaid.

| Issue | Al gebouwd | Test (groen) | Wat ontbreekt en vraagt beeld |
|---|---|---|---|
| #1552 HUD declutteren | missiefocus en plafond 5 (te voet) en 4 (voertuig) in hudrules.js, rechtsonder maximaal 2 rijen en 1 tweede wegwijzer (prompts.js), meldingenwachtrij houdt tijdens een missie alles vast (notifydirector) | hudbudget_test 27, hud_test 418, hudbus_test 83, hudstack_test 12, hudmeldingen_test 13, notifyqueue_test 115, notifydirector_test 78, hud_linkerkolom_test 7 | Beeld van een missie met voertuig, 1920x1080, 1024x600, Alles en Minimaal. Een uitzonderingsstand (race of uitdaging) valt al onder `busy`: kaarten, plaatsnaam, geld en klok wachten daar |
| #1554 interieur-iconen | ingangsregels (entrancecheck.js), audit, deurkeuze bij de plek, voetafdruk House of Groningen per LOD | interior_entrance_test 29 | Audit op de echte provincie (geen game/world in deze worktree): 2,2% randgevallen; deuren en interieurlook in beeld; palet hoort bij #1424 |
| #1509 moment-wanted en moment-gebied | animaties gaan voor de foto naar hun eindstand (beeldregressie_momenten_scenes.js) | beeldregressie_test 78 | Twee echte runs met gelijke beelden, dan `beeldregressie.mjs --ververs` |
| #1201 cinematic zwarte auto | limowielen 0,38 m op de grond, warm vullicht (duskFill) tegen het tegenlicht | trekkerlimo_wielen_test, scene_regie_test 52 | Eindoordeel in beeld (opening-limo). Hogere schaduwresolutie in de cinematic bewust niet blind gedaan: de kaart staat op Ultra al op 4096 over 64 m, en een tweede kaartmaat in scene3d.js is een GL-wijziging |
| #1076 nepinterieur | polygonOffset glas, gevelnormaal-fix, afstandsregel naar vlakke kamertoon, CPU-referentie van de shader | interiorglass_test, staticbatch_normals_test, interior_shader_ref_test 15933 monsters | Beeld van egaal donkere ramen en moire in etalageruiten (GLSL niet op een GPU gecompileerd) |
| #917 z-fighting | nudge van de gebouwvlakken, verre laag onder kitgebouwen verborgen, dynamisch near | building_nudge_test 6, farlod_hide_test 9, cameranear_test, vehicle_zfight_test 24 | Playtest; `zfight_audit` over de provinciale kits vraagt game/world; eerste-persoon near 0,15 m is de volgende stap als beeld flikkering op 300 m of meer bevestigt |

## Volgende stappen (genummerd, voor een sessie met Electron en wereld)

1. #1552: `scripts/qa/hud_missiefocus_beeld.mjs` draaien voor missie met voertuig, 1920x1080, 1024x600, Alles en Minimaal.
2. #1509: twee beeldregressie-runs, gelijke beelden vergelijken, dan `--ververs`.
3. #1554: `node scripts/interior_entrance_audit.mjs --strict` met game/world; daarna deuren in beeld.
4. #1201: opening-limo in beeld beoordelen; pas bij zichtbare trapjes een cinematic-schaduwstap ontwerpen.
5. #1076 en #917: beeldcontrole ramen en gevels; zo nodig NEAR_FIRST_PERSON 0,15 (zie cameranear.js).

## Samen spelen

Geen nieuwe regel nodig: niets in deze ronde veranderd. De bestaande regels blijven: HUD, camera en near zijn per speler lokaal zonder netwerkbericht; de wereld (gevels, interieurs, nudge) is voor iedereen gelijk; geen hostrecht.
