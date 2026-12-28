namespace Gde.Baker.Interiors;

/// <summary>Where the hall of a building lies behind its front door, and the made door (game/js/interiorframe.js).</summary>
internal static class HallFinder
{
    public const double WallT = 0.3, Inset = 0.25, HallStep = 0.5, MaxHallW = 26, MaxHallD = 18, SimplifyTol = 0.4;

    /// <summary>The closing duplicate of a ring is dropped.</summary>
    public static IReadOnlyList<Pt> OpenRing(IReadOnlyList<Pt> pts)
    {
        if (pts.Count < 3) return [];
        return pts[0] == pts[^1] ? pts.Take(pts.Count - 1).ToArray() : pts;
    }

    public static Box? FindHall(IReadOnlyList<Pt> ring, Frame f, double minW = 3, double minD = 3, double doorClear = 0.9,
        Func<double, double, bool>? blocked = null, double maxW = MaxHallW, double maxD = MaxHallD)
    {
        var r = OpenRing(ring);
        var n = r.Count;
        if (n < 3) return null;
        var need = Inset - 1e-6;
        var need2 = need * need;

        bool ClearOfRing(double x, double y)
        {
            for (int i = 0, j = n - 1; i < n; j = i++)
            {
                double ax = r[j].X, ay = r[j].Y, bx = r[i].X, by = r[i].Y;
                if ((x < ax - need && x < bx - need) || (x > ax + need && x > bx + need) || (y < ay - need && y < by - need) || (y > ay + need && y > by + need)) continue;
                double dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
                var t = l2 != 0 ? Math.Max(0, Math.Min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
                double ex = x - (ax + t * dx), ey = y - (ay + t * dy), d2 = ex * ex + ey * ey;
                if (d2 < need2 * 0.999999) return false;
                if (d2 <= need2 * 1.000001 && Js.Hypot(ex, ey) < need) return false;
            }
            return true;
        }

        bool Inside(double x, double y)
        {
            var ins = false;
            for (int i = 0, j = n - 1; i < n; j = i++)
            {
                double yi = r[i].Y, yj = r[j].Y;
                if (yi > y != yj > y && x < (r[j].X - r[i].X) * (y - yi) / (yj - yi) + r[i].X) ins = !ins;
            }
            return ins;
        }

        bool Free(double u, double v)
        {
            var p = f.ToWorld(u, v);
            return Inside(p.X, p.Y) && ClearOfRing(p.X, p.Y) && !(blocked?.Invoke(p.X, p.Y) ?? false);
        }

        bool ColFree(double u, double d)
        {
            for (var v = WallT; v < d - 1e-6; v += HallStep)
                if (!Free(u, v + 0.01)) return false;
            return Free(u, d);
        }

        (double U0, double U1, double V0, double V1, double Area)? best = null;
        for (var d = WallT + minD; d <= WallT + maxD + 1e-6; d += HallStep)
        {
            if (!ColFree(0, d)) break;
            double u0 = 0, u1 = 0;
            while (u0 - HallStep >= -maxW / 2 && ColFree(u0 - HallStep, d)) u0 -= HallStep;
            while (u1 + HallStep <= maxW / 2 && ColFree(u1 + HallStep, d)) u1 += HallStep;
            if ((u1 - u0 < minW && u1 - u0 > minW - 2 * HallStep) || u0 > -doorClear || u1 < doorClear)
            {
                for (var k = 0; k < 5 && u0 - 0.1 >= -maxW / 2 && ColFree(u0 - 0.1, d); k++) u0 -= 0.1;
                for (var k = 0; k < 5 && u1 + 0.1 <= maxW / 2 && ColFree(u1 + 0.1, d); k++) u1 += 0.1;
            }
            if (u1 - u0 < minW - 1e-6 || u0 > -doorClear || u1 < doorClear) continue;
            var area = (u1 - u0) * (d - WallT);
            if (best is null || area > best.Value.Area) best = (u0, u1, WallT, d, area);
        }
        if (best is not { } found) return null;

        // refine: grow every side in steps of 10 cm while the new edge stays free
        double a0 = found.U0, a1 = found.U1, v1 = found.V1;
        bool RowFree(double v, double a, double b)
        {
            for (var u = a; u < b - 1e-6; u += HallStep)
                if (!Free(u, v)) return false;
            return Free(b, v);
        }
        const double fine = 0.1;
        for (var k = 0; k < 5 && a0 - fine >= -maxW / 2 && ColFree(a0 - fine, v1); k++) a0 -= fine;
        for (var k = 0; k < 5 && a1 + fine <= maxW / 2 && ColFree(a1 + fine, v1); k++) a1 += fine;
        for (var k = 0; k < 5 && v1 + fine <= WallT + maxD && RowFree(v1 + fine, a0, a1); k++) v1 += fine;
        static double R2(double x) => Js.Round(x * 100) / 100;
        return new Box(R2(a0), R2(a1), found.V0, R2(v1));
    }

    /// <summary>A door for a building whose facade builder drew none. Gable: the shortest long-enough edge, else the longest.</summary>
    public static Entrance? SynthEntrance(Building b, bool gable = false, double? minLen = null)
    {
        var first = OpenRing(b.Pts);
        if (first.Count < 3) return null;
        foreach (var r in new[] { first, SimplifyRing(first, SimplifyTol) })
        {
            if (r.Count < 3) continue;
            var sign = RingSign(r);
            Edge? best = null;
            for (var i = 0; i < r.Count; i++)
            {
                var e = EdgeOf(r, i, sign);
                if (e.Len < (minLen is { } m && m != 0 ? m : gable ? 4 : 3.5)) continue;
                if (best is null || (gable ? e.Len < best.Value.Len : e.Len > best.Value.Len)) best = e;
            }
            if (best is { } edge) return DoorOnEdge(b, edge, gable, minLen);
        }
        return null;
    }

    /// <summary>The door of a church on its gable: the shortest edge that gives a hall (28-11).</summary>
    public static Entrance? SynthEntranceBest(Building b, double minW, double minD, bool gable = true)
    {
        var first = OpenRing(b.Pts);
        if (first.Count < 3) return null;
        var found = new List<(Edge E, double Area)>();
        foreach (var r in new[] { first, SimplifyRing(first, SimplifyTol) })
        {
            if (r.Count < 3) continue;
            var sign = RingSign(r);
            for (var i = 0; i < r.Count; i++)
            {
                var e = EdgeOf(r, i, sign);
                if (e.Len < 3.5) continue;
                var en = DoorOnEdge(b, e, gable, null);
                if (FindHall(b.Pts, Frame.Of(en.Edge, en.C), minW, minD, 0.7) is { } h) found.Add((e, (h.U1 - h.U0) * (h.V1 - h.V0)));
            }
        }
        if (found.Count == 0) return null;
        var top = found.Max(f => f.Area);
        // stable, as Array.sort
        var pool = found.Where(f => f.Area >= top * 0.5).OrderBy(f => f, Comparer<(Edge E, double Area)>.Create((a, c) =>
        {
            var d = a.E.Len - c.E.Len;
            if (d == 0) d = c.Area - a.Area;
            return Math.Sign(d);
        }));
        return DoorOnEdge(b, pool.First().E, gable, null);
    }

    /// <summary>Douglas-Peucker on a closed ring, cut at vertex 0 and the vertex farthest from it.</summary>
    public static IReadOnlyList<Pt> SimplifyRing(IReadOnlyList<Pt> r, double tol)
    {
        var n = r.Count;
        if (n < 5) return r;
        var far = 0;
        double fd = -1;
        for (var i = 1; i < n; i++)
        {
            var d = Js.Hypot(r[i].X - r[0].X, r[i].Y - r[0].Y);
            if (d > fd) (fd, far) = (d, i);
        }

        List<Pt> Half(int a, int b)
        {
            var pts = new List<Pt>();
            for (var i = a; i != b; i = (i + 1) % n) pts.Add(r[i]);
            pts.Add(r[b]);
            var keep = new bool[pts.Count];
            keep[0] = keep[^1] = true;
            var stack = new Stack<(int, int)>();
            stack.Push((0, pts.Count - 1));
            while (stack.TryPop(out var span))
            {
                var (i0, i1) = span;
                Pt from = pts[i0], to = pts[i1];
                double dx = to.X - from.X, dy = to.Y - from.Y, len = Js.Hypot(dx, dy);
                if (len == 0) len = 1e-9;
                var m = -1;
                var md = tol;
                for (var i = i0 + 1; i < i1; i++)
                {
                    var d = Math.Abs((pts[i].X - from.X) * dy - (pts[i].Y - from.Y) * dx) / len;
                    if (d > md) (md, m) = (d, i);
                }
                if (m < 0) continue;
                keep[m] = true;
                stack.Push((i0, m));
                stack.Push((m, i1));
            }
            return pts.Where((_, i) => keep[i]).ToList();
        }

        var h1 = Half(0, far);
        var h2 = Half(far, 0);
        if (h2.Count > 2) h1.AddRange(h2.GetRange(1, h2.Count - 2));
        return h1;
    }

    private static int RingSign(IReadOnlyList<Pt> r)
    {
        double a2 = 0;
        for (var i = 0; i < r.Count; i++)
        {
            Pt p = r[i], q = r[(i + 1) % r.Count];
            a2 += p.X * q.Y - q.X * p.Y;
        }
        return a2 >= 0 ? 1 : -1;
    }

    private static Edge EdgeOf(IReadOnlyList<Pt> r, int i, int sign)
    {
        Pt p = r[i], q = r[(i + 1) % r.Count];
        double dx = q.X - p.X, dy = q.Y - p.Y, len = Js.Hypot(dx, dy);
        return new Edge(p.X, p.Y, dx / len, dy / len, sign * dy / len, -sign * dx / len, len);
    }

    private static Entrance DoorOnEdge(Building b, Edge best, bool gable, double? minLen)
    {
        var small = minLen is { } m && m != 0;
        var depth = Math.Max(2.4, (b.H != 0 ? b.H : 1) * 3);
        var floors = gable || small ? 1 : (int)Math.Min(14, Math.Max(1, Js.Round(depth / 3)));
        return new Entrance
        {
            Edge = best,
            C = best.Len / 2,
            W = gable ? 1.6 : small ? 1.0 : 1.4,
            H = gable ? Math.Min(3.0, depth - 0.5) : Math.Min(small ? 2.1 : 2.3, depth / floors - 0.65),
            FloorH = depth / floors,
            Floors = floors,
            Depth = depth,
            Archetype = gable ? "church" : "public",
            DoorColor = 0x4a3322,
            FrameColor = 0x3a2a1c,
            Synth = true,
        };
    }
}
