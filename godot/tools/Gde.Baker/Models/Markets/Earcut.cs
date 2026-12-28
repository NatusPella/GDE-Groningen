namespace Gde.Baker.Models;

/// <summary>
/// THREE.ShapeUtils.triangulateShape of three.js r160 without holes (its Earcut; the z-order hashing only speeds it up and
/// is left out). Used for the flat caps of the market buildings.
/// </summary>
internal static class Earcut
{
    private sealed class Node(int i, double x, double y)
    {
        public readonly int I = i;
        public readonly double X = x, Y = y;
        public Node Prev = null!, Next = null!;
    }

    /// <summary>ringArea, contour and triangles as landmarks3d.js triangulate: the corners of each triangle.</summary>
    public static List<(V2 A, V2 B, V2 C)> Triangulate(IReadOnlyList<V2> ring)
    {
        var contour = ring.ToList();
        double area = 0;
        for (int p = contour.Count - 1, q = 0; q < contour.Count; p = q++) area += contour[p].X * contour[q].Y - contour[q].X * contour[p].Y;
        if (area * 0.5 < 0) contour.Reverse();
        var points = contour.ToList();
        if (points.Count > 2 && points[^1] == points[0]) points.RemoveAt(points.Count - 1);
        var result = new List<(V2, V2, V2)>();
        var outer = LinkedList(points);
        if (outer is null || outer.Next == outer.Prev) return result;
        Cut(outer, result, contour, 0);
        return result;
    }

    private static Node? LinkedList(List<V2> data)
    {
        double sum = 0;
        for (int i = 0, j = data.Count - 1; i < data.Count; j = i++) sum += (data[j].X - data[i].X) * (data[i].Y + data[j].Y);
        Node? last = null;
        if (sum > 0)
            for (var i = 0; i < data.Count; i++) last = Insert(i, data[i], last);
        else
            for (var i = data.Count - 1; i >= 0; i--) last = Insert(i, data[i], last);
        if (last is not null && Same(last, last.Next))
        {
            Remove(last);
            last = last.Next;
        }
        return last;
    }

    private static Node Insert(int i, V2 q, Node? last)
    {
        var p = new Node(i, q.X, q.Y);
        if (last is null) (p.Prev, p.Next) = (p, p);
        else
        {
            p.Next = last.Next;
            p.Prev = last;
            last.Next.Prev = p;
            last.Next = p;
        }
        return p;
    }

    private static void Remove(Node p)
    {
        p.Next.Prev = p.Prev;
        p.Prev.Next = p.Next;
    }

    private static Node Filter(Node start, Node? end = null)
    {
        end ??= start;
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

    private static void Cut(Node ear, List<(V2, V2, V2)> triangles, List<V2> points, int pass)
    {
        var stop = ear;
        while (ear.Prev != ear.Next)
        {
            Node prev = ear.Prev, next = ear.Next;
            if (IsEar(ear))
            {
                triangles.Add((points[prev.I], points[ear.I], points[next.I]));
                Remove(ear);
                ear = next.Next;
                stop = next.Next;
                continue;
            }
            ear = next;
            if (ear != stop) continue;
            if (pass == 0) Cut(Filter(ear), triangles, points, 1);
            else if (pass == 1) Cut(CureIntersections(Filter(ear), triangles, points), triangles, points, 2);
            else Split(ear, triangles, points);
            break;
        }
    }

    private static bool IsEar(Node ear)
    {
        Node a = ear.Prev, b = ear, c = ear.Next;
        if (Area(a, b, c) >= 0) return false;
        double x0 = Math.Min(a.X, Math.Min(b.X, c.X)), y0 = Math.Min(a.Y, Math.Min(b.Y, c.Y));
        double x1 = Math.Max(a.X, Math.Max(b.X, c.X)), y1 = Math.Max(a.Y, Math.Max(b.Y, c.Y));
        for (var p = c.Next; p != a; p = p.Next)
            if (p.X >= x0 && p.X <= x1 && p.Y >= y0 && p.Y <= y1
                && (c.X - p.X) * (a.Y - p.Y) >= (a.X - p.X) * (c.Y - p.Y)
                && (a.X - p.X) * (b.Y - p.Y) >= (b.X - p.X) * (a.Y - p.Y)
                && (b.X - p.X) * (c.Y - p.Y) >= (c.X - p.X) * (b.Y - p.Y)
                && Area(p.Prev, p, p.Next) >= 0) return false;
        return true;
    }

    private static Node CureIntersections(Node start, List<(V2, V2, V2)> triangles, List<V2> points)
    {
        var p = start;
        do
        {
            Node a = p.Prev, b = p.Next.Next;
            if (!Same(a, b) && Intersects(a, p, p.Next, b) && LocallyInside(a, b) && LocallyInside(b, a))
            {
                triangles.Add((points[a.I], points[p.I], points[b.I]));
                Remove(p);
                Remove(p.Next);
                p = start = b;
            }
            p = p.Next;
        } while (p != start);
        return Filter(p);
    }

    private static void Split(Node start, List<(V2, V2, V2)> triangles, List<V2> points)
    {
        var a = start;
        do
        {
            for (var b = a.Next.Next; b != a.Prev; b = b.Next)
            {
                if (a.I == b.I || !ValidDiagonal(a, b)) continue;
                var c = SplitPolygon(a, b);
                a = Filter(a, a.Next);
                c = Filter(c, c.Next);
                Cut(a, triangles, points, 0);
                Cut(c, triangles, points, 0);
                return;
            }
            a = a.Next;
        } while (a != start);
    }

    private static bool ValidDiagonal(Node a, Node b) =>
        a.Next.I != b.I && a.Prev.I != b.I && !IntersectsPolygon(a, b)
        && ((LocallyInside(a, b) && LocallyInside(b, a) && MiddleInside(a, b) && (Area(a.Prev, a, b.Prev) != 0 || Area(a, b.Prev, b) != 0))
            || (Same(a, b) && Area(a.Prev, a, a.Next) > 0 && Area(b.Prev, b, b.Next) > 0));

    private static double Area(Node p, Node q, Node r) => (q.Y - p.Y) * (r.X - q.X) - (q.X - p.X) * (r.Y - q.Y);

    private static bool Same(Node a, Node b) => a.X == b.X && a.Y == b.Y;

    private static bool Intersects(Node p1, Node q1, Node p2, Node q2)
    {
        int o1 = Math.Sign(Area(p1, q1, p2)), o2 = Math.Sign(Area(p1, q1, q2)), o3 = Math.Sign(Area(p2, q2, p1)), o4 = Math.Sign(Area(p2, q2, q1));
        return (o1 != o2 && o3 != o4) || (o1 == 0 && OnSegment(p1, p2, q1)) || (o2 == 0 && OnSegment(p1, q2, q1))
            || (o3 == 0 && OnSegment(p2, p1, q2)) || (o4 == 0 && OnSegment(p2, q1, q2));
    }

    private static bool OnSegment(Node p, Node q, Node r) =>
        q.X <= Math.Max(p.X, r.X) && q.X >= Math.Min(p.X, r.X) && q.Y <= Math.Max(p.Y, r.Y) && q.Y >= Math.Min(p.Y, r.Y);

    private static bool IntersectsPolygon(Node a, Node b)
    {
        var p = a;
        do
        {
            if (p.I != a.I && p.Next.I != a.I && p.I != b.I && p.Next.I != b.I && Intersects(p, p.Next, a, b)) return true;
            p = p.Next;
        } while (p != a);
        return false;
    }

    private static bool LocallyInside(Node a, Node b) =>
        Area(a.Prev, a, a.Next) < 0 ? Area(a, b, a.Next) >= 0 && Area(a, a.Prev, b) >= 0 : Area(a, b, a.Prev) < 0 || Area(a, a.Next, b) < 0;

    private static bool MiddleInside(Node a, Node b)
    {
        var p = a;
        var inside = false;
        double px = (a.X + b.X) / 2, py = (a.Y + b.Y) / 2;
        do
        {
            if ((p.Y > py) != (p.Next.Y > py) && p.Next.Y != p.Y && px < (p.Next.X - p.X) * (py - p.Y) / (p.Next.Y - p.Y) + p.X) inside = !inside;
            p = p.Next;
        } while (p != a);
        return inside;
    }

    private static Node SplitPolygon(Node a, Node b)
    {
        Node a2 = new(a.I, a.X, a.Y), b2 = new(b.I, b.X, b.Y), an = a.Next, bp = b.Prev;
        a.Next = b;
        b.Prev = a;
        a2.Next = an;
        an.Prev = a2;
        b2.Next = a2;
        a2.Prev = b2;
        bp.Next = b2;
        b2.Prev = bp;
        return b2;
    }
}
