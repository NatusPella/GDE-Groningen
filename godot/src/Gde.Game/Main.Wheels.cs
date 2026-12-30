using Gde.Combat;
using Gde.Game.Ui;
using Gde.Ui;
using Godot;

namespace Gde.Game;

/// <summary>
/// The wheel of the radio stations and the wheel of weapons and food, both on <see cref="RingWheel"/>. A tap on the same key keeps
/// the quick switch. Everything here is of the local player: in playing together each player has their own wheel.
/// </summary>
public partial class Main
{
    private RingWheel _ring = null!;
    private readonly HoldKey _radioHold = new(), _weaponHold = new();
    // the key that holds the wheel open: letting it go chooses; null when the wheel came from a choice on another wheel
    private string? _ringKey;
    private string _radioAction = "", _weaponAction = "";
    private bool _ringDriving, _ringWeapons;
    private readonly Dictionary<string, string> _lastOfGroup = [];
    private string _weaponNow = "fists", _weaponBefore = "fists";

    private void SetupRing(CanvasLayer layer)
    {
        layer.AddChild(_ring = new RingWheel());
        _ring.Chose += (group, at) =>
        {
            if (_ringWeapons && _ringSectors.FirstOrDefault(s => s.Group == group)?.Choices.ElementAtOrDefault(at) is { } choice) _lastOfGroup[group] = choice.Name;
        };
    }

    private IReadOnlyList<RingSector> _ringSectors = [];

    /// <summary>True when the key starts a tap or a hold of the radio key.</summary>
    private bool RadioKeyPressed(InputEvent happened)
    {
        var action = _driving ? "vehicle_radio_next" : "foot_radio";
        if (_audio is null || !_input.Pressed(happened, action)) return false;
        _radioAction = action;
        _radioHold.Press();
        return true;
    }

    /// <summary>
    /// True when the key belongs to the weapon wheel: Tab, or a shoulder button of a pad (a tap still switches). The mouse wheel
    /// and the number keys stay as they were, and Tab while aiming still takes the next target.
    /// </summary>
    private bool WeaponKeyPressed(InputEvent happened)
    {
        if (_combat is not { Downed: false } || Held("foot_block")) return false;
        var action = _input.Pressed(happened, "foot_aim_next") ? "foot_aim_next"
            : happened is not InputEventJoypadButton || _sitting ? null
            : _input.Pressed(happened, "foot_weapon_next") ? "foot_weapon_next"
            : _input.Pressed(happened, "foot_weapon_prev") ? "foot_weapon_prev" : null;
        if (action is null) return false;
        _weaponAction = action;
        _weaponHold.Press();
        return true;
    }

    private void UpdateWheels(double delta, bool playing)
    {
        var weapon = _session.Combat.View(Me).Weapon;
        if (weapon != _weaponNow) (_weaponBefore, _weaponNow) = (_weaponNow, weapon);
        if (!playing || _wheel.Open)
        {
            _radioHold.Cancel();
            _weaponHold.Cancel();
            _ring.Cancel();
            return;
        }
        if (_ring.Open)
        {
            // getting out, going down or starting a game takes the wheel away
            if (_driving != _ringDriving || (_combat?.Downed ?? false) || _ringWeapons && !WeaponsReady)
            {
                _ring.Cancel();
                return;
            }
            var (x, y) = _input.RightStick();
            _ring.Stick(new Vector2((float)x, (float)y));
            if (_ringKey is { } key && !_input.Held(key)) _ring.Release();
            return;
        }
        switch (_radioHold.Step(_radioHold.Waiting && _input.Held(_radioAction), delta))
        {
            case HoldKey.Result.Tap:
                _audio?.StepChannel(1);
                if (!_driving) ShowRadioCard();
                break;
            case HoldKey.Result.Open:
                ShowRadioWheel(_radioAction);
                break;
        }
        switch (_weaponHold.Step(_weaponHold.Waiting && _input.Held(_weaponAction), delta))
        {
            case HoldKey.Result.Tap:
                QuickSwitch();
                break;
            case HoldKey.Result.Open:
                if (WeaponsReady) ShowWeaponWheel(_weaponAction);
                break;
        }
    }

    // a tap: the shoulder buttons walk on as before, Tab goes back to what was in the hand before
    private void QuickSwitch()
    {
        if (!WeaponsReady) return;
        if (_weaponAction != "foot_aim_next") Send(new CycleWeaponCommand(Me, _weaponAction == "foot_weapon_next" ? 1 : -1));
        else if (_weaponBefore != _weaponNow && _session.Combat.Carried(Me).Any(c => c.Weapon.Id == _weaponBefore)) Send(new SelectWeaponCommand(Me, _weaponBefore));
        else Send(new CycleWeaponCommand(Me, 1));
    }

    private void ShowRing(IReadOnlyList<RingSector> sectors, string title, string mark, string? key, bool weapons)
    {
        (_ringSectors, _ringKey, _ringDriving, _ringWeapons) = (sectors, key, _driving, weapons);
        var pad = _input.Device == Controls.InputDevice.Pad;
        var hint = T((key is null ? "ring.hint.latched" : "ring.hint.hold") + (pad ? ".pad" : ""));
        _ring.Show(sectors, title, hint, mark, T("ring.none"), key is null);
    }

    // every station that can be picked now, and off; on foot it is the choice for the next ride
    private void ShowRadioWheel(string? key = null)
    {
        if (_audio is not { } audio) return;
        if (_hud is { } hud && !hud.Settings.SeenLessons.Contains(WheelLesson, StringComparison.Ordinal))
            hud.Change(s => s with { SeenLessons = s.SeenLessons + WheelLesson });
        var on = audio.RadioWanted ? audio.Channel : null;
        var air = audio.OnAir;
        var playing = air.Talk ? T("ring.radio.talk") : air.Jingle ? T("ring.radio.jingle") : air.Record is { } record ? string.Format(T("ring.radio.record"), record) : "";
        var sectors = audio.Channels.Take(13).Select(c =>
        {
            var (icon, back, ink) = Emblem(c.Id);
            var current = c.Id == on;
            return new RingSector(c.Id, [new RingChoice(T(c.Name), $"{c.Frequency} FM", RingSigns.Get(icon, ink), back, () => TuneTo(c.Id),
                Extra: current && playing.Length > 0 ? playing : T(new Gde.Core.TextKey($"audio.channel.{c.Id}.sub")))], current);
        }).ToList();
        sectors.Add(new RingSector("off", [new RingChoice(T("wheel.radio.off"), T("audio.card.off"), RingSigns.Get("speaker-x", UiTheme.Paper), UiTheme.SoftInk, () => TuneTo(null))], on is null));
        ShowRing(sectors, T("wheel.radio"), T(_driving ? "ring.radio.current" : "ring.radio.later"), key, false);
    }

    /// <summary>Six fixed places, so the hand learns them; more weapons of a kind are walked through within their place.</summary>
    private void ShowWeaponWheel(string? key = null)
    {
        var carried = _session.Combat.Carried(Me).ToList();
        var held = _session.Combat.View(Me).Weapon;
        var shops = _session.Economy.Shop;
        RingSector Group(string group, Func<WeaponDef, bool> belongs)
        {
            var mine = carried.Where(c => belongs(c.Weapon)).ToList();
            var choices = mine.Select(c => Choice(c.Weapon, c.Rounds)).ToList();
            var at = mine.FindIndex(c => c.Weapon.Id == held);
            var current = at >= 0;
            if (at < 0 && _lastOfGroup.TryGetValue(group, out var last)) at = choices.FindIndex(c => c.Name == last);
            if (at < 0) at = mine.FindIndex(c => c.Weapon.Kind == WeaponKind.Melee || c.Rounds > 0);
            return new RingSector(T("ring.weapons." + group), choices, current, at);
        }
        RingChoice Choice(WeaponDef w, int rounds)
        {
            var detail = w.Kind == WeaponKind.Melee ? "" : rounds > 0 ? string.Format(T("ring.weapons.rounds"), rounds) : T("ring.weapons.empty");
            var name = w.Index == 0 ? T("ring.weapons.fists") : T(w.Name);
            return new RingChoice(name, detail, WeaponIcon(w), UiTheme.Ink, () => Send(new SelectWeaponCommand(Me, w.Id)), w.Kind != WeaponKind.Melee && rounds == 0);
        }

        var food = _session.Economy.Catalog.Items.Values.Where(i => i.Kind == "food" && shops.Food(Me, i.Id) > 0).ToList();
        var health = _combat?.HealthPercent ?? 100;
        var best = Gde.Economy.QuickEat.Pick(food.Select(i => (i.Id, i.Health, shops.Food(Me, i.Id))), health);
        var meals = food.Select(i => new RingChoice(T(i.Name), string.Format(T("ring.food.count"), shops.Food(Me, i.Id)), RingSigns.Get("fork-knife", UiTheme.Paper), UiTheme.Green,
            () => Eat(i.Id), Extra: i.Health > 0 ? string.Format(T("ring.food.health"), i.Health) : "")).ToList();

        // clockwise from the top: empty hands, then by the number keys, food last
        var sectors = new List<RingSector>
        {
            Group("hands", w => w.Index == 0),
            Group("melee", w => w.Index > 0 && w.Slot == 1),
            Group("pistols", w => w.Slot == 2),
            Group("rifles", w => w.Slot == 3),
            Group("thrown", w => w.Slot == 4),
            new(T("ring.weapons.food"), meals, false, Math.Max(0, food.FindIndex(i => i.Id == best))),
        };
        ShowRing(sectors, T("wheel.weapons"), T("ring.weapons.current"), key, true);
    }

    private static (Texture2D?, Color) WeaponIcon(WeaponDef w) => w switch
    {
        { Index: 0 } => RingSigns.Get("hand", UiTheme.Paper),
        { Id: "waterpistool" } => RingSigns.Get("drop", UiTheme.Paper),
        { Kind: WeaponKind.Rocket } => RingSigns.Get("rocket", UiTheme.Paper),
        { Kind: WeaponKind.Throw } => RingSigns.Get("lightning", UiTheme.Paper),
        { Slot: 2 } => (Silhouette(Pistol), Colors.White),
        { Slot: 3 } => (Silhouette(Rifle), Colors.White),
        _ => RingSigns.Get("baseball", UiTheme.Paper),
    };

    // no icon set in the game has a gun in it: two plain shapes of our own
    private const string Pistol = "M24 70H232V118H150L140 138H112L98 200H52L70 118H24Z";
    private const string Rifle = "M8 108H120V92H176V108H248V130H176L168 150H144L140 130H104L88 176H40L64 130H8Z";
    private static readonly Dictionary<string, Texture2D?> Shapes = [];

    private static Texture2D? Silhouette(string path)
    {
        if (Shapes.TryGetValue(path, out var made)) return made;
        var image = new Image();
        var svg = $"<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"256\" height=\"256\"><path fill=\"#{UiTheme.Paper.ToHtml(false)}\" d=\"{path}\"/></svg>";
        return Shapes[path] = image.LoadSvgFromString(svg, 0.25f) == Error.Ok ? ImageTexture.CreateFromImage(image) : null;
    }

    // screenshot runs only (--open=ring:...)
    private void Ring(string[] what)
    {
        if (what[0] == "arm")
        {
            _session.Economy.Shop.Import(Me, new Dictionary<string, long?> { ["knuppel"] = null, ["klomp"] = null, ["pistol"] = 36, ["revolver"] = 0, ["jachtgeweer"] = 12, ["carbidbus"] = 4 },
                new Dictionary<string, long> { ["kroket"] = 3, ["eierbal"] = 1 });
            Send(new SelectWeaponCommand(Me, "pistol"));
            return;
        }
        if (what[0] == "weapons") ShowWeaponWheel();
        else ShowRadioWheel();
        if (what.Length > 1 && int.TryParse(what[1], out var sector))
            _ring.Stick(Vector2.Up.Rotated(Mathf.Tau * sector / _ringSectors.Count));
    }
}
