# 0131 - Terugval op OpenGL bij een oude videodriver

- **Status:** besloten
- **Datum:** 2027-01-01
- **Spec:** `.specs-fire/standards/publicatie.md`; issue #2047

## Context

Een driver van voor Vulkan 1.1 weigert de shaders (`VkResult -1000012000`), waarna het spel crasht.

## Besluit

1. Het spel herkent de oude API-versie of de mislukte pipelines en start zelf een proefrun met `--rendering-driver opengl3`.
2. Pas als die run beeld geeft, komt de keuze in `user://renderer.cfg`, dat de engine bij elke start zelf leest (`project_settings_override`). Een renderer die niet werkt kan een speler zo niet buitensluiten.
3. Instelling Renderer (Automatisch, Vulkan, OpenGL). Bij Automatisch krijgt Vulkan na een nieuwere driver weer een kans.
4. Crasht het spel voordat eigen code draait, dan biedt de launcher "Start met OpenGL".
5. Onder OpenGL zijn eigen instantiegegevens halve floats: wat gehele getallen boven 2048 of fijne breuken nodig heeft, gaat via een datatextuur, de instantiekleur of de transform.

## Afgewezen

- **OpenGL voor iedereen op de desktop:** het beeld is eenvoudiger (geen gloed, SSAO, mist, SSR).
- **Alleen op de versie van Vulkan kijken:** ook nieuwere drivers kunnen shaders weigeren.
- **Vulkan opnieuw proberen zonder proefrun:** dat geeft herstartlussen.

## Gevolgen

- Samen spelen: per computer; niets in protocol of voortgang.
- Op OpenGL duurt de eerste keer laden langer: shaders worden dan synchroon gebouwd en daarna bewaard.
