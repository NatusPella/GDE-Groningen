using System.Text.Json;
using System.Text.RegularExpressions;

namespace Gde.Baker.Interiors;

/// <summary>What the row of a tile says besides <see cref="Building"/> about the model that stands on it.</summary>
internal readonly record struct ModelKeys(string? Osm, bool Markt);

/// <summary>
/// Whether a building without a landmark name has a model of its own, so that the facade builder never comes to it
/// (models3d_buildings.js buildBuildingMeshRaw): a hero model (landmarks/heroregistry.js), a facade or model of the two
/// market squares (marktgebouwen.js) or one of the older models and everyday kits (landmarks3d.js, landmarkkit.js). The
/// hero tables are own_models.json (tools/interior-bake/own-models.mjs).
/// </summary>
internal sealed class OwnModel
{
    private const double Stad2Cell = 128;

    private sealed record Named(string? Key, string[] Alt, double X, double Y, double Area);

    private sealed record Data(JsonElement[][] Steden, string[] Covered, double[][] Stad2, double[][] Stations, string[] Names,
        Named[] Named, double[][] Unnamed, double[][] Places);

    private readonly Data _data;
    private readonly Spots _spots;
    private readonly HashSet<string> _covered, _stedenOsm, _names;

    public OwnModel(Spots spots)
    {
        _spots = spots;
        using var stream = typeof(OwnModel).Assembly.GetManifestResourceStream("own_models.json")!;
        _data = JsonSerializer.Deserialize<Data>(stream, new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
        _covered = [.. _data.Covered];
        _stedenOsm = [.. _data.Steden.Select(s => s[0].GetString()!)];
        _names = new(_data.Names, StringComparer.Ordinal);
    }

    /// <param name="b">The capped row; its landmark is empty.</param>
    public bool Has(Building b, ModelKeys keys)
    {
        if (keys.Osm is not null && _covered.Contains(keys.Osm)) return true;
        if (Hero(b, keys.Osm)) return true;
        var builder = BuilderOf(b);
        var name = b.Name ?? "";
        var markt = MarktModels.Contains(name) || keys.Markt || (builder == Builder.None && AtSquare(b));
        // of the market models only this one can give up
        if (markt && (name != "Van Gend & Loos" || keys.Markt || FrontsSquare(b))) return true;
        return builder == Builder.Draws;
    }

    // ---- hero models ----

    private static readonly HashSet<string> Builders = new(StringComparer.Ordinal)
    {
        "Bouwpakhuis", "EIKEA", "Martinikerk", "Der Aa-kerk", "Groninger Museum", "Forum Groningen", "Hoofdstation Groningen",
        "Academiegebouw", "Goudkantoor", "Euroborg", "Winkelcentrum Paddepoel",
    };

    // the named city buildings with a model, and the type they ask for (none: any)
    private static readonly Dictionary<string, string[]> NamedModels = new(StringComparer.Ordinal)
    {
        ["Stadhuis"] = ["civic"], ["Prinsenhof"] = [], ["Synagoge"] = ["synagogue"], ["Sint-Jozefkathedraal"] = ["cathedral", "church"],
        ["Stadsschouwburg"] = [], ["Pepergasthuis"] = [], ["Apenrots"] = [], ["Rijkskantoor Kempkensberg"] = [],
    };

    private static double Area(IReadOnlyList<Pt> pts)
    {
        double a = 0;
        for (var i = 0; i < pts.Count; i++)
        {
            Pt p = pts[i], q = pts[(i + 1) % pts.Count];
            a += p.X * q.Y - q.X * p.Y;
        }
        return Math.Abs(a) / 2;
    }

    private static (double X, double Y) Mean(IReadOnlyList<Pt> pts, int n)
    {
        double x = 0, y = 0;
        for (var i = 0; i < n; i++)
        {
            x += pts[i].X;
            y += pts[i].Y;
        }
        return (x / n, y / n);
    }

    // the order of heroEntryFor: the first registry that knows the building decides
    private bool Hero(Building b, string? osm)
    {
        var pts = b.Pts;
        if (pts.Count < 3) return false;
        double x0 = pts.Min(p => p.X), x1 = pts.Max(p => p.X), y0 = pts.Min(p => p.Y), y1 = pts.Max(p => p.Y);
        var area = Area(pts);

        if (osm is not null && _stedenOsm.Contains(osm)) return true;
        foreach (var s in _data.Steden)
            if (Math.Abs(s[1].GetDouble() - (x0 + x1) / 2) < 3 && Math.Abs(s[2].GetDouble() - (y0 + y1) / 2) < 3
                && Math.Abs(area - s[3].GetDouble()) < 0.2 * s[3].GetDouble()) return true;

        if (Stad2(pts))
        {
            // heroOf: a building that has an older model keeps it
            var name = b.Name ?? "";
            return !(NamedModels.ContainsKey(name) || Builders.Contains(name));
        }

        var mean = Mean(pts, pts.Count);
        foreach (var s in _data.Stations)
            if (Js.Hypot(s[0] - mean.X, s[1] - mean.Y) < 8) return true;

        var n = pts.Count > 3 && pts[0] == pts[^1] ? pts.Count - 1 : pts.Count;
        var centre = Mean(pts, n);
        if (string.IsNullOrEmpty(b.Name))
        {
            foreach (var f in _data.Unnamed)
                if (Js.Hypot(f[0] - centre.X, f[1] - centre.Y) < 4 && Math.Abs(area - f[2]) <= f[2] * 0.1) return true;
            return ByPlace();
        }
        if (!_names.Contains(b.Name)) return ByPlace();
        foreach (var f in _data.Named)
            if ((f.Key == b.Name || f.Alt.Contains(b.Name)) && !(f.Area != 0 && !(Math.Abs(area - f.Area) <= f.Area * 0.35))
                && Js.Hypot(f.X - centre.X, f.Y - centre.Y) < 60) return true;
        return false;

        bool ByPlace()
        {
            if (pts.Count < 4 || !(b.H > _data.Places.Min(p => p[3]))) return false;
            return _data.Places.Any(p => Js.Hypot(p[0] - centre.X, p[1] - centre.Y) < p[2] && b.H > p[3] && Js.Hypot(x1 - x0, y1 - y0) > p[4]);
        }
    }

    // herocity2_registry.js stad2EntryFor: the area-weighted centre within 9 m of a site and the area within 30%
    private bool Stad2(IReadOnlyList<Pt> pts)
    {
        double cx = 0, cy = 0, a = 0;
        for (var i = 0; i < pts.Count; i++)
        {
            Pt p = pts[i], q = pts[(i + 1) % pts.Count];
            var c = p.X * q.Y - q.X * p.Y;
            a += c;
            cx += (p.X + q.X) * c;
            cy += (p.Y + q.Y) * c;
        }
        var (x, y, area) = a != 0 ? (cx / (3 * a), cy / (3 * a), Math.Abs(a) / 2) : (pts[0].X, pts[0].Y, 0);
        // only sites in the cells round the first point are looked at
        static (double, double) Cell(double px, double py) => (Math.Floor(px / Stad2Cell), Math.Floor(py / Stad2Cell));
        var (fx, fy) = Cell(pts[0].X, pts[0].Y);
        if (!_data.Stad2.Any(s => Cell(s[0], s[1]) is var (sx, sy) && Math.Abs(sx - fx) <= 1 && Math.Abs(sy - fy) <= 1)) return false;
        return _data.Stad2.Any(s => Js.Hypot(s[0] - x, s[1] - y) < 9 && Math.Abs(area / s[2] - 1) < 0.3);
    }

    // ---- the market squares ----

    private static readonly HashSet<string> MarktModels = new(StringComparer.Ordinal)
    {
        "Korenbeurs", "Het Groot Handelshuis", "Calmershuis", "Kiosk Grote Markt", "Van Gend & Loos", "Mutua Fides", "Merckt",
    };

    private static readonly HashSet<string> NoFacade = new(StringComparer.Ordinal)
    {
        "church", "cathedral", "industrial", "shed", "garage", "garages", "houseboat", "roof", "kiosk", "carport", "service", "construction",
    };

    private static readonly Pt[][] Squares =
    [
        [new(152.09, 36.08), new(216.26, 37.04), new(229.78, 67.02), new(241.33, 99.04), new(197.67, 125.93), new(152.13, 160.9)],
        [new(20.22, 62.4), new(117.17, 45.71), new(152.09, 36.08), new(152.89, 84.39), new(99.66, 78.21), new(40.9, 101.32), new(21.04, 112.72)],
        [new(-76.82, 258.27), new(12.7, 215.53), new(62.34, 186.53), new(88.59, 198.18), new(69.21, 238.77), new(-2.2, 285.24), new(-74.02, 306.54)],
    ];

    private static double SquareDistance(double x, double y)
    {
        var best = double.PositiveInfinity;
        foreach (var square in Squares)
        {
            var inside = false;
            for (int i = 0, j = square.Length - 1; i < square.Length; j = i++)
            {
                Pt a = square[i], b = square[j];
                if ((a.Y > y) != (b.Y > y) && x < (b.X - a.X) * (y - a.Y) / (b.Y - a.Y) + a.X) inside = !inside;
            }
            if (inside) return 0;
            for (var i = 0; i < square.Length; i++)
            {
                Pt a = square[i], b = square[(i + 1) % square.Length];
                double dx = b.X - a.X, dy = b.Y - a.Y;
                var t = Math.Max(0, Math.Min(1, ((x - a.X) * dx + (y - a.Y) * dy) / (dx * dx + dy * dy)));
                best = Math.Min(best, Js.Hypot(x - a.X - dx * t, y - a.Y - dy * t));
            }
        }
        return best;
    }

    private static bool AtSquare(Building b)
    {
        var pts = b.Pts;
        if (NoFacade.Contains(b.Type ?? "") || pts.Count < 3) return false;
        if (!(SquareDistance((pts.Min(p => p.X) + pts.Max(p => p.X)) / 2, (pts.Min(p => p.Y) + pts.Max(p => p.Y)) / 2) < 60)) return false;
        for (var i = 0; i < pts.Count; i++)
        {
            Pt a = pts[i], c = pts[(i + 1) % pts.Count];
            if (Js.Hypot(c.X - a.X, c.Y - a.Y) >= 3 && SquareDistance((a.X + c.X) / 2, (a.Y + c.Y) / 2) < 32) return true;
        }
        return false;
    }

    private static bool FrontsSquare(Building b)
    {
        var ring = FacadeDoor.Sanitize(b.Pts);
        for (var i = 0; i < ring.Count; i++)
        {
            Pt a = ring[i], c = ring[(i + 1) % ring.Count];
            if (Js.Hypot(c.X - a.X, c.Y - a.Y) >= 2 && SquareDistance((a.X + c.X) / 2, (a.Y + c.Y) / 2) < 8) return true;
        }
        return false;
    }

    // ---- the older models and the everyday kits ----

    private enum Builder { None, GivesUp, Draws }

    private Builder BuilderOf(Building b)
    {
        if (b.Name is { Length: > 0 } name && NamedModels.TryGetValue(name, out var types))
            return types.Length == 0 || types.Contains(b.Type) ? Builder.Draws : Builder.GivesUp;
        var kit = Kit(b);
        if (kit is null) return Builder.None;
        // a pub, sports hall or seal centre with a place in it keeps its own building
        if (kit is "pub" or "sporthal" or "opvang" && _spots.PlacePointFor(b.Pts) is not null) return Builder.None;
        return b.Name == "Excalibur" ? Builder.GivesUp : Builder.Draws;
    }

    private const RegexOptions Any = RegexOptions.IgnoreCase | RegexOptions.CultureInvariant;

    private static readonly Regex ChurchWord = new(@"(?<!\p{L})(?:\p{L}*kerk|\p{L}*kerkje|kapel|synagoge|basiliek|bedehuis)(?!\p{L})", Any);
    private static readonly Regex ChurchBody = new(@"(?<!\p{L})(?:hervormde|gereformeerde|doopsgezinde|protestantse|baptisten|evangelische|apostolische|christelijke)\s+gemeente(?!\p{L})|(?<!\p{L})parochie(?!\p{L})", Any);
    private static readonly Regex NotChurch = new(@"school|vereniging|(?<!\p{L})vv(?!\p{L})|boerderij|dorpshuis|gemeentehuis|gemeentewerf|gemeentewerken|pastorie|parochiehuis|verzorgings|centre|center|centrum|kerkhof|molen|café|restaurant|winkel|smid|garage|camping|hotel|museum", Any);
    private static readonly Regex Museum = new("museum", Any), TownHall = new("stadhuis|gemeentehuis", Any), Nienoord = new("^(borg |huize )?nienoord$", Any),
        Pub = new("dorpshuis|herberg|kroeg|dorpscaf|buurthuis", Any), Seal = new("zeehond", Any), Sport = new("kardinge|zwembad|zwemhal|sporthal|sportcomplex", Any),
        Pump = new("gemaal", Any), Farm = new("boerderij|stolp|hoeve", Any), Warehouse = new("pakhuis", Any),
        NoFactory = new("gemaal|gemeentewerken|transformator|zendmast|zuivering", Any), Depot = new("pakhuis|loods|haven", Any);

    private static readonly HashSet<string> ChurchAs = ["yes", "house", "retail", "commercial", "apartments", "public", "civic", "office", "detached"];
    private static readonly HashSet<string> PubNamed = ["yes", "retail", "commercial", "house", "public", "civic", "sports_centre", "industrial", "service"];
    private static readonly HashSet<string> PakhuisNamed = ["yes", "apartments", "commercial", "industrial", "retail", "service", "warehouse"];
    private static readonly HashSet<string> FarmNamed = ["farm", "house", "yes", "industrial", "detached", "farm_auxiliary", "barn", "residential"];
    private static readonly HashSet<string> KitTypes = ["farm", "silo", "industrial", "apartments", "school", "college", "university", "train_station", "civic", "public", "warehouse"];

    /// <summary>The kind of kit that stands on the row (kitItemFromBuilding), or null.</summary>
    private static string? Kit(Building b)
    {
        var pts = b.Pts;
        if (pts.Count < 3) return null;
        var type = b.Type ?? "";
        var name = b.Name ?? "";
        var area = Area(pts);
        var church = type is "church" or "chapel" or "cathedral"
            || (name.Length > 0 && ChurchAs.Contains(type) && (ChurchBody.IsMatch(name) || (ChurchWord.IsMatch(name) && !NotChurch.IsMatch(name))));
        if (church) return area < 50 || area > 3000 ? null : "church";

        var k = name.Length == 0 ? null
            : Museum.IsMatch(name) ? "museum"
            : TownHall.IsMatch(name) ? "townhall"
            : Nienoord.IsMatch(name) && PubNamed.Contains(type) ? "castle"
            : PubNamed.Contains(type) && Pub.IsMatch(name) ? "pub"
            : Seal.IsMatch(name) && PubNamed.Contains(type) ? "opvang"
            : Sport.IsMatch(name) && PubNamed.Contains(type) ? "sporthal"
            : Pump.IsMatch(name) && (PubNamed.Contains(type) || type == "industrial") ? "gemaal"
            : Farm.IsMatch(name) && FarmNamed.Contains(type) ? "farm"
            : Warehouse.IsMatch(name) && PakhuisNamed.Contains(type) ? "pakhuis"
            : null;
        if (k is null && !KitTypes.Contains(type)) return null;
        k ??= type switch
        {
            "farm" => area >= 80 ? "farm" : null,
            "silo" => area >= 20 ? "silo" : null,
            "industrial" => NoFactory.IsMatch(name) ? null : area >= 2500 || (name.Length > 0 && area >= 800) ? "factory" : null,
            "warehouse" => Depot.IsMatch(name) && area >= 150 && area <= 4000 ? "pakhuis" : null,
            "apartments" => b.Hm >= 22 && area >= 300 ? "flat" : null,
            "school" or "college" or "university" => area >= 500 ? "school" : null,
            "train_station" => area >= 60 ? "station" : null,
            "civic" or "public" => TownHall.IsMatch(name) ? "townhall" : null,
            _ => null,
        };
        var (least, most) = k switch
        {
            "pakhuis" => (150, 4000), "castle" => (150, 5000), "pub" => (60, 900), "gemaal" => (20, 400), "sporthal" => (500, 9000),
            "opvang" => (80, 2000), _ => (40, 60000),
        };
        return k is null || area < least || area > most || area < 40 || area > 60000 ? null : k;
    }
}
