namespace Gde.Baker;

/// <summary>
/// The platforms (perrons3d.js): of its meshes the walking floor, the guard rails, the posts at the ramp feet and the masts of
/// the boards, and over the foot of every stair a blue board with where it leads. The other faces carry a texture in the
/// JavaScript game and are not in the file.
/// </summary>
internal sealed partial class DetailParts
{
    // Float32BufferAttribute: the corners are floats before anything is computed with them
    private static P Stored(double x, double up, double y) => new((float)x, (float)up, (float)y);

    // a double-sided face: floors are seen from above only, walls from both sides
    private void TwoSided(P a, P b, P c, uint colour)
    {
        Triangle(Near, OnGround, a, b, c, colour);
        double ux = b.X - a.X, uy = b.Up - a.Up, uz = b.Y - a.Y, wx = c.X - a.X, wy = c.Up - a.Up, wz = c.Y - a.Y;
        double nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        if (Math.Abs(ny) < 0.7 * Math.Sqrt(nx * nx + ny * ny + nz * nz)) Triangle(Near, OnGround, a, c, b, colour);
    }

    private void Platforms(List<Perron> rows)
    {
        if (rows.Count == 0) return;
        var floor = new List<P>();
        var rails = new List<P>();
        var masts = new List<(double X, double Up, double Y)>();
        var posts = new List<(double X, double Up, double Y)>();
        static void Quads(List<P> list, P a, P b, P c, P d) => list.AddRange([a, b, c, a, c, d]);
        foreach (var row in rows)
        {
            var line = row.Line;
            var left = new List<P>();
            var right = new List<P>();
            for (var i = 0; i < line.Length; i++)
            {
                double[] a = line[Math.Max(0, i - 1)], b = line[Math.Min(line.Length - 1, i + 1)];
                double dx = b[0] - a[0], dy = b[1] - a[1], l = JsMath.Hypot(dx, dy);
                if (l == 0) l = 1;
                double nx = -dy / l, ny = dx / l, half = line[i][2], z = line[i][3];
                left.Add(Stored(line[i][0] + nx * half, z, line[i][1] + ny * half));
                right.Add(Stored(line[i][0] - nx * half, z, line[i][1] - ny * half));
            }
            for (var i = 0; i + 1 < line.Length; i++) Quads(floor, left[i], left[i + 1], right[i + 1], right[i]);
            foreach (var ramp in row.Ramps)
            {
                double ax = ramp.Ax, ay = ramp.Ay, length = JsMath.Hypot(ramp.Bx - ax, ramp.By - ay);
                double ux = (ramp.Bx - ax) / length, uy = (ramp.By - ay) / length, nx = -uy, ny = ux, half = ramp.Width;
                P At(double s, double o, double z) => Stored(ax + ux * s + nx * o, z, ay + uy * s + ny * o);
                double ZAt(double s) => ramp.Za + (ramp.Zb - ramp.Za) * (s / length);
                var height = ramp.Za - ramp.Zb;
                var steps = ramp.Stairs ? (int)Math.Max(4, JsMath.Round(height / 0.18)) : 0;
                if (steps > 0)
                {
                    for (var k = 0; k < steps; k += 2)
                    {
                        double s0 = length * k / steps, s1 = length * (k + 1) / steps;
                        var top = (ZAt(s0) - 0.0 + ZAt(s1)) / 2 + 0.02;
                        Quads(floor, At(s0, -half, top), At(s1, -half, top), At(s1, half, top), At(s0, half, top));
                    }
                }
                else Quads(floor, At(0, -half, ramp.Za), At(length, -half, ramp.Zb), At(length, half, ramp.Zb), At(0, half, ramp.Za));
                foreach (var o in (ReadOnlySpan<double>)[-half, half])
                {
                    var n = (int)Math.Max(2, JsMath.Round(length / 3));
                    for (var k = 0; k < n; k++)
                    {
                        double s0 = length * k / n, s1 = length * (k + 1) / n;
                        Quads(rails, At(s0, o, ZAt(s0)), At(s1, o, ZAt(s1)), At(s1, o, ZAt(s1) + 0.9), At(s0, o, ZAt(s0) + 0.9));
                    }
                }
                foreach (var o in (ReadOnlySpan<double>)[-half - 0.1, half + 0.1]) masts.Add((ramp.Bx + nx * o, 1.6, ramp.By + ny * o));
            }
        }
        // perrons.js addWalls: the posts at the foot of the stairs
        const double gap = 0.75;
        foreach (var row in rows)
        {
            if (row.Line.Length < 2) continue;
            foreach (var ramp in row.Ramps)
            {
                var length = JsMath.Hypot(ramp.Bx - ramp.Ax, ramp.By - ramp.Ay);
                if (length < 1e-3) continue;
                double ux = (ramp.Bx - ramp.Ax) / length, uy = (ramp.By - ramp.Ay) / length, half = ramp.Width != 0 ? ramp.Width : 1.6;
                double[] offsets = half > 1.4 ? [gap, -gap, half - 0.15, -(half - 0.15)] : [gap, -gap];
                foreach (var s in offsets) posts.Add((ramp.Bx + -uy * s, 0.45, ramp.By + ux * s));
            }
        }
        uint floorColour = FromHex(0x9c9a94), railColour = FromHex(0x2f3e36);
        for (var i = 0; i < floor.Count; i += 3) TwoSided(floor[i], floor[i + 1], floor[i + 2], floorColour);
        for (var i = 0; i < rails.Count; i += 3) TwoSided(rails[i], rails[i + 1], rails[i + 2], railColour);
        // the instance matrices hold floats
        void Instances(Shape shape, List<(double X, double Up, double Y)> spots, int colour)
        {
            foreach (var (x, up, y) in spots) Capture(shape, Matrix.Place((float)x, (float)up, (float)y), FromHex(colour), Near);
        }
        Instances(Cylinder(0.11, 0.11, 0.9, 8), posts, 0xe3b81f);
        Instances(Cylinder(0.08, 0.08, 3.2, 6), masts, 0x3a3d40);
    }

    private void PlatformBoards(List<Perron> rows)
    {
        Counts["platformRows"] = Counts.GetValueOrDefault("platformRows") + rows.Count;
        foreach (var row in rows)
            foreach (var ramp in row.Ramps)
            {
                double ax = ramp.Ax, ay = ramp.Ay, bx = ramp.Bx, by = ramp.By, length = JsMath.Hypot(bx - ax, by - ay);
                if (length == 0) length = 1;
                double ux = (bx - ax) / length, uy = (by - ay) / length, nx = -uy, ny = ux;
                // the board over the foot of the stair, blue with the name of the platform
                foreach (var s in (ReadOnlySpan<int>)[1, -1])
                {
                    var half = ramp.Width + 0.3;
                    P At(double o, double z) => new(bx + nx * o + ux * 0.02 * s, z, by + ny * o + uy * 0.02 * s);
                    Quad(Near, OnGround, At(half * s, 2.65), At(-half * s, 2.65), At(-half * s, 3.35), At(half * s, 3.35), FromHex(0x1f4e9a));
                    Sign(bx + ux * 0.05 * s, by + uy * 0.05 * s, 3, ux * s, uy * s, 0.3, half * 1.9, 0xffffff,
                        $"Naar {(row.Name.Length > 0 ? row.Name : "Perron").ToLowerInvariant()}");
                }
            }
    }
}
