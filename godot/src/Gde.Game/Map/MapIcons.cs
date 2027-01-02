using Gde.Core;
using Gde.Game.Multiplayer;
using Gde.Game.Ui;
using Gde.Ui;
using Godot;

namespace Gde.Game.Map;

/// <summary>The legend switches, on this machine; shared by the big map and the minimap (mapfilters.js).</summary>
public sealed class MapLayers(string? path = null)
{
    private LayerChoice? _choice;
    private Func<string, bool>? _on;

    private static int _replaced;
    private int _read;

    /// <summary>The file was replaced by an import: every instance reads it again.</summary>
    public static void Reload() => _replaced++;

    private LayerChoice Choice
    {
        get
        {
            if (_choice is not null && _read == _replaced) return _choice;
            _read = _replaced;
            return _choice = LayerChoice.Read(Read());
        }
    }

    public bool On(string layer) => Choice.On(layer);

    /// <summary><see cref="On"/> as a delegate that is made once, for queries that run every frame.</summary>
    public Func<string, bool> Test => _on ??= On;

    /// <summary>Goes up with every change, so a map that stands still knows to draw again.</summary>
    public int Version { get; private set; }

    public void Set(string layer, bool on)
    {
        Choice.Set(layer, on);
        Version++;
        if (path is null) return;
        try
        {
            File.WriteAllText(path, Choice.Write());
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            GD.PushWarning($"map layers not saved: {e.Message}");
        }
    }

    private string Read()
    {
        try
        {
            return path is not null && File.Exists(path) ? File.ReadAllText(path) : "";
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return "";
        }
    }
}

/// <summary>The outline of a badge; with the fill and the sign it says the category (docs/GODOT-KAARTICONEN.md).</summary>
public enum BadgeShape { Circle, Square, Diamond, House, Hexagon, Octagon, Shield, Capsule, Star, Tag, Burst, Drop }

/// <summary>
/// The signs of both maps: a filled shape with an ink rim, a paper halo (so it reads on dark ground and water) and a
/// Phosphor sign. Sizes are design units and follow the rank (<see cref="MapRanks"/>).
/// </summary>
public static class MapIcons
{
    private static readonly Dictionary<string, Texture2D?> Pictures = [];

    /// <summary>One sign per mission (missionicons.js): the inside of a 24 by 24 SVG, by step id.</summary>
    public static IReadOnlyDictionary<string, string> MissionSigns { get; set; } = new Dictionary<string, string>();

    /// <summary>The layer of a mission's own pin, or null when it has no sign.</summary>
    public static string? MissionLayer(string step) => MissionSigns.ContainsKey(step) ? MapRanks.MissionPrefix + step : null;

    /// <summary>The legend switch a layer listens to.</summary>
    public static string Toggle(string layer) => layer switch
    {
        _ when layer.StartsWith(MapRanks.MissionPrefix, StringComparison.Ordinal) => "klussen",
        "zijmissie" or "seintje" or "bijbaandoel" => "bijbaan",
        _ => layer,
    };

    /// <summary>The fill, the sign and the shape of a layer.</summary>
    public static (Color Fill, string Icon, BadgeShape Shape) Style(string layer) => layer switch
    {
        _ when layer.StartsWith(MapRanks.MissionPrefix, StringComparison.Ordinal) => (MapStyle.Mission, layer, BadgeShape.Diamond),
        "klussen" => (MapStyle.Mission, "note-pencil", BadgeShape.Diamond),
        "zijmissie" => (MapStyle.Mission, "chat-circle-dots", BadgeShape.Diamond),
        "seintje" => (MapStyle.Mission, "megaphone", BadgeShape.Diamond),
        "safehuis" => (MapStyle.Green, "key", BadgeShape.House),
        "home" => (MapStyle.Green, "house-simple", BadgeShape.House),
        "woningen" => (MapStyle.Paper, "house-line", BadgeShape.House),
        "companion" => (MapStyle.Paper, "heart", BadgeShape.Circle),
        "bijbaan" or "bijbaandoel" => (MapStyle.Job, "briefcase", BadgeShape.Octagon),
        "duif" => (MapStyle.Activity, "bird", BadgeShape.Hexagon),
        "padel" => (MapStyle.Activity, "game-controller", BadgeShape.Hexagon),
        "sport" => (MapStyle.Activity, "soccer-ball", BadgeShape.Hexagon),
        "car" => (MapStyle.Vehicle, "car-profile", BadgeShape.Circle),
        "percelen" or "oogstklaarAlleen" => (MapStyle.Paper, "plant", BadgeShape.Square),
        "gebieden_stand" => (MapStyle.Green, "flag-pennant", BadgeShape.Square),
        "land" => (MapStyle.Paper, "grains", BadgeShape.Square),
        "betreedbaar" => (MapStyle.Paper, "storefront", BadgeShape.Square),
        "standplaats" => (MapStyle.Food, "hamburger", BadgeShape.Tag),
        "tekoop" => (MapStyle.Paper, "stamp", BadgeShape.Tag),
        "veroverd" => (MapStyle.Green, "flag", BadgeShape.Square),
        "shops" => (MapStyle.Paper, "storefront", BadgeShape.Square),
        "shopsVoertuigen" => (MapStyle.Paper, "car", BadgeShape.Square),
        "shopsWapens" => (MapStyle.Paper, "crosshair", BadgeShape.Square),
        "horeca" => (MapStyle.Food, "fork-knife", BadgeShape.Square),
        "garage" => (MapStyle.Service, "wrench", BadgeShape.Square),
        "brandstof" => (MapStyle.Service, "gas-pump", BadgeShape.Square),
        "zorg" => (MapStyle.PinCare, "first-aid-kit", BadgeShape.Shield),
        "politiebureau" => (MapStyle.PinCare, "police-car", BadgeShape.Shield),
        "trein" => (MapStyle.PinTransit, "train", BadgeShape.Capsule),
        "halte" => (MapStyle.PinTransit, "bus", BadgeShape.Capsule),
        "buslive" => (MapStyle.PinTransit, "wifi-high", BadgeShape.Capsule),
        "water" => (MapStyle.PinTransit, "anchor-simple", BadgeShape.Capsule),
        "parkeren" => (MapStyle.PinTransit, "map-pin", BadgeShape.Capsule),
        "flitspaal" => (MapStyle.PinCare, "camera", BadgeShape.Circle),
        "landmark" => (MapStyle.Paper, "star", BadgeShape.Star),
        "uitkijkpunt" => (MapStyle.Paper, "binoculars", BadgeShape.Star),
        _ => (MapStyle.Paper, "map-pin", BadgeShape.Circle),
    };

    /// <summary>The zoom level (0 province to 4 street) of a scale in pixels per metre.</summary>
    public static int Tier(float scale) => scale < 0.03f ? 0 : scale < 0.09f ? 1 : scale < 0.3f ? 2 : scale < 0.9f ? 3 : 4;

    /// <summary>The badge of a layer; what is taken is grey, what is for sale has a paper fill.</summary>
    public static void Draw(CanvasItem canvas, Vector2 at, string layer, float size, PinTone tone = PinTone.Plain, float alpha = 1)
    {
        var (fill, icon, shape) = Style(layer);
        fill = tone switch
        {
            PinTone.Own when layer != "car" => MapStyle.Green, PinTone.Taken => MapStyle.PinTaken, PinTone.Sale => MapStyle.Paper,
            PinTone.Ready when !layer.StartsWith(MapRanks.MissionPrefix, StringComparison.Ordinal) => MapStyle.Food,
            _ => fill,
        };
        Badge(canvas, at, size, shape, fill, alpha);
        // a star and a diamond have less room inside
        var side = size * (shape switch { BadgeShape.Star => 0.44f, BadgeShape.Diamond or BadgeShape.Burst => 0.52f, _ => 0.6f });
        Sign(canvas, at, icon, side, new Color(On(fill), alpha));
    }

    /// <summary>Paper on a dark fill, ink on a light one.</summary>
    public static Color On(Color fill) => fill.Luminance < 0.4f ? MapStyle.Paper : MapStyle.Ink;

    // points around 0,0 in units of half the size of the badge
    private static readonly Dictionary<BadgeShape, Vector2[]> Outlines = new()
    {
        [BadgeShape.Square] = Rounded(0.9f, 0.9f, 0.3f),
        [BadgeShape.Diamond] = [new(0, -1.25f), new(1.15f, 0), new(0, 1.25f), new(-1.15f, 0)],
        [BadgeShape.House] = [new(0, -1.2f), new(1.1f, -0.2f), new(0.92f, -0.2f), new(0.92f, 0.95f), new(-0.92f, 0.95f), new(-0.92f, -0.2f), new(-1.1f, -0.2f)],
        [BadgeShape.Hexagon] = Ring(6, 1.12f, 0),
        [BadgeShape.Octagon] = Ring(8, 1.08f, Mathf.Pi / 8),
        [BadgeShape.Shield] = [new(-1, -0.98f), new(1, -0.98f), new(0.95f, 0.25f), new(0.55f, 0.85f), new(0, 1.2f), new(-0.55f, 0.85f), new(-0.95f, 0.25f)],
        [BadgeShape.Capsule] = Rounded(1.2f, 0.84f, 0.8f),
        [BadgeShape.Star] = Star(5, 1.35f, 0.74f),
        [BadgeShape.Tag] = [new(-0.9f, -0.9f), new(0.55f, -0.9f), new(1.25f, 0), new(0.55f, 0.9f), new(-0.9f, 0.9f)],
        [BadgeShape.Burst] = Star(8, 1.3f, 1.02f),
        [BadgeShape.Circle] = Ring(28, 1, 0),
    };

    private static Vector2[] Ring(int sides, float radius, float turn) =>
        [.. Enumerable.Range(0, sides).Select(i => Vector2.FromAngle(turn + i * Mathf.Tau / sides) * radius)];

    private static Vector2[] Star(int points, float outer, float inner) =>
        [.. Enumerable.Range(0, points * 2).Select(i => Vector2.FromAngle(-Mathf.Pi / 2 + i * Mathf.Pi / points) * (i % 2 == 0 ? outer : inner))];

    private static Vector2[] Rounded(float wide, float high, float corner) =>
    [
        .. new[] { (-1f, -1f, Mathf.Pi), (1f, -1f, Mathf.Pi * 1.5f), (1f, 1f, 0f), (-1f, 1f, Mathf.Pi / 2) }
            .SelectMany(c => Enumerable.Range(0, 5).Select(i =>
                new Vector2(c.Item1 * (wide - corner), c.Item2 * (high - corner)) + Vector2.FromAngle(c.Item3 + i * Mathf.Pi / 8) * corner)),
    ];

    /// <summary>A shape without a sign: the paper halo, the ink rim and the fill, with a small hard shadow.</summary>
    public static void Badge(CanvasItem canvas, Vector2 at, float size, BadgeShape shape, Color fill, float alpha = 1)
    {
        var points = Outlines[shape];
        var (rim, halo) = (Math.Max(2.5f, size / 15), Math.Max(2f, size / 20));
        var half = size / 2;
        var ink = new Color(MapStyle.Ink, alpha);
        Filled(canvas, at + new Vector2(size, size) / 20, half + halo, points, new Color(MapStyle.Ink, 0.35f * alpha));
        Filled(canvas, at, half + halo, points, new Color(MapStyle.Paper, alpha));
        Filled(canvas, at, half, points, ink);
        Filled(canvas, at, half - rim, points, new Color(fill, alpha));
    }

    private static void Filled(CanvasItem canvas, Vector2 at, float radius, Vector2[] points, Color color)
    {
        // the points stay as they are and the canvas moves and scales them: nothing is made per frame
        canvas.DrawSetTransform(at, 0, new Vector2(radius, radius));
        canvas.DrawColoredPolygon(points, color);
        canvas.DrawSetTransform(Vector2.Zero);
    }

    /// <summary>A round or square plate for counts, police and mission marks.</summary>
    public static void Disc(CanvasItem canvas, Vector2 at, float size, Color fill, bool square = false) =>
        Badge(canvas, at, size, square ? BadgeShape.Square : BadgeShape.Circle, fill);

    /// <summary>The goal of the story: a yellow burst with the finish flag, the only one of its shape.</summary>
    public static void Objective(CanvasItem canvas, Vector2 at, float size)
    {
        Badge(canvas, at, size, BadgeShape.Burst, UiTheme.Yellow);
        Sign(canvas, at, "flag-checkered", size * 0.6f, MapStyle.Ink);
    }

    /// <summary>Your own goal: a yellow drop with its point on the spot.</summary>
    public static void Waypoint(CanvasItem canvas, Vector2 at, float size)
    {
        var half = size / 2;
        var head = at - new Vector2(0, size * 0.78f);
        var (rim, halo) = (size / 15, size / 20);
        // the tail first, then the round head over it
        foreach (var (grow, colour) in (ReadOnlySpan<(float, Color)>)[(halo, MapStyle.Paper), (0, MapStyle.Ink), (-rim, UiTheme.Yellow)])
        {
            var wide = half * 0.72f + grow;
            canvas.DrawColoredPolygon([at + new Vector2(0, grow * 1.6f), head + new Vector2(-wide, half * 0.55f), head + new Vector2(wide, half * 0.55f)], colour);
            canvas.DrawCircle(head, half + grow, colour, true, -1, true);
        }
        Sign(canvas, head, "map-pin", size * 0.6f, MapStyle.Ink);
    }

    /// <summary>A team mate: the shape and colour of the player, with the first letter of the name.</summary>
    public static void Teammate(CanvasItem canvas, Vector2 at, PlayerId player, string name, Color colour, float size)
    {
        var shape = PlayerMark.Of(player);
        PlayerShapes.Draw(canvas, shape, at, size + 10, MapStyle.Paper, 2);
        PlayerShapes.Draw(canvas, shape, at, size, colour, Math.Max(3, size / 14));
        var letter = name.Length > 0 ? char.ToUpperInvariant(name[0]).ToString() : "?";
        var font = (int)(size * 0.56f);
        var wide = UiTheme.Condensed.GetStringSize(letter, HorizontalAlignment.Left, -1, font).X;
        canvas.DrawString(UiTheme.Condensed, at + new Vector2(-wide / 2, font * 0.36f), letter, HorizontalAlignment.Left, -1, font, MapStyle.Ink);
    }

    /// <summary>The gentle beat around a goal; still under "Minder beweging".</summary>
    public static void Pulse(CanvasItem canvas, Vector2 at, float size)
    {
        var beat = UiTheme.Calm ? 0.35f : (float)(Time.GetTicksMsec() % 1600 / 1600.0);
        var (radius, alpha) = (size * (0.66f + 0.4f * beat), 1 - beat * beat);
        canvas.DrawArc(at, radius, 0, MathF.Tau, 40, new Color(MapStyle.Ink, alpha * 0.8f), 8, true);
        canvas.DrawArc(at, radius, 0, MathF.Tau, 40, new Color(UiTheme.Yellow, alpha), 4, true);
    }

    private static Texture2D? Drawn(string step)
    {
        if (!MissionSigns.TryGetValue(step, out var inner)) return null;
        var svg = $"<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'>{inner.Replace("currentColor", "#ffffff")}</svg>";
        var image = new Image();
        return image.LoadSvgFromString(svg, 4) == Error.Ok ? ImageTexture.CreateFromImage(image) : null;
    }

    /// <summary>A Phosphor sign or a mission's own sign by its name, in one colour.</summary>
    public static void Sign(CanvasItem canvas, Vector2 at, string name, float side, Color color)
    {
        if (Picture(name) is { } picture) canvas.DrawTextureRect(picture, new Rect2(at - new Vector2(side, side) / 2, side, side), false, color);
    }

    private static Texture2D? Picture(string name)
    {
        if (Pictures.TryGetValue(name, out var found)) return found;
        if (name.StartsWith(MapRanks.MissionPrefix, StringComparison.Ordinal)) return Pictures[name] = Drawn(name[MapRanks.MissionPrefix.Length..]);
        var path = $"res://Ui/icons/{name}.svg";
        return Pictures[name] = ResourceLoader.Exists(path) ? GD.Load<Texture2D>(path) : null;
    }
}
