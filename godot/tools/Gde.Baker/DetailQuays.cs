using Gde.World;

namespace Gde.Baker;

/// <summary>
/// What stands and floats along the city's water (quaywalls.js): rings, bollards, ladders and flotsam on the quay walls,
/// houseboats at the long straight ones and reed along the grass banks. The walls and banks themselves are not geometry of
/// the details. Seeded by the polygon, so every player sees the same. The built-up tiles the JavaScript game kept pinned
/// say where; elsewhere the baker's own verges and ditches do this work.
/// </summary>
internal sealed partial class DetailParts
{
    private const double QuayStep = 3, CopeTop = 0.07;
    private const double CentreX = 100.63, CentreY = 76.18;

    private sealed class ShoreRun(string kind)
    {
        public string Kind = kind;
        public List<Point> Points = [];
        public List<Point> Normals = [];
    }

    private static readonly System.Text.RegularExpressions.Regex Ponds =
        new("vijver|plas|meer", System.Text.RegularExpressions.RegexOptions.IgnoreCase | System.Text.RegularExpressions.RegexOptions.CultureInvariant);

    // ---------------------------------------------------------------- questions

    private static bool Wet(List<DetailMap.Shape> water, double x, double y)
    {
        foreach (var w in water)
            if (x >= w.MinX && x <= w.MaxX && y >= w.MinY && y <= w.MaxY && DetailMap.Inside(x, y, w.Points)) return true;
        return false;
    }

    // the distance along a ray to the first edge of the water round the polygon
    private static double RayDistance(List<DetailMap.Shape> water, double x, double y, double dx, double dy, double reach)
    {
        var best = reach;
        double x0 = Math.Min(x, x + dx * reach), x1 = Math.Max(x, x + dx * reach), y0 = Math.Min(y, y + dy * reach), y1 = Math.Max(y, y + dy * reach);
        foreach (var w in water)
        {
            if (w.MaxX < x0 || w.MinX > x1 || w.MaxY < y0 || w.MinY > y1) continue;
            for (var i = 0; i < w.Points.Length; i++)
            {
                Point a = w.Points[i], b = w.Points[(i + 1) % w.Points.Length];
                double ex = b.X - a.X, ey = b.Y - a.Y, den = dx * ey - dy * ex;
                if (Math.Abs(den) < 1e-9) continue;
                double wx = a.X - x, wy = a.Y - y, t = (wx * ey - wy * ex) / den, u = (wx * dy - wy * dx) / den;
                if (t > 0.05 && t < best && u >= 0 && u <= 1) best = t;
            }
        }
        return best;
    }

    private static bool NearPoints(double x, double y, Point[] line, double reach)
    {
        for (var i = 0; i + 1 < line.Length; i++)
            if (DetailMap.SegmentDistance2(x, y, line[i], line[i + 1]) < reach * reach) return true;
        return false;
    }

    // beyond the carriageway of a bridge, or with deck beyond the edge of its deck
    private static bool NearBridge(DetailMap map, double x, double y, double pad, bool deck = false)
    {
        foreach (var r in map.RoadsNear(x, y, 16))
        {
            if (!r.Raised) continue;
            var half = deck ? (r.Width != 0 ? r.Width : 4) / 2 + (r.Kind is "major" or "normal" or "minor" ? 1.8 : 0.15) : r.Width / 2;
            if (NearPoints(x, y, r.Points, half + pad)) return true;
        }
        return false;
    }

    private static bool NearBuilt(DetailMap map, double x, double y, double r)
    {
        foreach (var b in map.BuildingShapesNear(x, y, r))
            if (x > b.MinX - r && x < b.MaxX + r && y > b.MinY - r && y < b.MaxY + r) return true;
        foreach (var road in map.RoadsNear(x, y, r + 6))
            if (!road.Raised && road.Kind is not ("foot" or "cycle") && NearPoints(x, y, road.Points, road.Width / 2 + r * 0.6)) return true;
        return false;
    }

    // an edge on a 1 km tile border is where the water carries on
    private static bool OnTileCut(Point a, Point b)
    {
        static bool OnGrid(double v, double origin)
        {
            var m = ((v - origin) % TileM + TileM) % TileM;
            return Math.Min(m, TileM - m) < 0.02;
        }
        return (Math.Abs(a.X - b.X) < 0.02 && OnGrid(a.X, GridX0)) || (Math.Abs(a.Y - b.Y) < 0.02 && OnGrid(a.Y, GridY0));
    }

    // ---------------------------------------------------------------- the runs of one outline

    // the outline as runs of wall and bank steps
    private static List<ShoreRun> ShoreRuns(DetailMap map, DetailMap.Shape poly, List<DetailMap.Shape> water)
    {
        var points = poly.Points;
        var pond = Ponds.IsMatch(poly.Name);
        // a province polygon says what its shore is (waterlevels.js): a natural bank or a quay
        var province = poly.Bank is not null;
        // its edge is drawn with the ground; no reed, and too small for mooring rings and ladders
        if (StoneEdges.Has(poly.Kind, points, water.Where(w => w.Bank == "kade").Select(w => w.Points),
            map.RoadsNear(points[0].X, points[0].Y, 1).Where(r => r.Type == "pedestrian").Select(r => r.Points))) return [];
        var runs = new List<ShoreRun>();
        ShoreRun? current = null;
        void Close()
        {
            if (current is { Points.Count: > 1 }) runs.Add(current);
            current = null;
        }
        for (var e = 0; e < points.Length; e++)
        {
            Point a = points[e], b = points[(e + 1) % points.Length];
            double dx = b.X - a.X, dy = b.Y - a.Y, length = JsMath.Hypot(dx, dy);
            if (length < 0.25) continue;
            double ux = dx / length, uy = dy / length, mx = (a.X + b.X) / 2, my = (a.Y + b.Y) / 2, nx = -uy, ny = ux;
            var left = Wet(water, mx + nx * 0.7, my + ny * 0.7);
            var right = Wet(water, mx - nx * 0.7, my - ny * 0.7);
            if ((province && OnTileCut(a, b)) || left == right) { Close(); continue; }
            if (left) (nx, ny) = (-nx, -ny);
            // the cut along the map edge where a canal carries on into the province's tiles
            if (!province && map.EdgeDistance(mx, my) > -0.5) { Close(); continue; }
            var normal = new Point(nx, ny);
            var n = (int)Math.Max(1, Math.Ceiling(length / QuayStep));
            for (var k = 0; k < n; k++)
            {
                double s0 = (double)k / n, s1 = (double)(k + 1) / n, sm = (s0 + s1) / 2, x = a.X + dx * sm, y = a.Y + dy * sm;
                string? kind = null;
                var dry = !Wet(water, x + nx * 1.2, y + ny * 1.2);
                if (dry && NearBridge(map, x, y, 0.3, true)) kind = "abut";
                else if (dry)
                {
                    if (pond || map.InGreen(x + nx * 2.5, y + ny * 2.5)) kind = "bank";
                    else if (province) kind = poly.Bank == "kade" ? "wall" : "bank";
                    else kind = JsMath.Hypot(x - CentreX, y - CentreY) > 1100 && !NearBuilt(map, x + nx * 3, y + ny * 3, 7) ? "bank" : "wall";
                }
                // a strip of dry ground narrower than that between two waters: the banks meet in its middle
                else if (!Wet(water, x + nx * 0.15, y + ny * 0.15) && !NearBridge(map, x, y, 0.3, true)) kind = "bank";
                if (kind is null) { Close(); continue; }
                if (current is not null && current.Kind != kind) Close();
                double x0 = a.X + dx * s0, y0 = a.Y + dy * s0;
                if (current is not null && JsMath.Hypot(current.Points[^1].X - x0, current.Points[^1].Y - y0) > 0.01) Close();
                current ??= new ShoreRun(kind) { Points = [new Point(x0, y0)] };
                current.Points.Add(new Point(a.X + dx * s1, a.Y + dy * s1));
                current.Normals.Add(normal);
            }
        }
        Close();
        static bool Touch(Point p, Point q) => JsMath.Hypot(p.X - q.X, p.Y - q.Y) < 0.01;
        if (runs.Count > 1)
        {
            ShoreRun first = runs[0], last = runs[^1];
            if (first.Kind == last.Kind && Touch(last.Points[^1], first.Points[0]))
            {
                runs[0] = new ShoreRun(first.Kind)
                {
                    Points = [.. last.Points, .. first.Points.Skip(1)],
                    Normals = [.. last.Normals, .. first.Normals],
                };
                runs.RemoveAt(runs.Count - 1);
            }
        }
        else if (runs.Count == 1 && Touch(runs[0].Points[^1], runs[0].Points[0]))
        {
            runs[0].Points.Add(runs[0].Points[1]);
            runs[0].Normals.Add(runs[0].Normals[0]);
        }
        return runs;
    }

    private static IEnumerable<ShoreRun> Chop(ShoreRun run, int most)
    {
        if (run.Normals.Count <= most) { yield return run; yield break; }
        for (var i = 0; i < run.Normals.Count; i += most)
            yield return new ShoreRun(run.Kind)
            {
                Points = run.Points.GetRange(i, Math.Min(most + 1, run.Points.Count - i)),
                Normals = run.Normals.GetRange(i, Math.Min(most, run.Normals.Count - i)),
            };
    }

    // ---------------------------------------------------------------- shapes of one colour (Acc)

    private readonly record struct Corner(double X, double Up, double Y);
    private delegate Corner Frame(double along, double up, double across);

    private static Frame Local(double ox, double oy, double oz, double dx, double dz, double px, double pz) =>
        (lx, ly, lz) => new(ox + lx * dx + lz * px, oy + ly, oz + lx * dz + lz * pz);

    private static uint Linear(int hex) => Shore(Lin(hex));
    private static double[] Lin(int hex) => [ToLinear((hex >> 16) & 255), ToLinear((hex >> 8) & 255), ToLinear(hex & 255)];
    private static double[] Mix(double[] a, double[] b, double t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    private static uint Shore(double[] c) => Packed((float)c[0], (float)c[1], (float)c[2]);

    // the triangle turned to face (nx, ny, nz)
    private void Face(Corner a, Corner b, Corner c, double nx, double ny, double nz, uint colour)
    {
        double ux = b.X - a.X, uy = b.Up - a.Up, uz = b.Y - a.Y, vx = c.X - a.X, vy = c.Up - a.Up, vz = c.Y - a.Y;
        double cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
        if (cx * nx + cy * ny + cz * nz < 0) (b, c) = (c, b);
        Plain(a, b, c, colour);
    }

    private void Plain(Corner a, Corner b, Corner c, uint colour) =>
        Triangle(Small, AtHeight, new((float)a.X, (float)a.Up, (float)a.Y), new((float)b.X, (float)b.Up, (float)b.Y),
            new((float)c.X, (float)c.Up, (float)c.Y), colour);

    private void Quad(Corner a, Corner b, Corner c, Corner d, double nx, double ny, double nz, uint colour)
    {
        Face(a, b, c, nx, ny, nz, colour);
        Face(a, c, d, nx, ny, nz, colour);
    }

    private static readonly int[][] HexaFaces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];

    // 8 corners: the bottom ring, then the top ring; the faces turned away from the centre
    private void Hexa(Corner[] q, uint colour)
    {
        double mx = 0, my = 0, mz = 0;
        foreach (var k in q) { mx += k.X / 8; my += k.Up / 8; mz += k.Y / 8; }
        foreach (var f in HexaFaces)
        {
            double fx = 0, fy = 0, fz = 0;
            foreach (var j in f) { fx += q[j].X / 4; fy += q[j].Up / 4; fz += q[j].Y / 4; }
            Quad(q[f[0]], q[f[1]], q[f[2]], q[f[3]], fx - mx, fy - my, fz - mz, colour);
        }
    }

    private void Slab(Frame t, double x0, double x1, double y0, double y1, double z0, double z1, uint colour) =>
        Hexa([t(x0, y0, z0), t(x1, y0, z0), t(x1, y0, z1), t(x0, y0, z1), t(x0, y1, z0), t(x1, y1, z0), t(x1, y1, z1), t(x0, y1, z1)], colour);

    private void Prism(Frame t, double cx, double cz, double radius, double y0, double y1, int sides, uint colour, double? upper = null)
    {
        var rTop = upper ?? radius;
        var bottom = new Corner[sides];
        var top = new Corner[sides];
        for (var k = 0; k < sides; k++)
        {
            var a = (double)k / sides * Math.PI * 2;
            bottom[k] = t(cx + Math.Cos(a) * radius, y0, cz + Math.Sin(a) * radius);
            top[k] = t(cx + Math.Cos(a) * rTop, y1, cz + Math.Sin(a) * rTop);
        }
        var centre = t(cx, (y0 + y1) / 2, cz);
        var lid = t(cx, y1, cz);
        for (var k = 0; k < sides; k++)
        {
            var next = (k + 1) % sides;
            double mx = (bottom[k].X + bottom[next].X) / 2 - centre.X, mz = (bottom[k].Y + bottom[next].Y) / 2 - centre.Y;
            Quad(bottom[k], bottom[next], top[next], top[k], mx, 0, mz, colour);
            Face(top[k], top[next], lid, 0, 1, 0, colour);
        }
    }

    // ---------------------------------------------------------------- the quay wall

    private void WallProps(ShoreRun run, double water, Func<double> rnd)
    {
        uint metal = Linear(0x2a2d2f), rust = Linear(0x4a3527);
        double nextRing = 4 + rnd() * 8, nextBollard = 8 + rnd() * 20, nextLadder = 20 + rnd() * 40, nextDebris = 6 + rnd() * 30, u = 0;
        for (var i = 0; i + 1 < run.Points.Count; i++)
        {
            Point p0 = run.Points[i], p1 = run.Points[i + 1], n = run.Normals[i];
            var length = JsMath.Hypot(p1.X - p0.X, p1.Y - p0.Y);
            if (length < 1e-3) continue;
            double dx = (p1.X - p0.X) / length, dz = (p1.Y - p0.Y) / length;
            (double X, double Z) At(double s) => (p0.X + dx * s, p0.Y + dz * s);
            bool End(double s) => s < 0.8 || s > length - 0.8;
            while (nextRing < u + length)
            {
                var s = nextRing - u;
                nextRing += 14 + rnd() * 12;
                if (End(s)) continue;
                var (x, z) = At(s);
                var t = Local(x - n.X * 0.02, 0, z - n.Y * 0.02, dx, dz, -n.X, -n.Y);
                Slab(t, -0.09, 0.09, -0.52, -0.3, -0.02, 0.02, metal);
                for (var k = 0; k < 4; k++)
                {
                    double a0 = (k / 4.0 + 0.125) * Math.PI * 2, a1 = ((k + 1) / 4.0 + 0.125) * Math.PI * 2;
                    const double r = 0.12, cy = -0.52, w = 0.022;
                    (double X, double Y) q0 = (Math.Cos(a0) * r, cy + Math.Sin(a0) * r), q1 = (Math.Cos(a1) * r, cy + Math.Sin(a1) * r);
                    Hexa([
                        t(q0.X - w, q0.Y - w, 0.03), t(q1.X - w, q1.Y - w, 0.03), t(q1.X - w, q1.Y - w, 0.075), t(q0.X - w, q0.Y - w, 0.075),
                        t(q0.X + w, q0.Y + w, 0.03), t(q1.X + w, q1.Y + w, 0.03), t(q1.X + w, q1.Y + w, 0.075), t(q0.X + w, q0.Y + w, 0.075),
                    ], rust);
                }
            }
            while (nextBollard < u + length)
            {
                var s = nextBollard - u;
                nextBollard += 18 + rnd() * 26;
                if (End(s)) continue;
                var (x, z) = At(s);
                var t = Local(x + n.X * 0.2, CopeTop, z + n.Y * 0.2, dx, dz, n.X, n.Y);
                Prism(t, 0, 0, 0.11, 0, 0.42, 7, metal, 0.09);
                Prism(t, 0, 0, 0.15, 0.42, 0.5, 7, metal, 0.12);
            }
            while (nextLadder < u + length)
            {
                var s = nextLadder - u;
                nextLadder += 45 + rnd() * 50;
                if (End(s) || s < 1.2 || s > length - 1.2) continue;
                var (x, z) = At(s);
                var t = Local(x, 0, z, dx, dz, -n.X, -n.Y);
                var foot = water - 0.55;
                foreach (var sx in new[] { -0.24, 0.24 })
                {
                    Slab(t, sx - 0.025, sx + 0.025, foot, CopeTop, 0.1, 0.15, metal);
                    Slab(t, sx - 0.025, sx + 0.025, CopeTop, CopeTop + 0.55, -0.1, -0.05, metal);
                    Slab(t, sx - 0.025, sx + 0.025, CopeTop + 0.5, CopeTop + 0.55, -0.1, 0.15, metal);
                    Slab(t, sx - 0.025, sx + 0.025, CopeTop - 0.05, CopeTop, -0.1, 0.15, metal);
                }
                for (var y = foot + 0.2; y < 0; y += 0.28) Slab(t, -0.24, 0.24, y, y + 0.03, 0.11, 0.14, metal);
            }
            while (nextDebris < u + length)
            {
                var s = nextDebris - u;
                nextDebris += 25 + rnd() * 45;
                if (End(s)) continue;
                Flotsam(At(s), n, water, rnd);
            }
            u += length;
        }
    }

    private static readonly int[] FlotsamColours = [0x6b4a2e, 0x8a6440, 0x3b5a3a, 0xb8b0a0, 0x7a2e28];

    private void Flotsam((double X, double Z) q, Point n, double water, Func<double> rnd)
    {
        var out_ = 0.5 + rnd() * 2;
        var a = rnd() * Math.PI;
        var t = Local(q.X - n.X * out_, water + 0.01, q.Z - n.Y * out_, Math.Cos(a), Math.Sin(a), -Math.Sin(a), Math.Cos(a));
        var colour = Linear(FlotsamColours[(int)Math.Floor(rnd() * FlotsamColours.Length)]);
        var kind = rnd();
        if (kind < 0.5) Slab(t, -0.45, 0.45, -0.02, 0.03, -0.07, 0.07, colour);
        else if (kind < 0.8) Prism(t, 0, 0, 0.05, -0.02, 0.05, 5, colour);
        else Slab(t, -0.12, 0.12, -0.03, 0.05, -0.1, 0.1, colour);
    }

    // ---------------------------------------------------------------- the grass bank: reed along the water

    private static void Reeds(ShoreRun run, double water, Func<double> rnd, List<(double X, double Up, double Y)> tufts)
    {
        for (var i = 0; i + 1 < run.Points.Count; i++)
        {
            Point p0 = run.Points[i], p1 = run.Points[i + 1], n = run.Normals[i];
            var length = JsMath.Hypot(p1.X - p0.X, p1.Y - p0.Y);
            for (var s = rnd() * 2; s < length; s += 1.2 + rnd() * 2.2)
            {
                if (rnd() < 0.4) continue;
                double t = s / length, o = -1.3 - rnd() * 0.7;
                tufts.Add((p0.X + (p1.X - p0.X) * t + n.X * o, water - 0.08, p0.Y + (p1.Y - p0.Y) * t + n.Y * o));
                // the throws of the tuft the game drew here
                var blades = 4 + (int)Math.Floor(rnd() * 4);
                rnd();
                for (var b = 0; b < blades; b++)
                {
                    for (var j = 0; j < 6; j++) rnd();
                    rnd();
                }
            }
        }
    }

    // ---------------------------------------------------------------- houseboats

    private static readonly int[] HullColours = [0x2a2f33, 0x3b2a25, 0x243a2e, 0x1f2a3a, 0x40302a],
        CabinColours = [0x6b8a5a, 0x3f6f8a, 0x8a5a3c, 0xd6cab0, 0xcfb46c, 0x5b3a2e, 0xa3b2a0, 0x9e3b2e],
        RoofColours = [0x3a3b3d, 0x464b52, 0x5b3a2e, 0x7a4a33], LeafColours = [0x4a7236, 0x56793a, 0x3f6634],
        FlowerColours = [0xc0392b, 0xe07aa0, 0xe8c23a];

    // the windows are glass and not part of the details
    private void Houseboat(Frame t, double length, double width, Func<double> rnd, double water)
    {
        T Pick<T>(T[] list) => list[(int)Math.Floor(rnd() * list.Length)];
        var hull = Lin(Pick(HullColours));
        var cabin = Lin(Pick(CabinColours));
        var roof = Linear(Pick(RoofColours));
        var frame = Lin(0xece8de);
        uint wood = Linear(0x8a6440), dark = Linear(0x5a3d26), trim = Shore(frame), walls = Shore(cabin), pot = Linear(0x8a4a33), metal = Linear(0x2a2d2f);
        double hw = width / 2, l = length / 2;
        Slab(t, -l, l, -0.5, 0.36, -hw, hw, Shore(hull));
        Slab(t, -l - 0.03, l + 0.03, 0.3, 0.44, -hw - 0.04, hw + 0.04, Shore(Mix(hull, frame, 0.35)));
        Slab(t, -l + 0.1, l - 0.1, 0.36, 0.46, -hw + 0.1, hw - 0.1, wood);
        double bow = 1.4 + rnd() * 0.8, stern = 0.6 + rnd() * 0.6;
        double cx0 = -l + stern, cx1 = l - bow, cw = hw - 0.28, ch = 1.95 + rnd() * 0.35, top = 0.46 + ch;
        Slab(t, cx0, cx1, 0.46, top, -cw, cw, walls);
        var windows = (int)Math.Max(2, Math.Floor((cx1 - cx0) / 2.1));
        for (var k = 0; k < windows; k++)
        {
            var wx = cx0 + (k + 0.5) / windows * (cx1 - cx0);
            foreach (var s in new[] { -1, 1 })
            {
                Slab(t, wx - 0.52, wx + 0.52, 1.12, 2.02, s * cw - 0.02, s * cw + 0.02, trim);
                if (rnd() >= 0.35) continue;
                Slab(t, wx - 0.45, wx + 0.45, 1.0, 1.12, s * (cw + 0.04), s * (cw + 0.2), dark);
                var flower = Linear(Pick(FlowerColours));
                for (var f = -0.35; f <= 0.36; f += 0.175)
                    Slab(t, wx + f - 0.06, wx + f + 0.06, 1.12, 1.24, s * (cw + 0.06), s * (cw + 0.18), rnd() < 0.5 ? flower : Linear(LeafColours[0]));
            }
        }
        Slab(t, cx1, cx1 + 0.02, 0.46, 2.0, -0.45, 0.45, trim);
        var kind = rnd();
        if (kind < 0.45)
        {
            // a pitched roof
            double r0 = top, r1 = top + 0.55 + rnd() * 0.3;
            const double over = 0.2;
            Corner a0 = t(cx0 - over, r0, -cw - over), b0 = t(cx1 + over, r0, -cw - over), a1 = t(cx0 - over, r0, cw + over),
                b1 = t(cx1 + over, r0, cw + over), ra = t(cx0 - over, r1, 0), rb = t(cx1 + over, r1, 0);
            (double X, double Y) Out(Corner q) => (q.X - (a0.X + a1.X) / 2, q.Y - (a0.Y + a1.Y) / 2);
            var (n0, n1) = (Out(a0), Out(a1));
            Quad(a0, b0, rb, ra, n0.X, 1, n0.Y, roof);
            Quad(a1, b1, rb, ra, n1.X, 1, n1.Y, roof);
            Corner e0 = t(-1, 0, 0), e1 = t(1, 0, 0), o = t(0, 0, 0);
            Face(t(cx0, r0, -cw), t(cx0, r0, cw), t(cx0, r1 - 0.05, 0), e0.X - o.X, 0, e0.Y - o.Y, walls);
            Face(t(cx1, r0, -cw), t(cx1, r0, cw), t(cx1, r1 - 0.05, 0), e1.X - o.X, 0, e1.Y - o.Y, walls);
        }
        else
        {
            Slab(t, cx0 - 0.15, cx1 + 0.15, top, top + 0.12, -cw - 0.15, cw + 0.15, roof);
            if (kind > 0.75)
            {
                var ux1 = cx0 + Math.Min(3, (cx1 - cx0) * 0.4);
                Slab(t, cx0 + 0.3, ux1, top + 0.12, top + 1.2, -cw + 0.4, cw - 0.4, Shore(Mix(cabin, frame, 0.3)));
                Slab(t, cx0 + 0.2, ux1 + 0.1, top + 1.2, top + 1.3, -cw + 0.3, cw - 0.3, roof);
            }
            else
                for (var k = 0; k < 3; k++)
                {
                    double px = cx0 + 0.6 + rnd() * (cx1 - cx0 - 1.2), pz = (rnd() - 0.5) * cw;
                    Slab(t, px - 0.18, px + 0.18, top + 0.12, top + 0.4, pz - 0.18, pz + 0.18, pot);
                    Slab(t, px - 0.28, px + 0.28, top + 0.4, top + 0.85, pz - 0.28, pz + 0.28, Linear(LeafColours[k % 3]));
                }
        }
        Slab(t, cx0 + 0.6, cx0 + 0.76, top, top + 0.75, cw - 0.6, cw - 0.44, metal);
        for (var k = 0; k < 2; k++)
        {
            double px = cx1 + 0.35 + rnd() * (bow - 0.8), pz = (rnd() - 0.5) * (width - 1.2);
            Slab(t, px - 0.2, px + 0.2, 0.46, 0.8, pz - 0.2, pz + 0.2, pot);
            Slab(t, px - 0.32, px + 0.32, 0.8, 1.3, pz - 0.32, pz + 0.32, Linear(LeafColours[(k + 1) % 3]));
        }
        // the steep gangway up to the quay (the quay is on local +z)
        double gx = cx1 + bow * 0.5, z0 = hw - 0.05, z1 = hw + 0.95, y0 = 0.46, y1 = CopeTop - water + 0.02;
        foreach (var sx in new[] { -0.3, 0.3 })
            Hexa([
                t(gx + sx - 0.03, y0 - 0.12, z0), t(gx + sx + 0.03, y0 - 0.12, z0), t(gx + sx + 0.03, y1 - 0.12, z1), t(gx + sx - 0.03, y1 - 0.12, z1),
                t(gx + sx - 0.03, y0, z0), t(gx + sx + 0.03, y0, z0), t(gx + sx + 0.03, y1, z1), t(gx + sx - 0.03, y1, z1),
            ], dark);
        var steps = (int)Math.Max(2, JsMath.Round((y1 - y0) / 0.24));
        for (var k = 1; k <= steps; k++)
        {
            var s = (double)k / steps;
            double sy = y0 + (y1 - y0) * s, sz = z0 + (z1 - z0) * s;
            Slab(t, gx - 0.27, gx + 0.27, sy - 0.04, sy, sz - 0.1, sz + 0.02, wood);
        }
        foreach (var fx in new[] { -length * 0.3, length * 0.3 }) Prism(t, fx, hw + 0.1, 0.12, -0.2, 0.3, 6, metal);
    }

    private int Houseboats(DetailMap map, ShoreRun run, double water, List<DetailMap.Shape> index, Func<double> rnd)
    {
        var placed = 0;
        var from = 0;
        for (var i = 1; i <= run.Normals.Count; i++)
        {
            if (i < run.Normals.Count && run.Normals[i] == run.Normals[from]) continue;
            Point p0 = run.Points[from], p1 = run.Points[i], n = run.Normals[from];
            from = i;
            var straight = JsMath.Hypot(p1.X - p0.X, p1.Y - p0.Y);
            if (straight < 13) continue;
            double dx = (p1.X - p0.X) / straight, dz = (p1.Y - p0.Y) / straight, s = 1.5 + rnd() * 3;
            while (s + 11 < straight - 1.5)
            {
                var length = 11 + rnd() * 5;
                if (s + length > straight - 1.5) break;
                double width = 3.8 + rnd() * 0.9, sm = s + length / 2, mx = p0.X + dx * sm, mz = p0.Y + dz * sm;
                var h = Math.Sin(JsMath.Round(mx) * 127.1 + JsMath.Round(mz) * 311.7) * 43758.5453;
                var throw_ = h - Math.Floor(h);
                var room = RayDistance(index, mx - n.X * 0.05, mz - n.Y * 0.05, -n.X, -n.Y, 60);
                var off = width / 2 + 0.35;
                double cx = mx - n.X * off, cz = mz - n.Y * off;
                var fits = throw_ < 0.5 && room >= 17
                    && !NearBridge(map, cx, cz, 12) && !NearBridge(map, cx + dx * length / 2, cz + dz * length / 2, 8)
                    && !NearBridge(map, cx - dx * length / 2, cz - dz * length / 2, 8)
                    && new[] { (-1, -1), (1, -1), (1, 1), (-1, 1) }.All(c => Wet(index,
                        cx + dx * c.Item1 * (length / 2 + 0.5) - n.X * c.Item2 * (width / 2 + 0.3),
                        cz + dz * c.Item1 * (length / 2 + 0.5) - n.Y * c.Item2 * (width / 2 + 0.3)));
                if (fits)
                {
                    Houseboat(Local(cx, water, cz, dx, dz, n.X, n.Y), length, width, rnd, water);
                    placed++;
                    s += length + 2 + rnd() * 5;
                }
                else s += 4 + rnd() * 6;
            }
        }
        return placed;
    }

    // ---------------------------------------------------------------- one water polygon, and all of them

    private void ShoreOf(DetailMap map, DetailMap.Shape poly, List<DetailMap.Shape> index)
    {
        var water = poly.Level ?? SeaLevel;
        var runs = ShoreRuns(map, poly, index);
        var rnd = Random((uint)(long)Math.Floor(Math.Abs(poly.Points[0].X * 131 + poly.Points[0].Y * 17)) + (uint)poly.Points.Length);
        var central = JsMath.Hypot((poly.MinX + poly.MaxX) / 2 - CentreX, (poly.MinY + poly.MaxY) / 2 - CentreY) < 1500;
        var tufts = new List<(double X, double Up, double Y)>();
        foreach (var run in runs)
        {
            if (run.Kind == "wall" && central)
                for (var k = Houseboats(map, run, water, index, rnd); k > 0; k--) Count("houseboats");
            foreach (var piece in Chop(run, 40))
            {
                if (piece.Kind == "wall") WallProps(piece, water, rnd);
                else if (piece.Kind == "bank") Reeds(piece, water, rnd, tufts);
            }
        }
        // every third tuft: the baked one is fuller than a tuft of the game
        for (var n = 0; n < tufts.Count; n += 3)
        {
            using var w = Record(2);
            w.Write(tufts[n].X);
            w.Write(tufts[n].Y);
            w.Write((float)tufts[n].Up);
            w.Write((float)(n % 63 / 10.0));
            w.Write((float)(0.8 + n % 5 / 10.0));
            w.Write(AtHeight);
            w.Write("Reed");
            Count("reedTufts");
        }
    }

    private void Waterside(DetailMap map)
    {
        const double reach = 700;
        var pinned = map.PinnedWater();
        // every water within reach of a built-up tile, once; the ditches get their growth from the baker
        var chosen = new Dictionary<long, DetailMap.Shape>();
        foreach (var (i, j) in map.PinnedTiles())
        {
            double cx = GridX0 + TileM * i + TileM / 2, cy = GridY0 + TileM * j + TileM / 2;
            map.Block(i - 1, j - 1, 3);
            foreach (var poly in pinned.Near(cx - reach, cy - reach, cx + reach, cy + reach)
                .Concat(map.WaterNear(cx, cy, reach).Where(w => w.Rank == int.MaxValue)))
                if (poly.Kind is not ("zee" or "sloot") && !pinned.Twins.Contains(poly.Gid)) chosen.TryAdd(poly.Gid, poly);
        }
        // the questions of one outline need the tiles it lies in: outlines with the same tiles together
        foreach (var group in chosen.Values.GroupBy(p =>
        {
            int i0 = (int)Math.Floor((p.MinX - GridX0) / TileM), j0 = (int)Math.Floor((p.MinY - GridY0) / TileM);
            int i1 = (int)Math.Floor((p.MaxX - GridX0) / TileM), j1 = (int)Math.Floor((p.MaxY - GridY0) / TileM);
            return (I: i0, J: j0, Size: Math.Max(i1 - i0, j1 - j0) + 1);
        }).OrderBy(g => g.Key.I).ThenBy(g => g.Key.J).ThenBy(g => g.Key.Size))
        {
            map.Block(group.Key.I, group.Key.J, group.Key.Size);
            foreach (var poly in group)
            {
                // the water round it, from its own source: the city's rows or the streamed ones
                double cx = (poly.MinX + poly.MaxX) / 2, cy = (poly.MinY + poly.MaxY) / 2,
                    r = Math.Max(poly.MaxX - poly.MinX, poly.MaxY - poly.MinY) / 2 + 40;
                var index = poly.Rank == int.MaxValue
                    ? map.WaterNear(cx, cy, r).Where(w => w.Rank == int.MaxValue).ToList()
                    : pinned.Near(cx - r, cy - r, cx + r, cy + r);
                ShoreOf(map, poly, index);
            }
        }
    }
}
