using System.IO.Compression;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

internal enum Era { Unknown, Historic, Prewar, Reconstruction, Seventies, New }

internal enum Look { Unknown, Historic, Prewar, Reconstruction, System, Seventies, New }

/// <summary>What the generator draws for a building (models3d_buildings.js archetypeOf).</summary>
internal enum Archetype { Generic, House, Apartments, Retail, Industrial, Church, Houseboat }

/// <summary>A monument area of heritagearea.js: historic facades and pan tiles.</summary>
internal sealed record MonumentFacade(float Chimney, bool NoShopSigns, bool NoAwnings);

/// <summary>What the generator needs to know of one building before it draws it (buildingprofile.js, pickColors).</summary>
internal sealed record BuildingProfile
{
    public required string Kind { get; init; }
    public required Look Style { get; init; }
    public required Era Era { get; init; }
    public required int Wall { get; init; }
    public required int Roof { get; init; }
    public required int Frame { get; init; }
    public int Door { get; init; }
    public string? RoofShape { get; init; }
    public int? FlatRoof { get; init; }
    public float? Chimney { get; init; }
    public float? Dormer { get; init; }
    public float? Stepped { get; init; }
    public float? Bands { get; init; }
    public bool? Shopfront { get; init; }
    public (float Width, float Bay, float Height)? Rhythm { get; init; }
    public bool Measured { get; init; }
}

/// <summary>
/// The rules of game/js/buildingprofile.js, buildingcap.js, heritagearea.js, facadecolour.js and streetviewfacade.js: what a
/// building looks like, derived from its row. What the data does not say is picked by a hash of the place, so every bake
/// gives the same city.
/// </summary>
internal sealed class BuildingRules
{
    private const double LandmarkReach = 15, StreetReach = 6;
    private readonly Dictionary<(int, int), List<(double X, double Y, int Rgb, string Material)>> _landmarks = [];
    private readonly Dictionary<(int, int), (int Rgb, string Material)> _districts = [];
    private readonly Dictionary<(int, int), List<(double X, double Y, int Rgb)>> _streetView = [];
    private double _districtCell = 400;

    public int Landmarks => _landmarks.Values.Sum(l => l.Count);
    public int StreetViews => _streetView.Values.Sum(l => l.Count);

    public BuildingRules(string? gameDirectory)
    {
        if (gameDirectory is null) return;
        var data = DataSrc.Shared(gameDirectory, "data");
        LoadLandmarks(Path.Combine(data, "gevelkleuren_landmarks.json"));
        LoadDistricts(Path.Combine(data, "gevelkleuren_buurten.json"));
        LoadStreetView(Path.Combine(data, "gevelkleuren_straatbeeld.json.gz"));
    }

    private void LoadLandmarks(string path)
    {
        if (!File.Exists(path)) return;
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

    private void LoadDistricts(string path)
    {
        if (!File.Exists(path)) return;
        using var json = JsonDocument.Parse(File.ReadAllText(path));
        var materials = json.RootElement.GetProperty("mat").EnumerateArray().Select(m => m.GetString()!).ToArray();
        if (json.RootElement.TryGetProperty("cel", out var cell)) _districtCell = cell.GetDouble();
        foreach (var e in json.RootElement.GetProperty("b").EnumerateArray())
            _districts[(e[0].GetInt32(), e[1].GetInt32())] = (e[2].GetInt32(), materials[e[3].GetInt32()]);
    }

    private void LoadStreetView(string path)
    {
        if (!File.Exists(path)) return;
        using var json = JsonDocument.Parse(new GZipStream(File.OpenRead(path), CompressionMode.Decompress));
        var root = json.RootElement;
        var count = root.GetProperty("n").GetInt32();
        var (xs, ys, colours, used) = (root.GetProperty("x"), root.GetProperty("y"), root.GetProperty("c"), root.GetProperty("k"));
        long x = 0, y = 0;
        for (var i = 0; i < count; i++)
        {
            x += xs[i].GetInt64();
            y += ys[i].GetInt64();
            if (used[i].GetInt32() < 2) continue;
            // RD New in decimetres to world metres (rdnew.js rdToWorld)
            var (wx, wy) = (x / 10.0 - 233670, 582075 - y / 10.0);
            var key = ((int)Math.Floor(wx / 32), (int)Math.Floor(wy / 32));
            if (!_streetView.TryGetValue(key, out var list)) _streetView[key] = list = [];
            list.Add((wx, wy, colours[i].GetInt32()));
        }
    }

    private static T? Nearest<T>(Dictionary<(int, int), List<T>> grid, double x, double y, double reach, Func<T, (double, double)> at) where T : struct
    {
        T? best = null;
        var bestDistance = reach * reach;
        int ci = (int)Math.Floor(x / 32), cj = (int)Math.Floor(y / 32);
        for (var i = ci - 1; i <= ci + 1; i++)
        for (var j = cj - 1; j <= cj + 1; j++)
        {
            if (!grid.TryGetValue((i, j), out var list)) continue;
            foreach (var e in list)
            {
                var (ex, ey) = at(e);
                var d = (ex - x) * (ex - x) + (ey - y) * (ey - y);
                if (d <= bestDistance) (best, bestDistance) = (e, d);
            }
        }
        return best;
    }

    /// <summary>A measured colour within the saturation and lightness the game's palette can bear (facadecolour.js fitToBand).</summary>
    private static int FitToBand(int rgb)
    {
        double r = (rgb >> 16 & 255) / 255.0, g = (rgb >> 8 & 255) / 255.0, b = (rgb & 255) / 255.0;
        double max = Math.Max(r, Math.Max(g, b)), min = Math.Min(r, Math.Min(g, b)), d = max - min, h = 0;
        if (d > 0)
        {
            h = max == r ? (g - b) / d % 6 : max == g ? (b - r) / d + 2 : (r - g) / d + 4;
            if (h < 0) h += 6;
        }
        var s = Math.Min(0.55, max > 0 ? d / max : 0);
        var v = Math.Clamp(max, 0.22, 0.9);
        double c = v * s, x = c * (1 - Math.Abs(h % 2 - 1)), m = v - c;
        var (tr, tg, tb) = h < 1 ? (c, x, 0.0) : h < 2 ? (x, c, 0.0) : h < 3 ? (0.0, c, x) : h < 4 ? (0.0, x, c) : h < 5 ? (x, 0.0, c) : (c, 0.0, x);
        static int Byte(double u) => (int)Math.Round(u * 255);
        return (Byte(tr + m) << 16) | (Byte(tg + m) << 8) | Byte(tb + m);
    }

    // --- heights (buildingcap.js) ---------------------------------------------------------------------------------------

    private static readonly HashSet<string> Slim = ["tower", "chimney", "silo", "storage_tank", "mast", "windmill", "church", "chapel", "cathedral", "water_tower", "lighthouse", "castle", "apartments"];
    private static readonly HashSet<string> HouseLike = ["house", "detached", "semidetached_house", "terrace", "bungalow", "residential", "farm", "farmhouse", "farm_auxiliary", "barn", "stable", "cowshed", "livestock", "outbuilding"];
    private static readonly HashSet<string> Farmish = ["house", "detached", "bungalow", "farm", "farmhouse", "farm_auxiliary", "barn", "stable", "cowshed", "livestock", "outbuilding", "yes"];
    private static readonly HashSet<string> Hall = ["industrial", "warehouse", "retail", "commercial", "shed", "service", "storage", "yes", "sports_hall", "garage", "garages"];

    /// <summary>Most wall (m) and ridge (m) a building of this kind and footprint can carry.</summary>
    public static (float Wall, float Ridge) HeightLimits(string type, string source, bool named, float ridge, float area)
    {
        var none = (float.MaxValue, float.MaxValue);
        if (source is "osm_height" or "osm_levels" || Slim.Contains(type)) return none;
        if (area < 30)
        {
            if (source != "3dbag") return (3.1f, 3.2f);
            if (ridge <= 12) return none;
            return ridge / MathF.Sqrt(area) <= 8 ? (4 * 3.1f, 12) : none;
        }
        var unnamed = !(type == "yes" && named);
        if (Hall.Contains(type) && area >= 1000 && unnamed) return (3 * 3.1f, 16);
        if (Farmish.Contains(type) && area >= 500 && unnamed) return (2 * 3.1f, 12);
        return HouseLike.Contains(type) && area < 500 ? (4 * 3.1f, 14) : none;
    }

    // --- kind, style and archetype --------------------------------------------------------------------------------------

    public static Era EraOf(double year) =>
        year < 1000 ? Era.Unknown : year < 1900 ? Era.Historic : year < 1945 ? Era.Prewar : year < 1970 ? Era.Reconstruction : year < 1990 ? Era.Seventies : Era.New;

    public static Archetype ArchetypeOf(string type, float levels) => type switch
    {
        "house" or "detached" or "terrace" or "semidetached_house" => Archetype.House,
        "apartments" or "residential" or "dormitory" or "school" or "hospital" or "civic" or "public" or "hotel" or "sports_centre" => Archetype.Apartments,
        "retail" or "commercial" or "office" => Archetype.Retail,
        "industrial" or "shed" or "garage" or "garages" or "service" or "construction" or "carport" or "guardhouse" or "static_caravan" or "water_tower" or "roof" => Archetype.Industrial,
        "houseboat" => Archetype.Houseboat,
        "church" or "cathedral" => Archetype.Church,
        "yes" or "" when levels >= 5 => Archetype.Retail,
        _ => Archetype.Generic,
    };

    public static string KindOf(string type, int use, string block, float levels) => type switch
    {
        "windmill" => "molen",
        "church" or "cathedral" or "chapel" => "kerk",
        "farm" or "farmhouse" => "boerderij",
        "barn" or "farm_auxiliary" or "cowshed" or "stable" or "shed" => "schuur",
        "garage" or "garages" or "carport" => "garage",
        "houseboat" => "woonboot",
        "greenhouse" => "kas",
        "terrace" => "rijtjeshuis",
        "semidetached_house" => "twee-onder-een-kap",
        "detached" or "bungalow" => "vrijstaand",
        "house" or "residential" => "woning",
        "apartments" or "dormitory" => block == "tower" || levels >= 9 ? "hoogbouw" : block == "gallery" ? "galerijflat" : "portiekflat",
        "retail" or "commercial" or "supermarket" => (use & 1) != 0 ? "winkelpand" : "winkel",
        "office" => levels >= 7 ? "kantoortoren" : "kantoor",
        "industrial" or "warehouse" or "service" or "storage_tank" => "loods",
        "school" or "university" or "kindergarten" => "school",
        "hospital" => "zorg",
        "hotel" or "civic" or "public" or "sports_centre" or "train_station" => "publiek",
        "construction" => "bouwplaats",
        _ => "overig",
    };

    private static bool IsHome(string kind) => kind is "rijtjeshuis" or "twee-onder-een-kap" or "vrijstaand" or "woning";
    private static bool IsFlat(string kind) => kind is "portiekflat" or "galerijflat" or "hoogbouw";

    public static Look StyleOf(bool monument, bool heritage, double year, string kind)
    {
        if (monument || heritage && year < 1945) return Look.Historic;
        if (IsFlat(kind) && year >= 1960 && year < 1986) return Look.System;
        return EraOf(year) switch
        {
            Era.Historic => Look.Historic, Era.Prewar => Look.Prewar, Era.Reconstruction => Look.Reconstruction,
            Era.Seventies => Look.Seventies, Era.New => Look.New, _ => Look.Unknown,
        };
    }

    public static (float Width, float Bay, float Height)? Rhythm(Look style) => style switch
    {
        // half window width in metres as in the generator, bay width, window height as part of a storey
        Look.Historic => (0.95f, 2.2f, 0.6f),
        Look.Prewar => (1.1f, 2.4f, 0.55f),
        Look.Reconstruction => (1.5f, 3.0f, 0.5f),
        Look.System => (1.6f, 3.6f, 0.45f),
        Look.Seventies => (1.2f, 2.4f, 0.42f),
        Look.New => (1.4f, 2.8f, 0.56f),
        _ => null,
    };

    private static (float Chimney, float Dormer, float Stepped)? Details(Look style) => style switch
    {
        Look.Historic => (0.9f, 0.35f, 0.15f),
        Look.Prewar => (0.85f, 0.45f, 0.03f),
        Look.Reconstruction => (0.6f, 0.5f, 0),
        Look.System => (0.05f, 0.05f, 0),
        Look.Seventies => (0.2f, 0.35f, 0),
        Look.New => (0.05f, 0.15f, 0),
        _ => null,
    };

    // --- monument areas (heritagearea.js) -------------------------------------------------------------------------------

    private static readonly (double X, double Y, double Radius, MonumentFacade Facade)[] Areas =
    [
        (42470, 22800, 235, new(0.9f, true, true)),
        (19305, -11609, 150, new(0.7f, false, false)),
        (-50, 257, 80, new(0.6f, false, false)),
    ];

    private static readonly MonumentFacade Monument = new(0.9f, false, true);
    private static readonly int[] HistoricWalls = [0xa5523a, 0x8a4a34, 0x7a4030, 0x9a5a44, 0xb0603f], HistoricRoofs = [0x8a3a28, 0x7a3426, 0x6b3a2a], HistoricFrames = [0xf2efe6, 0x2f5a3a];
    public static readonly (float Width, float Bay, float Height) HistoricRhythm = (0.95f, 2.3f, 0.5f);

    public static MonumentFacade? FacadeAt(double x, double y, bool monument)
    {
        foreach (var a in Areas)
            if ((x - a.X) * (x - a.X) + (y - a.Y) * (y - a.Y) <= a.Radius * a.Radius) return a.Facade;
        return monument ? Monument : null;
    }

    // --- colours --------------------------------------------------------------------------------------------------------

    private static readonly Dictionary<string, int[]> WallTones = new()
    {
        ["baksteen-rood"] = [0x8f4634, 0xa5523a, 0x8a4a34], ["baksteen-oranje"] = [0xa9623f, 0xb0603f], ["baksteen-bruin"] = [0x7d4b37, 0x84503c, 0x9a5a44],
        ["baksteen-donker"] = [0x6e3a2c, 0x7a4030], ["baksteen-geel"] = [0xb08a5e], ["pleister-wit"] = [0xe3ddd0], ["pleister-creme"] = [0xd6cab0, 0xc9b99a],
        ["beton"] = [0x8c8a82, 0x7b7e82], ["hout"] = [0x6e5a48, 0x5f6468], ["metaal"] = [0x7b7e82, 0x5f6468, 0x8c8a82], ["glas"] = [0x5f6468, 0x7b7e82],
    };

    private static readonly Dictionary<string, string> OsmMaterials = new()
    {
        ["brick"] = "baksteen-rood", ["bricks"] = "baksteen-rood", ["plaster"] = "pleister-wit", ["render"] = "pleister-wit", ["stucco"] = "pleister-wit",
        ["concrete"] = "beton", ["cement_block"] = "beton", ["wood"] = "hout", ["timber_framing"] = "hout", ["metal"] = "metaal", ["steel"] = "metaal",
        ["metal_plates"] = "metaal", ["glass"] = "glas", ["stone"] = "pleister-creme", ["sandstone"] = "pleister-creme", ["limestone"] = "pleister-creme",
    };

    // roof colour classes by the aerial photo index `dk`: colour of the tiles, colour of a flat roof (0 = none), sRGB sample
    private static readonly (string Name, int Tiles, int Flat, int Sample)[] Roofs =
    [
        ("", 0, 0, 0), ("pannen-rood", 0x8a4a33, 0, 0x964b37), ("pannen-oranje", 0x8a3a28, 0, 0xaf6441), ("pannen-bruin", 0x6b3a2a, 0, 0x694637),
        ("pannen-antraciet", 0x3e4449, 0, 0x37393c), ("grijs", 0x464b52, 0, 0x787a7d), ("groen", 0x464b52, 0, 0x556950), ("blauw-geglazuurd", 0x3e4449, 0, 0x3c465a),
        ("plat-donker", 0x5a5d60, 0x5e5f63, 0x464648), ("plat-grijs", 0x5a5d60, 0x7e7a73, 0x8c8c8a), ("grind", 0x5a5d60, 0x7e7a73, 0xa59b87),
        ("zonnepanelen", 0x3e4449, 0x5e5f63, 0x232837), ("riet", 0x6b3a2a, 0, 0x786950),
    ];

    private static readonly int[] IndustrialWalls = [0x7b7e82, 0x8c8a82, 0x5f6468, 0x6e5a48];
    private static readonly int[] HouseboatWalls = [0x6b8a5a, 0x3f6f8a, 0x8a5a3c, 0xd6cab0, 0xcfb46c, 0x5b3a2e, 0xa3b2a0, 0x2f4a3a];
    private static readonly int[] FlatTones = [0x747478, 0x5e5f63, 0x7e7a73, 0x6c6e6a];
    public static readonly int[] DoorColours = [0x2f4a3a, 0x6b2a24, 0x1f2a3a, 0x4a3322, 0x232323, 0x3a5a6a];

    // the generator's own palette families, used where nothing is known of the period
    private static readonly (int[] Wall, int Roof, int Frame)[] Families =
    [
        ([0x8f4634, 0x7d4b37, 0xa9623f, 0xe3ddd0], 0x8a4a33, 0xece8de),
        ([0x6e3a2c, 0x8f4634, 0x7d4b37, 0x9a5a44], 0x464b52, 0xece8de),
        ([0xe3ddd0, 0xd6cab0, 0x8f4634, 0xc9b99a], 0x464b52, 0x2f4a3a),
        ([0xb08a5e, 0xa9623f, 0x7d4b37, 0xd6cab0], 0x6b3a2a, 0xece8de),
        ([0x7d4b37, 0x6e3a2c, 0x84503c, 0x8f4634], 0x3e4449, 0xd6cab0),
    ];

    // frame and door colours per period: colour and weight
    private static (int, double)[] Frames(Era era) => era switch
    {
        Era.Historic => [(0xece8de, 45), (0x2f4a3a, 30), (0x6b2a24, 15), (0xd6cab0, 10)],
        Era.Prewar => [(0xece8de, 50), (0x2f4a3a, 25), (0x6b2a24, 15), (0x1f2a3a, 10)],
        Era.Reconstruction => [(0xece8de, 65), (0x2f4a3a, 20), (0x1f2a3a, 15)],
        Era.Seventies => [(0x4a3322, 55), (0xece8de, 30), (0x232323, 15)],
        Era.New => [(0x3a3c3e, 45), (0xece8de, 40), (0x232323, 15)],
        _ => [(0xece8de, 1)],
    };

    private static (int, double)[]? Doors(Era era) => era switch
    {
        Era.Historic => [(0x2f4a3a, 35), (0x6b2a24, 25), (0x1f2a3a, 20), (0x232323, 20)],
        Era.Prewar => [(0x2f4a3a, 30), (0x6b2a24, 25), (0x1f2a3a, 25), (0x4a3322, 20)],
        Era.Reconstruction => [(0x2f4a3a, 25), (0x1f2a3a, 25), (0x6b2a24, 20), (0x3a5a6a, 30)],
        Era.Seventies => [(0x4a3322, 55), (0x6b2a24, 20), (0x2f4a3a, 25)],
        Era.New => [(0x3a3c3e, 45), (0x232323, 25), (0x1f2a3a, 15), (0x3a5a6a, 15)],
        _ => null,
    };

    private static T Pick<T>((T Value, double Weight)[] weights, float u)
    {
        var total = 0.0;
        foreach (var w in weights) total += w.Weight;
        var acc = 0.0;
        foreach (var (value, weight) in weights)
        {
            acc += weight / total;
            if (u < acc) return value;
        }
        return weights[^1].Value;
    }

    private static string Region(double x, double y)
    {
        var d = Math.Sqrt((x - 100) * (x - 100) + (y - 76) * (y - 76));
        return d < 900 ? "binnenstad" : d < 6000 ? "stad" : x > 15000 ? "oost" : x < -8000 ? "west" : y < -9000 ? "noord" : "midden";
    }

    private static int Distance(int a, int b)
    {
        int dr = (a >> 16 & 255) - (b >> 16 & 255), dg = (a >> 8 & 255) - (b >> 8 & 255), db = (a & 255) - (b & 255);
        return 30 * dr * dr + 59 * dg * dg + 11 * db * db;
    }

    private static int NearestTone(int rgb) => WallTones.Values.SelectMany(t => t).MinBy(t => Distance(rgb, t));

    private static Dictionary<string, double>? WallWeights(string kind, Look style, string region)
    {
        static Dictionary<string, double> W(params (string, double)[] w) => w.ToDictionary(e => e.Item1, e => e.Item2);
        if (kind == "loods") return W(("metaal", 0.6), ("beton", 0.2), ("baksteen-bruin", 0.1), ("baksteen-rood", 0.1));
        if (kind == "kas") return W(("glas", 1));
        if (kind == "schuur") return W(("hout", 0.45), ("baksteen-rood", 0.3), ("baksteen-donker", 0.15), ("metaal", 0.1));
        if (kind == "kantoortoren") return W(("glas", 0.45), ("beton", 0.35), ("baksteen-donker", 0.2));
        if (kind == "kantoor" && style is Look.Seventies or Look.New or Look.System) return W(("beton", 0.35), ("glas", 0.25), ("baksteen-donker", 0.2), ("baksteen-rood", 0.2));
        if (kind == "garage") return W(("baksteen-rood", 0.35), ("baksteen-bruin", 0.3), ("hout", 0.2), ("beton", 0.15));
        var weights = style switch
        {
            Look.Historic => W(("baksteen-rood", 0.35), ("baksteen-bruin", 0.2), ("pleister-wit", 0.15), ("pleister-creme", 0.1), ("baksteen-donker", 0.1), ("baksteen-oranje", 0.1)),
            Look.Prewar => W(("baksteen-rood", 0.35), ("baksteen-bruin", 0.3), ("baksteen-donker", 0.2), ("baksteen-oranje", 0.15)),
            Look.Reconstruction => W(("baksteen-rood", 0.3), ("baksteen-bruin", 0.25), ("baksteen-geel", 0.2), ("pleister-creme", 0.15), ("beton", 0.1)),
            Look.System => W(("beton", 0.5), ("baksteen-bruin", 0.25), ("baksteen-geel", 0.15), ("pleister-creme", 0.1)),
            Look.Seventies => W(("baksteen-bruin", 0.45), ("baksteen-donker", 0.3), ("baksteen-geel", 0.1), ("beton", 0.15)),
            Look.New => W(("baksteen-rood", 0.25), ("pleister-wit", 0.25), ("baksteen-donker", 0.15), ("baksteen-geel", 0.15), ("pleister-creme", 0.1), ("beton", 0.1)),
            _ => null,
        };
        if (weights is null) return null;
        void Add(string k, double v) => weights[k] = weights.GetValueOrDefault(k) + v;
        if (region is "noord" or "west") Add("baksteen-rood", 0.15);
        if (region == "oost") { Add("baksteen-oranje", 0.1); Add("baksteen-geel", 0.08); }
        if (region == "binnenstad") { Add("pleister-wit", 0.08); Add("pleister-creme", 0.06); }
        if (kind == "boerderij") { Add("baksteen-rood", 0.25); Add("pleister-wit", 0.1); }
        return weights;
    }

    // roof classes by style, measured on the aerial photo (index into Roofs)
    private static (int, double)[]? RoofWeights(string kind, Look style)
    {
        if (kind == "boerderij" || kind == "schuur" && style is Look.Historic or Look.Prewar) return [(1, 30), (4, 25), (5, 20), (6, 10), (7, 10), (12, 5)];
        return style switch
        {
            Look.Historic => [(4, 48), (5, 17), (3, 12), (1, 10), (2, 8), (11, 3), (12, 2)],
            Look.Prewar => [(4, 49), (5, 20), (1, 11), (2, 10), (3, 6), (11, 2), (12, 2)],
            Look.Reconstruction => [(4, 50), (5, 34), (1, 6), (2, 3), (3, 2), (11, 3), (12, 2)],
            Look.System => [(5, 60), (4, 32), (3, 4), (11, 2), (2, 2)],
            Look.Seventies => [(4, 54), (5, 28), (11, 6), (1, 5), (3, 3), (2, 2), (12, 2)],
            Look.New => [(4, 45), (5, 28), (11, 9), (1, 7), (3, 4), (2, 4), (12, 2), (6, 1)],
            _ => null,
        };
    }

    // the roof shape when neither 3D BAG nor OSM knows one
    private static string? RoofGuess(string kind, Look style, float u)
    {
        if (kind is "boerderij" or "schuur") return u < 0.7f ? "hip" : "gable";
        if (kind == "loods") return u < 0.4f ? "shed" : "flat";
        if (kind is "kantoor" or "kantoortoren" or "hoogbouw" or "winkel" or "zorg" or "bouwplaats" or "galerijflat" || style == Look.System) return "flat";
        if (kind == "portiekflat") return style == Look.Reconstruction && u < 0.6f ? "gable" : "flat";
        if (kind == "garage") return u < 0.75f ? "flat" : "gable";
        if (IsHome(kind) || kind == "winkelpand")
            return style == Look.Seventies ? (u < 0.7f ? "gable" : "flat") : style == Look.New ? (u < 0.6f ? "gable" : u < 0.7f ? "hip" : "flat") : "gable";
        return null;
    }

    /// <summary>The profile of one row; x and y are the middle of the footprint in world metres.</summary>
    public BuildingProfile Of(Table t, int row, double x, double y, float levels, Archetype archetype)
    {
        var type = t.Text("type", row) is { Length: > 0 } s ? s : "yes";
        var use = t.Get("ug", row) is double ug ? (int)ug : -1;
        var year = t.Number("year", row, 0);
        var monument = t.Get("mon", row) is not null;
        var kind = KindOf(type, Math.Max(0, use), t.Text("bk", row), levels);
        var style = StyleOf(monument, t.Get("her", row) is not null, year, kind);
        var era = monument ? Era.Historic : EraOf(year);
        var region = Region(x, y);
        // a row or block of one year shares its bricks and tiles; frame and door differ per building
        var (bx, by) = IsHome(kind) || IsFlat(kind) ? (Math.Floor(x / 40) + year * 1000, Math.Floor(y / 40)) : (x, y);
        var fine = Style.Unit(x, y, 0);
        var family = Families[(int)(Style.Unit(Math.Round(x / 20), Math.Round(y / 20), 7) * Families.Length)];

        // wall: a measured landmark colour, the OSM colour or material, the period; a measured street view colour beats all but the first
        int? wall = null;
        var measured = false;
        var osm = Style.ParseColour(t.Text("colour", row));
        var landmark = Nearest(_landmarks, x, y, LandmarkReach, e => (e.X, e.Y));
        if (landmark is { } lm) (wall, measured) = (FitToBand(lm.Rgb), true);
        else if (osm is { } named) (wall, measured) = (NearestTone(named), true);
        else if (OsmMaterials.TryGetValue(t.Text("mat", row), out var material)) (wall, measured) = (Tone(material), true);
        else if (WallWeights(kind, style, region) is { } weights)
        {
            if (style is Look.Historic or Look.Prewar && (IsHome(kind) || kind == "winkelpand")
                && _districts.TryGetValue(((int)Math.Floor(x / _districtCell), (int)Math.Floor(y / _districtCell)), out var district))
            {
                var key = district.Material == "natuursteen" ? "pleister-creme" : district.Material;
                if (WallTones.ContainsKey(key)) weights[key] = weights.GetValueOrDefault(key) + 0.3;
            }
            wall = Tone(Pick(weights.Select(w => (w.Key, w.Value)).ToArray(), Style.Unit(bx, by, 1)));
        }
        if (landmark is null && Nearest(_streetView, x, y, StreetReach, e => (e.X, e.Y)) is { } seen) (wall, measured) = (seen.Rgb, true);
        int Tone(string key)
        {
            var tones = WallTones[key];
            return tones[(int)(Style.Unit(bx, by, 2) * tones.Length)];
        }

        // roof: the aerial photo, the OSM colour, the period
        var dk = (int)t.Number("dk", row, 0);
        var photo = dk > 0 && dk < Roofs.Length;
        var roofClass = photo ? dk : 0;
        if (!photo && Style.ParseColour(t.Text("rcolour", row)) is { } tagged)
            roofClass = Enumerable.Range(1, Roofs.Length - 1).MinBy(i => Distance(tagged, Roofs[i].Sample));
        else if (!photo && RoofWeights(kind, style) is { } roofs) roofClass = Pick(roofs, Style.Unit(bx, by, 3));
        var roof = roofClass > 0 ? Roofs[roofClass].Tiles : family.Roof;
        var flat = photo && Roofs[roofClass].Flat != 0 ? Roofs[roofClass].Flat : FlatTones[(int)(Style.Unit(x, y, 4) * FlatTones.Length)];
        var frame = style != Look.Unknown ? Pick(Frames(era), Style.Unit(x, y, 5)) : family.Frame;

        // pickColors: monument areas, halls and houseboats have their own palettes
        if (archetype != Archetype.Houseboat && FacadeAt(x, y, monument) is not null)
        {
            wall = landmark is not null ? wall : HistoricWalls[(int)(fine * HistoricWalls.Length)];
            roof = photo ? roof : HistoricRoofs[(int)(fine * HistoricRoofs.Length)];
            frame = HistoricFrames[(int)(fine * 7.7f) % HistoricFrames.Length];
        }
        else if (archetype == Archetype.Industrial)
        {
            var own = measured || kind is "garage" or "schuur" or "loods";
            wall = own && wall is not null ? wall : IndustrialWalls[(int)(fine * IndustrialWalls.Length)];
            roof = photo ? roof : 0x5a5d60;
            frame = 0x4a4d50;
        }
        else if (archetype == Archetype.Houseboat) (wall, roof, frame) = (HouseboatWalls[(int)(fine * HouseboatWalls.Length)], 0x3a3b3d, 0xece8de);

        var details = Details(style);
        float? chimney = details?.Chimney, dormer = details?.Dormer, stepped = details?.Stepped;
        if (details is not null)
        {
            if (IsFlat(kind)) (chimney, dormer) = (Math.Min(chimney!.Value, 0.1f), Math.Min(dormer!.Value, 0.1f));
            if (kind == "boerderij") chimney = Math.Max(chimney!.Value, 0.7f);
            if (region == "binnenstad" && style == Look.Historic) stepped = 0.45f;
            if (kind is "loods" or "garage" or "schuur" or "kas") (chimney, dormer, stepped) = (0, 0, 0);
        }
        var block = t.Text("bk", row);
        return new BuildingProfile
        {
            Kind = kind, Style = style, Era = era, Wall = wall ?? family.Wall[(int)(fine * family.Wall.Length)], Roof = roof, Frame = frame,
            Door = Doors(era) is { } doors ? Pick(doors, Style.Unit(x, y, 6)) : DoorColours[(int)(Style.Unit(x, y, 6) * DoorColours.Length)],
            RoofShape = t.Text("rk", row) is { Length: > 0 } rk ? rk : RoofGuess(kind, style, Style.Unit(x, y, 4)),
            FlatRoof = flat, Chimney = chimney, Dormer = dormer, Stepped = stepped,
            Bands = block is "gallery" or "tower" ? 1 : style == Look.System ? 0.8f : IsFlat(kind) && style != Look.Unknown ? 0.45f : null,
            // BAG use: shop or, outside flats, a meeting place
            Shopfront = use < 0 ? null : (use & (IsFlat(kind) ? 2 : 2 | 64)) != 0,
            Rhythm = Rhythm(style), Measured = measured,
        };
    }
}
