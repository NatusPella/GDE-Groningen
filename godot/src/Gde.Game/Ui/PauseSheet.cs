using Gde.Core;
using Godot;

namespace Gde.Game.Ui;

/// <summary>The shift, ride, match or game that runs now (menusession.js). Per player.</summary>
/// <param name="Why">Why it cannot be stopped now; null when it can.</param>
/// <param name="Note">What stopping really does.</param>
public sealed record PauseSession(string Icon, TextKey Kind, string Title, TextKey Note, TextKey? Why,
    TextKey ExtraLabel, string ExtraIcon, Action Extra, bool Riding, Action Stop);

/// <summary>
/// The small pause sheet of ADR 0096 (pausesheet.js): Verder, one button that fits this game, Besturing, Stoppen (held)
/// and the whole menu one step further. The world goes on with others around.
/// </summary>
public partial class PauseSheet(Texts texts, PauseSession session, bool together) : Control
{
    private const double HoldSeconds = 0.6;

    private Button _resume = null!, _stop = null!;
    private ColorRect _fill = null!;
    private PanelContainer _keys = null!;
    private double _held = -1;

    public event Action? Closed;
    public event Action? MenuChosen;

    public override void _Ready()
    {
        SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect);
        Full(new ColorRect { Color = new Color(UiTheme.Ink, 0.45f) });
        var left = new MarginContainer();
        Full(left);
        left.AddThemeConstantOverride("margin_left", 60);
        left.AddThemeConstantOverride("margin_top", 24);
        left.AddThemeConstantOverride("margin_bottom", 24);
        var stack = UiTheme.Column(14);
        stack.Alignment = BoxContainer.AlignmentMode.Center;
        stack.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
        left.AddChild(stack);

        var column = UiTheme.Column(12);
        column.CustomMinimumSize = new Vector2(470, 0);
        var sheet = TitleArt.Plate(column, 24, 22, 6);
        stack.AddChild(sheet);
        var eyebrow = UiTheme.Row(10);
        eyebrow.AddChild(TitleArt.IconRect(session.Icon, 30));
        eyebrow.AddChild(TitleArt.Label(texts[session.Kind].ToUpperInvariant(), 20));
        column.AddChild(eyebrow);
        var title = TitleArt.Label(session.Title, 44);
        title.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        column.AddChild(title);
        _resume = Choice(column, "hervat", "title.sheet.resume", () => Closed?.Invoke(), UiTheme.Yellow);
        var extra = Choice(column, session.ExtraIcon, session.ExtraLabel.Id, () => session.Extra(), UiTheme.Paper);
        Choice(column, "besturing", "ui.part.besturing", () => _keys.Visible = !_keys.Visible, UiTheme.Paper);
        _stop = Choice(column, "stop", "title.sheet.stop", null, UiTheme.Paper);
        _stop.AddThemeStyleboxOverride("normal", Danger(UiTheme.Paper));
        _stop.AddThemeStyleboxOverride("hover", Danger(UiTheme.Paper));
        _stop.AddThemeStyleboxOverride("pressed", Danger(UiTheme.Paper));
        _fill = new ColorRect { Color = new Color(UiTheme.Danger, 0.45f), MouseFilter = MouseFilterEnum.Ignore, Position = new Vector2(3, 3) };
        _stop.AddChild(_fill);
        var hold = TitleArt.Label(texts[new("title.sheet.hold")], 18, false);
        hold.HorizontalAlignment = HorizontalAlignment.Right;
        hold.VerticalAlignment = VerticalAlignment.Center;
        hold.SetAnchorsAndOffsetsPreset(LayoutPreset.FullRect, LayoutPresetMode.KeepSize, 16);
        _stop.AddChild(hold);
        _stop.Disabled = session.Why is not null;
        _stop.ButtonDown += () => _held = 0;
        _stop.ButtonUp += Release;
        var note = TitleArt.Label(texts[session.Why ?? session.Note], 20, false);
        note.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        column.AddChild(note);

        var whole = UiTheme.Button(texts[new("title.sheet.menu")], () => MenuChosen?.Invoke());
        whole.Icon = TitleArt.Icon("menu", 26);
        whole.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
        stack.AddChild(whole);

        Keys();
        if (together)
        {
            var group = UiTheme.Row(10);
            group.AddChild(TitleArt.IconRect("samen", 28));
            group.AddChild(TitleArt.Label(texts[new("title.sheet.group")], 20, false));
            var plate = TitleArt.Plate(group, 16, 8);
            plate.SetAnchorsAndOffsetsPreset(LayoutPreset.TopRight, LayoutPresetMode.Minsize, 36);
            plate.GrowHorizontal = GrowDirection.Begin;
            AddChild(plate);
        }
        _resume.CallDeferred(Control.MethodName.GrabFocus);
    }

    private void Full(Control child)
    {
        child.SetAnchorsPreset(LayoutPreset.FullRect);
        AddChild(child);
    }

    private static StyleBoxFlat Danger(Color fill)
    {
        var box = TitleArt.Box(fill, 4, 3, 10, 16, 8);
        box.BorderColor = UiTheme.Danger;
        return box;
    }

    private Button Choice(Container column, string icon, string key, Action? chosen, Color fill)
    {
        var button = new Button { Text = texts[new(key)], Icon = TitleArt.Icon(icon, 28), Alignment = HorizontalAlignment.Left, CustomMinimumSize = new Vector2(0, 60) };
        button.AddThemeConstantOverride("h_separation", 12);
        var box = TitleArt.Box(fill, 4, 3, 10, 16, 8);
        button.AddThemeStyleboxOverride("normal", box);
        button.AddThemeStyleboxOverride("hover", box);
        var focus = TitleArt.Box(Colors.Transparent, 0, 5, 14);
        focus.BorderColor = UiTheme.Green;
        focus.SetExpandMarginAll(5);
        button.AddThemeStyleboxOverride("focus", focus);
        button.MouseEntered += button.GrabFocus;
        if (chosen is not null) button.Pressed += chosen;
        column.AddChild(button);
        return button;
    }

    private void Keys()
    {
        var column = UiTheme.Column(14);
        column.AddChild(TitleArt.Label(texts[new("ui.part.besturing")], 36));
        var grid = new GridContainer { Columns = 2 };
        grid.AddThemeConstantOverride("h_separation", 40);
        grid.AddThemeConstantOverride("v_separation", 14);
        column.AddChild(grid);
        foreach (var row in session.Riding ? new[] { "gas", "steer", "brake", "exit", "horn", "map", "menu" } : ["walk", "run", "use", "greet", "map", "phone", "menu"])
        {
            var cell = UiTheme.Column(2);
            cell.AddChild(TitleArt.Label(texts[new($"title.sheet.{row}")], 20, false));
            var cap = UiTheme.KeyCap(texts[new($"title.sheet.{row}.key")]);
            cap.SizeFlagsHorizontal = SizeFlags.ShrinkBegin;
            cell.AddChild(cap);
            grid.AddChild(cell);
        }
        _keys = TitleArt.Plate(column, 24, 22, 6);
        _keys.Visible = false;
        _keys.SetAnchorsAndOffsetsPreset(LayoutPreset.CenterRight, LayoutPresetMode.Minsize, 60);
        _keys.GrowHorizontal = GrowDirection.Begin;
        _keys.GrowVertical = GrowDirection.Both;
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
        _fill.Size = new Vector2((float)Math.Min(1, _held / HoldSeconds) * (_stop.Size.X - 6), _stop.Size.Y - 6);
        if (_held < HoldSeconds) return;
        Release();
        session.Stop();
        Closed?.Invoke();
    }
}
