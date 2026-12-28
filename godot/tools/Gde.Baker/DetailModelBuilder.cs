namespace Gde.Baker;

/// <summary>
/// The model builder of the JavaScript game (pixelart3d.js GeoBuilder) as far as the details need it: boxes, tubes, lofts and
/// three.js primitives in one colour each, placed in the world at once. Colours go through the soft world palette
/// (worldpalette.js) and are kept in bytes of linear light, as the game kept them.
/// </summary>
internal sealed partial class DetailParts
{
    private sealed class Builder(DetailParts parts, Matrix at, bool OnGround, bool TwoSided)
    {
        public void Add(Shape shape, int colour, Matrix? place = null)
        {
            var colored = Vertex(colour);
            var (mode, m) = (OnGround ? DetailParts.OnGround : AtHeight, place);
            P World(int i)
            {
                var p = at;
                if (m is not { } local) return p.Apply(shape.Positions, i);
                var mid = local.Apply(shape.Positions, i);
                return p.Apply([(float)mid.X, (float)mid.Up, (float)mid.Y], 0);
            }
            for (var i = 0; i + 2 < shape.Indices.Length; i += 3)
            {
                P a = World(shape.Indices[i]), b = World(shape.Indices[i + 1]), c = World(shape.Indices[i + 2]);
                parts.Triangle(Near, mode, a, b, c, colored);
                if (!TwoSided) continue;
                double ux = b.X - a.X, uy = b.Up - a.Up, uz = b.Y - a.Y, wx = c.X - a.X, wy = c.Up - a.Up, wz = c.Y - a.Y;
                double nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
                // floors are seen from above only, walls and cloth from both sides
                if (Math.Abs(ny) < 0.7 * Math.Sqrt(nx * nx + ny * ny + nz * nz)) parts.Triangle(Near, mode, a, c, b, colored);
            }
        }

        public void Box(double x, double y, double z, double sx, double sy, double sz, int colour, double roll = 0) =>
            Add(DetailParts.Box(1, 1, 1), colour, Turned(x, y, z, 0, 0, roll, sx, sy, sz));

        /// <summary>A prism without ends from a to b (pixelart3d.js tubeGeometry).</summary>
        public void Tube((double X, double Y, double Z) a, (double X, double Y, double Z) b, double from, double to, int sides, int colour)
        {
            double dx = b.X - a.X, dy = b.Y - a.Y, dz = b.Z - a.Z, length = Math.Sqrt(dx * dx + dy * dy + dz * dz);
            if (length == 0) length = 0.001;
            dx /= length;
            dy /= length;
            dz /= length;
            // Quaternion.setFromUnitVectors from the vertical
            var r = dy + 1;
            double qx = 0, qy = 0, qz = 1, qw = 0;
            if (r >= 2.220446049250313e-16) (qx, qy, qz, qw) = (dz, 0, -dx, r);
            var q = Math.Sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
            Add(Cylinder(to, from, length, sides, true), colour,
                Matrix.Compose((a.X + b.X) / 2, (a.Y + b.Y) / 2, (a.Z + b.Z) / 2, qx / q, qy / q, qz / q, qw / q, 1, 1, 1));
        }
    }

    // pixelart3d.js loftGeometry: rings of a hull from the keel up, each half long (d) and half wide (w)
    private static Shape Loft((double Up, double D, double W)[] rings, int sides, double phase, double front)
    {
        var all = rings.Select(r => Enumerable.Range(0, sides).Select(i =>
        {
            var t = phase + (double)i / sides * Math.PI * 2;
            double c = Math.Cos(t), s = Math.Sin(t);
            return new[] { (float)(c * r.D * (c > 0 ? front : 1)), (float)r.Up, (float)(s * r.W) };
        }).ToArray()).ToArray();
        var positions = new List<float>();
        for (var k = 0; k + 1 < all.Length; k++)
        {
            var (a, b) = (all[k], all[k + 1]);
            for (var i = 0; i < sides; i++)
            {
                var j = (i + 1) % sides;
                foreach (var corner in new[] { a[i], b[j], a[j], a[i], b[i], b[j] }) positions.AddRange(corner);
            }
        }
        return new([.. positions], [.. Enumerable.Range(0, positions.Count / 3)]);
    }

    private static int Shade(int hex, double f)
    {
        int Part(int shift) => (int)Math.Min(255, JsMath.Round(((hex >> shift) & 255) * f));
        return (Part(16) << 16) | (Part(8) << 8) | Part(0);
    }

    private static double ToLinear(int channel)
    {
        var c = channel / 255.0;
        return c < 0.04045 ? c * 0.0773993808 : Math.Pow(c * 0.9478672986 + 0.0521327014, 2.4);
    }

    // a colour of a model: the world palette, then a byte of linear light per channel
    private static uint Vertex(int hex)
    {
        var c = WorldColour(hex);
        double Kept(int shift) => (float)(JsMath.Round(ToLinear((c >> shift) & 255) * 255) / 255);
        return Packed(Kept(16), Kept(8), Kept(0));
    }

    // ---------------------------------------------------------------- worldpalette.js dsWereld at its subtle strength

    private static double Luma(double r, double g, double b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

    private static int WorldColour(int hex)
    {
        const double strength = 0.4;
        int r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
        int mx = Math.Max(r, Math.Max(g, b)), c = mx - Math.Min(r, Math.Min(g, b));
        var light = Luma(r, g, b);
        var saturation = mx != 0 ? (double)c / mx : 0;
        double hue = 0;
        if (c != 0)
        {
            hue = mx == r ? (double)(g - b) / c % 6 : mx == g ? (double)(b - r) / c + 2 : (double)(r - g) / c + 4;
            hue = (hue * 60 + 360) % 360;
        }
        // the role of the colour: the ink it leans to, how far, and at most how far
        (int Ink, double Weight, double Most) role;
        const int paper = 0xf3ead3, ink = 0x1d1b17, soft = 0x5e9771, water = 0x1f4654;
        if (saturation > 0.55 && light > 50)
        {
            if (hue is >= 35 and <= 70) role = (0xf9c80e, 0.5, 0.25);
            else if (hue <= 20 || hue >= 335) role = (0xe8505b, 0.5, 0.3);
            else return hex;
        }
        else if (light < 40 && saturation < 0.45) role = (ink, 0.9, 1);
        else if (hue is >= 70 and < 170 && saturation > 0.12) role = (soft, 0.7, 1);
        else if (hue is >= 170 and < 260 && saturation > 0.08) role = (water, 0.6, 1);
        else if (saturation < 0.1) role = (paper, 0.6, 1);
        else role = (paper, 0.8, 1);

        static double Lin(double v)
        {
            var x = v / 255;
            return x <= 0.04045 ? x / 12.92 : Math.Pow((x + 0.055) / 1.055, 2.4);
        }
        // the ink at the brightness of the colour, measured in linear light
        var source = Luma(Lin(r), Lin(g), Lin(b));
        double[] t = [Lin((role.Ink >> 16) & 255), Lin((role.Ink >> 8) & 255), Lin(role.Ink & 255)];
        var was = Luma(t[0], t[1], t[2]);
        if (was == 0) was = 1e-6;
        var o = t.Select(v => v * source / was).ToArray();
        for (var i = 0; i < 4; i++)
        {
            o = [.. o.Select(v => Math.Clamp(v, 0, 1))];
            var short_ = source - Luma(o[0], o[1], o[2]);
            if (Math.Abs(short_) < 0.0005) break;
            o = [.. o.Select(v => v + short_)];
        }
        var k = Math.Min(role.Most, strength * role.Weight);
        int Mix(int from, double to)
        {
            var x = Math.Clamp(to, 0, 1);
            var back = 255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.Pow(x, 1 / 2.4) - 0.055);
            return (int)Math.Clamp(JsMath.Round(from + (back - from) * k), 0, 255);
        }
        return (Mix(r, o[0]) << 16) | (Mix(g, o[1]) << 8) | Mix(b, o[2]);
    }
}
