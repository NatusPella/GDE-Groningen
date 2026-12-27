using System.Text.Json;
using Gde.Places;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Map;

/// <summary>Which legend switches are off, on this machine; shared by the big map and the minimap (mapfilters.js).</summary>
public sealed class MapLayers(string? path = null)
{
    private uint? _hidden;

    public uint Hidden => _hidden ??= Read();

    public bool Shows(MarkerCategory category) => (Hidden & 1u << (int)category) == 0;

    public void Set(MarkerCategory category, bool on)
    {
        var bit = 1u << (int)category;
        _hidden = on ? Hidden & ~bit : Hidden | bit;
        if (path is null) return;
        try
        {
            File.WriteAllText(path, JsonSerializer.Serialize(_hidden));
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            GD.PushWarning($"map layers not saved: {e.Message}");
        }
    }

    private uint Read()
    {
        try
        {
            return path is not null && File.Exists(path) ? JsonSerializer.Deserialize<uint>(File.ReadAllText(path)) : 0;
        }
        catch (Exception e) when (e is IOException or JsonException or UnauthorizedAccessException)
        {
            return 0;
        }
    }
}

/// <summary>The pins of the places (prototype "pin"): a shape and an icon per category, so colour is never the only difference.</summary>
public static class MapIcons
{
    /// <summary>Sides 0 is a disc, 4 a rounded square, 8 an octagon. An icon that is one letter is written out.</summary>
    public static (Color Fill, string Icon, int Sides) Style(MarkerCategory category) => category switch
    {
        MarkerCategory.Shops => (MapStyle.Paper, "storefront", 4),
        MarkerCategory.Eateries => (MapStyle.Paper, "hamburger", 4),
        MarkerCategory.Garages => (MapStyle.Paper, "garage", 4),
        MarkerCategory.Fuel => (MapStyle.Paper, "car", 4),
        MarkerCategory.Care => (MapStyle.PinCare, "heart", 0),
        MarkerCategory.Emergency => (MapStyle.PinCare, "bell", 8),
        MarkerCategory.Transit => (MapStyle.PinTransit, "bus", 4),
        MarkerCategory.Parking => (MapStyle.PinTransit, "P", 4),
        MarkerCategory.Water => (MapStyle.PinTransit, "boat", 4),
        MarkerCategory.Landmarks => (MapStyle.Paper, "buildings", 0),
        MarkerCategory.Sport => (MapStyle.PinActivity, "soccer-ball", 0),
        MarkerCategory.Safehouses => (MapStyle.Green, "house-simple", 0),
        MarkerCategory.Land => (MapStyle.Green, "tractor", 4),
        _ => (MapStyle.Paper, "·", 0),
    };

    /// <summary>The zoom level (0 province to 4 street) of a scale in pixels per metre.</summary>
    public static int Tier(float scale) => scale < 0.03f ? 0 : scale < 0.09f ? 1 : scale < 0.3f ? 2 : scale < 0.9f ? 3 : 4;

    public static void Draw(CanvasItem canvas, Font font, Vector2 at, MarkerCategory category, float size = 11)
    {
        var (fill, icon, sides) = Style(category);
        var shadow = new Vector2(2, 2);
        Shape(canvas, at + shadow, sides, size + 1, MapStyle.Ink);
        Shape(canvas, at, sides, size + 1, MapStyle.Ink);
        Shape(canvas, at, sides, size - 1, fill);
        var ink = fill == MapStyle.Green ? MapStyle.Paper : MapStyle.Ink;
        var points = (int)(size * 1.4f);
        if (Icons.Get(icon, points, ink) is { } picture)
        {
            canvas.DrawTexture(picture, at - new Vector2(points, points) / 2);
            return;
        }
        var width = font.GetStringSize(icon, HorizontalAlignment.Left, -1, points).X;
        canvas.DrawString(font, at + new Vector2(-width / 2, points * 0.36f), icon, HorizontalAlignment.Left, -1, points, ink);
    }

    private static void Shape(CanvasItem canvas, Vector2 at, int sides, float radius, Color color)
    {
        if (sides == 0)
        {
            canvas.DrawCircle(at, radius, color);
            return;
        }
        if (sides == 4)
        {
            // a square with its corners cut, which reads as rounded at this size
            var (r, c) = (radius * 0.92f, radius * 0.3f);
            canvas.DrawColoredPolygon([at + new Vector2(-r + c, -r), at + new Vector2(r - c, -r), at + new Vector2(r, -r + c), at + new Vector2(r, r - c),
                at + new Vector2(r - c, r), at + new Vector2(-r + c, r), at + new Vector2(-r, r - c), at + new Vector2(-r, -r + c)], color);
            return;
        }
        canvas.DrawColoredPolygon([.. Enumerable.Range(0, sides).Select(i => at + Vector2.FromAngle((i + 0.5f) * MathF.Tau / sides) * radius * 1.08f)], color);
    }
}
