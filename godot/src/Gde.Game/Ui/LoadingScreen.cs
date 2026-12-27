using Godot;

namespace Gde.Game.Ui;

/// <summary>
/// Covers the screen while the world loads (route B of ADR 0096): a picture of the game without a veil. Starting up
/// shows the wordmark and stamps that fill; going somewhere shows the place and the way there. No percentage, and a
/// way out when it stops getting further or fails. Waiting to join somebody shows the same strip, and the other waits
/// of the game use <see cref="Background"/> and <see cref="Headed"/>.
/// </summary>
public sealed partial class LoadingScreen(Texts texts, Action quit) : CanvasLayer
{
    private const double Stall = 45;

    private Stamps? _stamps;
    private Track? _track;
    private Button? _quit;
    private double _since;
    private float _progress;

    /// <summary>The key of an error that stops the loading for good.</summary>
    public string? Error { get; init; }

    /// <summary>Where the game goes on; "Grunn" when nobody knows.</summary>
    public string? Place { get; init; }

    /// <summary>What the story asks next, under the place; may be missing.</summary>
    public string? Story { get; init; }

    /// <summary>The game starts up; false for a jump within a running game.</summary>
    public bool Boot { get; init; }

    /// <summary>Set while waiting to join somebody else's game: what gives up.</summary>
    public Action? Cancel { get; init; }

    public override void _Ready()
    {
        Layer = 9;
        var back = Background("luchtfoto");
        AddChild(back);

        var s = TitleArt.Scale(GetViewport().GetVisibleRect().Size);
        if (Error is not null) Failed(back, s);
        else if (Cancel is not null) Joining(back, s);
        else if (Boot) Starting(back, s);
        else Travelling(back, s);
    }

    private void Starting(Control back, float s)
    {
        var logo = TitleArt.Plate(TitleArt.Logo(texts[new("ui.subtitle")], 1.7f * s), (int)(28 * s), (int)(16 * s), (int)(6 * s));
        logo.RotationDegrees = -1.5f;
        var top = new CenterContainer { MouseFilter = Control.MouseFilterEnum.Ignore, AnchorRight = 1, OffsetTop = 70 * s, OffsetBottom = 420 * s };
        top.AddChild(logo);
        back.AddChild(top);

        _stamps = new Stamps(s);
        var column = UiTheme.Column((int)(8 * s));
        column.AddChild(_stamps);
        column.AddChild(Slow(s));
        Strip(back, column, s);

        var foot = UiTheme.Row((int)(12 * s));
        foot.AddChild(TitleArt.Plate(TitleArt.Label(texts[new("title.age")], (int)(16 * s)), (int)(9 * s), (int)(5 * s), 3, 2));
        var light = UiTheme.Row((int)(8 * s));
        light.AddChild(TitleArt.IconRect("energie", (int)(22 * s)));
        light.AddChild(TitleArt.Label(texts[new("title.load.flashing")], (int)(16 * s), false));
        foot.AddChild(TitleArt.Plate(light, (int)(12 * s), (int)(5 * s), 3, 2));
        foot.AnchorTop = foot.AnchorBottom = 1;
        foot.OffsetLeft = 56 * s;
        foot.OffsetTop = foot.OffsetBottom = -18 * s;
        foot.GrowVertical = Control.GrowDirection.Begin;
        back.AddChild(foot);
    }

    private void Travelling(Control back, float s)
    {
        var column = Headed(s, "laden", string.IsNullOrEmpty(Place) ? texts[new("title.load.grunn")] : Place);
        column.AddChild(_track = new Track(s));
        if (Story is { Length: > 0 })
        {
            var told = TitleArt.Label($"{texts[new("ui.load.story")]}: {Story}", (int)(20 * s), false);
            told.AutowrapMode = TextServer.AutowrapMode.WordSmart;
            column.AddChild(told);
        }
        column.AddChild(Slow(s));
        Strip(back, column, s);
    }

    private void Joining(Control back, float s)
    {
        var column = Headed(s, "samen", texts[new("multiplayer.joining")]);
        var stop = UiTheme.Button(texts[new("multiplayer.leave")], Cancel!, true);
        stop.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
        stop.AddThemeFontSizeOverride("font_size", (int)(22 * s));
        column.AddChild(stop);
        Strip(back, column, s);
        Input.MouseMode = Input.MouseModeEnum.Visible;
        stop.CallDeferred(Control.MethodName.GrabFocus);
    }

    /// <summary>The full screen behind a wait: paper, with a picture of the game over it.</summary>
    internal static Control Background(string photo)
    {
        var back = new ColorRect { Color = UiTheme.Paper, Theme = UiTheme.Theme };
        back.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        var picture = TitleArt.Cover(TitleArt.Photo(photo));
        picture.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        back.AddChild(picture);
        return back;
    }

    /// <summary>A column headed by a yellow sign with an icon and the title beside it.</summary>
    internal static VBoxContainer Headed(float s, string icon, string title)
    {
        var column = UiTheme.Column((int)(14 * s));
        var head = UiTheme.Row((int)(18 * s));
        var sign = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        sign.AddThemeStyleboxOverride("panel", TitleArt.Box(UiTheme.Yellow, 0, (int)(3 * s), (int)(12 * s), (int)(12 * s), (int)(12 * s)));
        sign.AddChild(TitleArt.IconRect(icon, (int)(48 * s)));
        head.AddChild(sign);
        head.AddChild(TitleArt.Label(title, (int)(60 * s)));
        column.AddChild(head);
        return column;
    }

    // only shown when it stops getting further
    private Control Slow(float s)
    {
        _quit = UiTheme.Button(texts[new("ui.quit")], quit, true);
        _quit.Visible = false;
        _quit.Text = $"{texts[new("title.load.slow")]} · {texts[new("ui.quit")]}";
        _quit.TooltipText = texts[new("ui.load.stalled")];
        _quit.AddThemeFontSizeOverride("font_size", (int)(22 * s));
        return _quit;
    }

    internal static void Strip(Control back, Control content, float s)
    {
        var strip = TitleArt.Plate(content, (int)(30 * s), (int)(22 * s), (int)(7 * s));
        strip.AnchorTop = strip.AnchorBottom = 1;
        strip.AnchorRight = 1;
        strip.OffsetLeft = 48 * s;
        strip.OffsetRight = -48 * s;
        strip.OffsetTop = strip.OffsetBottom = -66 * s;
        strip.GrowVertical = Control.GrowDirection.Begin;
        back.AddChild(strip);
    }

    private void Failed(Control back, float s)
    {
        var column = UiTheme.Column((int)(12 * s));
        column.CustomMinimumSize = new Vector2(560 * s, 0);
        column.AddChild(TitleArt.IconRect("waarschuwing", (int)(80 * s)));
        var title = TitleArt.Label(texts[new("ui.load.failed")], (int)(44 * s));
        title.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(title);
        var why = TitleArt.Label(texts[new(Error!)], (int)(20 * s), false);
        why.HorizontalAlignment = HorizontalAlignment.Center;
        why.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        column.AddChild(why);
        var button = UiTheme.Button(texts[new("ui.quit")], quit, true);
        button.SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter;
        button.AddThemeFontSizeOverride("font_size", (int)(22 * s));
        column.AddChild(button);
        var centre = new CenterContainer();
        centre.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        centre.AddChild(TitleArt.Plate(column, (int)(36 * s), (int)(28 * s), (int)(7 * s)));
        back.AddChild(centre);
        Input.MouseMode = Input.MouseModeEnum.Visible;
        button.CallDeferred(Control.MethodName.GrabFocus);
    }

    public void Show(float progress)
    {
        if (Error is not null || progress <= _progress) return;
        (_progress, _since) = (progress, 0);
        if (_quit is not null) _quit.Visible = false;
        if (_stamps is not null) _stamps.Progress = progress;
        if (_track is not null) _track.Progress = progress;
    }

    public override void _Process(double delta)
    {
        if (_quit is null || _quit.Visible || (_since += delta) < Stall) return;
        _quit.Visible = true;
        Input.MouseMode = Input.MouseModeEnum.Visible;
    }
}
