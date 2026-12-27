using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// Covers the screen while the world loads (ADR 0096, loadscreen.js): a picture of the game, where you are going, a bar
/// without a percentage with one line under it, and a way out when it stops getting further.
/// </summary>
public sealed partial class LoadingScreen(Texts texts, Action quit) : CanvasLayer
{
    private const double Stall = 45;

    private Label _status = null!;
    private ProgressBar _bar = null!;
    private Button _quit = null!;
    private double _since;

    /// <summary>The key of an error that stops the loading for good.</summary>
    public string? Error { get; init; }

    /// <summary>Where the game goes on; "Grunn" when nobody knows yet.</summary>
    public string? Place { get; init; }

    /// <summary>A saved game is picked up again, so it says "Verder in" and not "Naar".</summary>
    public bool Resumed { get; init; }

    public override void _Ready()
    {
        Layer = 9;
        var back = new ColorRect { Color = UiTheme.Paper, Theme = UiTheme.Theme };
        back.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(back);
        var photo = TitleArt.Cover(TitleArt.Photo("luchtfoto"));
        photo.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        back.AddChild(photo);

        var margin = new MarginContainer();
        margin.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        foreach (var side in new[] { "margin_left", "margin_right" }) margin.AddThemeConstantOverride(side, 80);
        foreach (var side in new[] { "margin_top", "margin_bottom" }) margin.AddThemeConstantOverride(side, 48);
        back.AddChild(margin);
        var column = UiTheme.Column(0);
        margin.AddChild(column);
        var logo = TitleArt.Plate(TitleArt.Logo(texts[new("ui.subtitle")]), 30, 20, 5);
        logo.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
        logo.RotationDegrees = -1.5f;
        column.AddChild(logo);
        column.AddChild(new Control { SizeFlagsVertical = Control.SizeFlags.ExpandFill });

        var sheet = UiTheme.Column(10);
        column.AddChild(TitleArt.Plate(sheet, 20, 14, 6));
        var kick = new PanelContainer { SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin };
        kick.AddThemeStyleboxOverride("panel", TitleArt.Box(UiTheme.Green, 0, 0, 0, 14, 0));
        var word = Error is not null ? "ui.load.failed" : Resumed ? "title.load.resume" : "title.load.to";
        kick.AddChild(TitleArt.Label(texts[new(word)].ToUpperInvariant(), 22, true, UiTheme.Paper));
        sheet.AddChild(kick);
        var name = TitleArt.Label(string.IsNullOrEmpty(Place) ? texts[new("title.load.grunn")] : Place, 64);
        name.AddThemeColorOverride("font_shadow_color", UiTheme.Pink);
        name.AddThemeConstantOverride("shadow_offset_x", 3);
        name.AddThemeConstantOverride("shadow_offset_y", 3);
        name.Visible = Error is null;
        sheet.AddChild(name);
        _bar = new ProgressBar { MaxValue = 1, Step = 0, ShowPercentage = false, CustomMinimumSize = new Vector2(0, 24), Visible = Error is null };
        _bar.AddThemeStyleboxOverride("background", TitleArt.Box(UiTheme.Paper, 0, 3, 0));
        var fill = TitleArt.Box(UiTheme.Green, 0, 3, 0);
        _bar.AddThemeStyleboxOverride("fill", fill);
        sheet.AddChild(_bar);
        _status = TitleArt.Label(Error is null ? texts[new("title.load.spot")] : texts[new(Error)], 22, false);
        _status.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        sheet.AddChild(_status);
        _quit = UiTheme.Button(texts[new("ui.quit")], quit, true);
        _quit.Visible = Error is not null;
        sheet.AddChild(_quit);
        if (Error is not null)
        {
            Input.MouseMode = Input.MouseModeEnum.Visible;
            _quit.CallDeferred(Control.MethodName.GrabFocus);
        }
    }

    public void Show(float progress)
    {
        if (progress <= _bar.Value) return;
        (_bar.Value, _since, _quit.Visible) = (progress, 0, false);
        // the steps of loadlogic.js
        _status.Text = texts[new(progress < 0.25f ? "title.load.spot" : progress < 0.6f ? "title.load.buildings"
            : progress < 0.9f ? "title.load.tiles" : "title.load.almost")];
    }

    public override void _Process(double delta)
    {
        if (Error is not null || (_since += delta) < Stall || _quit.Visible) return;
        _status.Text = texts[new("ui.load.stalled")];
        _quit.Visible = true;
        Input.MouseMode = Input.MouseModeEnum.Visible;
    }
}
