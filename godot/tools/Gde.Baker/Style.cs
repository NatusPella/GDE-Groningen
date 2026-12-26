using System.Globalization;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

internal readonly record struct Look(uint Wall, uint Roof, byte WallSurface, byte Style, bool Shop, string Kind);

/// <summary>
/// What a building looks like, derived from its data. Rules and colours follow game/js/buildingprofile.js; what is unknown
/// is picked by a hash of the place, so every bake gives the same city.
/// </summary>
internal sealed class Style
{
    private const int UseShop = 2 | 64;
    private readonly Dictionary<(int, int), List<(double X, double Y, int Rgb, string Material)>> _landmarks = [];

    public Style(string? gameDirectory)
    {
        var path = gameDirectory is null ? null : Path.Combine(gameDirectory, "data", "gevelkleuren_landmarks.json");
        if (path is null || !File.Exists(path)) return;
        using var json = JsonDocument.Parse(File.ReadAllText(path));
        var materials = json.RootElement.GetProperty("mat").EnumerateArray().Select(m => m.GetString()!).ToArray();
        foreach (var e in json.RootElement.GetProperty("g").EnumerateArray())
        {
            var (x, y) = (e[1].GetDouble(), e[2].GetDouble());
            var key = ((int)Math.Floor(x / 32), (int)Math.Floor(y / 32));
            if (!_landmarks.TryGetValue(key, out var list)) _landmarks[key] = list = [];
            list.Add((x, y, e[3].GetInt32(), materials[e[5].GetInt32()]));
        }
    }

    public int Landmarks => _landmarks.Values.Sum(l => l.Count);

    public static uint Rgb(int hex, byte alpha = Surface.Plain) => (uint)(((hex >> 16) & 255) | (hex & 0xff00) | ((hex & 255) << 16) | (alpha << 24));

    public static uint WithSurface(uint color, int surface) => (color & 0xffffff) | ((uint)surface << 24);

    public static float Unit(double x, double y, int channel)
    {
        var h = 2166136261u;
        foreach (var c in FormattableString.Invariant($"{Math.Floor(x)},{Math.Floor(y)}#{channel}")) h = unchecked((h ^ c) * 16777619u);
        h ^= h >> 15;
        h = unchecked(h * 2246822519u);
        h ^= h >> 13;
        return h % 100000 / 100000f;
    }

    private static string Pick((string Name, double Weight)[] weights, float u)
    {
        var total = weights.Sum(w => w.Weight);
        var acc = 0.0;
        foreach (var (name, weight) in weights)
        {
            acc += weight / total;
            if (u < acc) return name;
        }
        return weights[^1].Name;
    }

    private static readonly Dictionary<string, int[]> WallTones = new()
    {
        ["brick-red"] = [0x8f4634, 0xa5523a, 0x8a4a34], ["brick-orange"] = [0xa9623f, 0xb0603f], ["brick-brown"] = [0x7d4b37, 0x84503c, 0x9a5a44],
        ["brick-dark"] = [0x6e3a2c, 0x7a4030], ["brick-yellow"] = [0xb08a5e], ["white"] = [0xe3ddd0], ["cream"] = [0xd6cab0, 0xc9b99a],
        ["concrete"] = [0x8c8a82, 0x7b7e82], ["wood"] = [0x6e5a48, 0x5f6468], ["metal"] = [0x7b7e82, 0x5f6468, 0x8c8a82], ["glass"] = [0x5f6468, 0x7b7e82],
    };

    // roof colours by the aerial photo index `dk` (buildingprofile.js ROOF_COLOURS)
    private static readonly int[] RoofColours = [0, 0x8a4a33, 0x9c4a30, 0x6b3a2a, 0x3e4449, 0x565b61, 0x4c5a4a, 0x3c4656, 0x5a5d60, 0x8a8a88, 0x968c7a, 0x28303f, 0x78694f];

    private static readonly Dictionary<string, string> Materials = new()
    {
        ["brick"] = "brick-red", ["bricks"] = "brick-red", ["plaster"] = "white", ["render"] = "white", ["concrete"] = "concrete", ["wood"] = "wood",
        ["timber_framing"] = "wood", ["metal"] = "metal", ["steel"] = "metal", ["glass"] = "glass", ["stone"] = "cream", ["sandstone"] = "cream", ["limestone"] = "cream",
    };

    private static readonly Dictionary<string, int> Named = new()
    {
        ["red"] = 0x964634, ["darkred"] = 0x78372d, ["maroon"] = 0x6e2f28, ["brown"] = 0x784b37, ["orange"] = 0xaa643f, ["yellow"] = 0xc0a060, ["beige"] = 0xd6cab0,
        ["white"] = 0xe3ddd0, ["cream"] = 0xd6cab0, ["grey"] = 0x8c8a82, ["gray"] = 0x8c8a82, ["black"] = 0x3c3c3e, ["darkgrey"] = 0x5f6468,
        ["green"] = 0x4c6a48, ["blue"] = 0x45607c, ["silver"] = 0xa8acb0, ["olive"] = 0x72724a,
    };

    public static int? ParseColour(string s)
    {
        if (s.Length == 0) return null;
        var t = s.Trim().ToLowerInvariant();
        if (Named.TryGetValue(t, out var named)) return named;
        t = t.TrimStart('#');
        if (t.Length == 3) t = string.Concat(t.Select(c => $"{c}{c}"));
        return t.Length == 6 && int.TryParse(t, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var v) ? v : null;
    }

    // a measured facade colour within reach of the footprint centre, kept away from garish, black and white
    private (int Rgb, string Material)? Measured(double x, double y)
    {
        (int, string)? best = null;
        var bestDistance = 15.0 * 15.0;
        int ci = (int)Math.Floor(x / 32), cj = (int)Math.Floor(y / 32);
        for (var i = ci - 1; i <= ci + 1; i++)
        for (var j = cj - 1; j <= cj + 1; j++)
        {
            if (!_landmarks.TryGetValue((i, j), out var list)) continue;
            foreach (var e in list)
            {
                var d = (e.X - x) * (e.X - x) + (e.Y - y) * (e.Y - y);
                if (d > bestDistance) continue;
                (best, bestDistance) = ((e.Rgb, e.Material), d);
            }
        }
        if (best is not var (rgb, material)) return null;
        int r = rgb >> 16 & 255, g = rgb >> 8 & 255, b = rgb & 255;
        var max = Math.Max(r, Math.Max(g, b));
        var scale = max < 56 ? 56.0 / Math.Max(1, max) : max > 230 ? 230.0 / max : 1;
        return (((int)(r * scale) << 16) | ((int)(g * scale) << 8) | (int)(b * scale), material);
    }

    private static string KindOf(string type, int use, int units, float height, double area)
    {
        if (type is "windmill") return "mill";
        if (type is "houseboat") return "houseboat";
        if (type is "church" or "cathedral" or "chapel") return "church";
        if (type is "garage" or "garages" or "shed" or "carport") return "shed";
        if (type is "barn" or "farm_auxiliary" or "farm" or "cowshed" or "stable") return "farm";
        if (type is "greenhouse") return "greenhouse";
        if (type is "industrial" or "warehouse" or "hangar") return "industrial";
        if (type is "office" || (use & 4) != 0 && (use & 1) == 0) return height > 25 ? "tower" : "office";
        if (type is "retail" or "commercial" or "supermarket") return "shop";
        if (type is "school" or "university" or "college" or "hospital" or "civic" or "public") return "public";
        if (type is "apartments" || units > 6) return height > 18 ? "tower" : "flat";
        if (area < 25 && height < 3.5f) return "shed";
        return "house";
    }

    private static string Period(double year, bool monument) =>
        monument ? "historic" : year < 1000 ? "unknown" : year < 1900 ? "historic" : year < 1945 ? "prewar" : year < 1970 ? "reconstruction" : year < 1990 ? "seventies" : "new";

    // facade style index for the shader (window shape)
    private static byte StyleIndex(string period) => period switch { "historic" => 1, "prewar" => 2, "reconstruction" => 3, "seventies" => 4, "new" => 5, _ => 0 };

    private static (string, double)[] WallWeights(string kind, string period) => kind switch
    {
        "industrial" => [("metal", 6), ("concrete", 2), ("brick-brown", 1), ("brick-red", 1)],
        "greenhouse" => [("glass", 1)],
        "farm" => [("wood", 3), ("brick-red", 4), ("brick-dark", 2), ("metal", 1)],
        "shed" => [("brick-red", 35), ("brick-brown", 30), ("wood", 20), ("concrete", 15)],
        "tower" => [("glass", 4), ("concrete", 3), ("brick-dark", 2), ("white", 1)],
        _ => period switch
        {
            "historic" => [("brick-red", 35), ("brick-brown", 20), ("white", 15), ("cream", 10), ("brick-dark", 10), ("brick-orange", 10)],
            "prewar" => [("brick-red", 35), ("brick-brown", 30), ("brick-dark", 20), ("brick-orange", 15)],
            "reconstruction" => [("brick-red", 30), ("brick-brown", 25), ("brick-yellow", 20), ("cream", 15), ("concrete", 10)],
            "seventies" => [("brick-brown", 45), ("brick-dark", 30), ("brick-yellow", 10), ("concrete", 15)],
            "new" => [("brick-red", 25), ("white", 25), ("brick-dark", 15), ("brick-yellow", 15), ("cream", 10), ("concrete", 10)],
            _ => [("brick-red", 4), ("brick-brown", 3), ("brick-dark", 2), ("cream", 1)],
        },
    };

    private static int RoofByPeriod(string period, float u) => (period switch
    {
        "historic" or "prewar" => Pick([("4", 48), ("5", 18), ("3", 12), ("1", 12), ("2", 10)], u),
        "reconstruction" or "seventies" => Pick([("4", 52), ("5", 34), ("1", 7), ("2", 4), ("3", 3)], u),
        _ => Pick([("4", 46), ("5", 30), ("11", 9), ("1", 8), ("3", 4), ("2", 3)], u),
    }) switch { var s => RoofColours[int.Parse(s, CultureInfo.InvariantCulture)] };

    public Look For(Table t, int row, double x, double y, float height, double area, bool pitched)
    {
        var type = t.Text("type", row);
        var use = (int)t.Number("ug", row, 0);
        var kind = KindOf(type, use, (int)t.Number("vo", row, 0), height, area);
        var year = t.Number("year", row, 0);
        var period = Period(year, t.Get("mon", row) is not null);
        // a row or block of one year shares its bricks and tiles
        var (bx, by) = kind is "house" or "flat" ? (Math.Floor(x / 40) + year * 1000, Math.Floor(y / 40)) : (x, y);

        int wall;
        var material = "";
        if (Measured(x, y) is var (rgb, measured))
            (wall, material) = (rgb, measured);
        else if (ParseColour(t.Text("colour", row)) is { } osm)
            wall = osm;
        else
        {
            material = Materials.GetValueOrDefault(t.Text("mat", row)) ?? Pick(WallWeights(kind, period), Unit(bx, by, 1));
            var tones = WallTones[material];
            wall = tones[(int)(Unit(bx, by, 2) * tones.Length)];
        }

        var index = (int)t.Number("dk", row, 0);
        int roof;
        if (index > 0 && index < RoofColours.Length) roof = RoofColours[index];
        else if (ParseColour(t.Text("rcolour", row)) is { } tagged) roof = tagged;
        else if (pitched) roof = RoofByPeriod(period, Unit(bx, by, 3));
        else roof = Unit(x, y, 4) switch { < 0.35f => 0x5e5f63, < 0.6f => 0x747478, < 0.85f => 0x7e7a73, _ => 0x6c6e6a };

        var surface = kind switch
        {
            "church" => Surface.TallWindows,
            "industrial" or "farm" or "greenhouse" => Surface.Industrial,
            "shed" => Surface.Brickwork,
            _ => material is "glass" ? Surface.Glass : Surface.Facade,
        };
        var shop = surface == Surface.Facade && (use & UseShop) != 0 && kind is not ("flat" or "tower" or "public") || kind == "shop";
        return new Look(Rgb(wall), Rgb(roof), surface, StyleIndex(period), shop, kind);
    }
}
