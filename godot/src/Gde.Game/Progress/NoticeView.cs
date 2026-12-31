using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Progress;

/// <summary>Draws Notices at the right of the screen, above everything else.</summary>
public sealed partial class NoticeView : CanvasLayer
{
    private readonly Notices _notices;
    private Label _label = null!;
    private readonly Func<bool> _held;
    private int _seen = -1;

    /// <param name="held">True while the menu covers the lines: nothing runs out unread behind it.</param>
    public NoticeView(Notices notices, Func<bool> held)
    {
        (_notices, _held) = (notices, held);
        Layer = 5;
    }

    public override void _Ready()
    {
        _label = new Label { HorizontalAlignment = HorizontalAlignment.Right, AutowrapMode = TextServer.AutowrapMode.WordSmart, MouseFilter = Control.MouseFilterEnum.Ignore };
        UiTheme.SetSize(_label, Ui.UiTheme.TextSize);
        _label.ThemeTypeVariation = "WorldLabel";
        var root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        AddChild(root);
        Ui.SafeArea.Keep(root, Ui.Inset.Hud);
        root.AddChild(_label);
        (_label.AnchorLeft, _label.AnchorTop, _label.AnchorRight, _label.AnchorBottom) = (0.62f, 0.22f, 0.98f, 0.6f);
        // 522 wide with its margins (.tel)
        if (Ui.UiZones.Adopt(_label, Ui.UiZone.TopRight)) _label.CustomMinimumSize = new Vector2(480, 0);
    }

    public override void _Process(double delta)
    {
        if (!_held()) _notices.Advance(delta);
        if (_seen == _notices.Version) return;
        _seen = _notices.Version;
        _label.Text = string.Join("\n\n", _notices.Lines);
    }
}
