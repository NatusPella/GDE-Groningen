using System.Globalization;
using System.Text.Json;
using Gde.World;

namespace Gde.Baker;

/// <summary>
/// `Gde.Baker place-spots &lt;baked world&gt; &lt;places data dir&gt;`: writes safehouse_doors.json and terraces.json.
/// The content only holds the middle of an area, which in the Ommeland is often a meadow. The JavaScript game then picks a home nearby (safehuisplek.js, #458);
/// this does the same once: the nearest dwelling with a door side along a road. Areas without one keep their middle.
/// The middle of a place name is that of all its land, often a kilometre from the village of that name; there the search
/// starts at the village itself (#1973).
/// An eating place likewise holds only its own point, often inside the building: its terrace gets a free spot in front
/// of a wall (cityprops.js findTerraceSpot).
/// </summary>
internal static class PlaceSpots
{
    private static readonly HashSet<string> Homes = ["house", "apartments", "residential", "dormitory", "bungalow", "terrace", "semidetached_house", "detached", "yes"];
    private const double Reach = 1500, Smallest = 4.5, Largest = 34, Step = 0.8, RoadWithin = 30;

    private sealed record Building(Point[] Ring, double X, double Y, bool Home);
    private sealed record Way(Point[] Line, double Half);
    private sealed record Loaded(List<Building> Buildings, List<Way> Roads);

    public static int Run(string world, string places)
    {
        var source = new Source(world);
        var cache = new Dictionary<(int, int), Loaded>();
        var tiles = source.Tiles.ToDictionary(t => (t.I, t.J));
        using var json = JsonDocument.Parse(File.ReadAllText(Path.Combine(places, "safehouses.json")));
        var villages = Villages(world, places);
        var lines = new List<string>();
        int moved = 0, kept = 0, far = 0;
        foreach (var house in json.RootElement.GetProperty("safehouses").EnumerateArray())
        {
            var id = house.GetProperty("id").GetString()!;
            double x = house.GetProperty("x").GetDouble(), y = house.GetProperty("y").GetDouble();
            if (villages.TryGetValue(house.GetProperty("area").GetString()!, out var village)) (x, y) = village;
            var near = Around(x, y).ToList();
            var roads = near.SelectMany(t => t.Roads).ToList();
            var buildings = near.SelectMany(t => t.Buildings).ToList();
            var door = buildings.Where(b => b.Home && Sq(b.X - x, b.Y - y) < Reach * Reach)
                .OrderBy(b => Sq(b.X - x, b.Y - y)).Select(b => Door(b, buildings, roads)).FirstOrDefault(d => d is not null);
            if (door is not var (dx, dy))
            {
                kept++;
                continue;
            }
            moved++;
            if (Sq(dx - x, dy - y) > 40 * 40) far++;
            lines.Add(string.Create(CultureInfo.InvariantCulture, $"\"{id}\": [{dx:0.#}, {dy:0.#}]"));
        }
        File.WriteAllText(Path.Combine(places, "safehouse_doors.json"), "{\n" + string.Join(",\n", lines) + "\n}\n");
        Console.WriteLine($"safehouse doors: {moved} placed ({far} more than 40 m from the middle of their area), {kept} keep the middle");

        using var points = JsonDocument.Parse(File.ReadAllText(Path.Combine(places, "points.json")));
        var terraces = new List<string>();
        var none = 0;
        var at = 0;
        foreach (var point in points.RootElement.GetProperty("points").EnumerateArray())
        {
            if (point[0].GetString() != "eatery") continue;
            var index = at++;
            double x = point[3].GetDouble(), y = point[4].GetDouble();
            var near = Around(x, y, 20).ToList();
            var spot = Terrace(x, y, near.SelectMany(t => t.Buildings).Where(b => Sq(b.X - x, b.Y - y) < 80 * 80).ToList(), near.SelectMany(t => t.Roads).ToList());
            if (spot is not var (tx, ty, angle))
            {
                none++;
                continue;
            }
            terraces.Add(string.Create(CultureInfo.InvariantCulture, $"[{index}, {tx:0.#}, {ty:0.#}, {angle:0.###}]"));
        }
        File.WriteAllText(Path.Combine(places, "terraces.json"), "[\n" + string.Join(",\n", terraces) + "\n]\n");
        Console.WriteLine($"terraces: {terraces.Count} of {at} eating places, {none} without room");
        return 0;

        IEnumerable<Loaded> Around(double x, double y, double reach = Reach)
        {
            int i0 = (int)Math.Floor((x - reach - 330) / 1000), i1 = (int)Math.Floor((x + reach - 330) / 1000);
            int j0 = (int)Math.Floor((y - reach - 75) / 1000), j1 = (int)Math.Floor((y + reach - 75) / 1000);
            for (var i = i0; i <= i1; i++)
            for (var j = j0; j <= j1; j++)
            {
                if (!tiles.TryGetValue((i, j), out var info)) continue;
                if (!cache.TryGetValue((i, j), out var loaded)) cache[(i, j)] = loaded = Load(source.Read(info, out _));
                yield return loaded;
            }
        }
    }

    /// <summary>For every area with a village of its own name: where that village is.</summary>
    private static Dictionary<string, (double X, double Y)> Villages(string world, string places)
    {
        using var areas = JsonDocument.Parse(File.ReadAllText(Path.Combine(places, "areas.json")));
        using var index = JsonDocument.Parse(File.ReadAllText(Path.Combine(world, "index.json")));
        using var text = JsonDocument.Parse(File.ReadAllText(Path.Combine(places, "..", "..", "text", "places.nl.json")));
        var found = new Dictionary<string, (double X, double Y)>();
        if (!index.RootElement.GetProperty("global").TryGetProperty("places", out var list)) return found;
        var named = list.EnumerateArray().Where(p => p.GetProperty("kind").GetString() is "town" or "village" or "hamlet")
            .ToLookup(p => p.GetProperty("name").GetString()!, p => (X: p.GetProperty("x").GetDouble(), Y: p.GetProperty("y").GetDouble()));
        foreach (var area in areas.RootElement.GetProperty("areas").EnumerateArray())
        {
            var number = area.GetProperty("name").GetInt32();
            if (number < 0 || !text.RootElement.TryGetProperty("places.name." + number, out var name)) continue;
            double x = area.GetProperty("x").GetDouble(), y = area.GetProperty("y").GetDouble();
            var close = named[name.GetString()!].Where(v => Sq(v.X - x, v.Y - y) < Reach * Reach * 4).OrderBy(v => Sq(v.X - x, v.Y - y)).ToList();
            if (close.Count > 0) found[area.GetProperty("id").GetString()!] = close[0];
        }
        return found;
    }

    /// <summary>Where the wall behind the terrace is, and the way it looks: two chairs stand 1.9 m out from it.</summary>
    private static (double X, double Y, double Angle)? Terrace(double x, double y, List<Building> near, List<Way> roads)
    {
        bool Built(double px, double py) => near.Any(o => Inside(o.Ring, px, py));
        foreach (var reach in (ReadOnlySpan<double>)[2.2, 3.2, 4.2, 5.5, 7, 9, 12])
            for (var turn = 0; turn < 16; turn++)
            {
                var angle = turn * Math.Tau / 16;
                double dx = Math.Cos(angle), dy = Math.Sin(angle), px = x + dx * reach, py = y + dy * reach;
                // room for the table and both chairs, with the wall close behind
                if (Built(px, py) || Built(px + 1.3, py) || Built(px - 1.3, py) || Built(px, py + 1.3) || Built(px, py - 1.3)
                    || RoadGap(roads, px, py).OnRoad || !Built(px - dx * 3.5, py - dy * 3.5)) continue;
                return (px - dx * 1.9, py - dy * 1.9, angle);
            }
        return null;
    }

    private static Loaded Load(Dictionary<int, Table> tables)
    {
        var loaded = new Loaded([], []);
        if (tables.TryGetValue(Gdt.Buildings, out var b))
            for (var row = 0; row < b.Rows; row++)
            {
                var ring = b.Points("pts", row);
                if (ring.Length < 3) continue;
                double x0 = ring.Min(p => p.X), x1 = ring.Max(p => p.X), y0 = ring.Min(p => p.Y), y1 = ring.Max(p => p.Y);
                var home = Homes.Contains(b.Text("type", row)) && b.Text("landmark", row).Length == 0
                    && x1 - x0 >= Smallest && y1 - y0 >= Smallest && x1 - x0 <= Largest && y1 - y0 <= Largest;
                loaded.Buildings.Add(new Building(ring, (x0 + x1) / 2, (y0 + y1) / 2, home));
            }
        if (tables.TryGetValue(Gdt.Roads, out var r))
            for (var row = 0; row < r.Rows; row++)
                if (r.Text("cat", row) is "major" or "normal" or "minor")
                    loaded.Roads.Add(new Way(r.Points("pts", row), r.Number("width", row, 5) / 2));
        return loaded;
    }

    /// <summary>The spot in front of the wall that looks at the closest road, outside every building and off the carriageway.</summary>
    private static (double X, double Y)? Door(Building b, List<Building> all, List<Way> roads)
    {
        (double X, double Y)? best = null;
        var closest = RoadWithin;
        for (var i = 0; i < b.Ring.Length; i++)
        {
            Point a = b.Ring[i], c = b.Ring[(i + 1) % b.Ring.Length];
            double ex = c.X - a.X, ey = c.Y - a.Y, length = Math.Sqrt(Sq(ex, ey));
            if (length < 2) continue;
            double nx = ey / length, ny = -ex / length, mx = (a.X + c.X) / 2, my = (a.Y + c.Y) / 2;
            if (Inside(b.Ring, mx + nx * Step, my + ny * Step)) (nx, ny) = (-nx, -ny);
            double x = mx + nx * Step, y = my + ny * Step;
            if (all.Any(o => Math.Abs(o.X - x) < Largest && Math.Abs(o.Y - y) < Largest && Inside(o.Ring, x, y))) continue;
            var (gap, onRoad) = RoadGap(roads, x, y);
            if (!onRoad && gap < closest) (closest, best) = (gap, (x, y));
        }
        return best;
    }

    private static (double Gap, bool OnRoad) RoadGap(List<Way> roads, double x, double y)
    {
        var gap = double.MaxValue;
        foreach (var road in roads)
            for (var i = 0; i + 1 < road.Line.Length; i++)
            {
                Point a = road.Line[i], b = road.Line[i + 1];
                double dx = b.X - a.X, dy = b.Y - a.Y, l2 = Sq(dx, dy);
                var t = l2 > 0 ? Math.Clamp(((x - a.X) * dx + (y - a.Y) * dy) / l2, 0, 1) : 0;
                var d = Math.Sqrt(Sq(x - a.X - dx * t, y - a.Y - dy * t));
                if (d < road.Half + 0.4) return (d, true);
                gap = Math.Min(gap, d);
            }
        return (gap, false);
    }

    private static double Sq(double x, double y) => x * x + y * y;

    private static bool Inside(Point[] ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
            if ((ring[i].Y > y) != (ring[j].Y > y) && x < (ring[j].X - ring[i].X) * (y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X)
                inside = !inside;
        return inside;
    }
}
