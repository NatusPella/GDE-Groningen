using Gde.Game.Controls;
using Gde.Game.Settings;
using Gde.Game.Touch;
using Gde.Settings;
using Godot;

namespace Gde.Game;

/// <summary>
/// Playing on a touch screen: the overlay (Touch/TouchControls.cs), which buttons it offers at this moment, a tap on
/// the prompt or the minimap, and the button back out of a screen.
/// </summary>
public partial class Main
{
    private TouchControls? _touch;
    private Button? _touchBack;
    private Livelihood.CareerFilms? _momentFilms;

    // the screen stays on while the game runs and fills the whole display
    private void HoldScreen()
    {
        DisplayServer.ScreenSetKeepOn(true);
        if (_vrAsked) return;
        SettingsApplier.Screen(new SettingsStore(ProjectSettings.GlobalizePath("user://settings.json")).Current);
    }

    // fingers and a pad: both after the input of this computer exists
    private void SetupTouch(Dictionary<string, string> args)
    {
        AddChild(ScreenKeyboard.Create(_input, T));
        MouseGrab.Touching = () => _input.Touching;
        // --touch plays fingers with the mouse, to see and try the buttons on a desktop
        if (args.ContainsKey("--touch"))
        {
            _input.Pretend = true;
            Input.EmulateTouchFromMouse = true;
        }
        else if (!DisplayServer.IsTouchscreenAvailable()) return;
        AddTouch();
    }

    // the film curtain lets this layer stay: without its button a finger cannot skip a film
    private const int PlayLayer = 5, SheetLayer = 9, FilmLayer = 28;
    private CanvasLayer? _touchLayer;
    private const ulong FilmGapMs = 1500;
    private ulong _filmEnds;

    private void AddTouch()
    {
        var layer = _touchLayer = new CanvasLayer { Layer = PlayLayer };
        layer.AddToGroup(TouchControls.Layers);
        AddChild(layer);
        layer.AddChild(_touch = TouchControls.Create(T));
        _touch.Looked += drag =>
        {
            var (yaw, pitch) = LookSigns.Drag(drag.X, drag.Y);
            // in the taxi or the train of a film the head turns, indoors the camera of the room does
            if (_director?.Filming ?? false) _director.Turn(yaw, pitch);
            else if (_room is { Open: true }) _room.Look(yaw, pitch);
            else
            {
                _horizon.Looked();
                _cameraYaw += yaw;
                _cameraPitch = Math.Clamp(_cameraPitch + pitch, MinPitch, 1.2);
            }
        };
        _touch.Pointed += drag =>
        {
            if (_wheel.Open) _wheel.Point(drag);
            else if (_ring.Open) _ring.Point(drag);
        };
        _touch.Contexts = TouchContexts;
        _touch.Sheet = TouchSheet;
        _touch.Tapped = TapGame;

        var above = new CanvasLayer { Layer = 29 };
        above.AddToGroup(TouchControls.Layers);
        AddChild(above);
        var corner = new MarginContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        above.AddChild(corner);
        // without this it is only as big as the button, and the button then stands top left over the title
        corner.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        Ui.SafeArea.Pad(corner, Ui.Inset.Device, 16);
        _touchBack = Ui.UiTheme.Button(T("touch.back"), GoBack);
        _touchBack.Icon = Ui.Icons.Get(Gde.Ui.TouchSpace.Icons["touch.back"], 32);
        _touchBack.FocusMode = Control.FocusModeEnum.None;
        _touchBack.SizeFlagsHorizontal = Control.SizeFlags.ShrinkEnd;
        _touchBack.SizeFlagsVertical = Control.SizeFlags.ShrinkBegin;
        _touchBack.CustomMinimumSize = new Vector2(180, 126);
        _touchBack.Visible = false;
        corner.AddChild(_touchBack);
    }

    private void UpdateTouch(bool playing)
    {
        // "Aan" also gives a screen without fingers the buttons
        _input.TouchChoice = _options.Touch;
        if (_touch is null && _options.Touch == TouchMode.On) AddTouch();
        if (_touch is null) return;
        _touch.Style(_options.TouchSize, _options.TouchFade);
        var used = _input.Touching;
        var film = (_director?.Filming ?? false) || (_momentFilms?.Playing ?? false) || (_credits?.Playing ?? false);
        // between two films of one story there is a blink without one: the finger on "Overslaan" must not be let go there
        if (film) _filmEnds = Time.GetTicksMsec() + FilmGapMs;
        film |= Time.GetTicksMsec() < _filmEnds;
        // a film streams the world of its next shot: its button stays while nothing else is ready
        used &= _ready || film;
        var layout = !used || _hud!.MenuOpen ? TouchControls.Layout.Hidden
            : film ? TouchControls.Layout.Film
            // indoors one walks too; while the talk in the flat plays there is only the button to skip it
            : _room is { Staging: true } ? TouchControls.Layout.Film
            : playing && _warm <= SettleFrames && !(_credits?.Playing ?? false) && !(_lookout?.Active ?? false) && !(_sheet?.Visible ?? false) && !_counter.IsOpen && _rebind is null
                ? TouchControls.Layout.Play : TouchControls.Layout.Hidden;
        // the skip button of a film lies over its black fades and loading cards, or nobody finds it
        _touchLayer!.Layer = layout == TouchControls.Layout.Film ? FilmLayer : _touch.SheetOpen || _room is { Open: true } ? SheetLayer : PlayLayer;
        _touch.Mode(layout, _driving || (_transport?.Cab ?? false));
        // in the tower one leaves by a door; in any other home the menu button is the way out, as Esc is
        _touch.Leaves = _room is { Open: true, Walkable: false };
        if (layout == TouchControls.Layout.Play) _touch.Offer(TouchGrid(), TouchExtra());
        _touchBack!.Visible = used && layout == TouchControls.Layout.Hidden && !_hud!.PauseOpen && (_hud!.Closable || (_nav?.Capturing ?? false) || (_sheet?.Visible ?? false)
            || _counter.IsOpen || _photo.Active || (_lookout?.Active ?? false) || _room is { Open: true } || _rebind is not null)
            // the creator has its own buttons where this one would stand
            && !(GetTree().GetFirstNodeInGroup(TouchControls.OwnWayBack) is Control own && own.IsVisibleInTree());
    }

    private (string Action, string Label) TouchButton(string action) =>
        (action, _input.Profile.Bindings.Catalog.Find(action) is { } def ? T(def.LabelKey) : action);

    // what takes the place of walking or driving: the buttons of a game, a boat or an aircraft
    private IReadOnlyList<(string Action, string Label)> TouchGrid()
    {
        if (_activities is { CapturesMovement: true } game) return game.TouchButtons;
        if (_craft is not { Active: true } craft) return [];
        if (craft.Choosing) return [TouchButton("menu_up"), TouchButton("menu_down"), TouchButton("menu_accept"), TouchButton("menu_cancel")];
        if (craft.Balloon is not null) return [TouchButton("air_up"), TouchButton("air_fast"), TouchButton("foot_interact")];
        if (craft.Craft is not { } flown) return [];
        return flown.Spec.Family == Gde.Vehicles.VehicleFamily.Boat
            ? [TouchButton("air_fast"), TouchButton("air_horn"), TouchButton("craft_engine"), ("vehicle_use", T("touch.leave"))]
            : [TouchButton("air_up"), TouchButton("air_down"), TouchButton("air_fast"), TouchButton("air_rudder_left"), TouchButton("craft_engine"),
                TouchButton("craft_gear"), TouchButton("craft_lights"), TouchButton("air_horn"), ("vehicle_use", T("touch.leave"))];
    }

    // what asks for an answer at once, above everything else
    private IReadOnlyList<(string Action, string Label)> TouchExtra()
    {
        var extra = new List<(string Action, string Label)>();
        for (var i = 1; i <= Math.Min(4, Choices); i++) extra.Add(TouchButton("choose_" + i));
        if (_hud!.Invited) extra.AddRange([TouchButton("activity_yes"), TouchButton("activity_no")]);
        if (OnTrain || OnJourney || _dialogue.Playing) extra.Add(("dialogue_skip", T("touch.skip")));
        if (_transport?.Flying ?? false) extra.AddRange([TouchButton("air_up"), TouchButton("air_down"), TouchButton("foot_use"), TouchButton("duty_stop")]);
        if ((_sideJobs?.Controller.Busy ?? false) || (_transport?.Cab ?? false))
            extra.AddRange([TouchButton("service_start"), TouchButton("service_doors"), TouchButton("service_ticket"), TouchButton("service_stop"),
                TouchButton("duty_stop"), TouchButton("foot_vigilance")]);
        return extra;
    }

    // a finger beside the touch buttons: a button of the game, the minimap or the prompt answers to it
    private string? TapGame(Vector2 at)
    {
        if (ButtonUnder(GetTree().Root, at) is BaseButton button)
        {
            // the engine makes no click of a finger while playing, and a button of 4.8 does not take a made-up one of an
            // emulated mouse: it is pressed directly, so the game hears no mouse and stays on touch
            if (!button.Disabled)
            {
                if (button.ToggleMode) button.ButtonPressed = !button.ButtonPressed;
                button.EmitSignal(BaseButton.SignalName.Pressed);
            }
            return "";
        }
        if (Under<Map.Minimap>(GetTree().Root, at) is not null)
        {
            TapAction("map_toggle");
            return "";
        }
        if (TapPrompt(at) is { } done) return done;
        if (_hud?.PromptUnder(at) is not { } word) return null;
        var live = TouchContexts();
        var action = _input.Profile.Bindings.Catalog.Actions
            .Where(a => live.Contains(a.Context) && word.Length > 0 && T(TouchWords.Key(a)) == word)
            .Select(a => a.Id).FirstOrDefault();
        // held, not tapped: some things ask to keep the key down
        return action ?? (_driving ? "vehicle_interact" : "foot_interact");
    }

    private static void TapAction(string action)
    {
        foreach (var down in (ReadOnlySpan<bool>)[true, false])
            Input.ParseInputEvent(new InputEventAction { Action = GameInput.ActionName(action), Pressed = down, Strength = down ? 1 : 0 });
    }

    private static BaseButton? ButtonUnder(Node node, Vector2 at) => Under<BaseButton>(node, at);

    // the last drawn lies on top
    private static T? Under<T>(Node node, Vector2 at) where T : Control
    {
        if (node is CanvasLayer { Visible: false } || node is CanvasItem { Visible: false } or CanvasItem { VisibilityLayer: 0 } || node is TouchControls) return null;
        for (var i = node.GetChildCount() - 1; i >= 0; i--)
            if (Under<T>(node.GetChild(i), at) is { } found) return found;
        return node is T hit && hit.GetGlobalRect().HasPoint(at) ? hit : null;
    }

    private IReadOnlyList<string> TouchContexts()
    {
        var live = new List<string> { _driving ? "vehicle" : "foot", "global" };
        if (_driving && MyVehicle is { Spec.HasImplements: true }) live.Add("tractor");
        if ((_craft?.Active ?? false) || (_transport?.Flying ?? false)) live.AddRange(["craft", "air"]);
        if ((_sideJobs?.Controller.Busy ?? false) || (_transport?.Cab ?? false)) live.Add("service");
        if (_activities?.CapturesMovement ?? false) live.AddRange(["activity", "minigame", "football", "carillon", "pancake"]);
        else if (_session.Activities.RunOf(Me) is { Done: false }) live.Add("activity");
        if (Choices > 0) live.Add("choice");
        if (_director?.Filming ?? false) live.Add("dialogue");
        return live;
    }

    // the stick and the buttons in view cover the rest
    private IReadOnlyList<(string Action, string Label)> TouchSheet(IReadOnlyList<string> live) =>
        [.. _input.Profile.Bindings.Catalog.Actions
            .Where(a => a.Group != "movement" && a.Id is not ("pause" or "map_self" or "foot_interact" or "vehicle_interact" or "foot_attack" or "foot_wheel" or "vehicle_wheel" or "vehicle_horn"))
            // talking, answering and a choice may come at any time
            .Where(a => live.Contains(a.Context) || a.Context == "dialogue")
            .Where(a => a.Context != "choice" || a.Id[^1] - '0' <= Choices)
            .Select(a => (a.Id, T(a.LabelKey)))];
}
