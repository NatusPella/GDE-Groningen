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
    private float _target;

    /// <summary>Where the loading leads, and what the story asks next; either may be missing.</summary>
    public string? Destination { get; init; }
    public string? Story { get; init; }

    /// <summary>The key of an error that stops the loading for good.</summary>
    public string? Error { get; init; }

    public override void _Ready()
    {
        Layer = 9;
        var back = Backdrop.Picture(Error is null ? "luchtfoto" : "duif", 0.55f);
        AddChild(back);
        var centre = new CenterContainer();
        centre.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        back.AddChild(centre);
        var column = UiTheme.Column(16);
        centre.AddChild(column);
        _title = UiTheme.Label(texts[new(Error is null ? "ui.loading" : "ui.load.failed")], UiTheme.HeadingSize, true, UiTheme.Paper);
        column.AddChild(Backdrop.Logo(texts[new("ui.logo.mark")], texts[new("ui.logo.place")], texts[new("ui.subtitle")]));
        if (Destination is { } place)
        {
            // the destination on a signpost
            var sign = UiTheme.Row(8);
            sign.AddChild(Icons.Rect("bord", 32, UiTheme.Ink));
            sign.AddChild(UiTheme.Label(string.Format(texts[new("ui.load.to")], place), UiTheme.ButtonSize, true));
            var card = UiTheme.Card(sign);
            card.SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter;
            column.AddChild(card);
        }
        column.AddChild(_title);
        _title.HorizontalAlignment = HorizontalAlignment.Center;
        _bar = new ProgressBar { ThemeTypeVariation = "LoadBar", MaxValue = 1, Step = 0, CustomMinimumSize = new Vector2(480, 24), Visible = Error is null };
        column.AddChild(_bar);
        _trouble = UiTheme.Label(Error is null ? "" : texts[new(Error)], UiTheme.TextSize, false, UiTheme.Paper);
        _trouble.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        _trouble.CustomMinimumSize = new Vector2(480, 0);
        column.AddChild(_trouble);
        if (Story is { Length: > 0 } step && Error is null)
        {
            var told = UiTheme.Column(4);
            told.AddChild(UiTheme.Label(texts[new("ui.load.story")], UiTheme.HelpSize, true, UiTheme.Yellow));
            var line = UiTheme.Label(step, UiTheme.TextSize, false, UiTheme.Paper);
            line.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            line.CustomMinimumSize = new Vector2(480, 0);
            told.AddChild(line);
            column.AddChild(told);
        }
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
        if (progress <= _target) return;
        _target = progress;
        (_since, _trouble.Text, _quit.Visible) = (0, "", false);
        // the bar glides to where the loading is
        if (UiMotion.Still) _bar.Value = progress;
        else CreateTween().TweenProperty(_bar, "value", (double)progress, UiMotion.Slow);
    }

    public override void _Process(double delta)
    {
        if (Error is not null || (_since += delta) < Stall || _quit.Visible) return;
        _trouble.Text = texts[new("ui.load.stalled")];
        _quit.Visible = true;
        Input.MouseMode = Input.MouseModeEnum.Visible;
    }
}
