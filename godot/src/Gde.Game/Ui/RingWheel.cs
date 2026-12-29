using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>One thing a sector can give: its name, a line under it, its picture and what choosing it does.</summary>
public sealed record RingChoice(string Name, string Detail, (Texture2D? Texture, Color Tint) Icon, Color Back, Action Do, bool Faded = false, string Extra = "");

public static class RingSigns
{
    /// <summary>A Phosphor sign in a colour: drawn in that ink, or a white file of the folder tinted with it.</summary>
    public static (Texture2D? Texture, Color Tint) Get(string name, Color color) =>
        Icons.Has(name) ? (Icons.Get(name, 64, color), Colors.White) : (GD.Load<Texture2D>($"res://Ui/icons/{name}.svg"), color);
}

/// <summary>
/// A sector of the wheel. With more than one choice (a group of weapons) the wheel stays uncrowded: the sector keeps its place
/// and the mouse wheel or up and down walk through its choices. <see cref="Current"/> marks what is in use now.
/// </summary>
public sealed class RingSector(string group, IReadOnlyList<RingChoice> choices, bool current, int at = 0)
{
    public string Group { get; } = group;
    public IReadOnlyList<RingChoice> Choices { get; } = choices;
    public bool Current { get; } = current;
    public int At { get; set; } = choices.Count == 0 ? 0 : Math.Clamp(at, 0, choices.Count - 1);
    public RingChoice? Shown => Choices.Count == 0 ? null : Choices[At];
}

/// <summary>
/// The sector wheel the radio and the weapons share: hold the key, point with the mouse or the right stick and let go. Letting go
/// without pointing changes nothing. Opened by a choice on another wheel no key is held: then a click, Enter or A chooses. It reads
/// no movement keys, so walking and steering go on; nothing is slowed down or paused (playing together, everybody shares the clock).
/// </summary>
public partial class RingWheel : Control
{
    private const float Reach = 150, Design = 475;

    private IReadOnlyList<RingSector> _sectors = [];
    private LayerCover? _cover;
    private string _title = "", _hint = "", _markCurrent = "", _none = "";
    private (double X, double Y) _aim;
    private bool _latched;

    public bool Open => Visible;
    /// <summary>The sector pointed at, -1 before anything was chosen.</summary>
    public int Selected { get; private set; } = -1;
    /// <summary>The sector that was chosen last, told before its action runs: for remembering it.</summary>
    public event Action<string, int>? Chose;

    public override void _Ready()
    {
        Visible = false;
        MouseFilter = MouseFilterEnum.Ignore;
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        _cover = new LayerCover(this);
    }

    /// <param name="latched">No key is held: a click, Enter or A chooses.</param>
    public void Show(IReadOnlyList<RingSector> sectors, string title, string hint, string markCurrent, string none, bool latched)
    {
        if (sectors.Count == 0) return;
        (_sectors, _title, _hint, _markCurrent, _none, _latched) = (sectors, title, hint, markCurrent, none, latched);
        (_aim, Selected, Visible) = ((0, 0), -1, true);
        AccessibilityName = string.Join(", ", sectors.Select(s => s.Shown?.Name ?? s.Group));
        Accessibility.Announce(title + ". " + AccessibilityName);
        _cover!.Cover();
        QueueRedraw();
    }

    public void Cancel()
    {
        if (!Visible) return;
        Visible = false;
        _cover!.Uncover();
    }

    /// <summary>Lets go: what was pointed at happens.</summary>
    public void Release()
    {
        if (!Visible) return;
        Cancel();
        if (Selected < 0 || _sectors[Selected] is not { Shown: { } choice } sector) return;
        Chose?.Invoke(sector.Group, sector.At);
        choice.Do();
    }

    public override void _Process(double delta)
    {
        if (Visible) _cover!.Keep();
    }

    /// <summary>A stick: the direction counts, not how far it moved; back in the middle keeps the choice.</summary>
    public void Stick(Vector2 stick)
    {
        if (stick.Length() < WheelRules.StickDead) return;
        var direction = stick.Normalized();
        _aim = (direction.X, direction.Y);
        Choose(WheelRules.Sector(direction.X, direction.Y, _sectors.Count, WheelRules.StickDead));
    }

    /// <summary>Mouse or finger movement: an own pointer, because the captured cursor stands still.</summary>
    public void Point(Vector2 motion)
    {
        _aim = WheelRules.Move(_aim.X, _aim.Y, motion.X, motion.Y, Reach);
        Choose(WheelRules.Sector(_aim.X, _aim.Y, _sectors.Count, WheelRules.MouseDead));
        QueueRedraw();
    }

    private void Choose(int sector)
    {
        if (sector < 0 || sector == Selected) return;
        Selected = sector;
        // drawn by hand: the screen reader hears what is pointed at
        if (_sectors[sector].Shown is { } shown) Accessibility.Announce(shown.Name + ". " + shown.Detail);
        QueueRedraw();
    }

    /// <summary>The next or previous choice within the sector pointed at, or within the one in use.</summary>
    public void Cycle(int direction)
    {
        if (Selected < 0) Choose(Math.Max(0, Enumerable.Range(0, _sectors.Count).FirstOrDefault(i => _sectors[i].Current)));
        if (Selected < 0) Selected = 0;
        var sector = _sectors[Selected];
        if (sector.Choices.Count < 2) return;
        sector.At = WheelRules.Step(sector.At, direction, sector.Choices.Count);
        Accessibility.Announce(sector.Shown!.Name + ". " + sector.Shown.Detail);
        QueueRedraw();
    }

    // ahead of everybody else: the map and the phone would take the arrows of the pad
    public override void _Input(InputEvent happened)
    {
        if (!Visible) return;
        var handled = true;
        switch (happened)
        {
            case InputEventMouseMotion motion:
                if (Input.MouseMode == Input.MouseModeEnum.Captured) Point(motion.Relative);
                else At(motion.Position);
                break;
            case InputEventMouseButton { Pressed: true } click:
                if (click.ButtonIndex is MouseButton.WheelUp or MouseButton.WheelDown) Cycle(click.ButtonIndex == MouseButton.WheelUp ? -1 : 1);
                else if (click.ButtonIndex == MouseButton.Left)
                {
                    // a finger or a free cursor chooses what it is on, a captured mouse what it pointed at
                    if (Input.MouseMode != Input.MouseModeEnum.Captured) At(click.Position);
                    Release();
                }
                else if (click.ButtonIndex == MouseButton.Right) Cancel();
                else handled = false;
                break;
            case InputEventKey { Pressed: true } key:
                switch (key.PhysicalKeycode != Key.None ? key.PhysicalKeycode : key.Keycode)
                {
                    case Key.Left: Turn(-1); break;
                    case Key.Right: Turn(1); break;
                    case Key.Up: Cycle(-1); break;
                    case Key.Down: Cycle(1); break;
                    case Key.Enter or Key.KpEnter: Release(); break;
                    case Key.Escape: Cancel(); break;
                    default: handled = false; break;
                }
                break;
            case InputEventJoypadButton { Pressed: true } pad:
                switch (pad.ButtonIndex)
                {
                    case JoyButton.DpadLeft: Turn(-1); break;
                    case JoyButton.DpadRight: Turn(1); break;
                    case JoyButton.DpadUp: Cycle(-1); break;
                    case JoyButton.DpadDown: Cycle(1); break;
                    case JoyButton.B or JoyButton.Start: Cancel(); break;
                    // while a key is held A stays the handbrake and the jump
                    case JoyButton.A when _latched: Release(); break;
                    default: handled = false; break;
                }
                break;
            default: handled = false; break;
        }
        if (handled) GetViewport().SetInputAsHandled();
    }

    private void Turn(int direction) =>
        Choose(WheelRules.Step(Selected < 0 ? Enumerable.Range(0, _sectors.Count).FirstOrDefault(i => _sectors[i].Current) : Selected, direction, _sectors.Count));

    private void At(Vector2 position)
    {
        var (outer, _) = Radii();
        var from = (position - Size / 2) / outer;
        Choose(WheelRules.Sector(from.X, from.Y, _sectors.Count, WheelRules.MouseDead));
    }

    private (float Outer, float Inner) Radii()
    {
        var outer = Mathf.Min(Design, Mathf.Min(Size.Y / 2 - 52, Size.X / 2 - 24));
        return (outer, outer * 0.46f);
    }

    public override void _Draw()
    {
        DrawRect(new Rect2(Vector2.Zero, Size), new Color(UiTheme.Ink, 0.45f));
        var count = _sectors.Count;
        var (outer, inner) = Radii();
        var k = Mathf.Clamp(outer / Design, 0.7f, 1);
        var middle = Size / 2;
        var step = Mathf.Tau / count;
        for (var i = 0; i < count; i++)
        {
            var sector = _sectors[i];
            var chosen = i == Selected;
            var mid = step * i;
            var shift = chosen && !UiTheme.Calm ? Way(mid) * 14 : Vector2.Zero;
            var ring = Ring(middle + shift, inner, outer, mid - step / 2 + 0.012f, mid + step / 2 - 0.012f);
            DrawColoredPolygon(ring, chosen ? UiTheme.Yellow : UiTheme.Paper);
            DrawPolyline([.. ring, ring[0]], UiTheme.Ink, chosen ? 7 : 4, true);
            // what is in use now keeps a green rim, also while something else is pointed at
            if (sector.Current) DrawArc(middle + shift, outer - 10, mid - step / 2 + 0.04f - Mathf.Pi / 2, mid + step / 2 - 0.04f - Mathf.Pi / 2, 32, UiTheme.Good, 13, true);
            Label(sector, middle + shift + Way(mid) * ((inner + outer) / 2), Mathf.Min(250, 2 * (inner + outer) / 2 * Mathf.Sin(Mathf.Min(step / 2, Mathf.Pi / 2)) - 20), k);
        }
        DrawCircle(middle, inner - 12, UiTheme.Ink, true, -1, true);
        Centre(middle, inner - 12, k);
        // the pointer of the mouse, so it is visible how far it is from the dead zone
        if (_aim != (0, 0))
        {
            var dot = middle + new Vector2((float)_aim.X, (float)_aim.Y) * (inner - 12);
            DrawCircle(dot, 9, UiTheme.Yellow, true, -1, true);
            DrawCircle(dot, 9, UiTheme.Ink, false, 3, true);
        }
        Line(middle + new Vector2(0, outer + 34), _hint, UiTheme.Body, (int)(24 * k), UiTheme.Paper, Size.X - 40, 6);
    }

    // angles run clockwise from the top
    private static Vector2 Way(float angle) => Vector2.Up.Rotated(angle);

    private static Vector2[] Ring(Vector2 middle, float inner, float outer, float from, float to)
    {
        const int Parts = 24;
        var points = new Vector2[2 * (Parts + 1)];
        for (var i = 0; i <= Parts; i++)
        {
            var angle = Mathf.Lerp(from, to, (float)i / Parts);
            points[i] = middle + Way(angle) * outer;
            points[^(i + 1)] = middle + Way(angle) * inner;
        }
        return points;
    }

    private void Label(RingSector sector, Vector2 at, float wide, float k)
    {
        var shown = sector.Shown;
        var name = shown?.Name ?? sector.Group;
        var detail = shown?.Detail ?? _none;
        var fade = shown is null || shown.Faded ? 0.5f : 1;
        var side = 56 * k;
        var nameSize = (int)(30 * k);
        var detailSize = (int)(22 * k);
        var font = UiTheme.Condensed;
        var nameTall = font.GetMultilineStringSize(name, HorizontalAlignment.Center, wide, nameSize, 2).Y;
        var tall = side + 4 + nameTall + (detail.Length > 0 ? detailSize + 6 : 0);
        var y = at.Y - tall / 2;
        if (shown is { Icon.Texture: { } icon })
        {
            var disc = new Vector2(at.X, y + side / 2);
            DrawCircle(disc, side / 2, new Color(shown.Back, fade), true, -1, true);
            DrawTextureRect(icon, new Rect2(disc - Vector2.One * side * 0.34f, Vector2.One * side * 0.68f), false, new Color(shown.Icon.Tint, fade));
        }
        y += side + 4;
        DrawMultilineString(font, new Vector2(at.X - wide / 2, y + font.GetAscent(nameSize)), name, HorizontalAlignment.Center, wide, nameSize, 2, new Color(UiTheme.Ink, fade));
        y += nameTall + 2;
        if (detail.Length > 0) Line(new Vector2(at.X, y + detailSize / 2f), detail, UiTheme.BodyBold, detailSize, new Color(UiTheme.Ink, fade), wide, 0);
        // a group with more in it shows how many
        if (sector.Choices.Count < 2) return;
        for (var i = 0; i < sector.Choices.Count && sector.Choices.Count <= 8; i++)
            DrawCircle(new Vector2(at.X + (i - (sector.Choices.Count - 1) / 2f) * 13 * k, y + (detail.Length > 0 ? detailSize + 12 : 10)), 4.5f * k, i == sector.At ? UiTheme.Ink : new Color(UiTheme.Ink, 0.3f), true, -1, true);
    }

    private void Centre(Vector2 middle, float radius, float k)
    {
        var index = Selected >= 0 ? Selected : Enumerable.Range(0, _sectors.Count).Where(i => _sectors[i].Current).DefaultIfEmpty(-1).First();
        var wide = radius * 1.6f;
        var lines = new List<(string Text, Font Font, int Size, Color Color)> { (_title, UiTheme.BodyBold, (int)(22 * k), UiTheme.Yellow) };
        if (index >= 0)
        {
            var sector = _sectors[index];
            var shown = sector.Shown;
            lines.Add((shown?.Name ?? sector.Group, UiTheme.Condensed, (int)(46 * k), UiTheme.Paper));
            lines.Add((shown?.Detail ?? _none, UiTheme.Body, (int)(24 * k), UiTheme.Paper));
            if (shown is { Extra.Length: > 0 }) lines.Add((shown.Extra, UiTheme.BodyBold, (int)(22 * k), UiTheme.Paper));
            if (sector.Choices.Count > 1) lines.Add(($"{sector.At + 1} / {sector.Choices.Count}  ▲▼", UiTheme.Body, (int)(22 * k), UiTheme.Paper));
            if (sector.Current && shown is not null) lines.Add((_markCurrent, UiTheme.BodyBold, (int)(22 * k), UiTheme.Yellow));
        }
        var total = lines.Sum(l => l.Font.GetMultilineStringSize(l.Text, HorizontalAlignment.Center, wide, l.Size, 2).Y + 4);
        var y = middle.Y - total / 2;
        foreach (var (text, font, size, color) in lines)
        {
            DrawMultilineString(font, new Vector2(middle.X - wide / 2, y + font.GetAscent(size)), text, HorizontalAlignment.Center, wide, size, 2, color);
            y += font.GetMultilineStringSize(text, HorizontalAlignment.Center, wide, size, 2).Y + 4;
        }
    }

    // one centred line, with an ink edge when it lies over the world
    private void Line(Vector2 at, string text, Font font, int size, Color color, float wide, int edge)
    {
        var from = new Vector2(at.X - wide / 2, at.Y + font.GetAscent(size) / 2 - 2);
        if (edge > 0) DrawStringOutline(font, from, text, HorizontalAlignment.Center, wide, size, edge, UiTheme.Ink);
        DrawString(font, from, text, HorizontalAlignment.Center, wide, size, color);
    }
}
