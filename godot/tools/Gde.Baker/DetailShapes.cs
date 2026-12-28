using System.Text;

namespace Gde.Baker;

/// <summary>
/// The few things of three.js the details need (ADR 0112): its box and cylinder, a placement matrix and the turning of a
/// mesh into triangles, with the same order of corners and the same arithmetic (positions as floats, matrices in doubles),
/// so the bytes are those the
/// JavaScript builders wrote. Also the sign and instance records of the detail file.
/// </summary>
internal sealed partial class DetailParts
{
    private sealed record Shape(float[] Positions, int[] Indices, float[]? Colors = null);

    /// <summary>A placement: rows of a 3 x 4 matrix (columns of three.js are E0..E2, E4..E6, E8..E10, E12..E14).</summary>
    private readonly record struct Matrix(double E0, double E1, double E2, double E4, double E5, double E6, double E8, double E9, double E10,
        double E12, double E13, double E14)
    {
        /// <summary>Matrix4.compose with a turn about the vertical axis (rotation.y).</summary>
        public static Matrix Place(double x, double y, double z, double turn = 0, double sx = 1, double sy = 1, double sz = 1) =>
            Compose(x, y, z, 0, Math.Sin(turn / 2), 0, Math.Cos(turn / 2), sx, sy, sz);

        public static Matrix Compose(double px, double py, double pz, double x, double y, double z, double w, double sx, double sy, double sz)
        {
            double x2 = x + x, y2 = y + y, z2 = z + z;
            double xx = x * x2, xy = x * y2, xz = x * z2;
            double yy = y * y2, yz = y * z2, zz = z * z2;
            double wx = w * x2, wy = w * y2, wz = w * z2;
            return new((1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx,
                (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy,
                (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz,
                px, py, pz);
        }

        /// <summary>The child's matrix in the world of its parent.</summary>
        public static Matrix operator *(Matrix a, Matrix b) => new(
            a.E0 * b.E0 + a.E4 * b.E1 + a.E8 * b.E2, a.E1 * b.E0 + a.E5 * b.E1 + a.E9 * b.E2, a.E2 * b.E0 + a.E6 * b.E1 + a.E10 * b.E2,
            a.E0 * b.E4 + a.E4 * b.E5 + a.E8 * b.E6, a.E1 * b.E4 + a.E5 * b.E5 + a.E9 * b.E6, a.E2 * b.E4 + a.E6 * b.E5 + a.E10 * b.E6,
            a.E0 * b.E8 + a.E4 * b.E9 + a.E8 * b.E10, a.E1 * b.E8 + a.E5 * b.E9 + a.E9 * b.E10, a.E2 * b.E8 + a.E6 * b.E9 + a.E10 * b.E10,
            a.E0 * b.E12 + a.E4 * b.E13 + a.E8 * b.E14 + a.E12, a.E1 * b.E12 + a.E5 * b.E13 + a.E9 * b.E14 + a.E13,
            a.E2 * b.E12 + a.E6 * b.E13 + a.E10 * b.E14 + a.E14);

        public P Apply(float[] p, int i)
        {
            double x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2];
            return new(E0 * x + E4 * y + E8 * z + E12, E1 * x + E5 * y + E9 * z + E13, E2 * x + E6 * y + E10 * z + E14);
        }
    }

    /// <summary>Every triangle of a mesh with a plain material: one colour, times the colour of the first corner if it has them.</summary>
    private void Capture(Shape shape, in Matrix at, uint colour, byte layer, byte mode = OnGround)
    {
        for (var i = 0; i + 2 < shape.Indices.Length; i += 3)
        {
            int a = shape.Indices[i], b = shape.Indices[i + 1], c = shape.Indices[i + 2];
            var own = shape.Colors is { } col ? Packed(col[3 * a], col[3 * a + 1], col[3 * a + 2]) : colour;
            Triangle(layer, mode, at.Apply(shape.Positions, a), at.Apply(shape.Positions, b), at.Apply(shape.Positions, c), own);
        }
    }

    // BoxGeometry
    private static Shape Box(double width, double height, double depth)
    {
        var positions = new List<float>(72);
        var indices = new List<int>(36);
        void Plane(int u, int v, int w, double udir, double vdir, double wide, double high, double deep)
        {
            var first = positions.Count / 3;
            Span<double> corner = stackalloc double[3];
            for (var iy = 0; iy < 2; iy++)
                for (var ix = 0; ix < 2; ix++)
                {
                    corner[u] = (ix * wide - wide / 2) * udir;
                    corner[v] = (iy * high - high / 2) * vdir;
                    corner[w] = deep / 2;
                    foreach (var n in corner) positions.Add((float)n);
                }
            indices.AddRange([first, first + 2, first + 1, first + 2, first + 3, first + 1]);
        }
        Plane(2, 1, 0, -1, -1, depth, height, width);
        Plane(2, 1, 0, 1, -1, depth, height, -width);
        Plane(0, 2, 1, 1, 1, width, depth, height);
        Plane(0, 2, 1, 1, -1, width, depth, -height);
        Plane(0, 1, 2, 1, -1, width, height, depth);
        Plane(0, 1, 2, -1, -1, width, height, -depth);
        return new([.. positions], [.. indices]);
    }

    // CylinderGeometry with one height segment and closed ends; a top radius of 0 is ConeGeometry
    private static Shape Cylinder(double top, double bottom, double height, int radial, bool open = false)
    {
        var positions = new List<float>();
        var indices = new List<int>();
        var half = height / 2;
        void Vertex(double x, double y, double z) => positions.AddRange([(float)x, (float)y, (float)z]);
        for (var y = 0; y <= 1; y++)
        {
            double radius = y * (bottom - top) + top;
            for (var x = 0; x <= radial; x++)
            {
                var theta = (double)x / radial * (Math.PI * 2);
                Vertex(radius * Math.Sin(theta), -y * height + half, radius * Math.Cos(theta));
            }
        }
        for (var x = 0; x < radial; x++)
        {
            int a = x, b = radial + 1 + x, c = radial + 2 + x, d = x + 1;
            // a cone keeps its flat triangles at the top, as three.js 0.160 does
            indices.AddRange([a, b, d, b, c, d]);
        }
        foreach (var upper in open ? (ReadOnlySpan<bool>)[] : [true, false])
        {
            var radius = upper ? top : bottom;
            if (radius <= 0) continue;
            var sign = upper ? 1 : -1;
            var centre = positions.Count / 3;
            for (var x = 1; x <= radial; x++) Vertex(0, half * sign, 0);
            var rim = positions.Count / 3;
            for (var x = 0; x <= radial; x++)
            {
                var theta = (double)x / radial * (Math.PI * 2);
                Vertex(radius * Math.Sin(theta), half * sign, radius * Math.Cos(theta));
            }
            for (var x = 0; x < radial; x++)
                indices.AddRange(upper ? [rim + x, rim + x + 1, centre + x] : [rim + x + 1, rim + x, centre + x]);
        }
        return new([.. positions], [.. indices]);
    }

    // ---------------------------------------------------------------- records

    private BinaryWriter Record(byte kind)
    {
        var writer = new BinaryWriter(_records, Encoding.UTF8, true);
        writer.Write(kind);
        _recordCount++;
        return writer;
    }

    /// <summary>A line of text facing the direction (nx, ny) on the map.</summary>
    private void Sign(double x, double y, double height, double nx, double ny, double size, double width, int colour, string words)
    {
        using var w = Record(3);
        w.Write(x);
        w.Write(y);
        w.Write((float)height);
        w.Write((float)nx);
        w.Write((float)ny);
        w.Write((float)size);
        w.Write((float)width);
        w.Write(FromHex(colour));
        w.Write(words);
    }
}
