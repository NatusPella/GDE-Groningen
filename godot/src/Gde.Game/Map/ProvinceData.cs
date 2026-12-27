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

/// <summary>Places, stations and the base map of the whole province, from index-provincie.json.</summary>
public sealed class ProvinceData
{
    /// <summary>Towns this close to the middle of the city are part of the city, not a destination (fasttravel.js).</summary>
    private const double CityX = 214, CityY = 10, CityRadius = 3000;

    public List<Settlement> Settlements { get; } = [];
    public Dictionary<string, Destination> Destinations { get; } = [];
    public Pyramid? Pyramid { get; private set; }

    /// <summary>Empty when the world has no province layer.</summary>
    public static ProvinceData Load(string worldDirectory)
    {
        var data = new ProvinceData();
        var path = Path.Combine(worldDirectory, "index-provincie.json");
        if (!File.Exists(path)) return data;
        using var index = JsonDocument.Parse(File.ReadAllText(path));
        var global = index.RootElement.GetProperty("global");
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
