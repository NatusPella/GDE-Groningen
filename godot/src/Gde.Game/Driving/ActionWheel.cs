using Gde.Core;
using Gde.Game.Touch;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Driving;

/// <summary>
/// The wheel of actions (game/js/actionradial.js): hold the key, point with the mouse or the stick and let go. It is local; what is
/// chosen goes the same way as the key would. Round buttons with a sign; the word of the chosen one stands in the middle.
/// </summary>
public partial class ActionWheel : Control
{
    private const float Dead = 45, Reach = 120;
    // the design (.wiel) at one and a half times
    private const float Radius = 330, Button = 78, Grow = 1.14f;
    private const int Sign = 72, NameSize = 48, NameWide = 300, WordSize = 27;

    // the sign of every word the game can put on the wheel; kept here because the items come as words
    private static readonly (string Key, string Icon)[] Signs =
    [
        ("wheel.camera", "steering-wheel"), ("wheel.hold", "speedometer"), ("wheel.highbeam", "lightbulb"), ("wheel.hazards", "warning"),
        ("wheel.gearbox", "gear-six"), ("wheel.trailer", "truck-trailer"), ("wheel.kneel", "arrow-down"), ("wheel.greet", "hand"), ("wheel.jump", "arrow-up"),
        ("wheel.view", "eye"), ("wheel.photo", "camera"), ("wheel.map", "map-trifold"),
        ("wheel.eat", "fork-knife"), ("wheel.radio", "music-notes"), ("wheel.radio.off", "x-circle"),
        ("wheel.sentences", "users-three"), ("wheel.sentences.emotes", "hand"), ("wheel.sentences.goal", "map-pin"),
    ];

    private IReadOnlyList<(string Label, Action Do)> _items = [];
    private (Texture2D? Texture, Color Tint)[] _icons = [];
    private Dictionary<string, string>? _byWord;
    private readonly List<CanvasLayer> _hidden = [];
    private Vector2 _aim;

    public bool Open => Visible;
    /// <summary>The chosen button, or -1 while the pointer is in the middle.</summary>
    public int Selected { get; private set; } = -1;

    public override void _Ready()
    {
        Visible = false;
        MouseFilter = MouseFilterEnum.Ignore;
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
    }

    public void Show(IReadOnlyList<(string Label, Action Do)> items, string unknown = "question")
    {
        if (items.Count == 0) return;
        if (_byWord is null)
        {
            var texts = Texts.Load();
            _byWord = Signs.ToDictionary(s => texts[new TextKey(s.Key)], s => s.Icon);
        }
        (_items, _aim, Selected, Visible, _backs) = (items, Vector2.Zero, -1, true, []);
        _icons = [.. items.Select(i => Picture(_byWord.GetValueOrDefault(i.Label, unknown)))];
        AccessibilityName = string.Join(", ", items.Select(i => i.Label));
        Accessibility.Announce(AccessibilityName);
        // nothing else on screen while the wheel is open
        Uncover();
        Collect(GetTree().Root);
        QueueRedraw();
    }

    private Color?[] _backs = [];

    /// <summary>A sign and a colour of its own for the first buttons of the wheel that is open (channelemblems.js).</summary>
    public void Emblems(IReadOnlyList<(string Icon, Color Back, Color Ink)> emblems)
    {
        _backs = new Color?[_items.Count];
        for (var i = 0; i < emblems.Count && i < _items.Count; i++)
        {
            var (icon, back, ink) = emblems[i];
            if (Icons.Has(icon)) _icons[i] = (Icons.Get(icon, Sign, ink), Colors.White);
            _backs[i] = back;
        }
        QueueRedraw();
    }

    // the signs drawn here are in ink already, the files are white
    private static (Texture2D?, Color) Picture(string name) =>
        Icons.Has(name) ? (Icons.Get(name, Sign), Colors.White) : (GD.Load<Texture2D>($"res://Ui/icons/{name}.svg"), UiTheme.Ink);

    // every layer but our own and the one with the fingers on it
    private void Collect(Node node)
    {
        if (node == GetParent() || node is TouchControls) return;
        if (node is CanvasLayer layer)
        {
            if (layer.Visible && !layer.GetChildren().OfType<TouchControls>().Any()) _hidden.Add(layer);
            return;
        }
        foreach (var child in node.GetChildren()) Collect(child);
    }

    private void Uncover()
    {
        foreach (var layer in _hidden)
            if (IsInstanceValid(layer)) layer.Visible = true;
        _hidden.Clear();
    }

    // again every frame: the game switches some layers on by itself
    public override void _Process(double delta)
    {
        if (!Visible) return;
        foreach (var layer in _hidden)
            if (IsInstanceValid(layer)) layer.Visible = false;
    }

    public void Point(Vector2 motion) => Aim((_aim + motion).LimitLength(Reach));

    /// <summary>A stick: the direction counts, not how far it moved.</summary>
    public void Stick(Vector2 stick)
    {
        if (stick.Length() > 0.5f) Aim(stick.Normalized() * Reach);
    }

    // arrow keys and the d-pad walk round the wheel
    public override void _Input(InputEvent happened)
    {
        if (!Visible || !happened.IsPressed()) return;
        var step = happened.IsAction("ui_right", true) || happened.IsAction("ui_down", true) ? 1
            : happened.IsAction("ui_left", true) || happened.IsAction("ui_up", true) ? -1 : 0;
        if (step == 0 || happened is InputEventJoypadMotion) return;
        var next = Selected < 0 ? (step > 0 ? 0 : _items.Count - 1) : (Selected + step + _items.Count) % _items.Count;
        Aim(Way(next) * Reach);
        GetViewport().SetInputAsHandled();
    }

    // the first button is on top, then clockwise
    private Vector2 Way(int i) => Vector2.Up.Rotated(Mathf.Tau * i / _items.Count);

    private void Aim(Vector2 aim)
    {
        _aim = aim;
        var chosen = aim.Length() < Dead ? -1 : Segment(aim, _items.Count);
        if (chosen == Selected) return;
        Selected = chosen;
        // drawn by hand: the screen reader hears the word of the button pointed at
        if (chosen >= 0) Accessibility.Announce(_items[chosen].Label);
        QueueRedraw();
    }

    private static int Segment(Vector2 aim, int count) =>
        (int)Math.Floor(Mathf.PosMod(Mathf.Atan2(aim.X, -aim.Y) + Mathf.Pi / count, Mathf.Tau) / (Mathf.Tau / count)) % count;

    /// <summary>Lets go: what was pointed at happens.</summary>
    public void Release()
    {
        if (!Visible) return;
        Cancel();
        if (Selected >= 0) _items[Selected].Do();
    }

    public void Cancel()
    {
        Visible = false;
        Uncover();
    }

    public override void _Draw()
    {
        DrawRect(new Rect2(Vector2.Zero, Size), new Color(UiTheme.Ink, 0.5f));
        var middle = Size / 2;
        for (var i = 0; i < _items.Count; i++)
        {
            var at = middle + Way(i) * Radius;
            var chosen = i == Selected;
            var scale = chosen ? Grow : 1;
            if (!UiTheme.Calm) DrawCircle(at + new Vector2(6, 6), Button * scale, UiTheme.Ink, true, -1, true);
            DrawCircle(at, Button * scale, UiTheme.Ink, true, -1, true);
            DrawCircle(at, Button * scale - 5, chosen ? UiTheme.Yellow : UiTheme.Paper, true, -1, true);
            if (i < _backs.Length && _backs[i] is { } back) DrawCircle(at, Button * scale - (chosen ? 16 : 5), back, true, -1, true);
            var side = new Vector2(Sign, Sign) * scale;
            if (_icons[i] is ({ } icon, var tint)) DrawTextureRect(icon, new Rect2(at - side / 2, side), false, tint);
        }
        // a sign never stands alone: its word on a paper strip under each button
        var small = UiTheme.Condensed;
        var strip = UiTheme.Sheet(UiTheme.Paper, 3);
        var picked = UiTheme.Sheet(UiTheme.Yellow, 3);
        for (var i = 0; i < _items.Count; i++)
        {
            var at = middle + Way(i) * Radius;
            var word = _items[i].Label;
            var wide = small.GetStringSize(word, HorizontalAlignment.Left, -1, WordSize).X + 24;
            var box = new Rect2(at.X - wide / 2, at.Y + Button - 6, wide, WordSize + 14);
            DrawStyleBox(i == Selected ? picked : strip, box);
            DrawString(small, new Vector2(box.Position.X + 12, box.Position.Y + WordSize + 3), word, HorizontalAlignment.Left, -1, WordSize, UiTheme.Ink);
        }
        if (Selected < 0) return;
        var font = UiTheme.Condensed;
        var name = _items[Selected].Label;
        var tall = font.GetMultilineStringSize(name, HorizontalAlignment.Center, NameWide, NameSize).Y;
        var start = middle + new Vector2(-NameWide / 2f, font.GetAscent(NameSize) - tall / 2);
        if (!UiTheme.Calm) DrawMultilineString(font, start + new Vector2(3, 3), name, HorizontalAlignment.Center, NameWide, NameSize, -1, UiTheme.Ink);
        DrawMultilineString(font, start, name, HorizontalAlignment.Center, NameWide, NameSize, -1, UiTheme.Paper);
    }
}
