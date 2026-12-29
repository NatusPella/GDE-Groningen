using Godot;

namespace Gde.Game.Ui;

/// <summary>The grip of the police on the player as a filling bar, with what to do about it.</summary>
public partial class ArrestMeter : VBoxContainer
{
    private const int BarWidth = 380, BarHeight = 18;

    private readonly string _title, _run, _drive;
    private readonly Label _label = UiTheme.Label("", UiTheme.TextSize, true);
    private readonly ProgressBar _bar = new() { MinValue = 0, MaxValue = 1, Step = 0, ShowPercentage = false, CustomMinimumSize = new Vector2(BarWidth, BarHeight) };

    public double Progress { get; private set; }

    public ArrestMeter(string title, string run, string drive)
    {
        (_title, _run, _drive) = (title, run, drive);
        AddThemeConstantOverride("separation", 6);
        MouseFilter = MouseFilterEnum.Ignore;
        _label.HorizontalAlignment = HorizontalAlignment.Center;
        AddChild(_label);
        _bar.AddThemeStyleboxOverride("background", UiTheme.Sheet(UiTheme.Paper, 4));
        _bar.AddThemeStyleboxOverride("fill", UiTheme.Sheet(UiTheme.Bad, 4));
        AddChild(_bar);
        Visible = false;
    }

    public void Show(double progress, bool driving)
    {
        Progress = Math.Clamp(progress, 0, 1);
        Visible = Progress > 0;
        if (!Visible) return;
        var text = $"{_title} · {(driving ? _drive : _run)}";
        if (_label.Text != text) _label.Text = text;
        _bar.Value = Progress;
        AccessibilityName = $"{_title} {(int)(Progress * 100)}%";
    }
}
