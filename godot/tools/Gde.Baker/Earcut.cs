namespace Gde.Baker;

/// <summary>
/// Ear clipping of a ring without holes, as three.js 0.160 does it (mapbox earcut 2.2.4): the parts of the detail bake that
/// were triangulated with ShapeUtils give the same triangles in the same order.
/// </summary>
internal static class Earcut
{
    private sealed class Node(int i, double x, double y)
    {
        public readonly int I = i;
        public readonly double X = x, Y = y;
        public Node Prev = null!, Next = null!;
        public Node? PrevZ, NextZ;
        public int Z;
    }

    /// <summary>Indices into <paramref name="ring"/>, three per triangle. A closing point equal to the first is left out.</summary>
    public static List<int> Triangulate(IReadOnlyList<(double X, double Y)> ring)
    {
        var n = ring.Count;
        if (n > 2 && ring[n - 1] == ring[0]) n--;
        var triangles = new List<int>();
        double sum = 0;
        for (int i = 0, j = n - 1; i < n; j = i++) sum += (ring[j].X - ring[i].X) * (ring[i].Y + ring[j].Y);
        Node? last = null;
        if (sum > 0)
            for (var i = 0; i < n; i++) last = Insert(i, ring[i].X, ring[i].Y, last);
        else
            for (var i = n - 1; i >= 0; i--) last = Insert(i, ring[i].X, ring[i].Y, last);
        if (last is not null && Equal(last, last.Next))
        {
            Remove(last);
            last = last.Next;
        }
        if (last is null || last.Next == last.Prev) return triangles;
        double minX = 0, minY = 0, invSize = 0;
        if (n > 80)
        {
            double maxX = minX = ring[0].X, maxY = minY = ring[0].Y;
            minX = ring[0].X;
            minY = ring[0].Y;
            for (var i = 1; i < n; i++)
            {
                var (x, y) = ring[i];
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
            }
            invSize = Math.Max(maxX - minX, maxY - minY);
            invSize = invSize != 0 ? 32767 / invSize : 0;
        }
        Linked(last, triangles, minX, minY, invSize, 0);
        return triangles;
    }

    private static Node Insert(int i, double x, double y, Node? last)
    {
        var p = new Node(i, x, y);
        if (last is null)
        {
            p.Prev = p;
            p.Next = p;
        }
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
        if (p.PrevZ is not null) p.PrevZ.NextZ = p.NextZ;
        if (p.NextZ is not null) p.NextZ.PrevZ = p.PrevZ;
    }

    private static bool Equal(Node a, Node b) => a.X == b.X && a.Y == b.Y;

    private static double Area(Node p, Node q, Node r) => (q.Y - p.Y) * (r.X - q.X) - (q.X - p.X) * (r.Y - q.Y);

    private static Node? Filter(Node? start, Node? end = null)
    {
        if (start is null) return start;
        end ??= start;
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

    private static void Linked(Node? ear, List<int> triangles, double minX, double minY, double invSize, int pass)
    {
        if (ear is null) return;
        if (pass == 0 && invSize != 0) Index(ear, minX, minY, invSize);
        var stop = ear;
        while (ear.Prev != ear.Next)
        {
            Node prev = ear.Prev, next = ear.Next;
            if (invSize != 0 ? IsEarHashed(ear, minX, minY, invSize) : IsEar(ear))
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
            if (pass == 0) Linked(Filter(ear), triangles, minX, minY, invSize, 1);
            else if (pass == 1) Linked(Cure(Filter(ear)!, triangles), triangles, minX, minY, invSize, 2);
            else if (pass == 2) Split(ear, triangles, minX, minY, invSize);
            break;
        }
    }

    private static bool InTriangle(double ax, double ay, double bx, double by, double cx, double cy, double px, double py) =>
        (cx - px) * (ay - py) >= (ax - px) * (cy - py) && (ax - px) * (by - py) >= (bx - px) * (ay - py) && (bx - px) * (cy - py) >= (cx - px) * (by - py);

    private static bool Blocks(Node p, Node a, Node b, Node c, double x0, double y0, double x1, double y1) =>
        p.X >= x0 && p.X <= x1 && p.Y >= y0 && p.Y <= y1 && InTriangle(a.X, a.Y, b.X, b.Y, c.X, c.Y, p.X, p.Y) && Area(p.Prev, p, p.Next) >= 0;

    private static bool IsEar(Node ear)
    {
        Node a = ear.Prev, b = ear, c = ear.Next;
        if (Area(a, b, c) >= 0) return false;
        double x0 = Math.Min(a.X, Math.Min(b.X, c.X)), y0 = Math.Min(a.Y, Math.Min(b.Y, c.Y));
        double x1 = Math.Max(a.X, Math.Max(b.X, c.X)), y1 = Math.Max(a.Y, Math.Max(b.Y, c.Y));
        for (var p = c.Next; p != a; p = p.Next)
            if (Blocks(p, a, b, c, x0, y0, x1, y1)) return false;
        return true;
    }

    private static bool IsEarHashed(Node ear, double minX, double minY, double invSize)
    {
        Node a = ear.Prev, b = ear, c = ear.Next;
        if (Area(a, b, c) >= 0) return false;
        double x0 = Math.Min(a.X, Math.Min(b.X, c.X)), y0 = Math.Min(a.Y, Math.Min(b.Y, c.Y));
        double x1 = Math.Max(a.X, Math.Max(b.X, c.X)), y1 = Math.Max(a.Y, Math.Max(b.Y, c.Y));
        int minZ = Order(x0, y0, minX, minY, invSize), maxZ = Order(x1, y1, minX, minY, invSize);
        bool Stops(Node p) => p != a && p != c && Blocks(p, a, b, c, x0, y0, x1, y1);
        Node? low = ear.PrevZ, high = ear.NextZ;
        while (low is not null && low.Z >= minZ && high is not null && high.Z <= maxZ)
        {
            if (Stops(low)) return false;
            low = low.PrevZ;
            if (Stops(high)) return false;
            high = high.NextZ;
        }
        while (low is not null && low.Z >= minZ)
        {
            if (Stops(low)) return false;
            low = low.PrevZ;
        }
        while (high is not null && high.Z <= maxZ)
        {
            if (Stops(high)) return false;
            high = high.NextZ;
        }
        return true;
    }

    private static Node? Cure(Node start, List<int> triangles)
    {
        var p = start;
        do
        {
            Node a = p.Prev, b = p.Next.Next;
            if (!Equal(a, b) && Intersects(a, p, p.Next, b) && Inside(a, b) && Inside(b, a))
            {
                triangles.Add(a.I);
                triangles.Add(p.I);
                triangles.Add(b.I);
                Remove(p);
                Remove(p.Next);
                p = start = b;
            }
            p = p.Next;
        }
        while (p != start);
        return Filter(p);
    }

    private static void Split(Node start, List<int> triangles, double minX, double minY, double invSize)
    {
        var a = start;
        do
        {
            for (var b = a.Next.Next; b != a.Prev; b = b.Next)
            {
                if (a.I == b.I || !Diagonal(a, b)) continue;
                var c = Bridge(a, b);
                var first = Filter(a, a.Next);
                var second = Filter(c, c.Next);
                Linked(first, triangles, minX, minY, invSize, 0);
                Linked(second, triangles, minX, minY, invSize, 0);
                return;
            }
            a = a.Next;
        }
        while (a != start);
    }

    private static bool Diagonal(Node a, Node b) =>
        a.Next.I != b.I && a.Prev.I != b.I && !IntersectsRing(a, b)
        && (Inside(a, b) && Inside(b, a) && Middle(a, b) && (Area(a.Prev, a, b.Prev) != 0 || Area(a, b.Prev, b) != 0)
            || Equal(a, b) && Area(a.Prev, a, a.Next) > 0 && Area(b.Prev, b, b.Next) > 0);

    private static bool OnSegment(Node p, Node q, Node r) =>
        q.X <= Math.Max(p.X, r.X) && q.X >= Math.Min(p.X, r.X) && q.Y <= Math.Max(p.Y, r.Y) && q.Y >= Math.Min(p.Y, r.Y);

    private static bool Intersects(Node p1, Node q1, Node p2, Node q2)
    {
        int o1 = Math.Sign(Area(p1, q1, p2)), o2 = Math.Sign(Area(p1, q1, q2)), o3 = Math.Sign(Area(p2, q2, p1)), o4 = Math.Sign(Area(p2, q2, q1));
        return o1 != o2 && o3 != o4 || o1 == 0 && OnSegment(p1, p2, q1) || o2 == 0 && OnSegment(p1, q2, q1)
            || o3 == 0 && OnSegment(p2, p1, q2) || o4 == 0 && OnSegment(p2, q1, q2);
    }

    private static bool IntersectsRing(Node a, Node b)
    {
        var p = a;
        do
        {
            if (p.I != a.I && p.Next.I != a.I && p.I != b.I && p.Next.I != b.I && Intersects(p, p.Next, a, b)) return true;
            p = p.Next;
        }
        while (p != a);
        return false;
    }

    private static bool Inside(Node a, Node b) => Area(a.Prev, a, a.Next) < 0
        ? Area(a, b, a.Next) >= 0 && Area(a, a.Prev, b) >= 0
        : Area(a, b, a.Prev) < 0 || Area(a, a.Next, b) < 0;

    private static bool Middle(Node a, Node b)
    {
        var p = a;
        var inside = false;
        double x = (a.X + b.X) / 2, y = (a.Y + b.Y) / 2;
        do
        {
            if (p.Y > y != p.Next.Y > y && p.Next.Y != p.Y && x < (p.Next.X - p.X) * (y - p.Y) / (p.Next.Y - p.Y) + p.X) inside = !inside;
            p = p.Next;
        }
        while (p != a);
        return inside;
    }

    private static Node Bridge(Node a, Node b)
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

    private static int Order(double x, double y, double minX, double minY, double invSize)
    {
        var a = (int)((x - minX) * invSize);
        var b = (int)((y - minY) * invSize);
        a = (a | (a << 8)) & 0x00FF00FF;
        a = (a | (a << 4)) & 0x0F0F0F0F;
        a = (a | (a << 2)) & 0x33333333;
        a = (a | (a << 1)) & 0x55555555;
        b = (b | (b << 8)) & 0x00FF00FF;
        b = (b | (b << 4)) & 0x0F0F0F0F;
        b = (b | (b << 2)) & 0x33333333;
        b = (b | (b << 1)) & 0x55555555;
        return a | (b << 1);
    }

    private static void Index(Node start, double minX, double minY, double invSize)
    {
        var p = start;
        do
        {
            if (p.Z == 0) p.Z = Order(p.X, p.Y, minX, minY, invSize);
            p.PrevZ = p.Prev;
            p.NextZ = p.Next;
            p = p.Next;
        }
        while (p != start);
        p.PrevZ!.NextZ = null;
        p.PrevZ = null;
        Sort(p);
    }

    // the merge sort of the z-order list
    private static void Sort(Node? list)
    {
        var size = 1;
        int merges;
        do
        {
            var p = list;
            list = null;
            Node? tail = null;
            merges = 0;
            while (p is not null)
            {
                merges++;
                var q = p;
                var left = 0;
                for (var i = 0; i < size; i++)
                {
                    left++;
                    q = q.NextZ;
                    if (q is null) break;
                }
                var right = size;
                while (left > 0 || right > 0 && q is not null)
                {
                    Node e;
                    if (left != 0 && (right == 0 || q is null || p!.Z <= q.Z))
                    {
                        e = p!;
                        p = p!.NextZ;
                        left--;
                    }
                    else
                    {
                        e = q!;
                        q = q!.NextZ;
                        right--;
                    }
                    if (tail is not null) tail.NextZ = e;
                    else list = e;
                    e.PrevZ = tail;
                    tail = e;
                }
                p = q;
            }
            tail!.NextZ = null;
            size *= 2;
        }
        while (merges > 1);
    }
}
