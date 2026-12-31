using System.Numerics;

namespace Gde.World;

/// <summary>Flat polygon tools for the baker. Convex polygons and triangles run with positive signed area.</summary>
public static class Polygons
{
    public static float Area(IReadOnlyList<Vector2> ring)
    {
        var sum = 0f;
        for (var i = 0; i < ring.Count; i++)
        {
            var (a, b) = (ring[i], ring[(i + 1) % ring.Count]);
            sum += a.X * b.Y - b.X * a.Y;
        }
        return sum / 2;
    }

    public static float Cross(Vector2 a, Vector2 b) => a.X * b.Y - a.Y * b.X;

    /// <summary>Ear clipping for a simple polygon without holes; every triangle has positive area.</summary>
    public static List<(Vector2 A, Vector2 B, Vector2 C)> Triangulate(IReadOnlyList<Vector2> ring)
    {
        var result = new List<(Vector2, Vector2, Vector2)>(Math.Max(0, ring.Count - 2));
        if (ring.Count < 3) return result;
        var order = new List<int>(ring.Count);
        for (var k = 0; k < ring.Count; k++) order.Add(k);
        if (Area(ring) < 0) order.Reverse();
        var i = 0;
        var misses = 0;
        var strict = false;
        while (order.Count > 3)
        {
            if (misses > order.Count)
            {
                // stuck on a ring that touches itself (a lake cut open to its islands): first drop a corner without
                // area, then let points that only lie on an edge no longer block, else a piece of the lake stays open
                misses = 0;
                var flat = Flat(ring, order);
                if (flat >= 0) order.RemoveAt(flat);
                else if (!strict) strict = true;
                else break;
                continue;
            }
            var (p, c, n) = (order[(i + order.Count - 1) % order.Count], order[i % order.Count], order[(i + 1) % order.Count]);
            if (IsEar(ring, order, p, c, n, strict ? 0.01f : 0))
            {
                result.Add((ring[p], ring[c], ring[n]));
                order.RemoveAt(i % order.Count);
                misses = 0;
                strict = false;
            }
            else
            {
                i++;
                misses++;
            }
        }
        if (order.Count == 3 && Cross(ring[order[1]] - ring[order[0]], ring[order[2]] - ring[order[0]]) > 0)
            result.Add((ring[order[0]], ring[order[1]], ring[order[2]]));
        return result;
    }

    private static int Flat(IReadOnlyList<Vector2> ring, List<int> order)
    {
        for (var k = 0; k < order.Count; k++)
        {
            var before = ring[order[(k + order.Count - 1) % order.Count]];
            if (MathF.Abs(Cross(ring[order[k]] - before, ring[order[(k + 1) % order.Count]] - before)) <= 1e-3f) return k;
        }
        return -1;
    }

    private static bool IsEar(IReadOnlyList<Vector2> ring, List<int> order, int p, int c, int n, float edge)
    {
        Vector2 a = ring[p], b = ring[c], d = ring[n];
        if (Cross(b - a, d - a) <= 0) return false;
        foreach (var i in order)
        {
            var q = ring[i];
            if (i == p || i == c || i == n || q == a || q == b || q == d) continue;
            float first = Cross(b - a, q - a), second = Cross(d - b, q - b), third = Cross(a - d, q - d);
            if (edge > 0 ? first > edge && second > edge && third > edge : first >= 0 && second >= 0 && third >= 0) return false;
        }
        return true;
    }

    /// <summary>The part of a convex polygon left of the line from a to b.</summary>
    public static List<Vector2> ClipLeft(List<Vector2> polygon, Vector2 a, Vector2 b)
    {
        var result = new List<Vector2>(polygon.Count + 2);
        var d = b - a;
        for (var i = 0; i < polygon.Count; i++)
        {
            Vector2 p = polygon[i], q = polygon[(i + 1) % polygon.Count];
            float sp = Cross(d, p - a), sq = Cross(d, q - a);
            if (sp >= 0) result.Add(p);
            if (sp > 0 && sq < 0 || sp < 0 && sq > 0) result.Add(Vector2.Lerp(p, q, sp / (sp - sq)));
        }
        return result;
    }

    public static List<Vector2> ClipRect(List<Vector2> polygon, Vector2 min, Vector2 max)
    {
        var p = ClipLeft(polygon, new(min.X, min.Y), new(max.X, min.Y));
        p = ClipLeft(p, new(max.X, min.Y), new(max.X, max.Y));
        p = ClipLeft(p, new(max.X, max.Y), new(min.X, max.Y));
        return ClipLeft(p, new(min.X, max.Y), new(min.X, min.Y));
    }
}

/// <summary>A set of triangles that can be cut out of convex polygons, with a grid to find them.</summary>
/// <param name="bucket">Grid size of the lookup.</param>
/// <param name="low">Lowest coordinate the grid tells apart; a lake of kilometres would otherwise fill millions of buckets.</param>
/// <param name="high">Highest coordinate the grid tells apart.</param>
public sealed class TriangleSet(float bucket = 25, float low = -100, float high = 1100)
{
    private readonly List<(Vector2 A, Vector2 B, Vector2 C, Vector2 Min, Vector2 Max)> _triangles = [];
    private readonly Dictionary<(int, int), List<int>> _grid = [];

    public void Add(Vector2 a, Vector2 b, Vector2 c)
    {
        var area = Polygons.Cross(b - a, c - a);
        if (MathF.Abs(area) < 0.02f) return;
        if (area < 0) (b, c) = (c, b);
        Vector2 min = Vector2.Min(a, Vector2.Min(b, c)), max = Vector2.Max(a, Vector2.Max(b, c));
        _triangles.Add((a, b, c, min, max));
        for (var x = Bucket(min.X); x <= Bucket(max.X); x++)
        for (var y = Bucket(min.Y); y <= Bucket(max.Y); y++)
        {
            if (!_grid.TryGetValue((x, y), out var list)) _grid[(x, y)] = list = [];
            list.Add(_triangles.Count - 1);
        }
    }

    private int Bucket(float v) => (int)MathF.Floor(Math.Clamp(v, low, high) / bucket);

    /// <summary>True when the bounds of any triangle overlap the rectangle.</summary>
    public bool Touches(Vector2 min, Vector2 max)
    {
        foreach (var t in _triangles)
            if (t.Max.X > min.X && t.Min.X < max.X && t.Max.Y > min.Y && t.Min.Y < max.Y) return true;
        return false;
    }

    public bool Contains(Vector2 p)
    {
        if (!_grid.TryGetValue((Bucket(p.X), Bucket(p.Y)), out var list)) return false;
        foreach (var i in list)
        {
            var t = _triangles[i];
            if (Polygons.Cross(t.B - t.A, p - t.A) >= 0 && Polygons.Cross(t.C - t.B, p - t.B) >= 0 && Polygons.Cross(t.A - t.C, p - t.C) >= 0) return true;
        }
        return false;
    }

    /// <summary>What is left of a convex polygon after all triangles are cut out, as convex pieces.</summary>
    public List<List<Vector2>> Carve(List<Vector2> polygon)
    {
        Vector2 min = polygon[0], max = polygon[0];
        foreach (var p in polygon) (min, max) = (Vector2.Min(min, p), Vector2.Max(max, p));
        var near = new SortedSet<int>();
        for (var x = Bucket(min.X); x <= Bucket(max.X); x++)
        for (var y = Bucket(min.Y); y <= Bucket(max.Y); y++)
            if (_grid.TryGetValue((x, y), out var list)) near.UnionWith(list);

        var pieces = new List<List<Vector2>> { polygon };
        foreach (var i in near)
        {
            var t = _triangles[i];
            if (t.Max.X <= min.X || t.Min.X >= max.X || t.Max.Y <= min.Y || t.Min.Y >= max.Y) continue;
            var next = new List<List<Vector2>>(pieces.Count);
            foreach (var piece in pieces) Subtract(piece, t.A, t.B, t.C, next);
            pieces = next;
            if (pieces.Count == 0) break;
        }
        return pieces;
    }

    private static void Subtract(List<Vector2> polygon, Vector2 a, Vector2 b, Vector2 c, List<List<Vector2>> result)
    {
        // untouched when the whole polygon lies beyond one edge of the triangle
        // or the whole triangle beyond one edge of the polygon: without that test long slivers shred everything they pass
        if (Outside(polygon, a, b) || Outside(polygon, b, c) || Outside(polygon, c, a) || Apart(polygon, a, b, c))
        {
            result.Add(polygon);
            return;
        }
        var rest = polygon;
        foreach (var (p, q) in new[] { (a, b), (b, c), (c, a) })
        {
            var outside = Polygons.ClipLeft(rest, q, p);
            if (outside.Count >= 3 && Polygons.Area(outside) > 0.05f) result.Add(outside);
            rest = Polygons.ClipLeft(rest, p, q);
            if (rest.Count < 3) return;
        }
    }

    private static bool Apart(List<Vector2> polygon, Vector2 a, Vector2 b, Vector2 c)
    {
        for (var i = 0; i < polygon.Count; i++)
        {
            Vector2 p = polygon[i], d = polygon[(i + 1) % polygon.Count] - p;
            // two corners on one spot make an edge without a direction, which says nothing: everything would lie beyond it
            if (d.LengthSquared() < 1e-4f) continue;
            if (Polygons.Cross(d, a - p) <= 1e-3f && Polygons.Cross(d, b - p) <= 1e-3f && Polygons.Cross(d, c - p) <= 1e-3f) return true;
        }
        return false;
    }

    private static bool Outside(List<Vector2> polygon, Vector2 a, Vector2 b)
    {
        foreach (var p in polygon)
            if (Polygons.Cross(b - a, p - a) > 1e-3f) return false;
        return true;
    }
}
