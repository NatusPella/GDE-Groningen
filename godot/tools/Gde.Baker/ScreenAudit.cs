using Gde.World;

namespace Gde.Baker;

/// <summary>
/// Do the baked tiles hold the noise screens? Every screen of the BGT is followed in steps and so is every stretch of
/// ring-observed.json; a step counts when a piece of screen stands there. Run "Gde.Baker screen-audit [world] [baked]";
/// only tiles that were baked are judged.
/// </summary>
internal static class ScreenAudit
{
    private const double Step = 5, Near = 5, Wide = 60, Needed = 0.85;

    public static int Run(string world, string baked)
    {
        var walls = new Dictionary<(long, long), List<Point>>();
        var tiles = new HashSet<(int, int)>();
        foreach (var tile in new Source(world).Tiles)
        {
            var path = Path.Combine(baked, tile.Key + ".gtl");
            if (!File.Exists(path)) continue;
            tiles.Add((tile.I, tile.J));
            foreach (var cell in BakedTileFile.Read(path))
                if (cell.Instances.TryGetValue(InstanceKind.NoiseWall, out var items))
                    foreach (var item in items)
                    {
                        var p = new Point(330 + 1000.0 * tile.I + item.X, 75 + 1000.0 * tile.J + item.Z);
                        var key = ((long)Math.Floor(p.X / Wide), (long)Math.Floor(p.Y / Wide));
                        if (!walls.TryGetValue(key, out var list)) walls[key] = list = [];
                        list.Add(p);
                    }
        }
        bool Inside(Point p) => tiles.Contains(((int)Math.Floor((p.X - 330) / 1000), (int)Math.Floor((p.Y - 75) / 1000)));
        bool Held(Point p, double reach)
        {
            long cx = (long)Math.Floor(p.X / Wide), cy = (long)Math.Floor(p.Y / Wide);
            for (var x = cx - 1; x <= cx + 1; x++)
                for (var y = cy - 1; y <= cy + 1; y++)
                    if (walls.TryGetValue((x, y), out var list) && list.Exists(w => (w.X - p.X) * (w.X - p.X) + (w.Y - p.Y) * (w.Y - p.Y) <= reach * reach))
                        return true;
            return false;
        }
        var side = Roadside.Shipped;
        var (mapped, held) = Follow(side.Screens.SelectMany(line => line.Zip(line.Skip(1))), Near);
        var (seen, standing) = Follow(side.Stretches.Select(s => (s.From, s.To)), Wide);
        (int, int) Follow(IEnumerable<(Point, Point)> segments, double reach)
        {
            int total = 0, found = 0;
            foreach (var (a, b) in segments)
            {
                var length = Math.Sqrt((b.X - a.X) * (b.X - a.X) + (b.Y - a.Y) * (b.Y - a.Y));
                var count = (int)Math.Ceiling(length / Step);
                for (var i = 0; i < count; i++)
                {
                    var t = (i + 0.5) / count;
                    var p = new Point(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t);
                    if (!Inside(p)) continue;
                    total++;
                    if (Held(p, reach)) found++;
                }
            }
            return (total, found);
        }
        foreach (var s in side.Stretches)
        {
            var (total, found) = Follow([(s.From, s.To)], Wide);
            if (total > 0) Console.WriteLine($"  stretch ({s.From.X:0}, {s.From.Y:0}) {s.Side} {s.Type}: {(double)found / total:P0}");
        }
        double Share(int found, int total) => total > 0 ? (double)found / total : 1;
        Console.WriteLine($"screen-audit: {tiles.Count} tiles; BGT screens {Share(held, mapped):P1} of {mapped * Step / 1000:0.0} km; " +
            $"observed stretches {Share(standing, seen):P1} of {seen * Step / 1000:0.0} km");
        return Share(held, mapped) >= Needed && Share(standing, seen) >= Needed ? 0 : 1;
    }
}
