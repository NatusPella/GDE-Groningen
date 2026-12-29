namespace Gde.Baker.Models;

/// <summary>A frame of landmarks3d.js: u along (Ux, Uy), v to its left, with the extent of the points it was made of.</summary>
internal sealed class MapFrame
{
    public double Ux, Uy, Rot, U0, U1, V0, V1, Area;

    public MapFrame(double ux, double uy, IReadOnlyList<V2>? points = null)
    {
        (Ux, Uy, Rot) = (ux, uy, Jm.Atan2(uy, ux));
        if (points is null) return;
        U0 = V0 = double.PositiveInfinity;
        U1 = V1 = double.NegativeInfinity;
        foreach (var p in points)
        {
            double u = U(p.X, p.Y), v = V(p.X, p.Y);
            U0 = Math.Min(U0, u);
            U1 = Math.Max(U1, u);
            V0 = Math.Min(V0, v);
            V1 = Math.Max(V1, v);
        }
    }

    public V2 P(double u, double v) => new(u * Ux - v * Uy, u * Uy + v * Ux);

    public double U(double x, double y) => x * Ux + y * Uy;

    public double V(double x, double y) => -x * Uy + y * Ux;

    /// <summary>minAreaFrame: the frame of the smallest box along an edge, u the long axis.</summary>
    public static MapFrame MinArea(IReadOnlyList<V2> points)
    {
        MapFrame? best = null;
        for (var i = 0; i < points.Count; i++)
        {
            V2 a = points[i], b = points[(i + 1) % points.Count];
            var len = Jm.Hypot(b.X - a.X, b.Y - a.Y);
            if (len < 2) continue;
            var f = new MapFrame((b.X - a.X) / len, (b.Y - a.Y) / len, points);
            f.Area = (f.U1 - f.U0) * (f.V1 - f.V0);
            if (best is null || f.Area < best.Area) best = f;
        }
        if (best!.U1 - best.U0 < best.V1 - best.V0) best = new MapFrame(-best.Uy, best.Ux, points);
        return best;
    }
}

/// <summary>An edge of landmarks3d.js edgesOf: from A to B, T along it, N outward.</summary>
internal sealed record MapEdge(V2 A, V2 B, double Len, double Tx, double Ty, double Nx, double Ny);

/// <summary>The helpers of landmarks3d.js (LM) the market buildings use, without levels of detail and night windows.</summary>
internal static class MarketKit
{
    public const int Plain = 0, Brick = 1, Glass = 2, Metal = 3, Tile = 4, Lit = 5;
    public const int Stone = 0xd9ccae, GlassColour = 0x2d3b44, GlassLight = 0x5d7480;

    private static V3 W(V2 p, double h) => new(p.X, h, p.Y);

    private static int PaneGroup(double x, double y, double z) => Jm.Hash2(x * 0.71 + y * 1.37, z * 0.53 - y * 0.29) < 0.36 ? Lit : Glass;

    public static void Obox(GeoBuilder b, double cx, double cy, double y0, double sx, double sy, double h, double rot, int colour, int group)
    {
        double c = Jm.Cos(rot), s = Jm.Sin(rot), hx = sx / 2, hy = sy / 2;
        var f = Jm.Hash2(cx * 1.7 + 3.2, cy * 1.3 + y0 * 0.7 + sx * 0.11);
        double jx = (f - 0.5) * 0.004, jz = (f * 13.7 % 1 - 0.5) * 0.004;
        cx += jx;
        cy += jz;
        V3 P(double a, double o, double y) => new(cx + a * c - o * s, y, cy + a * s + o * c);
        var y1 = y0 + h;
        V3[] p = [P(-hx, -hy, y0), P(hx, -hy, y0), P(hx, hy, y0), P(-hx, hy, y0)];
        V3[] q = [P(-hx, -hy, y1), P(hx, -hy, y1), P(hx, hy, y1), P(-hx, hy, y1)];
        for (var i = 0; i < 4; i++)
        {
            var j = (i + 1) % 4;
            b.Quad(p[i], p[j], q[j], q[i], colour, group);
        }
        b.Quad(q[0], q[1], q[2], q[3], colour, group);
    }

    /// <summary>A shape turned about y (three.js makeRotationY(-rot)) and moved (prism).</summary>
    public static void Prism(GeoBuilder b, List<V3> corners, double x, double y, double z, double rot, int colour, int group)
    {
        double c = Jm.Cos(-rot), s = Jm.Sin(-rot);
        b.Geo(corners.Select(v => new V3(c * v.X + s * v.Z + x, v.Y + y, -s * v.X + c * v.Z + z)).ToList(), (Matrix4?)null, colour, group);
    }

    public static void Cone(GeoBuilder b, double x, double y, double z, double r, double h, int sides, int colour, int group, double rot = 0) =>
        Prism(b, Shapes.Cone(r, h, sides, 1, true), x, y + h / 2, z, rot + Jm.Pi / sides, colour, group);

    /// <summary>The half disc of an arch: a half cylinder stood up in the plane of the wall.</summary>
    public static void HalfDisc(GeoBuilder b, double radius, double depth, int sides, double rot, double x, double y, double z, int colour, int group)
    {
        double half = Jm.Pi / 2, c1 = Jm.Cos(half), s1 = Jm.Sin(half), c = Jm.Cos(-rot), s = Jm.Sin(-rot);
        var corners = Shapes.Cylinder(radius, radius, depth, sides, 1, false, 0, Jm.Pi).Select(v =>
        {
            var a = new V3(c1 * v.X + s1 * v.Z, v.Y, -s1 * v.X + c1 * v.Z); // rotation y
            var m = new V3(a.X, c1 * a.Y - s1 * a.Z, s1 * a.Y + c1 * a.Z); // rotation x
            return new V3(c * m.X + s * m.Z + x, m.Y + y, -s * m.X + c * m.Z + z);
        }).ToList();
        b.Geo(corners, (Matrix4?)null, colour, group);
    }

    private static double RingArea(IReadOnlyList<V2> r)
    {
        double a = 0;
        for (var i = 0; i < r.Count; i++)
        {
            V2 p = r[i], q = r[(i + 1) % r.Count];
            a += p.X * q.Y - q.X * p.Y;
        }
        return a / 2;
    }

    public static void Cap(GeoBuilder b, IReadOnlyList<V2> ring, Func<V2, double> y, int colour, int group)
    {
        foreach (var (p, q, r) in Earcut.Triangulate(ring)) b.Tri(W(p, y(p)), W(q, y(q)), W(r, y(r)), colour, group);
    }

    public static void Walls(GeoBuilder b, IReadOnlyList<V2> ring, double y0, Func<V2, double> y, int colour, int group)
    {
        for (var i = 0; i < ring.Count; i++)
        {
            V2 p = ring[i], q = ring[(i + 1) % ring.Count];
            b.Quad(W(p, y0), W(q, y0), W(q, y(q)), W(p, y(p)), colour, group);
        }
    }

    private static List<V2> Clip(IReadOnlyList<V2> ring, Func<V2, double> f)
    {
        var result = new List<V2>();
        for (var i = 0; i < ring.Count; i++)
        {
            V2 a = ring[i], b = ring[(i + 1) % ring.Count];
            double fa = f(a), fb = f(b);
            if (fa >= 0) result.Add(a);
            if ((fa >= 0) != (fb >= 0))
            {
                var t = fa / (fa - fb);
                result.Add(new(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t));
            }
        }
        return result;
    }

    /// <summary>polyGableRoof: a pitched roof over a footprint with the walls rising to it; returns the ridge height.</summary>
    public static double GableRoof(GeoBuilder b, IReadOnlyList<V2> ring, MapFrame f, double eave, double maxRise, double pitch, int roof, int wall)
    {
        double vm = (f.V0 + f.V1) / 2, half = (f.V1 - f.V0) / 2;
        var k = Math.Min(Math.Tan(pitch * Jm.Pi / 180), maxRise / half);
        double Y(V2 p) => eave + k * (half - Math.Abs(f.V(p.X, p.Y) - vm));
        Walls(b, ring, 0, Y, wall, Brick);
        foreach (var s in (ReadOnlySpan<int>)[1, -1])
        {
            var side = s;
            var h = Clip(ring, p => side * (f.V(p.X, p.Y) - vm));
            if (h.Count >= 3) Cap(b, h, Y, roof, Tile);
        }
        return eave + k * half;
    }

    public static List<MapEdge> Edges(IReadOnlyList<V2> ring)
    {
        var sign = RingArea(ring) >= 0 ? 1 : -1;
        var result = new List<MapEdge>();
        for (var i = 0; i < ring.Count; i++)
        {
            V2 a = ring[i], b = ring[(i + 1) % ring.Count];
            double dx = b.X - a.X, dy = b.Y - a.Y, len = Jm.Hypot(dx, dy);
            if (len < 0.05) continue;
            result.Add(new(a, b, len, dx / len, dy / len, sign * dy / len, -sign * dx / len));
        }
        return result;
    }

    /// <summary>A box on the outside face of an edge: t metres along it, out proud of the wall.</summary>
    public static void Ebox(GeoBuilder b, MapEdge e, double t, double y0, double w, double h, double d, int colour, int group, double outward = 0)
    {
        var off = outward + d / 2;
        Obox(b, e.A.X + e.Tx * t + e.Nx * off, e.A.Y + e.Ty * t + e.Ny * off, y0, w, d, h, Jm.Atan2(e.Ty, e.Tx), colour, group);
    }

    /// <summary>A round-headed window (the pointed kind is not used by the market buildings).</summary>
    public static void ArchWindow(GeoBuilder b, MapEdge e, double t, double y0, double w, double h, int frame, double outward = 0)
    {
        double x = e.A.X + e.Tx * t + e.Nx * (outward + 0.09), z = e.A.Y + e.Ty * t + e.Ny * (outward + 0.09);
        var pane = PaneGroup(x, y0, z);
        Ebox(b, e, t, y0 - 0.15, w + 0.36, h + 0.2, 0.06, frame, Plain, outward + 0.02);
        Ebox(b, e, t, y0, w, h, 0.06, GlassColour, pane, outward + 0.06);
        var rot = Jm.Atan2(e.Ty, e.Tx);
        var r = w / 2;
        HalfDisc(b, r + 0.18, 0.06, 4, rot, x, y0 + h, z, frame, Plain);
        double x2 = e.A.X + e.Tx * t + e.Nx * (outward + 0.12), z2 = e.A.Y + e.Ty * t + e.Ny * (outward + 0.12);
        HalfDisc(b, r, 0.06, 4, rot, x2, y0 + h, z2, GlassColour, pane);
    }

    public static List<double> Slots(double len, double spacing, double margin)
    {
        var n = (int)Math.Floor((len - margin * 2) / spacing);
        if (n <= 0) return [];
        var step = (len - margin * 2) / n;
        return Enumerable.Range(0, n).Select(i => margin + step * (i + 0.5)).ToList();
    }

    public static void Band(GeoBuilder b, List<MapEdge> edges, double y, double h, double d, int colour, int group = Plain)
    {
        const double sink = 0.03;
        foreach (var e in edges)
            if (e.Len > 0.6) Ebox(b, e, e.Len / 2, y, e.Len + 0.02, h, d + sink, colour, group, -sink);
    }
}
