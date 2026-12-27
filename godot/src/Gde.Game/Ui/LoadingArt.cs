using Godot;

namespace Gde.Game.Ui;

/// <summary>The stamps of starting up (route B): eight pictures that fill one by one, without a percentage.</summary>
internal sealed partial class Stamps : Control
{
    private static readonly string[] Names = ["kaart", "gebouw", "auto", "spelers", "verhaal", "zon", "muziek", "camera"];

    private readonly float _s;
    private float _progress;

    public Stamps(float s)
    {
        _s = s;
        CustomMinimumSize = new Vector2(0, 90 * s);
        MouseFilter = MouseFilterEnum.Ignore;
    }

    public float Progress
    {
        set { _progress = value; QueueRedraw(); }
    }

    public override void _Draw()
    {
        var cell = Size.X / Names.Length;
        var radius = 42 * _s;
        var at = _progress * Names.Length;
        for (var i = 0; i < Names.Length; i++)
        {
            var centre = new Vector2(cell * (i + 0.5f), Size.Y / 2);
            var (done, now) = (at > i + 0.6f, at > i - 0.4f);
            if (i > 0) DrawRect(new Rect2(centre.X - cell + radius + 8 * _s, centre.Y - 3 * _s, cell - 2 * radius - 16 * _s, 6 * _s), new Color(UiTheme.Ink, now ? 1 : 0.25f));
            if (now) DrawCircle(centre + Vector2.One * 4 * _s, radius, UiTheme.Ink, true, -1, true);
            DrawCircle(centre, radius, done ? UiTheme.Green : now ? UiTheme.Yellow : TitleArt.PaperDark, true, -1, true);
            DrawArc(centre, radius, 0, MathF.Tau, 48, now ? UiTheme.Ink : TitleArt.SoftInk, 3 * _s, true);
            var size = (int)(44 * _s);
            DrawTexture(TitleArt.Icon(Names[i], size, done ? UiTheme.Paper : UiTheme.Ink), centre - new Vector2(size, size) / 2, new Color(1, 1, 1, now ? 1 : 0.5f));
        }
    }
}

/// <summary>The way there (route B): a start, a road that fills, who travels on it and a flag at the end.</summary>
internal sealed partial class Track : Control
{
    private readonly float _s;
    private float _progress;
    private double _time;

    private readonly string _start, _traveller;

    public Track(float s, string start = "opslaan", string traveller = "lopen")
    {
        (_s, _start, _traveller) = (s, start, traveller);
        CustomMinimumSize = new Vector2(0, 66 * s);
        MouseFilter = MouseFilterEnum.Ignore;
    }

    public float Progress
    {
        set { _progress = value; QueueRedraw(); }
    }

    public override void _Process(double delta)
    {
        _time += delta;
        QueueRedraw();
    }

    public override void _Draw()
    {
        var middle = Size.Y / 2;
        var end = 27 * _s;
        var road = new Rect2(2 * end - 4 * _s, middle - 8 * _s, Size.X - 4 * end + 8 * _s, 16 * _s);
        DrawRect(road, TitleArt.PaperDark);
        for (var x = road.Position.X + 18 * _s; x < road.End.X - 6 * _s; x += 24 * _s)
            DrawRect(new Rect2(x, road.Position.Y, 6 * _s, road.Size.Y), new Color("d2c6a2"));
        DrawRect(new Rect2(road.Position, new Vector2(road.Size.X * _progress, road.Size.Y)), UiTheme.Green);
        DrawRect(road, UiTheme.Ink, false, 3 * _s);
        End(new Vector2(end, middle), UiTheme.Green, _start, UiTheme.Paper);
        End(new Vector2(Size.X - end, middle), UiTheme.Paper, "vlag", UiTheme.Ink);
        var walker = 62 * _s;
        var at = new Vector2(end + _progress * (Size.X - 2 * end) - walker / 2, middle - walker / 2 - 4 * _s * (float)Math.Abs(Math.Sin(_time * 3.7)));
        DrawStyleBox(TitleArt.Box(UiTheme.Yellow, (int)(3 * _s), (int)(3 * _s), (int)(14 * _s)), new Rect2(at, new Vector2(walker, walker)));
        var icon = (int)(40 * _s);
        DrawTexture(TitleArt.Icon(_traveller, icon), at + Vector2.One * (walker - icon) / 2);
    }

    private void End(Vector2 centre, Color fill, string name, Color ink)
    {
        DrawCircle(centre, 27 * _s, fill, true, -1, true);
        DrawArc(centre, 27 * _s, 0, MathF.Tau, 40, UiTheme.Ink, 3 * _s, true);
        var size = (int)(30 * _s);
        DrawTexture(TitleArt.Icon(name, size, ink), centre - new Vector2(size, size) / 2);
    }
}
