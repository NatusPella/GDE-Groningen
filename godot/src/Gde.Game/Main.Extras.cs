using Gde.Core;
using Gde.Game.Driving;
using Gde.Game.Photo;
using Gde.Game.Touch;
using Gde.Pedestrians;
using Gde.Vehicles;
using Godot;

namespace Gde.Game;

/// <summary>The action wheel and the photo mode.</summary>
public partial class Main
{
    private const double WheelHoldSeconds = 0.35;

    private ActionWheel _wheel = null!;
    private PhotoMode _photo = null!;
    private double _viewHeld = -1;

    private void SetupExtras()
    {
        var layer = new CanvasLayer { Layer = 6 };
        AddChild(layer);
        layer.AddChild(_wheel = new ActionWheel());
        AddChild(_photo = PhotoMode.Create(this, T));
        _photo.Leaving += () => _photo.Leave(_camera);
        _photo.Shot += Photograph;
    }

    private TouchControls? _touch;

    // fingers and a pad: both after the input of this computer exists
    private void SetupTouch(Dictionary<string, string> args)
    {
        AddChild(ScreenKeyboard.Create(_input, T));
        if (!DisplayServer.IsTouchscreenAvailable() && !args.ContainsKey("--touch")) return;
        AddTouch();
    }

    private void AddTouch()
    {
        var layer = new CanvasLayer { Layer = 5 };
        AddChild(layer);
        layer.AddChild(_touch = TouchControls.Create(T));
        _touch.Looked += drag =>
        {
            _cameraYaw -= drag.X * 0.005;
            _cameraPitch = Math.Clamp(_cameraPitch + drag.Y * 0.004, MinPitch, 1.2);
        };
        _touch.Pointed += drag => { if (_wheel.Open) _wheel.Point(drag); };
        _touch.Contexts = TouchContexts;
        _touch.Sheet = TouchSheet;
    }

    private IReadOnlyList<string> TouchContexts()
    {
        var live = new List<string> { _driving ? "vehicle" : "foot", "global" };
        if (_driving && MyVehicle is { Spec.HasImplements: true }) live.Add("tractor");
        if (_craft?.Active ?? false) live.AddRange(["craft", "air"]);
        if (_sideJobs?.Controller.Busy ?? false) live.Add("service");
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

    private void TakePhoto()
    {
        _audio?.PlaySfx("camera_sluiter");
        _hud?.SetMenu(false);
        _wheel.Cancel();
        MouseGrab.Capture();
        _photo.Enter(_camera);
    }

    /// <summary>True when the wheel has the input.</summary>
    private bool ExtraInput(InputEvent happened)
    {
        if (_wheel.Open)
        {
            if (happened is InputEventMouseMotion motion) _wheel.Point(motion.Relative);
            else if (_input.Released(happened, "foot_wheel") || _input.Released(happened, "vehicle_wheel")
                || _radioWheel && _input.Released(happened, "vehicle_radio_next")
                || _interactWheel && _input.Released(happened, _heldKey)) _wheel.Release();
            else if (_input.Pressed(happened, "pause")) _wheel.Cancel();
            // the stations came from a choice on the wheel: no key is held, so a click chooses
            else if (_radioWheel && (happened is InputEventMouseButton { ButtonIndex: MouseButton.Left, Pressed: true } || happened.IsActionPressed("ui_accept"))) _wheel.Release();
            return true;
        }
        if (Capturing || _hud!.MenuOpen) return false;
        if (_input.Pressed(happened, "photo_mode")) TakePhoto();
        else if (_input.Pressed(happened, _driving ? "vehicle_wheel" : "foot_wheel"))
        {
            (_radioWheel, _interactWheel) = (false, false);
            _wheel.Show(WheelItems());
        }
        else return false;
        return true;
    }

    // on a pad there is no button left: holding the map button opens the wheel, a tap still opens the map
    private void UpdateExtras(double delta)
    {
        if (_hud is null) return;
        UpdateRadioKey(delta);
        var playing = _ready && !_hud.MenuOpen && !_photo.Active && !(_nav?.Capturing ?? false) && !(_sheet?.Visible ?? false) && !_counter.IsOpen
            && !(_director?.Filming ?? false);
        // "Aan" also gives a screen without fingers the buttons
        if (_touch is null && _options.Touch == Gde.Settings.TouchMode.On) AddTouch();
        _touch?.Style(_options.TouchSize, _options.TouchFade);
        _touch?.Mode(playing && _options.Touch != Gde.Settings.TouchMode.Off, _driving);
        var held = _input.Device == Controls.InputDevice.Pad && _input.Held("map_toggle") && !_photo.Active && !_hud.MenuOpen;
        _viewHeld = held ? Math.Max(0, _viewHeld) + delta : -1;
        if (held && _viewHeld >= WheelHoldSeconds && !_wheel.Open)
        {
            _nav?.CloseAll();
            (_radioWheel, _interactWheel) = (false, false);
            _wheel.Show(WheelItems());
        }
        if (!_wheel.Open) return;
        var (x, y) = _input.RightStick();
        _wheel.Stick(new Vector2((float)x, (float)y));
        if (_viewHeld < 0 && !_radioWheel && !_interactWheel && _input.Device == Controls.InputDevice.Pad) _wheel.Release();
    }

    private double _ate = double.NegativeInfinity;

    // the best thing to eat or drink from the bag, without opening it
    private void EatSomething()
    {
        if (Now - _ate < Gde.Economy.QuickEat.Cooldown) return;
        var shops = _session.Economy.Shop;
        var bag = _session.Economy.Catalog.Items.Values.Where(i => i.Kind == "food").Select(i => (i.Id, i.Health, shops.Food(Me, i.Id)));
        if (Gde.Economy.QuickEat.Pick(bag, _combat?.HealthPercent ?? 100) is not { } food)
        {
            _hud?.Say("moves.eat.none");
            return;
        }
        _ate = Now;
        Send(new Gde.Economy.EatCommand(Me, food));
    }

    // the fixed sentences and emotes of playing together (multiplayerphrasesradial.js); never free text
    private void ShowPhraseWheel(bool emotes)
    {
        if (_lan is not { Online: true } lan) return;
        var items = new List<(string, Action)>();
        for (var i = emotes ? Gde.Game.Multiplayer.Phrases.FirstEmote : 0; i < (emotes ? Gde.Game.Multiplayer.Phrases.Count : Gde.Game.Multiplayer.Phrases.FirstEmote); i++)
        {
            var number = (byte)i;
            items.Add((T("multiplayer.phrase." + i), () => lan.Submit(new Gde.Game.Multiplayer.SayCommand(lan.Me, number))));
        }
        if (emotes)
            items.Add((T("wheel.sentences.goal"), () =>
            {
                if (_session.Map.Waypoint(Me) is { } goal) lan.Submit(new Gde.Game.Multiplayer.PingCommand(lan.Me, Gde.Game.Multiplayer.PingKind.Goal, goal));
                else _hud?.SayText(T("multiplayer.goal.none"));
            }));
        items.Add((T(emotes ? "wheel.sentences" : "wheel.sentences.emotes"), () => ShowPhraseWheel(!emotes)));
        // opened from a choice on the wheel: a click chooses
        _radioWheel = true;
        _interactWheel = false;
        _wheel.Show(items, "users-three");
    }

    private bool _radioWheel;
    private double _radioKey = -1;

    // a tap on the radio key tunes on, holding it opens the station wheel
    private void UpdateRadioKey(double delta)
    {
        if (_radioKey < 0) return;
        if (!Held("vehicle_radio_next"))
        {
            _radioKey = -1;
            _audio?.StepChannel(1);
        }
        else if ((_radioKey += delta) >= Audio.RadioCards.WheelHoldSeconds)
        {
            _radioKey = -1;
            ShowRadioWheel();
        }
    }

    // the stations on a wheel of their own, the last wedge is off; only this player hears it
    private void ShowRadioWheel()
    {
        if (_audio is not { } audio) return;
        var channels = audio.Channels.Take(13).ToList();
        var items = channels
            .Select(c => (T(c.Name), (Action)(() => TuneTo(c.Id))))
            .ToList();
        items.Add((T("wheel.radio.off"), () => TuneTo(null)));
        _radioWheel = true;
        if (_hud is { } hud && !hud.Settings.SeenLessons.Contains(WheelLesson, StringComparison.Ordinal))
            hud.Change(s => s with { SeenLessons = s.SeenLessons + WheelLesson });
        // a station has no word of its own here
        _wheel.Show(items, "music-notes");
        _wheel.Emblems([.. channels.Select(c => Emblem(c.Id))]);
    }

    /// <summary>A station, or off with null. On foot nothing plays yet, so the card says what was chosen.</summary>
    private void TuneTo(string? channel)
    {
        if (_audio is not { } audio) return;
        if (channel is null) audio.RadioWanted = false;
        else if (audio.SelectChannel(channel)) audio.RadioWanted = true;
        else return;
        if (!_driving) ShowRadioCard();
    }

    private static (string Icon, Color Back, Color Ink) Emblem(string channel)
    {
        var (icon, back, ink) = channel switch
        {
            "gmusic" => ("waveform", "0e6b3c", "f3ead3"), "nachtstreek" => ("moon", "1f2a3a", "f3ead3"),
            "nachtjazz" => ("star", "1b1d22", "c9a0e0"), "wierde" => ("tree", "5a8445", "f3ead3"),
            "tokkie" => ("lightning", "ff5fb4", "1d1b17"), "ruis" => ("broadcast", "55524c", "d8d4c8"),
            "noordkust" => ("anchor", "2c7790", "f3ead3"), "stadion" => ("soccer-ball", "f9c80e", "1d1b17"),
            "veenvuur" => ("fire", "1d1b17", "f9c80e"), _ => ("music-notes", "4d483c", "d8d4c8"),
        };
        return (icon, new Color(back), new Color(ink));
    }

    private List<(string, Action)> WheelItems()
    {
        var items = new List<(string, Action)>();
        void Add(string key, Action action) => items.Add((T(key), action));
        if (_driving && MyVehicle is { } mine)
        {
            Add("wheel.camera", () => _cabinCamera = !_cabinCamera);
            if (_sideJobs?.Controller.OnBus == true) Add("wheel.kneel", _sideJobs.Controller.Kneel);
            Add("wheel.hold", () => ToggleHold(mine));
            Add("wheel.highbeam", () => Send(new ToggleHighBeam(Me)));
            Add("wheel.hazards", () => Send(new ToggleHazards(Me)));
            if (Gearbox.Tops(mine.Spec) is not null) Add("wheel.gearbox", () => Send(new SetGearbox(Me, !mine.Manual)));
            if (mine.Spec.Hitch is not null || mine.Spec.Id == "quad" || mine.Spec.Id.StartsWith("trekker", StringComparison.Ordinal)) Add("wheel.trailer", () => Send(new ToggleTrailer(Me)));
        }
        else
        {
            Add("wheel.greet", () => Send(new GreetCommand(Me)));
            Add("wheel.jump", () => _jumpPressed = true);
            Add("wheel.view", ToggleFirstPerson);
        }
        Add("wheel.eat", EatSomething);
        if (_audio is not null) Add("wheel.radio", ShowRadioWheel);
        if (_lan is { Online: true }) Add("wheel.sentences", () => ShowPhraseWheel(false));
        Add("wheel.photo", TakePhoto);
        Add("wheel.map", () => _nav?.OpenMap());
        return items;
    }
}
