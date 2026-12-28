namespace Gde.Baker.Halls;

/// <summary>The flat shapes of three.js: ShapeGeometry and ExtrudeGeometry, with the ear cutting it uses
/// (Gde.World's triangulation is a different one and gives other triangles).</summary>
internal static class Shapes2
{
    private sealed class Node(int i, double x, double y)
    {
        public readonly int I = i;
        public readonly double X = x, Y = y;
        public Node Prev = null!, Next = null!;
    }

    private static double Area(Node p, Node q, Node r) => (q.Y - p.Y) * (r.X - q.X) - (q.X - p.X) * (r.Y - q.Y);

    private static bool Same(Node a, Node b) => a.X == b.X && a.Y == b.Y;

    private static void Remove(Node p)
    {
        p.Next.Prev = p.Prev;
        p.Prev.Next = p.Next;
    }

    // the sum of earcut.js and of ShapeUtils.area differ in form, so both are kept
    private static double SignedArea(IReadOnlyList<(double X, double Y)> p)
    {
        double sum = 0;
        for (int i = 0, j = p.Count - 1; i < p.Count; j = i++) sum += (p[j].X - p[i].X) * (p[i].Y + p[j].Y);
        return sum;
    }

    private static bool Clockwise(IReadOnlyList<(double X, double Y)> p)
    {
        double a = 0;
        for (int q = 0, i = p.Count - 1; q < p.Count; i = q++) a += p[i].X * p[q].Y - p[q].X * p[i].Y;
        return a * 0.5 < 0;
    }

    private static Node Filter(Node start)
    {
        var end = start;
        var p = start;
        bool again;
        do
        {
            again = false;
            if (Same(p, p.Next) || Area(p.Prev, p, p.Next) == 0)
            {
                Remove(p);
                p = end = p.Prev;
                if (p == p.Next) break;
                again = true;
            }
            else p = p.Next;
        } while (again || p != end);
        return end;
    }

    private static bool InTriangle(Node a, Node b, Node c, Node p) =>
        (c.X - p.X) * (a.Y - p.Y) >= (a.X - p.X) * (c.Y - p.Y) &&
        (a.X - p.X) * (b.Y - p.Y) >= (b.X - p.X) * (a.Y - p.Y) &&
        (b.X - p.X) * (c.Y - p.Y) >= (c.X - p.X) * (b.Y - p.Y);

    private static bool IsEar(Node b)
    {
        Node a = b.Prev, c = b.Next;
        if (Area(a, b, c) >= 0) return false;
        double x0 = Math.Min(a.X, Math.Min(b.X, c.X)), y0 = Math.Min(a.Y, Math.Min(b.Y, c.Y));
        double x1 = Math.Max(a.X, Math.Max(b.X, c.X)), y1 = Math.Max(a.Y, Math.Max(b.Y, c.Y));
        for (var p = c.Next; p != a; p = p.Next)
            if (p.X >= x0 && p.X <= x1 && p.Y >= y0 && p.Y <= y1 && InTriangle(a, b, c, p) && Area(p.Prev, p, p.Next) >= 0) return false;
        return true;
    }

    private static void Cut(Node? ear, List<int> triangles, int pass)
    {
        if (ear is null) return;
        var stop = ear;
        while (ear.Prev != ear.Next)
        {
            Node prev = ear.Prev, next = ear.Next;
            if (IsEar(ear))
            {
                triangles.AddRange([prev.I, ear.I, next.I]);
                Remove(ear);
                ear = next.Next;
                stop = next.Next;
                continue;
            }
            ear = next;
            if (ear != stop) continue;
            // earcut goes on to cure crossings and to split: the plans of the houses here are simple rings
            if (pass > 0) throw new InvalidOperationException("this outline needs the later passes of earcut");
            Cut(Filter(ear), triangles, 1);
            break;
        }
    }

    // ShapeUtils.triangulateShape of a ring without holes
    private static List<int> Triangulate(IReadOnlyList<(double X, double Y)> ring)
    {
        var n = ring.Count;
        if (n > 2 && ring[n - 1] == ring[0]) n--;
        if (n > 80) throw new InvalidOperationException("this outline needs the hashing of earcut");
        var points = ring.Take(n).ToList();
        var forward = SignedArea(points) > 0;
        Node? last = null;
        for (var k = 0; k < n; k++)
        {
            var i = forward ? k : n - 1 - k;
            var p = new Node(i, points[i].X, points[i].Y);
            if (last is null) p.Prev = p.Next = p;
            else
            {
                p.Next = last.Next;
                p.Prev = last;
                last.Next.Prev = p;
                last.Next = p;
            }
            last = p;
        }
        if (last is not null && Same(last, last.Next))
        {
            Remove(last);
            last = last.Next;
        }
        var triangles = new List<int>();
        if (last is not null && last.Next != last.Prev) Cut(last, triangles, 0);
        return triangles;
    }

    /// <summary>A ring of the world as a floor at height y, or a slab of thickness <paramref name="thick"/> from there up:
    /// a Shape in (x, -z), turned flat (home3d.js flatShape).</summary>
    public static List<V3> Flat(IReadOnlyList<(double X, double Z)> ring, double y, double thick = 0)
    {
        var points = ring.Select(p => (p.X, Y: -p.Z)).ToList();
        if (!Clockwise(points)) points.Reverse();
        var faces = Triangulate(points);
        var local = new List<(double X, double Y, double Z)>();
        if (thick == 0)
            local.AddRange(faces.Select(i => (points[i].X, points[i].Y, 0.0)));
        else
        {
            var n = points.Count;
            (double, double, double) Corner(int i) => i < n ? (points[i].X, points[i].Y, 0) : (points[i - n].X, points[i - n].Y, thick);
            for (var f = 0; f < faces.Count; f += 3) local.AddRange([Corner(faces[f + 2]), Corner(faces[f + 1]), Corner(faces[f])]);
            for (var f = 0; f < faces.Count; f += 3) local.AddRange([Corner(faces[f] + n), Corner(faces[f + 1] + n), Corner(faces[f + 2] + n)]);
            for (var i = n - 1; i >= 0; i--)
            {
                var k = i - 1 < 0 ? n - 1 : i - 1;
                int a = i, b = k, c = k + n, d = i + n;
                local.AddRange([Corner(a), Corner(b), Corner(d), Corner(b), Corner(c), Corner(d)]);
            }
        }
        // rotateX(-PI / 2) and translate, each stored in the 32 bit floats of the geometry
        double cos = Interiors.Fdlibm.Cos(-Math.PI / 2), sin = Interiors.Fdlibm.Sin(-Math.PI / 2);
        return local.Select(p =>
        {
            float x = (float)p.X, py = (float)p.Y, z = (float)p.Z;
            float ry = (float)(cos * py - sin * z), rz = (float)(sin * py + cos * z);
            return new V3(x, (float)(ry + y), rz);
        }).ToList();
    }
}
