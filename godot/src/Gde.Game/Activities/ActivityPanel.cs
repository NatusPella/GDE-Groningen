using Godot;

namespace Gde.Game.Activities;

/// <summary>The screen layer of the activities: prompt, scoreboard, key help, short messages and the drawing.</summary>
public sealed partial class ActivityPanel : CanvasLayer
{
    private Label _prompt = null!, _title = null!, _lines = null!, _help = null!, _toast = null!;
    private PanelContainer _score = null!;

    public ActivityBoard Board { get; } = new();

    public override void _Ready()
    {
        var font = GD.Load<FontFile>("res://fonts/AtkinsonHyperlegible-Bold.ttf");
        var root = new Control { Theme = new Theme { DefaultFont = font, DefaultFontSize = 22 }, MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);

        _score = new PanelContainer { Visible = false };
        var box = new VBoxContainer { CustomMinimumSize = new Vector2(300, 0) };
        _title = new Label();
        _title.AddThemeFontSizeOverride("font_size", 28);
        _lines = new Label();
        box.AddChild(_title);
        box.AddChild(_lines);
        _score.AddChild(box);
        Anchor(root, _score, 0.74f, 0.16f, 0.98f, 0.5f);
        // a long line widens the board to the left, not off the screen
        _score.GrowHorizontal = Control.GrowDirection.Begin;

        _toast = Centred(root, 32, 0.2f, 0.1f, 0.8f, 0.17f);
        _prompt = Centred(root, 24, 0.2f, 0.62f, 0.8f, 0.76f);
        // under the scoreboard: the HUD keeps the bottom of the screen
        _help = Centred(root, 17, 0.74f, 0.52f, 0.98f, 0.8f);
        Anchor(root, Board, 0.3f, 0.3f, 0.7f, 0.82f);
        // in the columns of the HUD, so they never lie over its messages or the subtitles
        Ui.UiZones.Adopt(_toast, Ui.UiZone.Top, Ui.UiTheme.ButtonSize);
        Ui.UiZones.Adopt(_prompt, Ui.UiZone.Bottom);
    }

    private static void Anchor(Control root, Control child, float left, float top, float right, float bottom)
    {
        child.MouseFilter = Control.MouseFilterEnum.Ignore;
        root.AddChild(child);
        (child.AnchorLeft, child.AnchorTop, child.AnchorRight, child.AnchorBottom) = (left, top, right, bottom);
    }

    private static Label Centred(Control root, int size, float left, float top, float right, float bottom)
    {
        var label = new Label { HorizontalAlignment = HorizontalAlignment.Center, AutowrapMode = TextServer.AutowrapMode.WordSmart };
        label.AddThemeFontSizeOverride("font_size", size);
        label.AddThemeConstantOverride("outline_size", 6);
        label.AddThemeColorOverride("font_outline_color", Colors.Black);
        Anchor(root, label, left, top, right, bottom);
        return label;
    }

    public void Show(string prompt, string title, string lines, string help, string toast)
    {
        _prompt.Text = prompt;
        _title.Text = title;
        _lines.Text = lines;
        _help.Text = help;
        _toast.Text = toast;
        _score.Visible = title.Length > 0;
    }
}

/// <summary>Drawing surface; the running game supplies the picture each frame.</summary>
public sealed partial class ActivityBoard : Control
{
    private Action<Painter>? _picture;

    public void Show(Action<Painter>? picture)
    {
        _picture = picture;
        Visible = picture is not null;
        QueueRedraw();
    }

    public override void _Draw() => _picture?.Invoke(new Painter(this));
}
