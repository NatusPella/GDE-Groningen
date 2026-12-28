namespace Gde.World;

/// <summary>A road or track with absolute heights: extra vertices where the terrain asks for them.</summary>
/// <param name="Height">Height per vertex, metres, over the same datum as the terrain.</param>
/// <param name="Above">The profile alone: height above street level.</param>
/// <param name="Structure">Per segment.</param>
/// <param name="Original">Where each vertex of the source ended up.</param>
public sealed record DrapedLine(Point[] Points, float[] Height, float[] Above, int[] Structure, int[] Original);

/// <summary>
/// The one height query of a road or rail net, for the baked meshes and for the rules alike (game/js/mapdata.js terrainBase,
/// deckterrain.js). The profile of a world with relief is relative: a bridge or tunnel is measured from the straight line
/// between the terrain at its ends, anything else from the terrain at its vertices. Where the ground would still come out above
/// it, the road follows the ground.
/// </summary>
public static class RoadHeights
{
    // the ground grid of the baker (Ground.cs): quads of this size from the tile origin, split along the diagonal
    private const double Quad = BakedTileFile.CellSize / 25.0, GridX0 = 330, GridY0 = 75;
    private const double Step = 2.5, Under = 0.02, Over = 0.12, DeckDeadband = 0.05, OnGround = 0.02;
    private const int Deck = 1, Tunnel = 4;
    public const float SidewalkWidth = 1.8f;

    /// <summary>Half the width that has to stay above the ground: the carriageway and the sidewalk beside it.</summary>
    public static double Reach(double half, double builtUp, string category, double sidewalk) =>
        builtUp > 0 && category is "major" or "normal" or "minor" && ((int)sidewalk & 4) == 0 ? half + SidewalkWidth : half;

    /// <summary>The height of the ground as it is drawn: flat triangles between the corners of the grid.</summary>
    public static double Ground(Func<double, double, double> terrain, double x, double y)
    {
        double u = (x - GridX0) / Quad, v = (y - GridY0) / Quad, i = Math.Floor(u), j = Math.Floor(v);
        u -= i;
        v -= j;
        double x0 = GridX0 + i * Quad, y0 = GridY0 + j * Quad;
        double a = terrain(x0, y0), c = terrain(x0 + Quad, y0 + Quad);
        if (u >= v)
        {
            var b = terrain(x0 + Quad, y0);
            return a + (b - a) * u + (c - b) * v;
        }
        var d = terrain(x0, y0 + Quad);
        return a + (c - d) * u + (d - a) * v;
    }

    /// <param name="profile">Height above street level per vertex, or null for a road that lies on the ground.</param>
    /// <param name="structure">Per segment (roadprofile.js STRUCT), or null.</param>
    /// <param name="deck">A bridge or tunnel way.</param>
    /// <param name="half">Half the drawn width: the road is flat across, so the highest ground under it counts.</param>
    public static DrapedLine Drape(Point[] points, double[]? profile, double[]? structure, bool deck, double half, Func<double, double, double> terrain)
    {
        var n = points.Length;
        var cum = new double[n];
        var at = new double[n];
        var profiled = false;
        var relief = false;
        for (var i = 0; i < n; i++)
        {
            if (i > 0) cum[i] = cum[i - 1] + Math.Sqrt(Square(points[i].X - points[i - 1].X) + Square(points[i].Y - points[i - 1].Y));
            at[i] = terrain(points[i].X, points[i].Y);
            relief |= at[i] != 0;
            profiled |= profile is not null && Math.Abs(profile[i]) >= OnGround;
        }

        var result = new List<Point>(n) { points[0] };
        var height = new List<float>(n);
        var above = new List<float>(n);
        var kinds = new List<int>(n);
        var original = new int[n];
        var samples = new List<(double T, double Height, double Above)>();
        for (var i = 0; i < n - 1; i++)
        {
            Point a = points[i], b = points[i + 1];
            var length = cum[i + 1] - cum[i];
            var kind = structure is not null && i < structure.Length ? (int)structure[i] : 0;
            var count = Math.Max(1, (int)Math.Ceiling(length / Step));
            double sx = length > 0 ? -(b.Y - a.Y) / length * half : 0, sy = length > 0 ? (b.X - a.X) / length * half : 0;
            samples.Clear();
            for (var k = 0; k <= count; k++)
            {
                var t = (double)k / count;
                double x = a.X + (b.X - a.X) * t, y = a.Y + (b.Y - a.Y) * t;
                var rel = profile is null ? 0 : profile[i] + (profile[i + 1] - profile[i]) * t;
                var here = Ground(terrain, x, y);
                double z;
                if (deck)
                {
                    var line = at[0] + (at[n - 1] - at[0]) * (cum[n - 1] > 0 ? (cum[i] + length * t) / cum[n - 1] : 0);
                    z = line + Math.Max(0, here - line - DeckDeadband) + rel;
                }
                else z = (profiled ? at[i] + (at[i + 1] - at[i]) * t : here) + rel;
                // what lies on the ground or on a bank never goes under it; a deck spans and a cutting is dug
                if (kind != Deck && kind != Tunnel && rel > -0.3 && (relief || here != 0))
                {
                    var high = here;
                    foreach (var side in (ReadOnlySpan<double>)[-1, -0.5, 0.5, 1])
                        high = Math.Max(high, Ground(terrain, x + sx * side, y + sy * side));
                    z = Math.Max(z, high + Math.Min(rel, 0));
                }
                samples.Add((t, z, rel));
            }
            if (i == 0)
            {
                height.Add((float)samples[0].Height);
                above.Add((float)samples[0].Above);
            }
            else
            {
                // the two segments of a bend may ask for another height at their joint: the higher one holds
                height[^1] = MathF.Max(height[^1], (float)samples[0].Height);
            }
            Keep(0, count);
            void Keep(int from, int to)
            {
                var (worst, pick) = (0.0, -1);
                for (var k = from + 1; k < to; k++)
                {
                    var chord = samples[from].Height + (samples[to].Height - samples[from].Height) * (k - from) / (to - from);
                    var off = samples[k].Height - chord;
                    var weight = off > 0 ? off / Under : -off / Over;
                    if (weight > Math.Max(1, worst)) (worst, pick) = (weight, k);
                }
                if (pick >= 0)
                {
                    Keep(from, pick);
                    Keep(pick, to);
                    return;
                }
                var t = samples[to].T;
                result.Add(to == count ? b : new Point(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t));
                height.Add((float)samples[to].Height);
                above.Add((float)samples[to].Above);
                kinds.Add(kind);
            }
            original[i + 1] = result.Count - 1;
        }
        return new DrapedLine([.. result], [.. height], [.. above], [.. kinds], original);
    }

    private static double Square(double v) => v * v;
}
