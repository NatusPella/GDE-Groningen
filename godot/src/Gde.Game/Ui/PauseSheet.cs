using Gde.Core;
using Godot;

namespace Gde.Game.Ui;

/// <summary>The shift, ride, match or game that runs now (menusession.js). Per player.</summary>
/// <param name="Why">Why it cannot be stopped now; null when it can.</param>
/// <param name="Note">What stopping really does.</param>
public sealed record PauseSession(string Icon, TextKey Kind, string Title, TextKey Note, TextKey? Why,
    TextKey ExtraLabel, string ExtraIcon, Action Extra, bool Riding, Action Stop)
{
    /// <summary>The town or village the player is at.</summary>
    public string? Place { get; init; }
    /// <summary>The colour, name and line of this activity or trade (<see cref="Looks"/>).</summary>
    public (string Name, string Line, Color Accent)? Look { get; init; }
    /// <summary>The halts of the line, with which one comes next.</summary>
    public (string[] Names, int Next)? Halts { get; init; }
}

/// <summary>
/// The small pause sheet of route B (ADR 0096): Verder, one button that fits this game, Besturing and Stoppen (held),
/// with what stopping costs under it; the whole menu one step further. The world goes on with others around.
/// </summary>
public partial class PauseSheet(Texts texts, PauseSession session, bool together) : Control
{
    private const double HoldSeconds = 0.9;
    private static readonly Color DangerInk = new("8c1d18");

    private Button _resume = null!, _stop = null!;
    private ColorRect _fill = null!;
    private PanelContainer _keys = null!;
    private double _held = -1;
    private float _s;

    public event Action? Closed;
    public event Action? MenuChosen;
    public event Action? ReportChosen;

    private int P(float value) => (int)MathF.Round(value * _s);

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        _s = TitleArt.Scale(GetViewportRect().Size);
        var shade = TitleArt.Cover(new GradientTexture2D
        {
            Gradient = new Gradient { Offsets = [0f, 1f], Colors = [new Color(UiTheme.Ink, 0.72f), new Color(UiTheme.Ink, 0.3f)] },
            Width = 256,
            Height = 4,
        });
        shade.StretchMode = TextureRect.StretchModeEnum.Scale;
        shade.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(shade);

        var column = UiTheme.Column(P(14));
        column.CustomMinimumSize = new Vector2(P(464), 0);
        var sheet = TitleArt.Plate(column, P(28), P(24), P(5));
        sheet.Position = new Vector2(P(56), P(56));
        AddChild(sheet);

        column.AddChild(Line(session.Icon, texts[session.Kind].ToUpperInvariant(), 17, 22, true, UiTheme.Green));
        var title = TitleArt.Label(session.Title, P(40));
        title.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        column.AddChild(title);
        if (session.Look is { } look)
        {
            column.AddChild(new ColorRect { Color = look.Accent, CustomMinimumSize = new Vector2(0, P(6)) });
            var words = TitleArt.Label($"{texts[new(look.Name)]}. {texts[new(look.Line)]}", P(17), false, UiTheme.Ink);
            words.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            column.AddChild(words);
        }
        if (session.Halts is { } halts)
        {
            column.AddChild(Stops(halts.Names, halts.Next));
            column.AddChild(Line("trein", halts.Names[halts.Next], 19, 28, false, UiTheme.Ink));
        }
        else if (session.Place is { } place) column.AddChild(Line("plek", place, 19, 28, false, UiTheme.Ink));

        var buttons = UiTheme.Column(P(10));
        column.AddChild(buttons);
        _resume = Choice(buttons, "hervat", "title.sheet.resume", () => Closed?.Invoke(), UiTheme.Yellow);
        var cap = TitleArt.Cap(Word("menu_cancel", "title.keys.esc"), _s);
        Right(_resume, cap);
        Choice(buttons, session.ExtraIcon, session.ExtraLabel.Id, () => session.Extra(), UiTheme.Paper);
        Button keys = null!;
        keys = Choice(buttons, "besturing", "ui.part.besturing", () =>
        {
            _keys.Visible = !_keys.Visible;
            foreach (var state in new[] { "normal", "hover" }) UiTheme.State(keys, state, Knob(_keys.Visible ? TitleArt.Selected : UiTheme.Paper));
        }, UiTheme.Paper);
        Choice(buttons, "waarschuwing", "report.title", () => ReportChosen?.Invoke(), UiTheme.Paper);
        _stop = Choice(buttons, "stop", "title.sheet.stop", null, UiTheme.Paper, DangerInk);
        var danger = Knob(UiTheme.Paper);
        danger.BorderColor = danger.ShadowColor = UiTheme.Danger;
        foreach (var state in new[] { "normal", "hover", "pressed" }) UiTheme.State(_stop, state, danger);
        _fill = new ColorRect { Color = new Color(UiTheme.Danger, 0.28f), MouseFilter = MouseFilterEnum.Ignore, Position = Vector2.One * P(3) };
        _stop.AddChild(_fill);
        Right(_stop, TitleArt.Label(texts[new("title.sheet.hold")], P(15), false, DangerInk));
        _stop.Disabled = session.Why is not null;
        _stop.ButtonDown += () => _held = 0;
        _stop.ButtonUp += Release;
        column.AddChild(Line("waarschuwing", texts[session.Why ?? session.Note], 17, 24, false, TitleArt.SoftInk));

        Keys();
        if (together)
        {
            var group = TitleArt.Plate(Line("samen", texts[new("title.sheet.group")], 17, 28, false, UiTheme.Ink), P(16), P(10), P(4));
            group.AnchorLeft = group.AnchorRight = group.AnchorTop = group.AnchorBottom = 1;
            group.OffsetLeft = group.OffsetRight = -P(56);
            group.OffsetTop = group.OffsetBottom = -P(92);
            group.GrowHorizontal = GrowDirection.Begin;
            group.GrowVertical = GrowDirection.Begin;
            AddChild(group);
        }

        var foot = UiTheme.Row(P(12));
        foot.AnchorTop = foot.AnchorBottom = foot.AnchorRight = 1;
        foot.OffsetLeft = P(32);
        foot.OffsetRight = -P(32);
        foot.OffsetTop = foot.OffsetBottom = -P(14);
        foot.GrowVertical = GrowDirection.Begin;
        AddChild(foot);
        var whole = Choice(foot, "menu", "title.sheet.menu", () => MenuChosen?.Invoke(), UiTheme.Paper);
        whole.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
        foot.AddChild(new Control { SizeFlagsHorizontal = SizeFlags.ExpandFill, MouseFilter = MouseFilterEnum.Ignore });
        var hints = UiTheme.Row(P(18));
        hints.AddChild(TitleArt.Hint(Word("menu_accept", "title.keys.enter"), texts[new("title.keys.choose")], _s));
        hints.AddChild(TitleArt.Hint(Word("menu_cancel", "title.keys.esc"), texts[new("title.keys.resume")], _s));
        var plate = TitleArt.Plate(hints, P(12), P(5), P(3));
        plate.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        foot.AddChild(plate);
        _resume.CallDeferred(Control.MethodName.GrabFocus);
    }

    private string Word(string action, string keys) => Controls.GameInput.Cap(action, texts[new(keys)], k => texts[new(k)]);

    // the line with its stops (.blijn): passed green, the next one large and yellow
    private Control Stops(string[] names, int next)
    {
        var line = new Control { CustomMinimumSize = new Vector2(0, P(60)), MouseFilter = MouseFilterEnum.Ignore, AccessibilityName = names[next] };
        line.Draw += () =>
        {
            var (y, left, step) = (line.Size.Y / 2, P(28), names.Length < 2 ? 0 : (line.Size.X - P(56)) / (names.Length - 1));
            line.DrawRect(new Rect2(left, y - P(5), line.Size.X - 2 * left, P(10)), UiTheme.Ink);
            line.DrawRect(new Rect2(left, y - P(3), line.Size.X - 2 * left, P(6)), UiTheme.Paper2);
            line.DrawRect(new Rect2(left, y - P(3), next * step, P(6)), UiTheme.Green);
            for (var i = 0; i < names.Length; i++)
            {
                var (centre, radius) = (new Vector2(left + i * step, y), i == next ? P(27) : P(17));
                line.DrawCircle(centre, radius, UiTheme.Ink, true, -1, true);
                line.DrawCircle(centre, radius - P(3), i < next ? UiTheme.Green : i == next ? UiTheme.Yellow : UiTheme.Paper, true, -1, true);
                if (i > next) continue;
                var size = i == next ? P(30) : P(18);
                var sign = i < next ? UiKit.Picture("check", size, UiTheme.Paper).Texture : TitleArt.Icon("trein", size);
                line.DrawTextureRect(sign, new Rect2(centre - Vector2.One * size / 2, Vector2.One * size), false, i < next ? UiTheme.Paper : Colors.White);
            }
        };
        return line;
    }

    // a sign of the title screen's own set, or of the icons of the interface
    private TextureRect Sign(string name, int size, Color color)
    {
        if (TitleArt.Has(name)) return TitleArt.IconRect(name, size, color);
        var picture = UiKit.Picture(name, size, color);
        (picture.ExpandMode, picture.StretchMode) = (TextureRect.ExpandModeEnum.IgnoreSize, TextureRect.StretchModeEnum.KeepAspectCentered);
        (picture.CustomMinimumSize, picture.SizeFlagsVertical) = (new Vector2(size, size), SizeFlags.ShrinkCenter);
        return picture;
    }

    private Control Line(string icon, string text, int size, int iconSize, bool condensed, Color color)
    {
        var row = UiTheme.Row(P(8));
        row.AddChild(Sign(icon, P(iconSize), color));
        var label = TitleArt.Label(text, P(size), condensed, color);
        label.VerticalAlignment = VerticalAlignment.Center;
        row.AddChild(label);
        return row;
    }

    private void Right(Button button, Control child)
    {
        var holder = new HBoxContainer { Alignment = BoxContainer.AlignmentMode.End, MouseFilter = MouseFilterEnum.Ignore };
        holder.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        holder.OffsetRight = -P(16);
        child.SizeFlagsVertical = SizeFlags.ShrinkCenter;
        holder.AddChild(child);
        button.AddChild(holder);
    }

    private StyleBoxFlat Knob(Color fill) => TitleArt.Box(fill, P(4), P(3), P(10), P(18), P(4));

    private Button Choice(Container column, string icon, string key, Action? chosen, Color fill, Color? ink = null)
    {
        var button = new Button { Text = texts[new(key)], Icon = TitleArt.Icon(icon, P(26), ink), Alignment = HorizontalAlignment.Left, CustomMinimumSize = new Vector2(0, P(52)) };
        UiTheme.SetSize(button, P(22));
        button.AddThemeConstantOverride("h_separation", P(10));
        if (ink is { } color)
            foreach (var state in new[] { "font_color", "font_hover_color", "font_focus_color", "font_pressed_color" }) UiTheme.Tint(button, state, color);
        var box = Knob(fill);
        UiTheme.State(button, "normal", box);
        UiTheme.State(button, "hover", box);
        var focus = TitleArt.Box(Colors.Transparent, 0, P(4), P(14));
        focus.BorderColor = UiTheme.Green;
        focus.SetExpandMarginAll(P(4));
        UiTheme.State(button, "focus", focus);
        button.MouseEntered += button.GrabFocus;
        if (chosen is not null) button.Pressed += chosen;
        column.AddChild(button);
        return button;
    }

    private void Keys()
    {
        var column = UiTheme.Column(P(14));
        column.AddChild(TitleArt.Label(texts[new("ui.part.besturing")], P(30)));
        var grid = new GridContainer { Columns = 2 };
        grid.AddThemeConstantOverride("h_separation", P(30));
        grid.AddThemeConstantOverride("v_separation", P(14));
        column.AddChild(grid);
        var rows = session.Riding
            ? new[] { ("gas", "pijl_omhoog"), ("steer", "besturing"), ("brake", "stop"), ("exit", "uitgang"), ("horn", "bel"), ("map", "kaart"), ("menu", "menu") }
            : [("walk", "lopen"), ("run", "energie"), ("use", "hand"), ("greet", "spelers"), ("map", "kaart"), ("phone", "telefoon"), ("menu", "menu")];
        foreach (var (row, icon) in rows)
        {
            var cell = UiTheme.Row(P(8));
            cell.CustomMinimumSize = new Vector2(P(237), P(38));
            cell.AddChild(TitleArt.IconRect(icon, P(28)));
            var label = TitleArt.Label(texts[new($"title.sheet.{row}")], P(17), false);
            label.SizeFlagsHorizontal = SizeFlags.ExpandFill;
            label.VerticalAlignment = VerticalAlignment.Center;
            cell.AddChild(label);
            cell.AddChild(TitleArt.Cap(texts[new($"title.sheet.{row}.key")], _s));
            grid.AddChild(cell);
        }
        _keys = TitleArt.Plate(column, P(28), P(24), P(5));
        _keys.Visible = false;
        _keys.CustomMinimumSize = new Vector2(P(560), 0);
        _keys.Position = new Vector2(P(604), P(56));
        AddChild(_keys);
    }

    private void Release()
    {
        _held = -1;
        _fill.Size = Vector2.Zero;
    }

    public override void _Process(double delta)
    {
        if (_held < 0) return;
        _held += delta;
        _fill.Size = new Vector2((float)Math.Min(1, _held / HoldSeconds) * (_stop.Size.X - P(6)), _stop.Size.Y - P(6));
        if (_held < HoldSeconds) return;
        Release();
        session.Stop();
        Closed?.Invoke();
    }
}
