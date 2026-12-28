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

/// <summary>
/// The pins of the design (.pin): a round or square sign with an ink rim, the fill of its kind and a Phosphor sign,
/// so colour is never the only difference. Sizes are design units: 75 on a card, 63 on the map, 42 on the minimap.
/// </summary>
public static class MapIcons
{
    private static readonly Dictionary<string, Texture2D?> Pictures = [];
    private static readonly Dictionary<(Color, int, int), StyleBoxFlat> Plates = [];

    private const string MissionPrefix = "missie:";

    /// <summary>One sign per mission (missionicons.js): the inside of a 24 by 24 SVG, by step id.</summary>
    public static IReadOnlyDictionary<string, string> MissionSigns { get; set; } = new Dictionary<string, string>();

    /// <summary>The layer of a mission's own pin, or null when it has no sign.</summary>
    public static string? MissionLayer(string step) => MissionSigns.ContainsKey(step) ? MissionPrefix + step : null;

    /// <summary>The legend switch a layer listens to.</summary>
    public static string Toggle(string layer) => layer.StartsWith(MissionPrefix, StringComparison.Ordinal) ? "klussen" : layer;

    /// <summary>The fill, the sign and whether it is square (transit and shops) of a layer.</summary>
    public static (Color Fill, string Icon, bool Square) Style(string layer) => layer switch
    {
        _ when layer.StartsWith(MissionPrefix, StringComparison.Ordinal) => (MapStyle.PinActivity, layer, false),
        "shops" => (MapStyle.Paper, "storefront", true),
        "shopsVoertuigen" => (MapStyle.Paper, "car", true),
        "shopsWapens" => (MapStyle.Paper, "crosshair", true),
        "horeca" => (MapStyle.Paper, "fork-knife", true),
        "standplaats" => (MapStyle.Paper, "hamburger", true),
        "garage" => (MapStyle.Paper, "wrench", true),
        "brandstof" => (MapStyle.Paper, "gas-pump", true),
        "zorg" => (MapStyle.PinCare, "first-aid-kit", false),
        "politiebureau" => (MapStyle.PinCare, "police-car", false),
        "flitspaal" => (MapStyle.PinCare, "camera", false),
        "trein" => (MapStyle.PinTransit, "train", true),
        "halte" => (MapStyle.PinTransit, "bus", true),
        "parkeren" => (MapStyle.PinTransit, "map-pin", true),
        "water" => (MapStyle.PinTransit, "anchor-simple", true),
        "landmark" => (MapStyle.Paper, "star", false),
        "padel" => (MapStyle.PinActivity, "dice-five", false),
        "sport" => (MapStyle.PinActivity, "soccer-ball", false),
        "uitkijkpunt" => (MapStyle.PinActivity, "binoculars", false),
        "bijbaan" => (MapStyle.PinActivity, "briefcase", false),
        "klussen" => (MapStyle.PinActivity, "note-pencil", false),
        "safehuis" or "home" => (MapStyle.Green, "house-simple", false),
        "woningen" => (MapStyle.Paper, "house-line", false),
        "percelen" or "oogstklaarAlleen" => (MapStyle.Paper, "plant", false),
        "tekoop" => (MapStyle.Paper, "stamp", false),
        "veroverd" => (MapStyle.Green, "flag", false),
        "car" => (MapStyle.Green, "car-profile", false),
        "companion" => (MapStyle.Paper, "heart", false),
        _ => (MapStyle.Paper, "map-pin", false),
    };

    /// <summary>The zoom level (0 province to 4 street) of a scale in pixels per metre.</summary>
    public static int Tier(float scale) => scale < 0.03f ? 0 : scale < 0.09f ? 1 : scale < 0.3f ? 2 : scale < 0.9f ? 3 : 4;

    /// <summary>The pin of a layer; what is yours is green with a paper sign, what is taken grey.</summary>
    public static void Draw(CanvasItem canvas, Vector2 at, string layer, float size = 63, PinTone tone = PinTone.Plain)
    {
        var (fill, icon, square) = Style(layer);
        fill = tone switch { PinTone.Own => MapStyle.Green, PinTone.Taken => MapStyle.PinTaken, PinTone.Ready => MapStyle.PinActivity, _ => fill };
        Disc(canvas, at, size, fill, square);
        Sign(canvas, at, icon, size * 0.56f, fill.Luminance < 0.45f ? MapStyle.Paper : MapStyle.Ink);
    }

    /// <summary>The sign of a pin: a shape with its rim and hard shadow, without a sign on it.</summary>
    public static void Disc(CanvasItem canvas, Vector2 at, float size, Color fill, bool square = false)
    {
        var rim = Math.Max(2, size / 15);
        var shadow = new Vector2(size / 22, size / 22);
        Shape(canvas, at + shadow, size, MapStyle.Ink, square);
        Shape(canvas, at, size, MapStyle.Ink, square);
        Shape(canvas, at, size - 2 * rim, fill, square);
    }

    private static void Shape(CanvasItem canvas, Vector2 at, float size, Color color, bool square)
    {
        if (!square)
        {
            canvas.DrawCircle(at, size / 2, color, true, -1, true);
            return;
        }
        var key = (color, (int)size, 0);
        if (!Plates.TryGetValue(key, out var plate))
        {
            plate = new StyleBoxFlat { BgColor = color };
            plate.SetCornerRadiusAll((int)(size / 5));
            Plates[key] = plate;
        }
        canvas.DrawStyleBox(plate, new Rect2(at - new Vector2(size, size) / 2, new Vector2(size, size)));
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
        if (name.StartsWith(MissionPrefix, StringComparison.Ordinal)) return Pictures[name] = Drawn(name[MissionPrefix.Length..]);
        var path = $"res://Ui/icons/{name}.svg";
        return Pictures[name] = ResourceLoader.Exists(path) ? GD.Load<Texture2D>(path) : null;
    }
}
