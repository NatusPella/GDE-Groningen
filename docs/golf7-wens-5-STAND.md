# golf7-wens-5: stand

Branch `golf7-wens-5`, basis `integratie-0.73`. Alleen gerichte node-tests; geen Electron, geen beeld, geen metingen. Niets is in het spel gezien.

| Issue | Status | Commit / bewijs | Niet gezien / open |
|---|---|---|---|
| #1505 Actions | gedeeltelijk (rest al gebouwd) | test.yml, world-build, smoke-windows, release.yml stonden al; nieuw: `scripts/ci/mergecontrole.mjs`, `.github/workflows/mergecontrole.yml`, `scripts/ci/mergecontrole_test.mjs` | workflow niet in Actions gedraaid; verhaaltest met Xvfb en zware audits (drive_audit) nog niet in Actions |
| #1510 Tammo Nederlands | wacht op coordinator | code en teksten klaar (e0b60a8c4, cfd1b847a) | TTS-opname (`tts_lines_list`, `tts_rondes`), daarna pin in voice_lookup_audit_test naar 3591 |
| #1522 Openingscutscenes | al gebouwd (c95e8fb4d), wacht op beeld | cutsceneready_test 53/53 | overgang tussen de drie delen niet in beeld; speelbare tussenstop na M00 niet gemeten |
| #1569 Kickstemming | al gebouwd (golf2-p23, golf3-p26, in integratie) | multiplayerkick_test 18/18 | echte TCP, beeld stemkaart |
| #1570 Vrachtwagen 1 loopbaan | al gebouwd (golf2-p19) | truckcareer_test | beeld, TTS-run (26 regels) |
| #1572 Vrachtwagen 3 gewicht | al gebouwd (golf2-p19) | vrachtgedrag_test | beeld, stuurhulp voelen |
| #1573 Vrachtwagen 4 tachograaf | al gebouwd (golf2-p19) | vrachtrijden_test | beeld; tank/tachograaf niet bewaard tussen diensten |
| #1579 Vrij duiken | al gebouwd (0b8c4e2ed, c082ae4ec incl. gast) | dive_test 37 controles | beeld onderwater, geluid |
| #1613 Prestaties | gedeeltelijk | `stappenklok.js` + `stappenklok_test` | stille meting fps/heap/GC, spawnlus, Samen-meting over internet: vraagt exclusieve machine (wacht-beeld) |
| #1615 Eerste uur | gedeeltelijk | telefoonkaart noemt Esc, Shift+klik-hulp klopt met standaard uit, laadschermwaarschuwing; `onboarding_klein_test` | overige bevindingen (M01-klok, M03-betaling, unlock-tabel, kaartje bij stil vak, toegankelijkheidskeuze, een kaart tegelijk) raken missiedata of hebben een besluit nodig |
| #1616 Besturing | gedeeltelijk | aanvalsbuffer (`attackbuffer.js`), rauwe muis (`rawmouse.js`), buitenste dode zone, `invertPadY`; `besturing_klein_test`, `rawmouse_test`, padlogic_test, padinstelling_test | niet met controller gevoeld; AZERTY-knop, camera terugdraaien, wielen sluiten, bukken met tik, analoge heli-stick, uitstappen/stoppen (besluit eigenaar) open |
| #1618 Moi | al grotendeels gebouwd op `golf4-g2-npc` (niet gemerged) | bekenden_test, praatterug_test op die branch | niet hier gebouwd om conflicten met g2-npc (pedestrians.js, scene3d.js) te vermijden; na de merge open: kennissen met drie standen (`gde-kennissen-v1`), contextregels op jouw staat, getuige ompraten, groep groeten; besluit eigenaar over tekstregels |

Bekende rode tests die niet van deze branch zijn: `text_audit_test`, `tekst_kwaliteit_audit_test`, `instellingen_test` (Cheats-rail).
