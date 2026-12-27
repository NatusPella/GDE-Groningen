using Godot;

namespace Gde.Game.Activities;

/// <summary>The screen layer of the activities: prompt, scoreboard, key help, short messages and the drawing.</summary>
public sealed partial class ActivityPanel : CanvasLayer
{
    private HBoxContainer _prompt = null!;
    private string _asked = "";
    private Label _toast = null!;
    private JobCard _card = null!;
    private readonly JobCard.Neighbours _hud = new();
    private double _look;

    public ActivityBoard Board { get; } = new();

    public override void _Ready()
    {
        var root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        AddChild(root);
        Ui.SafeArea.Keep(root, Ui.Inset.Hud);

        _card = new JobCard();
        _card.Hang(root);

        _toast = Centred(root, 32, 0.2f, 0.1f, 0.8f, 0.17f);
        _prompt = Ui.UiTheme.Row(16);
        _prompt.Alignment = BoxContainer.AlignmentMode.Center;
        Anchor(root, _prompt, 0.2f, 0.62f, 0.8f, 0.76f);
        Anchor(root, Board, 0.3f, 0.3f, 0.7f, 0.82f);
        // in the columns of the HUD, so they never lie over its messages or the subtitles
        Ui.UiZones.Adopt(_toast, Ui.UiZone.Top, Ui.UiTheme.ButtonSize);
        Ui.UiZones.Adopt(_prompt, Ui.UiZone.Bottom, () => _asked.Length > 0);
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
        label.ThemeTypeVariation = "WorldLabel";
        Anchor(root, label, left, top, right, bottom);
        return label;
    }

    public void Show(string prompt, CardModel card, string toast)
    {
        if (prompt != _asked) Ui.HudStyle.Fill(_prompt, Gde.Ui.HudText.Prompts(_asked = prompt));
        _toast.Text = toast;
        _card.Show(card);
    }

    public override void _Process(double delta)
    {
        if ((_look -= delta) > 0 || !_card.Visible) return;
        _look = 0.2;
        _card.Below(_hud.Corner(this));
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
