using Gde.Game.Forum;
using Gde.Markt;
using Godot;

namespace Gde.Game.Markt;

internal enum Mat { Plain, Brick, Stone, Slate, Glass, Copper, Wood, Gilt }

internal enum Arch { Flat, Round, Pointed }

internal enum Fill { Window, Door, Open, Louvre, Blind }

/// <summary>An opening in a wall: its middle along the wall, width, sill, the height where its arch springs and what fills it.</summary>
internal readonly record struct Hole(double S, double W, double Sill, double Spring, Arch Arch = Arch.Pointed, Fill Fill = Fill.Window, int Mullions = 1)
{
    public double Top(double x) => Arch switch
    {
        Arch.Round => Spring + Math.Sqrt(Math.Max(0, W * W / 4 - x * x)),
        Arch.Pointed => Spring + Math.Sqrt(Math.Max(0, W * W - Math.Pow(Math.Abs(x) + W / 2, 2))),
        _ => Spring,
    };
}

/// <summary>
/// Builds one building in its own frame (x = u, y = height, z = v) into a single mesh. Without detail (the far mesh)
/// openings are flat panes and the small work is left out.
/// </summary>
internal sealed class Kit(bool detail)
{
    public static readonly Color Sand = C(0xd6c9a8), White = C(0xe8e2d2), Slate = C(0x565d66), Lead = C(0x767e85),
        Pane = C(0x33424e), Dark = C(0x1c1a19), Wood = C(0x4a3322), Gold = C(0xd9ae45), Copper = C(0x5f9c88);

    private readonly Mesher _mesh = new(false);

    public bool Detail => detail;

    public static Color C(uint rgb) => new((rgb << 8) | 0xff);

    public static Vector3 P(double u, double h, double v) => new((float)u, (float)h, (float)v);

    public static Vector3 P(At a, double h) => P(a.U, h, a.V);

    public MeshInstance3D? Instance(Material material) => _mesh.Instance(material);

    // the UVs are metres in the face: along its horizontal, and up its slope
    private static (Vector3 T, Vector3 B) Frame(Vector3 outward)
    {
        var t = Vector3.Up.Cross(outward);
        t = t.LengthSquared() < 1e-6f ? Vector3.Right : t.Normalized();
        var b = outward.Cross(t).Normalized();
        return (t, b.Y < 0 ? -b : b);
    }

    private static Vector2 Uv(Vector3 p, (Vector3 T, Vector3 B) f) => new(p.Dot(f.T), p.Dot(f.B));

    public void Tri(Vector3 a, Vector3 b, Vector3 c, Vector3 outward, Color colour, Mat mat = Mat.Plain)
    {
        var n = (b - a).Cross(c - a);
        if (n.LengthSquared() < 1e-9f) return;
        n = n.Normalized();
        if (n.Dot(outward) < 0) n = -n;
        var f = Frame(n);
        _mesh.Tri(a, b, c, n, colour, Uv(a, f), Uv(b, f), Uv(c, f), (float)mat);
    }

    public void Quad(Vector3 a, Vector3 b, Vector3 c, Vector3 d, Vector3 outward, Color colour, Mat mat = Mat.Plain)
    {
        Tri(a, b, c, outward, colour, mat);
        Tri(a, c, d, outward, colour, mat);
    }

    /// <summary>A box by the middle of its foot and its sizes, turned about the vertical.</summary>
    public void Box(double u, double h, double v, double lu, double lh, double lv, Color colour, Mat mat = Mat.Plain, double turn = 0)
    {
        var x = P(Math.Cos(turn), 0, Math.Sin(turn)) * (float)(lu / 2);
        var z = P(-Math.Sin(turn), 0, Math.Cos(turn)) * (float)(lv / 2);
        var up = P(0, lh, 0);
        var foot = P(u, h, v);
        Vector3[] c = [foot - x - z, foot + x - z, foot + x + z, foot - x + z];
        for (var i = 0; i < 4; i++)
        {
            Vector3 a = c[i], b = c[(i + 1) % 4];
            Quad(a, b, b + up, a + up, (a + b) / 2 - foot, colour, mat);
        }
        Quad(c[0] + up, c[1] + up, c[2] + up, c[3] + up, Vector3.Up, colour, mat);
        if (h > 1) Quad(c[0], c[1], c[2], c[3], Vector3.Down, colour, mat);
    }

    /// <summary>A beam with a square section between two points.</summary>
    public void Beam(Vector3 from, Vector3 to, float thick, Color colour, Mat mat = Mat.Plain)
    {
        var along = (to - from).Normalized();
        var side = along.Cross(Math.Abs(along.Y) > 0.9f ? Vector3.Right : Vector3.Up).Normalized() * thick / 2;
        var lift = side.Cross(along).Normalized() * thick / 2;
        Vector3[] c = [-side - lift, side - lift, side + lift, -side + lift];
        for (var i = 0; i < 4; i++)
        {
            Vector3 a = c[i], b = c[(i + 1) % 4];
            Quad(from + a, from + b, to + b, to + a, a + b, colour, mat);
        }
    }

    public static At[] Ngon(double u, double v, double apothem, int n, double phase = 0)
    {
        var r = apothem / Math.Cos(Math.PI / n);
        var points = new At[n];
        for (var i = 0; i < n; i++)
        {
            var a = phase + Math.PI / n + i * Math.Tau / n;
            points[i] = new(u + Math.Cos(a) * r, v + Math.Sin(a) * r);
        }
        return points;
    }

    public static At[] Rect(double u0, double u1, double v0, double v1) => [new(u0, v0), new(u1, v0), new(u1, v1), new(u0, v1)];

    public static double Length(At a, At b) => Math.Sqrt((b.U - a.U) * (b.U - a.U) + (b.V - a.V) * (b.V - a.V));

    public static At Lerp(At a, At b, double t) => new(a.U + (b.U - a.U) * t, a.V + (b.V - a.V) * t);

    private static double Area(At[] poly)
    {
        var area = 0.0;
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            area += a.U * b.V - b.U * a.V;
        }
        return area;
    }

    /// <summary>The outward direction of edge a-b of a ring.</summary>
    public static Vector3 Outward(At[] poly, At a, At b)
    {
        var sign = Area(poly) > 0 ? 1 : -1;
        var len = Math.Max(1e-6, Length(a, b));
        return P(sign * (b.V - a.V) / len, 0, -sign * (b.U - a.U) / len);
    }

    /// <summary>The walls of a ring; holes gives the openings of an edge (index, length).</summary>
    public void Walls(At[] poly, double h0, double h1, Color colour, Mat mat, Func<int, double, IReadOnlyList<Hole>?>? holes = null, Color? trim = null)
    {
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            var len = Length(a, b);
            if (len < 0.05) continue;
            Wall(a, b, Outward(poly, a, b), h0, h1, colour, mat, holes?.Invoke(i, len), trim ?? Sand);
        }
    }

    /// <summary>A wall from a to b with openings cut through it, their reveals, frames and filling.</summary>
    public void Wall(At a, At b, Vector3 outward, double h0, double h1, Color colour, Mat mat, IReadOnlyList<Hole>? holes, Color trim)
    {
        var len = Length(a, b);
        var along = P((b.U - a.U) / len, 0, (b.V - a.V) / len);
        var origin = P(a, 0);
        Vector3 At(double s, double h, double outBy = 0) => origin + along * (float)s + Vector3.Up * (float)h + outward * (float)outBy;
        void Panel(double s0, double s1, double low, double high)
        {
            if (s1 - s0 > 0.01 && high - low > 0.01) Quad(At(s0, low), At(s1, low), At(s1, high), At(s0, high), outward, colour, mat);
        }

        if (holes is null || holes.Count == 0)
        {
            Panel(0, len, h0, h1);
            return;
        }
        if (!detail)
        {
            Panel(0, len, h0, h1);
            foreach (var o in holes)
            {
                double s0 = o.S - o.W / 2, s1 = o.S + o.W / 2, top = o.Top(o.W / 4);
                var fill = o.Fill is Fill.Window ? Pane : o.Fill is Fill.Door ? Wood : Dark;
                Quad(At(s0, o.Sill, 0.06), At(s1, o.Sill, 0.06), At(s1, top, 0.06), At(s0, top, 0.06), outward, fill, o.Fill is Fill.Window ? Mat.Glass : Mat.Plain);
            }
            return;
        }
        var cursor = 0.0;
        foreach (var o in holes.OrderBy(o => o.S))
        {
            double left = Math.Max(cursor, o.S - o.W / 2), right = Math.Min(len, o.S + o.W / 2);
            if (right - left < 0.2) continue;
            Panel(cursor, left, h0, h1);
            cursor = right;
            var steps = o.Arch == Arch.Flat ? 1 : 10;
            var depth = o.Fill == Fill.Open ? 0.7 : o.Fill == Fill.Blind ? 0.18 : 0.34;
            double X(int k) => left + (right - left) * k / steps;
            double Top(int k) => Math.Min(h1, o.Top(X(k) - o.S));
            for (var k = 0; k < steps; k++)
            {
                double s0 = X(k), s1 = X(k + 1), t0 = Top(k), t1 = Top(k + 1);
                Panel(s0, s1, h0, o.Sill);
                Quad(At(s0, t0), At(s1, t1), At(s1, h1), At(s0, h1), outward, colour, mat);
                // the soffit of the arch
                Quad(At(s0, t0), At(s1, t1), At(s1, t1, -depth), At(s0, t0, -depth), Vector3.Down, trim.Darkened(0.2f), Mat.Plain);
                if (o.Fill is Fill.Window or Fill.Door or Fill.Louvre or Fill.Blind)
                {
                    var (fill, what) = o.Fill switch
                    {
                        Fill.Window => (Pane, Mat.Glass),
                        Fill.Door => (Wood, Mat.Wood),
                        Fill.Louvre => (Dark, Mat.Plain),
                        _ => (colour.Darkened(0.16f), mat),
                    };
                    Quad(At(s0, o.Sill, -depth), At(s1, o.Sill, -depth), At(s1, t1, -depth), At(s0, t0, -depth), outward, fill, what);
                }
                // the stone moulding round the arch, proud of the wall
                Beam(At(s0, t0 + 0.08, 0.05), At(s1, t1 + 0.08, 0.05), 0.18f, trim, Mat.Plain);
            }
            // sill and jambs
            Quad(At(left, o.Sill), At(right, o.Sill), At(right, o.Sill, -depth), At(left, o.Sill, -depth), Vector3.Up, trim, Mat.Plain);
            Quad(At(left, o.Sill), At(left, Top(0)), At(left, Top(0), -depth), At(left, o.Sill, -depth), along, trim.Darkened(0.12f), Mat.Plain);
            Quad(At(right, o.Sill), At(right, Top(steps)), At(right, Top(steps), -depth), At(right, o.Sill, -depth), -along, trim.Darkened(0.12f), Mat.Plain);
            foreach (var s in new[] { left - 0.07, right + 0.07 })
                Beam(At(s, o.Sill, 0.05), At(s, Math.Min(h1, o.Spring) + 0.1, 0.05), 0.16f, trim, Mat.Plain);
            var back = -depth + 0.06;
            switch (o.Fill)
            {
                case Fill.Window:
                    Beam(At(left - 0.1, o.Sill - 0.05, 0.08), At(right + 0.1, o.Sill - 0.05, 0.08), 0.16f, trim);
                    for (var k = 1; k <= o.Mullions; k++)
                    {
                        var s = left + (right - left) * k / (o.Mullions + 1);
                        Beam(At(s, o.Sill, back), At(s, Math.Min(h1, o.Top(s - o.S)) - 0.02, back), 0.09f, White);
                    }
                    if (o.Spring - o.Sill > 1.4) Beam(At(left, o.Spring, back), At(right, o.Spring, back), 0.1f, White);
                    break;
                case Fill.Door:
                    Beam(At(o.S, o.Sill, back), At(o.S, o.Spring, back), 0.07f, Dark);
                    Beam(At(left, o.Spring, back), At(right, o.Spring, back), 0.14f, trim);
                    foreach (var side in new[] { -0.16, 0.16 })
                        Beam(At(o.S + side, o.Sill + 1.05, back), At(o.S + side, o.Sill + 1.3, back), 0.06f, Gold, Mat.Gilt);
                    break;
                case Fill.Louvre:
                    for (var y = o.Sill + 0.35; y < o.Top(o.W / 4) - 0.1; y += 0.55)
                        Beam(At(left, y, -depth / 2), At(right, y, -depth / 2), 0.16f, C(0x6b6258));
                    break;
                case Fill.Open:
                    // the doors stand open against the sides of the passage; a step at the threshold
                    foreach (var (s, way) in new[] { (left + 0.05, along), (right - 0.05, -along) })
                        Quad(At(s, 0, -depth), At(s, o.Spring, -depth), At(s, o.Spring, -depth - (right - left) * 0.45), At(s, 0, -depth - (right - left) * 0.45), way, Wood, Mat.Wood);
                    Quad(At(left - 0.3, 0.035, 0.5), At(right + 0.3, 0.035, 0.5), At(right + 0.3, 0.035, -depth), At(left - 0.3, 0.035, -depth), Vector3.Up, C(0x9d968a), Mat.Stone);
                    break;
            }
        }
        Panel(cursor, len, h0, h1);
    }

    /// <summary>A moulding round a ring at a height, standing out from the walls.</summary>
    public void Band(At[] poly, double h, double high, double proud, Color colour, Mat mat = Mat.Plain)
    {
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            if (Length(a, b) < 0.3) continue;
            var outward = Outward(poly, a, b);
            var along = (P(b, 0) - P(a, 0)).Normalized() * (float)proud;
            Vector3 p = P(a, h) - along + outward * (float)proud, q = P(b, h) + along + outward * (float)proud, up = P(0, high, 0);
            Quad(p, q, q + up, p + up, outward, colour, mat);
            Quad(p + up, q + up, P(b, h + high), P(a, h + high), Vector3.Up, colour, mat);
            Quad(p, q, P(b, h), P(a, h), Vector3.Down, colour, mat);
        }
    }

    /// <summary>A flat cover over a ring.</summary>
    public void Cap(At[] poly, double h, Color colour, Mat mat = Mat.Plain)
    {
        var flat = poly.Select(p => new Vector2((float)p.U, (float)p.V)).ToArray();
        var index = Geometry2D.TriangulatePolygon(flat);
        for (var i = 0; i + 2 < index.Length; i += 3)
            Tri(P(poly[index[i]], h), P(poly[index[i + 1]], h), P(poly[index[i + 2]], h), Vector3.Up, colour, mat);
    }

    /// <summary>The sloping sides between a ring at one height and the same ring, scaled about a middle, higher up.</summary>
    public void Loft(At[] lower, double h0, At[] upper, double h1, Color colour, Mat mat)
    {
        for (var i = 0; i < lower.Length; i++)
        {
            var j = (i + 1) % lower.Length;
            var out2 = Outward(lower, lower[i], lower[j]);
            Quad(P(lower[i], h0), P(lower[j], h0), P(upper[j], h1), P(upper[i], h1), out2 + Vector3.Up * 0.3f, colour, mat);
        }
    }

    /// <summary>A round (n-sided) tapering body, closed on top.</summary>
    public void Drum(double u, double h, double v, double a0, double a1, double high, int n, Color colour, Mat mat = Mat.Plain)
    {
        At[] low = Ngon(u, v, a0, n), top = Ngon(u, v, Math.Max(0.001, a1), n);
        Loft(low, h, top, h + high, colour, mat);
        if (a1 > 0.05) Cap(top, h + high, colour, mat);
    }

    /// <summary>A pitched roof along the turned x axis, with its two end walls (from wallFrom up to the ridge).</summary>
    public void Gable(double u, double v, double turn, double len, double width, double eave, double rise, Color roof, Color wall, Mat wallMat, double wallFrom = double.NaN, bool ends = true)
    {
        var x = P(Math.Cos(turn), 0, Math.Sin(turn));
        var z = P(-Math.Sin(turn), 0, Math.Cos(turn));
        var mid = P(u, eave, v);
        Vector3 l = x * (float)(len / 2), w = z * (float)(width / 2), up = Vector3.Up * (float)rise;
        foreach (var side in new[] { -1f, 1f })
        {
            Quad(mid - l + w * side, mid + l + w * side, mid + l + up, mid - l + up, z * side + Vector3.Up, roof, Mat.Slate);
            if (!ends) continue;
            var end = mid + l * side;
            Tri(end - w, end + w, end + up, x * side, wall, wallMat);
            if (!double.IsNaN(wallFrom))
            {
                var down = Vector3.Up * (float)(wallFrom - eave);
                Quad(end - w + down, end + w + down, end + w, end - w, x * side, wall, wallMat);
            }
        }
        if (!detail) return;
        Beam(mid - l + up, mid + l + up, 0.28f, Lead);
        foreach (var side in new[] { -1f, 1f })
        {
            var end = mid + l * side + x * side * 0.05f;
            foreach (var s in new[] { -1f, 1f }) Beam(end + w * s, end + up, 0.22f, Sand);
        }
    }

    /// <summary>A hipped roof over a rectangle, the ridge along its longer side.</summary>
    public void Hip(double u0, double u1, double v0, double v1, double eave, double rise, Color roof)
    {
        double half = Math.Min(u1 - u0, v1 - v0) / 2, mu = (u0 + u1) / 2, mv = (v0 + v1) / 2;
        var alongU = u1 - u0 >= v1 - v0;
        var a = alongU ? P(u0 + half, eave + rise, mv) : P(mu, eave + rise, v0 + half);
        var b = alongU ? P(u1 - half, eave + rise, mv) : P(mu, eave + rise, v1 - half);
        Vector3 nw = P(u0, eave, v0), ne = P(u1, eave, v0), se = P(u1, eave, v1), sw = P(u0, eave, v1);
        if (alongU)
        {
            Quad(nw, ne, b, a, new(0, 1, -1), roof, Mat.Slate);
            Quad(sw, se, b, a, new(0, 1, 1), roof, Mat.Slate);
            Tri(nw, sw, a, new(-1, 1, 0), roof, Mat.Slate);
            Tri(ne, se, b, new(1, 1, 0), roof, Mat.Slate);
        }
        else
        {
            Quad(nw, sw, b, a, new(-1, 1, 0), roof, Mat.Slate);
            Quad(ne, se, b, a, new(1, 1, 0), roof, Mat.Slate);
            Tri(nw, ne, a, new(0, 1, -1), roof, Mat.Slate);
            Tri(sw, se, b, new(0, 1, 1), roof, Mat.Slate);
        }
        Beam(a, b, 0.3f, Lead);
        if (!detail) return;
        foreach (var (corner, end) in new[] { (nw, a), (sw, a), (ne, b), (se, b) }) Beam(corner, end, 0.2f, Lead);
    }

    /// <summary>A small pinnacle: a shaft with a pointed cap.</summary>
    public void Pinnacle(double u, double h, double v, double high, double size, Color colour)
    {
        Box(u, h, v, size, high * 0.55, size, colour, Mat.Stone);
        Box(u, h + high * 0.55, v, size * 1.35, high * 0.07, size * 1.35, colour, Mat.Stone);
        Drum(u, h + high * 0.62, v, size * 0.55, 0, high * 0.38, 4, colour, Mat.Stone);
    }

    /// <summary>A parapet of small posts with a rail along a ring.</summary>
    public void Balustrade(At[] poly, double h, double high, Color colour)
    {
        for (var i = 0; i < poly.Length; i++)
        {
            At a = poly[i], b = poly[(i + 1) % poly.Length];
            var len = Length(a, b);
            if (!detail)
            {
                Quad(P(a, h), P(b, h), P(b, h + high), P(a, h + high), Outward(poly, a, b), colour, Mat.Stone);
                continue;
            }
            Beam(P(a, h + high), P(b, h + high), 0.22f, colour);
            Beam(P(a, h + 0.08), P(b, h + 0.08), 0.2f, colour);
            var posts = Math.Max(1, (int)(len / 0.55));
            for (var k = 0; k <= posts; k++)
            {
                var at = Lerp(a, b, k / (double)posts);
                Beam(P(at, h), P(at, h + high), k % 6 == 0 ? 0.26f : 0.12f, colour);
            }
        }
    }

    /// <summary>A round column on a base with a capital.</summary>
    public void Column(double u, double v, double h0, double h1, double r, Color colour)
    {
        Box(u, h0, v, r * 2.8, 0.3, r * 2.8, colour, Mat.Stone);
        Drum(u, h0 + 0.3, v, r, r * 0.84, h1 - h0 - 0.75, detail ? 14 : 6, colour, Mat.Plain);
        Box(u, h1 - 0.45, v, r * 2.3, 0.2, r * 2.3, colour, Mat.Stone);
        Box(u, h1 - 0.25, v, r * 2.8, 0.25, r * 2.8, colour, Mat.Stone);
    }

    /// <summary>A standing figure on a plinth, a silhouette against the sky.</summary>
    public void Statue(double u, double h, double v, double turn, Color colour)
    {
        Box(u, h, v, 0.9, 0.5, 0.9, colour, Mat.Stone, turn);
        Drum(u, h + 0.5, v, 0.42, 0.24, 1.3, 7, colour);
        Drum(u, h + 1.8, v, 0.24, 0.3, 0.35, 7, colour);
        Drum(u, h + 2.15, v, 0.19, 0.16, 0.34, 7, colour);
        var side = P(-Math.Sin(turn), 0, Math.Cos(turn));
        Beam(P(u, h + 2.05, v) + side * 0.25f, P(u, h + 2.75, v) + side * 0.62f, 0.13f, colour);
        Beam(P(u, h + 2.0, v) - side * 0.25f, P(u, h + 1.3, v) - side * 0.45f, 0.13f, colour);
    }

    /// <summary>A round window or medallion on a face.</summary>
    public void Disc(Vector3 at, Vector3 outward, double r, Color colour, Mat mat = Mat.Plain)
    {
        outward = outward.Normalized();
        var t = Vector3.Up.Cross(outward).Normalized();
        var n = detail ? 16 : 8;
        for (var i = 0; i < n; i++)
        {
            double a = i * Math.Tau / n, b = (i + 1) * Math.Tau / n;
            Tri(at, at + t * (float)(Math.Cos(a) * r) + Vector3.Up * (float)(Math.Sin(a) * r), at + t * (float)(Math.Cos(b) * r) + Vector3.Up * (float)(Math.Sin(b) * r), outward, colour, mat);
        }
    }

    /// <summary>A round window with a stone ring.</summary>
    public void Rosette(Vector3 at, Vector3 outward, double r)
    {
        outward = outward.Normalized();
        Disc(at + outward * 0.05f, outward, r * 1.25, Sand);
        Disc(at + outward * 0.08f, outward, r, Pane, Mat.Glass);
    }

    /// <summary>The dial of a tower clock: blue with a gilt ring and hour marks. The hands move and are drawn apart.</summary>
    public void Dial(Vector3 at, Vector3 outward, double r)
    {
        outward = outward.Normalized();
        Disc(at + outward * 0.1f, outward, r * 1.13, Gold, Mat.Gilt);
        Disc(at + outward * 0.14f, outward, r, C(0x1d3254));
        if (!detail) return;
        var t = Vector3.Up.Cross(outward).Normalized();
        for (var i = 0; i < 12; i++)
        {
            var a = i * Math.Tau / 12;
            var way = t * (float)Math.Sin(a) + Vector3.Up * (float)Math.Cos(a);
            Beam(at + outward * 0.18f + way * (float)(r * 0.72), at + outward * 0.18f + way * (float)(r * 0.93), (float)(r * 0.07), Gold, Mat.Gilt);
        }
    }

    /// <summary>A small roofed window standing on a slope.</summary>
    public void Dormer(double u, double h, double v, double turn, double size = 1)
    {
        if (!detail) return;
        var front = P(Math.Cos(turn), 0, Math.Sin(turn));
        Box(u, h, v, 0.8 * size, 0.8 * size, 0.8 * size, C(0x6a7077), Mat.Slate, turn);
        Quad(P(u, h + 0.1, v) + front * (float)(0.42 * size) - front.Cross(Vector3.Up) * (float)(0.27 * size),
            P(u, h + 0.1, v) + front * (float)(0.42 * size) + front.Cross(Vector3.Up) * (float)(0.27 * size),
            P(u, h + 0.7 * size, v) + front * (float)(0.42 * size) + front.Cross(Vector3.Up) * (float)(0.27 * size),
            P(u, h + 0.7 * size, v) + front * (float)(0.42 * size) - front.Cross(Vector3.Up) * (float)(0.27 * size), front, Pane, Mat.Glass);
        Gable(u, v, turn, 1.0 * size, 1.0 * size, h + 0.8 * size, 0.55 * size, Slate, White, Mat.Plain);
    }
}
