using Gde.Terrain;
using Gde.World;

namespace Gde.Tests;

public static class BoatRouteTests
{
    private static string Game()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Gde.World.SharedData.File(root.FullName, "vaarnet_fixes.json"))) root = root.Parent;
        return root is null ? throw new Skip("no vaarnet_fixes.json") : Gde.World.SharedData.Folder(root.FullName);
    }

    [Test]
    public static void TheHolesOfTheMapAreWater()
    {
        var patches = WaterFixes.Read(Path.Combine(Game(), "vaarnet_fixes.json"));
        var world = new TerrainWorld();
        world.AddWaterFixes(patches);
        // the Eemskanaal begins 0.9 km from the harbour: a link, not a row of the map
        Check.That(world.Floatable(2898, -680), "the link of the Eemskanaal is dry");
        Check.That(Math.Abs(world.WaterLevel(2898, -680) - WaterFixes.Level) < 1e-6, "level of the patch");
        Check.That(!world.Floatable(100000, 100000), "water everywhere");
    }

    /// <summary>
    /// Over the built world of GDE_BAKED: where the way of the net touches land, a boat can still sail round it
    /// (#232 #343 #349 #512).
    /// </summary>
    [Test]
    public static void ABoatGetsFromTheCityToTheSea()
    {
        var directory = Environment.GetEnvironmentVariable("GDE_BAKED") is { Length: > 0 } dir ? dir : throw new Skip("GDE_BAKED not set");
        var game = Game();
        var net = VaarNet.Load(Path.Combine(game, "vaarnet.json"));
        var terrain = TerrainWorld.Open(directory);
        terrain.AddWaterFixes(WaterFixes.Read(Path.Combine(game, "vaarnet_fixes.json")));
        var blocked = new List<string>();
        foreach (var (name, to) in new[] { ("Zoutkamp", new Point(-17862, -12747)), ("Lauwersoog", new Point(-23969, -20329)) })
        {
            var way = net.Route(new Point(48, -302), to, BoatShape.Of("sloep"))!;
            Point? wet = null;
            var dry = false;
            for (var i = 1; i < way.Points.Count; i++)
            {
                Point a = way.Points[i - 1], b = way.Points[i];
                var length = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
                for (var d = 0.0; d < length; d += 2)
                {
                    var p = new Point(a.X + (b.X - a.X) * d / length, a.Y + (b.Y - a.Y) * d / length);
                    if (!terrain.Floatable(p.X, p.Y))
                    {
                        dry = true;
                        continue;
                    }
                    if (dry && wet is { } from && !Joined(terrain, from, p)) blocked.Add($"{name}: ({from.X:0},{from.Y:0}) to ({p.X:0},{p.Y:0})");
                    (wet, dry) = (p, false);
                }
            }
        }
        Check.That(blocked.Count == 0, "no way over the water: " + string.Join("; ", blocked));
    }

    // over the water from the one to the other, no farther than 60 m off the straight line
    private static bool Joined(TerrainWorld terrain, Point from, Point to)
    {
        const double step = 2, reach = 60;
        double x0 = Math.Min(from.X, to.X) - reach, y0 = Math.Min(from.Y, to.Y) - reach;
        int w = (int)((Math.Max(from.X, to.X) + reach - x0) / step) + 1, h = (int)((Math.Max(from.Y, to.Y) + reach - y0) / step) + 1;
        var seen = new bool[w, h];
        var todo = new Stack<(int, int)>();
        // the sample itself lies on a bank now and then: start from the cells round it
        for (var i = -3; i <= 3; i++)
        for (var j = -3; j <= 3; j++)
            todo.Push(((int)((from.X - x0) / step) + i, (int)((from.Y - y0) / step) + j));
        while (todo.TryPop(out var at))
        {
            var (x, y) = at;
            if (x < 0 || y < 0 || x >= w || y >= h || seen[x, y]) continue;
            seen[x, y] = true;
            double px = x0 + x * step, py = y0 + y * step;
            // room for a hull, not a crack of a metre
            if (!terrain.Floatable(px, py) || !terrain.Floatable(px - 1.5, py) || !terrain.Floatable(px + 1.5, py)
                || !terrain.Floatable(px, py - 1.5) || !terrain.Floatable(px, py + 1.5)) continue;
            if (Math.Abs(px - to.X) <= 4 * step && Math.Abs(py - to.Y) <= 4 * step) return true;
            todo.Push((x + 1, y));
            todo.Push((x - 1, y));
            todo.Push((x, y + 1));
            todo.Push((x, y - 1));
        }
        return false;
    }
}
