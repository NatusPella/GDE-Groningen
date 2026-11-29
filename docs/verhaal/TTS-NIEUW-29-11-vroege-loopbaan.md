# TTS-lijst: vroege loopbaanstart (29-11, #1393)

Er zijn **geen nieuwe gesproken regels** nodig. Alle nieuwe tekst van de vroege loopbaanstart (docs/LOOPBAAN-VROEG-29-11.md) is stil: stille telefoonkaarten van de partner (`phone(..., silent)`), een stil bericht (`voice: false`) en tekst in het Overzicht. Ze staan niet in `script.json`, dus de markering 'nog niet ingesproken' hoeft niets te dekken en `voice_coverage` blijft gelijk (4611/4611).

Wil de coordinator ze later toch laten inspreken, dan zijn dit de vier regels (de partner is de ander dan de speler; hooguit 14 woorden):

| ID | Spreker | Tekst | Toon |
|---|---|---|---|
| vroeg-boer-aanbod-tessa | Tammo | Een akker bij Hoogkerk is van jou. Boeren kan al, kijk bij Loopbanen. | warm, terloops |
| vroeg-boer-aanbod-tammo | Tessa | Een akker bij Hoogkerk is van jou. Boeren kan al, kijk bij Loopbanen. | droog, kort |
| vroeg-voetbal-aanbod-tessa | Tammo | De club hier in de buurt zoekt spelers. Voetballen kan al, kijk bij Loopbanen. | terloops |
| vroeg-voetbal-aanbod-tammo | Tessa | De club hier in de buurt zoekt spelers. Voetballen kan al, kijk bij Loopbanen. | droog |

(De spreker staat tussen aanhalingstekens: bij 'tessa' speelt de speler Tessa en appt Tammo, bij 'tammo' andersom.)
