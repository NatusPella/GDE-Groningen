namespace Gde.World;

/// <summary>
/// Steps in the terrain on a tile edge (#1855, the Europaweg): the built world flattens its relief per layer, so one tile can
/// end metres above its neighbour. The lower side is raised to meet the higher edge and falls away from it with a gentle grade.
/// </summary>
public static class TerrainSeams
{
    /// <summary>A difference between the two cells on either side of an edge above this is a step, not a slope.</summary>
    public const double Step = 1.0;
    /// <summary>The slope of the ramp, the same as the relief mask of the world build uses.</summary>
    public const double Grade = 0.05;

    /// <summary>Raises the rasters in place and returns the tiles that changed. Keys are tile indices (i, j).</summary>
    public static HashSet<(int I, int J)> Level(IReadOnlyDictionary<(int I, int J), TerrainRaster> rasters)
    {
        // all sources from the untouched values, so the result does not depend on the order of the tiles
        var sources = new Dictionary<(int, int), List<(double X, double Y, double H)>>();
        void Source((int, int) tile, double x, double y, double h)
        {
            if (!sources.TryGetValue(tile, out var list)) sources[tile] = list = [];
            list.Add((x, y, h));
        }
        foreach (var (key, a) in rasters)
        {
            if (rasters.TryGetValue((key.I + 1, key.J), out var east))
                for (var j = 0; j < a.Height; j++)
                {
                    var y = a.Y0 + (j + 0.5) * a.Cell;
                    var x = a.X0 + a.Width * a.Cell;
                    Compare(key, (key.I + 1, key.J), a, east, x - a.Cell / 2, y, east.X0 + east.Cell / 2, y, x, y);
                }
            if (rasters.TryGetValue((key.I, key.J + 1), out var next))
                for (var i = 0; i < a.Width; i++)
                {
                    var x = a.X0 + (i + 0.5) * a.Cell;
                    var y = a.Y0 + a.Height * a.Cell;
                    Compare(key, (key.I, key.J + 1), a, next, x, y - a.Cell / 2, x, next.Y0 + next.Cell / 2, x, y);
                }
        }
        void Compare((int, int) keyA, (int, int) keyB, TerrainRaster a, TerrainRaster b, double ax, double ay, double bx, double by, double x, double y)
        {
            if (Value(a, ax, ay) is not { } za || Value(b, bx, by) is not { } zb) return;
            if (zb - za > Step) Source(keyA, x, y, zb);
            else if (za - zb > Step) Source(keyB, x, y, za);
        }

        var changed = new HashSet<(int I, int J)>();
        foreach (var (key, list) in sources)
        {
            var r = rasters[key];
            foreach (var (x, y, h) in list)
            {
                var reach = h / Grade;
                int i0 = Math.Max(0, (int)((x - reach - r.X0) / r.Cell)), i1 = Math.Min(r.Width - 1, (int)((x + reach - r.X0) / r.Cell));
                int j0 = Math.Max(0, (int)((y - reach - r.Y0) / r.Cell)), j1 = Math.Min(r.Height - 1, (int)((y + reach - r.Y0) / r.Cell));
                for (var j = j0; j <= j1; j++)
                for (var i = i0; i <= i1; i++)
                {
                    var at = j * r.Width + i;
                    if (float.IsNaN(r.Values[at])) continue;
                    double dx = r.X0 + (i + 0.5) * r.Cell - x, dy = r.Y0 + (j + 0.5) * r.Cell - y;
                    // the cell on the edge itself takes the full height of the neighbour
                    var target = h - Grade * Math.Max(0, Math.Sqrt(dx * dx + dy * dy) - r.Cell);
                    if (target <= r.Values[at] + 0.01) continue;
                    r.Values[at] = (float)target;
                    changed.Add(key);
                }
            }
        }
        return changed;
    }

    private static double? Value(TerrainRaster r, double x, double y)
    {
        int i = (int)Math.Floor((x - r.X0) / r.Cell), j = (int)Math.Floor((y - r.Y0) / r.Cell);
        if (i < 0 || j < 0 || i >= r.Width || j >= r.Height) return null;
        var v = r.Values[j * r.Width + i];
        return float.IsNaN(v) ? null : v;
    }
}
