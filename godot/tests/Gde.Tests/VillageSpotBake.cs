using System.Globalization;
using Gde.CityLife;
using Gde.Core;
using Gde.Terrain;
using Gde.Transit;

namespace Gde.Tests;

/// <summary>
/// Places the village outings in the built world once (dorpsuitjes.js spotFor) and writes data-src/citylife/spots.json,
/// so every player has the same spots without searching for them while playing. Run with GDE_BAKE=1.
/// </summary>
public static class VillageSpotBake
{
    private const double Tile = 200;

    [Test]
    public static void Bake()
    {
        if (Environment.GetEnvironmentVariable("GDE_BAKE") != "1") throw new Skip("GDE_BAKE not set");
        var data = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../data-src/citylife"));
        var world = Check.World();
        var rail = RailData.Load(world);
        var stations = rail.Stations;
        var lines = new List<string>();
        using var villages = System.Text.Json.JsonDocument.Parse(File.ReadAllText(Path.Combine(data, "citylife.json")));
        foreach (var v in villages.RootElement.GetProperty("villages").EnumerateArray())
        {
            var name = v.GetProperty("name").GetString()!;
            var station = stations[name];
            var terrain = TerrainWorld.Open(world);
            OutingKind Kind(string role) => Enum.Parse<OutingKind>(v.GetProperty(role).GetProperty("kind").GetString()!, true);
            var reach = Kind("special") == OutingKind.Boat ? 1900 : 600;
            var (ci, cj) = TerrainWorld.TileOf(station.X, station.Y);
            for (var i = ci - (int)(reach / Tile); i <= ci + (int)(reach / Tile); i++)
            for (var j = cj - (int)(reach / Tile); j <= cj + (int)(reach / Tile); j++)
                if (terrain.Read(i, j) is { } tile) terrain.Add(tile);
            var taken = new List<WorldPos>();
            _rails = [.. rail.Pieces.SelectMany(p => p.Points.Zip(p.Points.Skip(1)))
                .Where(s => Math.Abs(s.First.X - station.X) < 2500 && Math.Abs(s.First.Y - station.Y) < 2500)
                .Select(s => (s.First.X, s.First.Y, s.Second.X, s.Second.Y))];
            Placed Put(string what, Placed? at)
            {
                Check.That(at is not null, $"no spot for {name} {what}");
                taken.Add(new WorldPos(at!.Value.X, at.Value.Y));
                return at.Value;
            }
            var special = Put("special", Spot(terrain, station.X, station.Y, Kind("special"), taken));
            var amenity = Put("amenity", Spot(terrain, station.X, station.Y, Kind("amenity"), taken));
            var egg = Put("egg", Find(terrain, station.X, station.Y, 150, 420, taken, (x, y) => Open(terrain, x, y, 1.2) && OffRails(x, y, 6) && NearBuilding(terrain, x, y, 7))
                ?? Find(terrain, station.X, station.Y, 120, 420, taken, (x, y) => Open(terrain, x, y, 1.2) && OffRails(x, y, 6)));
            var post = Put("post", Find(terrain, station.X, station.Y, 3, 30, taken, (x, y) => Open(terrain, x, y, 0.8) && OffRails(x, y, 4)));
            static string N(double d) => Math.Round(d, 2).ToString(CultureInfo.InvariantCulture);
            string Three(Placed p) => $"[{N(p.X)},{N(p.Y)},{N(p.Angle)}]";
            lines.Add($" \"{name}\": {{\"special\": {Three(special)}, \"amenity\": {Three(amenity)}, \"egg\": [{N(egg.X)},{N(egg.Y)}], \"post\": [{N(post.X)},{N(post.Y)}]}}");
        }
        File.WriteAllText(Path.Combine(data, "spots.json"), "{\n" + string.Join(",\n", lines) + "\n}\n");
    }

    private static (double Ax, double Ay, double Bx, double By)[] _rails = [];

    // the terrain knows nothing of the tracks
    private static bool OffRails(double x, double y, double margin)
    {
        foreach (var (ax, ay, bx, by) in _rails)
        {
            double dx = bx - ax, dy = by - ay, length = dx * dx + dy * dy;
            var t = length > 0 ? Math.Clamp(((x - ax) * dx + (y - ay) * dy) / length, 0, 1) : 0;
            double px = ax + dx * t - x, py = ay + dy * t - y;
            if (px * px + py * py < margin * margin) return false;
        }
        return true;
    }

    private static bool Ground(TerrainWorld t, double x, double y) =>
        !t.InBuilding(x, y) && !t.IsWater(x, y) && t.CanStand(x, y, t.GroundHeight(x, y));

    // no building, water or road within r
    private static bool Open(TerrainWorld t, double x, double y, double r)
    {
        if (!Ground(t, x, y) || t.KindAt(x, y) == GroundKind.Asphalt) return false;
        for (var k = 0; k < 8; k++)
        {
            double px = x + Math.Cos(k * Math.PI / 4) * r, py = y + Math.Sin(k * Math.PI / 4) * r;
            if (!Ground(t, px, py) || t.KindAt(px, py) == GroundKind.Asphalt) return false;
        }
        return true;
    }

    private static bool NearBuilding(TerrainWorld t, double x, double y, double r)
    {
        for (var k = 0; k < 8; k++)
            if (t.InBuilding(x + Math.Cos(k * Math.PI / 4) * r, y + Math.Sin(k * Math.PI / 4) * r)) return true;
        return false;
    }

    private static Placed? Find(TerrainWorld t, double x, double y, double rMin, double rMax, List<WorldPos> taken, Func<double, double, bool> fits, double step = 3)
    {
        for (var r = rMin; r <= rMax; r += step)
        {
            var n = Math.Max(12, (int)(Math.PI * 2 * r / step));
            for (var k = 0; k < n; k++)
            {
                var a = k * Math.PI * 2 / n + 0.6;
                double px = x + Math.Cos(a) * r, py = y + Math.Sin(a) * r;
                if (taken.All(q => (q.X - px) * (q.X - px) + (q.Y - py) * (q.Y - py) > 12 * 12) && fits(px, py))
                    return new Placed(px, py, Math.Atan2(y - py, x - px));
            }
        }
        return null;
    }

    private static Placed? Spot(TerrainWorld t, double x, double y, OutingKind kind, List<WorldPos> taken)
    {
        if (kind == OutingKind.Boat) return Shore(t, x, y, taken);
        var (rMin, rMax, r) = kind switch
        {
            OutingKind.Tennis => (45d, 260d, 8d), OutingKind.Mill => (60, 280, 6.5), OutingKind.Tower => (45, 260, 5),
            OutingKind.Mound => (50, 260, 3.5), OutingKind.Bell => (35, 220, 3), OutingKind.Bikes => (10, 60, 2.6), _ => (16, 110, 3.4),
        };
        var use = CityLifeData.UseOffset(kind);
        // the use spot, a step from the prop, has to be free as well
        return Find(t, x, y, rMin, rMax, taken, (px, py) =>
        {
            var at = new Placed(px, py, Math.Atan2(y - py, x - px)).At(use.X, use.Y);
            return Open(t, px, py, r) && OffRails(px, py, r + 6) && Ground(t, at.X, at.Y);
        });
    }

    // a bank with room to stand and a few metres of water in front of the jetty
    private static Placed? Shore(TerrainWorld t, double x, double y, List<WorldPos> taken)
    {
        bool Wide(double px, double py) => t.IsWater(px, py) && t.IsWater(px + 4, py) && t.IsWater(px - 4, py) && t.IsWater(px, py + 4) && t.IsWater(px, py - 4);
        for (var r = 20d; r <= 1700; r += 8)
        {
            var n = (int)(Math.PI * 2 * r / 8);
            for (var k = 0; k < n; k++)
            {
                double a = k * Math.PI * 2 / n, wx = x + Math.Cos(a) * r, wy = y + Math.Sin(a) * r;
                if (!Wide(wx, wy)) continue;
                var found = Find(t, wx, wy, 6, 34, taken, (px, py) =>
                {
                    var look = Math.Atan2(wy - py, wx - px);
                    var jetty = new Placed(px, py, look);
                    var use = jetty.At(-1.4, 0);
                    return Open(t, px, py, 1.5) && OffRails(px, py, 8) && Ground(t, use.X, use.Y) && Enumerable.Range(1, 40).Any(d => { var p = jetty.At(d, 0); return t.IsWater(p.X, p.Y); });
                }, 1.5);
                if (found is { } f)
                {
                    var look = Math.Atan2(wy - f.Y, wx - f.X);
                    var dry = 0d;
                    while (dry < 34 && !t.IsWater(f.X + Math.Cos(look) * (dry + 1), f.Y + Math.Sin(look) * (dry + 1))) dry++;
                    // move up to the water's edge when that ground is free
                    var forward = Math.Max(0, dry - 2);
                    double ex = f.X + Math.Cos(look) * forward, ey = f.Y + Math.Sin(look) * forward;
                    return Open(t, ex, ey, 1.2) ? new Placed(ex, ey, look) : new Placed(f.X, f.Y, look);
                }
            }
        }
        return null;
    }
}
