using System.Text.Json;
using Gde.Places;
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

/// <summary>The icons of the places: a shape per category, with a Phosphor picture (a P for parking), so colour is never the only difference.</summary>
public static class MapIcons
{
    public static (Color Color, string Letter, int Sides) Style(MarkerCategory category) => category switch
    {
        MarkerCategory.Shops => (new Color("8a3ffc"), "W", 4),
        MarkerCategory.Eateries => (new Color("b4541e"), "E", 0),
        MarkerCategory.Garages => (new Color("1f4e7a"), "G", 6),
        MarkerCategory.Fuel => (new Color("2b2b2b"), "T", 6),
        MarkerCategory.Care => (new Color("c22f2f"), "+", 4),
        MarkerCategory.Emergency => (new Color("1f4e9a"), "!", 3),
        MarkerCategory.Transit => (new Color("0e6b3c"), "V", 0),
        MarkerCategory.Parking => (new Color("2a63c4"), "P", 4),
        MarkerCategory.Water => (new Color("17708a"), "~", 0),
        MarkerCategory.Landmarks => (new Color("1d1b17"), "*", 8),
        MarkerCategory.Sport => (new Color("3d7a1f"), "S", 0),
        MarkerCategory.Safehouses => (new Color("a0701a"), "H", 5),
        MarkerCategory.Land => (new Color("6e5a2c"), "L", 4),
        _ => (new Color("555555"), "·", 0),
    };

    // parking keeps the letter of the road sign
    private static readonly Dictionary<MarkerCategory, Texture2D?> Pictures = [];

    private static Texture2D? Picture(MarkerCategory category)
    {
        if (!Pictures.TryGetValue(category, out var picture))
            Pictures[category] = picture = category switch
            {
                MarkerCategory.Shops => "winkel", MarkerCategory.Eateries => "koffie", MarkerCategory.Garages => "garage",
                MarkerCategory.Fuel => "brandstof", MarkerCategory.Care => "ehbo", MarkerCategory.Emergency => "politie",
                MarkerCategory.Transit => "bus", MarkerCategory.Water => "anker", MarkerCategory.Landmarks => "ster",
                MarkerCategory.Sport => "voetbal", MarkerCategory.Safehouses => "thuis", MarkerCategory.Land => "gewas", _ => null,
            } is { } meaning ? Gde.Game.Ui.Icons.Get(meaning) : null;
        return picture;
    }

    /// <summary>The zoom level (0 province to 4 street) of a scale in pixels per metre.</summary>
    public static int Tier(float scale) => scale < 0.03f ? 0 : scale < 0.09f ? 1 : scale < 0.3f ? 2 : scale < 0.9f ? 3 : 4;

    public static void Draw(CanvasItem canvas, Font font, Vector2 at, MarkerCategory category, float size = 9)
    {
        var (color, letter, sides) = Style(category);
        if (sides == 0)
        {
            canvas.DrawCircle(at, size + 1.5f, MapStyle.Cream);
            canvas.DrawCircle(at, size, color);
        }
        else
        {
            var turn = sides == 4 ? MathF.PI / 4 : -MathF.PI / 2;
            Vector2[] Shape(float r) => [.. Enumerable.Range(0, sides).Select(i => at + Vector2.FromAngle(i * MathF.Tau / sides + turn) * r)];
            canvas.DrawColoredPolygon(Shape(size * 1.25f + 2), MapStyle.Cream);
            canvas.DrawColoredPolygon(Shape(size * 1.25f), color);
        }
        if (Picture(category) is { } picture)
        {
            var half = new Vector2(size, size) * 0.85f;
            canvas.DrawTextureRect(picture, new Rect2(at - half, half * 2), false, MapStyle.Cream);
            return;
        }
        var points = (int)(size * 1.5f);
        var width = font.GetStringSize(letter, HorizontalAlignment.Left, -1, points).X;
        canvas.DrawString(font, at + new Vector2(-width / 2, points * 0.35f), letter, HorizontalAlignment.Left, -1, points, MapStyle.Cream);
    }
}
