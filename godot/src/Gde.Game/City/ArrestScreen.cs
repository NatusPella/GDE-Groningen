using Gde.Game.Ui;
using Godot;

namespace Gde.Game.City;

/// <summary>The stamp on the fine after an arrest (bigmoment.js "opgepakt"): what it costs, what is gone and what stays.</summary>
public partial class ArrestScreen : CanvasLayer
{
    private const double Seconds = 6, Fade = 0.4;

    private Control _root = null!;
    private VBoxContainer _lines = null!;
    private double _left;

    public bool Showing => _left > 0;

    public override void _Ready()
    {
        Layer = 6;
        _root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore, Theme = UiTheme.Theme, Visible = false };
        AddChild(_root);
        _root.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        var shade = new ColorRect { Color = new Color(0.06f, 0.1f, 0.22f, 0.55f), MouseFilter = Control.MouseFilterEnum.Ignore };
        _root.AddChild(shade);
        shade.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        var centre = new CenterContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        _root.AddChild(centre);
        centre.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        _lines = UiTheme.Column(6);
        _lines.CustomMinimumSize = new Vector2(460, 0);
        centre.AddChild(UiTheme.Card(_lines));
    }

    public void Show(string small, string title, string line, IEnumerable<string> receipt)
    {
        foreach (var child in _lines.GetChildren()) child.QueueFree();
        _lines.AddChild(Centred(UiTheme.Label(small)));
        _lines.AddChild(Centred(UiTheme.Label(title.ToUpperInvariant(), 64, condensed: true, color: UiTheme.Danger)));
        _lines.AddChild(Centred(UiTheme.Label(line)));
        _lines.AddChild(new HSeparator());
        foreach (var row in receipt) _lines.AddChild(Centred(UiTheme.Label(row)));
        _left = Seconds;
        _root.Visible = true;
        _root.Modulate = Colors.White;
    }

    private static Label Centred(Label label)
    {
        label.HorizontalAlignment = HorizontalAlignment.Center;
        label.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        return label;
    }

    public override void _Process(double delta)
    {
        if (_left <= 0) return;
        _left -= delta;
        _root.Modulate = new Color(1, 1, 1, (float)Math.Clamp(_left / Fade, 0, 1));
        if (_left <= 0) _root.Visible = false;
    }
}
