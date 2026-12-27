# 0107 - Mensen als GPU-instanties met een posetextuur

- **Status:** voorgesteld (gebouwd op `godot/main`; de eigenaar bevestigt)
- **Datum:** 2026-12-27
- **Spec:** `godot/src/Gde.Game/Characters/`
- **Gerelateerd:** [0052](0052-kleding-als-modulaire-delen-op-het-gedeelde-skelet.md)

## Context

Tientallen geanimeerde mensen tegelijk, met kleding uit losse delen (plan, proef 2).

## Besluit

`CharacterRig` leest de modellen van `game/models/mensen` en bakt elke clip vooraf tot botmatrices in een textuur. `character.gdshader` doet de skinning. `CharacterRenderer` tekent één `MultiMesh` per romp, lichaamsdeel en detailniveau (3 niveaus; het verste zonder schaduw), met kleur en framerij per instantie. Niets daarvan gaat over het netwerk: elke kant leidt het uiterlijk af uit de seed.

## Afgewezen

- **`Skeleton3D` met `AnimationTree` per mens (native):** een node en een skinningpas per persoon; schaalt niet naar een drukke straat. Niet gemeten in deze repo.
- **Vertexanimatietextuur per model:** een textuur per combinatie van kledingdelen.
- **Stilstaande of billboardfiguren in de verte:** zichtbaar minder; detailniveaus volstaan voorlopig.

## Gevolgen

- Geen ragdoll, IK of vrije mengbomen; alleen de gebakken clips met een korte overgang. Wat de JavaScript-game daarmee doet (0051, 0065), vraagt nog een eigen oplossing.
