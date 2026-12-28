# 0117 - Figuren dichtbij: AnimationTree en TwoBoneIK3D, het resultaat in de posetextuur

- **Status:** besloten (eigenaar, 28-12: AnimationTree en inverse kinematica voor de figuren)
- **Datum:** 2026-12-28
- **Spec:** `godot/src/Gde.Game/Characters/NearBodies.cs`, `godot/src/Gde.Game/Characters/CharacterRenderer.cs`,
  `godot/src/Gde.Game/Characters/CharacterRagdolls.cs`
- **Gerelateerd:** [0107](0107-figuren-gpu-instancing.md)

## Context

Figuren zijn instanties met GPU-skinning uit een gebakken posetextuur (0107): goedkoop, maar zonder Skeleton3D, dus
zonder AnimationTree en zonder SkeletonModifier3D. Op trappen en hellingen zakken voeten door de grond.

## Besluit

- Wie binnen 9 m van de camera is (hooguit 8 tegelijk, niet liggend, niet zwemmend) krijgt een Skeleton3D zonder mesh
  met een AnimationTree (drie clips van het lijf en de clip van het bovenlijf) en een TwoBoneIK3D voor de benen.
- De pose gaat als rij in de bestaande live-posetextuur. De figuur blijft dezelfde instantie met dezelfde kleding, dus
  er is geen tweede weg om mensen te tekenen.
- Welke clips met welk gewicht blijft bij `Gde.Anim.Animator` (zonder engine getest, gelijk aan de JavaScript-game).
  De AnimationTree mengt alleen.
- IK werkt alleen als de grond onder een voet afwijkt van de grond onder de figuur; op vlak land staat de modifier uit.
- De voet hangt in dit skelet aan het scheenbeen (in het pakket aan de wortel), zodat het been een keten is.

## Kosten

Gemeten in de catalogus (`--catalogue=<map> --only=trap`, Windows, debugbouw): ongeveer 150 µs per figuur per frame,
dus ongeveer 1,2 ms bij acht figuren dichtbij; verder weg niets.

## Nog niet

Handen op stuur en fietsstuur komen uit de gebakken rijhoudingen per voertuig (`RideSeats`), niet uit IK. Handen op
losse voorwerpen via IK is niet gebouwd.

## Afgewezen

- Alle figuren als Skeleton3D met skinned mesh: kost het voordeel van 0107.
- Een tweede, apart getekende figuur dichtbij: kleding en gezichten twee keer bouwen, met zichtbare verschillen.
- IK zelf rekenen (`PoseSkeleton.Reach`) voor de voeten: goedkoper te krijgen, maar de eigenaar vraagt Godots eigen
  middelen en godot/AGENTS.md zegt native waar dat kan.
