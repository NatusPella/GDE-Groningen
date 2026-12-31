using Gde.Game.Controls;
using Godot;

namespace Gde.Game.Touch;

/// <summary>
/// Playing on a touch screen (game/js/touch.js): a stick on the left, buttons on the right, and dragging the rest of the right half
/// turns the camera. Every button presses the same action a key would, so the rest of the game knows nothing of fingers.
/// </summary>
public partial class TouchControls : Control
{
    /// <summary>Which buttons stand on the screen: none, those of playing, or only "Overslaan" over a film.</summary>
    public enum Layout { Hidden, Play, Film }

    private const float Dead = 0.2f;
    /// <summary>The group of the buttons at the top right, so a card there starts under them.</summary>
    public const string TopButtons = "touch-top";

    /// <summary>How far down those buttons reach.</summary>
    public float TopReach => Visible ? 60 + Button : 0;

    private float StickRadius = 90, Button = 52, _scale = 1;

    private readonly record struct Spot(string Label, string Action, Vector2 FromCorner);

    private static readonly Spot[] OnFoot =
    [
        new("touch.act", "foot_interact", new(-90, -170)), new("touch.jump", "foot_jump", new(-210, -150)), new("touch.run", "foot_run", new(-90, -300)),
        new("touch.hit", "foot_attack", new(-220, -280)), new("touch.wheel", "foot_wheel", new(-340, -150)),
    ];
    private static readonly Spot[] Driving =
    [
        new("touch.gas", "vehicle_gas", new(-90, -170)), new("touch.brake", "vehicle_brake", new(-220, -140)), new("touch.act", "vehicle_interact", new(-90, -310)),
        new("touch.handbrake", "vehicle_handbrake", new(-230, -260)), new("touch.horn", "vehicle_horn", new(-350, -140)), new("touch.wheel", "vehicle_wheel", new(-360, -260)),
    ];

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

    /// <summary>A finger on something of the game that answers to a tap (a button, the prompt, the minimap); true when it did.</summary>
    public Func<Vector2, bool> Tapped { get; set; } = static _ => false;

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

    /// <summary>"Knopgrootte" and "Knopdoorzicht".</summary>
    public void Style(Gde.Settings.TouchSize size, Gde.Settings.TouchFade fade)
    {
        var scale = size switch { Gde.Settings.TouchSize.Large => 1.2f, Gde.Settings.TouchSize.Huge => 1.45f, _ => 1f };
        var alpha = fade switch { Gde.Settings.TouchFade.Light => 0.75f, Gde.Settings.TouchFade.Strong => 0.45f, _ => 1f };
        if (scale == _scale && Modulate.A == alpha) return;
        (_scale, StickRadius, Button, Modulate) = (scale, 90 * scale, 52 * scale, new Color(1, 1, 1, alpha));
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
    private Vector2 StickHome => new(190, Size.Y - 460);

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
            else if (_lookFinger < 0) _lookFinger = finger;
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
        if (Tapped(at + GlobalPosition)) return;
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
            Knob(font, MenuSpot, _text("touch.menu"), false);
            Plate(font, SkipRect, _text("touch.skip_hold"), _held.ContainsValue("dialogue_skip"));
            return;
        }
        var home = _stickFinger >= 0 ? _stickAt : StickHome;
        DrawCircle(home, StickRadius, new Color(Ui.UiTheme.Paper, 0.35f), true, -1, true);
        DrawArc(home, StickRadius, 0, Mathf.Tau, 48, Ui.UiTheme.Ink, 4, true);
        var thumb = home + (_stickFinger >= 0 ? _stick * StickRadius : Vector2.Zero);
        DrawCircle(thumb, 36, Ui.UiTheme.Ink, true, -1, true);
        DrawCircle(thumb, 32, Ui.UiTheme.Paper, true, -1, true);
        if (_grid.Count == 0)
            foreach (var spot in Spots) Knob(font, Centre(spot), _text(spot.Label), _held.ContainsValue(spot.Action));
        for (var i = 0; i < _grid.Count; i++) Plate(font, GridCell(i), _grid[i].Label, _held.ContainsValue(_grid[i].Action));
        for (var i = 0; i < _extra.Count; i++) Plate(font, ExtraCell(i), _extra[i].Label, _held.ContainsValue(_extra[i].Action));
        Knob(font, MenuSpot, _text("touch.menu"), false);
        Knob(font, MoreSpot, _text("touch.more"), _sheetOpen);
        if (!_sheetOpen) return;
        for (var i = 0; i < _sheet.Count; i++) Plate(font, Cell(i), _sheet[i].Label, _held.ContainsValue(_sheet[i].Action));
    }

    // a label that does not fit in one line gets smaller letters
    private void Plate(Font font, Rect2 cell, string text, bool down)
    {
        DrawStyleBox(Ui.UiTheme.Sheet(down ? Ui.UiTheme.Yellow : Ui.UiTheme.Paper, 4), cell);
        var size = (int)(28 * _scale);
        while (size > 18 && font.GetStringSize(text, HorizontalAlignment.Left, -1, size).X > cell.Size.X - 20) size -= 2;
        DrawString(font, cell.Position + new Vector2(10, cell.Size.Y / 2 + size * 0.35f), text, HorizontalAlignment.Center, cell.Size.X - 20, size, Ui.UiTheme.Ink);
    }

    private void Knob(Font font, Vector2 at, string text, bool down)
    {
        // a print button: paper with an ink edge and a hard shadow, yellow while held
        if (!down && !Ui.UiTheme.Calm) DrawCircle(at + new Vector2(4, 4), Button, Ui.UiTheme.Ink, true, -1, true);
        DrawCircle(at, Button, Ui.UiTheme.Ink, true, -1, true);
        DrawCircle(at, Button - 4, down ? Ui.UiTheme.Yellow : Ui.UiTheme.Paper, true, -1, true);
        var size = (int)(24 * _scale);
        var width = font.GetStringSize(text, HorizontalAlignment.Left, -1, size).X;
        DrawString(font, at + new Vector2(-width / 2, size * 0.35f), text, HorizontalAlignment.Left, -1, size, Ui.UiTheme.Ink);
    }
}
