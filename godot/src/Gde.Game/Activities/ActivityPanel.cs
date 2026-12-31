using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Activities;

/// <summary>The screen layer of the activities: prompt, scoreboard, key help, short messages and the drawing.</summary>
public sealed partial class ActivityPanel : CanvasLayer
{
    private VBoxContainer _prompt = null!;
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
        // key hints stand bottom right, at most two (DESIGN_SYSTEM.md, "HUD corners")
        _prompt = Ui.UiTheme.Column(9);
        Anchor(root, _prompt, 0.7f, 0.78f, 0.98f, 0.96f);
        Anchor(root, Board, 0.32f, 0.34f, 0.68f, 0.76f);
        // in the columns of the HUD, so they never lie over its messages or the subtitles
        Ui.UiZones.Adopt(_toast, Ui.UiZone.Top, Ui.UiTheme.ButtonSize);
        Ui.UiZones.Adopt(_prompt, Ui.UiZone.AboveSpeed, () => _asked.Length > 0);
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
        UiTheme.SetSize(label, size);
        label.ThemeTypeVariation = "WorldLabel";
        Anchor(root, label, left, top, right, bottom);
        return label;
    }

    public void Show(string prompt, CardModel card, string toast)
    {
        if (prompt != _asked) Ui.HudStyle.Fill(_prompt, [.. Gde.Ui.HudText.Prompts(_asked = prompt).Take(2)]);
        Board.Title = card.Title;
        _toast.Text = toast;
        _card.Show(card);
    }

    public override void _Process(double delta)
    {
        // an explanation stands top left: the board makes room for it
        var aside = Board.Visible && Ui.ExplainCard.Up(this) ? 0.05f : 0;
        (Board.AnchorLeft, Board.AnchorRight) = (0.32f + aside, 0.68f + aside);
        if ((_look -= delta) > 0 || !_card.Visible) return;
        _look = 0.2;
        _card.Below(_hud.Corner(this), _hud.Goal(this));
    }
}

/// <summary>Drawing surface; the running game supplies the picture each frame.</summary>
public sealed partial class ActivityBoard : Control
{
    /// <summary>The group a board is in: what stands in the world keeps beside it.</summary>
    public const string Group = "activity-board";

    private Action<Painter>? _picture;

    /// <summary>The paper the game is drawn on, its name band included, on screen.</summary>
    public Rect2 Sheet => GetGlobalRect().Grow(15).GrowSide(Side.Top, Title.Length > 0 ? 63 : 0);

    public override void _Ready() => AddToGroup(Group);

    /// <summary>The name of the game, on the band of its board.</summary>
    public string Title { get; set; } = "";

    public void Show(Action<Painter>? picture)
    {
        _picture = picture;
        Visible = picture is not null;
        QueueRedraw();
    }

    public override void _Draw() => _picture?.Invoke(new Painter(this));
}
