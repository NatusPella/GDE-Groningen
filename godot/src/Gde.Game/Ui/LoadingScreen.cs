using Godot;

namespace Gde.Game.Ui;

/// <summary>Covers the screen while the world loads, with how far it is; says so when it stops getting further.</summary>
public sealed partial class LoadingScreen(Texts texts, Action quit) : CanvasLayer
{
    private const double Stall = 45;

    private Label _title = null!, _trouble = null!;
    private ProgressBar _bar = null!;
    private Button _quit = null!;
    private double _since;

    /// <summary>The key of an error that stops the loading for good.</summary>
    public string? Error { get; init; }

    public override void _Ready()
    {
        Layer = 9;
        var back = new ColorRect { Color = UiTheme.Backdrop, Theme = UiTheme.Theme };
        back.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(back);
        var centre = new CenterContainer();
        centre.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        back.AddChild(centre);
        var column = UiTheme.Column(16);
        centre.AddChild(column);
        _title = UiTheme.Label(texts[new(Error is null ? "ui.loading" : "ui.load.failed")], UiTheme.HeadingSize, true, UiTheme.Paper);
        column.AddChild(_title);
        _bar = new ProgressBar { MaxValue = 1, Step = 0, CustomMinimumSize = new Vector2(480, 24), Visible = Error is null };
        _bar.AddThemeStyleboxOverride("fill", new StyleBoxFlat { BgColor = UiTheme.Yellow });
        column.AddChild(_bar);
        _trouble = UiTheme.Label(Error is null ? "" : texts[new(Error)], UiTheme.TextSize, false, UiTheme.Paper);
        _trouble.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _trouble.CustomMinimumSize = new Vector2(480, 0);
        column.AddChild(_trouble);
        _quit = UiTheme.Button(texts[new("ui.quit")], quit, true);
        _quit.Visible = Error is not null;
        column.AddChild(_quit);
        if (Error is not null)
        {
            Input.MouseMode = Input.MouseModeEnum.Visible;
            _quit.CallDeferred(Control.MethodName.GrabFocus);
        }
    }

    public void Show(float progress)
    {
        if (progress <= _bar.Value) return;
        (_bar.Value, _since, _trouble.Text, _quit.Visible) = (progress, 0, "", false);
    }

    public override void _Process(double delta)
    {
        if (Error is not null || (_since += delta) < Stall || _quit.Visible) return;
        _trouble.Text = texts[new("ui.load.stalled")];
        _quit.Visible = true;
        Input.MouseMode = Input.MouseModeEnum.Visible;
    }
}
