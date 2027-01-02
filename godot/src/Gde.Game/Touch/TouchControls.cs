using Gde.Game.Controls;
using Gde.Ui;
using Godot;

namespace Gde.Game.Touch;

/// <summary>
/// Playing on a touch screen (game/js/touch.js): a stick on the left, buttons on the right, and dragging the rest of the right half
/// turns the camera. Every button presses the same action a key would, so the rest of the game knows nothing of fingers.
/// </summary>
public partial class TouchControls : Control
{
    /// <summary>A screen in this group has its own way back: the touch button "Terug" stays away.</summary>
    public const string OwnWayBack = "touch_own_way_back";

    /// <summary>Which buttons stand on the screen: none, those of playing, or only "Overslaan" over a film.</summary>
    public enum Layout { Hidden, Play, Film }

    private const float Dead = 0.2f;
    /// <summary>The group of the canvas layers with the buttons for fingers: no curtain takes them off the screen.</summary>
    public const string Layers = "touch-layer";
    /// <summary>The group of the buttons at the top right, so a card there starts under them.</summary>
    public const string TopButtons = "touch-top";

    /// <summary>How far down those buttons reach.</summary>
    public float TopReach => Visible && _layout == Layout.Play ? TouchSpace.TopReach(_scale) : 0;

    /// <summary>How far the buttons of playing reach in from the right and up from the bottom; nothing while hidden.</summary>
    public (float Width, float Height) Cluster => Visible && _layout == Layout.Play ? TouchSpace.Cluster(_driving, _scale) : default;

    /// <summary>The buttons on screen, so the HUD keeps off them; the stick apart, a finger may start anywhere there.</summary>
    public void Areas(List<HudItem> into)
    {
        if (!Visible || _layout != Layout.Play) return;
        var origin = GlobalPosition;
        void Add(Rect2 at, HudRank rank = HudRank.Control) =>
            into.Add(new HudItem(new ScreenPanel(origin.X + at.Position.X, origin.Y + at.Position.Y, at.Size.X, at.Size.Y), rank));
        void Round(Vector2 at, float radius, HudRank rank = HudRank.Control) =>
            Add(new Rect2(at - new Vector2(radius, radius), new Vector2(radius, radius) * 2), rank);
        Round(MenuSpot, Button);
        Round(MoreSpot, Button);
        Round(StickHome, StickRadius, HudRank.Stick);
        if (_grid.Count == 0)
            foreach (var spot in Spots) Round(Centre(spot), Button);
        for (var i = 0; i < _grid.Count; i++) Add(GridCell(i));
        for (var i = 0; i < _extra.Count; i++) Add(ExtraCell(i));
    }

    private float StickRadius = TouchSpace.Stick, Button = TouchSpace.Button, _scale = 1;

    private readonly record struct Spot(string Label, string Action, Vector2 FromCorner);

    private static readonly Spot[] OnFoot = Placed(TouchSpace.OnFoot,
        ("touch.act", "foot_interact"), ("touch.jump", "foot_jump"), ("touch.run", "foot_run"), ("touch.hit", "foot_attack"), ("touch.wheel", "foot_wheel"));
    private static readonly Spot[] Driving = Placed(TouchSpace.Driving,
        ("touch.gas", "vehicle_gas"), ("touch.brake", "vehicle_brake"), ("touch.act", "vehicle_interact"),
        ("touch.handbrake", "vehicle_handbrake"), ("touch.horn", "vehicle_horn"), ("touch.wheel", "vehicle_wheel"));

    private static Spot[] Placed((float X, float Y)[] at, params (string Label, string Action)[] what) =>
        [.. what.Select((w, i) => new Spot(w.Label, w.Action, new Vector2(at[i].X, at[i].Y)))];

    private readonly Dictionary<int, string> _held = [];
    // every other action of the moment, on the sheet behind the "Meer" button (nothing needs a keyboard)
    private const float CellWidth = 250, CellHeight = 112;
    private const int CellColumns = 6;
    private static readonly (string Context, string Up, string Down, string Left, string Right)[] Sticks =
    [
        ("foot", "foot_forward", "foot_back", "foot_left", "foot_right"),
        ("vehicle", "", "", "vehicle_left", "vehicle_right"),
        ("craft", "craft_up", "craft_down", "craft_left", "craft_right"),
        ("air", "air_forward", "air_back", "air_left", "air_right"),
        ("minigame", "minigame_up", "minigame_down", "minigame_left", "minigame_right"),
    ];
    private IReadOnlyList<(string Action, string Label)> _sheet = [];
    private bool _sheetOpen;
    private Func<string, string> _text = null!;
    private int _stickFinger = -1, _lookFinger = -1, _wheelFinger = -1;
    private Vector2 _stickAt, _stick;
    private bool _driving;
    private Layout _layout;
    private IReadOnlyList<(string Action, string Label)> _grid = [], _extra = [];
    private const float GridWidth = 200, GridHeight = 112, ExtraWidth = 210;
    private const int GridColumns = 3, ExtraColumns = 4;

    /// <summary>A finger dragged over the free part of the screen, in pixels.</summary>
    public event Action<Vector2>? Looked;
    /// <summary>A finger dragged while it holds the wheel button.</summary>
    public event Action<Vector2>? Pointed;

    /// <summary>The contexts of the actions that do something right now (actions.json); the stick drives these too.</summary>
    public Func<IReadOnlyList<string>> Contexts { get; set; } = static () => [];
    /// <summary>What goes on the sheet for those contexts, with its label.</summary>
    public Func<IReadOnlyList<string>, IReadOnlyList<(string Action, string Label)>> Sheet { get; set; } = static _ => [];

    /// <summary>
    /// A finger on something of the game that answers to a tap (a button, the prompt, the minimap). Null: nothing there.
    /// Empty: done. Else the action the finger holds down until it lets go, as on a button here.
    /// </summary>
    public Func<Vector2, string?> Tapped { get; set; } = static _ => null;

    public static TouchControls Create(Func<string, string> text) => new() { _text = text };

    public override void _Ready()
    {
        MouseFilter = MouseFilterEnum.Ignore;
        Ui.SafeArea.Keep(this, Ui.Inset.Device);
        AddToGroup(TopButtons);
    }

    /// <summary>How much further than normal the buttons reach into the screen.</summary>
    public float Reach => _scale;

    /// <summary>The sheet behind "Meer" is open: it lies over everything of the HUD then.</summary>
    public bool SheetOpen => _sheetOpen;

    /// <summary>The menu button leaves the room one is in, and says so.</summary>
    public bool Leaves
    {
        set
        {
            if (value == _leaves) return;
            _leaves = value;
            QueueRedraw();
        }
    }
    private bool _leaves;

    /// <summary>"Knopgrootte" and "Knopdoorzicht".</summary>
    public void Style(Gde.Settings.TouchSize size, Gde.Settings.TouchFade fade)
    {
        var scale = size switch { Gde.Settings.TouchSize.Large => 1.2f, Gde.Settings.TouchSize.Huge => 1.45f, _ => 1f };
        var alpha = fade switch { Gde.Settings.TouchFade.Light => 0.75f, Gde.Settings.TouchFade.Strong => 0.45f, _ => 1f };
        if (scale == _scale && Modulate.A == alpha) return;
        (_scale, StickRadius, Button, Modulate) = (scale, TouchSpace.Stick * scale, TouchSpace.Button * scale, new Color(1, 1, 1, alpha));
        QueueRedraw();
    }

    /// <summary>Which buttons are wanted now; hidden (and released) while a menu or screen has the fingers.</summary>
    public void Mode(Layout layout, bool driving)
    {
        // a tap on the world must not count as a mouse click there; menus do need it
        Godot.Input.EmulateMouseFromTouch = layout == Layout.Hidden;
        if (layout == _layout && driving == _driving && Visible == (layout != Layout.Hidden)) return;
        ReleaseAll();
        _sheetOpen = false;
        (_layout, Visible, _driving) = (layout, layout != Layout.Hidden, driving);
        QueueRedraw();
    }

    /// <summary>
    /// The buttons of the moment: <paramref name="grid"/> takes the place of walking or driving (a game, a boat, an
    /// aircraft), <paramref name="extra"/> stands above them (a choice, an invitation, the work of a side job).
    /// </summary>
    public void Offer(IReadOnlyList<(string Action, string Label)> grid, IReadOnlyList<(string Action, string Label)> extra)
    {
        if (grid.SequenceEqual(_grid) && extra.SequenceEqual(_extra)) return;
        // a finger on a button that goes away lets go of its action
        foreach (var (finger, action) in _held.ToArray())
        {
            if (grid.Any(c => c.Action == action) || extra.Any(c => c.Action == action) || Spots.Any(s => s.Action == action)) continue;
            Press(action, 0);
            _held.Remove(finger);
        }
        (_grid, _extra) = (grid, extra);
        QueueRedraw();
    }

    private Rect2 GridCell(int index)
    {
        var columns = Math.Min(GridColumns, Math.Max(1, _grid.Count));
        var rows = (_grid.Count + columns - 1) / columns;
        var (w, h) = (GridWidth * _scale, GridHeight * _scale);
        return new Rect2(Size.X - 24 - (columns - index % columns) * w, Size.Y - 24 - (rows - index / columns) * h, w - 10, h - 10);
    }

    private Rect2 ExtraCell(int index)
    {
        var columns = Math.Min(ExtraColumns, Math.Max(1, _extra.Count));
        var (w, h) = (ExtraWidth * _scale, GridHeight * _scale);
        var left = (Size.X - columns * w) / 2;
        return new Rect2(left + index % columns * w, Size.Y * 0.3f + index / columns * h, w - 10, h - 10);
    }

    private Spot[] Spots => _driving ? Driving : OnFoot;
    private Vector2 Centre(Spot spot) => Size + spot.FromCorner * _scale;
    // a film has its skip hint at the top right
    private Vector2 MenuSpot => new(_layout == Layout.Film ? 60 : Size.X - 60, 60);
    private Vector2 MoreSpot => new(Size.X - 180, 60);
    private Vector2 StickHome =>
        TouchSpace.StickHome(Size.Y, _scale, Ui.SafeArea.Margins(Ui.Inset.Hud).Left - Ui.SafeArea.Margins(Ui.Inset.Device).Left) is var (x, y) ? new(x, y) : default;

    /// <summary>A card lies over the resting stick: it is not drawn until a finger holds it.</summary>
    public bool StickCovered
    {
        set
        {
            if (value == _covered) return;
            _covered = value;
            QueueRedraw();
        }
    }
    private bool _covered;

    public override void _Input(InputEvent happened)
    {
        if (!Visible) return;
        if (happened is InputEventScreenTouch touch)
        {
            // the buttons stand inside the notch; the finger is measured on the whole screen
            if (touch.Pressed) Down(touch.Index, touch.Position - GlobalPosition);
            else Up(touch.Index);
            GetViewport().SetInputAsHandled();
        }
        else if (happened is InputEventScreenDrag drag)
        {
            if (drag.Index == _stickFinger) Steer(drag.Position - GlobalPosition);
            else if (drag.Index == _lookFinger) Looked?.Invoke(drag.Relative);
            else if (drag.Index == _wheelFinger) Pointed?.Invoke(drag.Relative);
            GetViewport().SetInputAsHandled();
        }
    }

    private Rect2 Cell(int index)
    {
        var columns = Math.Min(CellColumns, Math.Max(1, _sheet.Count));
        var left = (Size.X - columns * CellWidth) / 2;
        return new Rect2(left + index % columns * CellWidth, 130 + index / columns * CellHeight, CellWidth - 8, CellHeight - 8);
    }

    private void OpenSheet(bool open)
    {
        _sheetOpen = open;
        _sheet = open ? Sheet(Contexts()) : [];
        QueueRedraw();
    }

    private void Hold(int finger, string action)
    {
        _held[finger] = action;
        Press(action, 1);
        QueueRedraw();
    }

    private void Down(int finger, Vector2 at)
    {
        if (_layout == Layout.Film)
        {
            if (at.DistanceTo(MenuSpot) < Button) Tap("pause");
            else if (SkipRect.HasPoint(at)) Hold(finger, "dialogue_skip");
            // a film may ask something with a button of its own (pick up the phone, sound the horn)
            else if (Tapped(at + GlobalPosition) is not { } word) { if (_lookFinger < 0) _lookFinger = finger; }
            else if (word.Length > 0) Hold(finger, word);
            return;
        }
        if (at.DistanceTo(MoreSpot) < Button)
        {
            OpenSheet(!_sheetOpen);
            return;
        }
        if (_sheetOpen)
        {
            for (var i = 0; i < _sheet.Count; i++)
            {
                if (!Cell(i).HasPoint(at)) continue;
                Hold(finger, _sheet[i].Action);
                return;
            }
        }
        if (at.DistanceTo(MenuSpot) < Button)
        {
            Tap("pause");
            return;
        }
        for (var i = 0; i < _extra.Count; i++)
        {
            if (!ExtraCell(i).HasPoint(at)) continue;
            Hold(finger, _extra[i].Action);
            return;
        }
        for (var i = 0; i < _grid.Count; i++)
        {
            if (!GridCell(i).HasPoint(at)) continue;
            Hold(finger, _grid[i].Action);
            return;
        }
        foreach (var spot in _grid.Count > 0 ? [] : Spots)
        {
            if (at.DistanceTo(Centre(spot)) > Button) continue;
            _held[finger] = spot.Action;
            if (spot.Action.EndsWith("_wheel", StringComparison.Ordinal)) _wheelFinger = finger;
            Press(spot.Action, 1);
            QueueRedraw();
            return;
        }
        if (Tapped(at + GlobalPosition) is { } held)
        {
            if (held.Length > 0) Hold(finger, held);
            return;
        }
        if (at.X < Size.X / 2 && at.Y > Size.Y / 3 && _stickFinger < 0)
        {
            (_stickFinger, _stickAt) = (finger, at);
            QueueRedraw();
        }
        else if (_lookFinger < 0) _lookFinger = finger;
    }

    private Rect2 SkipRect => new(Size.X - 300 * _scale, Size.Y - 150 * _scale, 270 * _scale, 110 * _scale);

    private static void Tap(string action)
    {
        Press(action, 1);
        Press(action, 0);
    }

    private void Up(int finger)
    {
        if (_held.Remove(finger, out var action))
        {
            Press(action, 0);
            // one tap, one action: the sheet goes away again
            if (_sheetOpen && _sheet.Any(cell => cell.Action == action)) OpenSheet(false);
        }
        if (finger == _stickFinger)
        {
            _stickFinger = -1;
            Push(Vector2.Zero);
        }
        if (finger == _lookFinger) _lookFinger = -1;
        if (finger == _wheelFinger) _wheelFinger = -1;
        QueueRedraw();
    }

    private void Steer(Vector2 at) => Push(((at - _stickAt) / StickRadius).LimitLength(1));

    private void Push(Vector2 stick)
    {
        _stick = stick;
        var live = Contexts();
        var own = _driving ? "vehicle" : "foot";
        foreach (var s in Sticks)
        {
            // a released stick lets go of everything it may have held
            if (stick != Vector2.Zero && s.Context != own && !live.Contains(s.Context)) continue;
            Press(s.Left, -stick.X);
            Press(s.Right, stick.X);
            if (s.Up.Length == 0) continue;
            Press(s.Up, -stick.Y);
            Press(s.Down, stick.Y);
        }
        QueueRedraw();
    }

    private static void Press(string action, float strength) => Godot.Input.ParseInputEvent(new InputEventAction
    {
        Action = GameInput.ActionName(action), Pressed = strength > Dead, Strength = strength > Dead ? strength : 0,
    });

    private void ReleaseAll()
    {
        foreach (var action in _held.Values) Press(action, 0);
        _held.Clear();
        if (_stickFinger >= 0) Push(Vector2.Zero);
        _stickFinger = _lookFinger = _wheelFinger = -1;
    }

    public override void _Draw()
    {
        var font = Ui.UiTheme.Condensed;
        if (_layout == Layout.Film)
        {
            Knob(font, MenuSpot, "touch.menu", false);
            Plate(font, SkipRect, _text("touch.skip_hold"), _held.ContainsValue("dialogue_skip"));
            return;
        }
        if (_stickFinger >= 0 || !_covered) DrawStick();
        if (_grid.Count == 0)
            foreach (var spot in Spots) Knob(font, Centre(spot), spot.Label, _held.ContainsValue(spot.Action));
        for (var i = 0; i < _grid.Count; i++) Plate(font, GridCell(i), _grid[i].Label, _held.ContainsValue(_grid[i].Action));
        for (var i = 0; i < _extra.Count; i++) Plate(font, ExtraCell(i), _extra[i].Label, _held.ContainsValue(_extra[i].Action));
        Knob(font, MenuSpot, _leaves ? "touch.back" : "touch.menu", false);
        Knob(font, MoreSpot, "touch.more", _sheetOpen);
        if (!_sheetOpen) return;
        for (var i = 0; i < _sheet.Count; i++) Plate(font, Cell(i), _sheet[i].Label, _held.ContainsValue(_sheet[i].Action));
    }

    private void DrawStick()
    {
        var home = _stickFinger >= 0 ? _stickAt : StickHome;
        DrawCircle(home, StickRadius, new Color(Ui.UiTheme.Paper, 0.35f), true, -1, true);
        DrawArc(home, StickRadius, 0, Mathf.Tau, 48, Ui.UiTheme.Ink, 4, true);
        var thumb = home + (_stickFinger >= 0 ? _stick * StickRadius : Vector2.Zero);
        DrawCircle(thumb, 36, Ui.UiTheme.Ink, true, -1, true);
        DrawCircle(thumb, 32, Ui.UiTheme.Paper, true, -1, true);
    }

    // a label that does not fit in one line gets smaller letters
    private void Plate(Font font, Rect2 cell, string text, bool down)
    {
        DrawStyleBox(Ui.UiTheme.Sheet(down ? Ui.UiTheme.Yellow : Ui.UiTheme.Paper, 4), cell);
        var size = (int)(28 * _scale);
        while (size > 18 && font.GetStringSize(text, HorizontalAlignment.Left, -1, size).X > cell.Size.X - 20) size -= 2;
        DrawString(font, cell.Position + new Vector2(10, cell.Size.Y / 2 + size * 0.35f), text, HorizontalAlignment.Center, cell.Size.X - 20, size, Ui.UiTheme.Ink);
    }

    private static readonly Dictionary<string, Texture2D> Pictures = [];

    private static Texture2D Picture(string name)
    {
        if (Pictures.TryGetValue(name, out var found)) return found;
        return Pictures[name] = GD.Load<Texture2D>($"res://Ui/icons/{name}.svg");
    }

    private void Knob(Font font, Vector2 at, string key, bool down)
    {
        // a print button: paper with an ink edge and a hard shadow, yellow while held
        if (!down && !Ui.UiTheme.Calm) DrawCircle(at + new Vector2(4, 4), Button, Ui.UiTheme.Ink, true, -1, true);
        DrawCircle(at, Button, Ui.UiTheme.Ink, true, -1, true);
        DrawCircle(at, Button - 4, down ? Ui.UiTheme.Yellow : Ui.UiTheme.Paper, true, -1, true);
        // the picture above, its word under it; the icons are white, so the ink is a tint
        var side = Button * 0.85f;
        DrawTextureRect(Picture(TouchSpace.Icons[key]), new Rect2(at - new Vector2(side / 2, side * 0.82f), new Vector2(side, side)), false, Ui.UiTheme.Ink);
        var text = _text(key);
        var size = (int)(21 * _scale);
        var width = font.GetStringSize(text, HorizontalAlignment.Left, -1, size).X;
        DrawString(font, at + new Vector2(-width / 2, Button * 0.6f), text, HorizontalAlignment.Left, -1, size, Ui.UiTheme.Ink);
    }
}
