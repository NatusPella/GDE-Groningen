using Gde.Ui;
using Godot;

namespace Gde.Game.Map;

/// <summary>The legend switches, on this machine; shared by the big map and the minimap (mapfilters.js).</summary>
public sealed class MapLayers(string? path = null)
{
    private LayerChoice? _choice;
    private Func<string, bool>? _on;

    private LayerChoice Choice => _choice ??= LayerChoice.Read(Read());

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
/// The icons of the layers: a shape per layer, with a letter or a Phosphor icon, so colour is never the only
/// difference.
/// </summary>
public static class MapIcons
{
    private static readonly Dictionary<string, Texture2D?> Pictures = [];

    public static (Color Color, string Letter, int Sides, string Icon) Style(string layer) => layer switch
    {
        "shops" => (MapStyle.Paper, "W", 4, "basket"),
        "shopsVoertuigen" => (MapStyle.Paper, "A", 4, "car"),
        "shopsWapens" => (MapStyle.Paper, "J", 4, "crosshair"),
        "horeca" => (MapStyle.Paper, "E", 0, "fork-knife"),
        "garage" => (MapStyle.Paper, "G", 6, "wrench"),
        "brandstof" => (MapStyle.Paper, "T", 6, "gas-pump"),
        "zorg" => (MapStyle.PinCare, "+", 4, "first-aid-kit"),
        "politiebureau" => (MapStyle.PinCare, "!", 3, "police-car"),
        "trein" => (MapStyle.PinTransit, "V", 0, "train"),
        "halte" => (MapStyle.PinTransit, "B", 0, "bus"),
        "parkeren" => (MapStyle.PinTransit, "P", 4, ""),
        "water" => (MapStyle.PinTransit, "~", 0, "anchor-simple"),
        "landmark" => (MapStyle.Paper, "*", 8, "star"),
        "padel" => (MapStyle.PinActivity, "M", 0, "game-controller"),
        "sport" => (MapStyle.PinActivity, "S", 0, "soccer-ball"),
        "safehuis" => (MapStyle.Green, "H", 5, "house-simple"),
        "percelen" or "oogstklaarAlleen" => (MapStyle.Green, "L", 4, "plant"),
        "tekoop" => (MapStyle.Paper, "€", 4, ""),
        "woningen" => (MapStyle.Green, "W", 5, "house-simple"),
        "standplaats" => (MapStyle.Paper, "F", 0, "hamburger"),
        "uitkijkpunt" => (MapStyle.PinActivity, "U", 3, "binoculars"),
        "veroverd" => (MapStyle.Green, "✓", 4, "flag"),
        "bijbaan" => (MapStyle.PinActivity, "K", 0, "briefcase"),
        "klussen" => (MapStyle.PinActivity, "O", 0, "arrow-clockwise"),
        "car" => (MapStyle.Green, "R", 4, "car-profile"),
        "flitspaal" => (MapStyle.PinCare, "F", 4, "camera"),
        "companion" => (MapStyle.Paper, "♥", 0, "heart"),
        _ => (MapStyle.Paper, "·", 0, ""),
    };

    /// <summary>The zoom level (0 province to 4 street) of a scale in pixels per metre.</summary>
    public static int Tier(float scale) => scale < 0.03f ? 0 : scale < 0.09f ? 1 : scale < 0.3f ? 2 : scale < 0.9f ? 3 : 4;

    public static void Draw(CanvasItem canvas, Font font, Vector2 at, string layer, float size = 9, Color? fill = null)
    {
        var (color, letter, sides, icon) = Style(layer);
        color = fill ?? color;
        // dark fills carry a light glyph, the pale tints a dark one
        var glyph = color.Luminance < 0.45f ? MapStyle.Paper : MapStyle.Ink;
        if (sides == 0)
        {
            canvas.DrawCircle(at + Shadow, size + 1.5f, MapStyle.Ink);
            canvas.DrawCircle(at, size + 1.5f, MapStyle.Ink);
            canvas.DrawCircle(at, size, color);
        }
        else
        {
            var turn = sides == 4 ? MathF.PI / 4 : -MathF.PI / 2;
            Shape(canvas, at + Shadow, sides, turn, size * 1.25f + 2, MapStyle.Ink);
            Shape(canvas, at, sides, turn, size * 1.25f + 2, MapStyle.Ink);
            Shape(canvas, at, sides, turn, size * 1.25f, color);
        }
        if (Picture(icon) is { } picture)
        {
            var side = size * 1.6f;
            canvas.DrawTextureRect(picture, new Rect2(at - new Vector2(side, side) / 2, side, side), false, glyph);
            return;
        }
        var points = (int)(size * 1.5f);
        var width = font.GetStringSize(letter, HorizontalAlignment.Left, -1, points).X;
        canvas.DrawString(font, at + new Vector2(-width / 2, points * 0.35f), letter, HorizontalAlignment.Left, -1, points, glyph);
    }

    private static readonly Vector2 Shadow = new(1.5f, 1.5f);

    private static readonly Vector2[][] Polygons = new Vector2[9][];

    // one buffer per number of corners: icons are drawn by the hundred
    private static void Shape(CanvasItem canvas, Vector2 at, int sides, float turn, float radius, Color color)
    {
        var points = Polygons[sides] ??= new Vector2[sides];
        for (var i = 0; i < sides; i++) points[i] = at + Vector2.FromAngle(i * MathF.Tau / sides + turn) * radius;
        canvas.DrawColoredPolygon(points, color);
    }

    // the icons of the interface package; without them the letter stands in
    private static Texture2D? Picture(string name)
    {
        if (name.Length == 0) return null;
        if (Pictures.TryGetValue(name, out var found)) return found;
        var path = $"res://Ui/icons/{name}.svg";
        return Pictures[name] = ResourceLoader.Exists(path) ? GD.Load<Texture2D>(path) : null;
    }
}
