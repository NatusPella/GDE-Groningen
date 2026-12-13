# Stand golf7-wens-16b (tweede werktak van squad golf7-wens-16)

Een tweede agent werkte parallel in golf7-wens-16 (#1590 tot #1595, #1617, #1631). Deze tak bevat alleen #1628 en #1632 (vanaf golf7-wens-16 tip 2586760a5); mijn dubbele #1631-commit is teruggedraaid.

| Issue | Status | Commit | Test | Niet gezien |
|---|---|---|---|---|
| #1632 | gedeeltelijk: geel sein (G5), remopbouw (G8), plekken van seinpalen en stopmarkers (G4, G6); G7 en B20 en het register stonden al; rest in #1695 | 6d78451f9 | blokseinen_test, treincabine_test | niets in beeld; seinpalen en marker zijn nog niet getekend; remopbouw niet gereden |
| #1628 | gedeeltelijk: schadevrije kilometers (B11), preek bij rokende auto (B17); B9, B10 en afleverprijs stonden al; rest in #1696 | b6b5c5917 | schadevrij_test | niets gespeeld; uitkering alleen voor de speler die het spel opende |
| #1631 | niet door mij: de andere agent deed het (0731ea17b); G1 (lijndienst op de strook met uitslag) is onduidelijk zonder het vergelijkdocument | revert 196a5d2f1 | | |

Bekend rood, niet van mij: coop_coverage_audit_test mist dedupeguard.js en parkedsyncguard.js (van #1590 en #1591).
