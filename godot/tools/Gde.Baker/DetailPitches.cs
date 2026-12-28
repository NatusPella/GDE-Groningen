namespace Gde.Baker;

/// <summary>
/// Every football field: mown stripes and lines, goals, flags, dugouts and fence; the nets stay out. The layout of
/// soccerfieldgeo.js and the shapes of soccerfieldmesh.js. The turf lies on the terrain: the game lays a field flat and lifts
/// its players, here the walkers stay on the ground.
/// </summary>
internal sealed partial class DetailParts
{
    /// <summary>Centre, length, width, the turn of the length axis and 1 for artificial grass (game/voetbalvelden.json).</summary>
    private readonly record struct Pitch(double X, double Y, double L, double B, double A, int Kind)
    {
        public (double X, double Y) World(double u, double v)
        {
            double c = Math.Cos(A), s = Math.Sin(A);
            return (X + u * c - v * s, Y + u * s + v * c);
        }
    }

    private static readonly double[][] Grass = [[0.31, 0.49, 0.21], [0.36, 0.55, 0.25]];
    private static readonly double[][] Artificial = [[0.18, 0.5, 0.27], [0.2, 0.55, 0.3]];
    private static readonly double[] LinePaint = [0.96, 0.96, 0.93], Post = [0.96, 0.95, 0.9], Flag = [0.95, 0.75, 0.1],
        Bench = [0.25, 0.3, 0.42], Roof = [0.78, 0.8, 0.82], Fence = [0.55, 0.57, 0.6];
    private const double LineW = 0.12;

    private readonly record struct Line(double U0, double V0, double U1, double V1);

    // the colours are sRGB, the mesh holds linear ones
    private static uint Linear(double[] c) => Packed(Math.Pow(c[0], 2.2), Math.Pow(c[1], 2.2), Math.Pow(c[2], 2.2));

    // the game draws both sides of goals and furniture
    private void Prop(P a, P b, P c, P d, double[] colour)
    {
        var packed = Linear(colour);
        foreach (var (p, q, r) in new[] { (a, b, c), (a, c, d) })
        {
            Triangle(Small, OnGround, p, q, r, packed);
            Triangle(Small, OnGround, p, r, q, packed);
        }
    }

    // a box of eight corners whose axis follows the angle a
    private void Crate(double x, double y, double z0, double dx, double dy, double dz, double a, double[] colour)
    {
        double co = Math.Cos(a), si = Math.Sin(a), hx = dx / 2, hy = dy / 2;
        P At(double u, double v, double z) => new(x + u * co - v * si, z, y + u * si + v * co);
        P[] o = [At(-hx, -hy, z0), At(hx, -hy, z0), At(hx, hy, z0), At(-hx, hy, z0)];
        P[] t = [At(-hx, -hy, z0 + dz), At(hx, -hy, z0 + dz), At(hx, hy, z0 + dz), At(-hx, hy, z0 + dz)];
        Prop(t[0], t[3], t[2], t[1], colour);
        for (var i = 0; i < 4; i++)
        {
            var j = (i + 1) % 4;
            Prop(o[i], o[j], t[j], t[i], colour);
        }
    }

    /// <summary>A flat piece of a pitch, cut small so that every corner can lie on the terrain, a little above it, and wound to look up.</summary>
    private void Drape(P a, P b, P c, uint colour)
    {
        static double Flat(P e, P f) => JsMath.Hypot(f.X - e.X, f.Y - e.Y);
        // the longest side first
        var (p, q, r) = (a, b, c);
        if (Flat(b, c) > Flat(p, q)) (p, q, r) = (b, c, a);
        if (Flat(c, a) > Flat(p, q)) (p, q, r) = (c, a, b);
        if (JsMath.Hypot(q.X - p.X, q.Y - p.Y) > 8)
        {
            var m = new P((p.X + q.X) / 2, (p.Up + q.Up) / 2, (p.Y + q.Y) / 2);
            Drape(p, m, r, colour);
            Drape(m, q, r, colour);
            return;
        }
        var up = (b.Y - a.Y) * (c.X - a.X) - (b.X - a.X) * (c.Y - a.Y) > 0;
        // the lines stay above the mown stripes
        static P Raised(P p) => p with { Up = p.Up > 0.06 ? p.Up + 0.05 : p.Up + 0.02 };
        Triangle(Near, Following, Raised(a), Raised(up ? b : c), Raised(up ? c : b), colour);
    }

    // a quad of the turf
    private void Turf(P a, P b, P c, P d, double[] colour)
    {
        var packed = Linear(colour);
        Drape(a, b, c, packed);
        Drape(a, c, d, packed);
    }

    // a line from (u0, v0) to (u1, v1) as a flat strip
    private void Strip(Pitch field, Line s, double height, double width, double[] colour)
    {
        var (x0, z0) = field.World(s.U0, s.V0);
        var (x1, z1) = field.World(s.U1, s.V1);
        double dx = x1 - x0, dz = z1 - z0, l = JsMath.Hypot(dx, dz);
        if (l == 0) l = 1;
        double nx = -dz / l * (width / 2), nz = dx / l * (width / 2), ex = dx / l * (width / 2), ez = dz / l * (width / 2);
        Turf(new(x0 - ex + nx, height, z0 - ez + nz), new(x1 + ex + nx, height, z1 + ez + nz),
            new(x1 + ex - nx, height, z1 + ez - nz), new(x0 - ex - nx, height, z0 - ez - nz), colour);
    }

    private static void Arc(List<Line> lines, double cu, double cv, double r, double a0, double a1, int n)
    {
        for (var i = 0; i < n; i++)
        {
            double t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n;
            lines.Add(new(cu + r * Math.Cos(t0), cv + r * Math.Sin(t0), cu + r * Math.Cos(t1), cv + r * Math.Sin(t1)));
        }
    }

    private void Field(Pitch field)
    {
        var (_, _, length, width, angle, kind) = field;
        // the sizes of the adult field (105 x 68), shrinking with the youth and mini fields
        var s = Math.Min(length / 105, width / 68);
        bool senior = length >= 85, mini = length < 45;
        var penaltyD = Math.Max(4.5, Math.Min(16.5 * (length / 105), length * 0.2));
        var penaltyB = Math.Min(width * 0.78, Math.Max(12, 40.3 * (width / 68)));
        var goalD = Math.Max(2, Math.Min(5.5 * (length / 105), penaltyD * 0.45));
        var goalB = Math.Min(penaltyB * 0.7, Math.Max(6, 18.3 * (width / 68)));
        var (mouth, high) = senior ? (7.32, 2.44) : !mini ? (5.0, 2.0) : (3.0, 1.3);
        var penaltySpot = Math.Max(5, 11 * (length / 105));
        var circle = Math.Max(2.5, Math.Min(9.15 * s, width * 0.16));
        double hl = length / 2, hb = width / 2;

        var lines = new List<Line> { new(-hl, -hb, hl, -hb), new(hl, -hb, hl, hb), new(hl, hb, -hl, hb), new(-hl, hb, -hl, -hb), new(0, -hb, 0, hb) };
        Arc(lines, 0, 0, circle, 0, Math.PI * 2, 24);
        var spots = new List<(double U, double V)> { (0, 0) };
        foreach (var z in new[] { -1, 1 })
        {
            double u0 = z * hl, u1 = z * (hl - penaltyD), u2 = z * (hl - goalD);
            lines.Add(new(u1, -penaltyB / 2, u1, penaltyB / 2));
            lines.Add(new(u0, -penaltyB / 2, u1, -penaltyB / 2));
            lines.Add(new(u0, penaltyB / 2, u1, penaltyB / 2));
            lines.Add(new(u2, -goalB / 2, u2, goalB / 2));
            lines.Add(new(u0, -goalB / 2, u2, -goalB / 2));
            lines.Add(new(u0, goalB / 2, u2, goalB / 2));
            var ps = z * (hl - penaltySpot);
            spots.Add((ps, 0));
            if (mini) continue;
            // the half circle outside the penalty area
            double du = penaltyD - penaltySpot, half = Math.Acos(Math.Min(1, du / circle));
            if (!(circle > du + 0.3)) continue;
            if (z > 0) Arc(lines, ps, 0, circle, Math.PI - half, Math.PI + half, 8);
            else Arc(lines, ps, 0, circle, -half, half, 8);
        }

        // everything is built on flat ground; the baker puts it on the terrain
        const double g = 0, turf = g + 0.05, paint = g + 0.075;
        var palette = kind == 1 ? Artificial : Grass;
        // mown stripes along the length, with a rim of 2 m round it
        var n = Math.Max(4, (int)JsMath.Round((length + 4) / 5.5) & ~1);
        double stripe = (length + 4) / n, rimB = width / 2 + 2, rimL = length / 2 + 2;
        for (var i = 0; i < n; i++)
        {
            double u0 = -rimL + i * stripe, u1 = u0 + stripe;
            P At(double u, double v)
            {
                var (x, z) = field.World(u, v);
                return new(x, turf, z);
            }
            Turf(At(u0, -rimB), At(u1, -rimB), At(u1, rimB), At(u0, rimB), palette[i % 2]);
        }
        foreach (var line in lines) Strip(field, line, paint, LineW + 0.04, LinePaint);
        foreach (var (u, v) in spots) Strip(field, new(u - 0.18, v, u + 0.18, v), paint, 0.36, LinePaint);

        // goals: two posts and a bar
        foreach (var u in new[] { -hl, hl })
        {
            var half = mouth / 2;
            foreach (var side in new[] { -1, 1 })
            {
                var (px, pz) = field.World(u, side * half);
                Crate(px, pz, g, 0.12, 0.12, high, angle, Post);
            }
            var (lx, lz) = field.World(u, 0);
            Crate(lx, lz, g + high - 0.06, 0.1, mouth + 0.12, 0.12, angle, Post);
        }
        foreach (var (u, v) in new[] { (-hl, -hb), (-hl, hb), (hl, -hb), (hl, hb) })
        {
            var (fx, fz) = field.World(u, v);
            Crate(fx, fz, g, 0.04, 0.04, 1.5, angle, Post);
            Crate(fx, fz, g + 1.2, 0.34, 0.03, 0.26, angle, Flag);
        }
        if (!mini)
            foreach (var (bu, bv) in new[] { (-4.0, -(hb + 3.2)), (4.0, -(hb + 3.2)) })
            {
                var (bx, bz) = field.World(bu, bv);
                Crate(bx, bz, g + 0.35, 2.6, 0.5, 0.08, angle, Bench); // seat
                Crate(bx, bz, g + 0.45, 2.6, 0.06, 0.5, angle, Bench); // back, behind the sitters
                Crate(bx, bz, g + 2.05, 3, 1.5, 0.08, angle, Roof);
                foreach (var dx in new[] { -1.4, 1.4 })
                {
                    var (px, pz) = field.World(bu + dx, bv + Math.Sign(bv) * 0.6);
                    Crate(px, pz, g, 0.07, 0.07, 2.05, angle, Fence);
                }
            }
        // a fence along the side lines of artificial grass and sports parks; the goals stay free
        if ((kind == 1 || length >= 85) && !mini)
        {
            double e = hb + 5.5, w = hl + 5;
            foreach (var line in new[] { new Line(-w, -e, w, -e), new Line(-w, e, w, e) })
            {
                var (x0, z0) = field.World(line.U0, line.V0);
                var (x1, z1) = field.World(line.U1, line.V1);
                double l = JsMath.Hypot(x1 - x0, z1 - z0), a = Math.Atan2(z1 - z0, x1 - x0);
                var k = Math.Max(1, (int)JsMath.Round(l / 5));
                for (var i = 0; i <= k; i++) Crate(x0 + (x1 - x0) * i / k, z0 + (z1 - z0) * i / k, g, 0.07, 0.07, 1.1, a, Fence);
                foreach (var h in new[] { 0.55, 1.05 }) Crate((x0 + x1) / 2, (z0 + z1) / 2, g + h, l, 0.04, 0.04, a, Fence);
            }
        }
        Count("soccerFields");
    }
}
