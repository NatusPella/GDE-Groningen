using System.Text.Json;
using System.Text.Json.Nodes;

namespace Gde.Baker;

/// <summary>
/// The open sea as water rows per tile (seatiles.js, the sea ring of regions.js) and the sand flats of the Wadden
/// (wadplaten.js): the game covers and bares the flats with its tide. A fixed hash of the place: every player sees the same.
/// </summary>
internal sealed partial class DetailParts
{
    private sealed record Sea(double[][] Ring, List<double[][]> Islands, List<double[]> IslandBounds)
    {
        /// <summary>From the outline and the coast pieces of the province layer; null without them.</summary>
        public static Sea? From(JsonElement global)
        {
            if (!global.TryGetProperty("outline", out var outline) || outline.ValueKind != JsonValueKind.Array || outline.GetArrayLength() == 0) return null;
            if (!global.TryGetProperty("edge", out var edge) || !edge.TryGetProperty("coast", out var pieces) || pieces.GetArrayLength() == 0) return null;
            var list = pieces.EnumerateArray()
                .Select(c => c.GetProperty("pts").EnumerateArray().Select(p => new[] { p[0].GetDouble(), p[1].GetDouble() }).ToList())
                .ToList();
            static bool Same(double[] a, double[] b) => a[0] == b[0] && a[1] == b[1];
            // join the pieces end to start: the longest chain is the mainland, the closed ones are islands
            for (var merged = true; merged;)
            {
                merged = false;
                for (var i = 0; i < list.Count && !merged; i++)
                    for (var j = 0; j < list.Count; j++)
                    {
                        if (i == j || !Same(list[i][^1], list[j][0])) continue;
                        list[i] = [.. list[i], .. list[j].Skip(1)];
                        list.RemoveAt(j);
                        merged = true;
                        break;
                    }
            }
            static double Length(List<double[]> a)
            {
                double sum = 0;
                for (var i = 1; i < a.Count; i++) sum += JsMath.Hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]);
                return sum;
            }
            list = list.OrderByDescending(Length).ToList();
            var coast = list[0];
            if (coast.Count < 2) return null;
            var islands = list.Skip(1).Where(p => Same(p[0], p[^1]) && Length(p) > 2000).Select(p => p.ToArray()).ToList();
            // the coast closed round the north of the map: from the east end west along the coast, then round
            double[] a = coast[0], b = coast[^1];
            var forward = a[0] >= b[0];
            double[] east = forward ? a : b, west = forward ? b : a;
            var chain = forward ? coast : Enumerable.Reverse(coast).ToList();
            double[][] ring = [.. chain, [west[0] - 30000, west[1]], [west[0] - 30000, -80000], [east[0] + 400, -80000], [east[0] + 400, east[1]]];
            return new Sea(ring, islands, islands.Select(Bounds).ToList());
        }
    }

    private static double[] Bounds(IEnumerable<double[]> ring)
    {
        double x0 = double.PositiveInfinity, y0 = double.PositiveInfinity, x1 = double.NegativeInfinity, y1 = double.NegativeInfinity;
        foreach (var p in ring)
        {
            if (p[0] < x0) x0 = p[0];
            if (p[0] > x1) x1 = p[0];
            if (p[1] < y0) y0 = p[1];
            if (p[1] > y1) y1 = p[1];
        }
        return [x0, y0, x1, y1];
    }

    // Sutherland-Hodgman against one axis-aligned rectangle
    private static List<double[]> Clip(double[][] ring, double x0, double y0, double x1, double y1)
    {
        List<double[]> result = [.. ring];
        foreach (var (axis, limit, below) in new[] { (0, x0, false), (0, x1, true), (1, y0, false), (1, y1, true) })
        {
            var input = result;
            result = [];
            if (input.Count == 0) break;
            var previous = input[^1];
            foreach (var current in input)
            {
                bool currentIn = below ? current[axis] <= limit : current[axis] >= limit, previousIn = below ? previous[axis] <= limit : previous[axis] >= limit;
                if (currentIn != previousIn)
                {
                    var t = (limit - previous[axis]) / (current[axis] - previous[axis]);
                    var other = previous[1 - axis] + (current[1 - axis] - previous[1 - axis]) * t;
                    result.Add(axis == 0 ? [limit, other] : [other, limit]);
                }
                if (currentIn) result.Add(current);
                previous = current;
            }
        }
        return result;
    }

    private static double Area(IReadOnlyList<double[]> ring)
    {
        double a = 0;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
        return Math.Abs(a / 2);
    }

    private static bool Within(double x, double y, IReadOnlyList<double[]> ring)
    {
        var inside = false;
        for (int i = 0, j = ring.Count - 1; i < ring.Count; j = i++)
        {
            double xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
            if ((yi > y) != (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    }

    private static double Hash(int a, int b, int seed)
    {
        unchecked
        {
            var h = (uint)(a * 0x27d4eb2d) ^ (uint)(b * 0x165667b1) ^ (uint)(seed * (int)0x9e3779b1);
            h = (h ^ (h >> 15)) * 0x85ebca6b;
            h = (h ^ (h >> 13)) * 0xc2b2ae35;
            h ^= h >> 16;
            return h / 4294967296.0;
        }
    }

    private const double FlatCell = 160, FlatReach = 2600, CoastSearch = 3000;
    private const int FlatsPerTile = 70, FlatSeed = 7;

    // metres to the coast, over the mainland ring and the island rings
    private static double CoastDistance(Sea sea, double x, double y)
    {
        var best = CoastSearch;
        foreach (var ring in sea.Islands.Prepend(sea.Ring))
            for (var i = 0; i < ring.Length; i++)
            {
                double[] a = ring[i], b = ring[(i + 1) % ring.Length];
                double dx = b[0] - a[0], dy = b[1] - a[1], length = dx * dx + dy * dy;
                var t = Math.Max(0, Math.Min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (length == 0 ? 1 : length)));
                var d = JsMath.Hypot(x - a[0] - dx * t, y - a[1] - dy * t);
                if (d < best) best = d;
            }
        return best;
    }

    private void SeaTile(Sea sea, int i, int j)
    {
        double x0 = GridX0 + i * TileM, y0 = GridY0 + j * TileM, x1 = x0 + TileM, y1 = y0 + TileM;
        // tiles that touch an island are left out: the island is cut out of the sea ring only when asked
        foreach (var b in sea.IslandBounds)
            if (!(b[0] > x1 || b[2] < x0 || b[1] > y1 || b[3] < y0)) return;
        var ring = Clip(sea.Ring, x0, y0, x1, y1);
        if (ring.Count < 3 || Area(ring) < 400) return;

        var w = new BinaryWriter(_records);
        w.Write((byte)4);
        w.Write((float)SeaLevel);
        w.Write(ring.Count);
        foreach (var p in ring)
        {
            w.Write(p[0]);
            w.Write(p[1]);
        }
        _recordCount++;
        Count("seaTiles");

        var bounds = Bounds(ring);
        int ci0 = (int)Math.Floor(bounds[0] / FlatCell), ci1 = (int)Math.Floor(bounds[2] / FlatCell),
            cj0 = (int)Math.Floor(bounds[1] / FlatCell), cj1 = (int)Math.Floor(bounds[3] / FlatCell), found = 0;
        for (var ci = ci0; ci <= ci1; ci++)
            for (var cj = cj0; cj <= cj1; cj++)
            {
                double x = (ci + 0.2 + 0.6 * Hash(ci, cj, FlatSeed + 1)) * FlatCell, y = (cj + 0.2 + 0.6 * Hash(ci, cj, FlatSeed + 2)) * FlatCell;
                // the cheap tests first: the distance to the coast is not free
                var chance = Hash(ci, cj, FlatSeed + 3);
                if (x < bounds[0] || x > bounds[2] || y < bounds[1] || y > bounds[3] || chance >= 0.5 || !Within(x, y, ring)) continue;
                var d = CoastDistance(sea, x, y);
                var r = 30 + 55 * Hash(ci, cj, FlatSeed + 4);
                // many near the coast, fewer further out, none in the open sea
                var odds = !(d > 60) || d > FlatReach ? 0 : 0.5 * (1 - d / FlatReach * 0.7);
                if (chance >= odds || d < r * 0.8) continue;
                if (++found > FlatsPerTile) return;
                // height above NAP: shallow at the coast, deeper outward
                var nap = 0.45 - 1.35 * Math.Pow(Math.Min(1, Math.Max(0, d / FlatReach)), 0.7) + (Hash(ci, cj, FlatSeed + 5) - 0.5) * 0.5;
                SandFlat(x, y, r, nap);
            }
    }

    private void SandFlat(double x, double y, double r, double nap)
    {
        const int n = 10;
        var ry = r * (0.7 + 0.5 * (Math.Abs(Math.Sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1));
        // the tide of the game (getij.js): 0.55 m per metre, NAP 0 lies 0.93 m above the water of the canals
        var top = SeaLevel + Math.Max(0, 0.93 + 0.55 * nap) - 0.05;
        P Rim(int k) => new(x + Math.Cos((double)k / n * Math.PI * 2) * r, top - 0.45, y + Math.Sin((double)k / n * Math.PI * 2) * ry);
        for (var k = 0; k < n; k++) Triangle(Near, AtHeight, new(x, top, y), Rim(k + 1), Rim(k), FromHex(0xc9b78a));
        static double Cm(double v) => JsMath.Round(v * 100) / 100;
        _flats.Add(new JsonArray(Cm(x), Cm(y), Cm(r), Cm(top)));
        Count("sandFlats");
    }
}
