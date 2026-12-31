using Gde.World;

namespace Gde.Baker;

/// <summary>A forecourt made up for a fuel station that has no mapped canopy, in world metres: a roof of twice
/// HalfAlong by twice HalfAcross round (X, Y), along (Ux, Uy), with paving Margin metres further.</summary>
internal sealed record ForecourtSite(double X, double Y, double Ux, double Uy, float HalfAlong, float HalfAcross, float MarginAlong, float MarginAcross)
{
    public double PavedRadius => Math.Sqrt(Square(HalfAlong + MarginAlong) + Square(HalfAcross + MarginAcross));
    private static double Square(double v) => v * v;
}

/// <summary>The forecourts of the province: every paved one, the made-up ones among them, and their ways in.</summary>
internal sealed record ForecourtPlanned(List<ForecourtSite> Paved, List<ForecourtSite> Made, List<Driveway> Drives);

/// <summary>A paved way in from the road: from the edge of a forecourt (X0, Y0) to the edge of the carriageway (X1, Y1).</summary>
internal sealed record Driveway(double X0, double Y0, double X1, double Y1, float Half)
{
    public double Length => JsMath.Hypot(X1 - X0, Y1 - Y0);

    /// <summary>The strip as a rectangle, to test against.</summary>
    public ForecourtSite Strip()
    {
        var length = Math.Max(0.1, Length);
        return new((X0 + X1) / 2, (Y0 + Y1) / 2, (X1 - X0) / length, (Y1 - Y0) / length, (float)(length / 2), Half, 0, 0);
    }
}

/// <summary>What a forecourt must keep off: buildings, water, streets and rails.</summary>
internal sealed class ForecourtGround
{
    /// <summary>A way through the land. Drives (service and footpaths) may run over the paving, never through an island; a way
    /// in from a forecourt ends at a public road, or else at a service road.</summary>
    public readonly record struct Way(Point[] Points, double Half, bool Drive, bool Driveway, bool Public = false, bool Ends = true);

    public List<Point[]> Buildings { get; } = [];
    public List<Point[]> Water { get; } = [];
    public List<Point[]> Rails { get; } = [];
    public List<Way> Ways { get; } = [];
    public List<Point[]> Fences { get; } = [];

    public void Add(IReadOnlyDictionary<int, Table> tables)
    {
        Rings(Buildings, Gdt.Buildings);
        Rings(Water, Gdt.Water);
        // section 6: the rails
        Rings(Rails, 6);
        if (tables.TryGetValue(Gdt.Furniture, out var furniture))
            for (var r = 0; r < furniture.Rows; r++)
                if (furniture.Text("k", r) is "hedge" or "fence" && furniture.Points("pts", r) is { Length: > 1 } fence) Fences.Add(fence);
        if (!tables.TryGetValue(Gdt.Roads, out var roads)) return;
        for (var r = 0; r < roads.Rows; r++)
        {
            var points = roads.Points("pts", r);
            if (points.Length < 2 || roads.Get("tunnel", r) is true) continue;
            var kind = roads.Text("cat", r);
            var width = roads.Number("width", r, 0);
            var type = roads.Text("type", r);
            var bridge = roads.Get("bridge", r) is true;
            Ways.Add(new(points, (width > 0 ? width : 5) / 2, kind is not ("foot" or "cycle"), kind is "service" or "foot",
                kind is "major" or "normal" or "minor" && !bridge, !bridge && type is not ("motorway" or "motorway_link" or "trunk" or "trunk_link")));
        }

        void Rings(List<Point[]> into, int section)
        {
            if (!tables.TryGetValue(section, out var t)) return;
            for (var r = 0; r < t.Rows; r++)
                if (t.Points("pts", r) is { Length: > 1 } points) into.Add(points);
        }
    }
}

/// <summary>Finds room for the forecourt of a fuel station: beside its point, never over a building, a street or water.</summary>
internal static class ForecourtPlan
{
    // the pumps must stay within the reach of refuelling (TerrainWorld.PumpReach, 22 m in a square)
    private const int Reach = 16, Step = 2;
    // the usual forecourt, a narrower one, and the smallest a car still drives round
    private static readonly (float Along, float Across, float MarginAlong, float MarginAcross)[] Sizes =
        [(6.5f, 4.5f, 3, 4), (5, 3.5f, 2, 3), (4, 2.8f, 1.5f, 2.5f)];

    /// <summary>The site nearest the station, or null with the reason why there is none.</summary>
    public static ForecourtSite? Find(double x, double y, ForecourtGround ground, Point[]? outline, out string why)
    {
        why = "";
        var near = Near(ground, x, y, 60);
        if (!near.Ways.Any(w => w.Drive))
        {
            why = "geen rijweg binnen 60 m";
            return null;
        }
        var blocked = new Dictionary<string, int>();
        foreach (var (along, across, marginAlong, marginAcross) in Sizes)
        {
            ForecourtSite? best = null;
            var bestScore = double.MaxValue;
            for (var dx = -Reach; dx <= Reach; dx += Step)
                for (var dy = -Reach; dy <= Reach; dy += Step)
                {
                    double cx = x + dx, cy = y + dy;
                    var (distance, ux, uy) = NearestDrive(near.Ways, cx, cy);
                    var score = Math.Sqrt(dx * dx + dy * dy) + distance * 0.3;
                    // the mapped grounds of the station win
                    if (outline is not null && DetailMap.Inside(cx, cy, outline)) score -= 12;
                    if (distance > across + 25 || score >= bestScore) continue;
                    foreach (var turned in (ReadOnlySpan<bool>)[false, true])
                    {
                        var site = new ForecourtSite(cx, cy, turned ? -uy : ux, turned ? ux : uy, along, across, marginAlong, marginAcross);
                        var hit = Blocked(site, near);
                        var drives = hit is null ? Drives(site, near) : [];
                        if (hit is null && drives.Count == 0 && !Connected(site, near)) hit = "geen vrije oprit";
                        if (hit is not null)
                        {
                            blocked[hit] = blocked.GetValueOrDefault(hit) + 1;
                            continue;
                        }
                        best = site;
                        bestScore = score;
                        break;
                    }
                }
            if (best is not null) return best;
        }
        why = blocked.Count == 0 ? "geen rijweg dichtbij genoeg" : "geen ruimte: " + string.Join(", ", blocked.OrderByDescending(b => b.Value).Take(2).Select(b => b.Key));
        return null;
    }

    // what stands in the way of this site, null for nothing
    internal static string? Blocked(ForecourtSite site, ForecourtGround ground)
    {
        double halfU = site.HalfAlong + site.MarginAlong, halfV = site.HalfAcross + site.MarginAcross;
        foreach (var ring in ground.Buildings)
            if (Covers(site, ring, halfU, halfV)) return "gebouwen";
        foreach (var ring in ground.Water)
            if (Covers(site, ring, halfU, halfV)) return "water";
        foreach (var line in ground.Fences)
            if (Crosses(site, line, halfU, halfV)) return "hekken";
        foreach (var line in ground.Rails)
            if (Crosses(site, line, halfU + 2, halfV + 2)) return "spoor";
        // the islands: one in the middle, under the roof
        double islandU = Math.Clamp(site.HalfAlong - 1.5, 2.2, 5), islandV = site.HalfAcross < 5.5 ? 0.6 : site.HalfAcross / 2 + 0.6;
        foreach (var way in ground.Ways)
            if (way.Driveway ? Crosses(site, way.Points, islandU + 0.5, islandV + 1) : Crosses(site, way.Points, halfU + way.Half + 0.5, halfV + way.Half + 0.5))
                return "wegen";
        return null;
    }

    /// <summary>Does a road for cars run onto the paving?</summary>
    public static bool Connected(ForecourtSite site, ForecourtGround ground) =>
        ground.Ways.Any(w => w.Drive && Crosses(site, w.Points, site.HalfAlong + site.MarginAlong, site.HalfAcross + site.MarginAcross));

    // how far a way in may be, and how wide it is
    private const double DriveReach = 30, DriveWidth = 5;

    /// <summary>The ways in from the road: from the side of the paving that looks at a public road (else a service road) with
    /// nothing in between; two on a long side, so that one drives on and off.</summary>
    public static List<Driveway> Drives(ForecourtSite site, ForecourtGround ground)
    {
        double halfU = site.HalfAlong + site.MarginAlong, halfV = site.HalfAcross + site.MarginAcross;
        foreach (var open in (ReadOnlySpan<bool>)[true, false])
        {
            var best = new List<Driveway>();
            var bestScore = double.MaxValue;
            foreach (var (nu, nv) in (ReadOnlySpan<(int, int)>)[(0, 1), (0, -1), (1, 0), (-1, 0)])
            {
                double nx = site.Ux * nu - site.Uy * nv, ny = site.Uy * nu + site.Ux * nv, tx = -ny, ty = nx;
                double out_ = nu != 0 ? halfU : halfV, side = (nu != 0 ? halfV : halfU) * 2;
                ReadOnlySpan<double> mouths = side >= 13 ? [-(side / 2 - 2.75), side / 2 - 2.75] : [0];
                var found = new List<Driveway>();
                foreach (var along in mouths)
                {
                    double mx = site.X + nx * out_ + tx * along, my = site.Y + ny * out_ + ty * along;
                    var half = (float)(Math.Min(DriveWidth, side) / 2);
                    if (Way(ground, open, mx, my, nx, ny, half) is { } drive) found.Add(drive);
                }
                if (found.Count == 0) continue;
                var score = found.Average(d => d.Length) - 6 * found.Count;
                if (score < bestScore) (best, bestScore) = (found, score);
            }
            if (best.Count > 0) return best;
        }
        return [];
    }

    // straight from a mouth on the side of the paving to the nearest road it looks at
    private static Driveway? Way(ForecourtGround ground, bool open, double mx, double my, double nx, double ny, float half)
    {
        Driveway? best = null;
        var nearest = DriveReach;
        foreach (var way in ground.Ways)
        {
            if (!way.Drive || !way.Ends || way.Public != open) continue;
            for (var i = 0; i + 1 < way.Points.Length; i++)
            {
                Point a = way.Points[i], b = way.Points[i + 1];
                double abx = b.X - a.X, aby = b.Y - a.Y, len2 = abx * abx + aby * aby;
                var t = len2 > 1e-9 ? Math.Clamp(((mx - a.X) * abx + (my - a.Y) * aby) / len2, 0, 1) : 0;
                double dx = a.X + abx * t - mx, dy = a.Y + aby * t - my, distance = JsMath.Hypot(dx, dy), gap = distance - way.Half;
                // outwards: within sixty degrees of the normal of the side
                if (gap >= nearest || gap <= 0 || dx * nx + dy * ny < distance * 0.5) continue;
                var reach = distance - way.Half + 0.35;
                var drive = new Driveway(mx - dx / distance * 0.5, my - dy / distance * 0.5, mx + dx / distance * reach, my + dy / distance * reach, half);
                var strip = drive.Strip();
                if (ground.Buildings.Any(r => Covers(strip, r, strip.HalfAlong, half)) || ground.Water.Any(r => Covers(strip, r, strip.HalfAlong, half))
                    || ground.Rails.Any(l => Crosses(strip, l, strip.HalfAlong, half)) || ground.Fences.Any(l => Crosses(strip, l, strip.HalfAlong, half))) continue;
                (best, nearest) = (drive, gap);
            }
        }
        return best;
    }

    private static (double U, double V) Local(ForecourtSite s, Point p) =>
        ((p.X - s.X) * s.Ux + (p.Y - s.Y) * s.Uy, -(p.X - s.X) * s.Uy + (p.Y - s.Y) * s.Ux);

    private static bool Covers(ForecourtSite site, Point[] ring, double halfU, double halfV) =>
        DetailMap.Inside(site.X, site.Y, ring) || Crosses(site, ring, halfU, halfV) || Segment(site, ring[^1], ring[0], halfU, halfV);

    private static bool Crosses(ForecourtSite site, Point[] line, double halfU, double halfV)
    {
        for (var i = 0; i + 1 < line.Length; i++)
            if (Segment(site, line[i], line[i + 1], halfU, halfV)) return true;
        return false;
    }

    // does the segment run through the rectangle (clipped against its two pairs of sides)
    private static bool Segment(ForecourtSite site, Point a, Point b, double halfU, double halfV)
    {
        var (p, q) = (Local(site, a), Local(site, b));
        double from = 0, to = 1;
        return Clip(p.U, q.U - p.U, halfU) && Clip(p.V, q.V - p.V, halfV);

        bool Clip(double start, double run, double half)
        {
            if (Math.Abs(run) < 1e-9) return Math.Abs(start) < half;
            double near = (-half - start) / run, far = (half - start) / run;
            if (near > far) (near, far) = (far, near);
            (from, to) = (Math.Max(from, near), Math.Min(to, far));
            return from < to;
        }
    }

    private static ForecourtGround Near(ForecourtGround all, double x, double y, double reach)
    {
        bool Close(Point[] line)
        {
            double x0 = double.MaxValue, y0 = double.MaxValue, x1 = double.MinValue, y1 = double.MinValue;
            foreach (var p in line) (x0, y0, x1, y1) = (Math.Min(x0, p.X), Math.Min(y0, p.Y), Math.Max(x1, p.X), Math.Max(y1, p.Y));
            return x1 > x - reach && x0 < x + reach && y1 > y - reach && y0 < y + reach;
        }
        var near = new ForecourtGround();
        near.Buildings.AddRange(all.Buildings.Where(Close));
        near.Water.AddRange(all.Water.Where(Close));
        near.Rails.AddRange(all.Rails.Where(Close));
        near.Ways.AddRange(all.Ways.Where(w => Close(w.Points)));
        near.Fences.AddRange(all.Fences.Where(Close));
        return near;
    }

    // the distance to the nearest road for cars and its direction
    private static (double Distance, double Ux, double Uy) NearestDrive(List<ForecourtGround.Way> ways, double x, double y)
    {
        double best = double.MaxValue, ux = 1, uy = 0;
        foreach (var way in ways)
        {
            if (!way.Drive) continue;
            for (var i = 0; i + 1 < way.Points.Length; i++)
            {
                Point a = way.Points[i], b = way.Points[i + 1];
                double length = JsMath.Hypot(b.X - a.X, b.Y - a.Y), d = DetailMap.SegmentDistance2(x, y, a, b);
                if (length < 0.5 || d >= best) continue;
                (best, ux, uy) = (d, (b.X - a.X) / length, (b.Y - a.Y) / length);
            }
        }
        return (Math.Sqrt(best), ux, uy);
    }
}
