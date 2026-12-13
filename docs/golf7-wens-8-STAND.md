# golf7-wens-8: stand per issue

Branch `golf7-wens-8` (bovenop `integratie-0.73`). Geen Electron, geen beeld, geen fps-meting; niets in beeld gezien.

| Issue | Status | Wat | Test | Niet gezien |
|---|---|---|---|---|
| #959 | al gebouwd, wacht op beeld | Klimmen op balen en vaste voorwerpen (`vaultkit.js` ledge, `vault_audit_test`) staat in de branch; containers blijven bewust te hoog | `vault_test`, `vault_audit_test` | het klimmen zelf in beeld |
| #997 | wacht op beeld | pauzemenu en kaart staan in zeefdruk met tests; Boerderij rechts rustiger en "wie pauzeert" (protocol) open | | menu in beeld |
| #998 | wacht op beeld | telefoon met parodie-apps staat; alleen een blik in beeld mist | | telefoon in beeld |
| #1000 | wacht op beeld | borden, stopvenster, standtabel staan; echte minigame met medespelers niet gespeeld | `standtabel_test` | scorebord met echte spelers |
| #1001 | wacht op beeld | hub, Meedoen? en wedstrijdkaart staan; lobby met meerdere spelers, wachtscherm, Tab-lijst en de dubbele naamplaceholder (hertest 22-11) vragen beeld | `meedoenvorm_test` | lobby |
| #1003 | wacht op beeld | toetsglyphs, logo's en app-iconen staan; leesbaarheid op 16/32/256 px en echte builds vragen beeld en build | `app_icons_test`, `merkbestanden_test` | iconen op schaal |
| #1004 | wacht op beeld en eigenaar | proefset golf en farming (band, motief, stempel) staat; themaiconen en motief als achtergrond zijn smaak | `ctxidentiteit_test` | alles |
| #1005 | wacht op beeld | velden, HUD-strook, kaartstatus gebouwd; werkgeluiden en minikaart-randpijl open (audio en ontwerp) | `farmstatus_test` | spel met trekker |
| #1006 | gedeeltelijk | oude componentenset van vijf naar vier bestanden (focusring van `.ds-glas` naar ds-tokens.css); `ds_versies_test` weer groen. Rest (`.ds-*` hernoemen, glas `.gm` weg) vraagt beeld en een aanpassing van 678 token-controles | `ds_versies_test`, `ds_tokens_test`, `a11y_test` | glas-regels |
| #1010 | wacht op beeld | kaarten per vak, Doorgaan, zoeken staan; Loopbanen op `.ds-paneel`, Besturing zichtbaarder, dichtheid: beeldronde | `careermodel_test` | alle tabs |
| #1013 | wacht op beeld | Spullen- en Boerderij-schermen gebouwd; verfijning vraagt voor-en-na, 1024x600, controller | `spullenmodel_test`, `farmmodel_test` | alles |
| #1043 | gedeeltelijk | alle restpunten gebouwd behalve de opnames van de radiopoelen: `scripts/tts_jobs_golf7-wens-8.json` (21 regels, gemaakt door `tts_jobs_golf7-wens-8_maak.mjs`); regels pas in het spel na de TTS-ronde | `radio_ttsjobs_test` | opnames |

Samen spelen: de twee wijzigingen zijn lokaal (focusring, radiolijst); geen hostrecht, geen netwerkbericht.
