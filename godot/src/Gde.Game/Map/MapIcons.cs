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
        "shops" => (new Color("8a3ffc"), "W", 4, "basket"),
        "shopsVoertuigen" => (new Color("6a2bd0"), "A", 4, "car"),
        "shopsWapens" => (new Color("5b1d8c"), "J", 4, "crosshair"),
        "horeca" => (new Color("b4541e"), "E", 0, "fork-knife"),
        "garage" => (new Color("1f4e7a"), "G", 6, "wrench"),
        "brandstof" => (new Color("2b2b2b"), "T", 6, "gas-pump"),
        "zorg" => (new Color("c22f2f"), "+", 4, "first-aid-kit"),
        "politiebureau" => (new Color("1f4e9a"), "!", 3, "police-car"),
        "trein" => (new Color("0e6b3c"), "V", 0, "train"),
        "halte" => (new Color("0e6b3c"), "B", 0, "bus"),
        "parkeren" => (new Color("2a63c4"), "P", 4, "letter-circle-p"),
        "water" => (new Color("17708a"), "~", 0, "anchor-simple"),
        "landmark" => (new Color("1d1b17"), "*", 8, "star"),
        "padel" => (new Color("3d7a1f"), "M", 0, "game-controller"),
        "sport" => (new Color("3d7a1f"), "S", 0, "soccer-ball"),
        "safehuis" => (new Color("a0701a"), "H", 5, "house"),
        "percelen" or "oogstklaarAlleen" => (new Color("6e5a2c"), "L", 4, "farm"),
        "tekoop" => (new Color("2a63c4"), "€", 4, "tag"),
        "woningen" => (new Color("a0701a"), "W", 5, "house-line"),
        "standplaats" => (new Color("c2571a"), "F", 0, "hamburger"),
        "uitkijkpunt" => (new Color("17708a"), "U", 3, "binoculars"),
        "veroverd" => (new Color("0e6b3c"), "✓", 4, "flag"),
        "bijbaan" => (new Color("c2571a"), "K", 0, "briefcase"),
        "klussen" => (new Color("8a7a2c"), "O", 0, "arrow-clockwise"),
        "car" => (new Color("244a2e"), "R", 4, "car-profile"),
        "flitspaal" => (new Color("c22f2f"), "F", 4, "camera"),
        "companion" => (new Color("b0357a"), "♥", 0, "heart"),
        _ => (new Color("555555"), "·", 0, ""),
    };

    /// <summary>The zoom level (0 province to 4 street) of a scale in pixels per metre.</summary>
    public static int Tier(float scale) => scale < 0.03f ? 0 : scale < 0.09f ? 1 : scale < 0.3f ? 2 : scale < 0.9f ? 3 : 4;

    public static void Draw(CanvasItem canvas, Font font, Vector2 at, string layer, float size = 9, Color? fill = null)
    {
        var (color, letter, sides, icon) = Style(layer);
        color = fill ?? color;
        if (sides == 0)
        {
            canvas.DrawCircle(at, size + 1.5f, MapStyle.Cream);
            canvas.DrawCircle(at, size, color);
        }
        else
        {
            var turn = sides == 4 ? MathF.PI / 4 : -MathF.PI / 2;
            Shape(canvas, at, sides, turn, size * 1.25f + 2, MapStyle.Cream);
            Shape(canvas, at, sides, turn, size * 1.25f, color);
        }
        if (Picture(icon) is { } picture)
        {
            var side = size * 1.6f;
            canvas.DrawTextureRect(picture, new Rect2(at - new Vector2(side, side) / 2, side, side), false, MapStyle.Cream);
            return;
        }
        var points = (int)(size * 1.5f);
        var width = font.GetStringSize(letter, HorizontalAlignment.Left, -1, points).X;
        canvas.DrawString(font, at + new Vector2(-width / 2, points * 0.35f), letter, HorizontalAlignment.Left, -1, points, MapStyle.Cream);
    }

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
