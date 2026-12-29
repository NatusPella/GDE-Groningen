using System.Text.Json;

namespace Gde.Atlas;

public enum SettlementKind { City, Town, Village, Hamlet }

public sealed record Settlement(SettlementKind Kind, string Name, double X, double Y);

/// <summary>A place you can travel to as a group. Id: "t:Name" for a town, "s:Name" for a station.</summary>
public sealed record Destination(string Id, string Name, double X, double Y, bool Station);

/// <summary>One level of the pre-rendered base map: M metres a pixel, W by H pixels.</summary>
public sealed record PyramidLevel(int Z, double M, int W, int H, IReadOnlySet<(int X, int Y)> Tiles);

/// <summary>The image pyramid of scripts/world/province_map.mjs (provincemap.js).</summary>
public sealed record Pyramid(double X0, double Y0, int TilePx, string Directory, IReadOnlyList<PyramidLevel> Levels)
{
    public double Width => Levels[^1].W * Levels[^1].M;
    public double Height => Levels[^1].H * Levels[^1].M;

    /// <summary>The coarsest level whose pixel is no bigger than 1.5 screen pixels, else the finest.</summary>
    public int LevelFor(double pixelsPerMetre)
    {
        for (var k = 0; k < Levels.Count; k++)
            if (Levels[k].M * pixelsPerMetre <= 1.5) return k;
        return Levels.Count - 1;
    }

    public double Span(int level) => TilePx * Levels[level].M;

    public string File(int level, int x, int y) => Path.Combine(Directory, $"z{Levels[level].Z}-{x}_{y}.png");
}

/// <summary>Places, stations and the base map of the whole province, from the index of the world.</summary>
public sealed class ProvinceData
{
    /// <summary>Towns this close to the middle of the city are part of the city, not a destination (fasttravel.js).</summary>
    private const double CityX = 214, CityY = 10, CityRadius = 3000;

    public List<Settlement> Settlements { get; } = [];
    public Dictionary<string, Destination> Destinations { get; } = [];
    public Pyramid? Pyramid { get; private set; }

    /// <summary>The land inside the province border, the sea north of the coast, and the islands in it (regions.js).</summary>
    public List<Gde.World.Point[]> Outline { get; } = [];
    public Gde.World.Point[] Sea { get; private set; } = [];
    /// <summary>The line between sea and land, past the province too.</summary>
    public Gde.World.Point[] Shoreline { get; private set; } = [];
    public List<Gde.World.Point[]> Islands { get; } = [];
    public Gde.World.Point[] Coast { get; private set; } = [];

    /// <summary>Empty when the world has no places (a test world).</summary>
    public static ProvinceData Load(string worldDirectory)
    {
        var data = new ProvinceData();
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(worldDirectory, "index.json")));
        if (!index.RootElement.TryGetProperty("global", out var global) || !global.TryGetProperty("places", out _)) return data;
        foreach (var place in global.GetProperty("places").EnumerateArray())
        {
            SettlementKind? kind = place.GetProperty("kind").GetString() switch
            {
                "city" => SettlementKind.City,
                "town" => SettlementKind.Town,
                "village" => SettlementKind.Village,
                "hamlet" => SettlementKind.Hamlet,
                _ => null,
            };
            if (kind is null || place.GetProperty("name").GetString() is not { Length: > 0 } name) continue;
            var (x, y) = (place.GetProperty("x").GetDouble(), place.GetProperty("y").GetDouble());
            data.Settlements.Add(new Settlement(kind.Value, name, x, y));
            if (kind is SettlementKind.Town or SettlementKind.City && Math.Sqrt((x - CityX) * (x - CityX) + (y - CityY) * (y - CityY)) >= CityRadius)
                data.Destinations.TryAdd("t:" + name, new Destination("t:" + name, name, x, y, false));
        }
        data.Settlements.Sort((a, b) => a.Kind.CompareTo(b.Kind));
        if (global.TryGetProperty("stations", out var stations))
            foreach (var station in stations.EnumerateArray())
            {
                var name = station.GetProperty("name").GetString()!;
                data.Destinations.TryAdd("s:" + name, new Destination("s:" + name, name, station.GetProperty("x").GetDouble(), station.GetProperty("y").GetDouble(), true));
            }
        data.LoadShape(global);
        if (global.TryGetProperty("map", out var map))
        {
            var levels = map.GetProperty("levels").EnumerateArray().Select(l => new PyramidLevel(
                l.GetProperty("z").GetInt32(), l.GetProperty("m").GetDouble(), l.GetProperty("w").GetInt32(), l.GetProperty("h").GetInt32(),
                l.GetProperty("tiles").EnumerateArray().Select(t => t.GetString()!.Split('_')).Select(p => (int.Parse(p[0]), int.Parse(p[1]))).ToHashSet())).ToArray();
            if (levels.Length > 0)
                data.Pyramid = new Pyramid(map.GetProperty("x0").GetDouble(), map.GetProperty("y0").GetDouble(), map.GetProperty("tile").GetInt32(),
                    Path.Combine(worldDirectory, map.GetProperty("dir").GetString()!), levels);
        }
        return data;
    }

    private void LoadShape(JsonElement global)
    {
        static Gde.World.Point[] Line(JsonElement points) => [.. points.EnumerateArray().Select(p => new Gde.World.Point(p[0].GetDouble(), p[1].GetDouble()))];
        if (global.TryGetProperty("outline", out var outline))
            Outline.AddRange(outline.EnumerateArray().Select(Line));
        if (!global.TryGetProperty("edge", out var edge) || !edge.TryGetProperty("coast", out var coast)) return;
        var pieces = coast.EnumerateArray().Select(c => Line(c.GetProperty("pts")).ToList()).Where(p => p.Count > 1).ToList();
        // join end to start into chains: the longest is the mainland, the closed ones are islands
        for (var merged = true; merged;)
        {
            merged = false;
            for (var i = 0; i < pieces.Count && !merged; i++)
            for (var j = 0; j < pieces.Count; j++)
            {
                if (i == j || pieces[i][^1] != pieces[j][0]) continue;
                pieces[i].AddRange(pieces[j].Skip(1));
                pieces.RemoveAt(j);
                merged = true;
                break;
            }
        }
        static double Length(List<Gde.World.Point> line) => line.Zip(line.Skip(1), (a, b) => Math.Sqrt((a.X - b.X) * (a.X - b.X) + (a.Y - b.Y) * (a.Y - b.Y))).Sum();
        var sorted = pieces.OrderByDescending(Length).ToList();
        if (sorted.Count == 0) return;
        var chain = sorted[0][0].X >= sorted[0][^1].X ? sorted[0] : [.. Enumerable.Reverse(sorted[0])];
        Coast = [.. chain];
        var (east, west) = (chain[0], chain[^1]);
        // east to west along the coast, then on past the province along the neighbours' real shores, then far round the
        // north, so the sea ends nowhere in a straight edge
        var westward = WestOfTheProvince.ToList();
        var eastward = EastOfTheProvince.Reverse().ToList();
        Sea = [.. eastward, .. chain, .. westward, new(westward[^1].X - 250000, westward[^1].Y), new(westward[^1].X - 250000, -250000),
            new(eastward[0].X + 250000, -250000), new(eastward[0].X + 250000, eastward[0].Y)];
        Shoreline = [.. eastward, .. chain, .. westward];
        Islands.AddRange(sorted.Skip(1).Where(p => p[0] == p[^1] && Length(p) > 2000).Select(p => p.ToArray()));
    }

    // The shores next door, from the places on them in game/borderplaces.json (a kilometre or so to seaward of each),
    // turned into game metres with a fit on the places both lists know. Past the last place the line runs straight on.
    // Friesland: Peazens, Wierum, Ternaard, Holwert, on towards Harlingen.
    private static readonly Gde.World.Point[] WestOfTheProvince =
        [new(-32500, -20700), new(-37100, -20700), new(-40500, -18500), new(-44400, -16900), new(-76000, 6000), new(-95000, 20000)];

    // East Frisia: the Dollard, Pogum, Emden, Rysum, Manslagt, Greetsiel, Leybuchtpolder, Lütetsburg, Arle, Dunum.
    private static readonly Gde.World.Point[] EastOfTheProvince =
        [new(46500, -6000), new(46000, -11900), new(42300, -16800), new(30200, -18400), new(31600, -27000), new(33700, -32400),
         new(37600, -34700), new(39200, -37700), new(44500, -44300), new(54400, -45600), new(62700, -45500), new(75000, -44800), new(110000, -44800)];

    /// <summary>Land of the province: inside its border and not at sea (the islands are land).</summary>
    public bool IsProvinceLand(double x, double y) =>
        Islands.Exists(i => Inside(i, x, y)) || (Outline.Exists(o => Inside(o, x, y)) && !Inside(Sea, x, y));

    public bool IsSea(double x, double y) => Inside(Sea, x, y) && !Islands.Exists(i => Inside(i, x, y));

    private static bool Inside(Gde.World.Point[] ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
        {
            var (a, b) = (ring[i], ring[j]);
            if (a.Y > y != b.Y > y && x < (b.X - a.X) * (y - a.Y) / (b.Y - a.Y) + a.X) inside = !inside;
        }
        return inside;
    }

    /// <summary>Which names fit at this scale (screen pixels a metre): the bigger the place, the sooner.</summary>
    public static bool Labelled(SettlementKind kind, double scale) => scale < 1.6 && scale >= kind switch
    {
        SettlementKind.City => 0,
        SettlementKind.Town => 0,
        SettlementKind.Village => 0.03,
        _ => 0.12,
    };

    public Settlement? Nearest(double x, double y, double within = double.MaxValue)
    {
        Settlement? best = null;
        var bestD = within * within;
        foreach (var s in Settlements)
        {
            var d = (s.X - x) * (s.X - x) + (s.Y - y) * (s.Y - y);
            if (d < bestD) (best, bestD) = (s, d);
        }
        return best;
    }
}

/// <summary>The kilometre cells of countryside that a view reaches.</summary>
public static class MapCells
{
    public const double Widest = 100_000;

    /// <summary>An empty range for a view that was never set: at scale 0 it reaches infinitely far, and a loop over that never ends.</summary>
    public static (int I0, int I1, int J0, int J1) Around(double x, double y, double metres)
    {
        if (!double.IsFinite(x) || !double.IsFinite(y) || !(metres >= 0 && metres <= Widest)) return (0, -1, 0, -1);
        return ((int)Math.Floor((x - metres - 330) / 1000), (int)Math.Floor((x + metres - 330) / 1000),
            (int)Math.Floor((y - metres - 75) / 1000), (int)Math.Floor((y + metres - 75) / 1000));
    }
}
