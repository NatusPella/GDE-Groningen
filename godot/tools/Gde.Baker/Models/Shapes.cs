namespace Gde.Baker.Models;

/// <summary>
/// The geometries of three.js r160 the builders use, as non-indexed triangle corners (three per triangle, the order of
/// toNonIndexed). Three keeps positions in a Float32Array, so every corner is rounded to float before a matrix moves it.
/// </summary>
internal static class Shapes
{
    private static V3 F(double x, double y, double z) => new((float)x, (float)y, (float)z);

    private static List<V3> Expand(List<V3> vertices, List<int> indices)
    {
        var result = new List<V3>(indices.Count);
        foreach (var i in indices) result.Add(vertices[i]);
        return result;
    }

    public static List<V3> Box(double width, double height, double depth, int widthSegments = 1, int heightSegments = 1, int depthSegments = 1)
    {
        var vertices = new List<V3>();
        var indices = new List<int>();
        void Plane(int u, int v, int w, double udir, double vdir, double pw, double ph, double pd, int gx, int gy)
        {
            double sw = pw / gx, sh = ph / gy;
            var first = vertices.Count;
            Span<double> p = stackalloc double[3];
            for (var iy = 0; iy <= gy; iy++)
            {
                var y = iy * sh - ph / 2;
                for (var ix = 0; ix <= gx; ix++)
                {
                    p[u] = (ix * sw - pw / 2) * udir;
                    p[v] = y * vdir;
                    p[w] = pd / 2;
                    vertices.Add(F(p[0], p[1], p[2]));
                }
            }
            for (var iy = 0; iy < gy; iy++)
                for (var ix = 0; ix < gx; ix++)
                {
                    int a = first + ix + (gx + 1) * iy, b = first + ix + (gx + 1) * (iy + 1);
                    int c = b + 1, d = a + 1;
                    indices.AddRange([a, b, d, b, c, d]);
                }
        }
        Plane(2, 1, 0, -1, -1, depth, height, width, depthSegments, heightSegments);
        Plane(2, 1, 0, 1, -1, depth, height, -width, depthSegments, heightSegments);
        Plane(0, 2, 1, 1, 1, width, depth, height, widthSegments, depthSegments);
        Plane(0, 2, 1, 1, -1, width, depth, -height, widthSegments, depthSegments);
        Plane(0, 1, 2, 1, -1, width, height, depth, widthSegments, heightSegments);
        Plane(0, 1, 2, -1, -1, width, height, -depth, widthSegments, heightSegments);
        return Expand(vertices, indices);
    }

    public static List<V3> Plane(double width, double height, int widthSegments = 1, int heightSegments = 1)
    {
        var vertices = new List<V3>();
        var indices = new List<int>();
        double sw = width / widthSegments, sh = height / heightSegments;
        for (var iy = 0; iy <= heightSegments; iy++)
        {
            var y = iy * sh - height / 2;
            for (var ix = 0; ix <= widthSegments; ix++) vertices.Add(F(ix * sw - width / 2, -y, 0));
        }
        for (var iy = 0; iy < heightSegments; iy++)
            for (var ix = 0; ix < widthSegments; ix++)
            {
                int a = ix + (widthSegments + 1) * iy, b = ix + (widthSegments + 1) * (iy + 1);
                indices.AddRange([a, b, a + 1, b, b + 1, a + 1]);
            }
        return Expand(vertices, indices);
    }

    public static List<V3> Circle(double radius = 1, int segments = 32, double thetaStart = 0, double thetaLength = Jm.Tau)
    {
        segments = Math.Max(3, segments);
        var vertices = new List<V3> { new(0, 0, 0) };
        var indices = new List<int>();
        for (var s = 0; s <= segments; s++)
        {
            var a = thetaStart + (double)s / segments * thetaLength;
            vertices.Add(F(radius * Jm.Cos(a), radius * Jm.Sin(a), 0));
        }
        for (var i = 1; i <= segments; i++) indices.AddRange([i, i + 1, 0]);
        return Expand(vertices, indices);
    }

    public static List<V3> Cylinder(double radiusTop = 1, double radiusBottom = 1, double height = 1, int radialSegments = 32,
        int heightSegments = 1, bool openEnded = false, double thetaStart = 0, double thetaLength = Jm.Tau)
    {
        var vertices = new List<V3>();
        var indices = new List<int>();
        var half = height / 2;
        var rows = new int[heightSegments + 1][];
        for (var y = 0; y <= heightSegments; y++)
        {
            rows[y] = new int[radialSegments + 1];
            var v = (double)y / heightSegments;
            var radius = v * (radiusBottom - radiusTop) + radiusTop;
            for (var x = 0; x <= radialSegments; x++)
            {
                var theta = (double)x / radialSegments * thetaLength + thetaStart;
                rows[y][x] = vertices.Count;
                vertices.Add(F(radius * Jm.Sin(theta), -v * height + half, radius * Jm.Cos(theta)));
            }
        }
        for (var x = 0; x < radialSegments; x++)
            for (var y = 0; y < heightSegments; y++)
            {
                int a = rows[y][x], b = rows[y + 1][x], c = rows[y + 1][x + 1], d = rows[y][x + 1];
                indices.AddRange([a, b, d, b, c, d]);
            }
        void Cap(bool top)
        {
            var centre = vertices.Count;
            var radius = top ? radiusTop : radiusBottom;
            double sign = top ? 1 : -1;
            for (var x = 1; x <= radialSegments; x++) vertices.Add(F(0, half * sign, 0));
            var rim = vertices.Count;
            for (var x = 0; x <= radialSegments; x++)
            {
                var theta = (double)x / radialSegments * thetaLength + thetaStart;
                vertices.Add(F(radius * Jm.Sin(theta), half * sign, radius * Jm.Cos(theta)));
            }
            for (var x = 0; x < radialSegments; x++)
            {
                int c = centre + x, i = rim + x;
                if (top) indices.AddRange([i, i + 1, c]);
                else indices.AddRange([i + 1, i, c]);
            }
        }
        if (!openEnded)
        {
            if (radiusTop > 0) Cap(true);
            if (radiusBottom > 0) Cap(false);
        }
        return Expand(vertices, indices);
    }

    public static List<V3> Cone(double radius = 1, double height = 1, int radialSegments = 32, int heightSegments = 1,
        bool openEnded = false, double thetaStart = 0, double thetaLength = Jm.Tau) =>
        Cylinder(0, radius, height, radialSegments, heightSegments, openEnded, thetaStart, thetaLength);

    public static List<V3> Sphere(double radius = 1, int widthSegments = 32, int heightSegments = 16, double phiStart = 0,
        double phiLength = Jm.Tau, double thetaStart = 0, double thetaLength = Jm.Pi)
    {
        widthSegments = Math.Max(3, widthSegments);
        heightSegments = Math.Max(2, heightSegments);
        var thetaEnd = Math.Min(thetaStart + thetaLength, Jm.Pi);
        var vertices = new List<V3>();
        var indices = new List<int>();
        for (var iy = 0; iy <= heightSegments; iy++)
        {
            var v = (double)iy / heightSegments;
            for (var ix = 0; ix <= widthSegments; ix++)
            {
                var u = (double)ix / widthSegments;
                vertices.Add(F(-radius * Jm.Cos(phiStart + u * phiLength) * Jm.Sin(thetaStart + v * thetaLength),
                    radius * Jm.Cos(thetaStart + v * thetaLength),
                    radius * Jm.Sin(phiStart + u * phiLength) * Jm.Sin(thetaStart + v * thetaLength)));
            }
        }
        var row = widthSegments + 1;
        for (var iy = 0; iy < heightSegments; iy++)
            for (var ix = 0; ix < widthSegments; ix++)
            {
                int a = iy * row + ix + 1, b = iy * row + ix, c = (iy + 1) * row + ix, d = c + 1;
                if (iy != 0 || thetaStart > 0) indices.AddRange([a, b, d]);
                if (iy != heightSegments - 1 || thetaEnd < Jm.Pi) indices.AddRange([b, c, d]);
            }
        return Expand(vertices, indices);
    }

    public static List<V3> Torus(double radius = 1, double tube = 0.4, int radialSegments = 12, int tubularSegments = 48, double arc = Jm.Tau)
    {
        var vertices = new List<V3>();
        var indices = new List<int>();
        for (var j = 0; j <= radialSegments; j++)
            for (var i = 0; i <= tubularSegments; i++)
            {
                var u = (double)i / tubularSegments * arc;
                var v = (double)j / radialSegments * Jm.Pi * 2;
                vertices.Add(F((radius + tube * Jm.Cos(v)) * Jm.Cos(u), (radius + tube * Jm.Cos(v)) * Jm.Sin(u), tube * Jm.Sin(v)));
            }
        for (var j = 1; j <= radialSegments; j++)
            for (var i = 1; i <= tubularSegments; i++)
            {
                int a = (tubularSegments + 1) * j + i - 1, b = (tubularSegments + 1) * (j - 1) + i - 1;
                int c = (tubularSegments + 1) * (j - 1) + i, d = (tubularSegments + 1) * j + i;
                indices.AddRange([a, b, d, b, c, d]);
            }
        return Expand(vertices, indices);
    }

    public static List<V3> Icosahedron(double radius = 1, int detail = 0)
    {
        var t = (1 + Math.Sqrt(5)) / 2;
        V3[] v =
        [
            new(-1, t, 0), new(1, t, 0), new(-1, -t, 0), new(1, -t, 0), new(0, -1, t), new(0, 1, t),
            new(0, -1, -t), new(0, 1, -t), new(t, 0, -1), new(t, 0, 1), new(-t, 0, -1), new(-t, 0, 1),
        ];
        int[] faces =
        [
            0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
            3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
        ];
        var result = new List<V3>();
        var cols = detail + 1;
        for (var f = 0; f < faces.Length; f += 3)
        {
            V3 a = v[faces[f]], b = v[faces[f + 1]], c = v[faces[f + 2]];
            var grid = new V3[cols + 1][];
            for (var i = 0; i <= cols; i++)
            {
                var aj = V3.Lerp(a, c, (double)i / cols);
                var bj = V3.Lerp(b, c, (double)i / cols);
                var rows = cols - i;
                grid[i] = new V3[rows + 1];
                for (var j = 0; j <= rows; j++) grid[i][j] = j == 0 && i == cols ? aj : V3.Lerp(aj, bj, (double)j / rows);
            }
            for (var i = 0; i < cols; i++)
                for (var j = 0; j < 2 * (cols - i) - 1; j++)
                {
                    var k = j / 2;
                    if (j % 2 == 0) result.AddRange([grid[i][k + 1], grid[i + 1][k], grid[i][k]]);
                    else result.AddRange([grid[i][k + 1], grid[i + 1][k + 1], grid[i + 1][k]]);
                }
        }
        // onto the sphere, then into the Float32Array
        for (var i = 0; i < result.Count; i++)
        {
            var p = result[i].Normalised * radius;
            result[i] = F(p.X, p.Y, p.Z);
        }
        return result;
    }
}
