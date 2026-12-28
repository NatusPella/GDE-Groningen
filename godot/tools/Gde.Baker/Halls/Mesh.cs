using Gde.Baker.Interiors;

namespace Gde.Baker.Halls;

/// <summary>One corner of a triangle of a hall: its place in the world, its colour in linear light and the material group
/// (0 solid, 1 lamp).</summary>
internal readonly record struct Vert(double X, double Y, double Z, double R, double G, double B, byte Group);

/// <summary>The world colour (worldpalette.js dsWereld at the default strength) and the colour spaces of three.js.</summary>
internal static class Colour
{
    private const double Mix = 0.4;
    private static readonly Dictionary<int, int> Cache = [];

    public static double ToLinear(double c) => c < 0.04045 ? c * 0.0773993808 : Math.Pow(c * 0.9478672986 + 0.0521327014, 2.4);

    /// <summary>Linear light back to sRGB, as halls.bin stores it.</summary>
    public static int Stored(double v) => (int)Js.Round(255 * Math.Max(0, Math.Min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * Math.Pow(v, 1 / 2.4) - 0.055)));

    public static (double R, double G, double B) Linear(int hex) =>
        (ToLinear(((hex >> 16) & 255) / 255.0), ToLinear(((hex >> 8) & 255) / 255.0), ToLinear((hex & 255) / 255.0));

    private sealed record Role(int Target, double Weight, bool Luma, double Max = 1);

    private const int Paper = 0xf3ead3, Ink = 0x1d1b17, Yellow = 0xf9c80e, Pink = 0xe8505b, SoftGreen = 0x5e9771, Water = 0x1f4654;

    private static Role? RoleOf(int hex)
    {
        double r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
        double mx = Math.Max(r, Math.Max(g, b)), mn = Math.Min(r, Math.Min(g, b)), c = mx - mn;
        var light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        var s = mx != 0 ? c / mx : 0;
        double h = 0;
        if (c != 0)
        {
            if (mx == r) h = (g - b) / c % 6;
            else if (mx == g) h = (b - r) / c + 2;
            else h = (r - g) / c + 4;
            h = (h * 60 + 360) % 360;
        }
        if (s > 0.55 && light > 50)
        {
            if (h >= 35 && h <= 70) return new(Yellow, 0.5, true, 0.25);
            if (h <= 20 || h >= 335) return new(Pink, 0.5, true, 0.3);
            return null;
        }
        if (light < 40 && s < 0.45) return new(Ink, 0.9, true);
        if (h >= 70 && h < 170 && s > 0.12) return new(SoftGreen, 0.7, true);
        if (h >= 170 && h < 260 && s > 0.08) return new(Water, 0.6, true);
        if (s < 0.1) return new(Paper, 0.6, true);
        return new(Paper, 0.8, true);
    }

    private static double ToLin(double v)
    {
        var c = v / 255;
        return c <= 0.04045 ? c / 12.92 : Math.Pow((c + 0.055) / 1.055, 2.4);
    }

    private static double FromLin(double v)
    {
        var c = Math.Max(0, Math.Min(1, v));
        return 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.Pow(c, 1 / 2.4) - 0.055);
    }

    private static double Luminance(double[] c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

    // the target at the brightness of the source, in linear light
    private static double[] MatchLuma(double[] target, double[] source)
    {
        var y = Luminance([ToLin(source[0]), ToLin(source[1]), ToLin(source[2])]);
        var lt = target.Select(ToLin).ToArray();
        var yt = Luminance(lt);
        if (yt == 0) yt = 1e-6;
        var o = lt.Select(v => v * y / yt).ToArray();
        for (var i = 0; i < 4; i++)
        {
            o = o.Select(v => Math.Max(0, Math.Min(1, v))).ToArray();
            var d = y - Luminance(o);
            if (Math.Abs(d) < 0.0005) break;
            o = o.Select(v => v + d).ToArray();
        }
        return o.Select(FromLin).ToArray();
    }

    public static int World(int hex)
    {
        if (Cache.TryGetValue(hex, out var hit)) return hit;
        var result = hex;
        if (RoleOf(hex) is { } role)
        {
            static double[] Rgb(int c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
            var s = Rgb(hex);
            var t = Rgb(role.Target);
            if (role.Luma) t = MatchLuma(t, s);
            var k = Math.Min(role.Max, Mix * role.Weight);
            static int Byte(double v) => (int)Js.Round(Math.Max(0, Math.Min(255, v)));
            result = (Byte(s[0] + (t[0] - s[0]) * k) << 16) | (Byte(s[1] + (t[1] - s[1]) * k) << 8) | Byte(s[2] + (t[2] - s[2]) * k);
        }
        return Cache[hex] = result;
    }
}

/// <summary>Matrix4 of three.js, only what the builders use. Column major as there.</summary>
internal sealed class Mat4
{
    private readonly double[] _e = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    public bool Flips { get; private init; }

    public static readonly Mat4 Identity = new();

    /// <summary>Matrix4.compose with the quaternion of an Euler angle in the order XYZ.</summary>
    public static Mat4 Compose(double x, double y, double z, double rx = 0, double ry = 0, double rz = 0, double sx = 1, double sy = 1, double sz = 1)
    {
        double c1 = Fdlibm.Cos(rx / 2), c2 = Fdlibm.Cos(ry / 2), c3 = Fdlibm.Cos(rz / 2);
        double s1 = Fdlibm.Sin(rx / 2), s2 = Fdlibm.Sin(ry / 2), s3 = Fdlibm.Sin(rz / 2);
        double qx = s1 * c2 * c3 + c1 * s2 * s3, qy = c1 * s2 * c3 - s1 * c2 * s3, qz = c1 * c2 * s3 + s1 * s2 * c3, qw = c1 * c2 * c3 - s1 * s2 * s3;
        double x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
        double xx = qx * x2, xy = qx * y2, xz = qx * z2, yy = qy * y2, yz = qy * z2, zz = qz * z2, wx = qw * x2, wy = qw * y2, wz = qw * z2;
        var m = new Mat4 { Flips = sx * sy * sz < 0 };
        var e = m._e;
        e[0] = (1 - (yy + zz)) * sx;
        e[1] = (xy + wz) * sx;
        e[2] = (xz - wy) * sx;
        e[4] = (xy - wz) * sy;
        e[5] = (1 - (xx + zz)) * sy;
        e[6] = (yz + wx) * sy;
        e[8] = (xz + wy) * sz;
        e[9] = (yz - wx) * sz;
        e[10] = (1 - (xx + yy)) * sz;
        e[12] = x;
        e[13] = y;
        e[14] = z;
        return m;
    }

    /// <summary>parent.matrixWorld times child.matrix.</summary>
    public static Mat4 operator *(Mat4 a, Mat4 b)
    {
        var m = new Mat4();
        for (var col = 0; col < 4; col++)
            for (var row = 0; row < 4; row++)
                m._e[col * 4 + row] = a._e[row] * b._e[col * 4] + a._e[4 + row] * b._e[col * 4 + 1] + a._e[8 + row] * b._e[col * 4 + 2] + a._e[12 + row] * b._e[col * 4 + 3];
        return m;
    }

    public (double X, double Y, double Z) Apply(double x, double y, double z)
    {
        var w = 1 / (_e[3] * x + _e[7] * y + _e[11] * z + _e[15]);
        return ((_e[0] * x + _e[4] * y + _e[8] * z + _e[12]) * w, (_e[1] * x + _e[5] * y + _e[9] * z + _e[13]) * w,
            (_e[2] * x + _e[6] * y + _e[10] * z + _e[14]) * w);
    }
}

/// <summary>A point of a builder before it becomes a mesh, as [x, y, z] of the JavaScript.</summary>
internal readonly record struct V3(double X, double Y, double Z);

/// <summary>GeoBuilder of pixelart3d.js: triangles with a colour per corner in two material groups. The positions end up in
/// 32 bit floats and the colours in bytes, as the buffer attributes of three.js hold them.</summary>
internal sealed class GeoBuilder
{
    public const int Solid = 0, Lamp = 1;

    private readonly List<(float X, float Y, float Z, byte R, byte G, byte B)>[] _groups = [[], []];

    private static (byte, byte, byte) Bytes(int hex)
    {
        var (r, g, b) = Colour.Linear(Colour.World(hex));
        return ((byte)Js.Round(r * 255), (byte)Js.Round(g * 255), (byte)Js.Round(b * 255));
    }

    private void Push(int group, V3 a, V3 b, V3 c, (byte R, byte G, byte B) rgb)
    {
        var g = _groups[group];
        g.Add(((float)a.X, (float)a.Y, (float)a.Z, rgb.R, rgb.G, rgb.B));
        g.Add(((float)b.X, (float)b.Y, (float)b.Z, rgb.R, rgb.G, rgb.B));
        g.Add(((float)c.X, (float)c.Y, (float)c.Z, rgb.R, rgb.G, rgb.B));
    }

    public void Tri(V3 a, V3 b, V3 c, int color, int group = Solid) => Push(group, a, b, c, Bytes(color));

    public void Quad(V3 a, V3 b, V3 c, V3 d, int color, int group = Solid)
    {
        var rgb = Bytes(color);
        Push(group, a, b, c, rgb);
        Push(group, a, c, d, rgb);
    }

    private static bool Faces(V3 a, V3 b, V3 c, V3 o)
    {
        double ux = b.X - a.X, uy = b.Y - a.Y, uz = b.Z - a.Z, vx = c.X - a.X, vy = c.Y - a.Y, vz = c.Z - a.Z;
        double nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        return nx * o.X + ny * o.Y + nz * o.Z >= 0;
    }

    /// <summary>A quad whose face points along <paramref name="o"/>.</summary>
    public void QuadOut(V3 a, V3 b, V3 c, V3 d, V3 o, int color, int group = Solid)
    {
        if (Faces(a, b, c, o)) Quad(a, b, c, d, color, group);
        else Quad(a, d, c, b, color, group);
    }

    public void TriOut(V3 a, V3 b, V3 c, V3 o, int color, int group = Solid)
    {
        if (Faces(a, b, c, o)) Tri(a, b, c, color, group);
        else Tri(a, c, b, color, group);
    }

    /// <summary>A box: centre, size, rotation.</summary>
    public void Box(double x, double y, double z, double sx, double sy, double sz, int color, int group = Solid, double rx = 0, double ry = 0, double rz = 0)
    {
        var m = Mat4.Compose(x, y, z, rx, ry, rz, sx, sy, sz);
        var rgb = Bytes(color);
        var unit = Shapes3.UnitBox;
        for (var i = 0; i < unit.Length; i += 3)
        {
            V3 P(V3 p)
            {
                var (px, py, pz) = m.Apply(p.X, p.Y, p.Z);
                return new(px, py, pz);
            }
            V3 a = P(unit[i]), b = P(unit[i + 1]), c = P(unit[i + 2]);
            if (m.Flips) Push(group, a, c, b, rgb);
            else Push(group, a, b, c, rgb);
        }
    }

    /// <summary>The mesh of the builder, placed by its world matrix.</summary>
    public void Build(List<Vert> into, Mat4? world = null)
    {
        world ??= Mat4.Identity;
        for (var group = 0; group < _groups.Length; group++)
            foreach (var v in _groups[group])
            {
                var (x, y, z) = world.Apply(v.X, v.Y, v.Z);
                into.Add(new(x, y, z, v.R / 255.0, v.G / 255.0, v.B / 255.0, (byte)group));
            }
    }
}

/// <summary>The geometries of three.js the builders use, as triangle lists in the order of their index.</summary>
internal static class Shapes3
{
    /// <summary>BoxGeometry(1, 1, 1) without its index.</summary>
    public static readonly V3[] UnitBox = MakeBox();

    private static V3[] MakeBox()
    {
        var result = new List<V3>();
        // px, nx, py, ny, pz, nz: (axis u, axis v, axis w, udir, vdir, depth sign)
        foreach (var (u, v, w, udir, vdir, depth) in new[] { (2, 1, 0, -1, -1, 1), (2, 1, 0, 1, -1, -1), (0, 2, 1, 1, 1, 1), (0, 2, 1, 1, -1, -1), (0, 1, 2, 1, -1, 1), (0, 1, 2, -1, -1, -1) })
        {
            var corners = new V3[4];
            for (var iy = 0; iy < 2; iy++)
                for (var ix = 0; ix < 2; ix++)
                {
                    var p = new double[3];
                    p[u] = (ix - 0.5) * udir;
                    p[v] = (iy - 0.5) * vdir;
                    p[w] = 0.5 * depth;
                    corners[ix + 2 * iy] = new(p[0], p[1], p[2]);
                }
            V3 a = corners[0], b = corners[2], c = corners[3], d = corners[1];
            result.AddRange([a, b, d, b, c, d]);
        }
        return [.. result];
    }

    /// <summary>The corners of BoxGeometry(w, h, d).</summary>
    public static IEnumerable<V3> Box(double w, double h, double d) => UnitBox.Select(p => new V3(p.X * w, p.Y * h, p.Z * d));

    /// <summary>A mesh with one colour from its material, not from its vertices.</summary>
    public static void Flat(List<Vert> into, IEnumerable<V3> triangles, Mat4 world, int hex)
    {
        var (r, g, b) = Colour.Linear(hex);
        foreach (var p in triangles)
        {
            var (x, y, z) = world.Apply((float)p.X, (float)p.Y, (float)p.Z);
            into.Add(new(x, y, z, r, g, b, 0));
        }
    }

    /// <summary>IcosahedronGeometry(radius, detail).</summary>
    public static V3[] Icosahedron(double radius, int detail)
    {
        var t = (1 + Math.Sqrt(5)) / 2;
        V3[] corners = [new(-1, t, 0), new(1, t, 0), new(-1, -t, 0), new(1, -t, 0), new(0, -1, t), new(0, 1, t), new(0, -1, -t), new(0, 1, -t), new(t, 0, -1), new(t, 0, 1), new(-t, 0, -1), new(-t, 0, 1)];
        int[] faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
        var result = new List<V3>();
        static V3 Lerp(V3 a, V3 b, double k) => new(a.X + (b.X - a.X) * k, a.Y + (b.Y - a.Y) * k, a.Z + (b.Z - a.Z) * k);
        var cols = detail + 1;
        for (var f = 0; f < faces.Length; f += 3)
        {
            V3 a = corners[faces[f]], b = corners[faces[f + 1]], c = corners[faces[f + 2]];
            var v = new V3[cols + 1][];
            for (var i = 0; i <= cols; i++)
            {
                V3 aj = Lerp(a, c, (double)i / cols), bj = Lerp(b, c, (double)i / cols);
                var rows = cols - i;
                v[i] = new V3[rows + 1];
                for (var j = 0; j <= rows; j++) v[i][j] = j == 0 && i == cols ? aj : Lerp(aj, bj, (double)j / rows);
            }
            for (var i = 0; i < cols; i++)
                for (var j = 0; j < 2 * (cols - i) - 1; j++)
                {
                    var k = j / 2;
                    if (j % 2 == 0) result.AddRange([v[i][k + 1], v[i + 1][k], v[i][k]]);
                    else result.AddRange([v[i][k + 1], v[i + 1][k + 1], v[i + 1][k]]);
                }
        }
        return result.Select(p =>
        {
            var length = Math.Sqrt(p.X * p.X + p.Y * p.Y + p.Z * p.Z);
            var k = 1 / (length == 0 ? 1 : length);
            double x = p.X * k, y = p.Y * k, z = p.Z * k;
            return new V3((float)(x * radius), (float)(y * radius), (float)(z * radius));
        }).ToArray();
    }
}
