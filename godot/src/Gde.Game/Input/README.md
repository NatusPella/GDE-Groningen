# Invoer (`Gde.Game.Controls`)

Acties staan in `data-src/input/actions.json`, teksten in `text/input.nl.json`, trillingen in
`data-src/input/haptics.json`. De keuzes van de speler staan per apparaat in `user://input.json` (alleen
de verschillen met de standaard), niet in de save. Geen module leest nog zelf `Key`, `JoyButton` of
`MouseButton`.

**Aangesloten op alle modules.** Nog niet: toetsnamen in spelteksten via `Glyphs.Expand`, trillingen, en proberen met een controller. De motorloze delen zijn getest
(`tests/Gde.Tests/InputTests.cs`); `GameInput`, `KeyCap` en `RebindScreen` zijn alleen gebouwd.

## Aansluiten

1. `Main` maakt als eerste kind `var input = new GameInput(); AddChild(input);` en geeft het door.
2. Elk beeld: `input.Suppressed = pauzemenu open` (zie onderaan). Het besturingsscherm hoeft niets:
   `BeginCapture` slikt de invoer zelf.
3. `input.PadLost += () => pauzemenu openen + melding input.pad_lost`.
4. `input.Changed += hints opnieuw opbouwen`.
5. Pauzemenu, knop Besturing: `var s = new RebindScreen(input, texts); s.Closed += s.QueueFree; AddChild(s);`
6. Na `SetMenu(true)` de eerste knop `GrabFocus()` geven; D-pad, stick, A en B werken dan via `ui_*`.

Voorrang als meer modules dezelfde knop willen (wie hem gebruikt, roept `SetInputAsHandled` aan):
rebind-scherm, menu/kaart/telefoon, gesprek, minigame, keuze, activiteit, binnenruimte, gevecht,
te voet/voertuig, algemeen (kaart, telefoon, pauze).

## Per module

**Main.cs**
- `Held(Key.W/S/A/D/Space)` in `Simulate`: `var (throttle, steer, brake) = input.Drive();` naar `DriveCommand`.
- `Walk`: `var (side, forward) = input.Move();`, hoek `Atan2(-side, forward)` (nu is links positief),
  tempo keer de lengte van de vector (maximaal 1); rennen is `input.Held("foot_run")`.
- Muiskijken: `var (yaw, pitch) = input.Look(motion);` en optellen. Elk beeld daarnaast `input.Look(delta)`.
- `_UnhandledInput`: `input.Pressed(e, "pause")`, `"foot_interact"`/`"vehicle_interact"`, `"dialogue_skip"`,
  `"vehicle_radio_prev"`/`"_next"`, `"foot_use"`/`"vehicle_use"` (missie), `"choose_1"`..`"choose_4"`.
- `Sound`: claxon `input.Held("vehicle_horn")`, gas `input.Drive().Throttle`.
- `--demo`: gas op 1 zetten naast `input.Drive()`.
- Trillen: `Shake("impact", hit.Strength)` bij `VehicleImpact`, `"enter"` bij in- en uitstappen, `"money"`,
  `"hurt"`, `"pass"`/`"fail"` bij missies; `Heartbeat(sterren, delta)`; `Rough(sterk, zwak)` op zand en gras.

**Ui/Hud.cs** `ui.enter`, `ui.exit`, `ui.start_mission`, `ui.help_foot`, `ui.help_drive` vervangen door
`input.hint.*` en door `input.Glyphs.Expand(tekst, k => texts[new TextKey(k)], "foot" of "vehicle")`.
Een toets in beeld is een `KeyCap` (`cap.Show(glyph, woorden)`, glyph uit `input.Glyphs.Of(actie)`).
Muisstand bij openen blijft zoals nu.

**Alle teksten met `{E}`, `{O}`, `{RMB}`** (economy en andere): door `Glyphs.Expand` halen met de context
waarin ze getoond worden. Opmaakgaten als `{0}` blijven staan. Vaste toetsnamen in andere tekstbestanden
(bijvoorbeeld "E: instappen") worden tokens.

**Combat/CombatView.cs** muisknoppen worden `foot_attack` (loslaten met `input.Released`), `foot_block`
(`input.Held`, werkt dan ook met één tik), `foot_weapon_next`/`_prev`; cijfers `foot_weapon_1`..`4`, P
`foot_passive`, E `foot_interact` (oprapen). Trillen: `"shot"`, `"melee"`, `"hurt"`.

**Activities/ActivitiesView.Input.cs** `Down(Key.x)` wordt `input.Held(actie)`, `Axis` het verschil van twee
`input.Strength`; de linkerstick erbij via `input.LeftStick()`.

| Nu | Actie |
|---|---|
| F, Tab, G, O, J, N bij een plek | `foot_use`, `activity_next`, `activity_difficulty`, `activity_option`, `activity_yes`, `activity_no` |
| Spatie, C, R (carbid), Shift | `minigame_primary`, `minigame_secondary`, `minigame_alt`, `minigame_grab` |
| W A S D | `minigame_up`, `minigame_left`, `minigame_down`, `minigame_right` |
| 1-3 (schijf) | `minigame_pick_1`..`3` |
| 1-8 (carillon) | `carillon_bell_1`..`8`, stoppen `carillon_quit` |
| 1-3 en Q W E R (pannenkoek) | `pancake_pan_1`..`3`, `pancake_topping_1`..`4`, stoppen `pancake_quit` |
| Backspace | `minigame_quit` |

**Interiors/InteriorController.cs** Ctrl `input.Held("foot_sneak")`; `Press(Key)` wordt `Press(InputEvent)`
met `foot_talk`, `foot_strike`, `foot_interact`, `foot_lookout` (met `foot_run` ingehouden: waarschuwen),
`foot_use` (intrappen).

**Services/ServicesView.cs** `SirenKey` vervalt: `input.Pressed(e, "vehicle_siren")`; hint via `Expand`.

**Map/MapScreen.cs** A, B, X, Y en Delete/Home: `map_pick`, `map_back`, `map_clear`, `map_self`;
`GetJoyAxis` wordt `input.LeftStick()` en `input.RightStick().Y`; wiel `map_zoom_in`/`_out`, muisslepen en
klikken blijven muisevents.

**Map/NavigationUi.cs** M `map_toggle`, T `phone_toggle`, Esc `menu_cancel`; muisstand blijft.

**Phone/PhoneScreen.cs** knoppen werken via `ui_*`; bij openen de eerste knop `GrabFocus()`; tabbladen op
`menu_prev`/`menu_next`, sluiten op `menu_cancel`.

**Dialogue.cs** verandert niet; wie `Skip()` aanroept gebruikt `dialogue_skip`.

**Audio, Multiplayer, Transit, Countryside, Wardrobe** lezen nu geen invoer. Nieuwe acties komen in
`actions.json` met een naam in `input.nl.json`. In multiplayer is invoer lokaal: elke speler heeft zijn
eigen indeling en alleen commando's gaan over het net.

`Suppressed` zet `Held`, `Strength` en de sticks stil (`Pressed` werkt door). Zet hem daarom alleen aan voor
het pauzemenu; bij een open kaart of telefoon stuurt `Main` zelf geen rij- en loopcommando's, zoals nu, en
kan de kaart de sticks gewoon lezen.

## Ontbreekt nog ten opzichte van de JavaScript-game

Actiewiel, aanraakbediening en schermtoetsenbord, vliegen (heli, vliegtuig, duif, trein, boot), een aparte
indeling voor fiets en motor, LT-combinaties, looprichting vasthouden met één tik, meer dan één toets per
actie instellen, afbeeldingen van de knoppen uit de ontwerpset, en de acties die in de port nog niet
bestaan (springen, bukken, handschakelen, emotes, snelle zinnen).
