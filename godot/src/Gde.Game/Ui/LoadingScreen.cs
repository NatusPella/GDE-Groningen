using Gde.Ui;
using Godot;

namespace Gde.Game.Ui;

/// <summary>What the yellow band of a mission shows (.missieband).</summary>
public sealed record MissionBand(string Title, int Done, int Of, long Reward);

/// <summary>
/// Covers the screen while the world loads (route B of ADR 0096): a picture of the game without a veil. Starting up
/// shows the wordmark and stamps that fill; every other wait has a picture and a way of its own (<see cref="LoadTrip"/>).
/// No percentage. A failure offers again, report and the main menu; a wait that stops getting further becomes "lang".
/// The other waits of the game use <see cref="Background"/> and <see cref="Headed"/>.
/// </summary>
public sealed partial class LoadingScreen(Texts texts, Action quit) : CanvasLayer
{
    private const string ReportUrl = "https://github.com/NatusPella/GDE-Groningen/issues/new/choose";

    // full for a moment when the world is there, then out: the far view and the green come in behind it
    private const double Hold = 0.25, Fade = 0.25;

    private Control _back = null!;
    private Stamps? _stamps;
    private Track? _track;
    private Iris? _iris;
    private TextureRect? _night;
    private float _s, _progress;
    private double _since, _ran, _leaving = -1;
    private bool _slow;

    /// <summary>The key of an error that stops the loading for good.</summary>
    public string? Error { get; init; }

    /// <summary>A second line under <see cref="Error"/>, such as the folder that was looked in.</summary>
    public string? Detail { get; init; }

    /// <summary>Where the game goes on; "Grunn" when nobody knows.</summary>
    public string? Place { get; init; }

    /// <summary>The game starts up; false for a jump within a running game.</summary>
    public bool Boot { get; init; }

    /// <summary>Set while waiting to join somebody else's game: what gives up.</summary>
    public Action? Cancel { get; init; }

    /// <summary>What the wait is for; a loaded game when nobody says.</summary>
    public LoadTrip Trip { get; init; } = new(LoadKind.Game);

    public MissionBand? Mission { get; init; }

    /// <summary>The key of a warning shown while the game starts.</summary>
    public string? Warning { get; init; }

    /// <summary>The way to the main menu; without it the game starts over, which ends on the title screen.</summary>
    public Action? ToTitle { get; init; }

    /// <summary>The picture fills by itself in this many seconds, up to <see cref="Upto"/>; 0: <see cref="Show"/> drives it.</summary>
    public double Runs { get; init; }

    public float Upto { get; init; } = 1;

    /// <summary>Leaves when its own time is up.</summary>
    public bool Ends { get; init; }

    /// <summary>Where the bar starts, when another screen already filled a part.</summary>
    public float From { get; set; }

    /// <summary>Without progress for this long, the screen says so and offers a way out.</summary>
    public double StallSeconds { get; init; } = 45;

    private static int _up;

    /// <summary>A loading screen is on screen, so no other full picture belongs over it.</summary>
    public static bool Up => _up > 0;

    public override void _EnterTree() => _up++;

    public override void _ExitTree() => _up--;

    public override void _Ready()
    {
        Layer = 9;
        _s = TitleArt.Scale(GetViewport().GetVisibleRect().Size);
        Build();
    }

    private void Build()
    {
        _stamps = null;
        _track = null;
        _iris = null;
        _night = null;
        var look = Shown.Look;
        var door = Error is null && Cancel is null && !Boot && !_slow && Trip.Kind == LoadKind.Door;
        _back = Background(Error is not null ? "duif" : Cancel is not null ? "kermis" : Boot && !_slow ? "luchtfoto" : look.Photo);
        AddChild(_back);
        if (Error is not null) Failed();
        else if (Cancel is not null) Joining();
        else if (door) Stepping();
        else if (Boot && !_slow) Starting();
        else Going();
        Apply();
    }

    private LoadTrip Shown => _slow ? new(LoadKind.Slow) : Trip;

    private string T(string key) => texts[new(key)];

    private void Starting()
    {
        var logo = TitleArt.Logo(texts[new("ui.subtitle")], 1.35f * _s);
        // the design has the name alone here
        var subtitle = logo.GetChild(logo.GetChildCount() - 1);
        logo.RemoveChild(subtitle);
        subtitle.Free();
        var plate = TitleArt.Plate(logo, (int)(28 * _s), (int)(16 * _s), (int)(6 * _s));
        plate.AnchorLeft = plate.AnchorRight = 0.5f;
        plate.OffsetTop = 110 * _s;
        plate.GrowHorizontal = Control.GrowDirection.Both;
        // a child of a plain control keeps its tilt; a container would straighten it
        plate.Resized += () => plate.PivotOffset = plate.Size / 2;
        plate.RotationDegrees = -2;
        _back.AddChild(plate);

        if (Warning is not null)
        {
            var words = TitleArt.Label(T(Warning), (int)(20 * _s), false);
            words.HorizontalAlignment = HorizontalAlignment.Center;
            var note = TitleArt.Plate(words, (int)(20 * _s), (int)(12 * _s), (int)(4 * _s));
            note.AnchorLeft = note.AnchorRight = 0.5f;
            note.OffsetTop = 330 * _s;
            note.GrowHorizontal = Control.GrowDirection.Both;
            _back.AddChild(note);
        }

        _stamps = new Stamps(_s);
        Strip(_back, _stamps, _s);

        var foot = UiTheme.Row((int)(12 * _s));
        foot.AddChild(TitleArt.Plate(TitleArt.Label(T("title.age"), (int)(16 * _s)), (int)(9 * _s), (int)(5 * _s), 3, 2));
        var light = UiTheme.Row((int)(8 * _s));
        light.AddChild(TitleArt.IconRect("energie", (int)(22 * _s)));
        light.AddChild(TitleArt.Label(T("title.load.flashing"), (int)(16 * _s), false));
        foot.AddChild(TitleArt.Plate(light, (int)(12 * _s), (int)(5 * _s), 3, 2));
        foot.AnchorTop = foot.AnchorBottom = 1;
        foot.OffsetLeft = 56 * _s;
        foot.OffsetTop = foot.OffsetBottom = -18 * _s;
        foot.GrowVertical = Control.GrowDirection.Begin;
        _back.AddChild(foot);
    }

    // a travel, a night, the hospital, the station, a mission, a saved game, or a wait that takes long
    private void Going()
    {
        var trip = Shown;
        var look = trip.Look;
        if (trip.Kind == LoadKind.Sleep) _night = _back.GetChild<TextureRect>(0);
        _track = new Track(_s, look.From, look.Traveller, look.To);
        if (trip.Kind == LoadKind.Mission && Mission is { } mission)
        {
            Band(mission);
            Strip(_back, _track, _s, low: true);
            return;
        }
        var title = look.Heading is { } key ? T(key) : string.IsNullOrEmpty(Place) ? T("title.load.grunn") : Place;
        var column = Headed(_s, look.Icon, title);
        var head = column.GetChild<HBoxContainer>(0);
        head.AddChild(new Control { SizeFlagsHorizontal = Control.SizeFlags.ExpandFill, MouseFilter = Control.MouseFilterEnum.Ignore });
        if (trip.Kind is LoadKind.Hospital or LoadKind.Police)
        {
            if (trip.Free) Note(head, "coins", T("ui.load.free"));
            else if (trip.Cost > 0) Note(head, "coins", UiFormat.Money(-trip.Cost));
        }
        else if (trip.Seconds > 0)
            Note(head, "clock", string.Format(T("ui.load.minutes"), Math.Max(1, (int)Math.Round(trip.Seconds / 60))));
        column.AddChild(_track);
        if (_slow) column.AddChild(WaysOut());
        Strip(_back, column, _s);
    }

    private void Note(HBoxContainer head, string icon, string text)
    {
        head.AddChild(LoadingSigns.Rect(icon, (int)(30 * _s)));
        var label = TitleArt.Label(text, (int)(28 * _s));
        label.VerticalAlignment = VerticalAlignment.Center;
        head.AddChild(label);
    }

    private Control WaysOut()
    {
        var row = UiTheme.Row((int)(14 * _s));
        // with others connected there is no jumping to the title: stopping leaves the session as it should
        var menu = ToTitle is null ? null : UiKit.Knob("list", T("ui.load.menu"), ToTitle, true);
        if (menu is not null) row.AddChild(menu);
        var stop = UiKit.Knob("power", T("ui.quit"), quit, menu is null);
        row.AddChild(stop);
        MouseGrab.Release();
        (menu ?? stop).CallDeferred(Control.MethodName.GrabFocus);
        return row;
    }

    private void Band(MissionBand mission)
    {
        var shadow = new ColorRect { Color = UiTheme.Pink, MouseFilter = Control.MouseFilterEnum.Ignore };
        var band = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        var yellow = new PrintBox { BgColor = UiTheme.Yellow, BorderColor = UiTheme.Ink };
        yellow.BorderWidthTop = yellow.BorderWidthBottom = (int)(5 * _s);
        yellow.ContentMarginLeft = yellow.ContentMarginRight = 120 * _s;
        yellow.ContentMarginTop = yellow.ContentMarginBottom = 26 * _s;
        UiTheme.Panel(band, yellow);

        var row = UiTheme.Row((int)(20 * _s));
        var faces = UiTheme.Row((int)(-44 * _s));
        for (var i = 0; i < 2; i++) faces.AddChild(Face());
        row.AddChild(faces);
        var words = UiTheme.Column((int)(10 * _s));
        var title = TitleArt.Label(mission.Title, (int)(92 * _s));
        title.ThemeTypeVariation = UiTheme.Misprint;
        words.AddChild(title);
        var facts = UiTheme.Row((int)(8 * _s));
        if (mission.Of > 1)
        {
            facts.AddChild(LoadingSigns.Rect("book-open", (int)(28 * _s)));
            facts.AddChild(UiKit.Pips(mission.Done, mission.Of, mission.Done));
            facts.AddChild(new Control { CustomMinimumSize = new Vector2(14 * _s, 0) });
        }
        if (mission.Reward > 0)
        {
            facts.AddChild(LoadingSigns.Rect("coins", (int)(28 * _s)));
            facts.AddChild(TitleArt.Label(UiFormat.Money(mission.Reward), (int)(26 * _s)));
        }
        words.AddChild(facts);
        row.AddChild(words);
        band.AddChild(row);

        foreach (var (part, drop) in new (Control, float)[] { (shadow, 9), (band, 0) })
        {
            part.AnchorRight = 1;
            part.OffsetLeft = -40 * _s;
            part.OffsetRight = 40 * _s;
            part.OffsetTop = (210 + drop) * _s;
            _back.AddChild(part);
            part.RotationDegrees = -2.5f;
        }
        band.Resized += () =>
        {
            band.PivotOffset = shadow.PivotOffset = band.Size / 2;
            shadow.Size = band.Size;
        };
    }

    private Control Face()
    {
        var size = 118 * _s;
        var face = new PanelContainer { MouseFilter = Control.MouseFilterEnum.Ignore, CustomMinimumSize = new Vector2(size, size) };
        UiTheme.Panel(face, TitleArt.Box(UiTheme.Green, 0, (int)(4 * _s), (int)(size / 2)));
        face.AddChild(LoadingSigns.Rect("user", (int)(70 * _s), UiTheme.Paper));
        return face;
    }

    // a step through a door: the hole in the ink opens, with a sign of where
    private void Stepping()
    {
        _iris = new Iris { MouseFilter = Control.MouseFilterEnum.Ignore };
        _back.AddChild(_iris);
        _iris.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        var row = UiTheme.Row((int)(18 * _s));
        row.AddChild(LoadingSigns.Rect(Trip.Look.Icon, (int)(48 * _s)));
        row.AddChild(TitleArt.Label(string.IsNullOrEmpty(Place) ? T("title.load.grunn") : Place, (int)(60 * _s)));
        Strip(_back, row, _s);
    }

    private void Joining()
    {
        var column = Headed(_s, "samen", T("multiplayer.joining"));
        var stop = UiTheme.Button(T("multiplayer.leave"), Cancel!, true);
        stop.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
        UiTheme.SetSize(stop, (int)(22 * _s));
        column.AddChild(stop);
        Strip(_back, column, _s);
        MouseGrab.Release();
        stop.CallDeferred(Control.MethodName.GrabFocus);
    }

    private void Failed()
    {
        var veil = new ColorRect { Color = new Color(UiTheme.Ink, 0.6f), MouseFilter = Control.MouseFilterEnum.Ignore };
        _back.AddChild(veil);
        veil.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);

        var column = UiTheme.Column((int)(14 * _s));
        column.AddChild(TitleArt.IconRect("waarschuwing", (int)(80 * _s)));
        var title = TitleArt.Label(T("ui.load.failed"), (int)(40 * _s));
        title.ThemeTypeVariation = UiTheme.Misprint;
        title.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(title);
        var why = TitleArt.Label(T(Error!), (int)(20 * _s), false);
        why.HorizontalAlignment = HorizontalAlignment.Center;
        column.AddChild(why);
        if (Detail is not null)
        {
            var detail = TitleArt.Label(Detail, (int)(15 * _s), false);
            detail.HorizontalAlignment = HorizontalAlignment.Center;
            column.AddChild(detail);
        }
        var row = UiTheme.Row((int)(14 * _s));
        row.Alignment = BoxContainer.AlignmentMode.Center;
        var again = UiKit.Knob("arrow-counter-clockwise", T("ui.load.retry"), Restart, true);
        row.AddChild(again);
        row.AddChild(UiKit.Knob("chat-circle-dots", T("ui.load.report"), () => OS.ShellOpen(ReportUrl)));
        row.AddChild(UiKit.Knob("list", T("ui.load.menu"), ToTitle ?? Restart));
        column.AddChild(row);
        var centre = new CenterContainer();
        _back.AddChild(centre);
        centre.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        centre.AddChild(TitleArt.Plate(column, (int)(36 * _s), (int)(28 * _s), (int)(7 * _s)));
        MouseGrab.Release();
        again.CallDeferred(Control.MethodName.GrabFocus);
    }

    // after the click is done: its sound plays in the scene that goes away
    private void Restart() => Callable.From(() => { GetTree().ReloadCurrentScene(); }).CallDeferred();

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
        UiTheme.Panel(sign, TitleArt.Box(UiTheme.Yellow, 0, (int)(3 * s), (int)(12 * s), (int)(12 * s), (int)(12 * s)));
        sign.AddChild(LoadingSigns.Rect(icon, (int)(48 * s)));
        head.AddChild(sign);
        var label = TitleArt.Label(title, (int)(60 * s));
        label.ThemeTypeVariation = UiTheme.Misprint;
        head.AddChild(label);
        column.AddChild(head);
        return column;
    }

    /// <summary>The paper strip along the bottom (.strook); <paramref name="low"/> under a band.</summary>
    internal static void Strip(Control back, Control content, float s, bool low = false)
    {
        var margin = new MarginContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        margin.AddThemeConstantOverride("margin_left", (int)(30 * s));
        margin.AddThemeConstantOverride("margin_right", (int)(30 * s));
        margin.AddThemeConstantOverride("margin_top", (int)((low ? 18 : 22) * s));
        margin.AddThemeConstantOverride("margin_bottom", (int)((low ? 18 : 24) * s));
        margin.AddChild(content);
        var strip = TitleArt.Plate(margin, 0, 0, (int)(7 * s), UiTheme.Edge);
        strip.AnchorTop = strip.AnchorBottom = 1;
        strip.AnchorRight = 1;
        strip.OffsetLeft = 48 * s;
        strip.OffsetRight = -48 * s;
        strip.OffsetTop = strip.OffsetBottom = -(low ? 44 : 66) * s;
        strip.GrowVertical = Control.GrowDirection.Begin;
        back.AddChild(strip);
    }

    public void Show(float progress)
    {
        progress = From + (1 - From) * progress;
        if (Error is not null || progress <= _progress) return;
        (_progress, _since) = (progress, 0);
        Apply();
    }

    private void Apply()
    {
        var at = Math.Max(_progress, From);
        if (_stamps is not null) _stamps.Progress = at;
        if (_track is not null) _track.Progress = at;
        if (_iris is not null) _iris.Progress = at;
        // the morning comes up as the night passes
        if (_night is not null) _night.SelfModulate = Colors.White.Darkened(0.7f * (1 - at));
    }

    /// <summary>The world is there: stay a moment, fade out and be gone.</summary>
    public void Leave()
    {
        if (_leaving >= 0) return;
        _leaving = 0;
        (_progress, _since) = (1, 0);
        Apply();
    }

    /// <summary>The title screen already stands behind this one: keys, buttons and clicks must not reach it yet.</summary>
    public bool Holds { get; set; }

    public override void _Input(InputEvent @event)
    {
        if (Holds && _leaving < 0 && @event is InputEventKey or InputEventMouseButton or InputEventJoypadButton) GetViewport().SetInputAsHandled();
    }

    public override void _Process(double delta)
    {
        if (_leaving >= 0)
        {
            _leaving += delta;
            _back.Modulate = new Color(1, 1, 1, (float)Math.Clamp(1 - (_leaving - Hold) / Fade, 0, 1));
            if (_leaving >= Hold + Fade) QueueFree();
            return;
        }
        if (Runs > 0)
        {
            _ran += delta;
            var at = From + (Upto - From) * (float)Math.Min(1, _ran / Runs);
            if (at > _progress) { _progress = at; Apply(); }
            if (Ends && _ran >= Runs) Leave();
            return;
        }
        if (_slow || Error is not null || Cancel is not null || (_since += delta) < StallSeconds) return;
        _slow = true;
        _back.QueueFree();
        Build();
    }
}
