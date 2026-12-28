namespace Gde.Baker;

/// <summary>
/// Ear clipping of one ring without holes, in the order of the earcut inside three.js (ShapeUtils.triangulateShape), so
/// that the sign faces come out as the JavaScript exporter made them. Below 80 points earcut uses no z-order hash.
/// </summary>
internal static class Earcut
{
    private sealed class Node(int i, double x, double y)
    {
        public readonly int I = i;
        public readonly double X = x, Y = y;
        public Node Prev = null!, Next = null!;
    }

    public static List<int> Triangulate(IReadOnlyList<(double X, double Y)> ring)
    {
        var count = ring.Count;
        if (count > 2 && ring[count - 1] == ring[0]) count--;
        var triangles = new List<int>();
        double sum = 0;
        for (int i = 0, j = count - 1; i < count; j = i++) sum += (ring[j].X - ring[i].X) * (ring[i].Y + ring[j].Y);
        Node? last = null;
        for (var k = 0; k < count; k++)
        {
            var i = sum > 0 ? k : count - 1 - k;
            var node = new Node(i, ring[i].X, ring[i].Y);
            if (last is null) node.Prev = node.Next = node;
            else
            {
                node.Next = last.Next;
                node.Prev = last;
                last.Next.Prev = node;
                last.Next = node;
            }
            last = node;
        }
        if (last is null) return triangles;
        if (Equal(last, last.Next))
        {
            Remove(last);
            last = last.Next;
        }
        if (last.Next == last.Prev) return triangles;
        Clip(Filter(last), triangles, false);
        return triangles;
    }

    private static void Clip(Node ear, List<int> triangles, bool filtered)
    {
        var stop = ear;
        while (ear.Prev != ear.Next)
        {
            Node prev = ear.Prev, next = ear.Next;
            if (IsEar(ear))
            {
                triangles.Add(prev.I);
                triangles.Add(ear.I);
                triangles.Add(next.I);
                Remove(ear);
                ear = next.Next;
                stop = next.Next;
                continue;
            }
            ear = next;
            if (ear != stop) continue;
            // a ring that crosses itself would need the rest of earcut; no sign has one
            if (filtered) throw new InvalidOperationException("sign face: a path that cannot be triangulated");
            Clip(Filter(ear), triangles, true);
            return;
        }
    }

    // drops doubled and collinear points
    private static Node Filter(Node start)
    {
        var end = start;
        var p = start;
        bool again;
        do
        {
            again = false;
            if (Equal(p, p.Next) || Area(p.Prev, p, p.Next) == 0)
            {
                Remove(p);
                p = end = p.Prev;
                if (p == p.Next) break;
                again = true;
            }
            else p = p.Next;
        }
        while (again || p != end);
        return end;
    }

    private static bool IsEar(Node ear)
    {
        Node a = ear.Prev, b = ear, c = ear.Next;
        if (Area(a, b, c) >= 0) return false;
        double x0 = Math.Min(a.X, Math.Min(b.X, c.X)), y0 = Math.Min(a.Y, Math.Min(b.Y, c.Y));
        double x1 = Math.Max(a.X, Math.Max(b.X, c.X)), y1 = Math.Max(a.Y, Math.Max(b.Y, c.Y));
        for (var p = c.Next; p != a; p = p.Next)
            if (p.X >= x0 && p.X <= x1 && p.Y >= y0 && p.Y <= y1 && !(a.X == p.X && a.Y == p.Y) && InTriangle(a, b, c, p) && Area(p.Prev, p, p.Next) >= 0)
                return false;
        return true;
    }

    private static bool InTriangle(Node a, Node b, Node c, Node p) =>
        (c.X - p.X) * (a.Y - p.Y) >= (a.X - p.X) * (c.Y - p.Y) &&
        (a.X - p.X) * (b.Y - p.Y) >= (b.X - p.X) * (a.Y - p.Y) &&
        (b.X - p.X) * (c.Y - p.Y) >= (c.X - p.X) * (b.Y - p.Y);

    private static double Area(Node p, Node q, Node r) => (q.Y - p.Y) * (r.X - q.X) - (q.X - p.X) * (r.Y - q.Y);

    private static bool Equal(Node a, Node b) => a.X == b.X && a.Y == b.Y;

    private static void Remove(Node p)
    {
        p.Next.Prev = p.Prev;
        p.Prev.Next = p.Next;
    }
}
