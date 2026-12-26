# Fase 0: metingen

## Proef 1: gebakken stad, rijproef (26-12)

Opstelling: Apple M5, 16 GB, 1920x1080, vsync uit, 90 s met 25 m/s over een vaste route. De machine had
tijdens de runs een belasting van 10 tot 12 door andere sessies. Geen verkeer, mensen of spellogica.
Dit zegt dus niets over de mediane speler-pc en is niet te vergelijken met de JavaScript-game.

| run | p50 | p99 | max | > 50 ms | > 100 ms | GPU gem. | geheugen (proces / video) | laden |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 4,1 ms | 17,2 ms | 156 ms | 4 | 2 | 3,8 ms | 648 / 494 MB | 4,0 s |
| 2 | 4,2 ms | 16,9 ms | 34 ms | 0 | 0 | 4,0 ms | 598 / 494 MB | 3,2 s |
| 3 | 8,0 ms | 34,0 ms | 151 ms | 10 | 5 | 14,4 ms | 509 / 502 MB | 3,2 s |

- Run 3 is veel slechter, vooral aan de GPU-kant. De oorzaak is niet onderzocht (mogelijk ander GPU-gebruik).
  De norm (p99 20 ms, geen beeld boven 50 ms) is dus **nog niet bewezen**.
- Bakken: 203 tiles, 129.109 gebouwrijen (gelijk aan de index), 20,5 miljoen hoekpunten, 4,8 s.
- Schijf: 590 MB ongecomprimeerd, ongeveer 100 MB met gzip. Voor de hele provincie moet de opslag compacter.
- Niet gedaan: hoogteprofiel van wegen, terrein, gevels en details, bruggen en tunnels.

## Draaien

```bash
dotnet run --project tools/Gde.Baker -c Release -- <gebouwde wereld>/ data/city
```

```bash
/Applications/Godot_mono.app/Contents/MacOS/Godot --path src/Gde.Game -- --bench=90
```
