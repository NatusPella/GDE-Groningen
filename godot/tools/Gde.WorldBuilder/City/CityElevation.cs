using Gde.WorldBuilder.Derive;

namespace Gde.WorldBuilder.City;

/// <summary>
/// As much of game/js/elevation.js as the city pack asks: whether a point lies on a raised or sunken road or track, its
/// embankment or its cutting (offLevelAt, for the trees). Walls, cuts and platforms are built by the game at load.
/// </summary>
internal sealed class CityElevation
{
    private const double EmbSlope = 0.6, WallT = 0.45, Raised = 0.3, Piece = 2, Shoulder = 1.8;
    private const double RailStep = 4, RailBedHalf = 2.1, RailDeckHalf = 2.5, RailDeckZ = 2.55, RailSlope = 1 / 1.3;

    private sealed class Segment
    {
        public double Ax, Ay, Bx, By, Za, Zb, Len, Ux, Uy, Hs, Slope = EmbSlope;
        public bool Deck, Covered, Rail;
        public List<(bool Over, bool Left, bool Right)>? Pieces;
    }

    private sealed class Flat { public double Ax, Ay, Bx, By, Hs; }

    private readonly SpatialGrid<Segment> grid = new(32);
    private readonly SpatialGrid<Flat> flats = new(16);
    private readonly HashSet<Segment> classified = [];
    private bool any;

    /// <summary>surfaceHalfWidth: the carriageway with its verge or pavement.</summary>
    public static double SurfaceHalfWidth(Row r) => Width(r) / 2 + (r.Str("cat") is "major" or "normal" or "minor" ? Shoulder : 0.3);

    public static double Width(Row r) => r.N("width") ?? double.NaN;

    private static double[]? Profile(Row r) => r.Get("z") as double[];

    /// <param name="roads">All roads of the map.</param>
    /// <param name="rails">All rails, with their solved profile where they have one.</param>
    /// <param name="lifts">The radial lifts of a map without rail profiles.</param>
    public CityElevation(IReadOnlyList<Row> roads, IReadOnlyList<Row> rails, IReadOnlyList<Row> lifts)
    {
        foreach (var r in roads) AddRoad(r);
        if (!any) return;
        foreach (var r in roads)
        {
            var hs = SurfaceHalfWidth(r);
            var p = r.Pts();
            var z = Profile(r);
            for (var i = 0; i < p.Length - 1; i++)
            {
                if (z is not null && (Math.Abs(z[i]) >= 0.02 || Math.Abs(z[i + 1]) >= 0.02)) continue;
                double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
                if (At(ax, ay).Count == 0 && At(bx, by).Count == 0 && At((ax + bx) / 2, (ay + by) / 2).Count == 0) continue;
                flats.Insert(new Flat { Ax = ax, Ay = ay, Bx = bx, By = by, Hs = hs },
                    [Math.Min(ax, bx) - hs, Math.Min(ay, by) - hs, Math.Max(ax, bx) + hs, Math.Max(ay, by) + hs]);
            }
        }
        AddRails(rails, lifts);
    }

    private List<Segment> At(double x, double y) => grid.Query(x, y, x, y);

    private void AddRoad(Row r)
    {
        var z = Profile(r);
        var p = r.Pts();
        if (z is null || z.Length != p.Length) return;
        var hs = SurfaceHalfWidth(r);
        for (var i = 0; i < p.Length - 1; i++)
        {
            double ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1];
            var len = JsMath.Hypot(bx - ax, by - ay);
            if (len < 1e-3) continue;
            double za = z[i], zb = z[i + 1];
            if (Math.Abs(za) < 0.02 && Math.Abs(zb) < 0.02 && !r.Has("zDeck")) continue;
            var s = new Segment
            {
                Ax = ax, Ay = ay, Bx = bx, By = by, Za = za, Zb = zb, Len = len, Ux = (bx - ax) / len, Uy = (by - ay) / len, Hs = hs,
                Deck = r.Has("bridge") && !r.Has("tunnel"), Covered = r.Has("tunnel"),
            };
            var reach = hs + WallT + Math.Max(0, Math.Max(za, zb)) / EmbSlope + 1;
            grid.Insert(s, [Math.Min(ax, bx) - reach, Math.Min(ay, by) - reach, Math.Max(ax, bx) + reach, Math.Max(ay, by) + reach]);
            any = true;
        }
    }

    private static double LiftZ(IReadOnlyList<Row> lifts, double x, double y)
    {
        double z = 0;
        foreach (var l in lifts)
        {
            var d = JsMath.Hypot(l.N("x")!.Value - x, l.N("y")!.Value - y);
            double plateau = l.N("plateau")!.Value, ramp = l.N("ramp")!.Value;
            if (d >= plateau + ramp) continue;
            var t = Math.Max(0, (d - plateau) / ramp);
            var h = l.N("h")!.Value * (1 - t * t * (3 - 2 * t));
            if (h > z) z = h;
        }
        return z;
    }

    private void AddRails(IReadOnlyList<Row> rails, IReadOnlyList<Row> lifts)
    {
        var profiled = rails.Any(r => r.Has("z"));
        if (!profiled && lifts.Count == 0) return;
        foreach (var rail in rails)
        {
            var p = rail.Pts();
            var z = Profile(rail);
            if (profiled && z is null) continue;
            for (var i = 0; i < p.Length - 1; i++)
            {
                double x0 = p[i][0], y0 = p[i][1], x1 = p[i + 1][0], y1 = p[i + 1][1];
                var length = JsMath.Hypot(x1 - x0, y1 - y0);
                if (length < 0.5) continue;
                var n = Math.Max(1, Math.Ceiling(length / RailStep));
                for (var k = 0; k < n; k++)
                {
                    double ax = x0 + (x1 - x0) * k / n, ay = y0 + (y1 - y0) * k / n;
                    double bx = x0 + (x1 - x0) * (k + 1) / n, by = y0 + (y1 - y0) * (k + 1) / n;
                    var za = z is not null ? z[i] + (z[i + 1] - z[i]) * k / n : LiftZ(lifts, ax, ay);
                    var zb = z is not null ? z[i] + (z[i + 1] - z[i]) * (k + 1) / n : LiftZ(lifts, bx, by);
                    if (za < 0.05 && zb < 0.05) continue;
                    var len = length / n;
                    var deck = Math.Min(za, zb) >= RailDeckZ;
                    var hs = deck ? RailDeckHalf : RailBedHalf;
                    var s = new Segment
                    {
                        Ax = ax, Ay = ay, Bx = bx, By = by, Za = za, Zb = zb, Len = len, Ux = (bx - ax) / len, Uy = (by - ay) / len, Hs = hs,
                        Deck = deck, Rail = true, Slope = RailSlope,
                    };
                    var reach = hs + Math.Max(za, zb) / RailSlope + 1;
                    grid.Insert(s, [Math.Min(ax, bx) - reach, Math.Min(ay, by) - reach, Math.Max(ax, bx) + reach, Math.Max(ay, by) + reach]);
                }
            }
        }
    }

    private static (double D, double T, double Z) On(Segment s, double x, double y)
    {
        var c = Geo2.Closest(x, y, s.Ax, s.Ay, s.Bx, s.By);
        return (Math.Sqrt(c.Dist2), c.T, s.Za + (s.Zb - s.Za) * c.T);
    }

    private bool LowerSurfaceAt(double x, double y, double zTop)
    {
        if (zTop - 1.5 > 0)
            foreach (var f in flats.Query(x, y, x, y))
                if (Geo2.Closest(x, y, f.Ax, f.Ay, f.Bx, f.By).Dist2 < f.Hs * f.Hs) return true;
        foreach (var s in At(x, y))
        {
            if (s.Rail) continue;
            var q = On(s, x, y);
            if (q.D <= s.Hs && q.Z < zTop - 1.5) return true;
        }
        return false;
    }

    // classifyFill, per segment when first asked: the pieces only read the grids, so the order does not matter
    private void Classify(Segment s)
    {
        if (!classified.Add(s) || s.Deck || s.Rail || (s.Za <= Raised && s.Zb <= Raised)) return;
        var n = (int)Math.Max(1, JsMath.Round(s.Len / Piece));
        s.Pieces = [];
        for (var k = 0; k < n; k++)
        {
            double t0 = (double)k / n, t1 = (double)(k + 1) / n, tm = (t0 + t1) / 2;
            var z = s.Za + (s.Zb - s.Za) * tm;
            double cx = s.Ax + s.Ux * s.Len * tm, cy = s.Ay + s.Uy * s.Len * tm;
            var over = false;
            var retain = new bool[2];
            if (z > Raised)
            {
                over = z > 2 && (LowerSurfaceAt(cx, cy, z) || LowerSurfaceAt(cx - s.Uy * s.Hs * 0.7, cy + s.Ux * s.Hs * 0.7, z)
                    || LowerSurfaceAt(cx + s.Uy * s.Hs * 0.7, cy - s.Ux * s.Hs * 0.7, z));
                if (!over)
                    for (var j = 0; j < 2; j++)
                    {
                        var side = j == 0 ? 1 : -1;
                        double nx = -s.Uy * side, ny = s.Ux * side;
                        foreach (var t in (double[])[t0, tm, t1])
                        {
                            double zt = Math.Max(0, s.Za + (s.Zb - s.Za) * t), w = zt / EmbSlope;
                            double px = s.Ax + s.Ux * s.Len * t, py = s.Ay + s.Uy * s.Len * t;
                            for (var d = s.Hs + 0.25; d < s.Hs + w - 0.05 && !retain[j]; d += 0.5)
                                if (LowerSurfaceAt(px + nx * d, py + ny * d, zt - (d - s.Hs) * EmbSlope + 1.5)) retain[j] = true;
                        }
                    }
            }
            s.Pieces.Add((over, retain[0], retain[1]));
        }
    }

    private bool FillPieceAt(Segment s, double t, double x, double y)
    {
        Classify(s);
        if (s.Pieces is null) return true;
        var p = s.Pieces[(int)Math.Min(s.Pieces.Count - 1, Math.Floor(t * s.Pieces.Count))];
        if (p.Over) return false;
        return (x - s.Ax) * -s.Uy + (y - s.Ay) * s.Ux >= 0 ? !p.Left : !p.Right;
    }

    public bool OffLevelAt(double x, double y, double pad = 0)
    {
        if (!any) return false;
        foreach (var s in At(x, y))
        {
            var q = On(s, x, y);
            if (Math.Abs(q.Z) <= Raised) continue;
            if (q.Z < 0)
            {
                if (!s.Covered && q.D <= s.Hs + WallT + pad) return true;
                continue;
            }
            if (q.D <= s.Hs + pad) return true;
            if (!s.Deck && q.D < s.Hs + q.Z / s.Slope + pad && FillPieceAt(s, q.T, x, y)
                && (s.Rail || !LowerSurfaceAt(x, y, q.Z - (q.D - s.Hs) * s.Slope + 1.5))) return true;
        }
        return false;
    }
}
