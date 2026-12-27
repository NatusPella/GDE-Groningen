using Godot;

namespace Gde.Game.Ui;

/// <summary>The signs of the loading screens: some by the name the title screen uses, the rest by Phosphor's.</summary>
internal static class LoadingSigns
{
    private static readonly Dictionary<(string, int, Color), (Texture2D Texture, Color Tint)> Cache = [];

    private static string Phosphor(string name) => name switch
    {
        "plek" => "map-pin",
        "opslaan" => "floppy-disk",
        "lopen" => "person-simple-walk",
        "vlag" => "flag-checkered",
        "trein" => "train",
        "auto" => "car",
        "samen" => "users-three",
        _ => name,
    };

    public static TextureRect Rect(string name, int size, Color? color = null)
    {
        var picture = UiKit.Picture(Phosphor(name), size, color ?? UiTheme.Ink);
        picture.SizeFlagsHorizontal = Control.SizeFlags.ShrinkCenter;
        return picture;
    }

    public static void Draw(CanvasItem on, string name, Vector2 centre, float size, Color? color = null)
    {
        var key = (name, (int)size, color ?? UiTheme.Ink);
        if (!Cache.TryGetValue(key, out var sign))
        {
            var picture = UiKit.Picture(Phosphor(name), key.Item2, key.Item3);
            sign = Cache[key] = (picture.Texture, picture.Modulate);
            picture.Free();
        }
        on.DrawTextureRect(sign.Texture, new Rect2(centre - Vector2.One * size / 2, Vector2.One * size), false, sign.Tint);
    }
}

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
            if (done) DrawCircle(centre + Vector2.One * 4 * _s, radius, UiTheme.Ink, true, -1, true);
            DrawCircle(centre, radius, done ? UiTheme.Green : now ? UiTheme.Yellow : UiTheme.Paper2, true, -1, true);
            if (now) DrawArc(centre, radius, 0, MathF.Tau, 48, UiTheme.Ink, 3 * _s, true);
            else Closed(centre, radius);
            var size = (int)(44 * _s);
            DrawTexture(TitleArt.Icon(Names[i], size, done ? UiTheme.Paper : now ? UiTheme.Ink : UiTheme.SoftInk), centre - new Vector2(size, size) / 2,
                new Color(1, 1, 1, now ? 1 : 0.5f));
        }
    }

    // a stamp that is not there yet: a dashed edge over the printed raster
    private void Closed(Vector2 centre, float radius)
    {
        if (!UiTheme.Calm)
        {
            var dot = new Color(UiTheme.Ink, 0.55f);
            var reach = radius - 6;
            for (var x = -reach; x <= reach; x += 9)
                for (var y = -reach; y <= reach; y += 9)
                    if (x * x + y * y <= reach * reach) DrawCircle(centre + new Vector2(x, y), 1.65f, dot);
        }
        const int dashes = 20;
        for (var i = 0; i < dashes; i++)
            DrawArc(centre, radius, i * MathF.Tau / dashes, (i + 0.6f) * MathF.Tau / dashes, 6, UiTheme.SoftInk, 3 * _s, true);
    }
}

/// <summary>The way there (route B): a start, a road that fills, who travels on it and where it ends.</summary>
internal sealed partial class Track : Control
{
    private readonly float _s;
    private float _progress;
    private double _time;

    private readonly string _start, _traveller, _end;

    public Track(float s, string start = "opslaan", string traveller = "lopen", string end = "vlag")
    {
        (_s, _start, _traveller, _end) = (s, start, traveller, end);
        CustomMinimumSize = new Vector2(0, 62 * s);
        MouseFilter = MouseFilterEnum.Ignore;
    }

    public float Progress
    {
        set { _progress = value; QueueRedraw(); }
    }

    public override void _Process(double delta)
    {
        if (UiTheme.ReducedMotion) return;
        _time += delta;
        QueueRedraw();
    }

    public override void _Draw()
    {
        var middle = Size.Y / 2;
        var end = 27 * _s;
        var road = new Rect2(2 * end - 4 * _s, middle - 8 * _s, Size.X - 4 * end + 8 * _s, 16 * _s);
        DrawRect(road, UiTheme.Paper2);
        for (var x = road.Position.X + 18 * _s; x < road.End.X - 6 * _s; x += 24 * _s)
            DrawRect(new Rect2(x, road.Position.Y, 6 * _s, road.Size.Y), new Color("d2c6a2"));
        DrawRect(new Rect2(road.Position, new Vector2(road.Size.X * _progress, road.Size.Y)), UiTheme.Green);
        DrawRect(road, UiTheme.Ink, false, 3 * _s);
        End(new Vector2(end, middle), UiTheme.Green, _start, UiTheme.Paper);
        End(new Vector2(Size.X - end, middle), UiTheme.Paper, _end, UiTheme.Ink);
        var walker = 62 * _s;
        var at = new Vector2(end + _progress * (Size.X - 2 * end) - walker / 2, middle - walker / 2 - 4 * _s * (float)Math.Abs(Math.Sin(_time * 3.7)));
        DrawStyleBox(TitleArt.Box(UiTheme.Yellow, (int)(3 * _s), (int)(3 * _s), (int)(14 * _s)), new Rect2(at, new Vector2(walker, walker)));
        LoadingSigns.Draw(this, _traveller, at + Vector2.One * walker / 2, 40 * _s);
    }

    private void End(Vector2 centre, Color fill, string name, Color ink)
    {
        DrawCircle(centre, 27 * _s, fill, true, -1, true);
        DrawArc(centre, 27 * _s, 0, MathF.Tau, 40, UiTheme.Ink, 3 * _s, true);
        LoadingSigns.Draw(this, name, centre, 30 * _s, ink);
    }
}

/// <summary>A short jump: ink with a round hole onto the picture that opens (.gat).</summary>
internal sealed partial class Iris : Control
{
    private float _progress;

    public float Progress
    {
        set { _progress = value; QueueRedraw(); }
    }

    public override void _Draw()
    {
        var centre = Size / 2;
        var far = Size.Length() / 2 + 4;
        var hole = far * (UiTheme.ReducedMotion ? 1 : 0.25f + 0.75f * _progress);
        if (far - hole < 1) return;
        DrawArc(centre, (far + hole) / 2, 0, MathF.Tau, 96, UiTheme.Ink, far - hole);
        DrawArc(centre, hole, 0, MathF.Tau, 96, UiTheme.Ink, 6, true);
    }
}
