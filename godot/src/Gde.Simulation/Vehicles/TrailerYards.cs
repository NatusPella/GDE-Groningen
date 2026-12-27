using Gde.World;

namespace Gde.Vehicles;

/// <summary>
/// Loose trailers with their back against a hall (game/js/opleggerplekken.js). Fixed per building, so the same for
/// everyone. Runs with the parking places, off the game thread.
/// </summary>
public static class TrailerYards
{
    private const double Length = 11.9, Width = 2.5, Clear = 0.6, Apart = 5.1, Wall = 12, RoadHalf = 4;
    private const int PerHall = 2;
    private static readonly string[] Halls = ["industrial", "warehouse", "factory", "manufacture", "storage"];
    private static readonly string[] Trailers = ["oplegger", "koeloplegger", "zeiloplegger", "tankoplegger", "dieplader", "dieplader"];

    public static void Add(IReadOnlyList<TileContent> tiles, List<Bay> into)
    {
        foreach (var tile in tiles)
        {
            if (tile.BuildingTypes is not { } types) continue;
            var boxes = new (double X0, double Y0, double X1, double Y1)[tile.Buildings.Length];
            for (var i = 0; i < boxes.Length; i++)
            {
                var box = (double.MaxValue, double.MaxValue, double.MinValue, double.MinValue);
                foreach (var p in tile.Buildings[i])
                    box = (Math.Min(box.Item1, p.X), Math.Min(box.Item2, p.Y), Math.Max(box.Item3, p.X), Math.Max(box.Item4, p.Y));
                boxes[i] = box;
            }
            for (var i = 0; i < types.Length; i++)
                if (Array.IndexOf(Halls, types[i]) >= 0) Hall(tile, i, boxes, into);
        }
    }

    private static void Hall(TileContent tile, int hall, (double X0, double Y0, double X1, double Y1)[] boxes, List<Bay> into)
    {
        var ring = tile.Buildings[hall];
        if (ring.Length < 3) return;
        var seed = Mix((ulong)(long)Math.Round(ring[0].X * 10) * 2654435761u + (ulong)(long)Math.Round(ring[0].Y * 10));
        if ((seed & 1) == 0) return;
        // only the longest wall, and only one of at least twelve metres
        var (from, to, longest) = (default(Point), default(Point), Wall);
        for (var i = 0; i < ring.Length; i++)
        {
            var (p, q) = (ring[i], ring[(i + 1) % ring.Length]);
            var l = Math.Sqrt((q.X - p.X) * (q.X - p.X) + (q.Y - p.Y) * (q.Y - p.Y));
            if (l > longest) (from, to, longest) = (p, q, l);
        }
        if (longest <= Wall) return;
        double tx = (to.X - from.X) / longest, ty = (to.Y - from.Y) / longest, nx = -ty, ny = tx;
        if (Inside(ring, (from.X + to.X) / 2 + nx, (from.Y + to.Y) / 2 + ny)) (nx, ny) = (-nx, -ny);
        var placed = 0;
        var k = 0;
        for (var t = 2.5; t <= longest - 2.5 && placed < PerHall; k++, t += Apart)
        {
            var h = Mix(seed + (ulong)k * 0x9e3779b97f4a7c15ul);
            if (h % 100 > 55) continue;
            double x = from.X + tx * t + nx * (Clear + Length / 2), y = from.Y + ty * t + ny * (Clear + Length / 2);
            if (!Free(tile, boxes, x, y, nx, ny)) continue;
            var model = Trailers[(h >> 8) % (ulong)Trailers.Length];
            into.Add(new Bay((long)(h & long.MaxValue) | 1, x, y, Math.Atan2(ny, nx), model, 1 + (int)((h >> 20) % (ulong)TrafficLooks.Paints.Length)));
            placed++;
        }
    }

    private static bool Free(TileContent tile, (double X0, double Y0, double X1, double Y1)[] boxes, double x, double y, double dx, double dy)
    {
        for (var u = -Length / 2; u <= Length / 2 + 0.01; u += Length / 6)
            for (var side = -1; side <= 1; side++)
            {
                var v = side * (Width / 2 + 0.3);
                double px = x + dx * u - dy * v, py = y + dy * u + dx * v;
                for (var b = 0; b < boxes.Length; b++)
                    if (px >= boxes[b].X0 && px <= boxes[b].X1 && py >= boxes[b].Y0 && py <= boxes[b].Y1 && Inside(tile.Buildings[b], px, py)) return false;
                foreach (var road in tile.Roads)
                {
                    double ex = road.B.X - road.A.X, ey = road.B.Y - road.A.Y, l2 = ex * ex + ey * ey;
                    var s = l2 > 0 ? Math.Clamp(((px - road.A.X) * ex + (py - road.A.Y) * ey) / l2, 0, 1) : 0;
                    double ox = px - road.A.X - ex * s, oy = py - road.A.Y - ey * s;
                    if (ox * ox + oy * oy < RoadHalf * RoadHalf) return false;
                }
            }
        return true;
    }

    private static bool Inside(Point[] ring, double x, double y)
    {
        var inside = false;
        for (int i = 0, j = ring.Length - 1; i < ring.Length; j = i++)
            if (ring[i].Y > y != ring[j].Y > y && x < (ring[j].X - ring[i].X) * (y - ring[i].Y) / (ring[j].Y - ring[i].Y) + ring[i].X) inside = !inside;
        return inside;
    }

    private static ulong Mix(ulong h)
    {
        unchecked
        {
            h ^= h >> 33;
            h *= 0xff51afd7ed558ccdul;
            return h ^ (h >> 33);
        }
    }
}
