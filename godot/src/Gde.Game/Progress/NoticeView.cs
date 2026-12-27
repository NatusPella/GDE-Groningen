using Godot;

namespace Gde.Game.Progress;

/// <summary>Draws Notices at the right of the screen, above everything else.</summary>
public sealed partial class NoticeView : CanvasLayer
{
    private readonly Notices _notices;
    private Label _label = null!;
    private int _seen = -1;

    public NoticeView(Notices notices)
    {
        _notices = notices;
        Layer = 5;
    }

    public override void _Ready()
    {
        _label = new Label { HorizontalAlignment = HorizontalAlignment.Right, AutowrapMode = TextServer.AutowrapMode.WordSmart, MouseFilter = Control.MouseFilterEnum.Ignore };
        _label.AddThemeFontOverride("font", GD.Load<FontFile>("res://fonts/AtkinsonHyperlegible-Bold.ttf"));
        _label.AddThemeFontSizeOverride("font_size", 22);
        _label.AddThemeConstantOverride("outline_size", 6);
        _label.AddThemeColorOverride("font_outline_color", Colors.Black);
        AddChild(_label);
        (_label.AnchorLeft, _label.AnchorTop, _label.AnchorRight, _label.AnchorBottom) = (0.62f, 0.22f, 0.98f, 0.6f);
        Ui.UiZones.Adopt(_label, Ui.UiZone.TopRight);
    }

    public override void _Process(double delta)
    {
        _notices.Advance(delta);
        if (_seen == _notices.Version) return;
        _seen = _notices.Version;
        _label.Text = string.Join("\n\n", _notices.Lines);
    }
}
